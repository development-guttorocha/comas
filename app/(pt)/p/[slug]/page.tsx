import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import SitePageView from "@/components/site/SitePageView";
import { loadPublicSitePageData, metadataForSitePage } from "@/lib/site/renderData";
import { getSocialSession } from "@/lib/social/auth";
import { isLinkedSiteHost, workspaceForRequestHeaders } from "@/lib/workspaces/domains";
import { DEFAULT_WORKSPACE_PATH } from "@/lib/workspaces/sitePath";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const ws = await workspaceForRequestHeaders(await headers());
  const { page, theme, doc } = await loadPublicSitePageData(slug, ws);
  return metadataForSitePage(page, theme, doc);
}

export default async function CustomPublicSitePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const hdrs = await headers();
  const [{ slug }, query, session, hostWorkspace, linkedHost] = await Promise.all([
    params,
    searchParams,
    getSocialSession(),
    workspaceForRequestHeaders(hdrs),
    isLinkedSiteHost(hdrs),
  ]);
  // `?preview=1` from the admin shows the signed-in person's own workspace, whatever the domain.
  const isPreview = query.preview === "1" && session.authenticated && Boolean(session.workspace);
  // On the platform domain `/` is the izibizi landing; old /p/ links go to the Texto em Ciclo site path.
  if (!isPreview && !linkedHost) redirect(`/${DEFAULT_WORKSPACE_PATH}/${encodeURIComponent(slug)}`);
  const ws = isPreview ? session.workspace!.id : hostWorkspace;
  const { page, doc, record, theme, recentPosts, isPreviewDraft } = await loadPublicSitePageData(slug, ws, {
    preview: isPreview,
  });

  if (!page || (!page.published && !isPreview)) {
    notFound();
  }

  return (
    <SitePageView
      page={page}
      doc={doc}
      theme={theme}
      recentPosts={recentPosts}
      previewBanner={isPreviewDraft}
      previewHasPublished={Boolean(record?.publishedDoc)}
    />
  );
}
