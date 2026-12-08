import { getCampaigns, getQuickDonateTargetSlug } from "@/services/campaignService";
import { getTransparencyMetrics } from "@/services/reportService";
import { getArticles } from "@/services/articleService";
import { getInstagramPosts, getInstagramAccount } from "@/services/instagramService";
import { getFaqs } from "@/services/faqService";
import { getOrgSettings } from "@/services/adminSettingsService";
import {
  buildFaqJsonLd,
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
} from "@/lib/seo";
import { JsonLd } from "@/components/shared/JsonLd";
import { isCampaignClosed } from "@/lib/formatters";
import { HomeHero } from "@/components/home/HomeHero";
import { HomePartnersSection } from "@/components/home/HomePartnersSection";
import { HomeFeaturedPrograms } from "@/components/home/HomeFeaturedPrograms";
import { HomeTransparencySection } from "@/components/home/HomeTransparencySection";
import { HomeStrategicRoadmap } from "@/components/home/HomeStrategicRoadmap";
import { HomeInstagramFeed } from "@/components/home/HomeInstagramFeed";
import { HomeArticlesSection } from "@/components/home/HomeArticlesSection";
import { HomeFaqSection } from "@/components/home/HomeFaqSection";
import { HomeCtaSection } from "@/components/home/HomeCtaSection";

export const revalidate = 60;

export const metadata = {
  title: {
    absolute: "Yayasan Payung Berkah | Donasi, Zakat & Santunan Yatim Jakarta Timur",
  },
  description:
    "Salurkan donasi online, zakat, infak, dan sedekah subuh secara amanah bersama Yayasan Payung Berkah (PABE) di Cakung, Jakarta Timur untuk anak yatim, lansia, dan dhuafa.",
  alternates: {
    canonical: "/",
  },
};

export default async function HomePage() {
  const [allCampaigns, metrics, articles, instagramPosts, instagramAccount, faqs, orgSettings] =
    await Promise.all([
      getCampaigns({ status: "ACTIVE" }),
      getTransparencyMetrics(),
      getArticles({ limit: 10 }),
      getInstagramPosts(18),
      getInstagramAccount(),
      getFaqs({ limit: 6 }),
      getOrgSettings(),
    ]);

  const activeCampaigns = allCampaigns.filter((c) => !isCampaignClosed(c));
  const featuredCampaigns = activeCampaigns.slice(0, 5);
  const quickDonateTargetSlug = getQuickDonateTargetSlug(activeCampaigns);
  const organizationJsonLd = buildOrganizationJsonLd(orgSettings);
  const websiteJsonLd = buildWebSiteJsonLd();
  const faqJsonLd = buildFaqJsonLd(faqs);

  return (
    <div className="space-y-16 sm:space-y-20 lg:space-y-28 pb-20 sm:pb-24">
      <JsonLd data={organizationJsonLd} />
      <JsonLd data={websiteJsonLd} />
      <JsonLd data={faqJsonLd} />
      <HomeHero defaultCampaignSlug={quickDonateTargetSlug} />

      <HomePartnersSection />

      <HomeFeaturedPrograms
        campaigns={featuredCampaigns}
        totalCount={activeCampaigns.length}
      />

      <HomeTransparencySection metrics={metrics} />

      <HomeStrategicRoadmap />

      <HomeInstagramFeed posts={instagramPosts} account={instagramAccount} />

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div className="lg:col-span-7">
            <HomeArticlesSection articles={articles} />
          </div>
          <div className="lg:col-span-5">
            <HomeFaqSection faqs={faqs} />
          </div>
        </div>
      </section>

      <HomeCtaSection defaultCampaignSlug={activeCampaigns[0]?.slug} />
    </div>
  );
}
