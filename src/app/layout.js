import { Geist, Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import localFont from "next/font/local";
import { Toaster } from "@/components/ui/Toast";
import { OfflineStatusBanner } from "@/components/shared/OfflineStatusBanner";
import { NavigationProgressBar } from "@/components/shared/NavigationProgressBar";
import "./globals.css";

import { SITE_URL, DEFAULT_OG_IMAGE } from "@/lib/seo";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta-sans",
  subsets: ["latin"],
  display: "swap",
});

const crustaceans = localFont({
  src: "./fonts/Crustaceans-SignatureDEMO-Regular.otf",
  variable: "--font-crustaceans",
  display: "swap",
});

export const metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: "./",
  },
  title: {
    default: "Yayasan Payung Berkah | PABE",
    template: "%s | Yayasan Payung Berkah",
  },
  description:
    "Platform resmi donasi online, zakat, infak, sedekah subuh, dan wakaf Yayasan Payung Berkah (PABE) di Cakung, Jakarta Timur. Amanah, transparan, dan mudah via QRIS atau transfer bank.",
  keywords: [
    "donasi",
    "zakat",
    "sedekah",
    "infak",
    "wakaf",
    "donasi online",
    "bayar zakat online",
    "sedekah subuh",
    "kalkulator zakat",
    "santunan anak yatim",
    "donasi lansia dhuafa",
    "yayasan payung berkah",
    "pabe",
    "yayasan cakung",
    "yayasan jakarta timur",
    "yayasan anak yatim jakarta timur",
    "tempat donasi online yang amanah",
    "hidup berkah dengan sedekah",
  ],
  authors: [{ name: "Yayasan Payung Berkah (PABE)" }],
  icons: {
    icon: DEFAULT_OG_IMAGE,
    shortcut: DEFAULT_OG_IMAGE,
    apple: DEFAULT_OG_IMAGE,
  },
  openGraph: {
    title: "Yayasan Payung Berkah | PABE",
    description:
      "Salurkan kepedulian Anda untuk masa depan anak yatim, lansia dhuafa, dakwah Al-Qur'an, dan aksi kemanusiaan bersama Yayasan Payung Berkah Jakarta Timur.",
    siteName: "Yayasan Payung Berkah",
    locale: "id_ID",
    type: "website",
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "Logo Yayasan Payung Berkah",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Yayasan Payung Berkah | PABE",
    description:
      "Salurkan donasi, zakat, infak, dan sedekah Anda untuk anak yatim dan aksi kemanusiaan.",
    images: [DEFAULT_OG_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} ${plusJakartaSans.variable} ${crustaceans.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body
        className="min-h-full flex flex-col bg-surface text-slate-900 font-sans"
        suppressHydrationWarning
      >
        <NavigationProgressBar />
        <OfflineStatusBanner />
        <Toaster />
        {children}
      </body>
    </html>
  );
}
