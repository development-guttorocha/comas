import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SitePageView from "@/components/site/SitePageView";
import { loadPublicSitePageData, metadataForSitePage } from "@/lib/site/renderData";
import { isSocialAuthenticated } from "@/lib/social/auth";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { page, theme } = await loadPublicSitePageData(slug);
  return metadataForSitePage(page, theme);
}

export default async function CustomPublicSitePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, query, authenticated] = await Promise.all([
    params,
    searchParams,
    isSocialAuthenticated(),
  ]);
  const { page, theme, recentPosts } = await loadPublicSitePageData(slug);
  const isPreview = query.preview === "1" && authenticated;

  if (!page || (!page.published && !isPreview)) {
    notFound();
  }

  return (
    <SitePageView
      page={page}
      theme={theme}
      recentPosts={recentPosts}
      previewBanner={!page.published && isPreview}
    />
  );
}
