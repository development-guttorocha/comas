import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";
import { getRuntimeEnvSafe, type RuntimeEnv, platformKeySource } from "@/lib/admin/apiKeys";

export const GOOGLE_STATE_COOKIE = "comas_google_calendar_oauth";
export const CALENDAR_LIST_SCOPE = "https://www.googleapis.com/auth/calendar.calendarlist.readonly";
export const CALENDAR_EVENTS_SCOPE = "https://www.googleapis.com/auth/calendar.events";
export const CALENDAR_SCOPES = `${CALENDAR_LIST_SCOPE} ${CALENDAR_EVENTS_SCOPE}`;
const STATE_LIFETIME_MS = 10 * 60 * 1000;

export type GoogleConfig = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  tokenKey: Buffer;
};

/** Production origin Vercel exposes to every function, without protocol. */
export function productionOrigin(env: RuntimeEnv = process.env): string | null {
  const host = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return host && /^[a-z0-9.-]+$/i.test(host) ? `https://${host}` : null;
}

/**
 * Key that encrypts the stored refresh token. GOOGLE_CALENDAR_TOKEN_KEY wins; without it the key is derived
 * from the same secret that signs admin sessions, so the integration only needs the Google client ID and secret.
 */
function tokenKeyFrom(env: RuntimeEnv): Buffer | null {
  const rawKey = env.GOOGLE_CALENDAR_TOKEN_KEY?.trim() ?? "";
  if (rawKey) {
    if (!/^[A-Za-z0-9_-]{43}$/.test(rawKey)) return null;
    const key = Buffer.from(rawKey, "base64url");
    return key.length === 32 ? key : null;
  }
  const secret = [env.AUTH_SECRET, env.RESEND_API_KEY, env.SUPABASE_SERVICE_ROLE_KEY].map(value => value?.trim()).find(Boolean);
  return secret ? Buffer.from(hkdfSync("sha256", secret, "comas", "comas-google-calendar-token-v1", 32)) : null;
}

/** Names of the settings still missing, in the order Gutto has to fill them. */
export function missingGoogleSettings(env: RuntimeEnv = process.env): string[] {
  const missing: string[] = [];
  if (!env.GOOGLE_OAUTH_CLIENT_ID?.trim()) missing.push("GOOGLE_OAUTH_CLIENT_ID");
  if (!env.GOOGLE_OAUTH_CLIENT_SECRET?.trim()) missing.push("GOOGLE_OAUTH_CLIENT_SECRET");
  if (!env.GOOGLE_OAUTH_REDIRECT_URI?.trim() && !productionOrigin(env)) missing.push("GOOGLE_OAUTH_REDIRECT_URI");
  if (!tokenKeyFrom(env)) missing.push("GOOGLE_CALENDAR_TOKEN_KEY");
  return missing;
}

/** https origin, or http on localhost; anything else is not used to build a return address. */
function usableOrigin(origin: string | undefined): string | null {
  if (!origin) return null;
  try {
    const url = new URL(origin);
    const local = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
    return url.protocol === "https:" || local ? url.origin : null;
  } catch {
    return null;
  }
}

/**
 * With `requestOrigin` the return address is this same host's callback, so Google connects from every address
 * of the app (comas-sepia, dotcomas...). Google itself only accepts the URIs registered in the OAuth client.
 * Without it (token refresh, status) GOOGLE_OAUTH_REDIRECT_URI or the production domain is used.
 */
export function getGoogleConfig(env: RuntimeEnv = process.env, requestOrigin?: string): GoogleConfig | null {
  const clientId = env.GOOGLE_OAUTH_CLIENT_ID?.trim() ?? "";
  const clientSecret = env.GOOGLE_OAUTH_CLIENT_SECRET?.trim() ?? "";
  const origin = productionOrigin(env);
  const fromRequest = usableOrigin(requestOrigin);
  const redirectUri = fromRequest
    ? `${fromRequest}/api/social/google/callback`
    : env.GOOGLE_OAUTH_REDIRECT_URI?.trim() || (origin ? `${origin}/api/social/google/callback` : "");
  let url: URL;
  try { url = new URL(redirectUri); } catch { return null; }
  const local = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
  if (!clientId || !clientSecret || !(url.protocol === "https:" || local)
    || url.pathname !== "/api/social/google/callback" || url.search || url.hash) return null;
  const tokenKey = tokenKeyFrom(env);
  if (!tokenKey) return null;
  return { clientId, clientSecret, redirectUri: url.toString(), tokenKey };
}

/** Reads keys saved in Conexões (/admin/chaves) before the environment, like the AI routes do. */
export async function loadGoogleConfig(requestOrigin?: string): Promise<GoogleConfig | null> {
  return getGoogleConfig(await getRuntimeEnvSafe(), requestOrigin);
}

function sign(value: string, email: string, key: Buffer): string {
  return createHmac("sha256", key).update(`comas-google-calendar:${email}:${value}`).digest("base64url");
}

export function createOAuthState(email: string, key: Buffer, now = Date.now()) {
  const nonce = randomBytes(24).toString("base64url");
  const value = `${nonce}.${now + STATE_LIFETIME_MS}`;
  return { state: nonce, cookie: `${value}.${sign(value, email, key)}` };
}

