import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import ComasLanding, { comasLandingMetadata } from "@/components/comas-landing/ComasLanding";
import SitePageView from "@/components/site/SitePageView";
import { loadPublicSitePageData, metadataForSitePage } from "@/lib/site/renderData";
import { getSocialSession } from "@/lib/social/auth";
import { resolveRequestSiteOrigin } from "@/lib/seo";
import { isLinkedSiteHost, workspaceForRequestHeaders } from "@/lib/workspaces/domains";

export const dynamic = "force-dynamic";

/**
 * `/` is the izibizi landing on the platform domain. A domain linked to a workspace in Espaços keeps
 * showing that workspace's site here, and `?preview=1` from the admin keeps showing the signed-in
 * person's own site.
 */
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const hdrs = await headers();
  if ((await searchParams).preview !== "1" && !(await isLinkedSiteHost(hdrs))) {
    return comasLandingMetadata(resolveRequestSiteOrigin(hdrs));
  }
  const ws = await workspaceForRequestHeaders(hdrs);
  const { page, theme, doc } = await loadPublicSitePageData("home", ws);
  return metadataForSitePage(page, theme, doc);
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const hdrs = await headers();
  const [params, session, hostWorkspace, linkedHost] = await Promise.all([
    searchParams,
    getSocialSession(),
    workspaceForRequestHeaders(hdrs),
    isLinkedSiteHost(hdrs),
  ]);
  const authenticated = session.authenticated;
  // `?preview=1` from the admin shows the signed-in person's own workspace, whatever the domain.
  const isPreview = params.preview === "1" && authenticated && Boolean(session.workspace);
  if (!isPreview && !linkedHost) return <ComasLanding />;
  const ws = isPreview ? session.workspace!.id : hostWorkspace;
  const { page, doc, record, theme, recentPosts, isPreviewDraft } = await loadPublicSitePageData("home", ws, {
    preview: isPreview,
  });
  if (page && (page.published || isPreview)) {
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

  redirect(authenticated ? "/admin/inicio" : "/admin/login");
}
