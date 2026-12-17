import crypto from "crypto";
import prisma from "@/lib/prisma";
import {
  generateInvoiceId,
  generateInvoiceToken,
  isWeakDeterministicToken,
  verifyInvoiceToken,
} from "@/lib/invoiceAccess";
import {
  validateDonationAmount,
  validateName,
  validatePhone,
  validateEmail,
  sanitizePrayer,
  sanitizeInput,
  maskEmail,
} from "@/lib/security";
import { verifyEmailDomainDns } from "@/lib/serverDnsValidator";
import { PAYMENT_CHANNELS } from "@/data/paymentChannels";
import {
  createPaymentCharge,
  checkPaymentOrderStatus,
  invalidatePaymentStatusCache,
  isPaymentGatewayConfigured,
} from "@/services/paymentGatewayService";
import { calculateDonationExpiryDate } from "@/lib/donationExpiryConstants";
import { broadcastAdminEvent } from "@/lib/sseBroadcast";
import { sendDonationReceiptEmail, sendDonationAdminAlertEmail } from "@/services/emailService";
import { enqueueNotification } from "@/services/notificationQueueService";
import { NOTIFICATION_TYPE } from "@/lib/notificationConstants";

export function buildAdminDonationEventPayload(dbDonation, extra = {}) {
  if (!dbDonation) return null;
  return {
    id: dbDonation.id,
    invoiceId: dbDonation.invoiceId,
    donorName: dbDonation.isAnonymous ? "Hamba Allah" : dbDonation.donorName,
    rawDonorName: dbDonation.donorName,
    donorEmail: dbDonation.donorEmail ? maskEmail(dbDonation.donorEmail) : "",
    donorPhone: dbDonation.donorPhone || "",
    donorAvatar: dbDonation.donorAvatar || null,
    isAnonymous: Boolean(dbDonation.isAnonymous),
    amount: Number(dbDonation.amount),
    totalAmount: Number(dbDonation.totalAmount),
    paymentChannel: dbDonation.paymentChannel,
    status: dbDonation.status,
    campaignId: dbDonation.campaignId || dbDonation.campaign?.id || null,
    campaignTitle: dbDonation.campaign?.title || "Donasi Umum",
    campaignSlug: dbDonation.campaign?.slug || "",
    prayer: dbDonation.prayer || null,
    isPrayerHidden: Boolean(dbDonation.isPrayerHidden),
    isPrayerPinned: Boolean(dbDonation.isPrayerPinned),
    createdAt: dbDonation.createdAt ? new Date(dbDonation.createdAt).toISOString() : new Date().toISOString(),
    paidAt: dbDonation.paidAt ? new Date(dbDonation.paidAt).toISOString() : null,
    ...extra,
  };
}

