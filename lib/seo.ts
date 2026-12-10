import type { Case } from "@/lib/cases";
import { experience, skills } from "@/lib/curriculum";
import { LINKEDIN_URL, INSTAGRAM_URL, DRIBBBLE_URL } from "@/lib/social";
import type { SiteLocale } from "@/lib/siteLocale";

const VERCEL_PROD_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
  : "";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || VERCEL_PROD_URL || "https://comas-sepia.vercel.app").replace(/\/$/, "");
export const SITE_NAME = "Dot Comas";

export function resolveRequestSiteOrigin(
  hdrs?: { get(name: string): string | null } | null,
  env: NodeJS.ProcessEnv = process.env,
): string {
  const forwardedHost = hdrs?.get("x-forwarded-host")?.split(",")[0]?.trim() || "";
  const directHost = hdrs?.get("host")?.split(",")[0]?.trim() || "";
  const hostHeader = forwardedHost || directHost;

  if (hostHeader && /^[a-z0-9.-]+(:\d+)?$/i.test(hostHeader)) {
    const forwardedProto = hdrs?.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
    const isLocalHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(hostHeader);
    const proto = forwardedProto === "http" || forwardedProto === "https" ? forwardedProto : isLocalHost ? "http" : "https";
    return `${proto}://${hostHeader}`;
  }

  const envSite = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (envSite && /^https?:\/\/[^/\s]+/i.test(envSite)) {
    return envSite.replace(/\/+$/, "");
  }

  const vercelProd = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd && /^[a-z0-9.-]+$/i.test(vercelProd)) {
    return `https://${vercelProd}`;
  }

  return "https://comas-sepia.vercel.app";
}

/** An address on the site, absolute: what search engines and AI crawlers keep. */
export const absoluteUrl = (path = "/") => (/^https?:\/\//i.test(path) ? path : `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`);

const PERSON_ID = `${SITE_URL}/#person`;
const WEBSITE_ID = `${SITE_URL}/#website`;
const current = experience[0]?.title.split("@")[1]?.trim();

/** Who the site is about, once: the other entities point to it by `@id`. */
export const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  "@id": PERSON_ID,
  name: "Gutto Rocha",
  alternateName: "Gustavo Rocha",
  url: SITE_URL,
  image: `${SITE_URL}/opengraph-image`,
  jobTitle: "Design Manager",
  description:
    "Designer com mais de 18 anos de experiência. Resolvo problemas. Com design e com quem faz acontecer.",
  ...(current ? { worksFor: { "@type": "Organization", name: current } } : {}),
  address: { "@type": "PostalAddress", addressLocality: "Guarulhos", addressRegion: "SP", addressCountry: "BR" },
  knowsAbout: ["Product Design", "Design Leadership", "UX Research", "Design Systems", "UX Design", "UI Design", ...skills],
  sameAs: [LINKEDIN_URL, INSTAGRAM_URL, DRIBBBLE_URL],
} as const;

export function websiteJsonLd(locale: SiteLocale) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: locale === "en" ? "en" : "pt-BR",
    author: { "@id": PERSON_ID },
    publisher: { "@id": PERSON_ID },
  };
}

/** A case as a creative work by the site's author, with the trail back to the case list. */
export function caseJsonLd(c: Case, locale: SiteLocale, { title, summary, image, url }: { title: string; summary?: string; image?: string; url: string }) {
  const en = locale === "en";
  const list = en ? "/en/cases" : "/cases";
  return [
    {
      "@context": "https://schema.org",
      "@type": "CreativeWork",
      "@id": `${absoluteUrl(url)}#case`,
      name: title,
      headline: title,
      ...(summary ? { description: summary } : {}),
      url: absoluteUrl(url),
      ...(image ? { image: absoluteUrl(image) } : {}),
      inLanguage: en ? "en" : "pt-BR",
      ...(c.year ? { dateCreated: c.year } : {}),
      author: { "@id": PERSON_ID },
      creator: { "@id": PERSON_ID },
      isPartOf: { "@id": WEBSITE_ID },
      about: { "@type": "Organization", name: c.company },
      ...(c.tags?.length ? { keywords: c.tags.join(", ") } : {}),
      genre: "Product design case study",
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: SITE_NAME, item: absoluteUrl(en ? "/en" : "/") },
        { "@type": "ListItem", position: 2, name: "Cases", item: absoluteUrl(list) },
        { "@type": "ListItem", position: 3, name: title, item: absoluteUrl(url) },
      ],
    },
  ];
}
