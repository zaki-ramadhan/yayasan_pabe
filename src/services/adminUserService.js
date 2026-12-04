import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { DEMO_USERS } from "@/services/authService";
import { sanitizeText, resolveUserAvatar } from "@/lib/userParser";
import { ensureDefaultLeadersSeeded, getHierarchyWeight } from "./leadershipService";
import {
  STAFF_ROLES,
  createAdminUser,
  updateAdminUser,
  toggleAdminUserStatus,
  resetAdminUserPassword,
  deleteAdminUser,
} from "./adminUserMutationService";

export {
  STAFF_ROLES,
  createAdminUser,
  updateAdminUser,
  toggleAdminUserStatus,
  resetAdminUserPassword,
  deleteAdminUser,
};

const ROLE_SORT_PRIORITY = {
  SUPER_ADMIN: 1,
  ADMIN: 2,
  FINANCE: 3,
  VOLUNTEER: 4,
};

/**
 * Mengambil daftar pengurus yayasan dengan paginasi dan filter.
 * Otomatis melakukan sinkronisasi profil pengurus bawaan jika tabel belum memiliki pengurus struktural.
 */
export async function getAdminUsers({
  search = "",
  role = "ALL",
  status = "ALL",
  page = 1,
  limit = 10,
} = {}) {
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.max(1, Math.min(50, parseInt(limit, 10) || 10));
  const skip = (safePage - 1) * safeLimit;

  try {
    await ensureDefaultLeadersSeeded();

    const where = {
      role: role && role !== "ALL" ? role : { in: STAFF_ROLES },
    };

    if (status === "ACTIVE") {
      where.isActive = true;
    } else if (status === "INACTIVE") {
      where.isActive = false;
    }

    if (search && search.trim()) {
      const cleanSearch = sanitizeText(search);
      where.OR = [
        { name: { contains: cleanSearch, mode: "insensitive" } },
        { email: { contains: cleanSearch, mode: "insensitive" } },
        { phone: { contains: cleanSearch, mode: "insensitive" } },
      ];
    }

    const hasGenderField = Boolean(Prisma?.UserScalarFieldEnum?.gender);
    const hasShowInPublicStructureField = Boolean(Prisma?.UserScalarFieldEnum?.showInPublicStructure);

    const allMatchingUsers = await prisma.user.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        email: true,
        username: true,
        role: true,
        title: true,
        avatar: true,
        customAvatar: true,
        providerAvatar: true,
        salutation: true,
        ...(hasGenderField ? { gender: true } : {}),
        ...(hasShowInPublicStructureField ? { showInPublicStructure: true } : {}),
        phone: true,
        isActive: true,
        passwordHash: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    allMatchingUsers.sort((a, b) => {
      const prioA = ROLE_SORT_PRIORITY[a.role] ?? 99;
      const prioB = ROLE_SORT_PRIORITY[b.role] ?? 99;
      if (prioA !== prioB) return prioA - prioB;

      const weightA = getHierarchyWeight(a.title);
      const weightB = getHierarchyWeight(b.title);
      if (weightA !== weightB) return weightA - weightB;

      return (a.name || "").localeCompare(b.name || "", "id", { sensitivity: "base" });
    });

    const total = allMatchingUsers.length;
    const users = allMatchingUsers.slice(skip, skip + safeLimit);

    const formattedUsers = users.map((u) => {
      const isDemo = DEMO_USERS.some((d) => d.email.toLowerCase() === u.email.toLowerCase());
      const isInternalEmail = u.email.endsWith("@internal.yayasanpayungberkah.org");
      const hasLoginAccess = Boolean(u.passwordHash && !isInternalEmail);
      const resolvedAvatar = resolveUserAvatar(u) || u.avatar || null;
      const gender =
        u.gender ||
        (u.salutation === "Ibu" || u.salutation === "Hj." || resolvedAvatar?.includes("female")
          ? "FEMALE"
          : "MALE");
      return {
        ...u,
        avatar: resolvedAvatar,
        avatarUrl: resolvedAvatar,
        passwordHash: undefined, // jangan ekspos hash ke client
        hasLoginAccess,
        isInternalEmail,
        showInPublicStructure: u.showInPublicStructure ?? true,
        gender,
        isDemo,
        createdAt: u.createdAt.toISOString(),
        updatedAt: u.updatedAt.toISOString(),
      };
    });

    return {
      items: formattedUsers,
      users: formattedUsers,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit) || 1,
      },
    };
  } catch (error) {
    console.warn("getAdminUsers database query fallback warning:", error?.message);
    const fallbackStaff = DEMO_USERS.filter((u) => STAFF_ROLES.includes(u.role)).map((u) => ({
      ...u,
      passwordHash: undefined,
      hasLoginAccess: true,
      isInternalEmail: false,
      gender: "MALE",
      isDemo: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));
    return {
      items: fallbackStaff,
      users: fallbackStaff,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total: fallbackStaff.length,
        totalPages: 1,
      },
    };
  }
}
