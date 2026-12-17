"use client";

import { useState, useEffect, useMemo, useSyncExternalStore } from "react";
import { toast } from "@/hooks/useToast";
import { copyToClipboard } from "@/lib/clipboard";
import { PAYMENT_CHANNELS } from "@/data/paymentChannels";
import { PostDonationPrayerForm } from "@/components/donation/PostDonationPrayerForm";
import { saveDonorInvoice } from "@/lib/donorStorage";
import { InvoicePaymentMethod } from "@/components/invoice/InvoicePaymentMethod";
import { InvoicePaymentInstructions } from "@/components/invoice/InvoicePaymentInstructions";
import { InvoiceReceiptCard } from "@/components/invoice/InvoiceReceiptCard";
import { InvoiceActions } from "@/components/invoice/InvoiceActions";
import { DevInvoiceSandboxBar } from "@/components/invoice/DevInvoiceSandboxBar";
import { useDonationStatusPolling } from "@/hooks/useDonationStatusPolling";
import { isZisTransaction, buildDonationShareText } from "@/lib/zisFilter";

export {
  InvoicePaymentMethod,
  InvoicePaymentInstructions,
  InvoiceReceiptCard,
  InvoiceActions,
  DevInvoiceSandboxBar,
};

const emptySubscribe = () => () => {};
const getClientOrigin = () =>
  typeof window !== "undefined" ? window.location.origin : "https://payungberkah.or.id";
const getServerOrigin = () =>
  process.env.NEXT_PUBLIC_APP_URL || "https://payungberkah.or.id";

