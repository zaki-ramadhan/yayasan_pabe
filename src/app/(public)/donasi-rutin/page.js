import { getCampaigns } from "@/services/campaignService";
import { isCampaignClosed } from "@/lib/formatters";
import { RoutineDonationForm } from "@/components/routine-donation/RoutineDonationForm";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Donasi Rutin, Sedekah Subuh & Infak Jumat",
  description:
    "Atur jadwal sedekah subuh, infak jumat, atau donasi rutin bulanan mulai Rp10.000 untuk santunan anak yatim, lansia, dan dhuafa secara amanah.",
  keywords: [
    "donasi rutin",
    "sedekah subuh",
    "sedekah subuh online",
    "infak jumat",
    "sedekah tiap hari",
    "donasi mulai 10 ribu",
    "sedekah subuh transfer ke mana",
    "cara sedekah tiap hari otomatis",
    "sedekah atas nama orang tua",
  ],
  alternates: {
    canonical: "/donasi-rutin",
  },
};

export default async function DonasiRutinPage() {
  const allCampaigns = await getCampaigns();
  const activeCampaigns = allCampaigns.filter((c) => !isCampaignClosed(c));

  return <RoutineDonationForm campaigns={activeCampaigns} />;
}

