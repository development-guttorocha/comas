import { promises as fs } from "node:fs";
import path from "node:path";
import { getSupabaseConfig, supabaseHeaders } from "@/lib/supabase";
import { localStudioFile, settingsRowId } from "@/lib/workspaces/scope";
import type { SocialPost } from "./types";

export type PostVersionSnapshot = {
  id: string;
  postId: string;
  label: string;
  savedAt: string;
  slideCount: number;
  snapshot: SocialPost;
};

const SETTINGS_KEY = "comas_versions";
const LOCAL_NAME = "versions.json";
const MAX_PER_POST = 12;
const MAX_POSTS = 40;
const TIMEOUT_MS = 8_000;

type VersionMap = Record<string, PostVersionSnapshot[]>;

async function readLocal(ws: string): Promise<VersionMap> {
  try {
    const raw = await fs.readFile(localStudioFile(ws, LOCAL_NAME), "utf8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as VersionMap) : {};
  } catch {
    return {};
  }
}

async function writeLocal(ws: string, map: VersionMap): Promise<void> {
  const file = localStudioFile(ws, LOCAL_NAME);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, `${JSON.stringify(map, null, 2)}\n`, "utf8");
}

async function readAll(ws: string): Promise<VersionMap> {
  const sb = getSupabaseConfig();
  if (sb) {
    try {
      const res = await fetch(`${sb.url}/rest/v1/social_settings?id=eq.${encodeURIComponent(settingsRowId(ws, SETTINGS_KEY))}&select=theme`, {
        headers: supabaseHeaders(sb.key),
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.ok) {
        const rows = (await res.json()) as Array<{ theme?: { map?: VersionMap } }>;
        if (rows[0]?.theme?.map && typeof rows[0].theme.map === "object") {
          return rows[0].theme.map;
        }
        return {};
      }
    } catch {
      // fall through
    }
  }
  return readLocal(ws);
}

async function writeAll(ws: string, map: VersionMap): Promise<void> {
  // Keep total footprint bounded across posts
  const entries = Object.entries(map)
    .sort((a, b) => (b[1][0]?.savedAt ?? "").localeCompare(a[1][0]?.savedAt ?? ""))
    .slice(0, MAX_POSTS);
  const pruned = Object.fromEntries(entries);

  const sb = getSupabaseConfig();
  if (sb) {
    try {
      const res = await fetch(`${sb.url}/rest/v1/social_settings`, {
        method: "POST",
        headers: supabaseHeaders(sb.key, { Prefer: "resolution=merge-duplicates,return=minimal" }),
        body: JSON.stringify({ id: settingsRowId(ws, SETTINGS_KEY), theme: { map: pruned }, updated_at: new Date().toISOString() }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.ok) return;
    } catch {
      // fallback to local
    }
  }
  await writeLocal(ws, pruned);
}

export async function listPostVersions(ws: string, postId: string): Promise<PostVersionSnapshot[]> {
  const all = await readAll(ws);
  return Array.isArray(all[postId]) ? all[postId]! : [];
}

export async function savePostVersion(ws: string, postId: string, snapshot: SocialPost, label?: string): Promise<PostVersionSnapshot[]> {
  const all = await readAll(ws);
  const current = Array.isArray(all[postId]) ? all[postId]! : [];
  const savedAt = new Date().toISOString();
  const entry: PostVersionSnapshot = {
    id: `ver_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    postId,
    label: label?.trim() || `Versão de ${new Date(savedAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`,
    savedAt,
    slideCount: snapshot.studioDoc?.canvas?.slides?.length ?? snapshot.slides.length ?? 0,
    snapshot,
  };
  const next = [entry, ...current].slice(0, MAX_PER_POST);
  all[postId] = next;
  await writeAll(ws, all);
  return next;
}