export async function createDonation({
  campaignId = null,
  campaignTitle = "Sedekah Umum PABE",
  campaignSlug = "",
  donationType = "CAMPAIGN",
  amount,
  paymentChannelId = "qris",
  donorName = "Hamba Allah",
  donorEmail = "",
  donorPhone = "",
  donorAvatar = null,
  isAnonymous = false,
  prayer = "",
  idempotencyKey = "",
  zakatType = null,
}) {
  const validation = validateDonationAmount(amount, paymentChannelId);
  if (!validation.isValid) {
    throw new Error(validation.message);
  }

  const rawNameStr = String(donorName || "").trim();
  const effectiveAnonymous = Boolean(isAnonymous || !rawNameStr);
  const nameVal = validateName(rawNameStr || "Hamba Allah", effectiveAnonymous);
  if (!nameVal.isValid) {
    throw new Error(nameVal.message);
  }
  const cleanDonorName = nameVal.sanitized || rawNameStr || "Hamba Allah";

  const phoneVal = validatePhone(donorPhone, { isRequired: false });
  if (!phoneVal.isValid) {
    throw new Error(phoneVal.message);
  }
  const cleanDonorPhone = phoneVal.sanitized || donorPhone || "-";

  let cleanDonorEmail = "";
  if (donorEmail && donorEmail.trim()) {
    const emailVal = await verifyEmailDomainDns(donorEmail);
    if (!emailVal.isValid) {
      throw new Error(emailVal.message);
    }
    cleanDonorEmail = emailVal.sanitized || donorEmail.trim();
  }
  const cleanPrayer = sanitizePrayer(prayer);

  const channel =
    PAYMENT_CHANNELS.find((p) => p.id === paymentChannelId) || PAYMENT_CHANNELS[0];

  const VALID_DONATION_TYPES = new Set(["CAMPAIGN", "ZAKAT", "INFAQ", "SEDEKAH", "WAKAF"]);
  const resolvedDonationType = VALID_DONATION_TYPES.has(String(donationType || "").toUpperCase())
    ? String(donationType).toUpperCase()
    : "CAMPAIGN";

  let resolvedCampaignId = campaignId ? String(campaignId).trim() : null;
  let resolvedCampaignTitle = sanitizeInput(campaignTitle || "Sedekah Umum PABE") || "Sedekah Umum PABE";
  let resolvedCampaignSlug = sanitizeInput(campaignSlug || "");

  if (typeof prisma?.campaign?.findUnique === "function") {
    try {
      let dbCampaign = null;

      if (resolvedCampaignId) {
        dbCampaign = await prisma.campaign.findUnique({
          where: { id: resolvedCampaignId },
          select: { id: true, title: true, slug: true, status: true },
        });
      }

      if (!dbCampaign && resolvedCampaignSlug && resolvedCampaignSlug !== "zakat") {
        dbCampaign = await prisma.campaign.findUnique({
          where: { slug: resolvedCampaignSlug },
          select: { id: true, title: true, slug: true, status: true },
        });
      }

      if (!dbCampaign && resolvedDonationType === "ZAKAT" && typeof prisma?.campaign?.findFirst === "function") {
        dbCampaign = await prisma.campaign.findFirst({
          where: {
            status: "ACTIVE",
            OR: [
              { category: { slug: { contains: "zakat", mode: "insensitive" } } },
              { slug: { contains: "zakat", mode: "insensitive" } },
            ],
          },
          select: { id: true, title: true, slug: true, status: true },
        });
      }

      if (dbCampaign) {
        if (dbCampaign.status && dbCampaign.status !== "ACTIVE") {
          throw new Error("Program donasi ini sedang tidak aktif atau telah selesai.");
        }
        resolvedCampaignId = dbCampaign.id;
        resolvedCampaignTitle = dbCampaign.title || resolvedCampaignTitle;
        resolvedCampaignSlug = dbCampaign.slug || resolvedCampaignSlug;
      } else {
        resolvedCampaignId = null;
      }
    } catch (campErr) {
      if (campErr.message?.includes("tidak aktif")) {
        throw campErr;
      }
      resolvedCampaignId = null;
    }
  }

  const now = new Date();
  const invoiceId = generateInvoiceId(now);

  const uniqueCode = 0;
  const totalAmount = Number(amount) + (channel.fee || 0);

  const accessToken = generateInvoiceToken();

  const isRoutine = Boolean(idempotencyKey && String(idempotencyKey).startsWith("ROUTINE_EXEC_"));
  const expiredAtDate = calculateDonationExpiryDate(channel.id, channel.type, now, { isRoutine });

  let virtualAccountNumber = "";
  let billerCode = "";
  let billKey = "";
  let qrCodeUrl = "";
  let qrString = "";
  let deeplinkUrl = "";
  let gatewayQrId = "";

  if (isPaymentGatewayConfigured() && process.env.NODE_ENV !== "test") {
    try {
      const charge = await createPaymentCharge({
        orderId: invoiceId,
        amount: totalAmount,
        channelId: channel.id,
        donorName: cleanDonorName,
        donorEmail: cleanDonorEmail,
        donorPhone: cleanDonorPhone,
        expiredAt: expiredAtDate,
        isRoutine,
      });

      if (channel.type === "VA") {
        if (channel.id === "mandiri_va") {
          billerCode = charge.billerCode || "70012";
          billKey = charge.billKey || "";
          virtualAccountNumber = billKey;
        } else {
          virtualAccountNumber = charge.vaNumber || "";
        }
      } else {
        qrCodeUrl = charge.qrCodeUrl || "";
        qrString = charge.qrString || "";
        deeplinkUrl = charge.deeplinkUrl || "";
        gatewayQrId = charge.transactionId || "";
      }
    } catch (err) {
      console.warn("Payment Gateway charge fallback:", err.message);
      if (process.env.NODE_ENV === "production") {
        throw new Error(
          "Layanan gerbang pembayaran sedang mengalami gangguan sementara. Silakan coba beberapa saat lagi."
        );
      }
    }
  }

  if (!virtualAccountNumber && channel.type === "VA" && process.env.NODE_ENV !== "production") {
    const bankPrefix = {
      bri_va: "04240",
      bca_va: "70001",
      bni_va: "88080",
      permata_va: "85280",
      mandiri_va: "70012",
    }[channel.id] || "88000";
    virtualAccountNumber = `${bankPrefix}${cleanDonorPhone.slice(-8)}`;
    if (channel.id === "mandiri_va") {
      billerCode = "70012";
      billKey = virtualAccountNumber;
    }
  }

  let effectivePaymentRef = null;
  if (channel.id === "mandiri_va") {
    effectivePaymentRef = `${billerCode || "70012"}:${billKey || virtualAccountNumber}`;
  } else if (channel.type === "VA") {
    effectivePaymentRef = virtualAccountNumber;
  } else {
    if (qrString && qrCodeUrl) {
      effectivePaymentRef = `${qrString}__QRURL__${qrCodeUrl}`;
    } else {
      effectivePaymentRef = qrString || qrCodeUrl || null;
    }
    if (deeplinkUrl) {
      effectivePaymentRef = `${effectivePaymentRef || ""}__DEEPLINK__${deeplinkUrl}`;
    }
    if (effectivePaymentRef && gatewayQrId) {
      effectivePaymentRef = `${effectivePaymentRef}__QRID__${gatewayQrId}`;
    }
  }

  const effectiveCampaignTitle =
    resolvedDonationType === "ZAKAT" && resolvedCampaignTitle === "Sedekah Umum PABE"
      ? "Tunaikan Zakat Yayasan PABE"
      : resolvedCampaignTitle;

  const donationData = {
    invoiceId,
    accessToken,
    campaignId: resolvedCampaignId,
    campaignTitle: effectiveCampaignTitle,
    campaignSlug: resolvedCampaignSlug,
    donationType: resolvedDonationType,
    zakatType: resolvedDonationType === "ZAKAT" ? (zakatType || "ZAKAT_PENGHASILAN") : null,
    amount: Number(amount),
    uniqueCode,
    adminFee: channel.fee || 0,
    totalAmount,
    paymentChannelId: channel.id,
    paymentChannelName: channel.name,
    paymentChannelType: channel.type,
    virtualAccountNumber,
    billerCode,
    billKey,
    qrCodeUrl,
    qrString,
    donorName: cleanDonorName,
    donorEmail: cleanDonorEmail,
    donorPhone: cleanDonorPhone,
    isAnonymous: Boolean(isAnonymous),
    prayer: cleanPrayer,
    status: "PENDING",
    createdAt: now.toISOString(),
    expiredAt: expiredAtDate.toISOString(),
  };

  const supportsZakatTypeInClient = Boolean(
    prisma?._runtimeDataModel?.models?.Donation?.fields?.some((f) => f.name === "zakatType")
  );

  try {
    const createdDb = await prisma.donation.create({
      data: {
        invoiceId,
        accessToken,
        ...(resolvedCampaignId ? { campaign: { connect: { id: resolvedCampaignId } } } : {}),
        donationType: resolvedDonationType,
        ...(resolvedDonationType === "ZAKAT" && supportsZakatTypeInClient
          ? { zakatType: zakatType || "ZAKAT_PENGHASILAN" }
          : {}),
        amount: Number(amount),
        uniqueCode,
        totalAmount,
        paymentChannel: channel.id,
        paymentRef: effectivePaymentRef,
        donorName: cleanDonorName,
        donorEmail: cleanDonorEmail || null,
        donorPhone: cleanDonorPhone,
        donorAvatar: isAnonymous ? null : (donorAvatar || null),
        isAnonymous: Boolean(isAnonymous),
        prayer: cleanPrayer || null,
        status: "PENDING",
        expiredAt: expiredAtDate,
        idempotencyKey: idempotencyKey || null,
      },
      include: {
        campaign: true,
      },
    });

    if (createdDb) {
      donationData.id = createdDb.id;

      if (resolvedDonationType === "ZAKAT" && !supportsZakatTypeInClient) {
        try {
          await prisma.$executeRawUnsafe(
            `UPDATE "Donation" SET "zakatType" = $1 WHERE "id" = $2`,
            zakatType || "ZAKAT_PENGHASILAN",
            createdDb.id
          );
        } catch (rawErr) {
          console.warn("Raw update zakatType fallback warning:", rawErr?.message);
        }
      }

      try {
        broadcastAdminEvent("DONATION_UPDATED", buildAdminDonationEventPayload(createdDb));
      } catch (sseErr) {
        console.warn("Peringatan: Gagal broadcast SSE DONATION_UPDATED saat createDonation:", sseErr?.message);
      }
    }

    if (cleanDonorEmail && cleanDonorPhone) {
      try {
        const existingDonorUser = await prisma.user.findFirst({
          where: { email: cleanDonorEmail },
          select: { id: true, phone: true },
        });
        if (existingDonorUser && (!existingDonorUser.phone || existingDonorUser.phone === "-")) {
          await prisma.user.update({
            where: { id: existingDonorUser.id },
            data: { phone: cleanDonorPhone },
          });
        }
      } catch (userSyncErr) {
        console.warn("Gagal sinkronisasi otomatis nomor WhatsApp ke profil donatur:", userSyncErr?.message);
      }
    }
  } catch (error) {
    console.error("Prisma createDonation error:", error?.message || error);
    if (error?.code === "P2002") {
      throw new Error("Nomor invoice atau kunci transaksi sudah terdaftar. Silakan coba kembali.");
    }
    if (error?.code === "P2003") {
      throw new Error("Program rujukan donasi tidak valid atau telah dihapus.");
    }
    throw new Error(
      error?.message?.includes("tidak aktif")
        ? error.message
        : "Gagal membuat transaksi donasi. Silakan periksa koneksi Anda atau coba beberapa saat lagi."
    );
  }

  return donationData;
}

