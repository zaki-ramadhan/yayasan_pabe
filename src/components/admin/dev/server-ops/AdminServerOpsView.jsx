"use client";

import { useState } from "react";
import { toast } from "@/hooks/useToast";
import { VpsStorageCard } from "./VpsStorageCard";
import { BackupArchiveTable } from "./BackupArchiveTable";
import { OpsRunbookSection } from "./OpsRunbookSection";
import { DB_BACKUP_RUNBOOK, DOCKER_CLEANUP_RUNBOOK } from "./opsRunbookData";

export function AdminServerOpsView({ initialData }) {
  const [data, setData] = useState(initialData);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [downloadingKey, setDownloadingKey] = useState(null);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/admin/dev/server-ops", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.message || "Gagal memuat data server.");
      }
      setData(json.data);
      toast.success("Data monitoring diperbarui");
    } catch (err) {
      const msg = err?.message || "Gagal memperbarui metrik server.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleDownloadArchive = async (key) => {
    setDownloadingKey(key);
    try {
      const res = await fetch("/api/admin/dev/server-ops/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data?.url) {
        throw new Error(json?.message || "Gagal membuat tautan unduhan.");
      }
      window.open(json.data.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(err?.message || "Gagal mengunduh arsip backup.");
    } finally {
      setDownloadingKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {errorMsg && (
        <div className="rounded-xl bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-700">
          {errorMsg}
        </div>
      )}

      <VpsStorageCard system={data?.system} backups={data?.backups} />

      <BackupArchiveTable
        backups={data?.backups}
        isLoading={isRefreshing}
        onRefresh={handleRefresh}
        downloadingKey={downloadingKey}
        onDownload={handleDownloadArchive}
      />

      <OpsRunbookSection
        sections={[
          {
            id: "db-backup",
            title: "Backup & Restore DB",
            note: "Salinan darurat offline tersedia di `docs/SERVER_OPS_AND_BACKUP.md`.",
            items: DB_BACKUP_RUNBOOK,
          },
          {
            id: "docker-ops",
            title: "Docker & Cleanup",
            note: "Hindari `docker volume prune` saat `yayasan-db` mati agar `postgres_data` tidak terhapus.",
            items: DOCKER_CLEANUP_RUNBOOK,
          },
        ]}
      />
    </div>
  );
}
