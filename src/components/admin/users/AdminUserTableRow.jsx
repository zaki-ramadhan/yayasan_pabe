"use client";

import { useState } from "react";
import Image from "next/image";
import { TableRow, TableCell } from "@/components/ui/Table";
import { Badge, RoleBadge } from "@/components/ui/Badge";
import { AdminUserActionMenu } from "./AdminUserActionMenu";
import { formatPhoneNumber, resolveUserAvatar } from "@/lib/userParser";
import { maskPhone } from "@/lib/security";
import { getInitials, formatDate } from "@/lib/formatters";
import { resolveStaffAvatar } from "@/constants/staffConstants";
import { USER_ROLES } from "@/services/authService";

export function AdminUserTableRow({
  user,
  currentUser,
  onEdit,
  onResetPassword,
  onToggleStatus,
  onDelete,
}) {
  const isSelf = currentUser?.id === user.id;
  const avatarUrl = resolveStaffAvatar(resolveUserAvatar(user) || user.avatar, user.gender);
  const [failedAvatarSrc, setFailedAvatarSrc] = useState(null);
  const showAvatar = Boolean(avatarUrl && failedAvatarSrc !== avatarUrl);

  // Privasi Kontak Pengurus: Nomor telepon selalu disensor di tabel umum untuk mencegah intipan layar
  const displayPhone = user.phone ? maskPhone(user.phone) : "-";

  return (
    <TableRow key={user.id} className="hover:bg-slate-50/70 transition-colors">
      <TableCell className="py-3 px-4 w-64 max-w-xs align-middle">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center text-xs font-medium text-slate-600">
            {showAvatar ? (
              <Image
                src={avatarUrl}
                alt={user.name}
                width={32}
                height={32}
                unoptimized={typeof avatarUrl === "string" && !avatarUrl.startsWith("/")}
                referrerPolicy="no-referrer"
                onError={() => setFailedAvatarSrc(avatarUrl)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span>{getInitials(user.name, "P")}</span>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-sm font-medium text-slate-900 leading-tight line-clamp-2 break-words">
                {user.name}
              </span>
              {isSelf && (
                <Badge variant="default" className="shrink-0 max-w-[80px]">
                  Anda
                </Badge>
              )}
              {!user.isActive && (
                <Badge variant="danger" className="shrink-0 max-w-[130px]">
                  Ditangguhkan
                </Badge>
              )}
            </div>
            {user.email?.endsWith("@internal.yayasanpayungberkah.org") ? (
              <span className="text-sm text-slate-500 block truncate font-normal italic">
                Tanpa akses login
              </span>
            ) : (
              <span className="text-sm text-slate-500 block line-clamp-2 break-all font-normal">
                {user.email}
              </span>
            )}
          </div>
        </div>
      </TableCell>

      <TableCell className="py-3 px-4 w-36 max-w-[150px] text-center align-middle">
        <span className="text-sm font-normal text-slate-700 tabular-nums line-clamp-2 break-all block">
          {displayPhone}
        </span>
      </TableCell>

      <TableCell className="py-3 px-4 w-56 max-w-xs align-middle">
        <div className="space-y-1">
          <span className="text-sm font-normal text-slate-700 leading-snug line-clamp-2 break-words block">
            {user.title || "-"}
          </span>
          {user.role === USER_ROLES.SUPER_ADMIN ? (
            <RoleBadge role={USER_ROLES.SUPER_ADMIN} />
          ) : user.hasLoginAccess ? (
            <RoleBadge role={USER_ROLES.ADMIN} />
          ) : null}
        </div>
      </TableCell>

      <TableCell className="py-3 px-4 w-36 max-w-[150px] text-center align-middle">
        <span className="text-sm font-normal text-slate-700 tabular-nums line-clamp-2 block">
          {user.createdAt ? formatDate(user.createdAt) : "-"}
        </span>
      </TableCell>

      <TableCell className="py-3 px-4 text-right align-middle w-20 max-w-[100px]">
        <AdminUserActionMenu
          user={user}
          currentUser={currentUser}
          onEdit={onEdit}
          onResetPassword={onResetPassword}
          onToggleStatus={onToggleStatus}
          onDelete={onDelete}
        />
      </TableCell>
    </TableRow>
  );
}
