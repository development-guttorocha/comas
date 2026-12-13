import { randomUUID } from "node:crypto";
import { getRuntimeEnvSafe, type RuntimeEnv } from "@/lib/admin/apiKeys";
import { getSocialSession } from "@/lib/social/auth";
import { getSupabaseConfig } from "@/lib/supabase";
import { assertWorkspaceId, DEFAULT_WORKSPACE_ID } from "@/lib/workspaces/scope";
import { IntegrationError, OBJECT_ID, OPERATION_ID } from "./contracts";
import { ZernioRestProvider } from "./provider";
import { SupabaseScheduleStore } from "./store";

/** Reads the Zernio settings. Without ZERNIO_PROFILE_ID the profile is found later from the key (see loadZernioConfig). */
export function readZernioEnv(env: RuntimeEnv = process.env) {
  const key = env.ZERNIO_API_KEY?.trim();
  if (!key) return null;
  const rawProfile = env.ZERNIO_PROFILE_ID?.trim();
  const accountId = env.ZERNIO_INSTAGRAM_ACCOUNT_ID?.trim();
  const host = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  const rawOrigin = env.ZERNIO_APP_ORIGIN?.trim() || (host && /^[a-z0-9.-]+$/i.test(host) ? `https://${host}` : "");
  const origin = rawOrigin && URL.canParse(rawOrigin) ? new URL(rawOrigin) : null;
  return {
    key,
    profileId: rawProfile && OBJECT_ID.test(rawProfile) ? rawProfile : null,
    invalidProfileId: Boolean(rawProfile && !OBJECT_ID.test(rawProfile)),
    accountId: accountId && OBJECT_ID.test(accountId) ? accountId : null,
    origin: origin && origin.protocol === "https:" && rawOrigin === origin.origin ? origin.origin : null,
    connectEnabled: env.ZERNIO_CONNECT_ENABLED === "true",
    schedulingEnabled: env.ZERNIO_SCHEDULING_ENABLED === "true",
  };
}

export type ZernioConfig = {
  /** The workspace whose Zernio key this is; its schedules only reach that workspace's posts. */
  workspaceId?: string;
  key: string;
  profileId: string;
  accountId: string | null;
  origin: string | null;
  connectEnabled: boolean;
  schedulingEnabled: boolean;
};

const discoveredProfiles = new Map<string, string>();

/**
 * Switches of the deploy, set once in Vercel: the public origin and whether connecting and scheduling are allowed.
 * Every workspace follows them; the key, the profile and the Instagram account are each workspace's own.
 */
const DEPLOY_SWITCHES = ["ZERNIO_APP_ORIGIN", "ZERNIO_CONNECT_ENABLED", "ZERNIO_SCHEDULING_ENABLED", "VERCEL_PROJECT_PRODUCTION_URL"];

async function zernioEnvFor(workspaceId: string): Promise<RuntimeEnv> {
  const env = await getRuntimeEnvSafe(workspaceId);
  if (workspaceId === DEFAULT_WORKSPACE_ID) return env;
  const deploy = await getRuntimeEnvSafe(DEFAULT_WORKSPACE_ID);
  const merged: Record<string, string | undefined> = { ...env };
  for (const name of DEPLOY_SWITCHES) merged[name] = deploy[name];
  return merged;
}

/**
 * Settings for a request: keys saved in Conexões are loaded first, and when ZERNIO_PROFILE_ID is absent the
 * workspace's default profile is asked from Zernio with the key, so the key alone is enough to connect.
 */
export async function loadZernioConfig(
  workspaceId: string,
  fetcher: typeof fetch = fetch,
): Promise<ZernioConfig | null> {
  const ws = assertWorkspaceId(workspaceId);
  const env = readZernioEnv(await zernioEnvFor(ws));
  if (!env) return null;
  if (env.invalidProfileId) throw new IntegrationError("invalid_profile_id", 503);
  let profileId = env.profileId ?? discoveredProfiles.get(env.key) ?? null;
  if (!profileId) {
    profileId = await new ZernioRestProvider(env.key, "", fetcher).defaultProfileId();
    discoveredProfiles.set(env.key, profileId);
  }
  const { invalidProfileId: _ignored, ...rest } = env;
  return { ...rest, profileId, workspaceId: ws };
}

