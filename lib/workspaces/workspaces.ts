import { getEnvAllowedEmails, getExtraAllowedEmails, normalizeAuthEmail } from "@/lib/social/auth";
import { getSupabaseConfig, supabaseHeaders } from "@/lib/supabase";
import { isSpaceApprover } from "./approver";
import { isReservedWorkspaceId } from "./sitePath";

/**
 * Espaços (tenants) e membros.
 *
 * - Um espaço é uma marca/cliente; uma pessoa (e-mail) pode estar em vários, com papel `owner` ou `editor`.
 * - O espaço de hoje tem id `default`, o mesmo id que os dados já usam em `social_settings`.
 * - Quem está em ALLOWED_ADMIN_EMAILS administra a plataforma e é dono do `default` enquanto ele não tem dono
 *   próprio no banco, ou enquanto a pessoa não tem outro espaço (`adminLeftDefault`); só o aprovador
 *   (lib/workspaces/approver.ts) cria espaços, direto ou aprovando um pedido (./requests.ts); quem foi
 *   convidado em /admin/chaves (EXTRA_ADMIN_EMAILS) é editor do `default`. Isso vale com ou sem as tabelas
 *   de supabase/comas_workspaces.sql, para ninguém ficar trancado fora durante a troca.
 */

export type WorkspaceRole = "owner" | "editor";
export type Workspace = { id: string; name: string };
/** The first space a person is responsible for is free; from the second on, paid. */
export type WorkspacePlan = "free" | "paid";
export type WorkspaceDetails = Workspace & { plan: WorkspacePlan; ownerEmail: string | null; createdAt: string | null };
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

/** Platform administrators: owners of `default` who also manage the platform's keys and access. */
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
  status === 404 || /PGRST20[45]|42P01|42703|does not exist|could not find the table/i.test(text);

export async function workspaceRest<T>(pathAndQuery: string, init?: RequestInit): Promise<T> {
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

const rest = workspaceRest;

type MemberRow = { workspace_id: string; email: string; role: WorkspaceRole; created_at?: string };
type WorkspaceRow = { id: string; name: string };
type MemberWithWorkspace = MemberRow & { workspace: WorkspaceRow | null };

/** Members and their workspaces in one trip to the database, through the foreign key between the two tables. */
async function memberRows(email: string): Promise<{ rows: MemberRow[]; names: Map<string, string> }> {
  const filter = `comas_workspace_members?email=eq.${encodeURIComponent(email)}`;
  try {
    const joined = await rest<MemberWithWorkspace[]>(`${filter}&select=workspace_id,role,workspace:comas_workspaces(id,name)`);
    return { rows: joined, names: new Map(joined.flatMap(r => (r.workspace ? [[r.workspace.id, r.workspace.name] as const] : []))) };
  } catch (error) {
    if (!(error instanceof WorkspaceError) || error instanceof WorkspaceStorageMissingError) throw error;
    // A database without that foreign key cannot join: read the two tables one after the other.
    const rows = await rest<MemberRow[]>(`${filter}&select=workspace_id,role`);
    const ids = [...new Set(rows.map(r => r.workspace_id))].filter(id => WORKSPACE_ID.test(id));
    const workspaces = ids.length
      ? await rest<WorkspaceRow[]>(`comas_workspaces?id=in.(${ids.join(",")})&select=id,name`)
      : [];
    return { rows, names: new Map(workspaces.map(w => [w.id, w.name])) };
  }
}

async function databaseMemberships(email: string): Promise<Membership[]> {
  if (!getSupabaseConfig()) return [];
  try {
    const { rows, names } = await memberRows(email);
    return rows
      .filter(r => names.has(r.workspace_id) && (r.role === "owner" || r.role === "editor"))
      .map(r => ({ workspace: { id: r.workspace_id, name: names.get(r.workspace_id)! }, role: r.role, source: "database" as const }));
  } catch (error) {
    // Without the tables the env memberships still work; any other failure must not grant access either.
    if (error instanceof WorkspaceStorageMissingError) return [];
    throw error;
  }
}

/** Whether `default` has an owner of its own in the database, not only the platform administrators. */
async function defaultHasOwner(): Promise<boolean> {
  try {
    const rows = await rest<MemberRow[]>(`comas_workspace_members?workspace_id=eq.${DEFAULT_WORKSPACE.id}&role=eq.owner&select=email&limit=1`);
    return rows.length > 0;
  } catch (error) {
    if (error instanceof WorkspaceStorageMissingError) return false;
    throw error;
  }
}

/**
 * Administering the platform is not owning a client's space: once `default` has its own owner, an administrator
 * who has another space to work in stops being a member of it. Until both are true they stay, so nobody is locked out.
 */
async function adminLeftDefault(email: string, fromDb: Membership[]): Promise<boolean> {
  return isPlatformAdmin(email) && fromDb.some(m => m.workspace.id !== DEFAULT_WORKSPACE.id) && defaultHasOwner();
}

const cache = new Map<string, { at: number; memberships: Membership[]; leftDefault: boolean }>();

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
    return mergeMemberships(hit.leftDefault ? [] : envMemberships(email), hit.memberships);
  }
  const fromDb = await databaseMemberships(email);
  const leftDefault = await adminLeftDefault(email, fromDb);
  cache.set(email, { at: Date.now(), memberships: fromDb, leftDefault });
  return mergeMemberships(leftDefault ? [] : envMemberships(email), fromDb);
}