export async function getDonationByInvoiceId(invoiceId, token = null, sessionUser = null) {
  if (!invoiceId) return null;

  try {
    const dbDonation = await prisma.donation.findUnique({
      where: { invoiceId },
      include: {
        campaign: {
          include: {
            category: true,
          },
        },
      },
    });

    if (dbDonation) {
      if (dbDonation.status === "PENDING") {
        const isPastExpiry = dbDonation.expiredAt && new Date() > new Date(dbDonation.expiredAt);
        let didExpireOnRead = false;

        if (isPaymentGatewayConfigured() && process.env.NODE_ENV !== "test") {
          try {
            const gatewayStatus = await checkPaymentOrderStatus(invoiceId);
            if (gatewayStatus.isPaid) {
              const settled = await settleDonationStatus(
                invoiceId,
                gatewayStatus.settlementTime ? new Date(gatewayStatus.settlementTime) : new Date()
              );
              if (settled) {
                dbDonation.status = "PAID";
                dbDonation.paidAt = settled.paidAt;
              }
            } else if (gatewayStatus.status === "EXPIRED" || isPastExpiry) {
              const res = await prisma.donation.updateMany({
                where: { invoiceId, status: "PENDING" },
                data: { status: "EXPIRED" },
              });
              if (res.count > 0) {
                dbDonation.status = "EXPIRED";
                didExpireOnRead = true;
              }
            }
          } catch (err) {
            console.warn("Active status reconciliation error in getDonationByInvoiceId:", err.message);
            if (isPastExpiry) {
              const res = await prisma.donation.updateMany({
                where: { invoiceId, status: "PENDING" },
                data: { status: "EXPIRED" },
              });
              if (res.count > 0) {
                dbDonation.status = "EXPIRED";
                didExpireOnRead = true;
              }
            }
          }
        } else if (isPastExpiry) {
          const res = await prisma.donation.updateMany({
            where: { invoiceId, status: "PENDING" },
            data: { status: "EXPIRED" },
          });
          if (res.count > 0) {
            dbDonation.status = "EXPIRED";
            didExpireOnRead = true;
          }
        }

        if (didExpireOnRead) {
          try {
            broadcastAdminEvent("DONATION_UPDATED", buildAdminDonationEventPayload(dbDonation));
          } catch (sseErr) {
            console.warn("Peringatan: Gagal broadcast SSE DONATION_UPDATED saat on-read expire:", sseErr?.message);
          }
        }
      }

      const channel =
        PAYMENT_CHANNELS.find((p) => p.id === dbDonation.paymentChannel) || PAYMENT_CHANNELS[0];

      let effectiveAccessToken = dbDonation.accessToken;
      if (
        !effectiveAccessToken ||
        isWeakDeterministicToken(dbDonation.invoiceId, effectiveAccessToken)
      ) {
        effectiveAccessToken = generateInvoiceToken();

        try {
          await prisma.donation.update({
            where: { id: dbDonation.id },
            data: { accessToken: effectiveAccessToken },
          });
        } catch {
        }
      }

      const userEmail = sessionUser?.email ? sessionUser.email.trim().toLowerCase() : "";
      const donationEmail = dbDonation.donorEmail ? dbDonation.donorEmail.trim().toLowerCase() : "";
      const emailMatches = Boolean(userEmail && donationEmail && userEmail === donationEmail);

      const userPhone = sessionUser?.phone ? sessionUser.phone.trim().replace(/[^0-9]/g, "") : "";
      const donationPhone = dbDonation.donorPhone ? dbDonation.donorPhone.trim().replace(/[^0-9]/g, "") : "";
      let phoneMatches = false;
      if (userPhone && donationPhone && userPhone.length >= 9 && donationPhone.length >= 9) {
        const normUser = userPhone.startsWith("62") ? "0" + userPhone.slice(2) : userPhone;
        const normDonation = donationPhone.startsWith("62") ? "0" + donationPhone.slice(2) : donationPhone;
        phoneMatches = normUser === normDonation;
      }

      const isOwner = Boolean(emailMatches || phoneMatches);
      const isStaff = Boolean(sessionUser?.role && sessionUser.role !== "DONOR");
      const isAuthorized = Boolean(
        verifyInvoiceToken(token, effectiveAccessToken) || isOwner || isStaff
      );

      if (!isAuthorized) {
        return {
          id: dbDonation.id,
          invoiceId: dbDonation.invoiceId,
          isAuthorized: false,
          status: dbDonation.status,
          paidAt: dbDonation.paidAt ? dbDonation.paidAt.toISOString() : null,
          expiredAt: dbDonation.expiredAt ? dbDonation.expiredAt.toISOString() : null,
        };
      }

      let billerCode = "";
      let billKey = "";
      let qrCodeUrl = "";
      let qrString = "";
      let deeplinkUrl = "";
      let virtualAccountNumber = "";

      if (channel.id === "mandiri_va") {
        if (dbDonation.paymentRef?.includes(":")) {
          const parts = dbDonation.paymentRef.split(":");
          billerCode = parts[0];
          billKey = parts[1];
          virtualAccountNumber = billKey;
        } else {
          billerCode = "70012";
          billKey = dbDonation.paymentRef || "";
          virtualAccountNumber = billKey;
        }
      } else if (channel.type === "VA") {
        virtualAccountNumber = dbDonation.paymentRef || "";
        if (!virtualAccountNumber) {
          const bankPrefix = {
            bri_va: "04240",
            bca_va: "70001",
            bni_va: "88080",
            permata_va: "85280",
          }[channel.id] || "88000";
          const cleanPhone = String(dbDonation.donorPhone || "081234567890").replace(/\D/g, "");
          virtualAccountNumber = `${bankPrefix}${cleanPhone.slice(-8)}`;
        }
      } else if (channel.type === "QRIS" || channel.type === "EWALLET") {
        const withoutQrId = dbDonation.paymentRef ? dbDonation.paymentRef.split("__QRID__")[0] : "";
        let rawRef = withoutQrId;
        if (withoutQrId.includes("__DEEPLINK__")) {
          const dlParts = withoutQrId.split("__DEEPLINK__");
          rawRef = dlParts[0] || "";
          deeplinkUrl = dlParts[1] || "";
        }
        if (rawRef.includes("__QRURL__")) {
          const parts = rawRef.split("__QRURL__");
          qrString = parts[0] || "";
          qrCodeUrl = parts[1] || "";
        } else if (rawRef.startsWith("http")) {
          qrCodeUrl = rawRef;
        } else if (rawRef) {
          qrString = rawRef;
        }

        if (!qrCodeUrl && !qrString && dbDonation.status === "PENDING" && isPaymentGatewayConfigured()) {
          try {
            const liveStatus = await checkPaymentOrderStatus(dbDonation.invoiceId);
            if (liveStatus?.qrCodeUrl) {
              qrCodeUrl = liveStatus.qrCodeUrl;
              if (liveStatus.qrString && !qrString) {
                qrString = liveStatus.qrString;
              }
              const updatedRef = qrString ? `${qrString}__QRURL__${qrCodeUrl}` : qrCodeUrl;
              await prisma.donation.update({
                where: { invoiceId: dbDonation.invoiceId },
                data: { paymentRef: updatedRef },
              }).catch(() => {});
            }
          } catch {
          }
        }
      }

      return {
        id: dbDonation.id,
        invoiceId: dbDonation.invoiceId,
        accessToken: effectiveAccessToken,
        isAuthorized,
        campaignId: dbDonation.campaignId,
        campaignTitle: dbDonation.campaign?.title || "Sedekah Umum PABE",
        campaignSlug: dbDonation.campaign?.slug || "",
        campaignImage: dbDonation.campaign?.bannerUrl || null,
        categoryId: dbDonation.campaign?.categoryId || "",
        categorySlug: dbDonation.campaign?.category?.slug || "",
        categoryName: dbDonation.campaign?.category?.name || "",
        donationType: dbDonation.donationType,
        zakatType: dbDonation.zakatType || (dbDonation.donationType === "ZAKAT" ? "ZAKAT_PENGHASILAN" : null),
        amount: dbDonation.amount,
        uniqueCode: dbDonation.uniqueCode,
        adminFee: Math.max(0, dbDonation.totalAmount - dbDonation.amount - (dbDonation.uniqueCode || 0)),
        totalAmount: dbDonation.totalAmount,
        paymentChannelId: channel.id,
        paymentChannelName: channel.name,
        paymentChannelType: channel.type,
        virtualAccountNumber,
        billerCode,
        billKey,
        qrCodeUrl,
        qrString,
        deeplinkUrl,
        donorName: dbDonation.donorName,
        donorEmail: dbDonation.donorEmail || "",
        donorPhone: dbDonation.donorPhone,
        isAnonymous: dbDonation.isAnonymous,
        prayer: dbDonation.prayer || "",
        status: dbDonation.status,
        createdAt: dbDonation.createdAt ? dbDonation.createdAt.toISOString() : new Date().toISOString(),
        expiredAt: dbDonation.expiredAt ? dbDonation.expiredAt.toISOString() : null,
      };
    }
  } catch (error) {
    console.error("Prisma getDonationByInvoiceId error:", error);
  }

  return null;
}

