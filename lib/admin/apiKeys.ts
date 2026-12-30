import { askText, type AiTextProvider } from "@/lib/ai/textModels";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { head, list, put } from "@vercel/blob";
import { OPENAI_KEY_EXPIRES } from "@/lib/admin/keyExpiry";
import { REASONING_LEVELS } from "@/lib/admin/reasoningLevels";
import { getSupabaseConfig, probeSupabaseSchema, supabaseHeaders } from "@/lib/supabase";
import { assertWorkspaceId, DEFAULT_WORKSPACE_ID, settingsRowId } from "@/lib/workspaces/scope";

/**
 * API keys managed from /admin/chaves in izibizi.
 * - Locally: reads/writes `.env.local` and `.admin/api-keys.json`.
 * - In production (Vercel): encrypts values with AES-256-GCM and persists them in
 *   Supabase (`social_settings` id = "api_keys") or Vercel Blob.
 * - Each workspace has its own store: `default` keeps the ids and paths above, any other workspace uses the
 *   row `<workspace>:api_keys`, the blob `comas-admin/w/<workspace>/…` and `.admin/ws/<workspace>/…` locally.
 *   Other workspaces never see the deploy's own provider keys (see `workspaceBaseEnv`).
 */

export type KeyProvider = {
  id: string;
  label: string;
  env: string;
  /** Where to create or renew the key. */
  console?: string;
  /** How the admin checks that the key still works; absent when the provider has no simple check. */
  test?: "openai" | "anthropic" | "deepseek" | "gemini" | "muapi" | "supabase";
  kind?: "ai" | "service" | "url";
  preset?: boolean;
};

export const PRESET_PROVIDERS: KeyProvider[] = [
  { id: "openai", label: "ChatGPT (OpenAI)", env: "OPENAI_API_KEY", console: "https://platform.openai.com/api-keys", test: "openai", preset: true },
  { id: "anthropic", label: "Claude (Anthropic)", env: "ANTHROPIC_API_KEY", console: "https://console.anthropic.com/settings/keys", test: "anthropic", preset: true },
  { id: "deepseek", label: "DeepSeek", env: "DEEPSEEK_API_KEY", console: "https://platform.deepseek.com/api_keys", test: "deepseek", preset: true },
  { id: "antigravity", label: "Antigravity (Gemini)", env: "GEMINI_API_KEY", console: "https://aistudio.google.com/apikey", test: "gemini", preset: true },
  { id: "muapi", label: "MuAPI (Imagens, Vídeos e Áudio)", env: "MUAPI_API_KEY", console: "https://muapi.ai/dashboard", test: "muapi", preset: true },
  { id: "higgsfield", label: "Higgsfield", env: "HIGGSFIELD_API_KEY", console: "https://cloud.higgsfield.ai/api-keys", preset: true },
  { id: "resend", label: "Resend (E-mail de login OTP)", env: "RESEND_API_KEY", console: "https://resend.com/api-keys", preset: true, kind: "service" },
  { id: "unsplash", label: "Unsplash (Busca de fotos gratuitas)", env: "UNSPLASH_ACCESS_KEY", console: "https://unsplash.com/oauth/applications", preset: true, kind: "service" },
  { id: "pexels", label: "Pexels (Busca de fotos gratuitas)", env: "PEXELS_API_KEY", console: "https://www.pexels.com/api/new/", preset: true, kind: "service" },
  { id: "zernio", label: "Zernio (Instagram)", env: "ZERNIO_API_KEY", console: "https://zernio.com", preset: true, kind: "service" },
  { id: "supabase-url", label: "Supabase (URL do projeto)", env: "SUPABASE_URL", console: "https://supabase.com/dashboard/projects", preset: true, kind: "url" },
  { id: "supabase-key", label: "Supabase (Secret / Service Role Key)", env: "SUPABASE_SERVICE_ROLE_KEY", console: "https://supabase.com/dashboard/projects", test: "supabase", preset: true, kind: "service" },
  { id: "google-oauth-client-id", label: "Google Calendar (Client ID OAuth)", env: "GOOGLE_OAUTH_CLIENT_ID", console: "https://console.cloud.google.com/apis/credentials", preset: true, kind: "service" },
  { id: "google-oauth-client-secret", label: "Google Calendar (Client Secret OAuth)", env: "GOOGLE_OAUTH_CLIENT_SECRET", console: "https://console.cloud.google.com/apis/credentials", preset: true, kind: "service" },
];

export type KeyMeta = { expires?: string; notes?: string; model?: string; reasoning?: string };
type Meta = KeyMeta;

export type KeyStore = {
  custom: KeyProvider[];
  meta: Record<string, KeyMeta>;
  values?: Record<string, string | null>;
};
type Store = KeyStore;

type CloudPayload = {
  version: 1;
  custom: KeyProvider[];
  meta: Record<string, Meta>;
  encryptedValues?: string;
};

export type KeyRow = KeyProvider & Meta & { set: boolean; masked: string; modelEnv: string; reasoningEnv: string };

/** Snapshot platform environment variables before runtime overrides so removals fall back cleanly. */
const PLATFORM_ENV: Record<string, string | undefined> = { ...process.env };

/** The variable that holds the chosen model: OPENAI_API_KEY → OPENAI_MODEL. */
const envBase = (env: string) => env.replace(/_(API_)?(KEY|TOKEN|SECRET)$/, "");
export const modelEnvFor = (env: string) => `${envBase(env)}_MODEL`;
/** OPENAI_API_KEY → OPENAI_REASONING. */
export const reasoningEnvFor = (env: string) => `${envBase(env)}_REASONING`;

