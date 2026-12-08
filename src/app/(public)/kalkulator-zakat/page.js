import prisma from "@/lib/prisma";
import { InformationHeroHeader } from "@/components/shared/InformationHeroHeader";
import { ZakatCalculator } from "@/components/modules/ZakatCalculator";

export const revalidate = 300;

export const metadata = {
  title: "Kalkulator Zakat Penghasilan, Maal & Emas",
  description:
    "Hitung kewajiban zakat penghasilan bulanan, zakat maal, tabungan, perdagangan, dan emas dengan mudah sesuai nisab syariat. Ketahui gaji berapa wajib bayar zakat.",
  keywords: [
    "kalkulator zakat",
    "cara hitung zakat",
    "cara hitung zakat gaji bulanan",
    "gaji berapa wajib bayar zakat",
    "berapa persen zakat penghasilan",
    "hitung zakat emas dan tabungan",
    "zakat maal",
    "nisab zakat terbaru",
  ],
  alternates: {
    canonical: "/kalkulator-zakat",
  },
  openGraph: {
    title: "Kalkulator Zakat Penghasilan, Maal & Emas - Yayasan Payung Berkah",
    description:
      "Alat bantu hitung zakat penghasilan, maal, tabungan, dan emas secara akurat sesuai syariat.",
    url: "/kalkulator-zakat",
    type: "website",
  },
};

export default async function KalkulatorZakatPage() {
  let targetSlug = "zakat";
  try {
    const activeZakat = await prisma.campaign.findFirst({
      where: {
        status: "ACTIVE",
        OR: [
          { slug: "zakat" },
          { category: { slug: "zakat" } },
          { slug: { contains: "zakat", mode: "insensitive" } },
        ],
      },
      select: { slug: true },
    });
    if (activeZakat?.slug) {
      targetSlug = activeZakat.slug;
    }
  } catch (err) {
    console.warn("KalkulatorZakatPage: Prisma lookup fallback:", err?.message);
  }

  return (
    <div className="w-full">
      <InformationHeroHeader
        title="Kalkulator Zakat"
        description="Alat bantu perhitungan zakat secara mudah dan akurat. Gunakan kalkulator ini untuk mengetahui kewajiban zakat maal, penghasilan, perusahaan, perdagangan, dan emas sesuai ketentuan syariat Islam."
        imageAlt="Latar Belakang Kalkulator Zakat Yayasan Payung Berkah"
      />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
        <ZakatCalculator targetCampaignSlug={targetSlug} />
      </main>
    </div>
  );
}
