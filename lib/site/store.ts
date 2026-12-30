import { migrateLegacyV1ToRecord, deterministicRevisionUuid } from "./records";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { getSupabaseConfig, supabaseHeaders, type SupabaseConfig } from "@/lib/supabase";
import { getSocialTheme } from "@/lib/social/store";
import {
  assertWorkspaceId,
  DEFAULT_WORKSPACE_ID,
  localStudioFile,
  settingsRowId,
} from "@/lib/workspaces/scope";
import {
  createStarterSitePage,
  normalizeSitePage,
  sanitizeSiteSlug,
  type SitePage,
  type SitePageTemplate,
} from "./model";
import {
  mergeV1IntoV2Document,
  migrateV1PageToV2,
  projectV2ToV1Page,
  upgradeFirstV2Document,
} from "./migrate";
import {
  auditSitePublishReadiness,
  buildSitePublishChecklist,
  isPorDentroPilotDocument,
  type SitePublishIssue,
} from "./publishReadiness";
import {
  computeHasUnpublishedChanges,
  isSiteDocumentV2,
  normalizeSiteDocumentV2,
  normalizeSiteNiche,
  SITE_MAX_PROJECTS,
  type SiteDocumentV2,
  type SiteNiche,
  type SitePageRecord,
  type SitePilotConfig,
  type SitePilotStartMode,
} from "./schema";
import { buildSiteTemplateDocument, findSiteTemplate } from "./templates";
import { applyWhatsAppToDocument, auditSiteDocumentWhatsApp } from "./whatsapp";

const LOCAL_NAME = "site-pages.json";
const SETTINGS_KEY = "site_pages";
const TIMEOUT_MS = 8_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let localQueue = Promise.resolve();

export class SitePageConflictError extends Error {
  readonly current: SitePageRecord;
  constructor(message: string, current: SitePageRecord) {
    super(message);
    this.name = "SitePageConflictError";
    this.current = current;
  }
}

export class SitePageNotFoundError extends Error {
  constructor(message = "Página não encontrada.") {
    super(message);
    this.name = "SitePageNotFoundError";
  }
}

export class SitePageValidationError extends Error {
  readonly code?: string;
  readonly issues?: SitePublishIssue[];
  constructor(message: string, options?: { code?: string; issues?: SitePublishIssue[] }) {
    super(message);
    this.name = "SitePageValidationError";
    if (options?.code) this.code = options.code;
    if (options?.issues) this.issues = options.issues;
  }
}

export type SaveSiteDraftInput = {
  slug: string;
  doc?: Partial<SiteDocumentV2>;
  page?: Partial<SitePage>;
  baseRevision?: string | null;
  nextRevision?: string;
  brandWhatsApp?: string | null;
};

export type PublishSiteInput = {
  slug: string;
  doc?: Partial<SiteDocumentV2>;
  page?: Partial<SitePage>;
  baseRevision?: string | null;
  nextRevision?: string;
  brandName?: string | null;
  brandWhatsApp?: string | null;
  /** Confirmação explícita de que o criador viu os textos de exemplo antes de publicar. */
  confirmSamples?: boolean;
};

export type SiteRevisionMutationInput = {
  slug: string;
  baseRevision?: string | null;
  nextRevision?: string;
};

type StoredSiteEnvelope = {
  version: 2;
  records: SitePageRecord[];
  pages: SitePage[];
};

