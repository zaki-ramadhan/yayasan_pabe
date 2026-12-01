import { describe, it, expect, vi } from "vitest";
import { isNonStructuralTechTitle } from "@/constants/staffConstants";

describe("Penyaringan Jabatan Teknis Non-Struktural (isNonStructuralTechTitle)", () => {
  it("mengidentifikasi jabatan pengurus yayasan yang sah sebagai struktural (lolos publik)", () => {
    expect(isNonStructuralTechTitle("Ketua Yayasan")).toBe(false);
    expect(isNonStructuralTechTitle("Sekretaris")).toBe(false);
    expect(isNonStructuralTechTitle("Bendahara")).toBe(false);
    expect(isNonStructuralTechTitle("Kepala Divisi Program & Operasional")).toBe(false);
    expect(isNonStructuralTechTitle("Dewan Pembina Yayasan")).toBe(false);
    expect(isNonStructuralTechTitle("Dewan Pengawas")).toBe(false);
    expect(isNonStructuralTechTitle("Koordinator Relawan Lapangan")).toBe(false);
  });

  it("mengecualikan peran teknis pengelola website dari publik", () => {
    expect(isNonStructuralTechTitle("Admin Web")).toBe(true);
    expect(isNonStructuralTechTitle("admin web")).toBe(true);
    expect(isNonStructuralTechTitle("Pengelola Web")).toBe(true);
    expect(isNonStructuralTechTitle("Webmaster")).toBe(true);
    expect(isNonStructuralTechTitle("IT Support")).toBe(true);
    expect(isNonStructuralTechTitle("Staf IT")).toBe(true);
    expect(isNonStructuralTechTitle("Developer")).toBe(true);
    expect(isNonStructuralTechTitle("Programmer")).toBe(true);
    expect(isNonStructuralTechTitle("Super Admin")).toBe(true);
  });

  it("menangani string kosong atau null", () => {
    expect(isNonStructuralTechTitle("")).toBe(true);
    expect(isNonStructuralTechTitle(null)).toBe(true);
    expect(isNonStructuralTechTitle(undefined)).toBe(true);
  });

  it("mengecualikan pengurus eksternal dengan showInPublicStructure bernilai false pada getPublicLeadership", async () => {
    const prismaModule = (await import("@/lib/prisma")).default;
    vi.spyOn(prismaModule.user, "count").mockResolvedValueOnce(2);
    vi.spyOn(prismaModule.user, "findMany").mockResolvedValueOnce([
      {
        id: "u-1",
        name: "Bpk. Ahmad",
        email: "ahmad@pabe.or.id",
        role: "ADMIN",
        title: "Sekretaris",
        avatar: null,
        customAvatar: null,
        providerAvatar: null,
        salutation: "Bpk.",
        gender: "MALE",
        showInPublicStructure: true,
      },
      {
        id: "u-2",
        name: "Bpk. Eksternal",
        email: "eksternal@gmail.com",
        role: "ADMIN",
        title: "Auditor Eksternal",
        avatar: null,
        customAvatar: null,
        providerAvatar: null,
        salutation: "Bpk.",
        gender: "MALE",
        showInPublicStructure: false,
      },
    ]);

    const { getPublicLeadership } = await import("@/services/leadershipService");
    const result = await getPublicLeadership();

    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("Bpk. Ahmad");
  });
});

