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

const LOCAL_FILE = path.join(process.cwd(), ".social-studio", "site-pages.json");
const SETTINGS_ID = "site_pages";
const TIMEOUT_MS = 8_000;

function defaultPages(): SitePage[] {
  return [
    createStarterSitePage("landing", "home", "Página Principal — Texto em Ciclo"),
    createStarterSitePage("links", "links", "Links da Bio (@textoemciclo)"),
  ];
}

async function readLocalPages(): Promise<SitePage[]> {
  try {
    const raw = await fs.readFile(LOCAL_FILE, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed) && parsed.length) {
      return ensureHomeFirst(parsed.map(p => normalizeSitePage(p as Partial<SitePage>)));
    }
    return defaultPages();
  } catch {
    return defaultPages();
  }
}

async function writeLocalPages(pages: SitePage[]): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true });
  await fs.writeFile(LOCAL_FILE, `${JSON.stringify(pages, null, 2)}\n`, "utf8");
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

async function readSitePagesStrict(): Promise<SitePage[]> {
  const sb = getSupabaseConfig();
  if (!sb) return readLocalPages();

  const res = await fetch(`${sb.url}/rest/v1/social_settings?id=eq.${SETTINGS_ID}&select=theme`, {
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

export async function listSitePages(): Promise<SitePage[]> {
  try {
    return await readSitePagesStrict();
  } catch {
    return defaultPages();
  }
}

async function persistSitePages(pages: SitePage[]): Promise<SitePage[]> {
  const ordered = ensureHomeFirst(pages);
  const sb = getSupabaseConfig();
  if (!sb) {
    await writeLocalPages(ordered);
    return ordered;
  }

  const res = await fetch(`${sb.url}/rest/v1/social_settings`, {
    method: "POST",
    headers: supabaseHeaders(sb.key, { Prefer: "resolution=merge-duplicates,return=minimal" }),
    body: JSON.stringify({
      id: SETTINGS_ID,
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

export async function getSitePage(slug: string): Promise<SitePage | null> {
  const clean = slug === "home" ? "home" : sanitizeSiteSlug(slug);
  const pages = await listSitePages();
  return pages.find(p => p.slug === clean) ?? null;
}

export async function saveSitePage(
  input: Partial<SitePage> & { slug: string },
  options?: { brandWhatsApp?: string | null },
): Promise<SitePage> {
  const pages = await readSitePagesStrict();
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
  await persistSitePages(next);
  return cleaned;
}

export async function createSitePage(input: {
  name: string;
  slug?: string;
  template: SitePageTemplate;
}): Promise<SitePage> {
  const [pages, social] = await Promise.all([
    readSitePagesStrict(),
    listSocialState().catch(() => null),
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
  await persistSitePages([...pages, created]);
  return created;
}

export async function deleteSitePage(slug: string): Promise<boolean> {
  if (slug === "home") {
    throw new Error("A página principal não pode ser excluída — você pode deixá-la em rascunho.");
  }
  const pages = await readSitePagesStrict();
  const next = pages.filter(p => p.slug !== slug);
  if (next.length === pages.length) return false;
  await persistSitePages(next);
  return true;
}
