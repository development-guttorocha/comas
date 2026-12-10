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

type CloudRow = { items: CustomStudioTemplate[]; updatedAt: string | null; exists: boolean };

/** Salvar: troca/insere pelo id sobre a lista mais recente, sem apagar o que outra aba gravou. */
export function mergeSavedTemplate(current: readonly CustomStudioTemplate[], template: CustomStudioTemplate): CustomStudioTemplate[] {
  return [template, ...current.filter(item => item.id !== template.id)].slice(0, MAX_TEMPLATES);
}

/** Excluir: tira só o id pedido da lista mais recente. */
export function mergeDeletedTemplate(current: readonly CustomStudioTemplate[], id: string): CustomStudioTemplate[] {
  return current.filter(item => item.id !== id);
}

async function readSupabaseRow(): Promise<CloudRow | null> {
  const sb = getSupabaseConfig();
  if (!sb) return null;
  try {
    const res = await fetch(`${sb.url}/rest/v1/social_settings?id=eq.${SETTINGS_ID}&select=theme,updated_at`, {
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

async function readSupabase(): Promise<CustomStudioTemplate[] | null> {
  return (await readSupabaseRow())?.items ?? null;
}

type WriteResult = "ok" | "conflict" | "error";

/**
 * Grava só se ninguém mexeu desde a leitura (`updated_at` igual ao lido).
 * Sem linha ainda, cria com `on_conflict` ignorando duplicata: se outra aba criou antes, é conflito.
 */
async function writeSupabaseIfUnchanged(items: CustomStudioTemplate[], base: CloudRow): Promise<WriteResult> {
  const sb = getSupabaseConfig();
  if (!sb) return "error";
  const updatedAt = new Date().toISOString();
  try {
    if (!base.exists) {
      const res = await fetch(`${sb.url}/rest/v1/social_settings?on_conflict=id`, {
        method: "POST",
        headers: supabaseHeaders(sb.key, { Prefer: "resolution=ignore-duplicates,return=representation" }),
        body: JSON.stringify({ id: SETTINGS_ID, theme: { items }, updated_at: updatedAt }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) return "error";
      const rows = (await res.json().catch(() => [])) as unknown[];
      return Array.isArray(rows) && rows.length ? "ok" : "conflict";
    }
    const filter = base.updatedAt === null ? "updated_at=is.null" : `updated_at=eq.${encodeURIComponent(base.updatedAt)}`;
    const res = await fetch(`${sb.url}/rest/v1/social_settings?id=eq.${SETTINGS_ID}&${filter}`, {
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
async function updateTemplates(change: (current: CustomStudioTemplate[]) => CustomStudioTemplate[]): Promise<CustomStudioTemplate[]> {
  let last: WriteResult | null = null;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const row = await readSupabaseRow();
    if (!row) break;
    const next = change(row.items);
    last = await writeSupabaseIfUnchanged(next, row);
    if (last === "ok") return next;
    if (last === "error") break;
  }
  // A nuvem respondeu mas não aceitou: avisa em vez de gravar num arquivo local que some no deploy.
  if (last === "conflict") throw new Error("Outra gravação de modelos aconteceu ao mesmo tempo. Tente de novo.");
  if (last === "error") throw new Error("Não foi possível gravar os modelos na nuvem. Tente de novo.");
  const next = change(await readLocal());
  await writeLocal(next);
  return next;
}

export async function listCustomTemplates(): Promise<CustomStudioTemplate[]> {
  const sb = await readSupabase();
  if (sb !== null) return sb;
  return readLocal();
}

export async function saveCustomTemplate(template: CustomStudioTemplate): Promise<CustomStudioTemplate[]> {
  return updateTemplates(current => mergeSavedTemplate(current, template));
}

export async function deleteCustomTemplate(id: string): Promise<CustomStudioTemplate[]> {
  return updateTemplates(current => mergeDeletedTemplate(current, id));
}
