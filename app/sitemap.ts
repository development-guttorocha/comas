import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { resolveRequestSiteOrigin } from "@/lib/seo";
import { buildSitemapEntries } from "@/lib/site/renderData";
import { listPublishedSitePageRecords } from "@/lib/site/store";
import { workspaceForRequestHeaders } from "@/lib/workspaces/domains";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const hdrs = await headers();
  const records = await listPublishedSitePageRecords(await workspaceForRequestHeaders(hdrs));
  return buildSitemapEntries(records, resolveRequestSiteOrigin(hdrs));
}
