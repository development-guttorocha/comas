import { promises as fs } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { getSupabaseConfig, supabaseHeaders } from "@/lib/supabase";
import type { CalendarPost } from "./calendar";
import { DEFAULT_SOCIAL_THEME, STARTER_POSTS } from "./presets";
import type { SocialPost, SocialTheme, SocialTrashItem } from "./types";

export type StorageStatus = "supabase" | "supabase_missing_table" | "local";

const LOCAL_DIR = path.join(process.cwd(), ".social-studio");
const POSTS_FILE = path.join(LOCAL_DIR, "posts.json");
const THEME_FILE = path.join(LOCAL_DIR, "theme.json");
const TIMEOUT_MS = 8_000;
const TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const TRASHED_POST_MESSAGE = "Este post está na lixeira. Restaure-o antes de editar.";
type LocalPost = SocialPost & { deletedAt?: string; plannedDate?: CalendarPost["plannedDate"] };
let localPostsQueue = Promise.resolve();

type StoredSlidesPayload =
  | SocialPost["slides"]
  | { slides: SocialPost["slides"]; reel?: SocialPost["reel"]; studioDoc?: SocialPost["studioDoc"] };

type SupabasePostRow = {
  id: string;
  title: string;
  format: SocialPost["format"];
  status: SocialPost["status"];
  slides: StoredSlidesPayload;
  caption: string;
  source_idea?: string | null;
  created_at: string;
  updated_at: string;
};

