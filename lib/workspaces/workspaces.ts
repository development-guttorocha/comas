import { getEnvAllowedEmails, getExtraAllowedEmails, normalizeAuthEmail } from "@/lib/social/auth";
import { getSupabaseConfig, supabaseHeaders } from "@/lib/supabase";
import { isReservedWorkspaceId } from "./sitePath";

/**
 * Espaços (tenants) e membros.
 *
 * - Um espaço é uma marca/cliente; uma pessoa (e-mail) pode estar em vários, com papel `owner` ou `editor`.
 * - O espaço de hoje tem id `default`, o mesmo id que os dados já usam em `social_settings`.
 * - Quem está em ALLOWED_ADMIN_EMAILS é dono do `default` e administra a plataforma (cria espaços); quem foi
 *   convidado em /admin/chaves (EXTRA_ADMIN_EMAILS) é editor do `default`. Isso vale com ou sem as tabelas
 *   de supabase/comas_workspaces.sql, para ninguém ficar trancado fora durante a troca.
 */

export type WorkspaceRole = "owner" | "editor";
export type Workspace = { id: string; name: string };
export type Membership = { workspace: Workspace; role: WorkspaceRole; source: "env" | "database" };

export const DEFAULT_WORKSPACE: Workspace = { id: "default", name: "Texto em Ciclo" };
export const WORKSPACE_ID = /^[a-z0-9][a-z0-9-]{1,47}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TIMEOUT_MS = 8_000;
const CACHE_TTL_MS = 15_000;

export class WorkspaceError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

export class WorkspaceStorageMissingError extends WorkspaceError {
  constructor() {
    super("Faltam as tabelas de espaços. Rode supabase/comas_workspaces.sql no SQL Editor do Supabase.", 503);
  }
}

const roleRank: Record<WorkspaceRole, number> = { editor: 1, owner: 2 };

/** Platform administrators: can create workspaces and are owners of `default`. */
export function isPlatformAdmin(email: string): boolean {
  return getEnvAllowedEmails().includes(normalizeAuthEmail(email));
}

/** Memberships that come from the environment (the single-workspace setup that exists today). */
export function envMemberships(email: string): Membership[] {
  const normalized = normalizeAuthEmail(email);
  if (getEnvAllowedEmails().includes(normalized)) {
    return [{ workspace: DEFAULT_WORKSPACE, role: "owner", source: "env" }];
  }
  if (getExtraAllowedEmails().includes(normalized)) {
    return [{ workspace: DEFAULT_WORKSPACE, role: "editor", source: "env" }];
  }
  return [];
}

/** Merges env and database memberships: one entry per workspace, keeping the higher role. */
export function mergeMemberships(...lists: Membership[][]): Membership[] {
  const byId = new Map<string, Membership>();
  for (const item of lists.flat()) {
    const current = byId.get(item.workspace.id);
    if (!current) {
      byId.set(item.workspace.id, item);
      continue;
    }
    const role = roleRank[item.role] > roleRank[current.role] ? item.role : current.role;
    // The database name wins over the built-in one, so renaming `default` works.
    const workspace = item.source === "database" ? item.workspace : current.workspace;
    byId.set(item.workspace.id, { workspace, role, source: current.source === "env" || item.source === "env" ? "env" : "database" });
  }
  return [...byId.values()].sort((a, b) =>
    a.workspace.id === DEFAULT_WORKSPACE.id ? -1 : b.workspace.id === DEFAULT_WORKSPACE.id ? 1 : a.workspace.name.localeCompare(b.workspace.name),
  );
}

/** The workspace a session works in: the one in the cookie when still a member, otherwise the first. */
export function pickActiveMembership(memberships: Membership[], preferredId?: string | null): Membership | null {
  return memberships.find(m => m.workspace.id === preferredId) ?? memberships[0] ?? null;
}

const isMissingTable = (status: number, text: string) =>
  status === 404 || /PGRST205|42P01|does not exist|could not find the table/i.test(text);

