import prisma from "@/lib/prisma";
import { isRoutineScheduledForNow, getRoutineExecutionKey } from "@/lib/routineSchedulerHelper";
import { isCampaignClosed } from "@/lib/formatters";
import { createDonation } from "@/services/donationService";
import {
  completeSingleRoutineDonation,
  rolloverOrCompleteSingleRoutineDonation,
} from "@/services/routineCompletionService";
import { sendRoutinePausedDueToUnpaidEmail } from "@/services/emailService";
import { enqueueNotification } from "@/services/notificationQueueService";
import { processNotificationQueue } from "@/services/notificationWorkerService";
import { NOTIFICATION_TYPE } from "@/lib/notificationConstants";
import { getCampaignDetailHref } from "@/lib/zisFilter";
import { formatRoutineSchedule } from "@/data/routineDonation";

/**
 * Executes routine donation schedules: creates invoices and enqueues notification tasks to PostgreSQL queue,
 * then dispatches worker to process pending notifications.
 * @param {object} options
 * @param {Date} [options.currentTime=new Date()]
 * @param {string|null} [options.forceRoutineId=null] - Optional ID to bypass schedule matching (useful for testing)
 * @returns {Promise<object>} Processing summary metrics
 */
export async function processScheduledRoutineDonations({
  currentTime = new Date(),
  forceRoutineId = null,
} = {}) {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const queryWhere = { status: "ACTIVE" };
  if (forceRoutineId) {
    queryWhere.id = forceRoutineId;
  }

  const routines = await prisma.routineDonation.findMany({
    where: queryWhere,
    include: {
      campaign: true,
    },
  });

  if (!routines || routines.length === 0) {
    const workerSummary = await processNotificationQueue({ now: currentTime });
    return {
      success: true,
      processed: 0,
      succeeded: 0,
      failed: 0,
      skipped: 0,
      worker: workerSummary,
      message: "Tidak ada jadwal donasi rutin baru. Worker memeriksa antrean berjalan.",
      details: [],
    };
  }

  const dueRoutines = forceRoutineId
    ? routines
    : routines.filter((r) => isRoutineScheduledForNow(r, currentTime));

  const results = [];
  let succeeded = 0;
  let failed = 0;
  let skipped = 0;

  for (const routine of dueRoutines) {
    const execKey = getRoutineExecutionKey(routine.id, currentTime);

    try {
      if (routine.hasCustomPeriod && routine.endDate) {
        const end = new Date(routine.endDate);
        end.setHours(23, 59, 59, 999);
        if (currentTime > end) {
          await completeSingleRoutineDonation(routine.id, {
            notifyDonor: true,
            reason: "Masa berlaku donasi rutin telah selesai",
          });
          skipped++;
          results.push({
            routineId: routine.id,
            donorPhone: routine.donorPhone,
            status: "AUTO_COMPLETED",
            reason: `Masa berlaku donasi rutin telah berakhir. Komitmen donasi otomatis diselesaikan.`,
          });
          continue;
        }
      }

      if (routine.campaign && (routine.campaign.status !== "ACTIVE" || isCampaignClosed(routine.campaign))) {
        const rolloverRes = await rolloverOrCompleteSingleRoutineDonation(routine.id, {
          notifyDonor: true,
        });

        if (rolloverRes?.action === "ROLLED_OVER" && rolloverRes.targetCampaign) {
          routine.campaign = rolloverRes.targetCampaign;
          routine.campaignId = rolloverRes.targetCampaign.id;
          routine.programTitle = rolloverRes.targetCampaign.title;
        } else {
          skipped++;
          results.push({
            routineId: routine.id,
            donorPhone: routine.donorPhone,
            status: "AUTO_COMPLETED",
            reason: `Program "${routine.campaign.title || routine.programTitle}" berstatus tidak aktif/telah ditutup dan tidak ada program pengganti. Komitmen donasi otomatis diselesaikan.`,
          });
          continue;
        }
      }

      if (!forceRoutineId) {
        const alreadyExecuted = await prisma.activityLog.findFirst({
          where: {
            action: "ROUTINE_EXECUTION",
            targetType: "RoutineDonation",
            targetId: routine.id,
            description: { contains: execKey },
          },
        });

        if (alreadyExecuted) {
          skipped++;
          results.push({
            routineId: routine.id,
            donorPhone: routine.donorPhone,
            status: "SKIPPED",
            reason: `Sudah diproses sebelumnya hari ini (${execKey})`,
          });
          continue;
        }
      }

      let invoiceId = null;
      let actionUrl = `${baseUrl}/donasi-rutin`;

      if (routine.routineType === "AUTO_DONATION" && !forceRoutineId && typeof prisma?.donation?.findMany === "function") {
        const lastPauseLog =
          typeof prisma?.activityLog?.findFirst === "function"
            ? await prisma.activityLog.findFirst({
                where: {
                  targetType: "RoutineDonation",
                  targetId: routine.id,
                  action: "ROUTINE_AUTO_PAUSED",
                },
                orderBy: { createdAt: "desc" },
                select: { createdAt: true },
              })
            : null;

        const recentInvoices = await prisma.donation.findMany({
          where: {
            idempotencyKey: { startsWith: `ROUTINE_EXEC_${routine.id}_` },
            ...(lastPauseLog?.createdAt ? { createdAt: { gt: lastPauseLog.createdAt } } : {}),
          },
          orderBy: { createdAt: "desc" },
          take: 3,
          select: { id: true, status: true, invoiceId: true, amount: true, createdAt: true },
        });

        const isConsecutiveUnpaid =
          recentInvoices.length >= 3 &&
          recentInvoices.every((d) => d.status === "EXPIRED" || d.status === "CANCELLED");

        if (isConsecutiveUnpaid) {
          await prisma.routineDonation.update({
            where: { id: routine.id },
            data: { status: "PAUSED" },
          });

          await prisma.activityLog.create({
            data: {
              action: "ROUTINE_AUTO_PAUSED",
              targetType: "RoutineDonation",
              targetId: routine.id,
              userName: "System",
              description: `Jadwal donasi rutin otomatis dijeda karena 3 invoice berturut-turut (${recentInvoices.map((d) => d.invoiceId).join(", ")}) kedaluwarsa tanpa pelunasan.`,
            },
          });

          const resumeUrl = `${baseUrl}/donatur/dashboard#donor-routine-card`;
          if (routine.donorEmail) {
            try {
              await sendRoutinePausedDueToUnpaidEmail({
                to: routine.donorEmail,
                donorName: routine.donorName,
                programTitle: routine.programTitle,
                amount: routine.amount,
                frequencyText: formatRoutineSchedule(routine),
                unpaidInvoices: recentInvoices,
                resumeUrl,
              });
            } catch (pauseErr) {
              console.warn("[RoutineScheduler] Gagal kirim email pause:", pauseErr?.message);
            }
          }

          skipped++;
          results.push({
            routineId: routine.id,
            donorPhone: routine.donorPhone,
            status: "AUTO_PAUSED",
            reason: "Jadwal dijeda otomatis karena 3 tagihan sebelumnya kedaluwarsa tanpa pelunasan.",
          });
          continue;
        }
      }

      if (routine.routineType === "AUTO_DONATION") {
        const donationIdempotencyKey = forceRoutineId
          ? `${execKey}_TEST_${Date.now()}`
          : execKey;

        const channelId = routine.paymentChannel || "qris";

        const donation = await createDonation({
          campaignId: routine.campaignId || null,
          campaignTitle: routine.programTitle || "Donasi Rutin PABE",
          campaignSlug: routine.campaign?.slug || "",
          donationType: "CAMPAIGN",
          amount: Number(routine.amount),
          paymentChannelId: channelId,
          donorName: routine.donorName,
          donorEmail: routine.donorEmail || "",
          donorPhone: routine.donorPhone,
          isAnonymous: Boolean(routine.isAnonymous),
          prayer: "Donasi rutin otomatis",
          idempotencyKey: donationIdempotencyKey,
        });

        invoiceId = donation.invoiceId;
        actionUrl = `${baseUrl}/invoice/${donation.invoiceId}?token=${donation.accessToken}`;
      } else if (routine.campaign?.slug) {
        actionUrl = `${baseUrl}${getCampaignDetailHref(routine.campaign)}`;
      }

      const queueKey = forceRoutineId
        ? `ROUTINE_QUEUE_${execKey}_${Date.now()}`
        : `ROUTINE_QUEUE_${execKey}`;

      await enqueueNotification({
        routineDonationId: routine.id,
        type: routine.routineType === "AUTO_DONATION"
          ? NOTIFICATION_TYPE.ROUTINE_INVOICE
          : NOTIFICATION_TYPE.ROUTINE_REMINDER,
        recipientPhone: routine.donorPhone || routine.donorEmail || "-",
        payload: {
          donorName: routine.donorName,
          donorEmail: routine.donorEmail,
          programTitle: routine.programTitle,
          amount: routine.amount,
          frequency: routine.frequency,
          selectedDay: routine.selectedDay,
          monthlyDate: routine.monthlyDate,
          routineType: routine.routineType,
          paymentChannel: routine.paymentChannel || "qris",
          actionUrl,
          invoiceId,
        },
        scheduledFor: currentTime,
        idempotencyKey: queueKey,
      });

      await prisma.activityLog.create({
        data: {
          action: "ROUTINE_EXECUTION",
          targetType: "RoutineDonation",
          targetId: routine.id,
          userName: routine.donorName,
          description: `Jadwal ${routine.routineType} donatur ${routine.donorEmail || routine.donorPhone} berhasil dimasukkan ke antrean [${execKey}].`,
        },
      });

      succeeded++;
      results.push({
        routineId: routine.id,
        donorName: routine.donorName,
        donorEmail: routine.donorEmail,
        donorPhone: routine.donorPhone,
        routineType: routine.routineType,
        invoiceId,
        actionUrl,
        status: "QUEUED",
      });
    } catch (err) {
      failed++;
      console.error(`[Routine Execution Error] ID: ${routine.id}`, err);
      results.push({
        routineId: routine.id,
        donorPhone: routine.donorPhone,
        status: "FAILED",
        error: err.message || "Gagal memproses donasi rutin.",
      });
    }
  }

  const workerSummary = await processNotificationQueue({ now: currentTime });

  return {
    success: true,
    processed: dueRoutines.length,
    succeeded,
    failed,
    skipped,
    worker: workerSummary,
    message: `Scheduler selesai. Diantrekan: ${succeeded}, Dilewati: ${skipped}, Gagal: ${failed}. Worker: ${workerSummary.succeeded} terkirim, ${workerSummary.retried} dijadwalkan ulang.`,
    details: results,
  };
}
