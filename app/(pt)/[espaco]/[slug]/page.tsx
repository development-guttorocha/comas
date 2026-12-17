import type { Metadata } from "next";
import SitePageView from "@/components/site/SitePageView";
import { metadataForSitePage } from "@/lib/site/renderData";
import { loadWorkspacePathPage, workspacePathMetadataData } from "@/lib/site/workspaceRoute";

export const dynamic = "force-dynamic";

type Params = Promise<{ espaco: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { espaco, slug } = await params;
  const data = await workspacePathMetadataData(espaco, slug);
  return metadataForSitePage(data?.page ?? null, data?.theme, data?.doc);
}

/** A page of a workspace's site under the platform domain: /teste-gutto/links. */
export default async function WorkspaceSitePage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ espaco, slug }, query] = await Promise.all([params, searchParams]);
  const { page, doc, record, theme, recentPosts, isPreviewDraft, base } = await loadWorkspacePathPage(espaco, slug, query.preview === "1");
  return (
    <SitePageView
      page={page}
      doc={doc}
      theme={theme}
      recentPosts={recentPosts}
      previewBanner={isPreviewDraft}
      previewHasPublished={Boolean(record?.publishedDoc)}
      homeHref={base}
    />
  );
}