/** The administrators who are still members of `default` (see adminLeftDefault). */
async function adminsInDefault(): Promise<string[]> {
  const present = await Promise.all(
    getEnvAllowedEmails().map(async email => !(await adminLeftDefault(email, await databaseMemberships(email)))),
  );
  return getEnvAllowedEmails().filter((_, i) => present[i]);
}

export async function listWorkspaceMembers(workspaceId: string): Promise<Array<{ email: string; role: WorkspaceRole; source: "env" | "database" }>> {
  if (workspaceId === DEFAULT_WORKSPACE.id) {
    // The invited e-mails are saved in the panel; an instance that has not read them yet would list only the owners.
    const { hydrateExtraAdminEmails } = await import("@/lib/admin/apiKeys");
    await hydrateExtraAdminEmails(false).catch(() => undefined);
  }
  const admins = workspaceId === DEFAULT_WORKSPACE.id ? await adminsInDefault() : [];
  const env = workspaceId === DEFAULT_WORKSPACE.id
    ? [
        ...admins.map(email => ({ email, role: "owner" as const, source: "env" as const })),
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

type DetailsRow = WorkspaceRow & { plan?: WorkspacePlan; owner_email?: string | null; created_at?: string };

/** Spaces with plan and responsible person: the given ids, or all of them. */
export async function listWorkspaceDetails(ids?: string[]): Promise<WorkspaceDetails[]> {
  const wanted = ids?.filter(id => WORKSPACE_ID.test(id));
  const builtIn: WorkspaceDetails[] = !wanted || wanted.includes(DEFAULT_WORKSPACE.id)
    ? [{ ...DEFAULT_WORKSPACE, plan: "free", ownerEmail: null, createdAt: null }]
    : [];
  if (!getSupabaseConfig()) return builtIn;
  if (wanted && !wanted.length) return [];
  const filter = `${wanted ? `id=in.(${wanted.join(",")})&` : ""}order=created_at.asc&limit=1000`;
  let rows: DetailsRow[];
  try {
    rows = await rest<DetailsRow[]>(`comas_workspaces?${filter}&select=id,name,created_at,plan,owner_email`);
  } catch (error) {
    if (!(error instanceof WorkspaceStorageMissingError)) throw error;
    // Before comas_workspace_requests.sql there is no plan or responsible person to read.
    try {
      rows = await rest<DetailsRow[]>(`comas_workspaces?${filter}&select=id,name,created_at`);
    } catch (inner) {
      if (inner instanceof WorkspaceStorageMissingError) return builtIn;
      throw inner;
    }
  }
  return rows.map(r => ({
    id: r.id,
    name: r.name,
    plan: r.plan ?? "free",
    ownerEmail: r.owner_email ?? null,
    createdAt: r.created_at ?? null,
  }));
}

/** The plan the next space of this person gets: free only while they are responsible for none. */
export async function planForNewWorkspace(rawEmail: string): Promise<WorkspacePlan> {
  const email = encodeURIComponent(normalizeAuthEmail(rawEmail));
  try {
    const rows = await rest<Array<{ id: string }>>(`comas_workspaces?owner_email=eq.${email}&select=id&limit=1`);
    return rows.length ? "paid" : "free";
  } catch (error) {
    if (!(error instanceof WorkspaceStorageMissingError)) throw error;
    const rows = await rest<MemberRow[]>(`comas_workspace_members?email=eq.${email}&role=eq.owner&select=workspace_id&limit=1`);
    return rows.length ? "paid" : "free";
  }
}

export async function renameWorkspace(workspaceId: string, rawName: string): Promise<Workspace> {
  const name = rawName.trim().slice(0, 80);
  if (!name) throw new WorkspaceError("Dê um nome ao espaço.");
  if (workspaceId === DEFAULT_WORKSPACE.id) throw new WorkspaceError("O nome deste espaço é fixo.");
  await rest(`comas_workspaces?id=eq.${encodeURIComponent(workspaceId)}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ name }),
  });
  clearMembershipCache();
  return { id: workspaceId, name };
}

/** Creates a workspace with its first owner. Only the approver may call this (lib/workspaces/approver.ts). */
export async function createWorkspace(input: { name: string; ownerEmail: string; createdBy: string; id?: string }): Promise<Workspace> {
  if (!isSpaceApprover(input.createdBy)) throw new WorkspaceError("Só quem administra o izibizi cria espaços.", 403);
  const name = input.name.trim().slice(0, 80);
  if (!name) throw new WorkspaceError("Dê um nome ao espaço.");
  const id = (input.id?.trim() || slugifyWorkspaceId(name)).toLowerCase();
  if (!WORKSPACE_ID.test(id)) throw new WorkspaceError("Identificador inválido: use letras minúsculas, números e hífens.");
  // The id is also the site's address (/<id>), so it cannot take a path the app already uses.
  if (isReservedWorkspaceId(id)) throw new WorkspaceError(`O identificador "${id}" é reservado. Escolha outro nome.`);
  const owner = normalizeAuthEmail(input.ownerEmail);
  if (!EMAIL_RE.test(owner)) throw new WorkspaceError("Informe o e-mail de quem será dono do espaço.");
  const base = { id, name, created_by: normalizeAuthEmail(input.createdBy) };
  const insert = (row: Record<string, unknown>) =>
    rest(`comas_workspaces`, { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(row) });
  try {
    const plan = await planForNewWorkspace(owner);
    try {
      await insert({ ...base, plan, owner_email: owner });
    } catch (error) {
      // Before comas_workspace_requests.sql the table has no plan or owner_email.
      if (!(error instanceof WorkspaceStorageMissingError)) throw error;
      await insert(base);
    }
  } catch (error) {
    if (error instanceof WorkspaceError && error.status === 409) throw new WorkspaceError(`O endereço ${id} já está em uso.`, 409);
    throw error;
  }
  await rest(`comas_workspace_members`, {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ workspace_id: id, email: owner, role: "owner", invited_by: normalizeAuthEmail(input.createdBy) }),
  }).catch(async error => {
    // A space without an owner is unreachable and holds the address: undo the insert above.
    await rest(`comas_workspaces?id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } }).catch(() => undefined);
    throw error;
  });
  clearMembershipCache(owner);
  return { id, name };
}