const root = process.cwd();
const ENV_FILE = path.join(root, ".env.local");
const STORE_FILE = path.join(root, ".admin", "api-keys.json");
const BLOB_PATH = "comas-admin/api-keys.enc.json";

const isDefault = (ws: string) => assertWorkspaceId(ws) === DEFAULT_WORKSPACE_ID;
const storeFileFor = (ws: string) => (isDefault(ws) ? STORE_FILE : path.join(root, ".admin", "ws", ws, "api-keys.json"));
const blobPathFor = (ws: string) => (isDefault(ws) ? BLOB_PATH : `comas-admin/w/${ws}/api-keys.enc.json`);
const TIMEOUT_MS = 8_000;
const HYDRATE_TTL_MS = 15_000;
export const ENV_NAME = /^[A-Z][A-Z0-9_]{1,63}$/;


function getEncryptionSecret(): string {
  for (const candidate of [
    PLATFORM_ENV.AUTH_SECRET,
    process.env.AUTH_SECRET,
    PLATFORM_ENV.RESEND_API_KEY,
    process.env.RESEND_API_KEY,
    PLATFORM_ENV.SUPABASE_SERVICE_ROLE_KEY,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    PLATFORM_ENV.BLOB_READ_WRITE_TOKEN,
    process.env.BLOB_READ_WRITE_TOKEN,
  ]) {
    const trimmed = candidate?.trim();
    if (trimmed) return trimmed;
  }
  return "";
}

function encryptValues(values: Record<string, string | null>): string {
  const secret = getEncryptionSecret();
  if (!secret) {
    throw new Error("Defina AUTH_SECRET ou RESEND_API_KEY para criptografar as chaves na nuvem.");
  }
  const key = createHash("sha256").update(secret).digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(values), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

function decryptValues(token: string | undefined): Record<string, string | null> {
  if (!token) return {};
  const secret = getEncryptionSecret();
  if (!secret) return {};
  const parts = token.split(".");
  if (parts.length !== 3) return {};
  try {
    const [ivB64, tagB64, dataB64] = parts as [string, string, string];
    const key = createHash("sha256").update(secret).digest();
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64url"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64url")),
      decipher.final(),
    ]);
    const parsed = JSON.parse(decrypted.toString("utf8")) as Record<string, string | null>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function readSupabaseStore(ws: string): Promise<Store | null> {
  const sb = getSupabaseConfig();
  if (!sb) return null;
  try {
    const rowId = encodeURIComponent(settingsRowId(ws, "api_keys"));
    const res = await fetch(`${sb.url}/rest/v1/social_settings?id=eq.${rowId}&select=theme`, {
      headers: supabaseHeaders(sb.key),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ theme?: CloudPayload }>;
    const payload = rows[0]?.theme;
    if (!payload) return { custom: [], meta: {}, values: {} };
    return {
      custom: Array.isArray(payload.custom) ? payload.custom : [],
      meta: payload.meta && typeof payload.meta === "object" ? payload.meta : {},
      values: decryptValues(payload.encryptedValues),
    };
  } catch {
    return null;
  }
}

async function writeSupabaseStore(ws: string, store: Store): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseConfig();
  if (!sb) return { ok: false };
  const payload: CloudPayload = {
    version: 1,
    custom: store.custom,
    meta: store.meta,
    encryptedValues: encryptValues(store.values ?? {}),
  };
  try {
    const res = await fetch(`${sb.url}/rest/v1/social_settings`, {
      method: "POST",
      headers: supabaseHeaders(sb.key, { Prefer: "resolution=merge-duplicates,return=minimal" }),
      body: JSON.stringify({ id: settingsRowId(ws, "api_keys"), theme: payload, updated_at: new Date().toISOString() }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok) return { ok: true };
    const text = await res.text().catch(() => "");
    if (res.status === 404 || /PGRST205|does not exist|could not find the table/i.test(text)) {
      return {
        ok: false,
        error:
          "Supabase conectado, mas a tabela social_settings ainda não existe. Rode o SQL de supabase/social_studio.sql no SQL Editor do Supabase.",
      };
    }
    if (res.status === 401 || res.status === 403 || /42501|PGRST301/i.test(text)) {
      return {
        ok: false,
        error:
          "Supabase recusou a gravação (401/403). Confira se SUPABASE_SERVICE_ROLE_KEY usa a chave service_role / Secret Key (não a anon/publishable) e rode o SQL completo de supabase/social_studio.sql.",
      };
    }
    return { ok: false, error: `Erro ao gravar no Supabase (${res.status}): ${text.slice(0, 180)}` };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? `Falha de conexão com o Supabase: ${err.message}` : "Falha de conexão com o Supabase.",
    };
  }
}

async function readBlobStore(ws: string): Promise<Store | null> {
  if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) return null;
  try {
    const blobPath = blobPathFor(ws);
    const { blobs } = await list({ prefix: blobPath, limit: 1 });
    const item = blobs.find(b => b.pathname === blobPath);
    if (!item) return { custom: [], meta: {}, values: {} };
    const info = await head(item.url);
    const res = await fetch(info.downloadUrl || item.url, { cache: "no-store" });
    if (!res.ok) return null;
    const payload = (await res.json()) as CloudPayload;
    return {
      custom: Array.isArray(payload.custom) ? payload.custom : [],
      meta: payload.meta && typeof payload.meta === "object" ? payload.meta : {},
      values: decryptValues(payload.encryptedValues),
    };
  } catch {
    return null;
  }
}

