import { NextResponse, type NextRequest } from "next/server";
import { getSocialSession, setSessionCookie } from "@/lib/social/auth";
import { sameOrigin } from "@/lib/translations/auth";
import {
  createWorkspace,
  listMembershipsFor,
  listWorkspaceMembers,
  removeWorkspaceMember,
  upsertWorkspaceMember,
  WorkspaceError,
  type WorkspaceRole,
} from "@/lib/workspaces/workspaces";
import { addWorkspaceDomain, listWorkspaceDomains, removeWorkspaceDomain } from "@/lib/workspaces/domains";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const json = (value: unknown, status = 200) => NextResponse.json(value, { status, headers: NO_STORE });
const fail = (error: unknown) =>
  error instanceof WorkspaceError
    ? json({ error: error.message }, error.status)
    : json({ error: error instanceof Error ? error.message : "Falha." }, 500);

/** The signed-in person's workspaces, the active one and, for its owners, its members. */
export async function GET() {
  const session = await getSocialSession();
  if (!session.authenticated || !session.email || !session.workspace) return json({ error: "Não autorizado." }, 401);
  try {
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
 * - create {name, ownerEmail, id?}: platform administrators only (ALLOWED_ADMIN_EMAILS).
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

    if (body.action === "create") {
      const workspace = await createWorkspace({
        name: String(body.name ?? ""),
        ownerEmail: String(body.ownerEmail ?? email),
        createdBy: email,
        id: typeof body.id === "string" ? body.id : undefined,
      });
      return json({ workspace }, 201);
    }

    return json({ error: "Ação inválida." }, 400);
  } catch (error) {
    return fail(error);
  }
}
