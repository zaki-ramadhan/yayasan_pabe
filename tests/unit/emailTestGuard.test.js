import { describe, expect, it } from "vitest";
import { DEVELOPER_EMAILS, isDeveloperEmail } from "@/lib/infrastructureConstants";
import { EMAIL_TEST_CATALOG, sendTestEmailByKey } from "@/services/emailTestService";

describe("Developer Email Test Guard", () => {
  it("hanya mengizinkan 2 email developer terdaftar", () => {
    expect(DEVELOPER_EMAILS).toEqual([
      "zakiram4dhan@gmail.com",
      "piscokpiscok2610@gmail.com",
    ]);
    expect(isDeveloperEmail("zakiram4dhan@gmail.com")).toBe(true);
    expect(isDeveloperEmail("  PISCOKPISCOK2610@GMAIL.COM ")).toBe(true);
    expect(isDeveloperEmail("yayasanpayungberkah@gmail.com")).toBe(false);
    expect(isDeveloperEmail("donor@example.com")).toBe(false);
    expect(isDeveloperEmail("")).toBe(false);
  });

  it("menolak pengiriman ke email yayasan atau email luar", async () => {
    await expect(
      sendTestEmailByKey({
        templateKey: "password-reset",
        to: "yayasanpayungberkah@gmail.com",
      })
    ).rejects.toThrow(/hanya diizinkan/i);

    await expect(
      sendTestEmailByKey({
        templateKey: "password-reset",
        to: "other@example.com",
      })
    ).rejects.toThrow(/hanya diizinkan/i);
  });

  it("menolak templateKey yang tidak terdaftar", async () => {
    await expect(
      sendTestEmailByKey({
        templateKey: "unknown-template",
        to: "zakiram4dhan@gmail.com",
      })
    ).rejects.toThrow(/tidak ditemukan/i);
  });

  it("mengirim semua template katalog untuk email developer", async () => {
    const keys = EMAIL_TEST_CATALOG.map((item) => item.key);
    expect(new Set(keys).size).toBe(14);

    const result = await sendTestEmailByKey({
      templateKey: "account-activation",
      to: "zakiram4dhan@gmail.com",
    });

    expect(result.to).toBe("zakiram4dhan@gmail.com");
    expect(result.templateKey).toBe("account-activation");
    expect(result.provider).toBe("mock_test");
  });
});
