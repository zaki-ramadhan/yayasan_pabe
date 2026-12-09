import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/serverAuth";
import { USER_ROLES } from "@/services/authService";
import { DEVELOPER_EMAILS, isDeveloperEmail } from "@/lib/infrastructureConstants";
import {
  EMAIL_TEST_CATALOG,
  getEmailTestProviderStatus,
  sendTestEmailByKey,
} from "@/services/emailTestService";

async function authorizeDeveloper(request) {
  const { user, errorResponse } = await requireAuth(request, [USER_ROLES.SUPER_ADMIN]);
  if (errorResponse) return { user: null, errorResponse };

  const userEmail = (user?.email || "").toLowerCase().trim();
  if (!isDeveloperEmail(userEmail)) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        {
          success: false,
          message: "Akses ditolak. Fitur ini khusus untuk akun developer.",
        },
        { status: 403 }
      ),
    };
  }

  return { user, errorResponse: null };
}

export async function GET(request) {
  const { errorResponse } = await authorizeDeveloper(request);
  if (errorResponse) return errorResponse;

  return NextResponse.json({
    success: true,
    templates: EMAIL_TEST_CATALOG,
    providers: getEmailTestProviderStatus(),
    recipients: DEVELOPER_EMAILS,
  });
}

export async function POST(request) {
  const { user, errorResponse } = await authorizeDeveloper(request);
  if (errorResponse) return errorResponse;

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Format payload JSON tidak valid." },
      { status: 400 }
    );
  }

  const templateKey = typeof body?.templateKey === "string" ? body.templateKey.trim() : "";
  const targetEmail =
    typeof body?.to === "string" && body.to.trim()
      ? body.to.trim().toLowerCase()
      : (user?.email || "").toLowerCase().trim();

  if (!isDeveloperEmail(targetEmail)) {
    return NextResponse.json(
      {
        success: false,
        message: "Email tujuan hanya diizinkan untuk email developer terdaftar.",
      },
      { status: 403 }
    );
  }

  try {
    const result = await sendTestEmailByKey({ templateKey, to: targetEmail });
    return NextResponse.json({ success: true, data: result });
  } catch (err) {
    const isValidation =
      err?.message?.includes("tidak ditemukan") || err?.message?.includes("diizinkan");
    return NextResponse.json(
      {
        success: false,
        message: err?.message || "Gagal mengirim email uji coba.",
      },
      { status: isValidation ? 400 : 500 }
    );
  }
}