async function writeBlobStore(ws: string, store: Store): Promise<boolean> {
  if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) return false;
  try {
    const payload: CloudPayload = {
      version: 1,
      custom: store.custom,
      meta: store.meta,
      encryptedValues: encryptValues(store.values ?? {}),
    };
    await put(blobPathFor(ws), JSON.stringify(payload), {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    });
    return true;
  } catch {
    return false;
  }
}

async function readLocalStore(ws: string): Promise<Store> {
  try {
    const data = JSON.parse(await fs.readFile(storeFileFor(ws), "utf8")) as Partial<Store>;
    return { custom: data.custom ?? [], meta: data.meta ?? {}, values: data.values ?? {} };
  } catch {
    return { custom: [], meta: {}, values: {} };
  }
}

async function writeLocalStore(ws: string, store: Store): Promise<boolean> {
  try {
    const { custom, meta } = store;
    const file = storeFileFor(ws);
    // The default workspace keeps its values in .env.local; other workspaces keep them in their own file.
    const content = isDefault(ws) ? { custom, meta } : { custom, meta, values: store.values ?? {} };
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, `${JSON.stringify(content, null, 2)}\n`, { mode: 0o600 });
    return true;
  } catch {
    return false;
  }
}

const readEnvFile = () => fs.readFile(ENV_FILE, "utf8").catch(() => "");

function parseEnv(text: string) {
  const values: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) continue;
    let v = m[2]!.trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    values[m[1]!] = v;
  }
  return values;
}

async function writeLocalEnvVar(name: string, value: string | null): Promise<boolean> {
  try {
    const lines = (await readEnvFile()).split("\n");
    const at = lines.findIndex(line => new RegExp(`^\\s*(?:export\\s+)?${name}\\s*=`).test(line));
    const entry = value === null ? null : `${name}=${/[\s#"'$]/.test(value) ? JSON.stringify(value) : value}`;
    if (at >= 0) {
      if (entry === null) lines.splice(at, 1);
      else lines[at] = entry;
    } else if (entry !== null) {
      if (lines.length && lines[lines.length - 1] === "") lines.splice(lines.length - 1, 0, entry);
      else lines.push(entry);
    }
    await fs.writeFile(ENV_FILE, lines.join("\n").replace(/\n*$/, "\n"), { mode: 0o600 });
    return true;
  } catch {
    return false;
  }
}

/**
 * Keys that belong to the platform (one per deploy, whoever is signed in): the database, the login e-mail and
 * the Google OAuth client. Only these may still be copied into `process.env`, because code that runs before a
 * request has a workspace (the proxy, `getSupabaseConfig`) reads them synchronously. Every other key (AI,
 * media, stock photos, custom keys, chosen models) stays out of `process.env` and is read per request through
 * `getRuntimeEnv`, so one workspace's key can never be picked up by another workspace's request.
 */
export const PLATFORM_KEY_ENVS: ReadonlySet<string> = new Set([
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "RESEND_API_KEY",
  "GOOGLE_OAUTH_CLIENT_ID",
  "GOOGLE_OAUTH_CLIENT_SECRET",
  "EXTRA_ADMIN_EMAILS",
]);

export const isPlatformKey = (name: string) => PLATFORM_KEY_ENVS.has(name);

/** Where a platform key's current value came from: Conexões overrides the Vercel variable when both exist. */
export function platformKeySource(name: string): "conexoes" | "vercel" | "ausente" {
  const current = process.env[name]?.trim();
  if (!current) return "ausente";
  return current === PLATFORM_ENV[name]?.trim() ? "vercel" : "conexoes";
}

function applyPlatformVar(name: string, value: string | null | undefined) {
  if (!isPlatformKey(name)) return;
  if (value === null) {
    if (PLATFORM_ENV[name] !== undefined) process.env[name] = PLATFORM_ENV[name];
    else delete process.env[name];
  } else if (typeof value === "string" && value.trim()) {
    process.env[name] = value.trim();
  }
}

function mergeMeta(fallback: Meta | undefined, primary: Meta | undefined): Meta | undefined {
  if (!fallback && !primary) return undefined;
  const expires = primary?.expires ?? fallback?.expires;
  const notes = primary?.notes ?? fallback?.notes;
  const model = primary?.model ?? fallback?.model;
  const reasoning = primary?.reasoning ?? fallback?.reasoning;
  const merged: Meta = {};
  if (expires !== undefined) merged.expires = expires;
  if (notes !== undefined) merged.notes = notes;
  if (model !== undefined) merged.model = model;
  if (reasoning !== undefined) merged.reasoning = reasoning;
  return Object.keys(merged).length > 0 ? merged : undefined;
}

/** Removes custom entries whose env is already covered by presets or an earlier custom entry, migrating metadata. */
export function reconcileKeyStore(store: KeyStore): KeyStore {
  const presetByEnv = new Map(PRESET_PROVIDERS.map(p => [p.env, p]));
  const meta: Record<string, Meta> = { ...store.meta };
  const keptByEnv = new Map<string, KeyProvider>();

  for (const item of store.custom) {
    const preset = presetByEnv.get(item.env);
    if (preset) {
      const merged = mergeMeta(meta[item.id], meta[preset.id]);
      if (merged) meta[preset.id] = merged;
      if (item.id !== preset.id) delete meta[item.id];
      continue;
    }

    const existing = keptByEnv.get(item.env);
    if (existing) {
      const merged = mergeMeta(meta[item.id], meta[existing.id]);
      if (merged) meta[existing.id] = merged;
      if (item.id !== existing.id) delete meta[item.id];
      continue;
    }

    keptByEnv.set(item.env, item);
  }

  return {
    custom: [...keptByEnv.values()],
    meta,
    values: { ...(store.values ?? {}) },
  };
}

