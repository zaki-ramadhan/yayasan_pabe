import { getFinancialLedgerData } from "@/services/reportService";
import { FinancialLedgerDashboard } from "@/components/reports/FinancialLedgerDashboard";
import { InformationHeroHeader } from "@/components/shared/InformationHeroHeader";
import { JsonLd } from "@/components/shared/JsonLd";
import {
  DEFAULT_OG_IMAGE,
  buildBreadcrumbJsonLd,
  buildWebPageJsonLd,
} from "@/lib/seo";
import { formatRupiah } from "@/lib/formatters";

export const dynamic = "force-dynamic";

const PAGE_TITLE = "Laporan Keuangan & Transparansi Donasi";
const PAGE_DESCRIPTION =
  "Cek bukti donasi masuk, mutasi kas, dan penyaluran dana zakat, infak, dan sedekah Yayasan Payung Berkah (PABE) Jakarta Timur secara terbuka dan akuntabel.";

export const metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  keywords: [
    "laporan keuangan yayasan",
    "transparansi donasi",
    "cek bukti donasi masuk",
    "bukti penyaluran dana zakat sedekah",
    "yayasan yang transparan laporan keuangannya",
    "yayasan yang ada laporan penyaluran dana",
    "laporan keuangan yayasan yatim jakarta timur",
    "audit zakat infak sedekah",
  ],
  alternates: {
    canonical: "/laporan",
  },
  openGraph: {
    title: `${PAGE_TITLE} - Yayasan Payung Berkah`,
    description: PAGE_DESCRIPTION,
    url: "/laporan",
    type: "website",
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "Laporan Keuangan & Transparansi Yayasan Payung Berkah",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${PAGE_TITLE} - Yayasan Payung Berkah`,
    description: PAGE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
};

export default async function LaporanPage() {
  const ledgerData = await getFinancialLedgerData();
  const { totalIncome = 0, totalExpenses = 0, netBalance = 0 } =
    ledgerData?.grandTotals || {};

  const webPageJsonLd = buildWebPageJsonLd({
    name: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    path: "/laporan",
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Beranda", path: "/" },
    { name: "Laporan Keuangan", path: "/laporan" },
  ]);

  return (
    <div className="w-full">
      <JsonLd data={webPageJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />

      <InformationHeroHeader
        title="Laporan Akuntabilitas & Keuangan"
        description="Transparansi mutasi dana donatur, pembiayaan program mustahik, dan dana kas riil Yayasan Payung Berkah yang dikelola secara profesional dan amanah."
        imageAlt="Latar Belakang Laporan Keuangan Yayasan Payung Berkah"
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
        <section
          aria-label="Ringkasan Transparansi Dana"
          className="rounded-xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-600 leading-relaxed"
        >
          <p>
            Laporan keuangan terbuka{" "}
            <strong className="font-semibold text-slate-900">
              Yayasan Payung Berkah (PABE)
            </strong>{" "}
            mencatat total penerimaan sebesar{" "}
            <strong className="font-semibold text-slate-900">
              {formatRupiah(totalIncome)}
            </strong>
            , total penyaluran dan operasional sebesar{" "}
            <strong className="font-semibold text-slate-900">
              {formatRupiah(totalExpenses)}
            </strong>
            , serta saldo kas tersedia sebesar{" "}
            <strong className="font-semibold text-slate-900">
              {formatRupiah(netBalance)}
            </strong>
            .
          </p>
        </section>

        <FinancialLedgerDashboard
          transactions={ledgerData.transactions}
          campaigns={ledgerData.campaigns}
          grandTotals={ledgerData.grandTotals}
          financialDetails={ledgerData.financialDetails}
          cashFlowDetails={ledgerData.cashFlowDetails}
          hideHeader
        />
      </main>
    </div>
  );
}
