import type { Metadata, MetadataRoute } from "next";
import type { SitePostPreview } from "@/components/site/SitePageView";
import { plainSiteText, publicPathForPage, type SitePage } from "./model";
import { getSitePage } from "./store";
import { listSocialState } from "@/lib/social/store";
import type { SocialPost, SocialTheme } from "@/lib/social/types";
import { DEFAULT_WORKSPACE_ID } from "@/lib/workspaces/scope";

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

/**
 * Public pages are served from the `default` workspace until each workspace has its own domain
 * (next stage: resolve the workspace from the request host).
 */
export async function loadPublicSitePageData(slug: string, ws: string = DEFAULT_WORKSPACE_ID): Promise<{
  page: SitePage | null;
  theme: SocialTheme | null;
  recentPosts: SitePostPreview[];
}> {
  const [page, social] = await Promise.all([
    getSitePage(ws, slug),
    listSocialState(ws).catch(() => null),
  ]);
  if (!page) return { page: null, theme: social?.theme ?? null, recentPosts: [] };

  const recentPosts = extractRecentSitePosts(social?.posts, Math.max(page.recentPosts.limit, 4));
  return { page, theme: social?.theme ?? null, recentPosts };
}

export function buildSitemapEntries(pages: SitePage[], origin: string): MetadataRoute.Sitemap {
  const cleanOrigin = origin.replace(/\/+$/, "");
  return pages
    .filter(page => page.published)
    .map(page => {
      const parsedDate = Date.parse(page.updatedAt);
      const lastModified = Number.isFinite(parsedDate) ? new Date(parsedDate) : new Date();
      return {
        url: `${cleanOrigin}${publicPathForPage(page.slug)}`,
        lastModified,
        changeFrequency: "weekly" as const,
        priority: page.slug === "home" ? 1 : 0.8,
      };
    });
}

export function resolveAppleWebAppTitle(page: SitePage, theme?: SocialTheme | null): string {
  const raw = plainSiteText(page.seo.title || page.hero.title || page.name || theme?.brandName || "Dot Comas").trim();
  return raw || "Dot Comas";
}

export function metadataForSitePage(page: SitePage | null, theme?: SocialTheme | null): Metadata {
  if (!page || !page.published) {
    return {
      title: "Dot Comas · Estúdio",
      robots: { index: false, follow: false },
    };
  }
  const title = plainSiteText(page.seo.title || page.hero.title || page.name);
  const appleTitle = resolveAppleWebAppTitle(page, theme);
  const siteName = theme?.brandName?.trim() || title;
  const description = page.seo.description || page.hero.subtitle || "";
  const image = page.seo.ogImageUrl || page.hero.imageUrl;
  return {
    title,
    description,
    robots: { index: true, follow: true },
    appleWebApp: {
      capable: true,
      title: appleTitle,
      statusBarStyle: "default",
    },
    openGraph: {
      title,
      description,
      siteName,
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
