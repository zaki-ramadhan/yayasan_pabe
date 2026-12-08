import { Suspense } from "react";
import { getCampaigns, getCategories } from "@/services/campaignService";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProgramCatalog } from "@/components/modules/ProgramCatalog";
import { CampaignCardSkeleton } from "@/components/shared/CampaignCardSkeleton";
import { isZisCategory } from "@/lib/zisFilter";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Program Donasi Online & Santunan Yatim",
  description:
    "Pilih program donasi online amanah untuk santunan anak yatim, beasiswa dhuafa, paket sembako, peduli lansia, dan bantuan bencana di Jakarta Timur & Indonesia.",
  keywords: [
    "program donasi",
    "donasi anak yatim",
    "beasiswa anak yatim",
    "santunan yatim piatu",
    "bantuan lansia dhuafa",
    "paket sembako",
    "bantuan bencana",
    "wakaf al quran",
    "donasi jakarta timur",
    "cara menyalurkan sedekah untuk anak yatim",
  ],
  alternates: {
    canonical: "/program",
  },
  openGraph: {
    title: "Program Donasi - Yayasan Payung Berkah",
    description: "Temukan berbagai program donasi kemanusiaan, beasiswa anak yatim, tanggap bencana, dan pemberdayaan umat Yayasan Payung Berkah.",
    url: "/program",
    type: "website",
    images: [
      {
        url: "/img/branding/logo-ypabe.webp",
        width: 1200,
        height: 630,
        alt: "Program Donasi Yayasan Payung Berkah",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Program Donasi - Yayasan Payung Berkah",
    description: "Temukan berbagai program donasi kemanusiaan dan pemberdayaan umat Yayasan Payung Berkah.",
    images: ["/img/branding/logo-ypabe.webp"],
  },
};

export default async function ProgramPage() {
  const [campaigns, allCategories] = await Promise.all([
    getCampaigns({ excludeZakat: true }),
    getCategories(),
  ]);

  const categories = allCategories.filter((c) => !isZisCategory(c));

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <PageHeader
        title="Program Donasi"
        description="Pilih program donasi yang ingin Anda bantu. Seluruh donasi disalurkan secara amanah, tepat sasaran, dan dilaporkan secara berkala kepada donatur."
      />

      <Suspense
        fallback={
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <CampaignCardSkeleton key={n} />
            ))}
          </div>
        }
      >
        <ProgramCatalog initialCampaigns={campaigns} categories={categories} />
      </Suspense>
    </main>
  );
}