import {
  updateDonationPrayer as updateDonationPrayerImpl,
  getRecentDonations,
} from "./donationPrayerService";

export async function updateDonationPrayer(params) {
  return updateDonationPrayerImpl(params);
}

/**
 * Atomically settles a donation as PAID and updates campaign metrics (idempotent)
 * @param {string} invoiceId
 * @param {Date} [paidAt]
 * @param {object} [options]
 * @param {number} [options.expectedAmount] - Nominal pelunasan dari payment gateway untuk verifikasi integritas
 * @returns {Promise<object|null>}
 */
export async function settleDonationStatus(invoiceId, paidAt = new Date(), options = {}) {
  if (!invoiceId) return null;

  const expectedAmount =
    options?.expectedAmount !== undefined && options?.expectedAmount !== null
      ? Number(options.expectedAmount)
      : null;

  let broadcastPayload = null;

  const settled = await prisma.$transaction(async (tx) => {
    const donation = await tx.donation.findUnique({
      where: { invoiceId },
      include: {
        campaign: {
          select: {
            id: true,
            title: true,
            slug: true,
            category: { select: { id: true, name: true, slug: true } },
          },
        },
      },
    });

    if (!donation) return null;

    if (expectedAmount !== null && !isNaN(expectedAmount) && expectedAmount > 0) {
      if (Math.abs(expectedAmount - Number(donation.totalAmount)) > 1) {
        console.error(
          `[PaymentIntegrity] Penolakan pelunasan: Nominal webhook (Rp ${expectedAmount}) tidak cocok dengan tagihan invoice ${invoiceId} (Rp ${donation.totalAmount})`
        );
        throw new Error(
          `Inkonsistensi nominal pembayaran: Diterima Rp ${expectedAmount}, tetapi tagihan invoice adalah Rp ${donation.totalAmount}.`
        );
      }
    }

    if (donation.status === "PAID") return donation;

    const previousStatus = donation.status;

    const updated = await tx.donation.update({
      where: { invoiceId },
      data: {
        status: "PAID",
        paidAt: paidAt || new Date(),
      },
    });

    if (donation.campaignId) {
      if (typeof tx.donation.aggregate === "function") {
        const agg = await tx.donation.aggregate({
          where: { campaignId: donation.campaignId, status: "PAID" },
          _sum: { amount: true },
          _count: { id: true },
        });
        await tx.campaign.update({
          where: { id: donation.campaignId },
          data: {
            collectedAmount: Number(agg._sum.amount || 0),
            donorCount: Number(agg._count.id || 0),
          },
        });
      } else {
        await tx.campaign.update({
          where: { id: donation.campaignId },
          data: {
            collectedAmount: { increment: donation.amount },
            donorCount: { increment: 1 },
          },
        });
      }
    }

    if (previousStatus === "EXPIRED" || previousStatus === "CANCELLED") {
      await tx.activityLog.create({
        data: {
          action: "PAYMENT_LATE_RECONCILIATION",
          targetType: "DONATION",
          targetId: donation.id,
          description: `Rekonsiliasi pembayaran terlambat (Late Settlement) untuk invoice ${invoiceId}. Status sebelumnya ${previousStatus} diperbarui menjadi PAID (Nominal: Rp ${donation.amount.toLocaleString("id-ID")}).`,
          userName: "SYSTEM_RECONCILER",
          userRole: "SYSTEM",
        },
      });
    }

    broadcastPayload = {
      id: updated.id,
      invoiceId: updated.invoiceId,
      donorName: updated.isAnonymous ? "Hamba Allah" : updated.donorName,
      rawDonorName: updated.donorName,
      donorEmail: updated.donorEmail ? maskEmail(updated.donorEmail) : "",
      donorPhone: updated.donorPhone || "",
      donorAvatar: updated.donorAvatar || null,
      isAnonymous: Boolean(updated.isAnonymous),
      amount: Number(updated.amount),
      totalAmount: Number(updated.totalAmount),
      paymentChannel: updated.paymentChannel,
      status: "PAID",
      campaignId: donation.campaignId || null,
      campaignTitle: donation.campaign?.title || "Donasi Umum",
      campaignSlug: donation.campaign?.slug || "",
      donationType: donation.donationType || updated.donationType || "CAMPAIGN",
      zakatType: donation.zakatType || updated.zakatType || null,
      categoryName: donation.campaign?.category?.name || "",
      categorySlug: donation.campaign?.category?.slug || "",
      prayer: updated.prayer || null,
      isPrayerHidden: Boolean(updated.isPrayerHidden),
      isPrayerPinned: Boolean(updated.isPrayerPinned),
      createdAt: updated.createdAt ? new Date(updated.createdAt).toISOString() : new Date().toISOString(),
      paidAt: updated.paidAt ? new Date(updated.paidAt).toISOString() : new Date().toISOString(),
    };

    return updated;
  });

  if (settled) {
    invalidatePaymentStatusCache(invoiceId);
    if (broadcastPayload) {
      try {
        broadcastAdminEvent("DONATION_PAID", broadcastPayload);
      } catch (sseErr) {
        console.warn("Peringatan: Gagal broadcast SSE admin:", sseErr?.message);
      }

      // Kirim email notifikasi ke internal pengurus/bendahara yayasan (jika disetel)
      try {
        const appUrl = (
          process.env.NEXT_PUBLIC_APP_URL ||
          process.env.NEXTAUTH_URL ||
          "http://localhost:3000"
        ).replace(/\/+$/, "");
        sendDonationAdminAlertEmail({
          invoiceId: settled.invoiceId,
          donorName: settled.isAnonymous ? "Hamba Allah" : settled.donorName,
          programTitle: broadcastPayload.campaignTitle || "Program Yayasan",
          amount: Number(settled.amount),
          paymentChannelName: settled.paymentChannel || "Digital Payment",
          paidAt: settled.paidAt || new Date(),
          donationType: broadcastPayload.donationType || settled.donationType || "CAMPAIGN",
          zakatType: broadcastPayload.zakatType || settled.zakatType || null,
          adminDashboardUrl: `${appUrl}/admin/transaksi?invoice=${encodeURIComponent(settled.invoiceId)}`,
        }).catch((alertEmailErr) => {
          console.warn("[DonationService] Alert email admin gagal dikirim:", alertEmailErr?.message);
        });
      } catch {}
    }

    if (settled.donorEmail && settled.donorEmail.includes("@")) {
      const appUrl = (
        process.env.NEXT_PUBLIC_APP_URL ||
        process.env.NEXTAUTH_URL ||
        "http://localhost:3000"
      ).replace(/\/+$/, "");
      const receiptUrl = `${appUrl}/invoice/${settled.invoiceId}?token=${settled.accessToken || ""}`;

      const receiptPayload = {
        to: settled.donorEmail,
        donorName: settled.isAnonymous ? "Hamba Allah" : settled.donorName,
        programTitle: broadcastPayload?.campaignTitle || "Program Donasi",
        amount: Number(settled.amount),
        invoiceId: settled.invoiceId,
        paidAt: settled.paidAt || new Date(),
        paymentChannelName: settled.paymentChannel || "Pembayaran Digital",
        prayer: settled.prayer || "",
        actionUrl: receiptUrl,
        donationType: broadcastPayload?.donationType || settled.donationType || "CAMPAIGN",
        zakatType: broadcastPayload?.zakatType || settled.zakatType || null,
        categoryName: broadcastPayload?.categoryName || "",
        categorySlug: broadcastPayload?.categorySlug || "",
      };

      sendDonationReceiptEmail(receiptPayload).catch((emailErr) => {
        console.warn("[DonationReceipt] Pengiriman email langsung gagal, memasukkan ke antrean retry:", emailErr?.message);
        enqueueNotification({
          type: NOTIFICATION_TYPE.DONATION_RECEIPT,
          recipientPhone: settled.donorEmail,
          payload: {
            donorEmail: settled.donorEmail,
            ...receiptPayload,
          },
          idempotencyKey: `receipt_${settled.invoiceId}`,
        })
          .then(() => {
            import("@/services/notificationWorkerService")
              .then(({ processNotificationQueue }) => {
                setTimeout(() => processNotificationQueue().catch(() => {}), 1000);
              })
              .catch(() => {});
          })
          .catch((qErr) => console.error("[DonationReceipt] Gagal memasukkan ke antrean notifikasi:", qErr?.message));
      });
    }
  }

  return settled;
}

export { getRecentDonations };