type SupabaseSitePageRow = {
  workspace_id: string;
  slug: string;
  schema_version: number;
  niche: string;
  template_id: string;
  draft_doc: Partial<SiteDocumentV2>;
  published_doc: Partial<SiteDocumentV2> | null;
  previous_published_doc: Partial<SiteDocumentV2> | null;
  draft_revision: string;
  has_unpublished_changes: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

function getLocalStoreFile(ws: string): string {
  const cleanWs = assertWorkspaceId(ws);
  const override = process.env.COMAS_SITE_STORE_PATH?.trim();
  if (override) {
    return cleanWs === DEFAULT_WORKSPACE_ID
      ? override
      : path.join(path.dirname(override), "ws", cleanWs, path.basename(override));
  }
  return localStudioFile(cleanWs, LOCAL_NAME);
}

function cleanSlug(raw: string): string {
  return raw === "home" ? "home" : sanitizeSiteSlug(raw);
}

function ensureUuid(candidate?: string | null, fallbackSeed?: string): string {
  if (candidate && UUID_PATTERN.test(candidate.trim())) {
    return candidate.trim().toLowerCase();
  }
  return fallbackSeed ? deterministicRevisionUuid(fallbackSeed) : randomUUID();
}

function normalizeRecord(raw: Partial<SitePageRecord> & { slug?: string }): SitePageRecord {
  const slug = cleanSlug(raw.slug || "home");
  const draftDoc = upgradeFirstV2Document(normalizeSiteDocumentV2(raw.draftDoc, slug));
  const publishedDoc = raw.publishedDoc ? upgradeFirstV2Document(normalizeSiteDocumentV2(raw.publishedDoc, slug)) : null;
  const previousPublishedDoc = raw.previousPublishedDoc
    ? upgradeFirstV2Document(normalizeSiteDocumentV2(raw.previousPublishedDoc, slug))
    : null;
  const updatedAt = typeof raw.updatedAt === "string" ? raw.updatedAt : draftDoc.updatedAt;
  const createdAt = typeof raw.createdAt === "string" ? raw.createdAt : updatedAt;
  const draftRevision = ensureUuid(raw.draftRevision, `${slug}:${updatedAt}`);
  const hasUnpublishedChanges =
    typeof raw.hasUnpublishedChanges === "boolean"
      ? raw.hasUnpublishedChanges
      : computeHasUnpublishedChanges(draftDoc, publishedDoc);

  return {
    slug,
    schemaVersion: 2,
    niche: normalizeSiteNiche(raw.niche ?? draftDoc.niche),
    templateId: (raw.templateId || draftDoc.templateId || draftDoc.legacyTemplate).slice(0, 64),
    draftDoc,
    publishedDoc,
    previousPublishedDoc,
    draftRevision,
    hasUnpublishedChanges,
    publishedAt: typeof raw.publishedAt === "string" ? raw.publishedAt : null,
    createdAt,
    updatedAt,
  };
}

function rowToRecord(row: SupabaseSitePageRow): SitePageRecord {
  return normalizeRecord({
    slug: row.slug,
    schemaVersion: 2,
    niche: normalizeSiteNiche(row.niche),
    templateId: row.template_id,
    draftDoc: row.draft_doc as SiteDocumentV2,
    publishedDoc: (row.published_doc as SiteDocumentV2 | null) ?? null,
    previousPublishedDoc: (row.previous_published_doc as SiteDocumentV2 | null) ?? null,
    draftRevision: row.draft_revision,
    hasUnpublishedChanges: row.has_unpublished_changes,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

function recordToRow(ws: string, record: SitePageRecord): SupabaseSitePageRow {
  return {
    workspace_id: assertWorkspaceId(ws),
    slug: record.slug,
    schema_version: 2,
    niche: record.niche,
    template_id: record.templateId,
    draft_doc: record.draftDoc,
    published_doc: record.publishedDoc,
    previous_published_doc: record.previousPublishedDoc,
    draft_revision: record.draftRevision,
    has_unpublished_changes: record.hasUnpublishedChanges,
    published_at: record.publishedAt,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
  };
}

/**
 * IZI-18: new spaces start empty. There is no automatic seed or fallback home:
 * existing pages/addresses in `comas_site_pages` (or legacy `social_settings`)
 * are preserved untouched, and a space without pages simply lists none.
 */
function defaultRecords(): SitePageRecord[] {
  return [];
}

function sortRecordsHomeFirst(records: SitePageRecord[]): SitePageRecord[] {
  const bySlug = new Map<string, SitePageRecord>();
  for (const record of records) {
    bySlug.set(record.slug, record);
  }
  const home = bySlug.get("home");
  const rest = [...bySlug.values()]
    .filter(record => record.slug !== "home")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return home ? [home, ...rest] : rest;
}

function parseEnvelopeOrLegacy(raw: unknown): SitePageRecord[] {
  if (Array.isArray(raw) && raw.length) {
    return sortRecordsHomeFirst(raw.map(item => migrateLegacyV1ToRecord(item as Partial<SitePage> as SitePage)));
  }
  if (raw && typeof raw === "object") {
    const obj = raw as { version?: number; records?: unknown[]; pages?: unknown[] };
    if (Array.isArray(obj.records) && obj.records.length) {
      return sortRecordsHomeFirst(
        obj.records.map(item => normalizeRecord(item as Partial<SitePageRecord>)),
      );
    }
    if (Array.isArray(obj.pages) && obj.pages.length) {
      return sortRecordsHomeFirst(
        obj.pages.map(item => migrateLegacyV1ToRecord(normalizeSitePage(item as Partial<SitePage>))),
      );
    }
  }
  return defaultRecords();
}

function buildEnvelope(records: SitePageRecord[]): StoredSiteEnvelope {
  const ordered = sortRecordsHomeFirst(records);
  return {
    version: 2,
    records: ordered,
    pages: ordered.map(record =>
      projectV2ToV1Page(record.publishedDoc ?? record.draftDoc, Boolean(record.publishedDoc)),
    ),
  };
}

async function readLocalRecords(ws: string): Promise<SitePageRecord[]> {
  try {
    const file = getLocalStoreFile(ws);
    const raw = await fs.readFile(/*turbopackIgnore: true*/ file, "utf8");
    return parseEnvelopeOrLegacy(JSON.parse(raw));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return defaultRecords();
    }
    throw err;
  }
}

async function writeLocalRecords(ws: string, records: SitePageRecord[]): Promise<SitePageRecord[]> {
  const envelope = buildEnvelope(records);
  const file = getLocalStoreFile(ws);
  await fs.mkdir(/*turbopackIgnore: true*/ path.dirname(file), { recursive: true });
  const tempFile = `${file}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(/*turbopackIgnore: true*/ tempFile, `${JSON.stringify(envelope, null, 2)}\n`, "utf8");
    await fs.rename(/*turbopackIgnore: true*/ tempFile, /*turbopackIgnore: true*/ file);
  } finally {
    await fs.rm(/*turbopackIgnore: true*/ tempFile, { force: true }).catch(() => {});
  }
  return envelope.records;
}

function withLocalRecords<T>(
  ws: string,
  operation: (records: SitePageRecord[]) => Promise<{ result: T; nextRecords?: SitePageRecord[] }> | { result: T; nextRecords?: SitePageRecord[] },
): Promise<T> {
  const cleanWs = assertWorkspaceId(ws);
  const task = localQueue.then(async () => {
    const current = await readLocalRecords(cleanWs);
    const { result, nextRecords } = await operation(current);
    if (nextRecords) {
      await writeLocalRecords(cleanWs, nextRecords);
    }
    return result;
  });
  localQueue = task.then(() => {}, () => {});
  return task;
}

function isDedicatedTableUnavailable(status: number, bodyText = ""): boolean {
  if (
    status === 404 ||
    bodyText.includes("PGRST205") ||
    bodyText.includes("42P01") ||
    /could not find the table|does not exist/i.test(bodyText)
  ) {
    return true;
  }
  return (bodyText.includes("42703") || bodyText.includes("PGRST204")) && /workspace_id/i.test(bodyText);
}

async function readSettingsRecords(sb: SupabaseConfig, ws: string): Promise<SitePageRecord[]> {
  const id = encodeURIComponent(settingsRowId(ws, SETTINGS_KEY));
  const res = await fetch(`${sb.url}/rest/v1/social_settings?id=eq.${id}&select=theme`, {
    headers: supabaseHeaders(sb.key),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (
      res.status === 404 ||
      text.includes("PGRST205") ||
      text.includes("42P01") ||
      /could not find the table|does not exist/i.test(text)
    ) {
      // The legacy settings table is absent in this deployment: no legacy pages.
      return defaultRecords();
    }
    throw new Error(`Erro ao carregar páginas do Supabase (${res.status}): ${text.slice(0, 160)}`);
  }
  const rows = (await res.json()) as Array<{ theme?: unknown }>;
  return parseEnvelopeOrLegacy(rows[0]?.theme);
}

async function writeSettingsRecords(
  sb: SupabaseConfig,
  ws: string,
  records: SitePageRecord[],
): Promise<SitePageRecord[]> {
  const envelope = buildEnvelope(records);
  const res = await fetch(`${sb.url}/rest/v1/social_settings`, {
    method: "POST",
    headers: supabaseHeaders(sb.key, { Prefer: "resolution=merge-duplicates,return=minimal" }),
    body: JSON.stringify({
      id: settingsRowId(ws, SETTINGS_KEY),
      theme: envelope,
      updated_at: new Date().toISOString(),
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Erro ao salvar páginas no Supabase (${res.status}): ${text.slice(0, 160)}`);
  }
  return envelope.records;
}

async function fetchDedicatedRows(
  sb: SupabaseConfig,
  ws: string,
  query: Record<string, string>,
): Promise<{ available: boolean; rows: SupabaseSitePageRow[] }> {
  const params = new URLSearchParams({
    ...query,
    workspace_id: `eq.${assertWorkspaceId(ws)}`,
  });
  const res = await fetch(`${sb.url}/rest/v1/comas_site_pages?${params}`, {
    headers: supabaseHeaders(sb.key),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (isDedicatedTableUnavailable(res.status, text)) {
      return { available: false, rows: [] };
    }
    throw new Error(`Erro ao carregar páginas do Supabase (${res.status}): ${text.slice(0, 160)}`);
  }
  return { available: true, rows: (await res.json()) as SupabaseSitePageRow[] };
}

async function bootstrapDedicatedTable(
  sb: SupabaseConfig,
  ws: string,
): Promise<{ available: boolean; records: SitePageRecord[] }> {
  // Do not swallow transient read failures (5xx/timeout): they must surface as an
  // error instead of silently turning an existing space into an empty list.
  const seedRecords = await readSettingsRecords(sb, ws);
  if (!seedRecords.length) {
    // IZI-18: new space with no legacy settings rows — stay empty, write nothing.
    return { available: true, records: [] };
  }
  const rows = seedRecords.map(r => recordToRow(ws, r));
  const res = await fetch(`${sb.url}/rest/v1/comas_site_pages?on_conflict=workspace_id,slug`, {
    method: "POST",
    headers: supabaseHeaders(sb.key, { Prefer: "resolution=ignore-duplicates,return=minimal" }),
    body: JSON.stringify(rows),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (isDedicatedTableUnavailable(res.status, text)) {
      return { available: false, records: seedRecords };
    }
    throw new Error(`Erro ao inicializar páginas no Supabase (${res.status}): ${text.slice(0, 160)}`);
  }
  return { available: true, records: seedRecords };
}

function persistedPilotForRecord(current: SitePageRecord): SitePilotConfig | undefined {
  return (
    current.draftDoc.pilot ??
    current.publishedDoc?.pilot ??
    current.previousPublishedDoc?.pilot
  );
}

function retainPilotConfig(
  doc: SiteDocumentV2,
  persistedPilot: SitePilotConfig | undefined,
  fallbackCreatedAt?: string,
): SiteDocumentV2 {
  if (persistedPilot) {
    const incomingPilot = doc.pilot;
    const createdAt = persistedPilot.createdAt || incomingPilot?.createdAt || fallbackCreatedAt;
    const nextContactChannel = incomingPilot
      ? incomingPilot.contactChannel
      : persistedPilot.contactChannel;
    const nextHiddenIds = incomingPilot
      ? incomingPilot.lastSwitchHiddenBlockIds
      : persistedPilot.lastSwitchHiddenBlockIds;
    const nextHiddenLabel = incomingPilot
      ? incomingPilot.lastSwitchTemplateLabel
      : persistedPilot.lastSwitchTemplateLabel;
    const candidatePilot: SitePilotConfig = {
      flow: persistedPilot.flow,
      originTemplateId: persistedPilot.originTemplateId,
      startMode: persistedPilot.startMode,
      ...(createdAt ? { createdAt } : {}),
      ...(nextContactChannel ? { contactChannel: nextContactChannel } : {}),
      ...(nextHiddenIds?.length
        ? {
            lastSwitchHiddenBlockIds: nextHiddenIds,
            ...(nextHiddenLabel ? { lastSwitchTemplateLabel: nextHiddenLabel } : {}),
          }
        : {}),
    };
    return normalizeSiteDocumentV2({ ...doc, pilot: candidatePilot }, doc.slug);
  }

  if (doc.pilot) {
    const tpl = findSiteTemplate(doc.templateId);
    if (!tpl?.pilotFlow || tpl.pilotFlow !== doc.pilot.flow) {
      const stripped = { ...doc };
      delete stripped.pilot;
      return normalizeSiteDocumentV2(stripped, doc.slug);
    }
    const createdAt = doc.pilot.createdAt || fallbackCreatedAt;
    if (createdAt && doc.pilot.createdAt !== createdAt) {
      return normalizeSiteDocumentV2(
        { ...doc, pilot: { ...doc.pilot, createdAt } },
        doc.slug,
      );
    }
  }
  return doc;
}

function buildDraftDocFromInput(
  current: SitePageRecord,
  input: { doc?: Partial<SiteDocumentV2>; page?: Partial<SitePage> },
  now: string,
): SiteDocumentV2 {
  if (Array.isArray(input.doc?.projects) && input.doc.projects.length > SITE_MAX_PROJECTS) {
    throw new SitePageValidationError(
      `A coleção aceita no máximo ${SITE_MAX_PROJECTS} projetos. Remova um item antes de salvar.`,
    );
  }
  const persistedPilot = persistedPilotForRecord(current);
  let candidate: SiteDocumentV2;
  if (input.doc && isSiteDocumentV2(input.doc)) {
    candidate = normalizeSiteDocumentV2(
      { ...input.doc, slug: current.slug, updatedAt: now },
      current.slug,
    );
  } else if (input.doc) {
    candidate = normalizeSiteDocumentV2(
      { ...current.draftDoc, ...input.doc, slug: current.slug, updatedAt: now },
      current.slug,
    );
  } else if (input.page) {
    const baseV1 = projectV2ToV1Page(current.draftDoc, Boolean(current.publishedDoc));
    const mergedV1 = normalizeSitePage(
      { ...baseV1, ...input.page, slug: current.slug, updatedAt: now },
      current.slug,
    );
    candidate = mergeV1IntoV2Document(current.draftDoc, mergedV1);
    if (current.draftDoc.brandDisplayName && !candidate.brandDisplayName) {
      candidate = { ...candidate, brandDisplayName: current.draftDoc.brandDisplayName };
    }
  } else {
    candidate = { ...current.draftDoc, updatedAt: now };
  }
  return retainPilotConfig(candidate, persistedPilot, current.createdAt);
}

function assertExpectedRevision(
  current: SitePageRecord,
  baseRevision: string | null | undefined,
  nextRevision: string,
): "proceed" | "idempotent" {
  if (!baseRevision) return "proceed";
  if (current.draftRevision === baseRevision) return "proceed";
  if (current.draftRevision === nextRevision) return "idempotent";
  throw new SitePageConflictError(
    "Esta página foi alterada em outra aba ou sessão. Recarregue a versão salva antes de continuar.",
    current,
  );
}

async function patchDedicatedRecord(
  sb: SupabaseConfig,
  ws: string,
  slug: string,
  baseRevision: string | null | undefined,
  nextRevision: string,
  patchBody: Partial<SupabaseSitePageRow>,
): Promise<{ available: boolean; record?: SitePageRecord }> {
  const cleanWs = assertWorkspaceId(ws);
  if (baseRevision && !UUID_PATTERN.test(baseRevision)) {
    const check = await fetchDedicatedRows(sb, cleanWs, { slug: `eq.${slug}`, select: "*", limit: "1" });
    if (!check.available) return { available: false };
    if (!check.rows[0]) throw new SitePageNotFoundError();
    throw new SitePageConflictError(
      "Esta página foi alterada em outra aba ou sessão. Recarregue a versão salva antes de continuar.",
      rowToRecord(check.rows[0]),
    );
  }

  const query = new URLSearchParams({
    workspace_id: `eq.${cleanWs}`,
    slug: `eq.${slug}`,
    select: "*",
    ...(baseRevision ? { draft_revision: `eq.${baseRevision}` } : {}),
  });
  const res = await fetch(`${sb.url}/rest/v1/comas_site_pages?${query}`, {
    method: "PATCH",
    headers: supabaseHeaders(sb.key, { Prefer: "return=representation" }),
    body: JSON.stringify(patchBody),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (isDedicatedTableUnavailable(res.status, text)) return { available: false };
    throw new Error(`Erro ao atualizar página no Supabase (${res.status}): ${text.slice(0, 160)}`);
  }

  const rows = (await res.json()) as SupabaseSitePageRow[];
  if (rows[0]) {
    return { available: true, record: rowToRecord(rows[0]) };
  }

  const currentCheck = await fetchDedicatedRows(sb, cleanWs, { slug: `eq.${slug}`, select: "*", limit: "1" });
  if (!currentCheck.available) return { available: false };
  const currentRow = currentCheck.rows[0];
  if (!currentRow) throw new SitePageNotFoundError();
  const currentRecord = rowToRecord(currentRow);
  if (currentRecord.draftRevision === nextRevision) {
    return { available: true, record: currentRecord };
  }
  throw new SitePageConflictError(
    "Esta página foi alterada em outra aba ou sessão. Recarregue a versão salva antes de continuar.",
    currentRecord,
  );
}

async function listRecordsStrict(ws: string): Promise<SitePageRecord[]> {
  const cleanWs = assertWorkspaceId(ws);
  const sb = getSupabaseConfig();
  if (!sb) return readLocalRecords(cleanWs);

  const dedicated = await fetchDedicatedRows(sb, cleanWs, { select: "*", order: "updated_at.desc" });
  if (!dedicated.available) {
    return readSettingsRecords(sb, cleanWs);
  }
  if (!dedicated.rows.length) {
    const seeded = await bootstrapDedicatedTable(sb, cleanWs);
    return sortRecordsHomeFirst(seeded.records);
  }
  return sortRecordsHomeFirst(dedicated.rows.map(rowToRecord));
}

export async function listSitePageRecords(ws: string): Promise<SitePageRecord[]> {
  const cleanWs = assertWorkspaceId(ws);
  // Errors must propagate so callers (e.g. GET /api/social/site) can show an
  // error state instead of confusing a failed read with an empty list.
  return listRecordsStrict(cleanWs);
}

export async function listPublishedSitePageRecords(ws: string): Promise<SitePageRecord[]> {
  const cleanWs = assertWorkspaceId(ws);
  const sb = getSupabaseConfig();
  if (!sb) {
    const records = await listSitePageRecords(cleanWs);
    return sortRecordsHomeFirst(records.filter(r => r.publishedDoc !== null));
  }

  try {
    const dedicated = await fetchDedicatedRows(sb, cleanWs, {
      select: "*",
      published_doc: "not.is.null",
      order: "updated_at.desc",
    });
    if (!dedicated.available) {
      const settingsRecords = await readSettingsRecords(sb, cleanWs);
      return sortRecordsHomeFirst(settingsRecords.filter(r => r.publishedDoc !== null));
    }
    if (!dedicated.rows.length) {
      const anyRow = await fetchDedicatedRows(sb, cleanWs, { select: "slug", limit: "1" });
      if (!anyRow.available) {
        const settingsRecords = await readSettingsRecords(sb, cleanWs);
        return sortRecordsHomeFirst(settingsRecords.filter(r => r.publishedDoc !== null));
      }
      if (!anyRow.rows.length) {
        const seeded = await bootstrapDedicatedTable(sb, cleanWs);
        return sortRecordsHomeFirst(seeded.records.filter(r => r.publishedDoc !== null));
      }
      return [];
    }
    return sortRecordsHomeFirst(
      dedicated.rows.map(rowToRecord).filter(r => r.publishedDoc !== null),
    );
  } catch {
    const fallback = await listSitePageRecords(cleanWs);
    return sortRecordsHomeFirst(fallback.filter(r => r.publishedDoc !== null));
  }
}

export async function getSitePageRecord(ws: string, slug: string): Promise<SitePageRecord | null> {
  const cleanWs = assertWorkspaceId(ws);
  const clean = cleanSlug(slug);
  const sb = getSupabaseConfig();
  if (!sb) {
    const records = await readLocalRecords(cleanWs).catch(() => defaultRecords());
    return records.find(r => r.slug === clean) ?? null;
  }

  try {
    const dedicated = await fetchDedicatedRows(sb, cleanWs, { slug: `eq.${clean}`, select: "*", limit: "1" });
    if (!dedicated.available) {
      const records = await readSettingsRecords(sb, cleanWs);
      return records.find(r => r.slug === clean) ?? null;
    }
    if (dedicated.rows[0]) {
      return rowToRecord(dedicated.rows[0]);
    }
    // Bootstrap only when this workspace has no rows yet, avoiding full reads on real 404s.
    const anyRow = await fetchDedicatedRows(sb, cleanWs, { select: "slug", limit: "1" });
    if (!anyRow.available) {
      const records = await readSettingsRecords(sb, cleanWs);
      return records.find(r => r.slug === clean) ?? null;
    }
    if (!anyRow.rows.length) {
      const seeded = await bootstrapDedicatedTable(sb, cleanWs);
      return seeded.records.find(r => r.slug === clean) ?? null;
    }
    return null;
  } catch {
    return null;
  }
}

async function mutateSiteRecord(
  ws: string,
  slug: string,
  baseRevision: string | null | undefined,
  nextRevisionInput: string | undefined,
  compute: (
    current: SitePageRecord,
    nextRevision: string,
    now: string,
  ) => { nextRecord: SitePageRecord; patchBody: Partial<SupabaseSitePageRow> },
): Promise<SitePageRecord> {
  const cleanWs = assertWorkspaceId(ws);
  const clean = cleanSlug(slug);
  const nextRevision = ensureUuid(nextRevisionInput);
  const now = new Date().toISOString();
  const sb = getSupabaseConfig();

  if (!sb) {
    return withLocalRecords(cleanWs, records => {
      const current = records.find(r => r.slug === clean);
      if (!current) throw new SitePageNotFoundError();
      if (assertExpectedRevision(current, baseRevision, nextRevision) === "idempotent") {
        return { result: current };
      }
      const { nextRecord } = compute(current, nextRevision, now);
      return {
        result: nextRecord,
        nextRecords: records.map(r => (r.slug === clean ? nextRecord : r)),
      };
    });
  }

  const probe = await fetchDedicatedRows(sb, cleanWs, { slug: `eq.${clean}`, select: "*", limit: "1" });
  if (!probe.available) {
    const records = await readSettingsRecords(sb, cleanWs);
    const current = records.find(r => r.slug === clean);
    if (!current) throw new SitePageNotFoundError();
    if (assertExpectedRevision(current, baseRevision, nextRevision) === "idempotent") {
      return current;
    }
    const { nextRecord } = compute(current, nextRevision, now);
    await writeSettingsRecords(
      sb,
      cleanWs,
      records.map(r => (r.slug === clean ? nextRecord : r)),
    );
    return nextRecord;
  }

  let currentRow = probe.rows[0];
  if (!currentRow) {
    const anyRow = await fetchDedicatedRows(sb, cleanWs, { select: "slug", limit: "1" });
    if (!anyRow.available) {
      const records = await readSettingsRecords(sb, cleanWs);
      const fallbackCurrent = records.find(r => r.slug === clean);
      if (!fallbackCurrent) throw new SitePageNotFoundError();
      if (assertExpectedRevision(fallbackCurrent, baseRevision, nextRevision) === "idempotent") {
        return fallbackCurrent;
      }
      const { nextRecord } = compute(fallbackCurrent, nextRevision, now);
      await writeSettingsRecords(
        sb,
        cleanWs,
        records.map(r => (r.slug === clean ? nextRecord : r)),
      );
      return nextRecord;
    }
    if (!anyRow.rows.length) {
      const seeded = await bootstrapDedicatedTable(sb, cleanWs);
      if (!seeded.available) {
        const current = seeded.records.find(r => r.slug === clean);
        if (!current) throw new SitePageNotFoundError();
        if (assertExpectedRevision(current, baseRevision, nextRevision) === "idempotent") {
          return current;
        }
        const { nextRecord } = compute(current, nextRevision, now);
        await writeSettingsRecords(
          sb,
          cleanWs,
          seeded.records.map(r => (r.slug === clean ? nextRecord : r)),
        );
        return nextRecord;
      }
      const retry = await fetchDedicatedRows(sb, cleanWs, { slug: `eq.${clean}`, select: "*", limit: "1" });
      currentRow = retry.rows[0];
    }
  }
  if (!currentRow) throw new SitePageNotFoundError();

  const current = rowToRecord(currentRow);
  if (assertExpectedRevision(current, baseRevision, nextRevision) === "idempotent") {
    return current;
  }
  const { patchBody } = compute(current, nextRevision, now);
  const patched = await patchDedicatedRecord(sb, cleanWs, clean, baseRevision, nextRevision, patchBody);
  if (!patched.available) {
    const records = await readSettingsRecords(sb, cleanWs);
    const fallbackCurrent = records.find(r => r.slug === clean);
    if (!fallbackCurrent) throw new SitePageNotFoundError();
    if (assertExpectedRevision(fallbackCurrent, baseRevision, nextRevision) === "idempotent") {
      return fallbackCurrent;
    }
    const { nextRecord } = compute(fallbackCurrent, nextRevision, now);
    await writeSettingsRecords(
      sb,
      cleanWs,
      records.map(r => (r.slug === clean ? nextRecord : r)),
    );
    return nextRecord;
  }
  return patched.record!;
}

export async function createSitePageRecord(
  ws: string,
  input: {
    name: string;
    slug?: string;
    template: SitePageTemplate;
    niche?: SiteNiche;
    templateId?: string;
    startMode?: SitePilotStartMode;
  },
): Promise<SitePageRecord> {
  const cleanWs = assertWorkspaceId(ws);
  const [records, theme] = await Promise.all([
    listRecordsStrict(cleanWs),
    getSocialTheme(cleanWs).catch(() => null),
  ]);
  const rawBaseSlug = sanitizeSiteSlug(input.slug?.trim() || input.name);
  const baseSlug = rawBaseSlug === "home" ? "nova-pagina" : rawBaseSlug;
  let slug = baseSlug;
  let suffix = 2;
  while (records.some(r => r.slug === slug)) {
    const suffixText = `-${suffix++}`;
    slug = `${baseSlug.slice(0, 48 - suffixText.length).replace(/-+$/g, "")}${suffixText}`;
  }

  const now = new Date().toISOString();
  const name = input.name.trim() || "Nova página";
  const template = findSiteTemplate(input.templateId);
  let doc: SiteDocumentV2;
  if (template) {
    doc = buildSiteTemplateDocument(template, {
      slug,
      name,
      updatedAt: now,
      brand: theme,
      ...(template.pilotFlow ? { startMode: input.startMode ?? "blank" } : {}),
    });
  } else {
    const starter = createStarterSitePage(input.template, slug, name, theme?.whatsappNumber);
    const baseDoc = migrateV1PageToV2({ ...starter, updatedAt: now });
    doc = {
      ...baseDoc,
      niche: input.niche ?? baseDoc.niche,
      templateId: input.templateId?.trim() || baseDoc.templateId,
    };
  }
  const created: SitePageRecord = {
    slug,
    schemaVersion: 2,
    niche: doc.niche,
    templateId: doc.templateId,
    draftDoc: doc,
    publishedDoc: null,
    previousPublishedDoc: null,
    draftRevision: randomUUID(),
    hasUnpublishedChanges: true,
    publishedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  const sb = getSupabaseConfig();
  if (!sb) {
    await withLocalRecords(cleanWs, current => ({
      result: created,
      nextRecords: [...current, created],
    }));
    return created;
  }

  const res = await fetch(`${sb.url}/rest/v1/comas_site_pages`, {
    method: "POST",
    headers: supabaseHeaders(sb.key, { Prefer: "return=representation" }),
    body: JSON.stringify(recordToRow(cleanWs, created)),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (isDedicatedTableUnavailable(res.status, text)) {
      await writeSettingsRecords(sb, cleanWs, [...records, created]);
      return created;
    }
    throw new Error(`Erro ao criar página no Supabase (${res.status}): ${text.slice(0, 160)}`);
  }
  const rows = (await res.json()) as SupabaseSitePageRow[];
  return rows[0] ? rowToRecord(rows[0]) : created;
}

/** Saves edits strictly to `draft_doc` without ever altering `published_doc` or blocking on WhatsApp. */
export async function saveSitePageDraft(ws: string, input: SaveSiteDraftInput): Promise<SitePageRecord> {
  return mutateSiteRecord(ws, input.slug, input.baseRevision, input.nextRevision, (current, nextRevision, now) => {
    const nextDraft = buildDraftDocFromInput(current, input, now);
    const hasUnpublishedChanges = computeHasUnpublishedChanges(nextDraft, current.publishedDoc);
    const nextRecord: SitePageRecord = {
      ...current,
      niche: nextDraft.niche,
      templateId: nextDraft.templateId.slice(0, 64),
      draftDoc: nextDraft,
      draftRevision: nextRevision,
      hasUnpublishedChanges,
      updatedAt: now,
    };
    return {
      nextRecord,
      patchBody: {
        niche: nextRecord.niche,
        template_id: nextRecord.templateId,
        draft_doc: nextDraft,
        draft_revision: nextRevision,
        has_unpublished_changes: hasUnpublishedChanges,
        updated_at: now,
      },
    };
  });
}

/** Validates publishing rules and atomically promotes `draft_doc` to `published_doc`, saving `previous_published_doc`. */
export async function publishSitePage(ws: string, input: PublishSiteInput): Promise<SitePageRecord> {
  return mutateSiteRecord(ws, input.slug, input.baseRevision, input.nextRevision, (current, nextRevision, now) => {
    const candidateDraft = buildDraftDocFromInput(current, input, now);
    let cleaned: SiteDocumentV2;

    // Checklist única (página clássica e piloto): título/slug/estrutura bloqueiam;
    // WhatsApp só não bloqueia com e-mail válido ou opt-in explícito; exemplos exigem confirmação.
    const checklist = buildSitePublishChecklist(candidateDraft, {
      brandName: input.brandName,
      brandWhatsApp: input.brandWhatsApp,
    });
    if (checklist.blocking.length > 0) {
      const issues: SitePublishIssue[] = checklist.blocking.map(item => ({
        blockId: item.blockId ?? null,
        fieldPath: item.fieldPath ?? "title",
        label: item.label,
        reason: item.reason === "hidden_required" || item.reason === "invalid_contact" ? item.reason : "missing_required",
        canUnhide: item.canUnhide,
      }));
      const summary = checklist.blocking
        .slice(0, 3)
        .map(item => item.label)
        .join(" ");
      throw new SitePageValidationError(
        `Resolva as pendências antes de publicar: ${summary}`,
        { code: "publish_blocked", issues },
      );
    }
    if (checklist.needsContactChoice) {
      throw new SitePageValidationError(
        "Adicione um WhatsApp, um e-mail válido ou marque 'Publicar sem botões de contato'.",
        {
          code: "publish_blocked",
          issues: [
            {
              blockId: null,
              fieldPath: "contact.channel",
              label: "Sem WhatsApp nem e-mail, sua página fica sem contato",
              reason: "missing_contact",
            },
          ],
        },
      );
    }
    if (checklist.sampleCount > 0 && !input.confirmSamples) {
      const detailedSampleIssues = isPorDentroPilotDocument(candidateDraft)
        ? auditSitePublishReadiness(candidateDraft, {
            brandName: input.brandName,
            brandWhatsApp: input.brandWhatsApp,
          }).issues.filter(issue => issue.reason === "sample")
        : [];
      throw new SitePageValidationError(
        "Esta página ainda tem textos de exemplo do modelo. Revise ou confirme explicitamente para publicar mesmo assim.",
        {
          code: "publish_blocked",
          issues: detailedSampleIssues.length > 0
            ? detailedSampleIssues
            : checklist.sampleBlockIds.map(blockId => ({
                blockId,
                fieldPath: "",
                label: "Texto de exemplo do modelo",
                reason: "sample" as const,
              })),
        },
      );
    }

    if (isPorDentroPilotDocument(candidateDraft)) {
      const readiness = auditSitePublishReadiness(candidateDraft, {
        brandName: input.brandName,
        brandWhatsApp: input.brandWhatsApp,
      });

      const publishedPilot: SitePilotConfig = {
        flow: candidateDraft.pilot!.flow,
        originTemplateId: candidateDraft.pilot!.originTemplateId,
        startMode: candidateDraft.pilot!.startMode,
        ...(candidateDraft.pilot!.createdAt
          ? { createdAt: candidateDraft.pilot!.createdAt }
          : {}),
        ...(candidateDraft.pilot!.contactChannel
          ? { contactChannel: candidateDraft.pilot!.contactChannel }
          : {}),
      };
      const baseReadyDoc: SiteDocumentV2 = {
        ...candidateDraft,
        pilot: publishedPilot,
      };
      if (readiness.contact.channel === "whatsapp") {
        cleaned = applyWhatsAppToDocument(baseReadyDoc, input.brandWhatsApp);
      } else {
        cleaned = {
          ...baseReadyDoc,
          floatingWhatsApp: {
            ...baseReadyDoc.floatingWhatsApp,
            enabled: false,
          },
        };
      }
    } else {
      const audit = auditSiteDocumentWhatsApp(candidateDraft, input.brandWhatsApp);
      if (audit.invalidPageNumber) {
        throw new SitePageValidationError(audit.invalidPageNumber);
      }
      const withoutContactButtons = checklist.publishWithoutContact || !checklist.hasWhatsApp;
      cleaned = applyWhatsAppToDocument(candidateDraft, input.brandWhatsApp);
      if (withoutContactButtons) {
        cleaned = {
          ...cleaned,
          floatingWhatsApp: {
            ...cleaned.floatingWhatsApp,
            enabled: false,
          },
        };
      }
    }

    const previousPublished = current.publishedDoc ?? current.previousPublishedDoc;
    const nextRecord: SitePageRecord = {
      ...current,
      niche: cleaned.niche,
      templateId: cleaned.templateId.slice(0, 64),
      draftDoc: cleaned,
      publishedDoc: cleaned,
      previousPublishedDoc: previousPublished,
      draftRevision: nextRevision,
      hasUnpublishedChanges: false,
      publishedAt: now,
      updatedAt: now,
    };
    return {
      nextRecord,
      patchBody: {
        niche: nextRecord.niche,
        template_id: nextRecord.templateId,
        draft_doc: cleaned,
        published_doc: cleaned,
        previous_published_doc: previousPublished,
        draft_revision: nextRevision,
        has_unpublished_changes: false,
        published_at: now,
        updated_at: now,
      },
    };
  });
}

export async function unpublishSitePage(ws: string, input: SiteRevisionMutationInput): Promise<SitePageRecord> {
  return mutateSiteRecord(ws, input.slug, input.baseRevision, input.nextRevision, (current, nextRevision, now) => {
    const previousPublished = current.publishedDoc ?? current.previousPublishedDoc;
    const nextRecord: SitePageRecord = {
      ...current,
      publishedDoc: null,
      previousPublishedDoc: previousPublished,
      draftRevision: nextRevision,
      hasUnpublishedChanges: true,
      publishedAt: null,
      updatedAt: now,
    };
    return {
      nextRecord,
      patchBody: {
        published_doc: null,
        previous_published_doc: previousPublished,
        draft_revision: nextRevision,
        has_unpublished_changes: true,
        published_at: null,
        updated_at: now,
      },
    };
  });
}

export async function discardSitePageDraft(ws: string, input: SiteRevisionMutationInput): Promise<SitePageRecord> {
  const brand = await getSocialTheme(ws).catch(() => null);
  return mutateSiteRecord(ws, input.slug, input.baseRevision, input.nextRevision, (current, nextRevision, now) => {
    const persistedPilot = persistedPilotForRecord(current);
    const template = findSiteTemplate(
      current.publishedDoc ? current.templateId : persistedPilot?.originTemplateId ?? current.templateId,
    );
    const baseRestored: SiteDocumentV2 = current.publishedDoc
      ? { ...current.publishedDoc, updatedAt: now }
      : template
        ? buildSiteTemplateDocument(template, {
            slug: current.slug,
            name: current.draftDoc.name,
            updatedAt: now,
            brand,
            ...(template.pilotFlow && persistedPilot
              ? { startMode: persistedPilot.startMode }
              : {}),
          })
        : {
            ...migrateV1PageToV2(
              createStarterSitePage(current.draftDoc.legacyTemplate, current.slug, current.draftDoc.name),
            ),
            niche: current.niche,
            templateId: current.templateId,
            updatedAt: now,
          };
    const restoredDraft = retainPilotConfig(baseRestored, persistedPilot, current.createdAt);
    const nextNiche = restoredDraft.niche;
    const nextTemplateId = restoredDraft.templateId.slice(0, 64);
    const hasUnpublishedChanges = computeHasUnpublishedChanges(restoredDraft, current.publishedDoc);
    const nextRecord: SitePageRecord = {
      ...current,
      niche: nextNiche,
      templateId: nextTemplateId,
      draftDoc: restoredDraft,
      draftRevision: nextRevision,
      hasUnpublishedChanges,
      updatedAt: now,
    };
    return {
      nextRecord,
      patchBody: {
        niche: nextNiche,
        template_id: nextTemplateId,
        draft_doc: restoredDraft,
        draft_revision: nextRevision,
        has_unpublished_changes: hasUnpublishedChanges,
        updated_at: now,
      },
    };
  });
}

export async function rollbackSitePagePublication(ws: string, input: SiteRevisionMutationInput): Promise<SitePageRecord> {
  return mutateSiteRecord(ws, input.slug, input.baseRevision, input.nextRevision, (current, nextRevision, now) => {
    if (!current.previousPublishedDoc) {
      throw new SitePageValidationError("Não há versão publicada anterior disponível para restaurar.");
    }
    const persistedPilot = persistedPilotForRecord(current);
    const nextPublished: SiteDocumentV2 = retainPilotConfig(
      { ...current.previousPublishedDoc, updatedAt: now },
      persistedPilot,
      current.createdAt,
    );
    const previousPublished = current.publishedDoc;
    const nextNiche = nextPublished.niche;
    const nextTemplateId = nextPublished.templateId.slice(0, 64);
    const nextRecord: SitePageRecord = {
      ...current,
      niche: nextNiche,
      templateId: nextTemplateId,
      draftDoc: nextPublished,
      publishedDoc: nextPublished,
      previousPublishedDoc: previousPublished,
      draftRevision: nextRevision,
      hasUnpublishedChanges: false,
      publishedAt: now,
      updatedAt: now,
    };
    return {
      nextRecord,
      patchBody: {
        niche: nextNiche,
        template_id: nextTemplateId,
        draft_doc: nextPublished,
        published_doc: nextPublished,
        previous_published_doc: previousPublished,
        draft_revision: nextRevision,
        has_unpublished_changes: false,
        published_at: now,
        updated_at: now,
      },
    };
  });
}

export async function deleteSitePage(ws: string, slug: string): Promise<boolean> {
  const cleanWs = assertWorkspaceId(ws);
  const clean = cleanSlug(slug);
  if (clean === "home") {
    throw new SitePageValidationError("A página principal não pode ser excluída — você pode deixá-la em rascunho.");
  }

  const sb = getSupabaseConfig();
  if (!sb) {
    return withLocalRecords(cleanWs, records => {
      const next = records.filter(r => r.slug !== clean);
      if (next.length === records.length) return { result: false };
      return { result: true, nextRecords: next };
    });
  }

  const res = await fetch(
    `${sb.url}/rest/v1/comas_site_pages?workspace_id=eq.${encodeURIComponent(cleanWs)}&slug=eq.${encodeURIComponent(clean)}&select=slug`,
    {
      method: "DELETE",
      headers: supabaseHeaders(sb.key, { Prefer: "return=representation" }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (isDedicatedTableUnavailable(res.status, text)) {
      const records = await readSettingsRecords(sb, cleanWs);
      const next = records.filter(r => r.slug !== clean);
      if (next.length === records.length) return false;
      await writeSettingsRecords(sb, cleanWs, next);
      return true;
    }
    throw new Error(`Erro ao excluir página no Supabase (${res.status}): ${text.slice(0, 160)}`);
  }
  const rows = (await res.json()) as Array<{ slug: string }>;
  return rows.length > 0;
}

/* ---------- Legacy v1 compatibility wrappers ---------- */

export async function listSitePages(ws: string): Promise<SitePage[]> {
  const records = await listSitePageRecords(ws);
  return records.map(r => projectV2ToV1Page(r.publishedDoc ?? r.draftDoc, Boolean(r.publishedDoc)));
}

export async function getSitePage(ws: string, slug: string): Promise<SitePage | null> {
  const record = await getSitePageRecord(ws, slug);
  if (!record) return null;
  return projectV2ToV1Page(record.publishedDoc ?? record.draftDoc, Boolean(record.publishedDoc));
}

export async function saveSitePage(
  ws: string,
  input: Partial<SitePage> & { slug: string },
  options?: { brandWhatsApp?: string | null },
): Promise<SitePage> {
  const clean = cleanSlug(input.slug);
  const existing = await getSitePageRecord(ws, clean);
  if (!existing) {
    await createSitePageRecord(ws, {
      name: input.name || clean,
      slug: clean,
      template: input.template ?? "landing",
    });
  }

  if (input.published) {
    const published = await publishSitePage(ws, {
      slug: clean,
      page: input,
      brandWhatsApp: options?.brandWhatsApp,
    });
    return projectV2ToV1Page(published.publishedDoc!, true);
  }

  const savedDraft = await saveSitePageDraft(ws, {
    slug: clean,
    page: input,
    brandWhatsApp: options?.brandWhatsApp,
  });
  if (savedDraft.publishedDoc && input.published === false) {
    const unpublished = await unpublishSitePage(ws, { slug: clean });
    return projectV2ToV1Page(unpublished.draftDoc, false);
  }
  return projectV2ToV1Page(savedDraft.draftDoc, Boolean(savedDraft.publishedDoc));
}

export async function createSitePage(
  ws: string,
  input: {
    name: string;
    slug?: string;
    template: SitePageTemplate;
  },
): Promise<SitePage> {
  const created = await createSitePageRecord(ws, input);
  return projectV2ToV1Page(created.draftDoc, false);
}
