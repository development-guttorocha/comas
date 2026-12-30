import { createHash } from "node:crypto";
import type { Metadata } from "next";
import AdminSiteList from "@/components/admin/site/AdminSiteList";
import { getSocialSession } from "@/lib/social/auth";
import { workspaceSiteBase } from "@/lib/workspaces/paths";

export const metadata: Metadata = {
  title: "Site · izibizi",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminSitePage() {
  const session = await getSocialSession();
  const workspaceId = session.authenticated ? session.workspace?.id : undefined;
  const draftScope = workspaceId && session.email
    ? createHash("sha256").update(JSON.stringify([session.email, workspaceId])).digest("hex")
    : null;

  return (
    <AdminSiteList
      key={draftScope}
      draftScope={draftScope}
      publicBase={workspaceId ? workspaceSiteBase(workspaceId) : undefined}
    />
  );
}
