import { promises as fs } from "node:fs";
import path from "node:path";
import { getSupabaseConfig, supabaseHeaders } from "@/lib/supabase";
import { localStudioFile, settingsRowId } from "@/lib/workspaces/scope";

export type ResourceCollectionItem = {
  id: string;
  kind: "icon" | "graphic" | "illustration" | "photo" | "media";
  label: string;
  url?: string;
};

export type ResourceCollection = {
  id: string;
  name: string;
  items: ResourceCollectionItem[];
  createdAt: string;
};

export type ResourceCollectionsState = {
  favorites: string[];
  recents: string[];
  collections: ResourceCollection[];
};

const EMPTY_STATE: ResourceCollectionsState = {
  favorites: [],
  recents: [],
  collections: [],
};

const SETTINGS_KEY = "resource_collections";
const LOCAL_NAME = "resource-collections.json";
const TIMEOUT_MS = 8_000;

function normalizeState(raw: unknown): ResourceCollectionsState {
  if (!raw || typeof raw !== "object") return { ...EMPTY_STATE };
  const obj = raw as Partial<ResourceCollectionsState>;
  return {
    favorites: Array.isArray(obj.favorites) ? obj.favorites.filter((x): x is string => typeof x === "string").slice(0, 200) : [],
    recents: Array.isArray(obj.recents) ? obj.recents.filter((x): x is string => typeof x === "string").slice(0, 32) : [],
    collections: Array.isArray(obj.collections)
      ? obj.collections
          .filter((c): c is ResourceCollection => Boolean(c && typeof c.id === "string" && typeof c.name === "string"))
          .slice(0, 40)
      : [],
  };
}

async function readLocal(ws: string): Promise<ResourceCollectionsState> {
  try {
    const raw = await fs.readFile(localStudioFile(ws, LOCAL_NAME), "utf8");
    return normalizeState(JSON.parse(raw));
  } catch {
    return { ...EMPTY_STATE };
  }
}

async function writeLocal(ws: string, state: ResourceCollectionsState): Promise<void> {
  await fs.mkdir(path.dirname(localStudioFile(ws, LOCAL_NAME)), { recursive: true });
  await fs.writeFile(localStudioFile(ws, LOCAL_NAME), `${JSON.stringify(state, null, 2)}\n`, "utf8");
}

async function readSupabase(ws: string): Promise<ResourceCollectionsState | null> {
  const sb = getSupabaseConfig();
  if (!sb) return null;
  try {
    const res = await fetch(`${sb.url}/rest/v1/social_settings?id=eq.${encodeURIComponent(settingsRowId(ws, SETTINGS_KEY))}&select=theme`, {
      headers: supabaseHeaders(sb.key),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ theme?: unknown }>;
    return rows[0]?.theme ? normalizeState(rows[0].theme) : { ...EMPTY_STATE };
  } catch {
    return null;
  }
}

async function writeSupabase(ws: string, state: ResourceCollectionsState): Promise<boolean> {
  const sb = getSupabaseConfig();
  if (!sb) return false;
  try {
    const res = await fetch(`${sb.url}/rest/v1/social_settings`, {
      method: "POST",
      headers: supabaseHeaders(sb.key, { Prefer: "resolution=merge-duplicates,return=minimal" }),
      body: JSON.stringify({ id: settingsRowId(ws, SETTINGS_KEY), theme: state, updated_at: new Date().toISOString() }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function getResourceCollections(ws: string): Promise<ResourceCollectionsState> {
  const sb = await readSupabase(ws);
  if (sb !== null) return sb;
  return readLocal(ws);
}

export async function saveResourceCollections(ws: string, next: ResourceCollectionsState): Promise<ResourceCollectionsState> {
  const clean = normalizeState(next);
  const wroteCloud = await writeSupabase(ws, clean);
  if (!wroteCloud) await writeLocal(ws, clean);
  return clean;
}
