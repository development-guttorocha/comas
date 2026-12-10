/**
 * Lightweight PostgREST client for Supabase over native `fetch` (zero SDK dependency, zero extra
 * Vercel Serverless Functions). Supports both legacy JWT `service_role` keys (`eyJ...`) and
 * newer opaque Secret keys (`sb_secret_...`). Server-only.
 */

export type SupabaseConfig = { url: string; key: string };

export type SupabaseProbeStatus =
  | "unconfigured"
  | "auth_error"
  | "schema_missing"
  | "network_error"
  | "ready";

export type SupabaseProbeResult = {
  configured: boolean;
  connected: boolean;
  schemaReady: boolean;
  status: SupabaseProbeStatus;
  message: string;
};

const TIMEOUT_MS = 8_000;

export function getSupabaseConfig(override?: Partial<SupabaseConfig>): SupabaseConfig | null {
  const rawUrl = (
    override?.url?.trim() ||
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    ""
  ).replace(/\/+$/, "");
  const rawKey = (
    override?.key?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    ""
  );
  if (!/^https?:\/\/[^/\s]+/i.test(rawUrl) || !rawKey) return null;
  return { url: rawUrl, key: rawKey };
}

export const isSupabaseConfigured = () => getSupabaseConfig() !== null;

export function supabaseHeaders(key: string, extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: key,
    "Content-Type": "application/json",
    ...extra,
  };
  // Opaque `sb_secret_...` keys must not be sent as JWT Bearer tokens.
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;
  return headers;
}

type PostgrestErrorBody = { code?: string; message?: string; hint?: string; details?: string };

async function readErrorBody(res: Response): Promise<{ code: string; message: string }> {
  const text = await res.text().catch(() => "");
  if (!text) return { code: "", message: `HTTP ${res.status}` };
  try {
    const data = JSON.parse(text) as PostgrestErrorBody;
    return {
      code: data.code ?? "",
      message: [data.message, data.hint, data.details].filter(Boolean).join(" — ") || `HTTP ${res.status}`,
    };
  } catch {
    return { code: "", message: text.slice(0, 200) };
  }
}

const isAuthFailure = (status: number, code: string) =>
  status === 401 || status === 403 || code === "42501" || code === "PGRST301";

const isSchemaMissing = (status: number, code: string, message: string) =>
  status === 404 ||
  code === "PGRST205" ||
  code === "PGRST202" ||
  code === "42P01" ||
  code === "42883" ||
  /could not find the (table|function)|does not exist/i.test(message);

export async function probeSupabaseSchema(override?: Partial<SupabaseConfig>): Promise<SupabaseProbeResult> {
  const config = getSupabaseConfig(override);
  if (!config) {
    return {
      configured: false,
      connected: false,
      schemaReady: false,
      status: "unconfigured",
      message: "Falta configurar SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.",
    };
  }

  try {
    const postsRes = await fetch(`${config.url}/rest/v1/social_posts?select=id&limit=1`, {
      method: "GET",
      headers: supabaseHeaders(config.key),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!postsRes.ok) {
      const err = await readErrorBody(postsRes);
      if (isAuthFailure(postsRes.status, err.code)) {
        return {
          configured: true,
          connected: false,
          schemaReady: false,
          status: "auth_error",
          message: "Chave do Supabase recusada. Use a Secret Key / service_role key (não a anon/publishable).",
        };
      }
      if (isSchemaMissing(postsRes.status, err.code, err.message)) {
        return {
          configured: true,
          connected: true,
          schemaReady: false,
          status: "schema_missing",
          message: "Conexão OK, mas faltam as tabelas social_posts / social_settings. Rode supabase/social_studio.sql no SQL Editor do Supabase.",
        };
      }
      return {
        configured: true,
        connected: false,
        schemaReady: false,
        status: "network_error",
        message: `Supabase respondeu ${postsRes.status}: ${err.message}`,
      };
    }

    const settingsRes = await fetch(`${config.url}/rest/v1/social_settings?select=id&limit=1`, {
      method: "GET",
      headers: supabaseHeaders(config.key),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!settingsRes.ok) {
      const err = await readErrorBody(settingsRes);
      if (isAuthFailure(settingsRes.status, err.code)) {
        return {
          configured: true,
          connected: false,
          schemaReady: false,
          status: "auth_error",
          message: "Sem permissão na tabela social_settings. Rode supabase/social_studio.sql completo (incluindo grant all ... to service_role).",
        };
      }
      if (isSchemaMissing(settingsRes.status, err.code, err.message)) {
        return {
          configured: true,
          connected: true,
          schemaReady: false,
          status: "schema_missing",
          message: "Falta a tabela social_settings no Supabase. Rode supabase/social_studio.sql no SQL Editor.",
        };
      }
      return {
        configured: true,
        connected: true,
        schemaReady: false,
        status: "network_error",
        message: `social_settings falhou (${settingsRes.status}): ${err.message}`,
      };
    }

    return {
      configured: true,
      connected: true,
      schemaReady: true,
      status: "ready",
      message: "Supabase conectado e tabelas social_posts + social_settings prontas.",
    };
  } catch {
    return {
      configured: true,
      connected: false,
      schemaReady: false,
      status: "network_error",
      message: "Não foi possível conectar ao Supabase. Confira SUPABASE_URL.",
    };
  }
}
