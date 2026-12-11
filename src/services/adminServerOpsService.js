import fs from "node:fs/promises";
import os from "node:os";
import {
  createPresignedDownloadUrl,
  isR2Configured,
  listR2Objects,
} from "@/lib/r2Storage";

export const BACKUP_R2_PREFIX = "backups/database/";
const STALE_BACKUP_HOURS = 26;

/**
 * Validate that an R2 object key belongs strictly to the database backup prefix.
 * @param {string} key
 * @returns {string}
 */
export function validateBackupObjectKey(key) {
  const cleanKey = typeof key === "string" ? key.trim() : "";
  if (
    !cleanKey ||
    !cleanKey.startsWith(BACKUP_R2_PREFIX) ||
    cleanKey.includes("..") ||
    cleanKey.length <= BACKUP_R2_PREFIX.length
  ) {
    throw new Error("Kunci arsip backup tidak valid atau di luar direktori yang diizinkan.");
  }
  return cleanKey;
}

/**
 * Evaluate backup freshness based on the newest archive timestamp.
 * @param {string|Date|null} latestLastModified
 * @param {number} [nowMs]
 */
export function evaluateBackupHealth(latestLastModified, nowMs = Date.now()) {
  if (!latestLastModified) {
    return {
      status: "empty",
      label: "Belum Ada Backup",
      ageHours: null,
    };
  }

  const parsedMs = new Date(latestLastModified).getTime();
  if (!Number.isFinite(parsedMs)) {
    return {
      status: "empty",
      label: "Timestamp Tidak Valid",
      ageHours: null,
    };
  }

  const ageHours = Math.max(0, Math.round(((nowMs - parsedMs) / (1000 * 60 * 60)) * 10) / 10);
  if (ageHours > STALE_BACKUP_HOURS) {
    return {
      status: "stale",
      label: "Perlu Perhatian (> 26 jam)",
      ageHours,
    };
  }

  return {
    status: "healthy",
    label: "Terjadwal & Aman",
    ageHours,
  };
}

/**
 * Collect host/container disk capacity and memory metrics using Node built-ins.
 */
export async function getVpsSystemMetrics() {
  const totalMemBytes = os.totalmem();
  const freeMemBytes = os.freemem();
  const usedMemBytes = Math.max(0, totalMemBytes - freeMemBytes);
  const memPercent = totalMemBytes > 0 ? Math.round((usedMemBytes / totalMemBytes) * 1000) / 10 : 0;

  let disk = {
    available: false,
    mountPath: "/",
    totalBytes: 0,
    usedBytes: 0,
    freeBytes: 0,
    usedPercent: 0,
    status: "unknown",
  };

  try {
    const targetPath = process.platform === "win32" ? process.cwd() : "/";
    const stats = await fs.statfs(targetPath);
    const blockSize = Number(stats.bsize) || 0;
    const totalBytes = Number(stats.blocks) * blockSize;
    const freeBytes = Number(stats.bavail) * blockSize;
    const usedBytes = Math.max(0, totalBytes - freeBytes);
    const usedPercent = totalBytes > 0 ? Math.round((usedBytes / totalBytes) * 1000) / 10 : 0;

    let status = "healthy";
    if (usedPercent >= 90) status = "critical";
    else if (usedPercent >= 80) status = "warning";

    disk = {
      available: true,
      mountPath: targetPath,
      totalBytes,
      usedBytes,
      freeBytes,
      usedPercent,
      status,
    };
  } catch {
    disk.available = false;
  }

  return {
    hostname: os.hostname(),
    platform: `${os.type()} (${os.arch()})`,
    uptimeSeconds: Math.round(os.uptime()),
    loadAvg: os.loadavg().map((v) => Math.round(v * 100) / 100),
    memory: {
      totalBytes: totalMemBytes,
      usedBytes: usedMemBytes,
      freeBytes: freeMemBytes,
      usedPercent: memPercent,
    },
    disk,
    collectedAt: new Date().toISOString(),
  };
}

/**
 * List PostgreSQL backup archives stored in Cloudflare R2 under backups/database/.
 */
export async function getDatabaseBackupOverview() {
  if (!isR2Configured()) {
    return {
      isConfigured: false,
      prefix: BACKUP_R2_PREFIX,
      totalCount: 0,
      totalBytes: 0,
      health: evaluateBackupHealth(null),
      archives: [],
    };
  }

  const { objects } = await listR2Objects({ prefix: BACKUP_R2_PREFIX, maxKeys: 100 });

  const archives = objects
    .filter((obj) => obj.key && obj.key !== BACKUP_R2_PREFIX)
    .map((obj) => ({
      key: obj.key,
      name: obj.key.slice(BACKUP_R2_PREFIX.length),
      size: obj.size || 0,
      lastModified:
        obj.lastModified instanceof Date
          ? obj.lastModified.toISOString()
          : String(obj.lastModified || ""),
    }))
    .sort((a, b) => new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime());

  const totalBytes = archives.reduce((acc, item) => acc + item.size, 0);
  const latest = archives[0] || null;

  return {
    isConfigured: true,
    prefix: BACKUP_R2_PREFIX,
    totalCount: archives.length,
    totalBytes,
    health: evaluateBackupHealth(latest?.lastModified || null),
    archives,
  };
}

/**
 * Create a short-lived signed download URL for an authorized R2 backup archive.
 * @param {string} key
 */
export async function createBackupDownloadLink(key) {
  const validKey = validateBackupObjectKey(key);
  const filename = validKey.slice(BACKUP_R2_PREFIX.length).split("/").pop() || "backup.dump";
  const url = await createPresignedDownloadUrl(validKey, {
    expiresIn: 300,
    downloadFilename: filename,
  });
  return { url, filename, expiresInSeconds: 300 };
}

