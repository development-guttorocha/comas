import type { Metadata } from "next";
import AdminWorkspaces from "@/components/admin/AdminWorkspaces";
import { requireSocialSession } from "@/lib/social/auth";
import { DEFAULT_WORKSPACE, listWorkspaceMembers } from "@/lib/workspaces/workspaces";

export const metadata: Metadata = {
  title: "Espaços · Admin · Comas",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminWorkspacesPage() {
  const session = await requireSocialSession("/admin/espacos");
  const active = session.workspace ?? DEFAULT_WORKSPACE;
  const role = session.role ?? "editor";
  const members = role === "owner" ? await listWorkspaceMembers(active.id).catch(() => []) : null;
  return (
    <AdminWorkspaces
      active={active}
      role={role}
      workspaces={session.workspaces?.length ? session.workspaces : [active]}
      platformAdmin={session.platformAdmin === true}
      initialMembers={members}
      currentUserEmail={session.email ?? ""}
    />
  );
}