async function rest<T>(pathAndQuery: string, init?: RequestInit): Promise<T> {
  const sb = getSupabaseConfig();
  if (!sb) throw new WorkspaceStorageMissingError();
  const res = await fetch(`${sb.url}/rest/v1/${pathAndQuery}`, {
    ...init,
    headers: supabaseHeaders(sb.key, (init?.headers as Record<string, string> | undefined) ?? {}),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (isMissingTable(res.status, text)) throw new WorkspaceStorageMissingError();
    if (res.status === 409 || /23505/.test(text)) throw new WorkspaceError("Já existe.", 409);
    throw new WorkspaceError(`Supabase respondeu ${res.status} ao ler espaços.`, 502);
  }
  if (res.status === 204) return [] as T;
  const body = await res.text();
  return (body ? JSON.parse(body) : []) as T;
}

type MemberRow = { workspace_id: string; email: string; role: WorkspaceRole; created_at?: string };
type WorkspaceRow = { id: string; name: string };

async function databaseMemberships(email: string): Promise<Membership[]> {
  if (!getSupabaseConfig()) return [];
  try {
    const rows = await rest<MemberRow[]>(`comas_workspace_members?email=eq.${encodeURIComponent(email)}&select=workspace_id,role`);
    if (!rows.length) return [];
    const ids = [...new Set(rows.map(r => r.workspace_id))].filter(id => WORKSPACE_ID.test(id));
    const workspaces = ids.length
      ? await rest<WorkspaceRow[]>(`comas_workspaces?id=in.(${ids.join(",")})&select=id,name`)
      : [];
    const names = new Map(workspaces.map(w => [w.id, w.name]));
    return rows
      .filter(r => names.has(r.workspace_id) && (r.role === "owner" || r.role === "editor"))
      .map(r => ({ workspace: { id: r.workspace_id, name: names.get(r.workspace_id)! }, role: r.role, source: "database" as const }));
  } catch (error) {
    // Without the tables the env memberships still work; any other failure must not grant access either.
    if (error instanceof WorkspaceStorageMissingError) return [];
    throw error;
  }
}

const cache = new Map<string, { at: number; memberships: Membership[] }>();

export function clearMembershipCache(email?: string) {
  if (email) cache.delete(normalizeAuthEmail(email));
  else cache.clear();
}

/** Every workspace this e-mail belongs to. Cached for a few seconds per instance. */
export async function listMembershipsFor(rawEmail: string, opts?: { fresh?: boolean }): Promise<Membership[]> {
  const email = normalizeAuthEmail(rawEmail);
  if (!EMAIL_RE.test(email)) return [];
  const hit = cache.get(email);
  if (!opts?.fresh && hit && Date.now() - hit.at < CACHE_TTL_MS) {
    return mergeMemberships(envMemberships(email), hit.memberships);
  }
  const fromDb = await databaseMemberships(email);
  cache.set(email, { at: Date.now(), memberships: fromDb });
  return mergeMemberships(envMemberships(email), fromDb);
}

export async function listWorkspaceMembers(workspaceId: string): Promise<Array<{ email: string; role: WorkspaceRole; source: "env" | "database" }>> {
  const env = workspaceId === DEFAULT_WORKSPACE.id
    ? [
        ...getEnvAllowedEmails().map(email => ({ email, role: "owner" as const, source: "env" as const })),
        ...getExtraAllowedEmails().map(email => ({ email, role: "editor" as const, source: "env" as const })),
      ]
    : [];
  let db: MemberRow[] = [];
  if (getSupabaseConfig()) {
    try {
      db = await rest<MemberRow[]>(`comas_workspace_members?workspace_id=eq.${encodeURIComponent(workspaceId)}&select=email,role,workspace_id&order=created_at.asc`);
    } catch (error) {
      if (!(error instanceof WorkspaceStorageMissingError)) throw error;
    }
  }
  const byEmail = new Map<string, { email: string; role: WorkspaceRole; source: "env" | "database" }>();
  for (const m of [...env, ...db.map(r => ({ email: r.email, role: r.role, source: "database" as const }))]) {
    const current = byEmail.get(m.email);
    if (!current || roleRank[m.role] > roleRank[current.role]) byEmail.set(m.email, current?.source === "env" ? { ...m, source: "env" } : m);
  }
  return [...byEmail.values()];
}

/** Whether a workspace already uses this id. Without the tables only the reserved/default ids count as taken. */
export async function workspaceIdTaken(id: string): Promise<boolean> {
  if (id === DEFAULT_WORKSPACE.id || isReservedWorkspaceId(id)) return true;
  if (!getSupabaseConfig() || !WORKSPACE_ID.test(id)) return false;
  try {
    const rows = await rest<WorkspaceRow[]>(`comas_workspaces?id=eq.${encodeURIComponent(id)}&select=id`);
    return rows.length > 0;
  } catch (error) {
    if (error instanceof WorkspaceStorageMissingError) return false;
    throw error;
  }
}

export function slugifyWorkspaceId(name: string): string {
  const base = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return base.length >= 2 ? base : `espaco-${Date.now().toString(36)}`;
}

/** Creates a workspace with its first owner. Only platform administrators may call this. */
export async function createWorkspace(input: { name: string; ownerEmail: string; createdBy: string; id?: string }): Promise<Workspace> {
  if (!isPlatformAdmin(input.createdBy)) throw new WorkspaceError("Só quem administra a plataforma cria espaços.", 403);
  const name = input.name.trim().slice(0, 80);
  if (!name) throw new WorkspaceError("Dê um nome ao espaço.");
  const id = (input.id?.trim() || slugifyWorkspaceId(name)).toLowerCase();
  if (!WORKSPACE_ID.test(id)) throw new WorkspaceError("Identificador inválido: use letras minúsculas, números e hífens.");
  // The id is also the site's address (/<id>), so it cannot take a path the app already uses.
  if (isReservedWorkspaceId(id)) throw new WorkspaceError(`O identificador "${id}" é reservado. Escolha outro nome.`);
  const owner = normalizeAuthEmail(input.ownerEmail);
  if (!EMAIL_RE.test(owner)) throw new WorkspaceError("Informe o e-mail de quem será dono do espaço.");
  try {
    await rest(`comas_workspaces`, {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ id, name, created_by: normalizeAuthEmail(input.createdBy) }),
    });
  } catch (error) {
    if (error instanceof WorkspaceError && error.status === 409) throw new WorkspaceError(`Já existe um espaço com o identificador ${id}.`, 409);
    throw error;
  }
  await rest(`comas_workspace_members`, {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ workspace_id: id, email: owner, role: "owner", invited_by: normalizeAuthEmail(input.createdBy) }),
  });
  clearMembershipCache(owner);
  return { id, name };
}