async function readCombinedState(
  ws: string = DEFAULT_WORKSPACE_ID,
): Promise<{ store: Store; localEnv: Record<string, string> }> {
  const [cloud, local, localEnv] = await Promise.all([
    readSupabaseStore(ws).then(s => s ?? readBlobStore(ws)),
    readLocalStore(ws),
    isDefault(ws) ? readEnvFile().then(parseEnv) : Promise.resolve({} as Record<string, string>),
  ]);

  const customMap = new Map<string, KeyProvider>();
  for (const item of [...local.custom, ...(cloud?.custom ?? [])]) {
    customMap.set(item.id, item);
  }

  const meta: Record<string, Meta> = { ...local.meta, ...(cloud?.meta ?? {}) };
  const values: Record<string, string | null> = { ...(local.values ?? {}), ...(cloud?.values ?? {}) };

  return {
    store: reconcileKeyStore({ custom: [...customMap.values()], meta, values }),
    localEnv,
  };
}

async function persistCombinedStore(
  ws: string,
  store: Store,
  envUpdates: Array<[string, string | null]>,
): Promise<void> {
  const platform = isDefault(ws);
  if (!platform && envUpdates.some(([name]) => isPlatformKey(name))) {
    throw new Error("Esta chave é da plataforma e só pode ser alterada no espaço principal.");
  }
  if (platform) {
    for (const [name, value] of envUpdates) {
      applyPlatformVar(name, value);
    }
  }
  runtimeEnvCache.delete(ws);

  let savedLocal = false;
  if (!process.env.VERCEL) {
    if (platform) {
      for (const [name, value] of envUpdates) {
        const ok = await writeLocalEnvVar(name, value);
        if (ok) savedLocal = true;
      }
    }
    const storeOk = await writeLocalStore(ws, store);
    savedLocal = savedLocal || storeOk;
  }

  const sbResult = await writeSupabaseStore(ws, store);
  const savedBlob = sbResult.ok ? false : await writeBlobStore(ws, store);

  if (!savedLocal && !sbResult.ok && !savedBlob) {
    throw new Error(
      sbResult.error ||
        "Para salvar chaves no ambiente publicado (Vercel), configure SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (com a tabela social_settings) ou BLOB_READ_WRITE_TOKEN nas variáveis da Vercel.",
    );
  }
}

/** The environment one request sees: platform variables plus the keys and models saved in /admin/chaves. */
export type RuntimeEnv = Readonly<Record<string, string | undefined>>;

const runtimeEnvCache = new Map<string, { at: number; env: RuntimeEnv }>();

/** Provider keys, chosen models and integration settings: what each workspace brings for itself. */
const WORKSPACE_SCOPED_ENV =
  /(_API_KEY|_ACCESS_KEY|_API_TOKEN|_MODEL|_REASONING)$|^(ZERNIO|MUAPI|HIGGSFIELD|NOTION|REPLICATE|GROQ|PHOTOCRAFT|FIGCRAFT)_/;

/**
 * What a workspace other than `default` starts from: the deploy's environment without the provider keys and
 * models it was given for the `default` workspace. Platform keys (database, login e-mail, Google OAuth client)
 * stay, because every workspace runs on them.
 */
export function workspaceBaseEnv(base: Record<string, string | undefined> = PLATFORM_ENV): Record<string, string | undefined> {
  const env: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(base)) {
    if (isPlatformKey(k) || !WORKSPACE_SCOPED_ENV.test(k)) env[k] = v;
  }
  return env;
}

/** The workspace of the signed-in session; `default` outside a request (scripts, tests) or without a session. */
async function currentWorkspaceId(): Promise<string> {
  try {
    const { sessionWorkspaceId } = await import("@/lib/workspaces/request");
    return (await sessionWorkspaceId()) ?? DEFAULT_WORKSPACE_ID;
  } catch {
    return DEFAULT_WORKSPACE_ID;
  }
}

/** Builds the request environment from the saved store without writing workspace keys to `process.env`. */
export function buildRuntimeEnv(
  store: KeyStore,
  localEnv: Record<string, string>,
  base: Record<string, string | undefined> = process.env,
): RuntimeEnv {
  const env: Record<string, string | undefined> = { ...base };
  for (const [k, v] of Object.entries(localEnv)) {
    if (v) env[k] = v;
  }
  for (const [k, v] of Object.entries(store.values ?? {})) {
    if (v === null) env[k] = base === process.env ? PLATFORM_ENV[k] : base[k];
    else if (typeof v === "string" && v.trim()) env[k] = v.trim();
  }
  for (const p of [...PRESET_PROVIDERS, ...store.custom]) {
    const m = store.meta[p.id];
    if (m?.model) env[modelEnvFor(p.env)] = m.model;
    if (m?.reasoning) env[reasoningEnvFor(p.env)] = m.reasoning;
  }
  return Object.freeze(env);
}

