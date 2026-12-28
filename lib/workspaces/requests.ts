import { normalizeAuthEmail } from "@/lib/social/auth";
import { slugProblem, toSlug, type SpaceRequest } from "@/lib/landing/spaceRequest";
import { getSupabaseConfig } from "@/lib/supabase";
import { isSpaceApprover } from "./approver";
import {
  createWorkspace,
  planForNewWorkspace,
  workspaceIdTaken,
  workspaceRest as rest,
  WorkspaceError,
  WorkspaceStorageMissingError,
  type Workspace,
  type WorkspacePlan,
} from "./workspaces";

/**
 * Pedidos de espaço: o primeiro espaço de cada pessoa é gratuito, do segundo em diante é pago, e todos passam
 * pela aprovação de `isSpaceApprover`. O plano é calculado na hora de mostrar e de aprovar, nunca guardado no
 * pedido, porque a pessoa pode ganhar um espaço enquanto o pedido espera.
 */

export type WorkspaceRequestStatus = "pending" | "approved" | "rejected";
export type WorkspaceRequest = {
  id: string;
  slug: string;
  spaceName: string;
  email: string;
  personName: string | null;
  contact: Record<string, string>;
  origin: "site" | "panel";
  status: WorkspaceRequestStatus;
  reason: string | null;
  createdAt: string;
};
export type PendingRequest = WorkspaceRequest & { plan: WorkspacePlan };

type Row = {
  id: string;
  slug: string;
  space_name: string;
  email: string;
  person_name: string | null;
  contact: Record<string, string> | null;
  origin: "site" | "panel";
  status: WorkspaceRequestStatus;
  reason: string | null;
  created_at: string;
};

const TABLE = "comas_workspace_requests";
const COLUMNS = "id,slug,space_name,email,person_name,contact,origin,status,reason,created_at";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export class RequestStorageMissingError extends WorkspaceError {
  constructor() {
    super("Falta a tabela de pedidos. Rode supabase/comas_workspace_requests.sql no SQL Editor do Supabase.", 503);
  }
}

const fromRow = (r: Row): WorkspaceRequest => ({
  id: r.id,
  slug: r.slug,
  spaceName: r.space_name,
  email: r.email,
  personName: r.person_name,
  contact: r.contact ?? {},
  origin: r.origin,
  status: r.status,
  reason: r.reason,
  createdAt: r.created_at,
});

async function requestsRest<T>(query: string, init?: RequestInit): Promise<T> {
  try {
    return await rest<T>(`${TABLE}${query}`, init);
  } catch (error) {
    if (error instanceof WorkspaceStorageMissingError) throw new RequestStorageMissingError();
    throw error;
  }
}

/** "estudio-da-ana" → "Estudio da ana": a starting name for requests that only bring the address. */
export function nameFromSlug(slug: string): string {
  const text = slug.replace(/-+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Saves a pending request. Returns "duplicate" when the person already has this same one waiting. */
export async function saveWorkspaceRequest(input: {
  slug: string;
  spaceName: string;
  email: string;
  personName?: string;
  contact?: Record<string, string>;
  origin: "site" | "panel";
}): Promise<"saved" | "duplicate"> {
  try {
    await requestsRest("", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        slug: input.slug,
        space_name: input.spaceName,
        email: normalizeAuthEmail(input.email),
        person_name: input.personName || null,
        contact: input.contact ?? {},
        origin: input.origin,
      }),
    });
    return "saved";
  } catch (error) {
    if (error instanceof WorkspaceError && error.status === 409) return "duplicate";
    throw error;
  }
}

/** What the public form keeps in the queue: no CPF/CNPJ or postal address, which stay in the e-mail. */
export function contactOf(data: SpaceRequest): Record<string, string> {
  const { phone, instagram, tiktok, youtube, x, linkedin, site } = data;
  return Object.fromEntries(Object.entries({ phone, instagram, tiktok, youtube, x, linkedin, site }).filter(([, v]) => v));
}

