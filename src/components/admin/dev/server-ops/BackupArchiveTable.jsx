"use client";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { formatBytes } from "@/lib/formatters";

const HEALTH_BADGE_MAP = {
  healthy: { label: "Terjadwal & Aman", variant: "success" },
  stale: { label: "Perlu Perhatian (> 26 jam)", variant: "warning" },
  empty: { label: "Belum Ada Backup", variant: "danger" },
};

function formatTimestamp(isoString) {
  if (!isoString) return "-";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

function SpinnerIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="w-3.5 h-3.5 animate-spin shrink-0"
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth="2.5"
        className="opacity-25"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BackupArchiveTable({
  backups,
  isLoading,
  onRefresh,
  downloadingKey,
  onDownload,
}) {
  const health = backups?.health || { status: "empty", label: "Belum Ada Backup" };
  const badge = HEALTH_BADGE_MAP[health.status] || HEALTH_BADGE_MAP.empty;
  const archives = backups?.archives || [];

  return (
    <section className="space-y-3 pt-2 border-t border-slate-200/80">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="text-sm font-medium text-slate-900">
            Riwayat Arsip Cloudflare R2
          </span>
          {archives.length > 0 && (
            <Badge variant={badge.variant} className="border-0">
              {badge.label}
            </Badge>
          )}
        </div>
        {onRefresh && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoading}
            onClick={onRefresh}
            className="self-start sm:self-auto shrink-0 rounded-lg bg-white inline-flex items-center gap-1.5"
          >
            {isLoading && <SpinnerIcon />}
            <span>{isLoading ? "Memuat..." : "Muat Ulang Data"}</span>
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-2 animate-pulse">
          {[1, 2, 3].map((row) => (
            <div key={row} className="h-11 rounded-xl bg-slate-200/70" />
          ))}
        </div>
      ) : !backups?.isConfigured ? (
        <p className="py-4 text-sm text-amber-700">
          Kredensial Cloudflare R2 belum lengkap di environment server.
        </p>
      ) : archives.length === 0 ? (
        <div className="py-5 text-center space-y-1">
          <p className="text-sm font-medium text-slate-800">
            Belum ada file backup di Cloudflare R2
          </p>
          <p className="text-xs text-slate-600">
            Jalankan{" "}
            <code className="rounded-md bg-slate-200/70 px-2 py-0.5 font-mono font-medium text-slate-800">
              ./scripts/backup-db.sh
            </code>{" "}
            di VPS atau buka bagian{" "}
            <span className="font-medium text-slate-800">Backup & Restore DB</span> di bawah.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200/70 border-y border-slate-200/70">
          {archives.map((item) => (
            <div
              key={item.key}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-sm font-mono font-medium text-slate-800 truncate">
                  {item.name}
                </p>
                <p className="text-xs text-slate-600">
                  {formatTimestamp(item.lastModified)} WIB · {formatBytes(item.size)}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={downloadingKey === item.key}
                onClick={() => onDownload(item.key)}
                className="shrink-0 rounded-lg bg-white inline-flex items-center gap-1.5"
              >
                {downloadingKey === item.key && <SpinnerIcon />}
                <span>{downloadingKey === item.key ? "Menyiapkan..." : "Unduh Arsip"}</span>
              </Button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