/**
 * Keys and models for the current request. Read values from the returned object, never from `process.env`:
 * only platform keys (PLATFORM_KEY_ENVS) are mirrored there. Cached for a few seconds per instance; saving or
 * removing a key in /admin/chaves clears the cache.
 */
export async function getRuntimeEnv(workspaceId?: string, force = false): Promise<RuntimeEnv> {
  const ws = assertWorkspaceId(workspaceId ?? (await currentWorkspaceId()));
  const cached = runtimeEnvCache.get(ws);
  if (!force && cached && Date.now() - cached.at < HYDRATE_TTL_MS) return cached.env;
  if (!isDefault(ws)) {
    // Platform keys may have been saved in the default workspace; keep process.env current for them.
    const platform = getRuntimeEnv(DEFAULT_WORKSPACE_ID).catch(() => null);
    // The database address may itself be one of those keys; only then does this read have to wait.
    if (!getSupabaseConfig()) await platform;
    const [{ store }] = await Promise.all([readCombinedState(ws), platform]);
    const env = buildRuntimeEnv(store, {}, workspaceBaseEnv(process.env));
    runtimeEnvCache.set(ws, { at: Date.now(), env });
    return env;
  }
  const { store, localEnv } = await readCombinedState(ws);
  const env = buildRuntimeEnv(store, localEnv);
  for (const name of PLATFORM_KEY_ENVS) {
    if (name === EXTRA_EMAILS_ENV) continue;
    if (env[name]?.trim()) applyPlatformVar(name, env[name]!);
  }
  runtimeEnvCache.set(ws, { at: Date.now(), env });
  return env;
}

/** Same as getRuntimeEnv, but a storage failure falls back to the platform environment instead of throwing. */
export async function getRuntimeEnvSafe(workspaceId?: string): Promise<RuntimeEnv> {
  return getRuntimeEnv(workspaceId).catch(async () => {
    const ws = workspaceId ?? (await currentWorkspaceId());
    return Object.freeze(ws === DEFAULT_WORKSPACE_ID ? { ...process.env } : workspaceBaseEnv(process.env));
  });
}

const mask = (v: string) => (v.length <= 8 ? "••••" : `${v.slice(0, 4)}…${v.slice(-4)}`);

const ENV_FALLBACKS: Record<string, string[]> = {
  SUPABASE_URL: ["NEXT_PUBLIC_SUPABASE_URL"],
  SUPABASE_SERVICE_ROLE_KEY: ["SUPABASE_SECRET_KEY"],
};

