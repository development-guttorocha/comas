import { getSupabaseConfig, supabaseHeaders } from "@/lib/supabase";
import { DEFAULT_WORKSPACE_ID } from "./scope";

import { DEFAULT_WORKSPACE_PATH, isReservedWorkspaceId } from "./sitePath";

export {
  DEFAULT_WORKSPACE_PATH,
  RESERVED_WORKSPACE_PATHS,
  isReservedWorkspaceId,
  workspacePath,
  workspaceSiteBase,
} from "./sitePath";

const PATH_RE = /^[a-z0-9][a-z0-9-]{1,47}$/;

const existsCache = new Map<string, { at: number; exists: boolean }>();
const CACHE_MS = 60_000;

async function workspaceExists(id: string): Promise<boolean> {
  const cached = existsCache.get(id);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.exists;
  const sb = getSupabaseConfig();
  if (!sb) return false;
  const res = await fetch(`${sb.url}/rest/v1/comas_workspaces?id=eq.${encodeURIComponent(id)}&select=id`, {
    headers: supabaseHeaders(sb.key),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  if (!res?.ok) return false;
  const rows = (await res.json().catch(() => [])) as Array<{ id: string }>;
  const exists = rows.length > 0;
  existsCache.set(id, { at: Date.now(), exists });
  return exists;
}

/** Workspace whose site a first path segment names, or null when none does. */
export async function workspaceForPath(
  segment: string,
  exists: (id: string) => Promise<boolean> = workspaceExists,
): Promise<string | null> {
  const clean = decodeURIComponent(segment).trim().toLowerCase();
  if (clean === DEFAULT_WORKSPACE_PATH) return DEFAULT_WORKSPACE_ID;
  if (!PATH_RE.test(clean) || isReservedWorkspaceId(clean)) return null;
  return (await exists(clean)) ? clean : null;
}
