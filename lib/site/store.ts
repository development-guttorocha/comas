import { promises as fs } from "node:fs";
import path from "node:path";
import { getSupabaseConfig, supabaseHeaders } from "@/lib/supabase";
import { listSocialState } from "@/lib/social/store";
import {
  createStarterSitePage,
  normalizeSitePage,
  sanitizeSiteSlug,
  type SitePage,
  type SitePageTemplate,
} from "./model";
import { applyWhatsAppToPage, auditSitePageWhatsApp } from "./whatsapp";
import { localStudioFile, settingsRowId } from "@/lib/workspaces/scope";

const LOCAL_NAME = "site-pages.json";
const SETTINGS_KEY = "site_pages";
const TIMEOUT_MS = 8_000;

function defaultPages(): SitePage[] {
  return [
    createStarterSitePage("landing", "home", "Página Principal — Texto em Ciclo"),
    createStarterSitePage("links", "links", "Links da Bio (@textoemciclo)"),
  ];
}

async function readLocalPages(ws: string): Promise<SitePage[]> {
  try {
    const raw = await fs.readFile(localStudioFile(ws, LOCAL_NAME), "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed) && parsed.length) {
      return ensureHomeFirst(parsed.map(p => normalizeSitePage(p as Partial<SitePage>)));
    }
    return defaultPages();
  } catch {
    return defaultPages();
  }
}

async function writeLocalPages(ws: string, pages: SitePage[]): Promise<void> {
  await fs.mkdir(path.dirname(localStudioFile(ws, LOCAL_NAME)), { recursive: true });
  await fs.writeFile(localStudioFile(ws, LOCAL_NAME), `${JSON.stringify(pages, null, 2)}\n`, "utf8");
}

function ensureHomeFirst(pages: SitePage[]): SitePage[] {
  const bySlug = new Map<string, SitePage>();
  for (const page of pages) {
    bySlug.set(page.slug, page);
  }
  if (!bySlug.has("home")) {
    bySlug.set("home", createStarterSitePage("landing", "home", "Página Principal — Texto em Ciclo"));
  }
  const home = bySlug.get("home")!;
  const rest = [...bySlug.values()]
    .filter(p => p.slug !== "home")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return [home, ...rest];
}

async function readSitePagesStrict(ws: string): Promise<SitePage[]> {
  const sb = getSupabaseConfig();
  if (!sb) return readLocalPages(ws);

  const res = await fetch(`${sb.url}/rest/v1/social_settings?id=eq.${encodeURIComponent(settingsRowId(ws, SETTINGS_KEY))}&select=theme`, {
    headers: supabaseHeaders(sb.key),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Erro ao carregar páginas do Supabase (${res.status}): ${text.slice(0, 160)}`);
  }
  const rows = (await res.json()) as Array<{ theme?: { pages?: Partial<SitePage>[] } }>;
  const rawPages = rows[0]?.theme?.pages;
  if (!Array.isArray(rawPages) || !rawPages.length) return defaultPages();
  return ensureHomeFirst(rawPages.map(p => normalizeSitePage(p)));
}

export async function listSitePages(ws: string): Promise<SitePage[]> {
  try {
    return await readSitePagesStrict(ws);
  } catch {
    return defaultPages();
  }
}

async function persistSitePages(ws: string, pages: SitePage[]): Promise<SitePage[]> {
  const ordered = ensureHomeFirst(pages);
  const sb = getSupabaseConfig();
  if (!sb) {
    await writeLocalPages(ws, ordered);
    return ordered;
  }

  const res = await fetch(`${sb.url}/rest/v1/social_settings`, {
    method: "POST",
    headers: supabaseHeaders(sb.key, { Prefer: "resolution=merge-duplicates,return=minimal" }),
    body: JSON.stringify({
      id: settingsRowId(ws, SETTINGS_KEY),
      theme: { pages: ordered },
      updated_at: new Date().toISOString(),
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Erro ao salvar páginas no Supabase (${res.status}): ${text.slice(0, 160)}`);
  }
  return ordered;
}

export async function getSitePage(ws: string, slug: string): Promise<SitePage | null> {
  const clean = slug === "home" ? "home" : sanitizeSiteSlug(slug);
  const pages = await listSitePages(ws);
  return pages.find(p => p.slug === clean) ?? null;
}

export async function saveSitePage(ws: string, 
  input: Partial<SitePage> & { slug: string },
  options?: { brandWhatsApp?: string | null },
): Promise<SitePage> {
  const pages = await readSitePagesStrict(ws);
  const normalized = normalizeSitePage({ ...input, updatedAt: new Date().toISOString() }, input.slug);
  const existing = pages.find(p => p.slug === normalized.slug);
  const audit = auditSitePageWhatsApp(normalized, options?.brandWhatsApp);

  if (audit.invalidPageNumber) {
    throw new Error(audit.invalidPageNumber);
  }
  if (!existing?.published && normalized.published && audit.hasIssues) {
    throw new Error(
      "Configure um número de WhatsApp válido (em Contato ou em Identidade da Marca) ou ajuste os links de WhatsApp antes de publicar esta página.",
    );
  }

  const cleaned = applyWhatsAppToPage(normalized, options?.brandWhatsApp);
  const next = pages.some(p => p.slug === cleaned.slug)
    ? pages.map(p => (p.slug === cleaned.slug ? cleaned : p))
    : [...pages, cleaned];
  await persistSitePages(ws, next);
  return cleaned;
}

export async function createSitePage(ws: string, input: {
  name: string;
  slug?: string;
  template: SitePageTemplate;
}): Promise<SitePage> {
  const [pages, social] = await Promise.all([
    readSitePagesStrict(ws),
    listSocialState(ws).catch(() => null),
  ]);
  const baseSlug = sanitizeSiteSlug(input.slug?.trim() || input.name);
  let slug = baseSlug === "home" ? "nova-pagina" : baseSlug;
  let suffix = 2;
  while (pages.some(p => p.slug === slug)) {
    slug = `${baseSlug}-${suffix++}`;
  }
  const created = createStarterSitePage(
    input.template,
    slug,
    input.name.trim() || "Nova página",
    social?.theme?.whatsappNumber,
  );
  await persistSitePages(ws, [...pages, created]);
  return created;
}

export async function deleteSitePage(ws: string, slug: string): Promise<boolean> {
  if (slug === "home") {
    throw new Error("A página principal não pode ser excluída — você pode deixá-la em rascunho.");
  }
  const pages = await readSitePagesStrict(ws);
  const next = pages.filter(p => p.slug !== slug);
  if (next.length === pages.length) return false;
  await persistSitePages(ws, next);
  return true;
}
