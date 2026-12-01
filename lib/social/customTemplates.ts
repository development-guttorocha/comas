import { promises as fs } from "node:fs";
import path from "node:path";
import { getSupabaseConfig, supabaseHeaders } from "@/lib/supabase";
import type { StudioCanvas } from "./canvas";
import type { StudioAspect, StudioBlockJson } from "./studioTypes";

export type CustomStudioTemplate = {
  id: string;
  name: string;
  description: string;
  aspect: StudioAspect;
  paletteId: string;
  blocks: StudioBlockJson[];
  canvas: StudioCanvas;
  createdAt: string;
};

const SETTINGS_ID = "custom_templates";
const LOCAL_FILE = path.join(process.cwd(), ".social-studio", "custom-templates.json");
const TIMEOUT_MS = 8_000;
const MAX_TEMPLATES = 60;

async function readLocal(): Promise<CustomStudioTemplate[]> {
  try {
    const raw = await fs.readFile(LOCAL_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomStudioTemplate[]) : [];
  } catch {
    return [];
  }
}

async function writeLocal(items: CustomStudioTemplate[]): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true });
  await fs.writeFile(LOCAL_FILE, `${JSON.stringify(items, null, 2)}\n`, "utf8");
}

async function readSupabase(): Promise<CustomStudioTemplate[] | null> {
  const sb = getSupabaseConfig();
  if (!sb) return null;
  try {
    const res = await fetch(`${sb.url}/rest/v1/social_settings?id=eq.${SETTINGS_ID}&select=theme`, {
      headers: supabaseHeaders(sb.key),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ theme?: { items?: CustomStudioTemplate[] } }>;
    return Array.isArray(rows[0]?.theme?.items) ? rows[0]!.theme!.items! : [];
  } catch {
    return null;
  }
}

async function writeSupabase(items: CustomStudioTemplate[]): Promise<boolean> {
  const sb = getSupabaseConfig();
  if (!sb) return false;
  try {
    const res = await fetch(`${sb.url}/rest/v1/social_settings`, {
      method: "POST",
      headers: supabaseHeaders(sb.key, { Prefer: "resolution=merge-duplicates,return=minimal" }),
      body: JSON.stringify({ id: SETTINGS_ID, theme: { items }, updated_at: new Date().toISOString() }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function listCustomTemplates(): Promise<CustomStudioTemplate[]> {
  const sb = await readSupabase();
  if (sb !== null) return sb;
  return readLocal();
}

export async function saveCustomTemplate(template: CustomStudioTemplate): Promise<CustomStudioTemplate[]> {
  const current = await listCustomTemplates();
  const next = [template, ...current.filter(item => item.id !== template.id)].slice(0, MAX_TEMPLATES);
  const wroteCloud = await writeSupabase(next);
  if (!wroteCloud) await writeLocal(next);
  return next;
}

export async function deleteCustomTemplate(id: string): Promise<CustomStudioTemplate[]> {
  const current = await listCustomTemplates();
  const next = current.filter(item => item.id !== id);
  const wroteCloud = await writeSupabase(next);
  if (!wroteCloud) await writeLocal(next);
  return next;
}
