"use client";

import { useEffect, useState } from "react";
import { toast } from "@/hooks/useToast";
import { VpsStorageCard } from "./VpsStorageCard";
import { BackupArchiveTable } from "./BackupArchiveTable";
import { OpsRunbookSection } from "./OpsRunbookSection";
import { DB_BACKUP_RUNBOOK, DOCKER_CLEANUP_RUNBOOK } from "./opsRunbookData";

const SYSTEM_POLL_INTERVAL_MS = 5000;

export function AdminServerOpsView({ initialData }) {
  const [data, setData] = useState(initialData);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let isMounted = true;

    const pollSystemMetrics = async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const res = await fetch("/api/admin/dev/server-ops?scope=system", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = await res.json();
        if (!isMounted || !json?.success || !json?.data?.system) return;
        setData((prev) => ({
          ...prev,
          system: json.data.system,
        }));
      } catch {
        // Ignore transient polling errors; manual refresh handles explicit errors
      }
    };

    const intervalId = setInterval(pollSystemMetrics, SYSTEM_POLL_INTERVAL_MS);
    const handleVisibility = () => {
      if (!document.hidden) pollSystemMetrics();
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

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
