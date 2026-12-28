import { listDocuments } from "@/lib/documents/store";
import { listPublishedSitePageRecords } from "@/lib/site/store";
import { listSocialState } from "@/lib/social/store";
import { getSupabaseConfig, supabaseHeaders } from "@/lib/supabase";
import { workspaceFilter } from "./scope";
import { listWorkspaceDetails, listWorkspaceMembers, type WorkspaceDetails } from "./workspaces";

/** What a space holds, for the cards in Espaços. A number that could not be read is null, never zero. */
export type WorkspaceStats = {
  posts: number | null;
  documents: number | null;
  publishedPages: number | null;
  members: number | null;
  /** ISO date of the last edited post or document. */
  lastEdit: string | null;
};
export type WorkspaceOverview = WorkspaceDetails & { stats: WorkspaceStats };

/** Row count and newest `updated_at` of a workspace's rows that are not in the trash, in one request. */
async function countRows(table: "social_posts" | "comas_documents", ws: string): Promise<{ count: number; last: string | null }> {
  const sb = getSupabaseConfig()!;
  const query = `${workspaceFilter(ws)}&deleted_at=is.null&select=updated_at&order=updated_at.desc&limit=1`;
  const res = await fetch(`${sb.url}/rest/v1/${table}?${query}`, {
    headers: supabaseHeaders(sb.key, { Prefer: "count=exact" }),
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  const total = Number(res.headers.get("content-range")?.split("/")[1]);
  if (!res.ok || !Number.isInteger(total)) throw new Error(`${table}: ${res.status}`);
  const rows = (await res.json()) as Array<{ updated_at: string }>;
  return { count: total, last: rows[0]?.updated_at ?? null };
}

const newest = (dates: Array<string | null | undefined>) =>
  dates.filter((d): d is string => Boolean(d)).sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null;

async function postsOf(ws: string) {
  if (getSupabaseConfig()) return countRows("social_posts", ws);
  const { posts } = await listSocialState(ws);
  return { count: posts.length, last: newest(posts.map(p => p.updatedAt)) };
}

async function documentsOf(ws: string) {
  if (getSupabaseConfig()) return countRows("comas_documents", ws);
  const { documents } = await listDocuments(ws, 1);
  return { count: documents.length, last: newest(documents.map(d => d.updatedAt)) };
}

export async function workspaceStats(ws: string): Promise<WorkspaceStats> {
  const [posts, documents, pages, members] = await Promise.all([
    postsOf(ws).catch(() => null),
    documentsOf(ws).catch(() => null),
    listPublishedSitePageRecords(ws).catch(() => null),
    listWorkspaceMembers(ws).catch(() => null),
  ]);
  return {
    posts: posts?.count ?? null,
    documents: documents?.count ?? null,
    publishedPages: pages?.length ?? null,
    members: members?.length ?? null,
    lastEdit: newest([posts?.last, documents?.last]),
  };
}

const BATCH = 6;

/** Details and numbers of these spaces, or of every space of the platform when no ids are given. */
export async function listWorkspaceOverviews(ids?: string[]): Promise<WorkspaceOverview[]> {
  const spaces = await listWorkspaceDetails(ids);
  const out: WorkspaceOverview[] = [];
  for (let i = 0; i < spaces.length; i += BATCH) {
    out.push(...(await Promise.all(spaces.slice(i, i + BATCH).map(async s => ({ ...s, stats: await workspaceStats(s.id) })))));
  }
  return out;
}
