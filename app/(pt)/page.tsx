import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import SitePageView from "@/components/site/SitePageView";
import { loadPublicSitePageData, metadataForSitePage } from "@/lib/site/renderData";
import { getSocialSession } from "@/lib/social/auth";
import { workspaceForRequestHeaders } from "@/lib/workspaces/domains";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const ws = await workspaceForRequestHeaders(await headers());
  const { page, theme } = await loadPublicSitePageData("home", ws);
  return metadataForSitePage(page, theme);
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, session, hostWorkspace] = await Promise.all([
    searchParams,
    getSocialSession(),
    headers().then(workspaceForRequestHeaders),
  ]);
  const authenticated = session.authenticated;
  // `?preview=1` from the admin shows the signed-in person's own workspace, whatever the domain.
  const isPreview = params.preview === "1" && authenticated && Boolean(session.workspace);
  const ws = isPreview ? session.workspace!.id : hostWorkspace;
  const { page, theme, recentPosts } = await loadPublicSitePageData("home", ws);
  if (page && (page.published || isPreview)) {
    return (
      <SitePageView
        page={page}
        theme={theme}
        recentPosts={recentPosts}
        previewBanner={!page.published && isPreview}
      />
    );
  }

  redirect(authenticated ? "/admin/inicio" : "/admin/login");
}
