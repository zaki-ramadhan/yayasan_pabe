import { ORG_PROFILE } from "@/data/orgProfile";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL || "https://payungberkah.or.id"
).replace(/\/+$/, "");

export const DEFAULT_OG_IMAGE = "/img/branding/logo-ypabe.webp";

/**
 * Membangun JSON-LD NGO/Organization dengan alamat & wilayah layanan resmi yayasan.
 * @param {object} [orgSettings]
 */
export function buildOrganizationJsonLd(orgSettings) {
  const name = orgSettings?.name || ORG_PROFILE.name;
  const shortName = orgSettings?.shortName || ORG_PROFILE.shortName;
  const address = orgSettings?.contacts?.address || ORG_PROFILE.contacts.address;
  const phone = orgSettings?.contacts?.whatsapp || ORG_PROFILE.contacts.whatsapp;
  const email = orgSettings?.contacts?.email || ORG_PROFILE.contacts.email;

  return {
    "@context": "https://schema.org",
    "@type": "NGO",
    "@id": `${SITE_URL}/#organization`,
    name,
    alternateName: [shortName, "YPABE", "Yayasan PABE"],
    url: SITE_URL,
    logo: `${SITE_URL}${DEFAULT_OG_IMAGE}`,
    description:
      "Lembaga Kesejahteraan Sosial (LKS) berbadan hukum resmi di Cakung, Jakarta Timur. Menyalurkan zakat, infak, sedekah, wakaf, santunan anak yatim, dan bantuan lansia dhuafa.",
    email,
    telephone: phone,
    hasMap: ORG_PROFILE.contacts.mapsUrl,
    address: {
      "@type": "PostalAddress",
      streetAddress: address,
      addressLocality: "Cakung, Jakarta Timur",
      addressRegion: "DKI Jakarta",
      postalCode: "13950",
      addressCountry: "ID",
    },
    areaServed: [
      { "@type": "AdministrativeArea", name: "Pulo Gebang, Cakung" },
      { "@type": "City", name: "Jakarta Timur" },
      { "@type": "State", name: "DKI Jakarta" },
      { "@type": "Country", name: "Indonesia" },
    ],
    contactPoint: {
      "@type": "ContactPoint",
      telephone: phone,
      contactType: "customer service",
      areaServed: "ID",
      availableLanguage: "Indonesian",
    },
  };
}

/**
 * Membangun JSON-LD WebSite untuk identitas situs di hasil pencarian.
 */
export function buildWebSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    url: SITE_URL,
    name: `${ORG_PROFILE.name} (${ORG_PROFILE.shortName})`,
    inLanguage: "id-ID",
    publisher: { "@id": `${SITE_URL}/#organization` },
  };
}

/**
 * Membangun JSON-LD FAQPage dari daftar FAQ aktif.
 * @param {Array<{question: string, answer: string}>} faqs
 */
export function buildFaqJsonLd(faqs) {
  if (!Array.isArray(faqs) || faqs.length === 0) return null;

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs
      .filter((item) => item?.question && item?.answer)
      .map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
  };
}

/**
 * Membangun JSON-LD Article untuk halaman detail artikel edukasi/berita.
 * @param {object} article
 * @param {string} slug
 */
export function buildArticleJsonLd(article, slug) {
  if (!article) return null;
  const imageUrl = article.bannerUrl?.startsWith("http")
    ? article.bannerUrl
    : `${SITE_URL}${article.bannerUrl || DEFAULT_OG_IMAGE}`;

  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.excerpt || article.title,
    image: [imageUrl],
    datePublished: article.publishedAt
      ? new Date(article.publishedAt).toISOString()
      : undefined,
    dateModified: article.updatedAt
      ? new Date(article.updatedAt).toISOString()
      : undefined,
    author: {
      "@type": "Person",
      name: article.author || ORG_PROFILE.name,
    },
    publisher: { "@id": `${SITE_URL}/#organization` },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${SITE_URL}/artikel/${slug}`,
    },
  };
}

/**
 * Membangun JSON-LD BreadcrumbList untuk navigasi hasil pencarian Google.
 * @param {Array<{name: string, path: string}>} items
 */
export function buildBreadcrumbJsonLd(items) {
  if (!Array.isArray(items) || items.length === 0) return null;

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
    })),
  };
}

/**
 * Membangun JSON-LD WebPage untuk halaman informasi/laporan resmi.
 */
export function buildWebPageJsonLd({ name, description, path }) {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name,
    description,
    url: `${SITE_URL}${path}`,
    inLanguage: "id-ID",
    isPartOf: { "@id": `${SITE_URL}/#website` },
    publisher: { "@id": `${SITE_URL}/#organization` },
  };
}

