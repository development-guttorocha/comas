import { randomUUID } from "node:crypto";
import { getSocialSession, isEnvAllowedEmail } from "@/lib/social/auth";
import { getSupabaseConfig } from "@/lib/supabase";
import { IntegrationError, OBJECT_ID, OPERATION_ID } from "./contracts";
import { ZernioRestProvider } from "./provider";
import { SupabaseScheduleStore } from "./store";

export function getZernioConfig() {
  const key = process.env.ZERNIO_API_KEY?.trim();
  const profileId = process.env.ZERNIO_PROFILE_ID?.trim();
  if (!key || !profileId || !OBJECT_ID.test(profileId)) return null;
  const accountId = process.env.ZERNIO_INSTAGRAM_ACCOUNT_ID?.trim();
  const rawOrigin = process.env.ZERNIO_APP_ORIGIN?.trim();
  const origin = rawOrigin && URL.canParse(rawOrigin) ? new URL(rawOrigin) : null;
  return {
    key, profileId,
    accountId: accountId && OBJECT_ID.test(accountId) ? accountId : null,
    origin: origin && origin.protocol === "https:" && rawOrigin === origin.origin ? origin.origin : null,
    connectEnabled: process.env.ZERNIO_CONNECT_ENABLED === "true",
    schedulingEnabled: process.env.ZERNIO_SCHEDULING_ENABLED === "true",
  };
}

export type ZernioConfig = NonNullable<ReturnType<typeof getZernioConfig>>;
export const NO_STORE = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

export async function requireZernioOwner() {
  const session = await getSocialSession();
  if (!session.authenticated || !session.email) throw new IntegrationError("authentication_required", 401);
  if (!isEnvAllowedEmail(session.email)) throw new IntegrationError("owner_required", 403);
  return session.email;
}

export function requireConfig() {
  const config = getZernioConfig();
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

export function createStore(profileId: string) {
  const supabase = getSupabaseConfig();
  if (!supabase) throw new IntegrationError("schedule_storage_unavailable", 503);
  return new SupabaseScheduleStore(supabase, profileId);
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

export async function connectionStatus(config: ZernioConfig | null) {
  if (!config) return {
    state: "unconfigured" as const, accounts: [], canConnect: false, canSchedule: false,
  };
  const accounts = await createProvider(config).listAccounts();
  return {
    state: accounts.length ? "connected" as const : "disconnected" as const,
    accounts,
    canConnect: Boolean(config.origin && config.connectEnabled && accounts.length === 0),
    canSchedule: Boolean(config.origin && config.schedulingEnabled &&
      accounts.some(account => account.id === config.accountId)),
  };
}