/** Validates what a signed-in person typed when asking for a space. */
export async function parsePanelRequest(input: { name: unknown; slug: unknown }): Promise<{ name: string; slug: string }> {
  const name = typeof input.name === "string" ? input.name.trim().slice(0, 80) : "";
  if (!name) throw new WorkspaceError("Dê um nome ao espaço.");
  const slug = toSlug(typeof input.slug === "string" && input.slug.trim() ? input.slug : name).replace(/-+$/, "");
  const problem = slugProblem(slug);
  if (problem) throw new WorkspaceError(`Endereço: ${problem}`);
  if (await workspaceIdTaken(slug)) throw new WorkspaceError("Esse endereço já está em uso. Escolha outro.", 409);
  return { name, slug };
}

/** The person's own requests that are waiting or were refused, newest first. */
export async function listRequestsBy(email: string): Promise<WorkspaceRequest[]> {
  if (!getSupabaseConfig()) return [];
  const rows = await requestsRest<Row[]>(
    `?email=eq.${encodeURIComponent(normalizeAuthEmail(email))}&status=in.(pending,rejected)&select=${COLUMNS}&order=created_at.desc&limit=10`,
  );
  return rows.map(fromRow);
}

/** The approval queue, oldest first, each with the plan it would get if approved now. */
export async function listPendingRequests(): Promise<PendingRequest[]> {
  const rows = await requestsRest<Row[]>(`?status=eq.pending&select=${COLUMNS}&order=created_at.asc&limit=200`);
  const emails = [...new Set(rows.map(r => r.email))];
  const plans = new Map(await Promise.all(emails.map(async e => [e, await planForNewWorkspace(e)] as const)));
  return rows.map(r => ({ ...fromRow(r), plan: plans.get(r.email)! }));
}

const assertCanDecide = (by: string, id: string) => {
  if (!isSpaceApprover(by)) throw new WorkspaceError("Só quem administra o izibizi decide pedidos de espaço.", 403);
  if (!UUID.test(id)) throw new WorkspaceError("Pedido inválido.");
};

/** Moves a request out of "pending" only if nobody did it before, so a double click never decides twice. */
async function claim(id: string, patch: Record<string, unknown>): Promise<WorkspaceRequest> {
  const rows = await requestsRest<Row[]>(`?id=eq.${id}&status=eq.pending&select=${COLUMNS}`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ ...patch, decided_at: new Date().toISOString() }),
  });
  if (!rows[0]) throw new WorkspaceError("Este pedido já foi respondido.", 409);
  return fromRow(rows[0]);
}

export async function approveRequest(input: { id: string; by: string; name?: string; slug?: string }): Promise<{
  request: WorkspaceRequest;
  workspace: Workspace;
}> {
  assertCanDecide(input.by, input.id);
  const request = await claim(input.id, { status: "approved", decided_by: normalizeAuthEmail(input.by) });
  let workspace: Workspace;
  try {
    workspace = await createWorkspace({
      name: input.name?.trim() || request.spaceName,
      id: input.slug?.trim() || request.slug,
      ownerEmail: request.email,
      createdBy: input.by,
    });
  } catch (error) {
    // Nothing was created: put the request back in the queue.
    await requestsRest(`?id=eq.${input.id}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ status: "pending", decided_at: null, decided_by: null }),
    });
    throw error;
  }
  // The space exists already; a failed link only loses the reference.
  await requestsRest(`?id=eq.${input.id}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ workspace_id: workspace.id }),
  }).catch(() => undefined);
  return { request, workspace };
}

export async function rejectRequest(input: { id: string; by: string; reason?: string }): Promise<WorkspaceRequest> {
  assertCanDecide(input.by, input.id);
  return claim(input.id, {
    status: "rejected",
    reason: input.reason?.trim().slice(0, 500) || null,
    decided_by: normalizeAuthEmail(input.by),
  });
}
