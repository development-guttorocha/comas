import { NextResponse, type NextRequest } from "next/server";
import { getSocialSession, setSessionCookie } from "@/lib/social/auth";
import { sameOrigin } from "@/lib/translations/auth";
import {
  changeWorkspaceOwner,
  createWorkspace,
  listMembershipsFor,
  listWorkspaceMembers,
  planForNewWorkspace,
  renameWorkspace,
  removeWorkspaceMember,
  upsertWorkspaceMember,
  WorkspaceError,
  type WorkspaceRole,
} from "@/lib/workspaces/workspaces";
import { addWorkspaceDomain, listWorkspaceDomains, removeWorkspaceDomain } from "@/lib/workspaces/domains";

import { sendPanelRequestToTeam, sendSpaceApproved, sendSpaceRejected } from "@/lib/landing/spaceRequestEmail";
import { listWorkspaceOverviews } from "@/lib/workspaces/overview";
import {
  approveRequest,
  listPendingRequests,
  listRequestsBy,
  parsePanelRequest,
  rejectRequest,
  RequestStorageMissingError,
  saveWorkspaceRequest,
} from "@/lib/workspaces/requests";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const json = (value: unknown, status = 200) => NextResponse.json(value, { status, headers: NO_STORE });
const fail = (error: unknown) =>
  error instanceof WorkspaceError
    ? json({ error: error.message }, error.status)
    : json({ error: error instanceof Error ? error.message : "Falha." }, 500);

/** The approval queue and every space of the platform. `missingSql` when the queue's table is not there yet. */
async function adminView() {
  const [queue, spaces] = await Promise.all([
    listPendingRequests().then(
      requests => ({ requests, missingSql: false }),
      error => {
        if (error instanceof RequestStorageMissingError) return { requests: [], missingSql: true };
        throw error;
      },
    ),
    listWorkspaceOverviews(),
  ]);
  return { ...queue, spaces };
}

/**
 * The signed-in person's workspaces, the active one and, for its owners, its members.
 * ?view=admin: the approval queue and every space, for the approver only.
 */
export async function GET(request: NextRequest) {
  const session = await getSocialSession();
  if (!session.authenticated || !session.email || !session.workspace) return json({ error: "Não autorizado." }, 401);
  try {
    if (request.nextUrl.searchParams.get("view") === "admin") {
      if (!session.spaceApprover) return json({ error: "Só quem administra o izibizi vê todos os espaços." }, 403);
      return json(await adminView());
    }
    const owner = session.role === "owner";
    const [members, domains] = owner
      ? await Promise.all([listWorkspaceMembers(session.workspace.id), listWorkspaceDomains(session.workspace.id)])
      : [undefined, undefined];
    return json({
      active: session.workspace,
      role: session.role,
      workspaces: session.workspaces ?? [],
      platformAdmin: session.platformAdmin === true,
      ...(members ? { members } : {}),
      ...(domains ? { domains } : {}),
    });
  } catch (error) {
    return fail(error);
  }
}

