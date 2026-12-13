import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { resolveRequestSiteOrigin } from "@/lib/seo";
import { buildSitemapEntries } from "@/lib/site/renderData";
import { listSitePages } from "@/lib/site/store";
import { DEFAULT_WORKSPACE_ID } from "@/lib/workspaces/scope";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [hdrs, pages] = await Promise.all([headers(), listSitePages(DEFAULT_WORKSPACE_ID)]);
  return buildSitemapEntries(pages, resolveRequestSiteOrigin(hdrs));
}