export function InvoiceDisplay({ donation: initialDonation, activeGateway = "" }) {
  const [currentStatus, setCurrentStatus] = useState(initialDonation?.status || "PENDING");
  const [paidAt, setPaidAt] = useState(initialDonation?.paidAt || null);
  const [copiedVa, setCopiedVa] = useState(false);
  const [copiedInvoice, setCopiedInvoice] = useState(false);
  const [timeLeft, setTimeLeft] = useState({ hours: 23, minutes: 59, seconds: 59 });
  const [activePrayer, setActivePrayer] = useState(initialDonation?.prayer || "");

  const [prevInitialStatus, setPrevInitialStatus] = useState(initialDonation?.status);
  const [prevInitialPaidAt, setPrevInitialPaidAt] = useState(initialDonation?.paidAt);

  if (initialDonation?.status !== prevInitialStatus) {
    setPrevInitialStatus(initialDonation?.status);
    setCurrentStatus(initialDonation?.status || "PENDING");
  }

  if (initialDonation?.paidAt !== prevInitialPaidAt) {
    setPrevInitialPaidAt(initialDonation?.paidAt);
    setPaidAt(initialDonation?.paidAt || null);
  }

  const handleStatusChange = (newStatus, newPaidAt) => {
    setCurrentStatus(newStatus);
    if (newPaidAt) {
      setPaidAt(newPaidAt);
    }
  };

  useDonationStatusPolling({
    invoiceId: initialDonation?.invoiceId,
    currentStatus,
    onStatusChange: (newStatus, newPaidAt) => {
      handleStatusChange(newStatus, newPaidAt);
      if (newStatus === "PAID" || newStatus === "SETTLEMENT") {
        toast.success("Alhamdulillah! Pembayaran donasi Anda berhasil diverifikasi.");
        if (typeof window !== "undefined") {
          const detail = {
            id: initialDonation?.id || initialDonation?.invoiceId,
            donor: initialDonation?.donor || initialDonation?.donorName || "Hamba Allah",
            amount: initialDonation?.amount,
            campaignTitle: initialDonation?.campaign?.title || initialDonation?.campaignTitle || "Program Kebaikan Yayasan PABE",
          };
          window.dispatchEvent(new CustomEvent("pabe:new-donation", { detail }));
          try {
            if (typeof BroadcastChannel !== "undefined") {
              const bc = new BroadcastChannel("pabe_donations_channel");
              bc.postMessage(detail);
              bc.close();
            }
          } catch {}
        }
      } else if (newStatus === "EXPIRED") {
        toast.error("Waktu pembayaran untuk invoice ini telah kedaluwarsa.");
      } else if (newStatus === "CANCELLED") {
        toast.info("Invoice donasi ini telah dibatalkan.");
      }
    },
  });

  const donation = useMemo(
    () => ({
      ...initialDonation,
      status: currentStatus,
      paidAt: paidAt || initialDonation?.paidAt,
    }),
    [initialDonation, currentStatus, paidAt]
  );

  useEffect(() => {
    if (donation?.invoiceId) {
      saveDonorInvoice({
        invoiceId: donation.invoiceId,
        campaignSlug: donation.campaignSlug || "",
        donorName: donation.donorName,
        isAnonymous: donation.isAnonymous,
        hasPrayer: Boolean(activePrayer && activePrayer.trim()),
      });
    }
  }, [
    donation?.invoiceId,
    donation?.campaignSlug,
    donation?.donorName,
    donation?.isAnonymous,
    activePrayer,
  ]);

  useEffect(() => {
    if (!donation?.expiredAt || currentStatus !== "PENDING") {
      return;
    }

    const targetTime = new Date(donation.expiredAt).getTime();
    let interval = null;

    const updateTimer = () => {
      const now = Date.now();
      const difference = targetTime - now;

      if (difference <= 0) {
        setTimeLeft({ hours: 0, minutes: 0, seconds: 0 });
        setCurrentStatus("EXPIRED");
        if (interval) clearInterval(interval);
        return;
      }

      const hours = Math.floor(difference / (1000 * 60 * 60));
      const minutes = Math.floor((difference / (1000 * 60)) % 60);
      const seconds = Math.floor((difference / 1000) % 60);

      setTimeLeft({ hours, minutes, seconds });
    };

    updateTimer();
    if (targetTime > Date.now()) {
      interval = setInterval(updateTimer, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [donation?.expiredAt, currentStatus]);

  const effectiveTimeLeft =
    currentStatus === "PENDING"
      ? timeLeft
      : { hours: 0, minutes: 0, seconds: 0 };

  const handleCopyVa = async (text) => {
    const success = await copyToClipboard(text);
    if (success) {
      setCopiedVa(true);
      toast.success("Nomor Virtual Account berhasil disalin.");
      setTimeout(() => setCopiedVa(false), 2000);
    } else {
      toast.error("Gagal menyalin nomor Virtual Account.");
    }
  };

  const handleCopyInvoiceId = async (e) => {
    const spanEl = e?.currentTarget?.querySelector?.("span");
    if (typeof window !== "undefined" && window.getSelection && spanEl) {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(spanEl);
      selection.removeAllRanges();
      selection.addRange(range);
    }
    const success = await copyToClipboard(donation?.invoiceId);
    if (success) {
      setCopiedInvoice(true);
      toast.success(`Nomor invoice ${donation?.invoiceId} berhasil disalin.`);
      setTimeout(() => setCopiedInvoice(false), 2000);
    } else {
      toast.error("Gagal menyalin nomor invoice.");
    }
  };

  const channelInfo =
    PAYMENT_CHANNELS.find((c) => c.id === donation.paymentChannelId) || PAYMENT_CHANNELS[0];

  const campaignImage = donation.campaignImage || donation.campaign?.imageUrl || "";

  const shareOrigin = useSyncExternalStore(
    emptySubscribe,
    getClientOrigin,
    getServerOrigin
  );

  const shareText = encodeURIComponent(
    buildDonationShareText(donation, shareOrigin)
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <div className="lg:col-span-7 space-y-4">
        <div className="bg-white rounded-xl border border-slate-300 px-5 pt-5 pb-3.5 sm:px-6 sm:pt-6 sm:pb-4 space-y-4 shadow-xs">
          <InvoicePaymentMethod
            donation={donation}
            copiedVa={copiedVa}
            onCopyVa={handleCopyVa}
            onStatusChange={handleStatusChange}
          />
          {donation.status !== "PAID" && (
            <InvoicePaymentInstructions
              channelName={donation.paymentChannelName}
              instructions={channelInfo?.instructions || []}
            />
          )}
        </div>
        {process.env.NODE_ENV === "development" && (
          <DevInvoiceSandboxBar
            donation={donation}
            activeGateway={activeGateway}
            onStatusChange={handleStatusChange}
          />
        )}
      </div>

      <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-20">
        <InvoiceReceiptCard
          donation={donation}
          timeLeft={effectiveTimeLeft}
          copiedInvoice={copiedInvoice}
          onCopyInvoiceId={handleCopyInvoiceId}
          activePrayer={activePrayer}
          campaignImage={campaignImage}
        />

        {!activePrayer && donation.status === "PAID" && (
          <PostDonationPrayerForm
            invoiceId={donation.invoiceId}
            accessToken={donation.accessToken || ""}
            campaignSlug={donation.campaignSlug || ""}
            donorName={donation.donorName}
            defaultAnonymous={donation.isAnonymous}
            className="bg-white rounded-xl border border-slate-300 p-5 shadow-xs space-y-3"
            onSuccess={(data) => {
              setActivePrayer(data.prayer);
            }}
          />
        )}

        <InvoiceActions
          shareText={shareText}
          catalogHref={isZisTransaction(donation) ? "/zis" : "/program"}
        />
      </div>
    </div>
  );
}
