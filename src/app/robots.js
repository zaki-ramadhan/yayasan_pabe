import { SITE_URL } from "@/lib/seo";

export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin/",
          "/donatur/",
          "/invoice/",
          "/api/",
          "/login",
          "/register",
          "/reset-password",
          "/verifikasi-email",
          "/relawan/validasi/",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
