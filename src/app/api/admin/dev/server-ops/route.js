import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/serverAuth";
import { USER_ROLES } from "@/services/authService";
import { isDeveloperEmail } from "@/lib/infrastructureConstants";
import {
  getDatabaseBackupOverview,
  getVpsSystemMetrics,
} from "@/services/adminServerOpsService";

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

export async function GET(request) {
  const { errorResponse } = await authorizeDeveloper(request);
  if (errorResponse) return errorResponse;

  const scope = request.nextUrl?.searchParams?.get("scope") || "all";

  try {
    if (scope === "system") {
      const system = await getVpsSystemMetrics();
      return NextResponse.json({
        success: true,
        data: { system },
      });
    }

    const [system, backups] = await Promise.all([
      getVpsSystemMetrics(),
      getDatabaseBackupOverview(),
    ]);

    return NextResponse.json({
      success: true,
      data: { system, backups },
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        message: err?.message || "Gagal memuat metrik server & daftar backup.",
      },
      { status: 500 }
    );
  }
}