/** Adds or updates a member. The caller must be owner of the workspace (checked by requireWorkspaceOwner). */
export async function upsertWorkspaceMember(workspaceId: string, rawEmail: string, role: WorkspaceRole, invitedBy: string): Promise<void> {
  const email = normalizeAuthEmail(rawEmail);
  if (!EMAIL_RE.test(email)) throw new WorkspaceError("Informe um e-mail válido.");
  if (role !== "owner" && role !== "editor") throw new WorkspaceError("Papel inválido.");
  await rest(`comas_workspace_members?on_conflict=workspace_id,email`, {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ workspace_id: workspaceId, email, role, invited_by: normalizeAuthEmail(invitedBy) }),
  });
  clearMembershipCache(email);
}

/** Removes a member. The last owner stays; env members are managed in /admin/chaves or the Vercel env. */
export async function removeWorkspaceMember(workspaceId: string, rawEmail: string): Promise<void> {
  const email = normalizeAuthEmail(rawEmail);
  const members = await listWorkspaceMembers(workspaceId);
  const target = members.find(m => m.email === email);
  if (!target) throw new WorkspaceError("Essa pessoa não está no espaço.", 404);
  if (target.source === "env") {
    throw new WorkspaceError("Este acesso vem da configuração do servidor; remova-o em Conexões e Acesso ou nas variáveis da Vercel.", 409);
  }
  if (target.role === "owner" && members.filter(m => m.role === "owner").length <= 1) {
    throw new WorkspaceError("O espaço precisa de pelo menos um dono.", 409);
  }
  await rest(`comas_workspace_members?workspace_id=eq.${encodeURIComponent(workspaceId)}&email=eq.${encodeURIComponent(email)}`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" },
  });
  clearMembershipCache(email);
}
