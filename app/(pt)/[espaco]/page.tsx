import type { Metadata } from "next";
import SitePageView from "@/components/site/SitePageView";
import { metadataForSitePage } from "@/lib/site/renderData";
import { loadWorkspacePathPage, workspacePathMetadataData } from "@/lib/site/workspaceRoute";

export const dynamic = "force-dynamic";

type Params = Promise<{ espaco: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { espaco } = await params;
  const data = await workspacePathMetadataData(espaco, "home");
  return metadataForSitePage(data?.page ?? null, data?.theme, data?.doc);
}

/** Home of a workspace's site under the platform domain: /texto-em-ciclo, /teste-gutto. */
export default async function WorkspaceSiteHome({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ espaco }, query] = await Promise.all([params, searchParams]);
  const { page, doc, record, theme, recentPosts, isPreviewDraft, base } = await loadWorkspacePathPage(espaco, "home", query.preview === "1");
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