export const NO_STORE = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

/** The integration is managed by the owners of the session's workspace, with that workspace's Zernio key. */
export async function requireZernioOwner(): Promise<{ email: string; workspaceId: string }> {
  const session = await getSocialSession();
  if (!session.authenticated || !session.email || !session.workspace) {
    throw new IntegrationError("authentication_required", 401);
  }
  if (session.role !== "owner") throw new IntegrationError("owner_required", 403);
  return { email: session.email, workspaceId: session.workspace.id };
}

export async function requireConfig(workspaceId: string) {
  const config = await loadZernioConfig(workspaceId);
  if (!config) throw new IntegrationError("integration_unconfigured", 503);
  return config;
}

export function matchesConfiguredHost(request: Request, origin: string | null): origin is string {
  return origin !== null &&
    (request.headers.get("host") ?? new URL(request.url).host) === new URL(origin).host;
}

export function requireSameOrigin(request: Request, config: ZernioConfig) {
  if (!matchesConfiguredHost(request, config.origin) || request.headers.get("origin") !== config.origin) {
    throw new IntegrationError("invalid_origin", 403);
  }
}

export async function boundedBody(request: Request, limit: number): Promise<Buffer> {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > limit) throw new IntegrationError("payload_too_large", 413);
  const reader = request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (reader) {
    for (;;) {
      const result = await reader.read();
      if (result.done) break;
      size += result.value.length;
      if (size > limit) {
        await reader.cancel().catch(() => {});
        throw new IntegrationError("payload_too_large", 413);
      }
      chunks.push(result.value);
    }
  }
  return Buffer.concat(chunks, size);
}

export function createProvider(config: ZernioConfig) {
  return new ZernioRestProvider(config.key, config.profileId);
}

export function createStore(config: Pick<ZernioConfig, "profileId" | "workspaceId">) {
  const supabase = getSupabaseConfig();
  if (!supabase) throw new IntegrationError("schedule_storage_unavailable", 503);
  return new SupabaseScheduleStore(supabase, config.profileId, fetch, config.workspaceId ?? DEFAULT_WORKSPACE_ID);
}

export function operationId(id: string) {
  if (!OPERATION_ID.test(id)) throw new IntegrationError("invalid_schedule_id");
  return id;
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: NO_STORE });
}

export function reportError(operation: string, failure: unknown): Response {
  const error = failure instanceof IntegrationError ? failure : new IntegrationError("integration_error", 500);
  const requestId = randomUUID();
  if (error.status >= 500 || error.status === 402 || error.status === 429) {
    console.warn("[zernio]", { operation, requestId, code: error.code, status: error.status });
  }
  return Response.json({ error: error.code, requestId }, {
    status: error.status,
    headers: { ...NO_STORE, ...(error.retryAfter !== undefined ? { "Retry-After": String(error.retryAfter) } : {}) },
  });
}

/** The configured account, or the only connected Instagram account when ZERNIO_INSTAGRAM_ACCOUNT_ID is unset. */
export function effectiveAccountId(config: ZernioConfig, accounts: { id: string }[]) {
  if (config.accountId) return accounts.some(account => account.id === config.accountId) ? config.accountId : null;
  return accounts.length === 1 ? accounts[0].id : null;
}

export async function connectionStatus(config: ZernioConfig | null) {
  if (!config) return {
    state: "unconfigured" as const, accounts: [], canConnect: false, canSchedule: false,
    connectEnabled: false, schedulingEnabled: false, originConfigured: false, accountId: null,
  };
  const accounts = await createProvider(config).listAccounts();
  const accountId = effectiveAccountId(config, accounts);
  return {
    state: accounts.length ? "connected" as const : "disconnected" as const,
    accounts,
    accountId,
    connectEnabled: config.connectEnabled,
    schedulingEnabled: config.schedulingEnabled,
    originConfigured: Boolean(config.origin),
    canConnect: Boolean(config.origin && config.connectEnabled && accounts.length === 0),
    canSchedule: Boolean(config.origin && config.schedulingEnabled && accountId),
  };
}
