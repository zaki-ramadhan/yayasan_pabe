/**
 * Xendit Configuration & Environment Resolution (SSOT)
 */

export const getXenditSecretKey = () => {
  return process.env.XENDIT_SECRET_KEY || "";
};

export const getXenditWebhookToken = () => {
  return process.env.XENDIT_WEBHOOK_TOKEN || "";
};

export const isXenditTestMode = () => {
  return getXenditSecretKey().startsWith("xnd_development_");
};

export const getXenditApiBaseUrl = () => {
  return "https://api.xendit.co";
};

export const getXenditAuthHeader = () => {
  const secretKey = getXenditSecretKey();
  if (!secretKey) return "";
  const token = Buffer.from(`${secretKey}:`).toString("base64");
  return `Basic ${token}`;
};

/**
 * Resolves the active payment gateway provider ("xendit" | "midtrans" | "")
 */
export const getActivePaymentGateway = () => {
  const explicit = String(process.env.PAYMENT_GATEWAY || "").trim().toLowerCase();
  if (explicit === "xendit" || explicit === "midtrans") {
    return explicit;
  }
  if (getXenditSecretKey()) return "xendit";
  if (process.env.MIDTRANS_SERVER_KEY) return "midtrans";
  return "";
};

export const isPaymentGatewayConfigured = () => {
  const provider = getActivePaymentGateway();
  if (provider === "xendit") return Boolean(getXenditSecretKey());
  if (provider === "midtrans") return Boolean(process.env.MIDTRANS_SERVER_KEY);
  return false;
};

/**
 * Normalizes raw Xendit status into internal domain status
 */
export const mapXenditStatusToDomain = (rawStatus = "") => {
  const status = String(rawStatus).trim().toUpperCase();

  if (["SUCCEEDED", "SUCCESS", "PAID", "SETTLED", "COMPLETED", "CAPTURED"].includes(status)) {
    return "PAID";
  }
  if (["EXPIRED", "INACTIVE"].includes(status)) {
    return "EXPIRED";
  }
  if (["FAILED", "VOIDED", "CANCELLED", "CANCELED"].includes(status)) {
    return "CANCELLED";
  }

  return "PENDING";
};

