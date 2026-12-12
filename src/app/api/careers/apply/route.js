import { NextResponse } from "next/server";
import { submitJobApplication } from "@/services/careerService";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { parseJsonBody, getSafeApiErrorMessage } from "@/lib/apiRequestHelper";

export async function POST(request) {
  try {
    const rateLimitBlocked = checkRateLimit(request, {
      action: "careers_apply",
      limit: 5,
      windowMs: 60000,
    });
    if (rateLimitBlocked) return rateLimitBlocked;

    const { data: body, errorResponse } = await parseJsonBody(request);
    if (errorResponse) return errorResponse;

    const clientIp = getClientIp(request);
    const turnstileCheck = await verifyTurnstileToken(body?.turnstileToken, clientIp);
    if (!turnstileCheck.success) {
      return NextResponse.json(
        {
          success: false,
          message: turnstileCheck.message || "Verifikasi keamanan Turnstile gagal.",
          errorCodes: turnstileCheck.errorCodes,
        },
        { status: 403 }
      );
    }

    const result = await submitJobApplication(body);

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: getSafeApiErrorMessage(error, "Gagal memproses pengiriman berkas lamaran."),
      },
      { status: 400 }
    );
  }
}
