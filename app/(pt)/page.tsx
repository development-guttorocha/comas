import type { Metadata } from "next";
import { redirect } from "next/navigation";
import SitePageView from "@/components/site/SitePageView";
import { loadPublicSitePageData, metadataForSitePage } from "@/lib/site/renderData";
import { isSocialAuthenticated } from "@/lib/social/auth";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { page, theme } = await loadPublicSitePageData("home");
  return metadataForSitePage(page, theme);
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, authenticated, { page, theme, recentPosts }] = await Promise.all([
    searchParams,
    isSocialAuthenticated(),
    loadPublicSitePageData("home"),
  ]);

  const isPreview = params.preview === "1" && authenticated;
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
