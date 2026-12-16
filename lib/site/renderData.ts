import type { Metadata, MetadataRoute } from "next";
import type { SitePostPreview } from "@/components/site/SitePageView";
import { getSocialTheme, listSocialState } from "@/lib/social/store";
import type { SocialPost, SocialTheme } from "@/lib/social/types";
import { DEFAULT_WORKSPACE_ID } from "@/lib/workspaces/scope";
import { projectV2ToV1Page } from "./migrate";
import { plainSiteText, publicPathForPage, type SitePage } from "./model";
import { findStudioFeedBlock, type SiteDocumentV2, type SitePageRecord } from "./schema";
import { getSitePageRecord } from "./store";

function toPreview(post: SocialPost): SitePostPreview {
  return {
    id: post.id,
    title: post.title,
    caption: post.caption,
    updatedAt: post.updatedAt,
    coverImage:
      post.studioDoc?.canvas?.slides?.[0]?.content?.image ||
      post.studioDoc?.canvas?.slides?.[0]?.elements?.find(e => e.type === "image")?.src ||
      post.slides?.[0]?.imageUrl ||
      undefined,
  };
}

export function extractRecentSitePosts(
  posts: SocialPost[] | undefined,
  limit = 8,
  options?: { mode?: "auto" | "manual"; pinnedPostIds?: string[] },
): SitePostPreview[] {
  const eligible = (posts ?? []).filter(p => p.format !== "reel" && p.status === "exported");

  if (options?.mode === "manual" && Array.isArray(options.pinnedPostIds) && options.pinnedPostIds.length > 0) {
    const byId = new Map(eligible.map(post => [post.id, post]));
    const seen = new Set<string>();
    const picked: SitePostPreview[] = [];
    for (const id of options.pinnedPostIds) {
      if (seen.has(id)) continue;
      const found = byId.get(id);
      if (!found) continue;
      seen.add(id);
      picked.push(toPreview(found));
      if (picked.length >= limit) break;
    }
    return picked;
  }

  return eligible.slice(0, limit).map(toPreview);
}

/**
 * Loads only the requested slug for the workspace and reads `publishedDoc` by default; `draftDoc`
 * is returned strictly when `preview: true` (after verifying workspace session at the route layer).
 */
export async function loadPublicSitePageData(
  slug: string,
  ws: string = DEFAULT_WORKSPACE_ID,
  options?: { preview?: boolean },
): Promise<{
  record: SitePageRecord | null;
  doc: SiteDocumentV2 | null;
  page: SitePage | null;
  theme: SocialTheme | null;
  recentPosts: SitePostPreview[];
  isPreviewDraft: boolean;
}> {
  const record = await getSitePageRecord(ws, slug);
  if (!record) {
    const theme = await getSocialTheme(ws).catch(() => null);
    return { record: null, doc: null, page: null, theme, recentPosts: [], isPreviewDraft: false };
  }

  const targetDoc = options?.preview ? record.draftDoc : record.publishedDoc;
  if (!targetDoc) {
    const theme = await getSocialTheme(ws).catch(() => null);
    return { record, doc: null, page: null, theme, recentPosts: [], isPreviewDraft: false };
  }

  const feedBlock = findStudioFeedBlock(targetDoc);
  let theme: SocialTheme | null = null;
  let recentPosts: SitePostPreview[] = [];

  if (feedBlock) {
    const social = await listSocialState(ws).catch(() => null);
    theme = social?.theme ?? null;
    recentPosts = extractRecentSitePosts(social?.posts, Math.max(feedBlock.props.limit, 4), {
      mode: feedBlock.props.mode,
      pinnedPostIds: feedBlock.props.pinnedPostIds,
    });
  } else {
    theme = await getSocialTheme(ws).catch(() => null);
  }

  const page = projectV2ToV1Page(targetDoc, Boolean(record.publishedDoc));
  return {
    record,
    doc: targetDoc,
    page,
    theme,
    recentPosts,
    isPreviewDraft: Boolean(options?.preview) && (!record.publishedDoc || record.hasUnpublishedChanges),
  };
}

function isRecordEntry(entry: SitePage | SitePageRecord): entry is SitePageRecord {
  return "draftDoc" in entry;
}

export function buildSitemapEntries(
  entries: ReadonlyArray<SitePage | SitePageRecord>,
  origin: string,
): MetadataRoute.Sitemap {
  const cleanOrigin = origin.replace(/\/+$/, "");
  const out: MetadataRoute.Sitemap = [];

  for (const entry of entries) {
    if (isRecordEntry(entry)) {
      if (!entry.publishedDoc) continue;
      const parsedDate = Date.parse(entry.publishedAt ?? entry.updatedAt);
      const lastModified = Number.isFinite(parsedDate) ? new Date(parsedDate) : new Date();
      out.push({
        url: `${cleanOrigin}${publicPathForPage(entry.slug)}`,
        lastModified,
        changeFrequency: "weekly" as const,
        priority: entry.slug === "home" ? 1 : 0.8,
      });
      continue;
    }

    if (!entry.published) continue;
    const parsedDate = Date.parse(entry.updatedAt);
    const lastModified = Number.isFinite(parsedDate) ? new Date(parsedDate) : new Date();
    out.push({
      url: `${cleanOrigin}${publicPathForPage(entry.slug)}`,
      lastModified,
      changeFrequency: "weekly" as const,
      priority: entry.slug === "home" ? 1 : 0.8,
    });
  }

  return out;
}

export function resolveAppleWebAppTitle(page: SitePage, theme?: SocialTheme | null): string {
  const raw = plainSiteText(page.seo.title || page.hero.title || page.name || theme?.brandName || "izibizi").trim();
  return raw || "izibizi";
}

export function metadataForSitePage(page: SitePage | null, theme?: SocialTheme | null): Metadata {
  if (!page || !page.published) {
    return {
      title: "izibizi · Estúdio",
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
