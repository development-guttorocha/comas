import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getRuntimeEnvSafe, type RuntimeEnv } from "@/lib/admin/apiKeys";
import { DEFAULT_WORKSPACE_ID } from "@/lib/workspaces/scope";
import { googleErrorCode } from "@/lib/social/googleCalendar/oauth";

/**
 * "Entrar com Google": the same OAuth client as the Calendar integration, asking only for the e-mail
 * (openid email). The return address is this host's /api/auth/google/callback, so it works on every address
 * of the app that is registered in the Google client.
 */
export const GOOGLE_LOGIN_STATE_COOKIE = "comas_google_login";
export const GOOGLE_LOGIN_CALLBACK_PATH = "/api/auth/google/callback";
const STATE_LIFETIME_MS = 10 * 60 * 1000;

export type GoogleLoginConfig = { clientId: string; clientSecret: string; redirectUri: string; stateKey: string };

function usableOrigin(origin: string): string | null {
  try {
    const url = new URL(origin);
    const local = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
    return url.protocol === "https:" || local ? url.origin : null;
  } catch {
    return null;
  }
}

export function getGoogleLoginConfig(env: RuntimeEnv, requestOrigin: string): GoogleLoginConfig | null {
  const clientId = env.GOOGLE_OAUTH_CLIENT_ID?.trim() ?? "";
  const clientSecret = env.GOOGLE_OAUTH_CLIENT_SECRET?.trim() ?? "";
  const stateKey = [env.AUTH_SECRET, env.RESEND_API_KEY, env.SUPABASE_SERVICE_ROLE_KEY].map(v => v?.trim() ?? "").find(Boolean) ?? "";
  const origin = usableOrigin(requestOrigin);
  if (!clientId || !clientSecret || !stateKey || !origin) return null;
  return { clientId, clientSecret, redirectUri: `${origin}${GOOGLE_LOGIN_CALLBACK_PATH}`, stateKey };
}

/** The platform's Google client (the default workspace's keys: nobody is signed in yet). */
export async function loadGoogleLoginConfig(requestOrigin: string): Promise<GoogleLoginConfig | null> {
  return getGoogleLoginConfig({ ...process.env, ...(await getRuntimeEnvSafe(DEFAULT_WORKSPACE_ID)) }, requestOrigin);
}

function sign(value: string, key: string): string {
  return createHmac("sha256", key).update(`comas-google-login:${value}`).digest("base64url");
}

/** State for the round trip: the nonce goes to Google, the signed nonce + expiry + next path stay in a cookie. */
export function createLoginState(nextPath: string, key: string, now = Date.now()) {
  const nonce = randomBytes(24).toString("base64url");
  const next = Buffer.from(nextPath, "utf8").toString("base64url");
  const value = `${nonce}.${now + STATE_LIFETIME_MS}.${next}`;
  return { state: nonce, cookie: `${value}.${sign(value, key)}` };
}

/** The next path saved at the start, or null when the state does not match, expired or was tampered with. */
export function verifyLoginState(state: string | null, cookie: string | undefined, key: string, now = Date.now()): string | null {
  if (!state || !cookie) return null;
  const parts = cookie.split(".");
  if (parts.length !== 4) return null;
  const [nonce, expires, next, signature] = parts as [string, string, string, string];
  if (nonce !== state || !/^\d{13}$/.test(expires)) return null;
  const exp = Number(expires);
  if (exp <= now || exp > now + STATE_LIFETIME_MS) return null;
  const expected = Buffer.from(sign(`${nonce}.${expires}.${next}`, key));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
  return Buffer.from(next, "base64url").toString("utf8");
}

export function loginAuthorizationUrl(config: GoogleLoginConfig, state: string): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: "openid email",
    prompt: "select_account",
    state,
  }).toString();
  return url.toString();
}

export class GoogleLoginError extends Error {}

type IdTokenClaims = { iss?: unknown; aud?: unknown; exp?: unknown; email?: unknown; email_verified?: unknown };

/**
 * Reads the e-mail from the ID token. The token comes straight from Google's token endpoint over TLS in
 * exchange for our client secret, so its claims are checked (issuer, audience, expiry, verified e-mail)
 * without fetching Google's signing keys.
 */
export function emailFromIdToken(idToken: string, clientId: string, now = Date.now()): string {
  const payload = idToken.split(".")[1];
  if (!payload) throw new GoogleLoginError("Resposta do Google inválida.");
  let claims: IdTokenClaims;
  try {
    claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as IdTokenClaims;
  } catch {
    throw new GoogleLoginError("Resposta do Google inválida.");
  }
  if (claims.iss !== "https://accounts.google.com" && claims.iss !== "accounts.google.com") {
    throw new GoogleLoginError("Resposta do Google inválida.");
  }
  if (claims.aud !== clientId) throw new GoogleLoginError("Resposta do Google inválida.");
  if (typeof claims.exp !== "number" || claims.exp * 1000 < now) throw new GoogleLoginError("Login do Google expirou. Tente de novo.");
  if (typeof claims.email !== "string" || !claims.email) throw new GoogleLoginError("O Google não informou o e-mail.");
  if (claims.email_verified !== true && claims.email_verified !== "true") {
    throw new GoogleLoginError("Este e-mail ainda não foi confirmado no Google.");
  }
  return claims.email.trim().toLowerCase();
}

export async function exchangeLoginCode(config: GoogleLoginConfig, code: string, fetcher: typeof fetch = fetch): Promise<string> {
  const response = await fetcher("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code,
      redirect_uri: config.redirectUri,
      grant_type: "authorization_code",
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!response?.ok) {
    const reason = response ? await googleErrorCode(response) : "sem resposta";
    console.warn(`[google login] token endpoint ${response?.status ?? "-"}: ${reason ?? "sem código"}`);
    throw new GoogleLoginError("Não foi possível confirmar o login com o Google.");
  }
  const body = (await response.json().catch(() => ({}))) as { id_token?: unknown };
  if (typeof body.id_token !== "string") throw new GoogleLoginError("Resposta do Google inválida.");
  return emailFromIdToken(body.id_token, config.clientId);
}
