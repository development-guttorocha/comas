import { getSupabaseConfig, supabaseHeaders } from "@/lib/supabase";
import { assertWorkspaceId } from "@/lib/workspaces/scope";
import { DOCUMENTS_PER_PAGE, type DocumentSummary, type DocumentWrite, type SavedDocument } from "./model";

type DocumentRow = { id: string; title: string; updated_at: string; revision: string; blocks: SavedDocument["blocks"]; deleted_at: string | null };
const active = { deleted_at: "is.null" };
const retentionHours = 720;
const restoreCutoff = () => new Date(Date.now() - retentionHours * 60 * 60 * 1000).toISOString();

/** Every query is scoped to one workspace: reads, updates and conflict checks filter by it, inserts carry it. */
async function requestRows<T>(ws: string, query: Record<string, string>, method = "GET", body?: object): Promise<T[]> {
  const config = getSupabaseConfig();
  if (!config) throw new Error("Armazenamento de documentos indisponível.");
  const workspaceId = assertWorkspaceId(ws);
  const scoped = method === "POST" ? query : { workspace_id: `eq.${workspaceId}`, ...query };
  if (method === "POST" && body) body = { ...body, workspace_id: workspaceId };
  const response = await fetch(`${config.url}/rest/v1/comas_documents?${new URLSearchParams(scoped)}`, {
    method,
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
    headers: supabaseHeaders(config.key, {
      Prefer: method === "POST" ? "resolution=ignore-duplicates,return=representation" : "return=representation",
    }),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Armazenamento de documentos respondeu ${response.status}.`);
  return await response.json() as T[];
}

const summary = (row: Pick<DocumentRow, "id" | "title" | "updated_at">): DocumentSummary => ({
  id: row.id,
  title: row.title,
  updatedAt: row.updated_at,
});

export async function listDocuments(ws: string, page: number) {
  const rows = await requestRows<DocumentRow>(ws, {
    ...active,
    select: "id,title,updated_at",
    order: "updated_at.desc,id.desc",
    offset: String((page - 1) * DOCUMENTS_PER_PAGE),
    limit: String(DOCUMENTS_PER_PAGE + 1),
  });
  return { documents: rows.slice(0, DOCUMENTS_PER_PAGE).map(summary), hasNextPage: rows.length > DOCUMENTS_PER_PAGE };
}

export async function getDocument(ws: string, id: string): Promise<SavedDocument | null> {
  const [row] = await requestRows<DocumentRow>(ws, { id: `eq.${id}`, ...active, select: "id,title,updated_at,revision,blocks" });
  return row ? { ...summary(row), revision: row.revision, blocks: row.blocks } : null;
}

export async function writeDocument(ws: string, id: string, write: DocumentWrite): Promise<"saved" | "missing" | "conflict" | "trashed"> {
  const { baseRevision, revision, title, blocks } = write;
  const values = { title, blocks, revision, updated_at: new Date().toISOString() };
  const rows = baseRevision === null
    ? await requestRows<{ revision: string }>(ws, { select: "revision", on_conflict: "id" }, "POST", { id, ...values })
    : await requestRows<{ revision: string }>(ws, { select: "revision", id: `eq.${id}`, revision: `eq.${baseRevision}`, ...active }, "PATCH", values);

  if (rows.length) return "saved";
  // A retry after a lost response can confirm its own write without replacing a newer one.
  const [current] = await requestRows<{ revision: string; deleted_at: string | null }>(ws, { id: `eq.${id}`, select: "revision,deleted_at" });
  if (current?.deleted_at) return "trashed";
  if (current?.revision === revision) return "saved";
  return current ? "conflict" : "missing";
}

export type TrashedDocument = DocumentSummary & { deletedAt: string; remainingDays: number };

export async function listTrashedDocuments(ws: string, page: number): Promise<{ documents: TrashedDocument[]; hasNextPage: boolean }> {
  const rows = await requestRows<DocumentRow>(ws, {
    select: "id,title,updated_at,deleted_at",
    deleted_at: `gt.${restoreCutoff()}`,
    order: "deleted_at.desc,id.desc",
    offset: String((page - 1) * DOCUMENTS_PER_PAGE),
    limit: String(DOCUMENTS_PER_PAGE + 1),
  });
  const now = Date.now();
  return { documents: rows.slice(0, DOCUMENTS_PER_PAGE).map(row => ({
    ...summary(row),
    deletedAt: row.deleted_at!,
    remainingDays: Math.max(1, Math.ceil((new Date(row.deleted_at!).getTime() + retentionHours * 60 * 60 * 1000 - now) / (24 * 60 * 60 * 1000))),
  })), hasNextPage: rows.length > DOCUMENTS_PER_PAGE };
}

export async function trashDocument(ws: string, id: string): Promise<"trashed" | "missing"> {
  const rows = await requestRows<{ id: string }>(ws, { id: `eq.${id}`, ...active, select: "id" }, "PATCH", { deleted_at: new Date().toISOString() });
  return rows.length ? "trashed" : "missing";
}

export async function restoreDocument(ws: string, id: string): Promise<"restored" | "missing"> {
  const rows = await requestRows<{ id: string }>(ws, { id: `eq.${id}`, deleted_at: `gt.${restoreCutoff()}`, select: "id" }, "PATCH", { deleted_at: null });
  return rows.length ? "restored" : "missing";
}
