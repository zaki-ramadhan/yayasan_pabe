import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  getActivePaymentGateway,
  isXenditTestMode,
  mapXenditStatusToDomain,
} from "@/lib/xenditConfig";
import {
  verifyXenditWebhookToken,
  parseXenditNotification,
} from "@/services/xenditService";

describe("Xendit Config & Webhook Verification", () => {
  const origEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...origEnv };
  });

  afterEach(() => {
    process.env = origEnv;
  });

  it("resolves active payment gateway from env", () => {
    process.env.PAYMENT_GATEWAY = "xendit";
    expect(getActivePaymentGateway()).toBe("xendit");

    process.env.PAYMENT_GATEWAY = "midtrans";
    expect(getActivePaymentGateway()).toBe("midtrans");

    delete process.env.PAYMENT_GATEWAY;
    process.env.XENDIT_SECRET_KEY = "xnd_development_test123";
    expect(getActivePaymentGateway()).toBe("xendit");
    expect(isXenditTestMode()).toBe(true);
  });

  it("maps Xendit statuses to domain statuses", () => {
    expect(mapXenditStatusToDomain("SUCCEEDED")).toBe("PAID");
    expect(mapXenditStatusToDomain("PAID")).toBe("PAID");
    expect(mapXenditStatusToDomain("SETTLED")).toBe("PAID");
    expect(mapXenditStatusToDomain("EXPIRED")).toBe("EXPIRED");
    expect(mapXenditStatusToDomain("FAILED")).toBe("CANCELLED");
    expect(mapXenditStatusToDomain("PENDING")).toBe("PENDING");
  });

  it("verifies x-callback-token securely", () => {
    process.env.XENDIT_WEBHOOK_TOKEN = "secret_cb_token_123";
    expect(verifyXenditWebhookToken("secret_cb_token_123")).toBe(true);
    expect(verifyXenditWebhookToken("wrong_token")).toBe(false);
    expect(verifyXenditWebhookToken("")).toBe(false);
  });

  it("parses Xendit VA paid callback payload", () => {
    process.env.XENDIT_WEBHOOK_TOKEN = "secret_cb_token_123";
    const parsed = parseXenditNotification(
      {
        id: "pay-1",
        payment_id: "va-pay-1",
        callback_virtual_account_id: "cva-1",
        external_id: "INV-20261216-0001",
        amount: 50000,
      },
      "secret_cb_token_123"
    );

    expect(parsed.isValid).toBe(true);
    expect(parsed.orderId).toBe("INV-20261216-0001");
    expect(parsed.isPaid).toBe(true);
    expect(parsed.status).toBe("PAID");
    expect(parsed.grossAmount).toBe(50000);
  });

  it("parses Xendit QRIS qr.payment webhook payload", () => {
    process.env.XENDIT_WEBHOOK_TOKEN = "secret_cb_token_123";
    const parsed = parseXenditNotification(
      {
        event: "qr.payment",
        data: {
          reference_id: "INV-20261216-0002",
          status: "SUCCEEDED",
          amount: 100000,
        },
      },
      "secret_cb_token_123"
    );

    expect(parsed.isValid).toBe(true);
    expect(parsed.orderId).toBe("INV-20261216-0002");
    expect(parsed.isPaid).toBe(true);
    expect(parsed.grossAmount).toBe(100000);
  });
});

