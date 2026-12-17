"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BoltIcon as Zap } from "@solar-icons/react/line-duotone/bolt";
import { ClockCircleIcon as Clock } from "@solar-icons/react/line-duotone/clock-circle";
import { RestartIcon as RotateCcw } from "@solar-icons/react/line-duotone/restart";
import { ArrowRightUpIcon as ExternalLink } from "@solar-icons/react/linear/arrow-right-up";
import { CopyIcon as Copy } from "@solar-icons/react/line-duotone/copy";
import { CheckIcon as Check } from "@solar-icons/react/line-duotone/check";
import { CodeCircleIcon as Terminal } from "@solar-icons/react/line-duotone/code-circle";
import { CloseCircleIcon as XCircle } from "@solar-icons/react/line-duotone/close-circle";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { safeFetch } from "@/lib/safeFetch";
import { toast } from "@/hooks/useToast";
import { copyToClipboard } from "@/lib/clipboard";

/**
 * Panel alat bantu pengujian simulator khusus mode development (process.env.NODE_ENV === "development").
 * Memungkinkan pengujian transaksi (lunas, expired, reset) tanpa perlu switch ke akun Super Admin.
 */
export function DevInvoiceSandboxBar({ donation, activeGateway = "", onStatusChange }) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  if (!donation?.invoiceId) return null;

  const invoiceId = donation.invoiceId;
  const isPending = donation.status === "PENDING";
  const isPaid = donation.status === "PAID";
  const isExpired = donation.status === "EXPIRED";
  const isCancelled = donation.status === "CANCELLED";

  const isQris = donation.paymentChannelType === "QRIS" || donation.paymentChannelId === "qris";
  const isVirtualAccount =
    donation.paymentChannelType === "VA" ||
    String(donation.paymentChannelId).includes("va") ||
    Boolean(donation.virtualAccountNumber);

  const isXendit = activeGateway === "xendit";
  const simulatorUrl = isXendit
    ? "https://dashboard.xendit.co/transactions"
    : isQris
    ? "https://simulator.sandbox.midtrans.com/qris/index"
    : isVirtualAccount
    ? "https://simulator.sandbox.midtrans.com/openapi/va/index"
    : null;

  const simCopyValue = isXendit
    ? isVirtualAccount
      ? donation.virtualAccountNumber || donation.billKey || ""
      : ""
    : isQris
    ? donation.qrCodeUrl || ""
    : isVirtualAccount
    ? donation.virtualAccountNumber || donation.billKey || ""
    : "";

  const handleSimulate = async (action) => {
    setIsLoading(true);
    try {
      const res = await safeFetch("/api/dev/simulate-donation-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId, action }),
      });
      const data = await res.json();

      if (data.success) {
        toast.success(data.message);
        onStatusChange?.(data.status, data.paidAt);
        if ((action === "SET_PAID" || action === "PAID" || action === "XENDIT_TEST_PAID") && typeof window !== "undefined") {
          const detail = {
            id: donation?.id || donation?.invoiceId,
            donor: donation?.donor || donation?.donorName || "Hamba Allah",
            amount: donation?.amount,
            campaignTitle: donation?.campaign?.title || donation?.campaignTitle || "Program Kebaikan Yayasan PABE",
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
        router.refresh();
      } else {
        toast.error(data.message || "Gagal memproses simulasi status.");
      }
    } catch {
      toast.error("Terjadi kendala jaringan saat menjalankan simulasi.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopySimValue = async () => {
    if (!simCopyValue) return;
    const ok = await copyToClipboard(simCopyValue);
    if (ok) {
      setCopiedKey(true);
      toast.success(isQris ? "URL QR Simulator disalin!" : "Nomor VA Simulator disalin!");
      setTimeout(() => setCopiedKey(false), 2000);
    }
  };

  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
            <Terminal className="w-3.5 h-3.5" />
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-900 uppercase tracking-wider block">
              Sandbox Testing Simulator
            </span>
            <span className="text-xs text-slate-600 font-normal">
              Dev Mode · Status saat ini:{" "}
              <strong className="font-semibold text-slate-900">{donation.status}</strong>
            </span>
          </div>
        </div>
        <Badge variant="secondary" className="shrink-0">
          Dev Only
        </Badge>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        {!isPaid && (
          <Button
            type="button"
            size="sm"
            onClick={() => handleSimulate("XENDIT_TEST_PAID")}
            disabled={isLoading}
            isLoading={isLoading}
            className="h-8 px-3 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {!isLoading && <Zap className="w-3.5 h-3.5 text-sky-400" />}
            <span>Simulasi Bayar Xendit</span>
          </Button>
        )}

        {!isPaid && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleSimulate("PAID")}
            disabled={isLoading}
            isLoading={isLoading}
            className="h-8 px-3 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 rounded-lg gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {!isLoading && <Zap className="w-3.5 h-3.5 text-emerald-600" />}
            <span>{isXendit ? "Simulasi Lokal (DB Only)" : "Simulasi Bayar Lunas"}</span>
          </Button>
        )}

        {!isExpired && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleSimulate("EXPIRED")}
            disabled={isLoading}
            isLoading={isLoading}
            className="h-8 px-3 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 rounded-lg gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {!isLoading && <Clock className="w-3.5 h-3.5 text-rose-600" />}
            <span>Waktu Habis</span>
          </Button>
        )}

        {!isCancelled && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleSimulate("CANCELLED")}
            disabled={isLoading}
            isLoading={isLoading}
            className="h-8 px-3 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 rounded-lg gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {!isLoading && <XCircle className="w-3.5 h-3.5 text-slate-500" />}
            <span>Batal</span>
          </Button>
        )}

        {!isPending && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleSimulate("RESET_PENDING")}
            disabled={isLoading}
            isLoading={isLoading}
            className="h-8 px-3 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 rounded-lg gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {!isLoading && <RotateCcw className="w-3.5 h-3.5 text-slate-500" />}
            <span>Reset ke Pending</span>
          </Button>
        )}

        {simCopyValue && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopySimValue}
            className="h-8 px-3 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 gap-1.5 cursor-pointer rounded-lg"
            title={isQris ? "Salin URL gambar QR" : "Salin nomor Virtual Account"}
          >
            {copiedKey ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Disalin</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-500" />
                <span>{isQris ? "Salin QR URL" : "Salin No. VA"}</span>
              </>
            )}
          </Button>
        )}

        {simulatorUrl && (
          <a
            href={simulatorUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 rounded-lg border border-slate-300 transition-colors"
          >
            <span>{isXendit ? "Xendit Dashboard" : "Midtrans Simulator"}</span>
            <ExternalLink className="w-3 h-3 text-slate-500" />
          </a>
        )}
      </div>
    </div>
  );
}