function resolveKeyValue(
  envName: string,
  storeValues: Record<string, string | null>,
  localEnv: Record<string, string>,
  ws: string = DEFAULT_WORKSPACE_ID,
): string {
  const platform = isDefault(ws);
  const live = platform ? process.env : workspaceBaseEnv(process.env);
  const initial = platform ? PLATFORM_ENV : workspaceBaseEnv(PLATFORM_ENV);
  if (envName in storeValues) {
    const v = storeValues[envName];
    if (v === null) return (initial[envName] ?? "").trim();
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  const direct = (localEnv[envName] || live[envName] || initial[envName] || "").trim();
  if (direct) return direct;
  for (const alt of ENV_FALLBACKS[envName] ?? []) {
    const altVal = (localEnv[alt] || live[alt] || initial[alt] || "").trim();
    if (altVal) return altVal;
  }
  return "";
}

/** Keys each workspace manages; the platform ones (database, login e-mail, Google OAuth) only in `default`. */
function providersFor(ws: string, store: Store): KeyProvider[] {
  const all = [...PRESET_PROVIDERS, ...store.custom];
  return isDefault(ws) ? all : all.filter(p => !isPlatformKey(p.env));
}

export async function listKeys(workspaceId: string = DEFAULT_WORKSPACE_ID): Promise<KeyRow[]> {
  const ws = assertWorkspaceId(workspaceId);
  const { store, localEnv } = await readCombinedState(ws);
  const storeValues = store.values ?? {};
  const live = isDefault(ws) ? process.env : workspaceBaseEnv(process.env);
  return providersFor(ws, store).map(p => {
    const value = resolveKeyValue(p.env, storeValues, localEnv, ws);
    const meta = store.meta[p.id] ?? {};
    const expires = meta.expires ?? (p.id === "openai" ? OPENAI_KEY_EXPIRES : undefined);
    const modelEnv = modelEnvFor(p.env);
    const model = meta.model ?? localEnv[modelEnv] ?? live[modelEnv];
    const reasoningEnv = reasoningEnvFor(p.env);
    const reasoning = meta.reasoning ?? localEnv[reasoningEnv] ?? live[reasoningEnv];
    const masked = value ? (p.kind === "url" ? value : mask(value)) : "";
    return { ...p, ...meta, model, modelEnv, reasoning, reasoningEnv, expires, set: !!value, masked };
  });
}

/**
 * The keys a person sees in Conexões: those of the space they are in and, for platform administrators in any
 * space, the platform's. An owner of `default` who does not administer the platform never sees the latter.
 */
export async function listKeysFor(ws: string, platformAdmin: boolean): Promise<KeyRow[]> {
  const [own, platform] = await Promise.all([
    listKeys(ws),
    platformAdmin && !isDefault(ws) ? listKeys(DEFAULT_WORKSPACE_ID) : Promise.resolve([]),
  ]);
  const mine = platformAdmin && isDefault(ws) ? own : own.filter(k => !isPlatformKey(k.env));
  return [...mine, ...platform.filter(k => isPlatformKey(k.env))];
}

/** Whether this request is about a platform key, by its id in the list or by the variable of a new key. */
export async function targetsPlatformKey(input: { id?: string; env?: string }): Promise<boolean> {
  if (input.env && isPlatformKey(input.env.trim().toUpperCase())) return true;
  if (!input.id) return false;
  const { provider } = await findProvider(DEFAULT_WORKSPACE_ID, input.id);
  return Boolean(provider && isPlatformKey(provider.env));
}

async function findProvider(ws: string, id: string) {
  const { store, localEnv } = await readCombinedState(ws);
  return {
    store,
    localEnv,
    provider: providersFor(ws, store).find(p => p.id === id),
  };
}

export async function saveKey(input: {
  id?: string;
  label?: string;
  env?: string;
  value?: string;
  expires?: string;
  notes?: string;
  model?: string;
  reasoning?: string;
}, workspaceId: string = DEFAULT_WORKSPACE_ID) {
  const ws = assertWorkspaceId(workspaceId);
  const found = await findProvider(ws, input.id ?? "");
  const store: Store = {
    custom: [...found.store.custom],
    meta: { ...found.store.meta },
    values: { ...(found.store.values ?? {}) },
  };
  let provider = found.provider;
  if (!provider) {
    const label = input.label?.trim();
    const env = input.env?.trim().toUpperCase();
    if (!label || !env || !ENV_NAME.test(env)) {
      throw new Error("Dê um nome e uma variável válida (ex.: MINHA_API_KEY).");
    }
    if ([...PRESET_PROVIDERS, ...store.custom].some(p => p.env === env)) {
      throw new Error(`${env} já está na lista.`);
    }
    if (!isDefault(ws) && isPlatformKey(env)) {
      throw new Error("Esta chave é da plataforma e só pode ser alterada no espaço principal.");
    }
    provider = { id: `custom-${env.toLowerCase()}`, label, env };
    store.custom.push(provider);
  }

  const envUpdates: Array<[string, string | null]> = [];

  if (input.value !== undefined && input.value.trim()) {
    const cleanValue = input.value.trim();
    if (provider.kind === "url") {
      const normalized = cleanValue.replace(/\/+$/, "");
      if (!/^https?:\/\/[^/\s]+/i.test(normalized)) {
        throw new Error("Informe a URL completa do projeto (ex.: https://xxxx.supabase.co).");
      }
      store.values![provider.env] = normalized;
      envUpdates.push([provider.env, normalized]);
    } else {
      store.values![provider.env] = cleanValue;
      envUpdates.push([provider.env, cleanValue]);
    }
  }

  const meta: Meta = { ...store.meta[provider.id] };
  if (input.expires !== undefined) meta.expires = input.expires || undefined;
  if (input.notes !== undefined) meta.notes = input.notes.trim() || undefined;
  if ((provider.kind ?? "ai") === "ai") {
    if (input.model !== undefined) {
      meta.model = input.model.trim() || undefined;
      store.values![modelEnvFor(provider.env)] = meta.model ?? null;
      envUpdates.push([modelEnvFor(provider.env), meta.model ?? null]);
    }
    if (input.reasoning !== undefined) {
      const allowed =
        provider.test && provider.test !== "supabase" && provider.test !== "muapi"
          ? REASONING_LEVELS[provider.test] ?? []
          : [];
      meta.reasoning = allowed.some(l => l.value === input.reasoning) ? input.reasoning : undefined;
      store.values![reasoningEnvFor(provider.env)] = meta.reasoning ?? null;
      envUpdates.push([reasoningEnvFor(provider.env), meta.reasoning ?? null]);
    }
  }

  store.meta[provider.id] = meta;
  await persistCombinedStore(ws, store, envUpdates);
  return provider.id;
}

/** Clears the value; a custom provider also leaves the list. */
export async function removeKey(id: string, workspaceId: string = DEFAULT_WORKSPACE_ID) {
  const ws = assertWorkspaceId(workspaceId);
  const { store: current, provider } = await findProvider(ws, id);
  if (!provider) throw new Error("Chave não encontrada.");
  const store: Store = {
    custom: current.custom.filter(p => p.id !== id),
    meta: { ...current.meta },
    values: { ...(current.values ?? {}) },
  };
  delete store.meta[id];
  store.values![provider.env] = null;
  store.values![modelEnvFor(provider.env)] = null;
  store.values![reasoningEnvFor(provider.env)] = null;

  await persistCombinedStore(ws, store, [
    [provider.env, null],
    [modelEnvFor(provider.env), null],
    [reasoningEnvFor(provider.env), null],
  ]);
}

type AiProviderTest = Exclude<NonNullable<KeyProvider["test"]>, "supabase">;
function parseModels(kind: AiProviderTest, data: unknown): string[] {
  if (kind === "muapi") {
    const arr = Array.isArray(data)
      ? data
      : Array.isArray((data as { models?: unknown[] })?.models)
        ? (data as { models: unknown[] }).models
        : Array.isArray((data as { data?: unknown[] })?.data)
          ? (data as { data: unknown[] }).data
          : [];
    const ids = arr.map(m => {
      const r = (m ?? {}) as Record<string, unknown>;
      return String(r.slug ?? r.endpoint ?? r.id ?? r.name ?? "");
    });
    return [...new Set(ids.filter(Boolean))].sort();
  }
  const d = data as { data?: Array<{ id?: string }>; models?: Array<{ name?: string; supportedGenerationMethods?: string[] }> };
  const ids = kind === "gemini"
    ? (d.models ?? []).filter(m => m.supportedGenerationMethods?.includes("generateContent")).map(m => (m.name ?? "").replace(/^models\//, ""))
    : (d.data ?? []).map(m => m.id ?? "");
  return [...new Set(ids.filter(Boolean))].sort();
}

/** Checks the key and, when it works, returns the models it can use. */
export async function testKey(
  id: string,
  workspaceId: string = DEFAULT_WORKSPACE_ID,
): Promise<{ ok: boolean; message: string; models?: string[] }> {
  const ws = assertWorkspaceId(workspaceId);
  const { store, localEnv, provider } = await findProvider(ws, id);
  if (!provider) throw new Error("Chave não encontrada.");
  const storeValues = store.values ?? {};
  const key = resolveKeyValue(provider.env, storeValues, localEnv, ws);
  if (!key) return { ok: false, message: "Nenhuma chave salva." };
  if (!provider.test) return { ok: false, message: "Sem teste automático para este provedor." };
  if (provider.test === "supabase") {
    const url = resolveKeyValue("SUPABASE_URL", storeValues, localEnv).replace(/\/+$/, "");
    if (!url) return { ok: false, message: "Cadastre também SUPABASE_URL antes de testar." };
    const probe = await probeSupabaseSchema({ url, key });
    return { ok: probe.connected && probe.schemaReady, message: probe.message };
  }
  return probeKey(provider.test, key);
}

/** Pergunta ao provedor se a chave vale, sem gravar nada. */
async function probeKey(test: AiProviderTest, key: string): Promise<{ ok: boolean; refused?: boolean; message: string; models?: string[] }> {
  const request: Record<AiProviderTest, [string, HeadersInit]> = {
    openai: ["https://api.openai.com/v1/models", { Authorization: `Bearer ${key}` }],
    deepseek: ["https://api.deepseek.com/models", { Authorization: `Bearer ${key}` }],
    anthropic: ["https://api.anthropic.com/v1/models", { "x-api-key": key, "anthropic-version": "2023-06-01" }],
    gemini: ["https://generativelanguage.googleapis.com/v1beta/models", { "x-goog-api-key": key }],
    muapi: ["https://api.muapi.ai/api/v1/account/balance", { "x-api-key": key }],
  };
  const [url, headers] = request[test];
  try {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(10_000) });
    if (response.ok) {
      const json = await response.json().catch(() => ({}));
      if (test === "muapi") {
        const bal = (json as Record<string, unknown>)?.balance ?? (json as Record<string, unknown>)?.credits;
        const modelsRes = await fetch("https://api.muapi.ai/api/v1/models", { headers, signal: AbortSignal.timeout(8_000) }).catch(() => null);
        const modelsJson = modelsRes?.ok ? await modelsRes.json().catch(() => ({})) : {};
        return {
          ok: true,
          message: bal !== undefined ? `Chave funcionando · Saldo: ${bal}` : "Chave MuAPI funcionando.",
          models: parseModels("muapi", modelsJson),
        };
      }
      return { ok: true, message: "Chave funcionando.", models: parseModels(test, json) };
    }
    // O Google responde 400 para chave inválida.
    const refused = response.status === 401 || response.status === 403 || (test === "gemini" && response.status === 400);
    return { ok: false, refused, message: refused ? "Chave recusada (inválida ou revogada)." : `O provedor respondeu ${response.status}.` };
  } catch {
    return { ok: false, message: "Não foi possível falar com o provedor." };
  }
}

const CONNECTABLE: Record<string, AiTextProvider> = { openai: "openai", antigravity: "gemini", anthropic: "anthropic", deepseek: "deepseek" };

/**
 * Cadastro guiado: confere a chave antes de gravar, deixa o modelo no automático (o melhor que ela alcança) e faz uma pergunta curta,
 * porque uma conta sem saldo lista os modelos normalmente e só falha na hora de escrever.
 */
export async function connectAi(id: string, value: string, workspaceId: string = DEFAULT_WORKSPACE_ID): Promise<{ saved: boolean; ok: boolean; message: string }> {
  const ai = CONNECTABLE[id];
  const provider = PRESET_PROVIDERS.find(p => p.id === id);
  if (!ai || !provider?.test || provider.test === "supabase") throw new Error("Escolha um dos serviços de IA da lista.");
  const key = value.trim();
  if (key.length < 16 || /\s/.test(key)) return { saved: false, ok: false, message: "Isso não parece uma chave completa. Copie de novo e cole aqui." };
  const probe = await probeKey(provider.test, key);
  if (!probe.ok) return { saved: false, ok: false, message: probe.refused ? "Esta chave foi recusada. Confira se você copiou ela inteira." : probe.message };
  await saveKey({ id, value: key, model: "" }, workspaceId);
  try {
    await askText(await getRuntimeEnv(workspaceId, true), ai, { prompt: "Responda apenas: ok", timeoutMs: 25_000 });
    return { saved: true, ok: true, message: "IA conectada." };
  } catch (error) {
    return { saved: true, ok: false, message: error instanceof Error ? error.message : "A chave foi salva, mas a IA não respondeu." };
  }
}

/** Keys whose validity is near or past, for the admin's notices (OpenAI has its own). */
export async function expiringKeys(warnDays = 21, workspaceId: string = DEFAULT_WORKSPACE_ID) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return (await listKeys(workspaceId)).filter(k => k.id !== "openai" && k.set && k.expires).map(k => {
    const days = Math.round((new Date(`${k.expires}T00:00:00`).getTime() - today.getTime()) / 86_400_000);
    return { ...k, days };
  }).filter(k => k.days <= warnDays);
}

