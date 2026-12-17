"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { getStoredUser } from "@/services/authService";

const emptySubscribe = () => () => {};
const getIsGuestSnapshot = () => !getStoredUser();
const getServerGuestSnapshot = () => false;

/**
 * Subtle inline text prompt encouraging optional login for returning donors/muzakki.
 */
export function GuestLoginHintBanner({ label = "donatur" }) {
  const isGuest = useSyncExternalStore(
    emptySubscribe,
    getIsGuestSnapshot,
    getServerGuestSnapshot
  );
  const pathname = usePathname();
  const searchParams = useSearchParams();

  if (!isGuest) return null;

  const qs = searchParams?.toString();
  const currentUrl = qs ? `${pathname}?${qs}` : pathname || "/";
  const loginHref = `/login?redirect=${encodeURIComponent(currentUrl)}`;

  return (
    <p className="text-center text-xs text-slate-600 pt-1">
      Sudah punya akun {label}?{" "}
      <Link
        href={loginHref}
        className="font-semibold text-primary underline underline-offset-2 hover:text-primary/80 transition-colors"
      >
        Masuk di sini
      </Link>
    </p>
  );
}
