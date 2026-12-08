import { SITE_URL } from "@/lib/seo";
import { getCampaigns, getZisCampaigns } from "@/services/campaignService";
import { getArticles } from "@/services/articleService";
import { getCampaignDetailHref } from "@/lib/zisFilter";

export const revalidate = 3600;

const STATIC_ROUTES = [
  { path: "/", changeFrequency: "daily", priority: 1.0 },
  { path: "/program", changeFrequency: "daily", priority: 0.9 },
  { path: "/zis", changeFrequency: "daily", priority: 0.9 },
  { path: "/kalkulator-zakat", changeFrequency: "weekly", priority: 0.85 },
  { path: "/donasi-rutin", changeFrequency: "weekly", priority: 0.85 },
  { path: "/artikel", changeFrequency: "daily", priority: 0.85 },
  { path: "/distribusi", changeFrequency: "weekly", priority: 0.8 },
  { path: "/laporan", changeFrequency: "weekly", priority: 0.8 },
  { path: "/tentang-kami", changeFrequency: "monthly", priority: 0.8 },
  { path: "/relawan", changeFrequency: "monthly", priority: 0.7 },
  { path: "/karier", changeFrequency: "weekly", priority: 0.65 },
  { path: "/galeri", changeFrequency: "weekly", priority: 0.65 },
  { path: "/legalitas/akta-notaris", changeFrequency: "yearly", priority: 0.5 },
  { path: "/kebijakan-privasi", changeFrequency: "yearly", priority: 0.3 },
  { path: "/ketentuan-transaksi", changeFrequency: "yearly", priority: 0.3 },
];

export default async function sitemap() {
  const now = new Date();

  const staticEntries = STATIC_ROUTES.map((route) => ({
    url: `${SITE_URL}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  let campaignEntries = [];
  let articleEntries = [];

  try {
    const [programCampaigns, zisCampaigns, articles] = await Promise.all([
      getCampaigns({ excludeZakat: true }),
      getZisCampaigns(),
      getArticles(),
    ]);

    const seenPaths = new Set();
    for (const item of [...programCampaigns, ...zisCampaigns]) {
      if (!item?.slug) continue;
      const href = getCampaignDetailHref(item);
      if (seenPaths.has(href)) continue;
      seenPaths.add(href);

      campaignEntries.push({
        url: `${SITE_URL}${href}`,
        lastModified: item.updatedAt ? new Date(item.updatedAt) : now,
        changeFrequency: "daily",
        priority: 0.8,
      });
    }

    articleEntries = articles
      .filter((a) => a?.slug)
      .map((article) => ({
        url: `${SITE_URL}/artikel/${article.slug}`,
        lastModified: article.updatedAt
          ? new Date(article.updatedAt)
          : article.publishedAt
            ? new Date(article.publishedAt)
            : now,
        changeFrequency: "weekly",
        priority: 0.75,
      }));
  } catch (error) {
    console.warn("Sitemap dynamic entries fallback:", error?.message);
  }

  return [...staticEntries, ...campaignEntries, ...articleEntries];
}