/* ---------------------------------------------------------------- e-mails autorizados no painel */

export type AccessEmailRow = {
  email: string;
  fixed: boolean;
};

const ACCESS_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const EXTRA_EMAILS_ENV = "EXTRA_ADMIN_EMAILS";
let lastExtraEmailsHydratedAt = 0;

function parseEmailList(raw: string | undefined | null): string[] {
  if (!raw) return [];
  return [
    ...new Set(
      raw
        .split(/[,;\n]+/)
        .map(e => e.trim().toLowerCase().slice(0, 200))
        .filter(e => ACCESS_EMAIL_RE.test(e)),
    ),
  ];
}

/** Hydrates only `EXTRA_ADMIN_EMAILS` from cloud/local store without touching other `process.env` keys. */
export async function hydrateExtraAdminEmails(force = false): Promise<void> {
  if (!force && process.env[EXTRA_EMAILS_ENV] !== undefined && Date.now() - lastExtraEmailsHydratedAt < HYDRATE_TTL_MS) {
    return;
  }
  const { store, localEnv } = await readCombinedState();
  const storeValues = store.values ?? {};
  const val = resolveKeyValue(EXTRA_EMAILS_ENV, storeValues, localEnv);
  process.env[EXTRA_EMAILS_ENV] = val;
  lastExtraEmailsHydratedAt = Date.now();
}

