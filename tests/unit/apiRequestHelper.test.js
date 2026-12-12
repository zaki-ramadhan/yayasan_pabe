import { describe, expect, it } from "vitest";
import { getSafeApiErrorMessage, parseJsonBody } from "@/lib/apiRequestHelper";

describe("apiRequestHelper", () => {
  describe("parseJsonBody", () => {
    it("returns parsed object for valid JSON object", async () => {
      const req = new Request("http://localhost/api/test", {
        method: "POST",
        body: JSON.stringify({ ok: true }),
      });
      const res = await parseJsonBody(req);
      expect(res.errorResponse).toBeNull();
      expect(res.data).toEqual({ ok: true });
    });

    it("returns 400 errorResponse for malformed JSON, array, or null", async () => {
      for (const raw of ["{bad json", "[1,2]", "null"]) {
        const req = new Request("http://localhost/api/test", {
          method: "POST",
          body: raw,
        });
        const res = await parseJsonBody(req);
        expect(res.data).toBeNull();
        expect(res.errorResponse?.status).toBe(400);
      }
    });
  });

  describe("getSafeApiErrorMessage", () => {
    it("masks Prisma and connection errors with fallback", () => {
      expect(getSafeApiErrorMessage({ code: "P2002", message: "Unique constraint" }, "Gagal")).toBe("Gagal");
      expect(getSafeApiErrorMessage({ name: "PrismaClientKnownRequestError", message: "db err" }, "Gagal")).toBe("Gagal");
      expect(getSafeApiErrorMessage({ message: "connect ECONNREFUSED 127.0.0.1:5432" }, "Gagal")).toBe("Gagal");
    });

    it("preserves intentional business validation messages", () => {
      expect(getSafeApiErrorMessage(new Error("Email sudah terdaftar."), "Gagal")).toBe("Email sudah terdaftar.");
    });
  });
});