/**
 * Actions:
 * - switch {workspaceId}: moves the session to another workspace the person belongs to;
 * - add_member {email, role} / remove_member {email}: owners of the active workspace only;
 * - add_domain {host} / remove_domain {host}: owners; the domain then shows this workspace's public site;
 * - rename {name}: owners of the active workspace;
 * - request_space {name, slug?}: anyone signed in asks for a space of their own;
 * - approve_request {requestId, name?, slug?} / reject_request {requestId, reason?} / create {name, ownerEmail, id?} /
 *   change_owner {workspaceId, email}:
 *   the approver only (lib/workspaces/approver.ts).
 */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "Origem inválida." }, 403);
  const session = await getSocialSession();
  if (!session.authenticated || !session.email || !session.workspace) return json({ error: "Não autorizado." }, 401);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return json({ error: "Corpo JSON inválido." }, 400);
  const email = session.email;
  const active = session.workspace;

  try {
    if (body.action === "switch") {
      const target = String(body.workspaceId ?? "");
      const memberships = await listMembershipsFor(email, { fresh: true });
      const chosen = memberships.find(m => m.workspace.id === target);
      if (!chosen) return json({ error: "Você não faz parte desse espaço." }, 403);
      const res = json({ active: chosen.workspace, role: chosen.role });
      setSessionCookie(res, email, { workspaceId: chosen.workspace.id, member: true });
      return res;
    }

    if (body.action === "add_member" || body.action === "remove_member") {
      if (session.role !== "owner") return json({ error: "Só donos do espaço gerenciam membros." }, 403);
      const target = String(body.email ?? "");
      if (body.action === "add_member") {
        const role: WorkspaceRole = body.role === "owner" ? "owner" : "editor";
        await upsertWorkspaceMember(active.id, target, role, email);
      } else {
        await removeWorkspaceMember(active.id, target);
      }
      return json({ members: await listWorkspaceMembers(active.id) });
    }

    if (body.action === "add_domain" || body.action === "remove_domain") {
      if (session.role !== "owner") return json({ error: "Só donos do espaço mudam o domínio do site." }, 403);
      const host = String(body.host ?? "");
      if (body.action === "add_domain") await addWorkspaceDomain(active.id, host);
      else await removeWorkspaceDomain(active.id, host);
      return json({ domains: await listWorkspaceDomains(active.id) });
    }

    if (body.action === "rename") {
      if (session.role !== "owner") return json({ error: "Só donos do espaço mudam o nome." }, 403);
      return json({ workspace: await renameWorkspace(active.id, String(body.name ?? "")) });
    }

    if (body.action === "request_space") {
      const { name, slug } = await parsePanelRequest({ name: body.name, slug: body.slug });
      const plan = await planForNewWorkspace(email);
      const saved = await saveWorkspaceRequest({ slug, spaceName: name, email, origin: "panel" }).catch(error => {
        if (error instanceof RequestStorageMissingError) return "missing" as const;
        throw error;
      });
      if (saved === "duplicate") return json({ error: "Você já pediu este espaço. Falta a aprovação." }, 409);
      const sent = await sendPanelRequestToTeam({ slug, name, email, plan });
      if (saved === "missing" && !sent) return json({ error: "Não conseguimos enviar seu pedido agora. Tente de novo em alguns minutos." }, 502);
      return json({ requests: saved === "saved" ? await listRequestsBy(email) : [] }, 201);
    }

    if (body.action === "approve_request") {
      const { request: approved, workspace } = await approveRequest({
        id: String(body.requestId ?? ""),
        by: email,
        name: typeof body.name === "string" ? body.name : undefined,
        slug: typeof body.slug === "string" ? body.slug : undefined,
      });
      const notified = await sendSpaceApproved(approved.email, workspace);
      return json({ workspace, email: approved.email, notified });
    }

    if (body.action === "reject_request") {
      const rejected = await rejectRequest({
        id: String(body.requestId ?? ""),
        by: email,
        reason: typeof body.reason === "string" ? body.reason : undefined,
      });
      return json({ email: rejected.email, notified: await sendSpaceRejected(rejected.email, rejected.slug, rejected.reason) });
    }

    if (body.action === "create") {
      const workspace = await createWorkspace({
        name: String(body.name ?? ""),
        ownerEmail: String(body.ownerEmail ?? email),
        createdBy: email,
        id: typeof body.id === "string" ? body.id : undefined,
      });
      return json({ workspace }, 201);
    }

    if (body.action === "change_owner") {
      return json(await changeWorkspaceOwner({ workspaceId: String(body.workspaceId ?? ""), email: String(body.email ?? ""), by: email }));
    }

    return json({ error: "Ação inválida." }, 400);
  } catch (error) {
    return fail(error);
  }
}