export async function listAccessEmails(): Promise<AccessEmailRow[]> {
  const { store, localEnv } = await readCombinedState();
  const fixedRaw = localEnv.ALLOWED_ADMIN_EMAILS || process.env.ALLOWED_ADMIN_EMAILS || PLATFORM_ENV.ALLOWED_ADMIN_EMAILS || "";
  const fixedList = parseEmailList(fixedRaw);
  const fixedSet = new Set(fixedList);
  const extraRaw = resolveKeyValue(EXTRA_EMAILS_ENV, store.values ?? {}, localEnv);
  const extras = parseEmailList(extraRaw).filter(e => !fixedSet.has(e));
  process.env[EXTRA_EMAILS_ENV] = extras.join(", ");
  lastExtraEmailsHydratedAt = Date.now();
  return [
    ...fixedList.map(email => ({ email, fixed: true })),
    ...extras.map(email => ({ email, fixed: false })),
  ];
}

export async function addAccessEmail(rawEmail: string): Promise<AccessEmailRow[]> {
  const email = rawEmail.trim().toLowerCase().slice(0, 200);
  if (!ACCESS_EMAIL_RE.test(email)) {
    throw new Error("Informe um endereço de e-mail válido (ex.: renata@dominio.com).");
  }
  const { store: current, localEnv } = await readCombinedState();
  const fixedSet = new Set(
    parseEmailList(localEnv.ALLOWED_ADMIN_EMAILS || process.env.ALLOWED_ADMIN_EMAILS || PLATFORM_ENV.ALLOWED_ADMIN_EMAILS || ""),
  );
  if (fixedSet.has(email)) {
    return listAccessEmails();
  }
  const store: Store = {
    custom: [...current.custom],
    meta: { ...current.meta },
    values: { ...(current.values ?? {}) },
  };
  const currentExtras = parseEmailList(resolveKeyValue(EXTRA_EMAILS_ENV, store.values ?? {}, localEnv)).filter(e => !fixedSet.has(e));
  const nextExtras = [...new Set([...currentExtras, email])];
  const joined = nextExtras.join(", ");
  store.values![EXTRA_EMAILS_ENV] = joined;
  await persistCombinedStore(DEFAULT_WORKSPACE_ID, store, [[EXTRA_EMAILS_ENV, joined]]);
  process.env[EXTRA_EMAILS_ENV] = joined;
  lastExtraEmailsHydratedAt = Date.now();
  return listAccessEmails();
}

export async function removeAccessEmail(rawEmail: string): Promise<AccessEmailRow[]> {
  const email = rawEmail.trim().toLowerCase().slice(0, 200);
  const { store: current, localEnv } = await readCombinedState();
  const fixedSet = new Set(
    parseEmailList(localEnv.ALLOWED_ADMIN_EMAILS || process.env.ALLOWED_ADMIN_EMAILS || PLATFORM_ENV.ALLOWED_ADMIN_EMAILS || ""),
  );
  const store: Store = {
    custom: [...current.custom],
    meta: { ...current.meta },
    values: { ...(current.values ?? {}) },
  };
  const currentExtras = parseEmailList(resolveKeyValue(EXTRA_EMAILS_ENV, store.values ?? {}, localEnv)).filter(e => !fixedSet.has(e));
  if (fixedSet.has(email) && !currentExtras.includes(email)) {
    throw new Error("Este e-mail é o acesso principal configurado no servidor e não pode ser removido por aqui.");
  }
  const nextExtras = currentExtras.filter(e => e !== email);
  const joined = nextExtras.length ? nextExtras.join(", ") : null;
  store.values![EXTRA_EMAILS_ENV] = joined;
  await persistCombinedStore(DEFAULT_WORKSPACE_ID, store, [[EXTRA_EMAILS_ENV, joined]]);
  process.env[EXTRA_EMAILS_ENV] = nextExtras.join(", ");
  lastExtraEmailsHydratedAt = Date.now();
  return listAccessEmails();
}
