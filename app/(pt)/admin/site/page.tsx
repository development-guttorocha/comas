import type { Metadata } from "next";
import AdminSiteList from "@/components/admin/site/AdminSiteList";
import { sessionWorkspaceId } from "@/lib/workspaces/request";
import { workspaceSiteBase } from "@/lib/workspaces/paths";

export const metadata: Metadata = {
  title: "Site · Dot Comas",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminSitePage() {
  const ws = await sessionWorkspaceId();
  return <AdminSiteList publicBase={ws ? workspaceSiteBase(ws) : undefined} />;
}
