import { USER_ROLES } from "@/services/authService";

/**
 * Format nomor telepon Indonesia menjadi standar tampilan yang rapi (contoh: 0812-3456-7890).
 * @param {string} phone
 * @returns {string}
 */
export function formatPhoneNumber(phone) {
  if (!phone || typeof phone !== "string") return "-";
  const cleaned = phone.replace(/\D/g, "");

  let normalized = cleaned;
  if (normalized.startsWith("62")) {
    normalized = "0" + normalized.slice(2);
  }

  if (normalized.length >= 10 && normalized.length <= 13) {
    if (normalized.length === 10) {
      return `${normalized.slice(0, 4)}-${normalized.slice(4, 7)}-${normalized.slice(7)}`;
    }
    if (normalized.length === 11) {
      return `${normalized.slice(0, 4)}-${normalized.slice(4, 7)}-${normalized.slice(7)}`;
    }
    if (normalized.length === 12) {
      return `${normalized.slice(0, 4)}-${normalized.slice(4, 8)}-${normalized.slice(8)}`;
    }
    return `${normalized.slice(0, 4)}-${normalized.slice(4, 8)}-${normalized.slice(8)}`;
  }

  return phone.trim();
}

/**
 * Sanitasi dan normalisasi nomor telepon input murni angka berawalan 08.
 * @param {string} phone
 * @returns {string}
 */
export function sanitizePhoneInput(phone) {
  if (!phone || typeof phone !== "string") return "";
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("62")) {
    digits = "0" + digits.slice(2);
  }
  return digits;
}

export { sanitizeEmail, sanitizeStandardText as sanitizeText } from "@/lib/sanitizer";

/**
 * Resolusi avatar Single Source of Truth (SSOT).
 * Memprioritaskan custom upload, Google/OAuth provider avatar, lalu avatar preset/default.
 *
 * @param {object|null} user - Objek user/profil
 * @returns {string|null} URL gambar avatar atau null
 */
const GENERIC_AVATAR_PLACEHOLDERS = new Set([
  "/avatars/male.svg",
  "/avatars/female.svg",
  "/img/avatars/avatar-male.svg",
  "/img/avatars/avatar-female.svg",
]);

export function isGenericAvatarPlaceholder(url) {
  return typeof url === "string" && GENERIC_AVATAR_PLACEHOLDERS.has(url.trim());
}

export function resolveUserAvatar(user) {
  if (!user || typeof user !== "object") return null;

  const activeAvatar = typeof user.avatar === "string" ? user.avatar.trim() : "";
  const customAvatar = typeof user.customAvatar === "string" ? user.customAvatar.trim() : "";
  const providerAvatar = typeof user.providerAvatar === "string" ? user.providerAvatar.trim() : "";

  const isGeneric = activeAvatar.length > 0 && GENERIC_AVATAR_PLACEHOLDERS.has(activeAvatar);
  const isOverwrittenByProvider = Boolean(
    customAvatar &&
    activeAvatar &&
    (activeAvatar === providerAvatar ||
      activeAvatar.includes("googleusercontent.com") ||
      activeAvatar.includes("fbcdn.net") ||
      activeAvatar.includes("facebook.com"))
  );

  const candidates = (isGeneric || isOverwrittenByProvider)
    ? [
        user.customAvatar,
        user.providerAvatar,
        user.avatar,
        user.avatarUrl,
        user.image,
        user.picture,
      ]
    : [
        user.avatar,
        user.customAvatar,
        user.providerAvatar,
        user.avatarUrl,
        user.image,
        user.picture,
      ];

  for (const c of candidates) {
    if (typeof c === "string") {
      const trimmed = c.trim();
      if (trimmed.length > 0) return trimmed;
    }
  }

  return null;
}

/**
 * Daftar opsi role untuk pemilihan pengurus yayasan.
 */
export const MANAGEABLE_ROLES = [
  { value: USER_ROLES.ADMIN, label: "Admin yayasan" },
  { value: USER_ROLES.FINANCE, label: "Admin keuangan" },
  { value: USER_ROLES.VOLUNTEER, label: "Relawan lapangan" },
  { value: USER_ROLES.SUPER_ADMIN, label: "Super admin" },
];