export function verifyOAuthState(state: string | null, cookie: string | undefined, email: string, key: Buffer, now = Date.now()): boolean {
  if (!state || !cookie || !/^[A-Za-z0-9_-]{32}\.\d{13}\.[A-Za-z0-9_-]{43}$/.test(cookie)) return false;
  const [nonce, expires, signature] = cookie.split(".");
  if (state !== nonce || Number(expires) <= now || Number(expires) > now + STATE_LIFETIME_MS) return false;
  const expected = Buffer.from(sign(`${nonce}.${expires}`, email, key));
  const received = Buffer.from(signature);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export function authorizationUrl(config: GoogleConfig, state: string): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: CALENDAR_SCOPES,
    access_type: "offline",
    prompt: "consent",
    state,
  }).toString();
  return url.toString();
}

export function encryptRefreshToken(token: string, owner: string, key: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(owner));
  const body = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return `${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${body.toString("base64url")}`;
}

/** A token that no longer decrypts (key rotated or record damaged) asks for a new consent instead of failing. */
export function decryptRefreshToken(encrypted: string, owner: string, key: Buffer): string {
  const [iv, tag, body] = encrypted.split(".");
  if (!iv || !tag || !body) throw new GoogleTokenError("invalid");
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
    decipher.setAAD(Buffer.from(owner));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    throw new GoogleTokenError("invalid");
  }
}

type TokenPayload = { access_token?: unknown; refresh_token?: unknown; scope?: unknown };

export class GoogleTokenError extends Error {
  /** `reason` is Google's own error code (invalid_client, invalid_grant, redirect_uri_mismatch...) when it sent one. */
  constructor(readonly kind: "invalid" | "unavailable", readonly reason?: string) {
    super(kind === "invalid" ? "Conexão Google expirada. Conecte novamente." : "Google temporariamente indisponível.");
  }
}

export class GoogleScopeError extends Error {
  constructor(message = "A autorização não incluiu permissão para ler e criar eventos no calendário.") {
    super(message);
  }
}

/** Google's `error` field from a failed token response, never the description or anything secret. */
export async function googleErrorCode(response: Response): Promise<string | undefined> {
  const body = await response.json().catch(() => null) as { error?: unknown } | null;
  return typeof body?.error === "string" && /^[a-z_]{1,64}$/.test(body.error) ? body.error : undefined;
}

/** Status shown on /admin/integracoes/google for a refused code exchange. */
export function tokenErrorStatus(reason: string | undefined): string {
  if (reason === "invalid_client" || reason === "unauthorized_client") return "cliente";
  if (reason === "redirect_uri_mismatch") return "uri";
  if (reason === "invalid_grant") return "codigo";
  if (reason === "sem_refresh_token") return "refresh";
  return "token";
}

/**
 * Safe description of the OAuth client in use, for logs and the error message: where each value came from,
 * the start of the client ID (its project number, public anyway) and the shape of the secret, never the secret.
 */
export function describeGoogleClient(config: Pick<GoogleConfig, "clientId" | "clientSecret">) {
  const secret = config.clientSecret;
  return {
    clientId: config.clientId.length > 16 ? `${config.clientId.slice(0, 12)}…` : "curto demais",
    idFrom: platformKeySource("GOOGLE_OAUTH_CLIENT_ID"),
    secretFrom: platformKeySource("GOOGLE_OAUTH_CLIENT_SECRET"),
    secretShape: `${secret.startsWith("GOCSPX-") ? "GOCSPX-" : "sem prefixo GOCSPX-"}, ${secret.length} caracteres`,
    sameValue: config.clientId === secret,
  };
}

async function tokenRequest(config: GoogleConfig, fields: Record<string, string>): Promise<TokenPayload> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, ...fields }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => { throw new GoogleTokenError("unavailable"); });
  if (!response.ok) {
    const reason = await googleErrorCode(response);
    console.warn(`[google] token endpoint ${response.status} (${fields.grant_type}): ${reason ?? "sem código"}`,
      reason === "invalid_client" ? describeGoogleClient(config) : "");
    throw new GoogleTokenError(response.status >= 500 || response.status === 429 ? "unavailable" : "invalid", reason);
  }
  return await response.json() as TokenPayload;
}

export async function exchangeCode(config: GoogleConfig, code: string) {
  const result = await tokenRequest(config, { code, redirect_uri: config.redirectUri, grant_type: "authorization_code" });
  if (typeof result.access_token !== "string" || !result.access_token
    || typeof result.refresh_token !== "string" || !result.refresh_token) {
    console.warn("[google] troca de código sem access_token ou refresh_token");
    throw new GoogleTokenError("invalid", "sem_refresh_token");
  }
  const grantedScopes = typeof result.scope === "string" ? result.scope.split(/\s+/).filter(Boolean) : [];
  const hasListScope = grantedScopes.some(scope =>
    scope === CALENDAR_LIST_SCOPE
    || scope === "https://www.googleapis.com/auth/calendar.readonly"
    || scope === "https://www.googleapis.com/auth/calendar",
  );
  const hasEventsScope = grantedScopes.some(scope =>
    scope === CALENDAR_EVENTS_SCOPE
    || scope === "https://www.googleapis.com/auth/calendar",
  );
  if (!hasListScope || !hasEventsScope) {
    throw new GoogleScopeError();
  }
  return { accessToken: result.access_token, refreshToken: result.refresh_token };
}

export async function refreshAccessToken(config: GoogleConfig, refreshToken: string): Promise<string> {
  const result = await tokenRequest(config, { refresh_token: refreshToken, grant_type: "refresh_token" });
  if (typeof result.access_token !== "string" || !result.access_token) throw new GoogleTokenError("invalid");
  return result.access_token;
}

export async function revokeRefreshToken(token: string): Promise<boolean> {
  try {
    const response = await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }), signal: AbortSignal.timeout(8_000), cache: "no-store",
    });
    return response.ok;
  } catch { return false; }
}
