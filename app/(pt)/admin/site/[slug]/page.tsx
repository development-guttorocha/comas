import type { Metadata } from "next";
import AdminSiteEditor from "@/components/admin/site/AdminSiteEditor";
import { sessionWorkspaceId } from "@/lib/workspaces/request";
import { workspaceSiteBase } from "@/lib/workspaces/paths";

export const metadata: Metadata = {
  title: "Editar página · Site · Dot Comas",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminSiteSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const [{ slug }, ws] = await Promise.all([params, sessionWorkspaceId()]);
  return <AdminSiteEditor slug={slug} publicBase={ws ? workspaceSiteBase(ws) : undefined} />;
}
