"use client";

import Image from "next/image";
import { SsdSquareIcon } from "@solar-icons/react/bold/ssd-square";
import { CpuIcon } from "@solar-icons/react/bold/cpu";
import { DatabaseIcon } from "@solar-icons/react/bold/database";
import { ClockCircleIcon } from "@solar-icons/react/bold/clock-circle";
import { formatBytes } from "@/lib/formatters";

function formatUptime(totalSeconds) {
  const sec = Number(totalSeconds) || 0;
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (days > 0) return `${days}h ${hours}j ${mins}m`;
  if (hours > 0) return `${hours}j ${mins}m`;
  return `${mins} Menit`;
}

export function VpsStorageCard({ system, backups }) {
  const disk = system?.disk || {};
  const memory = system?.memory || {};
  const backupHealth = backups?.health || { status: "empty" };

  const cards = [
    {
      label: "Sisa Storage VPS",
      value: disk.available ? formatBytes(disk.freeBytes) : "N/A",
      detailValue: disk.available
        ? `Dari ${formatBytes(disk.totalBytes)} (${(100 - disk.usedPercent).toFixed(0)}%)`
        : "Cek via df -h",
      radialColor:
        disk.status === "critical"
          ? "#E11D48"
          : disk.status === "warning"
            ? "#D97706"
            : "#10B981",
      Icon: SsdSquareIcon,
    },
    {
      label: "Penggunaan RAM",
      value: `${memory.usedPercent || 0}%`,
      detailValue: `Sisa ${formatBytes(memory.freeBytes || 0)}`,
      radialColor: "#0284C7",
      Icon: CpuIcon,
    },
    {
      label: "Arsip Backup R2",
      value: `${backups?.totalCount || 0} Berkas`,
      detailValue: formatBytes(backups?.totalBytes || 0),
      radialColor:
        backupHealth.status === "healthy"
          ? "#10B981"
          : backupHealth.status === "stale"
            ? "#D97706"
            : "#E11D48",
      Icon: DatabaseIcon,
    },
    {
      label: "Uptime Sistem",
      value: formatUptime(system?.uptimeSeconds),
      detailValue: system?.hostname || "-",
      radialColor: "#D97706",
      Icon: ClockCircleIcon,
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5">
      {cards.map((card) => {
        const CardIcon = card.Icon;
        return (
          <div key={card.label} className="relative w-full aspect-[363/224]">
            <Image
              src="/img/frames/folder-admin.svg"
              alt=""
              aria-hidden="true"
              draggable={false}
              fill
              priority
              sizes="(max-width: 1024px) 50vw, 25vw"
              className="object-fill pointer-events-none select-none"
            />

            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none select-none opacity-7"
              style={{
                background: `radial-gradient(ellipse at 100% 100%, ${card.radialColor} 0%, transparent 72%)`,
                WebkitMaskImage: 'url("/img/frames/folder-admin.svg?v=3")',
                maskImage: 'url("/img/frames/folder-admin.svg?v=3")',
                WebkitMaskSize: "100% 100%",
                maskSize: "100% 100%",
                WebkitMaskRepeat: "no-repeat",
                maskRepeat: "no-repeat",
              }}
            />

            <div
              aria-hidden="true"
              className="absolute inset-[2px] pointer-events-none select-none overflow-hidden"
              style={{
                WebkitMaskImage: 'url("/img/frames/folder-admin.svg?v=3")',
                maskImage: 'url("/img/frames/folder-admin.svg?v=3")',
                WebkitMaskSize: "100% 100%",
                maskSize: "100% 100%",
                WebkitMaskRepeat: "no-repeat",
                maskRepeat: "no-repeat",
              }}
            >
              <CardIcon
                style={{ color: card.radialColor }}
                className="absolute -right-7 -bottom-7 w-20 h-20 sm:w-24 sm:h-24 -rotate-12 opacity-[0.06]"
              />
            </div>

            <div className="relative z-10 h-full flex flex-col justify-end pb-2.5 sm:pb-3.5 md:pb-4 px-2.5 sm:px-4 md:px-4.5 space-y-0.5">
              <span className="text-xs sm:text-sm font-medium text-slate-700 block leading-tight truncate">
                {card.label}
              </span>
              <div className="text-base sm:text-xl font-medium text-slate-900 truncate">
                {card.value}
              </div>
              {card.detailValue && (
                <p className="text-xs sm:text-sm text-slate-600 font-normal leading-tight truncate mt-0.5 tabular-nums">
                  {card.detailValue}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
