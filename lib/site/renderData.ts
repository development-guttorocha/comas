import type { Metadata } from "next";
import type { SitePostPreview } from "@/components/site/SitePageView";
import { plainSiteText, type SitePage } from "./model";
import { getSitePage } from "./store";
import { listSocialState } from "@/lib/social/store";
import type { SocialPost, SocialTheme } from "@/lib/social/types";

export function extractRecentSitePosts(posts: SocialPost[] | undefined, limit = 8): SitePostPreview[] {
  return (posts ?? [])
    .filter(p => p.format !== "reel" && p.status === "exported")
    .slice(0, limit)
    .map(p => ({
      id: p.id,
      title: p.title,
      caption: p.caption,
      updatedAt: p.updatedAt,
      coverImage:
        p.studioDoc?.canvas?.slides?.[0]?.content?.image ||
        p.studioDoc?.canvas?.slides?.[0]?.elements?.find(e => e.type === "image")?.src ||
        p.slides?.[0]?.imageUrl ||
        undefined,
    }));
}

export async function loadPublicSitePageData(slug: string): Promise<{
  page: SitePage | null;
  theme: SocialTheme | null;
  recentPosts: SitePostPreview[];
}> {
  const [page, social] = await Promise.all([
    getSitePage(slug),
    listSocialState().catch(() => null),
  ]);
  if (!page) return { page: null, theme: social?.theme ?? null, recentPosts: [] };

  const recentPosts = extractRecentSitePosts(social?.posts, Math.max(page.recentPosts.limit, 4));
  return { page, theme: social?.theme ?? null, recentPosts };
}

export function metadataForSitePage(page: SitePage | null): Metadata {
  if (!page || !page.published) {
    return {
      title: "Dot Comas · Estúdio",
      robots: { index: false, follow: false },
    };
  }
  const title = plainSiteText(page.seo.title || page.hero.title || page.name);
  const description = page.seo.description || page.hero.subtitle || "";
  const image = page.seo.ogImageUrl || page.hero.imageUrl;
  return {
    title,
    description,
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description,
      type: "website",
      ...(image ? { images: [{ url: image }] } : {}),
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}
