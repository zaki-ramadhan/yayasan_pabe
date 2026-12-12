import { NextResponse } from "next/server";

/**
 * Safely parse a JSON object request body, returning a 400 response on malformed input.
 * @param {Request} request
 */
export async function parseJsonBody(request) {
  const data = await request.json().catch(() => null);
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return {
      data: null,
      errorResponse: NextResponse.json(
        { success: false, message: "Format payload JSON tidak valid." },
        { status: 400 }
      ),
    };
  }
  return { data, errorResponse: null };
}

/**
 * Mask internal Prisma/DB/system error messages while preserving intentional validation errors.
 * @param {unknown} error
 * @param {string} fallback
 */
export function getSafeApiErrorMessage(error, fallback = "Terjadi kesalahan pada server.") {
  const msg = typeof error?.message === "string" ? error.message.trim() : "";
  const code = typeof error?.code === "string" ? error.code : "";
  const name = typeof error?.name === "string" ? error.name : "";

  if (
    !msg ||
    code.startsWith("P") ||
    name.includes("Prisma") ||
    msg.includes("Invalid `prisma.") ||
    msg.includes("ECONNREFUSED") ||
    msg.includes("ETIMEDOUT")
  ) {
    return fallback;
  }

  return msg;
}

