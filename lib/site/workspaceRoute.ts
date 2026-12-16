import { notFound } from "next/navigation";
import { getSocialSession } from "@/lib/social/auth";
import { workspaceForPath, workspaceSiteBase } from "@/lib/workspaces/paths";
import { loadPublicSitePageData } from "./renderData";

/** Data for a site page served under /<espaço>; 404 when the path names no workspace or the page is not public. */
export async function loadWorkspacePathPage(espaco: string, slug: string, preview: boolean) {
  const ws = await workspaceForPath(espaco);
  if (!ws) notFound();
  const session = preview ? await getSocialSession() : null;
  // `?preview=1` shows drafts only to someone signed in to this same workspace.
  const isPreview = Boolean(session?.authenticated && session.workspace?.id === ws);
  const data = await loadPublicSitePageData(slug, ws, { preview: isPreview });
  if (!data.page || (!data.page.published && !isPreview)) notFound();
  return { ...data, page: data.page, isPreview, base: workspaceSiteBase(ws) };
}

export async function workspacePathMetadataData(espaco: string, slug: string) {
  const ws = await workspaceForPath(espaco);
  if (!ws) return null;
  return loadPublicSitePageData(slug, ws);
}