function fromRow(row: SupabasePostRow): SocialPost {
  const payload = row.slides;
  const isWrapped = payload && !Array.isArray(payload) && typeof payload === "object";
  return {
    id: row.id,
    title: row.title,
    format: row.format,
    status: row.status,
    slides: Array.isArray(payload) ? payload : Array.isArray(payload?.slides) ? payload.slides : [],
    reel: isWrapped ? payload.reel ?? null : null,
    studioDoc: isWrapped ? payload.studioDoc ?? null : null,
    caption: row.caption ?? "",
    sourceIdea: row.source_idea ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toRow(post: SocialPost): SupabasePostRow {
  return {
    id: post.id,
    title: post.title,
    format: post.format,
    status: post.status,
    slides:
      post.reel || post.studioDoc
        ? { slides: post.slides, ...(post.reel ? { reel: post.reel } : {}), ...(post.studioDoc ? { studioDoc: post.studioDoc } : {}) }
        : post.slides,
    caption: post.caption,
    source_idea: post.sourceIdea ?? null,
    created_at: post.createdAt,
    updated_at: post.updatedAt,
  };
}

async function readLocalPosts(): Promise<LocalPost[]> {
  try {
    const raw = await fs.readFile(POSTS_FILE, "utf8");
    return JSON.parse(raw) as LocalPost[];
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [...STARTER_POSTS];
    throw err;
  }
}

function withLocalPosts<T>(operation: (posts: LocalPost[], now: number) => { result: T; changed?: boolean }): Promise<T> {
  const task = localPostsQueue.then(async () => {
    const stored = await readLocalPosts();
    const now = Date.now();
    const posts = stored.filter(post => !post.deletedAt || Date.parse(post.deletedAt) + TRASH_RETENTION_MS > now);
    const { result, changed } = operation(posts, now);
    if (changed || posts.length !== stored.length) {
      await fs.mkdir(LOCAL_DIR, { recursive: true });
      const tempFile = `${POSTS_FILE}.${randomUUID()}.tmp`;
      try {
        await fs.writeFile(tempFile, `${JSON.stringify(posts, null, 2)}\n`, "utf8");
        await fs.rename(tempFile, POSTS_FILE);
      } finally {
        await fs.rm(tempFile, { force: true });
      }
    }
    return result;
  });
  localPostsQueue = task.then(() => {}, () => {});
  return task;
}

function listActiveLocalPosts() {
  return withLocalPosts(posts => ({ result: posts.filter(post => !post.deletedAt) }));
}

async function readLocalTheme(): Promise<SocialTheme> {
  try {
    const raw = await fs.readFile(THEME_FILE, "utf8");
    return { ...DEFAULT_SOCIAL_THEME, ...(JSON.parse(raw) as Partial<SocialTheme>) };
  } catch {
    return DEFAULT_SOCIAL_THEME;
  }
}

async function writeLocalTheme(theme: SocialTheme): Promise<void> {
  await fs.mkdir(LOCAL_DIR, { recursive: true });
  await fs.writeFile(THEME_FILE, `${JSON.stringify(theme, null, 2)}\n`, "utf8");
}

function isMissingTableResponse(status: number, bodyText = ""): boolean {
  return status === 404 || bodyText.includes("does not exist") || bodyText.includes("PGRST205");
}

function parseSupabaseTheme(themeRows: Array<{ theme?: Partial<SocialTheme> }>): SocialTheme {
  if (!themeRows[0]?.theme) return DEFAULT_SOCIAL_THEME;
  return {
    ...DEFAULT_SOCIAL_THEME,
    ...themeRows[0].theme,
    palette: { ...DEFAULT_SOCIAL_THEME.palette, ...themeRows[0].theme.palette },
  };
}

export async function listSocialState(): Promise<{
  posts: SocialPost[];
  theme: SocialTheme;
  storage: StorageStatus;
}> {
  const sb = getSupabaseConfig();
  if (!sb) {
    const [posts, theme] = await Promise.all([listActiveLocalPosts(), readLocalTheme()]);
    return { posts, theme, storage: "local" };
  }

  const [postsRes, themeRes] = await Promise.all([
    fetch(`${sb.url}/rest/v1/social_posts?select=*&deleted_at=is.null&order=updated_at.desc`, {
      headers: supabaseHeaders(sb.key),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }),
    fetch(`${sb.url}/rest/v1/social_settings?id=eq.default&select=theme`, {
      headers: supabaseHeaders(sb.key),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }),
  ]);

  if (!postsRes.ok) {
    const text = await postsRes.text().catch(() => "");
    if (isMissingTableResponse(postsRes.status, text)) {
      return { posts: STARTER_POSTS, theme: DEFAULT_SOCIAL_THEME, storage: "supabase_missing_table" };
    }
    throw new Error(`Supabase indisponível (${postsRes.status}): ${text.slice(0, 180)}`);
  }

  if (themeRes.status === 404) {
    return { posts: STARTER_POSTS, theme: DEFAULT_SOCIAL_THEME, storage: "supabase_missing_table" };
  }

  const rows = (await postsRes.json()) as SupabasePostRow[];
  const posts = rows.map(fromRow);

  let theme = DEFAULT_SOCIAL_THEME;
  if (themeRes.ok) {
    const themeRows = (await themeRes.json()) as Array<{ theme?: Partial<SocialTheme> }>;
    theme = parseSupabaseTheme(themeRows);
  }

  return { posts, theme, storage: "supabase" };
}

/** Loads a single active social post by id without downloading the full post catalog. */
export async function getSocialPostById(id: string): Promise<{
  post: SocialPost | null;
  theme: SocialTheme;
  storage: StorageStatus;
}> {
  const cleanId = id.trim();
  const sb = getSupabaseConfig();
  if (!sb) {
    const [posts, theme] = await Promise.all([listActiveLocalPosts(), readLocalTheme()]);
    return { post: posts.find(p => p.id === cleanId) ?? null, theme, storage: "local" };
  }

  const query = new URLSearchParams({
    select: "*",
    id: `eq.${cleanId}`,
    deleted_at: "is.null",
    limit: "1",
  });
  const [postRes, themeRes] = await Promise.all([
    fetch(`${sb.url}/rest/v1/social_posts?${query}`, {
      headers: supabaseHeaders(sb.key),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }),
    fetch(`${sb.url}/rest/v1/social_settings?id=eq.default&select=theme`, {
      headers: supabaseHeaders(sb.key),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }),
  ]);

  if (!postRes.ok) {
    const text = await postRes.text().catch(() => "");
    if (isMissingTableResponse(postRes.status, text)) {
      return {
        post: STARTER_POSTS.find(p => p.id === cleanId) ?? null,
        theme: DEFAULT_SOCIAL_THEME,
        storage: "supabase_missing_table",
      };
    }
    throw new Error(`Supabase indisponível (${postRes.status}): ${text.slice(0, 180)}`);
  }

  const rows = (await postRes.json()) as SupabasePostRow[];
  let theme = DEFAULT_SOCIAL_THEME;
  if (themeRes.ok) {
    const themeRows = (await themeRes.json()) as Array<{ theme?: Partial<SocialTheme> }>;
    theme = parseSupabaseTheme(themeRows);
  }

  return { post: rows[0] ? fromRow(rows[0]) : null, theme, storage: "supabase" };
}

/** Lists both active posts and restorable trashed posts (within 30d retention) for media usage safety. */
export async function listSocialPostsIncludingTrash(): Promise<SocialPost[]> {
  const sb = getSupabaseConfig();
  if (!sb) {
    return withLocalPosts(posts => ({ result: posts }));
  }

  const cutoff = new Date(Date.now() - TRASH_RETENTION_MS).toISOString();
  const query = new URLSearchParams({
    select: "*",
    or: `(deleted_at.is.null,deleted_at.gt.${cutoff})`,
    order: "updated_at.desc",
  });
  const res = await fetch(`${sb.url}/rest/v1/social_posts?${query}`, {
    headers: supabaseHeaders(sb.key),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (isMissingTableResponse(res.status, text)) return STARTER_POSTS;
    throw new Error(`Supabase indisponível (${res.status}): ${text.slice(0, 180)}`);
  }
  const rows = (await res.json()) as SupabasePostRow[];
  return rows.map(fromRow);
}

export async function saveSocialPost(post: SocialPost, updateOnly = false): Promise<{ post: SocialPost; storage: StorageStatus }> {
  const now = new Date().toISOString();
  const next: LocalPost = {
    ...post,
    createdAt: post.createdAt || now,
    updatedAt: now,
  };
  delete next.deletedAt;
  delete next.plannedDate;

  const sb = getSupabaseConfig();
  if (!sb) {
    await withLocalPosts(posts => {
      const idx = posts.findIndex(p => p.id === next.id);
      if (posts[idx]?.deletedAt) throw new SocialPostInTrashError();
      if (idx < 0 && updateOnly) throw new SocialPostUnavailableError();
      if (idx >= 0) posts[idx] = { ...next, plannedDate: posts[idx].plannedDate };
      else posts.unshift(next);
      return { result: undefined, changed: true };
    });
    return { post: next, storage: "local" };
  }

  const query = new URLSearchParams({ id: `eq.${next.id}`, deleted_at: "is.null" });
  const url = `${sb.url}/rest/v1/social_posts`;
  const res = await fetch(updateOnly ? `${url}?${query}` : url, {
    method: updateOnly ? "PATCH" : "POST",
    headers: supabaseHeaders(sb.key, {
      Prefer: updateOnly ? "return=representation" : "resolution=merge-duplicates,return=representation",
    }),
    body: JSON.stringify(toRow(next)),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!res.ok) {
    if (res.status === 409) {
      const error = await res.json().catch(() => null) as { code?: string } | null;
      if (error?.code === "PT409") throw new SocialPostInTrashError();
      throw new Error("Conflito ao salvar o post no Supabase.");
    }
    const text = await res.text().catch(() => "");
    throw new Error(`Erro ao salvar no Supabase (${res.status}): ${text}`);
  }

  const rows = (await res.json()) as SupabasePostRow[];
  if (updateOnly && !rows[0]) throw new SocialPostUnavailableError();
  return { post: rows[0] ? fromRow(rows[0]) : next, storage: "supabase" };
}

export class SocialPostUnavailableError extends Error {
  constructor(message = "Este post não está disponível para edição.") {
    super(message);
  }
}

class SocialPostInTrashError extends SocialPostUnavailableError {
  constructor() {
    super(TRASHED_POST_MESSAGE);
  }
}

type CalendarPostRow = Pick<SupabasePostRow, "id" | "title" | "format"> & { planned_date: string | null };
const CALENDAR_COLUMNS = "id,title,format,planned_date";

function calendarPostFromRow({ id, title, format, planned_date }: CalendarPostRow): CalendarPost {
  return { id, title, format, plannedDate: planned_date };
}

export async function listCalendarPosts(): Promise<CalendarPost[]> {
  const sb = getSupabaseConfig();
  if (!sb) {
    return (await listActiveLocalPosts()).map(({ id, title, format, plannedDate }) => ({
      id, title, format, plannedDate: plannedDate ?? null,
    }));
  }

  const query = new URLSearchParams({
    select: CALENDAR_COLUMNS,
    deleted_at: "is.null",
    order: "updated_at.desc,id.asc",
  });
  const res = await fetch(`${sb.url}/rest/v1/social_posts?${query}`, {
    headers: supabaseHeaders(sb.key),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error("Não foi possível carregar o calendário.");
  const rows = await res.json() as CalendarPostRow[];
  return rows.map(calendarPostFromRow);
}

export async function setSocialPostPlannedDate(id: string, plannedDate: CalendarPost["plannedDate"]): Promise<CalendarPost | null> {
  const sb = getSupabaseConfig();
  if (!sb) {
    return withLocalPosts(posts => {
      const post = posts.find(post => post.id === id && !post.deletedAt);
      if (!post) return { result: null };
      post.plannedDate = plannedDate;
      return { result: { id, title: post.title, format: post.format, plannedDate }, changed: true };
    });
  }

  const query = new URLSearchParams({ id: `eq.${id}`, deleted_at: "is.null", select: CALENDAR_COLUMNS });
  const res = await fetch(`${sb.url}/rest/v1/social_posts?${query}`, {
    method: "PATCH",
    headers: supabaseHeaders(sb.key, { Prefer: "return=representation" }),
    body: JSON.stringify({ planned_date: plannedDate }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error("Não foi possível salvar a data.");
  const rows = await res.json() as CalendarPostRow[];
  return rows[0] ? calendarPostFromRow(rows[0]) : null;
}

export async function listSocialTrash(): Promise<SocialTrashItem[]> {
  const sb = getSupabaseConfig();
  if (!sb) {
    return withLocalPosts(posts => ({
      result: posts.flatMap(({ id, title, format, deletedAt }) =>
        deletedAt ? [trashItem(id, title, format, deletedAt)] : [],
      ).sort((a, b) => Date.parse(b.expiresAt) - Date.parse(a.expiresAt)),
    }));
  }

  const cutoff = new Date(Date.now() - TRASH_RETENTION_MS).toISOString();
  const query = new URLSearchParams({
    select: "id,title,format,deleted_at",
    deleted_at: `gt.${cutoff}`,
    order: "deleted_at.desc",
  });
  const res = await fetch(`${sb.url}/rest/v1/social_posts?${query}`, {
    headers: supabaseHeaders(sb.key),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error("Não foi possível carregar a lixeira.");
  const rows = await res.json() as Array<Pick<SupabasePostRow, "id" | "title" | "format"> & { deleted_at: string }>;
  return rows.map(row => trashItem(row.id, row.title, row.format, row.deleted_at));
}

function trashItem(id: string, title: string, format: SocialPost["format"], deletedAt: string): SocialTrashItem {
  return { id, title, format, expiresAt: new Date(Date.parse(deletedAt) + TRASH_RETENTION_MS).toISOString() };
}

export async function setSocialPostTrashed(id: string, trashed: boolean): Promise<boolean> {
  const sb = getSupabaseConfig();
  if (!sb) {
    return withLocalPosts((posts, now) => {
      const post = posts.find(p => p.id === id);
      if (!post || Boolean(post.deletedAt) === trashed) return { result: false };
      if (trashed) post.deletedAt = new Date(now).toISOString();
      else delete post.deletedAt;
      return { result: true, changed: true };
    });
  }

  const now = Date.now();
  const query = new URLSearchParams({
    id: `eq.${id}`,
    deleted_at: trashed ? "is.null" : `gt.${new Date(now - TRASH_RETENTION_MS).toISOString()}`,
    select: "id",
  });
  const res = await fetch(`${sb.url}/rest/v1/social_posts?${query}`, {
    method: "PATCH",
    headers: supabaseHeaders(sb.key, { Prefer: "return=representation" }),
    body: JSON.stringify({ deleted_at: trashed ? new Date(now).toISOString() : null }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(trashed ? "Não foi possível mover o post para a lixeira." : "Não foi possível restaurar o post.");
  const rows = await res.json() as Array<{ id: string }>;
  return rows.length > 0;
}

export async function saveSocialTheme(theme: SocialTheme): Promise<SocialTheme> {
  const sb = getSupabaseConfig();
  if (!sb) {
    await writeLocalTheme(theme);
    return theme;
  }

  const res = await fetch(`${sb.url}/rest/v1/social_settings`, {
    method: "POST",
    headers: supabaseHeaders(sb.key, { Prefer: "resolution=merge-duplicates,return=minimal" }),
    body: JSON.stringify({ id: "default", theme, updated_at: new Date().toISOString() }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Erro ao salvar tema no Supabase (${res.status}): ${text}`);
  }

  return theme;
}
