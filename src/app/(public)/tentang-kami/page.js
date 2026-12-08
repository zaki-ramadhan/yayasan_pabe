import { getVolunteerCount } from "@/services/volunteerService";
import { getOrgSettings } from "@/services/adminSettingsService";
import { getPublicLeadership } from "@/services/leadershipService";
import { AboutHeader } from "@/components/about/AboutHeader";
import { AboutStory } from "@/components/about/AboutStory";
import { AboutVisionMission } from "@/components/about/AboutVisionMission";
import { AboutPillars } from "@/components/about/AboutPillars";
import { AboutLeadership } from "@/components/about/AboutLeadership";
import { AboutBankAccounts } from "@/components/about/AboutBankAccounts";
import { AboutSidebarInfo } from "@/components/about/AboutSidebarInfo";
import { DashedDivider } from "@/components/ui/DashedDivider";

export const revalidate = 300;

export const metadata = {
  title: "Tentang Kami & Legalitas Resmi",
  description:
    "Profil, susunan pengurus, alamat resmi di Pulo Gebang, Cakung, Jakarta Timur, dan legalitas LKS berbadan hukum Yayasan Payung Berkah (PABE) mitra BAZNAS BAZIS DKI Jakarta.",
  keywords: [
    "yayasan payung berkah",
    "pabe",
    "yayasan cakung",
    "yayasan pulo gebang",
    "yayasan jakarta timur",
    "lks jakarta timur",
    "mitra baznas bazis dki jakarta",
    "yayasan sosial resmi terdaftar di dki jakarta",
    "alamat yayasan payung berkah rawa bebek",
  ],
  alternates: {
    canonical: "/tentang-kami",
  },
  openGraph: {
    title: "Tentang Kami - Yayasan Payung Berkah (PABE)",
    description:
      "Profil lengkap, struktur dewan pengurus, legalitas resmi, dan visi misi Yayasan Payung Berkah (PABE). Hidup Berkah dengan Sedekah.",
    url: "/tentang-kami",
    type: "website",
    images: [
      {
        url: "/img/branding/logo-ypabe.webp",
        width: 1200,
        height: 630,
        alt: "Profil Resmi Yayasan Payung Berkah",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Tentang Kami - Yayasan Payung Berkah (PABE)",
    description:
      "Profil lengkap, struktur dewan pengurus, legalitas resmi, dan visi misi Yayasan Payung Berkah (PABE).",
    images: ["/img/branding/logo-ypabe.webp"],
  },
};

export default async function TentangKamiPage() {
  const [volunteerCount, orgSettings, leaders] = await Promise.all([
    getVolunteerCount(),
    getOrgSettings(),
    getPublicLeadership(),
  ]);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-4">
      <AboutHeader
        orgSettings={orgSettings}
        volunteerCount={volunteerCount}
        leaders={leaders}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-300 shadow-2xs overflow-hidden">
          <AboutStory orgSettings={orgSettings} />
          <DashedDivider className="px-4 sm:px-5" />
          <AboutVisionMission orgSettings={orgSettings} />
          <DashedDivider className="px-4 sm:px-5" />
          <AboutPillars />
          <DashedDivider className="px-4 sm:px-5" />
          <AboutLeadership leaders={leaders} />
          <DashedDivider className="px-4 sm:px-5" />
          <AboutBankAccounts orgSettings={orgSettings} />
        </div>

        <aside className="lg:col-span-4 sticky top-20">
          <AboutSidebarInfo orgSettings={orgSettings} />
        </aside>
      </div>
    </main>
  );
}
