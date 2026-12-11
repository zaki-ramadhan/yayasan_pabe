import { describe, expect, it } from "vitest";
import {
  BACKUP_R2_PREFIX,
  evaluateBackupHealth,
  getVpsSystemMetrics,
  validateBackupObjectKey,
} from "@/services/adminServerOpsService";
import { isDeveloperEmail } from "@/lib/infrastructureConstants";

describe("adminServerOpsService", () => {
  describe("validateBackupObjectKey", () => {
    it("accepts keys inside backups/database/", () => {
      const key = `${BACKUP_R2_PREFIX}db_yayasan_2026-12-11_02-00-00.dump`;
      expect(validateBackupObjectKey(key)).toBe(key);
    });

    it("rejects keys outside backup prefix or containing path traversal", () => {
      expect(() => validateBackupObjectKey("")).toThrow();
      expect(() => validateBackupObjectKey(BACKUP_R2_PREFIX)).toThrow();
      expect(() => validateBackupObjectKey("media/banner.png")).toThrow();
      expect(() => validateBackupObjectKey("backups/database/../.env")).toThrow();
    });
  });

  describe("evaluateBackupHealth", () => {
    const now = new Date("2026-12-11T12:00:00.000Z").getTime();

    it("returns empty when no backup exists", () => {
      expect(evaluateBackupHealth(null, now).status).toBe("empty");
      expect(evaluateBackupHealth("invalid-date", now).status).toBe("empty");
    });

    it("returns healthy when latest backup is within 26 hours", () => {
      const recent = new Date(now - 10 * 60 * 60 * 1000).toISOString();
      const res = evaluateBackupHealth(recent, now);
      expect(res.status).toBe("healthy");
      expect(res.ageHours).toBe(10);
    });

    it("returns stale when latest backup is older than 26 hours", () => {
      const old = new Date(now - 30 * 60 * 60 * 1000).toISOString();
      const res = evaluateBackupHealth(old, now);
      expect(res.status).toBe("stale");
      expect(res.ageHours).toBe(30);
    });
  });

  describe("getVpsSystemMetrics", () => {
    it("collects memory and disk capacity metrics", async () => {
      const metrics = await getVpsSystemMetrics();
      expect(metrics.memory.totalBytes).toBeGreaterThan(0);
      expect(metrics.memory.usedPercent).toBeGreaterThanOrEqual(0);
      expect(metrics.disk.available).toBe(true);
      expect(metrics.disk.totalBytes).toBeGreaterThan(0);
    });
  });

  describe("developer email whitelist boundary", () => {
    it("allows only developer emails and excludes foundation super admin email", () => {
      expect(isDeveloperEmail("zakiram4dhan@gmail.com")).toBe(true);
      expect(isDeveloperEmail("piscokpiscok2610@gmail.com")).toBe(true);
      expect(isDeveloperEmail("yayasanpayungberkah@gmail.com")).toBe(false);
    });
  });
});

