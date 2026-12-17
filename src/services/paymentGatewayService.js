import { getActivePaymentGateway, isPaymentGatewayConfigured } from "@/lib/xenditConfig";
import {
  createCoreApiCharge,
  checkMidtransOrderStatus,
  expireMidtransOrder,
  invalidateMidtransStatusCache,
} from "@/services/midtransService";
import {
  createXenditCharge,
  checkXenditOrderStatus,
  invalidateXenditStatusCache,
} from "@/services/xenditService";

export { getActivePaymentGateway, isPaymentGatewayConfigured };

/**
 * Creates a direct payment charge via the active Payment Gateway ("xendit" | "midtrans").
 */
export async function createPaymentCharge(params) {
  const provider = getActivePaymentGateway();
  if (provider === "xendit") {
    return createXenditCharge(params);
  }
  return createCoreApiCharge(params);
}

/**
 * Checks transaction status via the active Payment Gateway.
 */
export async function checkPaymentOrderStatus(orderId, options) {
  const provider = getActivePaymentGateway();
  if (provider === "xendit") {
    return checkXenditOrderStatus(orderId, options);
  }
  return checkMidtransOrderStatus(orderId, options);
}

/**
 * Invalidates cached gateway status for an invoice ID.
 */
export function invalidatePaymentStatusCache(orderId) {
  invalidateXenditStatusCache(orderId);
  invalidateMidtransStatusCache(orderId);
}

/**
 * Expires an active gateway order when applicable.
 */
export async function expirePaymentOrder(orderId) {
  const provider = getActivePaymentGateway();
  if (provider === "xendit") {
    // Xendit VAs and QRIS expire automatically at expiration_date/expires_at
    return { success: true, status: "EXPIRED", rawStatus: "EXPIRED", message: "Xendit auto-expiry" };
  }
  return expireMidtransOrder(orderId);
}

