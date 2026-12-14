import type { Metadata } from "next";
import AdminWorkspaces from "@/components/admin/AdminWorkspaces";
import { requireSocialSession } from "@/lib/social/auth";
import { listWorkspaceDomains } from "@/lib/workspaces/domains";
import { DEFAULT_WORKSPACE, listWorkspaceMembers } from "@/lib/workspaces/workspaces";

export const metadata: Metadata = {
  title: "Espaços · Admin · izibizi",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminWorkspacesPage() {
  const session = await requireSocialSession("/admin/espacos");
  const active = session.workspace ?? DEFAULT_WORKSPACE;
  const role = session.role ?? "editor";
  const owner = role === "owner";
  const [members, domains] = owner
    ? await Promise.all([
        listWorkspaceMembers(active.id).catch(() => []),
        listWorkspaceDomains(active.id).catch(() => []),
      ])
    : [null, null];
  return (
    <AdminWorkspaces
      active={active}
      role={role}
      workspaces={session.workspaces?.length ? session.workspaces : [active]}
      platformAdmin={session.platformAdmin === true}
      initialMembers={members}
      initialDomains={domains}
      currentUserEmail={session.email ?? ""}
    />
  );
}
