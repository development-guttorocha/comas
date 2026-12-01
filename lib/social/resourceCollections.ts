import { promises as fs } from "node:fs";
import path from "node:path";
import { getSupabaseConfig, supabaseHeaders } from "@/lib/supabase";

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

const SETTINGS_ID = "resource_collections";
const LOCAL_FILE = path.join(process.cwd(), ".social-studio", "resource-collections.json");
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

async function readLocal(): Promise<ResourceCollectionsState> {
  try {
    const raw = await fs.readFile(LOCAL_FILE, "utf8");
    return normalizeState(JSON.parse(raw));
  } catch {
    return { ...EMPTY_STATE };
  }
}

async function writeLocal(state: ResourceCollectionsState): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true });
  await fs.writeFile(LOCAL_FILE, `${JSON.stringify(state, null, 2)}\n`, "utf8");
}

async function readSupabase(): Promise<ResourceCollectionsState | null> {
  const sb = getSupabaseConfig();
  if (!sb) return null;
  try {
    const res = await fetch(`${sb.url}/rest/v1/social_settings?id=eq.${SETTINGS_ID}&select=theme`, {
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

async function writeSupabase(state: ResourceCollectionsState): Promise<boolean> {
  const sb = getSupabaseConfig();
  if (!sb) return false;
  try {
    const res = await fetch(`${sb.url}/rest/v1/social_settings`, {
      method: "POST",
      headers: supabaseHeaders(sb.key, { Prefer: "resolution=merge-duplicates,return=minimal" }),
      body: JSON.stringify({ id: SETTINGS_ID, theme: state, updated_at: new Date().toISOString() }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function getResourceCollections(): Promise<ResourceCollectionsState> {
  const sb = await readSupabase();
  if (sb !== null) return sb;
  return readLocal();
}

export async function saveResourceCollections(next: ResourceCollectionsState): Promise<ResourceCollectionsState> {
  const clean = normalizeState(next);
  const wroteCloud = await writeSupabase(clean);
  if (!wroteCloud) await writeLocal(clean);
  return clean;
}
