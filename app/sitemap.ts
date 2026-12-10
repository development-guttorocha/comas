import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { resolveRequestSiteOrigin } from "@/lib/seo";
import { buildSitemapEntries } from "@/lib/site/renderData";
import { listSitePages } from "@/lib/site/store";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [hdrs, pages] = await Promise.all([headers(), listSitePages()]);
  return buildSitemapEntries(pages, resolveRequestSiteOrigin(hdrs));
}