/**
 * Moves a space to another responsible e-mail, for when it was created for the wrong address. The new person
 * becomes owner and the previous one leaves the space; its content stays. Only the approver may call this.
 */
export async function changeWorkspaceOwner(input: { workspaceId: string; email: string; by: string }): Promise<{ workspace: Workspace; email: string }> {
  if (!isSpaceApprover(input.by)) throw new WorkspaceError("Só quem administra o izibizi troca o responsável de um espaço.", 403);
  const { workspaceId } = input;
  if (!WORKSPACE_ID.test(workspaceId)) throw new WorkspaceError("Espaço inválido.");
  const email = normalizeAuthEmail(input.email);
  if (!EMAIL_RE.test(email)) throw new WorkspaceError("Informe um e-mail válido.");
  const [space] = await rest<DetailsRow[]>(`comas_workspaces?id=eq.${workspaceId}&select=id,name,owner_email`);
  if (!space) throw new WorkspaceError("Este espaço não existe mais.", 404);
  const previous = space.owner_email ?? null;
  if (previous === email) throw new WorkspaceError("Essa pessoa já é a responsável pelo espaço.", 409);

  // `default` came before the plans, so it keeps the one it has.
  const plan = workspaceId === DEFAULT_WORKSPACE.id ? {} : { plan: await planForNewWorkspace(email) };
  // The new owner enters before the previous one leaves, so a failure midway never leaves the space without one.
  await upsertWorkspaceMember(workspaceId, email, "owner", input.by);
  // `owner_email` changes last: if a step above it fails, trying again still knows who has to leave.
  if (previous) {
    await rest(`comas_workspace_members?workspace_id=eq.${workspaceId}&email=eq.${encodeURIComponent(previous)}`, {
      method: "DELETE",
      headers: { Prefer: "return=minimal" },
    });
    if (workspaceId === DEFAULT_WORKSPACE.id) {
      // An invitation from Conexões also opens this space, so it goes with the membership.
      const { hydrateExtraAdminEmails, removeAccessEmail } = await import("@/lib/admin/apiKeys");
      await hydrateExtraAdminEmails(true);
      if (getExtraAllowedEmails().includes(previous)) await removeAccessEmail(previous);
    }
  }
  await rest(`comas_workspaces?id=eq.${workspaceId}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ owner_email: email, ...plan }),
  });
  // Everyone, because giving `default` an owner also changes what the administrators belong to.
  clearMembershipCache();
  return { workspace: { id: space.id, name: space.name }, email };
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
