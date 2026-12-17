"use client";

import { useState } from "react";
import Image from "next/image";
import { DownloadIcon as Download } from "@solar-icons/react/line-duotone/download";
import { CopyIcon as Copy } from "@solar-icons/react/line-duotone/copy";
import { CheckIcon as Check } from "@solar-icons/react/line-duotone/check";
import { QRCodeSVG } from "qrcode.react";
import { ASSET_PATHS } from "@/lib/assetConstants";
import { copyToClipboard } from "@/lib/clipboard";
import { toast } from "@/hooks/useToast";

/**
 * Komponen presentasi kanal pembayaran QRIS (Dinamis / Gambar / Fallback)
 *
 * @param {object} props
 * @param {object} props.donation
 * @param {string} [props.effectiveSimulatorUrl]
 * @param {boolean} [props.showSimulatorTools]
 */
export function InvoiceQrisSection({
  donation,
  effectiveSimulatorUrl = "",
  showSimulatorTools = false,
}) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [copiedSimUrl, setCopiedSimUrl] = useState(false);

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const img = new window.Image();
      img.crossOrigin = "anonymous";
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = "/img/branding/payments/qris-standee.webp";
      });

      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);

      const pngBlob = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/png")
      );
      if (!pngBlob) throw new Error("Gagal mengonversi gambar QRIS.");

      const blobUrl = URL.createObjectURL(pngBlob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = "QRIS-Yayasan-Payung-Berkah.png";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
    } catch {
      toast.error("Gagal mengunduh gambar QRIS.");
    } finally {
      setIsDownloading(false);
    }
  };

  const handleCopySimulatorUrl = async () => {
    const success = await copyToClipboard(effectiveSimulatorUrl);
    if (success) {
      setCopiedSimUrl(true);
      toast.success("URL QR Simulator berhasil disalin.");
      setTimeout(() => setCopiedSimUrl(false), 2000);
    } else {
      toast.error("Gagal menyalin URL simulator.");
    }
  };

  return (
    <div className="flex flex-col items-center justify-center py-2 space-y-4 text-center">
      <div className="bg-white flex flex-col items-center">
        <div className="relative w-[176px] h-[176px] sm:w-[192px] sm:h-[192px] overflow-hidden bg-white flex items-center justify-center">
          {donation.qrString ? (
            <QRCodeSVG
              id="qris-svg-code"
              value={donation.qrString}
              size={192}
              level="M"
              className="w-full h-full object-contain"
            />
          ) : donation.qrCodeUrl ? (
            <Image
              src={donation.qrCodeUrl}
              alt="QRIS Resmi Yayasan Payung Berkah"
              width={192}
              height={192}
              unoptimized
              className="w-full h-full object-contain select-none"
            />
          ) : (
            <Image
              src={ASSET_PATHS.PAYMENTS.QRIS_BARCODE}
              alt="QRIS Resmi Yayasan Payung Berkah"
              width={192}
              height={192}
              priority
              className="w-full h-full object-contain select-none pointer-events-none"
            />
          )}
        </div>
      </div>

      <div className="space-y-0.5 text-center pt-0.5">
        <span className="text-base sm:text-lg font-semibold text-slate-900 tracking-tight block">
          YAYASAN PAYUNG BERKAH
        </span>
        <p className="text-xs text-slate-500 font-medium">
          NMID : <strong className="text-slate-800 font-semibold font-mono">ID1026604741144</strong>
        </p>
      </div>

      <div
        className={`flex flex-col sm:flex-row items-center justify-center gap-2 w-full ${
          showSimulatorTools ? "max-w-sm" : "max-w-xs"
        } pt-1`}
      >
        <button
          type="button"
          onClick={handleDownload}
          disabled={isDownloading}
          className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-medium transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
        >
          <Download className="w-4 h-4 text-slate-300" />
          <span>{isDownloading ? "Mengunduh..." : "Unduh QRIS"}</span>
        </button>

        {showSimulatorTools && (
          <button
            type="button"
            onClick={handleCopySimulatorUrl}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium transition-colors shadow-2xs cursor-pointer shrink-0"
            title="Salin URL gambar QR untuk ditempel di Midtrans Payment Simulator (Hanya aktif di Development)"
          >
            {copiedSimUrl ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>URL Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-500" />
                <span>Salin URL Simulator</span>
              </>
            )}
          </button>
        )}
      </div>

      <p className="text-xs text-slate-500 leading-relaxed">
        Mendukung semua aplikasi berlogo QRIS.
      </p>
    </div>
  );
}

