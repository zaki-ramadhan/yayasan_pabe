import crypto from "crypto";
import {
  getXenditApiBaseUrl,
  getXenditAuthHeader,
  getXenditWebhookToken,
  isXenditTestMode,
  mapXenditStatusToDomain,
} from "@/lib/xenditConfig";

const XENDIT_BANK_CODES = {
  bca_va: "BCA",
  bri_va: "BRI",
  mandiri_va: "MANDIRI",
  bni_va: "BNI",
  permata_va: "PERMATA",
  bsi_va: "BSI",
};

const XENDIT_EWALLET_CODES = {
  gopay: "GOPAY",
  shopeepay: "ID_SHOPEEPAY",
  dana: "ID_DANA",
  ovo: "ID_OVO",
};

const xenditStatusCache = new Map();
const STATUS_CACHE_TTL_MS = 15000;

export function invalidateXenditStatusCache(orderId) {
  if (orderId) {
    xenditStatusCache.delete(orderId);
  } else {
    xenditStatusCache.clear();
  }
}

async function xenditFetch(path, { method = "GET", body = null, headers = {}, timeoutMs = 15000 } = {}) {
  const authHeader = getXenditAuthHeader();
  if (!authHeader) {
    throw new Error("XENDIT_SECRET_KEY belum dikonfigurasi di environment server.");
  }

  const res = await fetch(`${getXenditApiBaseUrl()}${path}`, {
    method,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: authHeader,
      ...headers,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(timeoutMs),
  });

  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

/**
 * Create a Virtual Account or QRIS charge via Xendit Direct APIs
 */
export async function createXenditCharge({
  orderId,
  amount,
  channelId = "qris",
  donorName = "Hamba Allah",
  donorPhone = "",
  expiredAt = null,
}) {
  if (!orderId || !amount || amount <= 0) {
    throw new Error("Parameter orderId dan nominal donasi valid diperlukan untuk Xendit.");
  }

  const grossAmount = Math.round(Number(amount));
  const channel = String(channelId).toLowerCase();
  const expirationDate = (expiredAt ? new Date(expiredAt) : new Date(Date.now() + 24 * 60 * 60 * 1000)).toISOString();

  if (XENDIT_BANK_CODES[channel]) {
    const bankCode = XENDIT_BANK_CODES[channel];
    const safeName = String(donorName || "Hamba Allah").replace(/[^a-zA-Z0-9 .'-]/g, "").slice(0, 50) || "Donatur";

    const { ok, status, data } = await xenditFetch("/callback_virtual_accounts", {
      method: "POST",
      body: {
        external_id: orderId,
        bank_code: bankCode,
        name: safeName,
        is_closed: true,
        is_single_use: true,
        expected_amount: grossAmount,
        expiration_date: expirationDate,
      },
    });

    if (!ok || !data.account_number) {
      const msg = data.message || data.error_code || `HTTP ${status}`;
      console.error("Xendit VA creation error:", { status, data });
      throw new Error(`Xendit Virtual Account gagal: ${msg}`);
    }

    return {
      channelId: channel,
      transactionId: data.id || "",
      vaNumber: data.account_number,
      billerCode: channel === "mandiri_va" ? data.merchant_code || "88608" : "",
      billKey: channel === "mandiri_va" ? data.account_number : "",
      transactionStatus: "pending",
    };
  }

  if (XENDIT_EWALLET_CODES[channel]) {
    const appUrl = (
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.NEXTAUTH_URL ||
      "http://localhost:3000"
    ).replace(/\/+$/, "");

    const channelProperties = {
      success_redirect_url: `${appUrl}/invoice/${orderId}`,
      ...(channel === "gopay"
        ? {
            failure_redirect_url: `${appUrl}/invoice/${orderId}`,
            cancel_redirect_url: `${appUrl}/invoice/${orderId}`,
          }
        : {}),
    };

    if (channel === "ovo") {
      const digits = String(donorPhone || "").replace(/\D/g, "");
      let e164 = "";
      if (digits.startsWith("628")) e164 = `+${digits}`;
      else if (digits.startsWith("08")) e164 = `+62${digits.slice(1)}`;
      else if (isXenditTestMode()) e164 = "+6281234567890";

      if (e164) {
        channelProperties.mobile_number = e164;
      }
    }

    const callbackUrl = appUrl.startsWith("https://")
      ? `${appUrl}/api/webhooks/payment`
      : "https://payungberkah.or.id/api/webhooks/payment";

    const ewalletRes = await xenditFetch("/ewallets/charges", {
      method: "POST",
      headers: { "callback-url": callbackUrl },
      body: {
        reference_id: orderId,
        currency: "IDR",
        amount: grossAmount,
        checkout_method: "ONE_TIME_PAYMENT",
        channel_code: XENDIT_EWALLET_CODES[channel],
        channel_properties: channelProperties,
      },
    });

    if (ewalletRes.ok && ewalletRes.data?.id) {
      const actions = ewalletRes.data.actions || {};
      return {
        channelId: channel,
        transactionId: ewalletRes.data.id,
        qrString: actions.qr_checkout_string || "",
        qrCodeUrl: "",
        deeplinkUrl:
          actions.desktop_web_checkout_url ||
          actions.mobile_web_checkout_url ||
          actions.mobile_deeplink_checkout_url ||
          "",
        transactionStatus: "pending",
      };
    }
    console.warn(`Xendit ${channel} direct charge fallback to QRIS:`, ewalletRes.data?.message || ewalletRes.status);
  }

  // QRIS & GoPay (Xendit processes GoPay via Dynamic QRIS)
  const { ok, status, data } = await xenditFetch("/qr_codes", {
    method: "POST",
    headers: { "api-version": "2022-07-31" },
    body: {
      reference_id: orderId,
      type: "DYNAMIC",
      currency: "IDR",
      amount: grossAmount,
      expires_at: expirationDate,
    },
  });

  if (!ok || !data.qr_string) {
    const msg = data.message || data.error_code || `HTTP ${status}`;
    console.error("Xendit QRIS creation error:", { status, data });
    throw new Error(`Xendit QRIS gagal: ${msg}`);
  }

  return {
    channelId: channel,
    transactionId: data.id || "",
    qrString: data.qr_string,
    qrCodeUrl: "",
    deeplinkUrl: "",
    transactionStatus: "pending",
  };
}

/**
 * Timing-safe verification of Xendit's x-callback-token header
 */
export function verifyXenditWebhookToken(incomingToken = "") {
  const expected = getXenditWebhookToken();
  if (!expected || !incomingToken) return false;

  try {
    const a = Buffer.from(String(incomingToken), "utf8");
    const b = Buffer.from(String(expected), "utf8");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Parses Xendit webhook payloads (VA Paid, QRIS Payment, E-Wallet Capture, Invoice)
 */
export function parseXenditNotification(payload = {}, incomingToken = "") {
  const isValid = verifyXenditWebhookToken(incomingToken);
  const event = String(payload.event || "").toLowerCase();
  const data = payload.data && typeof payload.data === "object" ? payload.data : payload;

  const orderId =
    data.external_id ||
    data.reference_id ||
    payload.external_id ||
    payload.qr_code?.external_id ||
    "";

  const grossAmount = Number(
    data.amount ?? data.request_amount ?? data.charge_amount ?? payload.amount ?? 0
  );

  // VA paid callback has callback_virtual_account_id + payment_id without an explicit status field
  const isVaPaidCallback = Boolean(
    (payload.callback_virtual_account_id || payload.payment_id) && payload.external_id && !payload.status
  );

  let rawStatus = data.status || payload.status || "";
  if (isVaPaidCallback || event === "qr.payment" && String(data.status).toUpperCase() === "SUCCEEDED") {
    rawStatus = "SUCCEEDED";
  } else if (event === "payment.succeeded" || event === "ewallet.capture") {
    rawStatus = data.status || "SUCCEEDED";
  }

  const mappedStatus = mapXenditStatusToDomain(rawStatus);

  return {
    isValid,
    orderId,
    status: mappedStatus,
    rawStatus: String(rawStatus),
    isPaid: mappedStatus === "PAID",
    grossAmount: Number.isFinite(grossAmount) ? grossAmount : 0,
  };
}

/**
 * Checks transaction settlement status via Xendit Transactions API (15s cache)
 */
export async function checkXenditOrderStatus(orderId, { forceRefresh = false } = {}) {
  if (!orderId) return { isFound: false, isPaid: false, status: "PENDING", rawStatus: "" };

  const now = Date.now();
  const cached = xenditStatusCache.get(orderId);
  if (!forceRefresh && cached && now - cached.timestamp < STATUS_CACHE_TTL_MS) {
    return cached.data;
  }

  if (!getXenditAuthHeader()) {
    return { isFound: false, isPaid: false, status: "PENDING", rawStatus: "" };
  }

  try {
    const { ok, data } = await xenditFetch(
      `/transactions?reference_id=${encodeURIComponent(orderId)}&types=PAYMENT`,
      { timeoutMs: 10000 }
    );

    if (!ok || !Array.isArray(data?.data)) {
      return { isFound: false, isPaid: false, status: "PENDING", rawStatus: "" };
    }

    const paidTx = data.data.find((tx) =>
      ["SUCCESS", "SETTLED"].includes(String(tx.status || "").toUpperCase())
    );

    const latestTx = paidTx || data.data[0];
    if (!latestTx) {
      return { isFound: false, isPaid: false, status: "PENDING", rawStatus: "" };
    }

    const domainStatus = mapXenditStatusToDomain(latestTx.status);
    const result = {
      isFound: true,
      orderId,
      status: domainStatus,
      rawStatus: latestTx.status || "",
      isPaid: domainStatus === "PAID",
      grossAmount: Number(latestTx.amount) || 0,
      settlementTime: latestTx.updated || latestTx.created || null,
    };

    xenditStatusCache.set(orderId, { timestamp: now, data: result });
    return result;
  } catch (err) {
    console.warn("Xendit checkOrderStatus error:", err.message);
    return { isFound: false, isPaid: false, status: "PENDING", rawStatus: "" };
  }
}

/**
 * Simulates payment in Xendit Test Mode (xnd_development_*) for VA or QRIS
 */
export async function simulateXenditTestPayment({ orderId, channelId = "qris", amount, transactionId = "" }) {
  if (!isXenditTestMode()) {
    throw new Error("Simulasi Xendit hanya diizinkan pada Test Mode (xnd_development_*).");
  }

  const grossAmount = Math.round(Number(amount));
  const channel = String(channelId).toLowerCase();

  if (XENDIT_BANK_CODES[channel]) {
    const { ok, status, data } = await xenditFetch(
      `/callback_virtual_accounts/external_id=${encodeURIComponent(orderId)}/simulate_payment`,
      {
        method: "POST",
        body: { amount: grossAmount },
      }
    );

    if (!ok) {
      throw new Error(data.message || `Simulasi VA Xendit gagal (HTTP ${status})`);
    }
    return { success: true, data };
  }

  if (!transactionId) {
    throw new Error("ID QR Code Xendit tidak tersimpan pada invoice ini. Silakan buat donasi baru.");
  }

  if (transactionId.startsWith("ewc_")) {
    throw new Error(
      "Untuk E-Wallet (ShopeePay / DANA / OVO), klik tombol 'Bayar via ...' di atas untuk menyelesaikan simulasi di halaman Xendit."
    );
  }

  let res = await xenditFetch(`/qr_codes/${encodeURIComponent(transactionId)}/payments/simulate`, {
    method: "POST",
    headers: { "api-version": "2022-07-31" },
    body: { amount: grossAmount },
  });

  if (!res.ok && res.status === 404) {
    res = await xenditFetch("/id/payments/simulate", {
      method: "POST",
      headers: { "api-version": "2022-07-31" },
      body: { qr_code_id: transactionId, amount: grossAmount },
    });
  }

  if (!res.ok) {
    throw new Error(res.data?.message || `Simulasi QRIS Xendit gagal (HTTP ${res.status})`);
  }
  return { success: true, data: res.data };
}

