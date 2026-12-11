import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/serverAuth";
import { USER_ROLES } from "@/services/authService";
import { isDeveloperEmail } from "@/lib/infrastructureConstants";
import { createBackupDownloadLink } from "@/services/adminServerOpsService";

async function authorizeDeveloper(request) {
  const { user, errorResponse } = await requireAuth(request, [USER_ROLES.SUPER_ADMIN]);
  if (errorResponse) return { user: null, errorResponse };

  const userEmail = (user?.email || "").toLowerCase().trim();
  if (!isDeveloperEmail(userEmail)) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { success: false, message: "Akses ditolak. Fitur ini khusus untuk akun developer." },
        { status: 403 }
      ),
    };
  }

  return { user, errorResponse: null };
}

export async function POST(request) {
  const { errorResponse } = await authorizeDeveloper(request);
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

  try {
    const result = await createBackupDownloadLink(body?.key);
    return NextResponse.json({ success: true, data: result });
  } catch (err) {
    const isValidation = err?.message?.includes("tidak valid");
    return NextResponse.json(
      {
        success: false,
        message: err?.message || "Gagal membuat tautan unduhan backup.",
      },
      { status: isValidation ? 400 : 500 }
    );
  }
}

