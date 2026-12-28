import type { Metadata } from "next";
import AdminWorkspaces, { type SpacesTab } from "@/components/admin/spaces/AdminWorkspaces";
import { requireSocialSession } from "@/lib/social/auth";
import { listWorkspaceDomains } from "@/lib/workspaces/domains";
import { listWorkspaceOverviews } from "@/lib/workspaces/overview";
import { listRequestsBy } from "@/lib/workspaces/requests";
import { DEFAULT_WORKSPACE, listMembershipsFor, listWorkspaceMembers, planForNewWorkspace } from "@/lib/workspaces/workspaces";

export const metadata: Metadata = {
  title: "Espaços · Admin · izibizi",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminWorkspacesPage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const { aba } = await searchParams;
  // The approval e-mail links to ?aba=pedidos, so the login has to come back to it.
  const session = await requireSocialSession(aba === "pedidos" ? "/admin/espacos?aba=pedidos" : "/admin/espacos");
  const active = session.workspace ?? DEFAULT_WORKSPACE;
  const email = session.email ?? "";
  const owner = session.role === "owner";
  const approver = session.spaceApprover === true;

  const memberships = await listMembershipsFor(email).catch(() => []);
  const mine = memberships.length ? memberships : [{ workspace: active, role: session.role ?? ("editor" as const) }];
  const [overviews, members, domains, requests, nextPlan] = await Promise.all([
    listWorkspaceOverviews(mine.map(m => m.workspace.id)).catch(() => []),
    owner ? listWorkspaceMembers(active.id).catch(() => []) : [],
    owner ? listWorkspaceDomains(active.id).catch(() => []) : [],
    listRequestsBy(email).catch(() => []),
    planForNewWorkspace(email).catch(() => "paid" as const),
  ]);
  const noStats = { posts: null, documents: null, publishedPages: null, members: null, lastEdit: null };
  const spaces = mine.map(({ workspace, role }) => {
    const found = overviews.find(o => o.id === workspace.id);
    return { plan: "free" as const, ownerEmail: null, createdAt: null, stats: noStats, ...found, ...workspace, role };
  });

  const tab: SpacesTab = aba === "pedidos" && approver ? "pedidos" : aba === "configurar" && owner ? "configurar" : "espacos";
  return (
    <AdminWorkspaces
      active={active}
      spaces={spaces}
      owner={owner}
      approver={approver}
      nextPlan={nextPlan}
      initialTab={tab}
      initialMembers={members}
      initialDomains={domains}
      initialRequests={requests}
      currentUserEmail={email}
    />
  );
}
