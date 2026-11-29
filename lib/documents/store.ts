import { getSupabaseConfig, supabaseHeaders } from "@/lib/supabase";
import { DOCUMENTS_PER_PAGE, type DocumentSummary, type DocumentWrite, type SavedDocument } from "./model";

type DocumentRow = { id: string; title: string; updated_at: string; revision: string; blocks: SavedDocument["blocks"] };

async function requestRows<T>(query: Record<string, string>, method = "GET", body?: object): Promise<T[]> {
  const config = getSupabaseConfig();
  if (!config) throw new Error("Armazenamento de documentos indisponível.");
  const response = await fetch(`${config.url}/rest/v1/comas_documents?${new URLSearchParams(query)}`, {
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

export async function listDocuments(page: number) {
  const rows = await requestRows<DocumentRow>({
    select: "id,title,updated_at",
    order: "updated_at.desc,id.desc",
    offset: String((page - 1) * DOCUMENTS_PER_PAGE),
    limit: String(DOCUMENTS_PER_PAGE + 1),
  });
  return { documents: rows.slice(0, DOCUMENTS_PER_PAGE).map(summary), hasNextPage: rows.length > DOCUMENTS_PER_PAGE };
}

export async function getDocument(id: string): Promise<SavedDocument | null> {
  const [row] = await requestRows<DocumentRow>({ id: `eq.${id}`, select: "id,title,updated_at,revision,blocks" });
  return row ? { ...summary(row), revision: row.revision, blocks: row.blocks } : null;
}

export async function writeDocument(id: string, write: DocumentWrite): Promise<"saved" | "missing" | "conflict"> {
  const { baseRevision, revision, title, blocks } = write;
  const values = { title, blocks, revision, updated_at: new Date().toISOString() };
  const rows = baseRevision === null
    ? await requestRows<{ revision: string }>({ select: "revision", on_conflict: "id" }, "POST", { id, ...values })
    : await requestRows<{ revision: string }>({ select: "revision", id: `eq.${id}`, revision: `eq.${baseRevision}` }, "PATCH", values);

  if (rows.length) return "saved";
  // A retry after a lost response can confirm its own write without replacing a newer one.
  const [current] = await requestRows<{ revision: string }>({ id: `eq.${id}`, select: "revision" });
  if (current?.revision === revision) return "saved";
  return current ? "conflict" : "missing";
}
