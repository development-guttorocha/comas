import { promises as fs } from "node:fs";
import path from "node:path";
import { getSupabaseConfig, supabaseHeaders } from "@/lib/supabase";
import type { StudioCanvas } from "./canvas";
import type { StudioAspect, StudioBlockJson } from "./studioTypes";
import { localStudioFile, settingsRowId } from "@/lib/workspaces/scope";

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

const SETTINGS_KEY = "custom_templates";
const LOCAL_NAME = "custom-templates.json";
const TIMEOUT_MS = 8_000;
const MAX_TEMPLATES = 60;

async function readLocal(ws: string): Promise<CustomStudioTemplate[]> {
  try {
    const raw = await fs.readFile(localStudioFile(ws, LOCAL_NAME), "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomStudioTemplate[]) : [];
  } catch {
    return [];
  }
}

async function writeLocal(ws: string, items: CustomStudioTemplate[]): Promise<void> {
  await fs.mkdir(path.dirname(localStudioFile(ws, LOCAL_NAME)), { recursive: true });
  await fs.writeFile(localStudioFile(ws, LOCAL_NAME), `${JSON.stringify(items, null, 2)}\n`, "utf8");
}

type CloudRow = { items: CustomStudioTemplate[]; updatedAt: string | null; exists: boolean };

/** Salvar: troca/insere pelo id sobre a lista mais recente, sem apagar o que outra aba gravou. */
export function mergeSavedTemplate(current: readonly CustomStudioTemplate[], template: CustomStudioTemplate): CustomStudioTemplate[] {
  return [template, ...current.filter(item => item.id !== template.id)].slice(0, MAX_TEMPLATES);
}

/** Excluir: tira só o id pedido da lista mais recente. */
export function mergeDeletedTemplate(current: readonly CustomStudioTemplate[], id: string): CustomStudioTemplate[] {
  return current.filter(item => item.id !== id);
}

async function readSupabaseRow(ws: string): Promise<CloudRow | null> {
  const sb = getSupabaseConfig();
  if (!sb) return null;
  try {
    const res = await fetch(`${sb.url}/rest/v1/social_settings?id=eq.${encodeURIComponent(settingsRowId(ws, SETTINGS_KEY))}&select=theme,updated_at`, {
      headers: supabaseHeaders(sb.key),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ theme?: { items?: CustomStudioTemplate[] }; updated_at?: string | null }>;
    const row = rows[0];
    return {
      items: Array.isArray(row?.theme?.items) ? row!.theme!.items! : [],
      updatedAt: row?.updated_at ?? null,
      exists: Boolean(row),
    };
  } catch {
    return null;
  }
}

async function readSupabase(ws: string): Promise<CustomStudioTemplate[] | null> {
  return (await readSupabaseRow(ws))?.items ?? null;
}

type WriteResult = "ok" | "conflict" | "error";

/**
 * Grava só se ninguém mexeu desde a leitura (`updated_at` igual ao lido).
 * Sem linha ainda, cria com `on_conflict` ignorando duplicata: se outra aba criou antes, é conflito.
 */
async function writeSupabaseIfUnchanged(ws: string, items: CustomStudioTemplate[], base: CloudRow): Promise<WriteResult> {
  const sb = getSupabaseConfig();
  if (!sb) return "error";
  const updatedAt = new Date().toISOString();
  try {
    if (!base.exists) {
      const res = await fetch(`${sb.url}/rest/v1/social_settings?on_conflict=id`, {
        method: "POST",
        headers: supabaseHeaders(sb.key, { Prefer: "resolution=ignore-duplicates,return=representation" }),
        body: JSON.stringify({ id: settingsRowId(ws, SETTINGS_KEY), theme: { items }, updated_at: updatedAt }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) return "error";
      const rows = (await res.json().catch(() => [])) as unknown[];
      return Array.isArray(rows) && rows.length ? "ok" : "conflict";
    }
    const filter = base.updatedAt === null ? "updated_at=is.null" : `updated_at=eq.${encodeURIComponent(base.updatedAt)}`;
    const res = await fetch(`${sb.url}/rest/v1/social_settings?id=eq.${encodeURIComponent(settingsRowId(ws, SETTINGS_KEY))}&${filter}`, {
      method: "PATCH",
      headers: supabaseHeaders(sb.key, { Prefer: "return=representation" }),
      body: JSON.stringify({ theme: { items }, updated_at: updatedAt }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return "error";
    const rows = (await res.json().catch(() => [])) as unknown[];
    return Array.isArray(rows) && rows.length ? "ok" : "conflict";
  } catch {
    return "error";
  }
}

const MAX_ATTEMPTS = 4;

/**
 * Relê a lista logo antes de gravar e aplica a mudança por id. Se outra gravação entrou no meio,
 * tenta de novo sobre a versão nova — nunca regrava uma lista velha por cima.
 */
async function updateTemplates(ws: string, change: (current: CustomStudioTemplate[]) => CustomStudioTemplate[]): Promise<CustomStudioTemplate[]> {
  let last: WriteResult | null = null;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const row = await readSupabaseRow(ws);
    if (!row) break;
    const next = change(row.items);
    last = await writeSupabaseIfUnchanged(ws, next, row);
    if (last === "ok") return next;
    if (last === "error") break;
  }
  // A nuvem respondeu mas não aceitou: avisa em vez de gravar num arquivo local que some no deploy.
  if (last === "conflict") throw new Error("Outra gravação de modelos aconteceu ao mesmo tempo. Tente de novo.");
  if (last === "error") throw new Error("Não foi possível gravar os modelos na nuvem. Tente de novo.");
  const next = change(await readLocal(ws));
  await writeLocal(ws, next);
  return next;
}

export async function listCustomTemplates(ws: string): Promise<CustomStudioTemplate[]> {
  const sb = await readSupabase(ws);
  if (sb !== null) return sb;
  return readLocal(ws);
}

export async function saveCustomTemplate(ws: string, template: CustomStudioTemplate): Promise<CustomStudioTemplate[]> {
  return updateTemplates(ws, current => mergeSavedTemplate(current, template));
}

export async function deleteCustomTemplate(ws: string, id: string): Promise<CustomStudioTemplate[]> {
  return updateTemplates(ws, current => mergeDeletedTemplate(current, id));
}
