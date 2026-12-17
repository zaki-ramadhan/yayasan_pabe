"use client";

import Image from "next/image";
import { ArrowRightUpIcon as ExternalLink } from "@solar-icons/react/linear/arrow-right-up";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/Button";
import { ASSET_PATHS } from "@/lib/assetConstants";

const EWALLET_CONFIG = {
  shopeepay: {
    label: "ShopeePay",
    logo: ASSET_PATHS.PAYMENTS.SHOPEEPAY,
    buttonClass:
      "bg-gradient-to-b from-orange-500 via-orange-600 to-orange-700 hover:from-orange-400 hover:via-orange-500 hover:to-orange-600 border-t border-t-orange-300 border-x border-x-orange-500 border-b-2 border-b-orange-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_3px_8px_rgba(234,88,12,0.3)]",
  },
  dana: {
    label: "DANA",
    logo: ASSET_PATHS.PAYMENTS.DANA,
    buttonClass:
      "bg-gradient-to-b from-sky-500 via-sky-600 to-blue-700 hover:from-sky-400 hover:via-sky-500 hover:to-blue-600 border-t border-t-sky-300 border-x border-x-sky-500 border-b-2 border-b-blue-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_3px_8px_rgba(2,132,199,0.3)]",
  },
  ovo: {
    label: "OVO",
    logo: ASSET_PATHS.PAYMENTS.OVO,
    buttonClass:
      "bg-gradient-to-b from-purple-600 via-purple-700 to-indigo-800 hover:from-purple-500 hover:via-purple-600 hover:to-indigo-700 border-t border-t-purple-400 border-x border-x-purple-600 border-b-2 border-b-purple-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_3px_8px_rgba(126,34,206,0.3)]",
  },
  gopay: {
    label: "GoPay",
    logo: ASSET_PATHS.PAYMENTS.GOPAY,
    buttonClass:
      "bg-gradient-to-b from-[#09BEF0] via-[#04AED7] to-[#028AB0] hover:from-[#22C9F5] hover:via-[#06B6E0] hover:to-[#0396BF] border-t border-t-[#67DDFB] border-x border-x-[#04AED7] border-b-2 border-b-[#015D78] shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_3px_8px_rgba(4,174,215,0.3)]",
  },
};

/**
 * Presentation component for E-Wallet payment channels (GoPay, ShopeePay, DANA, OVO).
 */
export function InvoiceEwalletSection({ donation }) {
  if (!donation) return null;

  const channelId = String(donation.paymentChannelId || "gopay").toLowerCase();
  const config = EWALLET_CONFIG[channelId] || {
    label: donation.paymentChannelName || "E-Wallet",
    logo: null,
  };
  const channelLabel = config.label;
  const hasDeeplink = Boolean(donation.deeplinkUrl);
  const hasQr = Boolean(donation.qrString || donation.qrCodeUrl);

  return (
    <div className="flex flex-col items-center justify-center py-4 space-y-5 text-center">
      {hasDeeplink ? (
        <div className="w-full max-w-xs space-y-4">
          {config.logo && (
            <div className="flex justify-center">
              <Image
                src={config.logo}
                alt={`Logo ${channelLabel}`}
                width={120}
                height={40}
                className="h-9 w-auto object-contain select-none"
              />
            </div>
          )}

          <div className="space-y-2.5">
            <Button
              asChild
              variant="primary3d"
              className={`w-full ${config.buttonClass || ""}`}
            >
              <a
                href={donation.deeplinkUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>Bayar via {channelLabel}</span>
                <ExternalLink className="w-4 h-4 shrink-0" />
              </a>
            </Button>
            <p className="text-xs text-slate-500">
              Status otomatis terverifikasi setelah pembayaran selesai.
            </p>
          </div>
        </div>
      ) : hasQr ? (
        <div className="bg-white flex flex-col items-center">
          <div className="relative w-[176px] h-[176px] sm:w-[192px] sm:h-[192px] overflow-hidden bg-white flex items-center justify-center">
            {donation.qrString ? (
              <QRCodeSVG
                value={donation.qrString}
                size={192}
                level="M"
                className="w-full h-full object-contain"
              />
            ) : (
              <Image
                src={donation.qrCodeUrl}
                alt={`Kode bayar ${channelLabel}`}
                width={192}
                height={192}
                unoptimized
                className="w-full h-full object-contain select-none"
              />
            )}
          </div>
        </div>
      ) : (
        <div className="w-full max-w-sm text-xs sm:text-sm text-slate-700 space-y-3">
          {config.logo && (
            <div className="flex justify-center">
              <Image
                src={config.logo}
                alt={`Logo ${channelLabel}`}
                width={110}
                height={36}
                className="h-8 w-auto object-contain select-none"
              />
            </div>
          )}
          <div className="space-y-1">
            <p className="font-medium text-slate-900">
              Menunggu konfirmasi di aplikasi {channelLabel}
            </p>
            <p className="text-slate-600">
              Buka aplikasi {channelLabel} pada ponsel Anda untuk menyetujui permintaan pembayaran ini.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
