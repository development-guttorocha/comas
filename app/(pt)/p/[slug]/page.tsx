import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import SitePageView from "@/components/site/SitePageView";
import { loadPublicSitePageData, metadataForSitePage } from "@/lib/site/renderData";
import { getSocialSession } from "@/lib/social/auth";
import { workspaceForRequestHeaders } from "@/lib/workspaces/domains";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const ws = await workspaceForRequestHeaders(await headers());
  const { page, theme } = await loadPublicSitePageData(slug, ws);
  return metadataForSitePage(page, theme);
}

export default async function CustomPublicSitePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, query, session, hostWorkspace] = await Promise.all([
    params,
    searchParams,
    getSocialSession(),
    headers().then(workspaceForRequestHeaders),
  ]);
  // `?preview=1` from the admin shows the signed-in person's own workspace, whatever the domain.
  const isPreview = query.preview === "1" && session.authenticated && Boolean(session.workspace);
  const ws = isPreview ? session.workspace!.id : hostWorkspace;
  const { page, theme, recentPosts } = await loadPublicSitePageData(slug, ws);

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
