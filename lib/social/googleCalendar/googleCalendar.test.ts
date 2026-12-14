import assert from "node:assert/strict";
import test from "node:test";
import { listCalendarEvents, listWritableCalendars } from "./client";
import {
  authorizationUrl, CALENDAR_EVENTS_SCOPE, CALENDAR_LIST_SCOPE, CALENDAR_SCOPES, createOAuthState, decryptRefreshToken,
  encryptRefreshToken, exchangeCode, getGoogleConfig, googleErrorCode, tokenErrorStatus, GoogleScopeError, GoogleTokenError, missingGoogleSettings, refreshAccessToken, verifyOAuthState,
  type GoogleConfig,
} from "./oauth";
import {
  deleteGoogleConnection,
  deleteGoogleEventLink,
  getGoogleConnection,
  saveGoogleConnection,
  selectGoogleCalendar,
  setGoogleEventLink,
} from "./store";

const key = Buffer.alloc(32, 7);
const config: GoogleConfig = {
  clientId: "test-client",
  clientSecret: "test-secret",
  redirectUri: "https://comas.example/api/social/google/callback",
  tokenKey: key,
};

test("OAuth state binds browser, owner, and ten-minute expiry", () => {
  const now = 1_800_000_000_000;
  const { state, cookie } = createOAuthState("autora@example.com", key, now);
  assert.equal(verifyOAuthState(state, cookie, "autora@example.com", key, now + 599_999), true);
  assert.equal(verifyOAuthState(state, cookie, "outro@example.com", key, now), false);
  assert.equal(verifyOAuthState(state, cookie, "autora@example.com", key, now + 600_000), false);
  assert.equal(verifyOAuthState("outro", cookie, "autora@example.com", key, now), false);
  const url = new URL(authorizationUrl(config, state));
  assert.equal(url.origin, "https://accounts.google.com");
  assert.equal(url.searchParams.get("access_type"), "offline");
  assert.equal(url.searchParams.get("scope"), CALENDAR_SCOPES);
  assert.equal(url.searchParams.get("state"), state);
});

test("refresh token is encrypted for its Comas owner", () => {
  const ciphertext = encryptRefreshToken("refresh-value", "autora@example.com", key);
  assert.doesNotMatch(ciphertext, /refresh-value/);
  assert.equal(decryptRefreshToken(ciphertext, "autora@example.com", key), "refresh-value");
  assert.throws(() => decryptRefreshToken(ciphertext, "outro@example.com", key));
  const pieces = ciphertext.split(".");
  pieces[1] = (pieces[1][0] === "A" ? "B" : "A") + pieces[1].slice(1);
  assert.throws(() => decryptRefreshToken(pieces.join("."), "autora@example.com", key));
});

test("calendar list exposes only writable choices and handles pagination", async () => {
  const original = globalThis.fetch;
  const calls: URL[] = [];
  globalThis.fetch = async input => {
    const url = new URL(String(input));
    calls.push(url);
    return Response.json(calls.length === 1
      ? { items: [{ id: "primary@example.com", summary: "Principal", accessRole: "owner", primary: true }, { id: "read-only", accessRole: "reader" }], nextPageToken: "page-2" }
      : { items: [{ id: "team@example.com", summary: "Equipe", accessRole: "writer", timeZone: "America/Sao_Paulo" }] });
  };
  try {
    const calendars = await listWritableCalendars("fake-access-token");
    assert.deepEqual(calendars.map(item => item.id), ["primary@example.com", "team@example.com"]);
    assert.equal(calendars[0].primary, true);
    assert.equal(calls[1].searchParams.get("pageToken"), "page-2");
  } finally { globalThis.fetch = original; }
});

test("invalid refresh and Google outage have distinct safe states", async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response("invalid_grant", { status: 400 });
    await assert.rejects(refreshAccessToken(config, "invalid"), error => error instanceof GoogleTokenError && error.kind === "invalid");
    globalThis.fetch = async () => { throw new Error("socket details must stay private"); };
    await assert.rejects(refreshAccessToken(config, "offline"), error => error instanceof GoogleTokenError && error.kind === "unavailable");
  } finally { globalThis.fetch = original; }
});

test("Google configuration rejects missing or malformed server credentials", () => {
  const names = ["GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET", "GOOGLE_OAUTH_REDIRECT_URI", "GOOGLE_CALENDAR_TOKEN_KEY"] as const;
  const previous = names.map(name => process.env[name]);
  try {
    process.env.GOOGLE_OAUTH_CLIENT_ID = "client";
    process.env.GOOGLE_OAUTH_CLIENT_SECRET = "secret";
    process.env.GOOGLE_OAUTH_REDIRECT_URI = "https://comas.example/api/social/google/callback";
    process.env.GOOGLE_CALENDAR_TOKEN_KEY = key.toString("base64url");
    assert.equal(getGoogleConfig()?.clientId, "client");
    process.env.GOOGLE_OAUTH_REDIRECT_URI = "https://comas.example/other";
    assert.equal(getGoogleConfig(), null);
    process.env.GOOGLE_OAUTH_REDIRECT_URI = "https://comas.example/api/social/google/callback";
    process.env.GOOGLE_CALENDAR_TOKEN_KEY = "short";
    assert.equal(getGoogleConfig(), null);
  } finally {
    names.forEach((name, index) => {
      if (previous[index] === undefined) delete process.env[name];
      else process.env[name] = previous[index];
    });
  }
});

test("connection storage scopes reads, changes and deletion to the signed owner", async () => {
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const previousFetch = globalThis.fetch;
  const calls: { owner: string | null; method: string }[] = [];
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    calls.push({ owner: url.searchParams.get("owner_email"), method: init?.method ?? "GET" });
    return Response.json(init?.method === "PATCH" ? [{ owner_email: "autora@example.com" }] : []);
  };
  try {
    await getGoogleConnection("autora@example.com");
    await selectGoogleCalendar("autora@example.com", "calendar@example.com", "Editorial");
    await deleteGoogleConnection("autora@example.com");
    assert.deepEqual(calls, [
      { owner: "eq.autora@example.com", method: "GET" },
      { owner: "eq.autora@example.com", method: "PATCH" },
      { owner: "eq.autora@example.com", method: "DELETE" },
    ]);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousUrl === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = previousKey;
  }
});

test("client ID and secret are enough on Vercel: return URI and token key come from the deployment", () => {
  const env = {
    GOOGLE_OAUTH_CLIENT_ID: "id", GOOGLE_OAUTH_CLIENT_SECRET: "secret",
    VERCEL_PROJECT_PRODUCTION_URL: "comas.example", RESEND_API_KEY: "re_session_secret",
  } as unknown as NodeJS.ProcessEnv;
  const derived = getGoogleConfig(env);
  assert.ok(derived);
  assert.equal(derived.redirectUri, "https://comas.example/api/social/google/callback");
  assert.equal(derived.tokenKey.length, 32);
  assert.deepEqual(getGoogleConfig(env)?.tokenKey, derived.tokenKey);
  assert.deepEqual(missingGoogleSettings(env), []);
  assert.deepEqual(missingGoogleSettings({ RESEND_API_KEY: "x" } as unknown as NodeJS.ProcessEnv),
    ["GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET", "GOOGLE_OAUTH_REDIRECT_URI"]);
  assert.equal(getGoogleConfig({ ...env, GOOGLE_CALENDAR_TOKEN_KEY: "short" }), null);
});

test("the return URI follows the address the connection starts from", () => {
  const env = {
    GOOGLE_OAUTH_CLIENT_ID: "id", GOOGLE_OAUTH_CLIENT_SECRET: "secret", RESEND_API_KEY: "re_session_secret",
    GOOGLE_OAUTH_REDIRECT_URI: "https://comas-sepia.vercel.app/api/social/google/callback",
  } as unknown as NodeJS.ProcessEnv;
  assert.equal(getGoogleConfig(env)?.redirectUri, "https://comas-sepia.vercel.app/api/social/google/callback");
  assert.equal(getGoogleConfig(env, "https://dotcomas.vercel.app")?.redirectUri, "https://dotcomas.vercel.app/api/social/google/callback");
  assert.equal(getGoogleConfig(env, "http://localhost:3000")?.redirectUri, "http://localhost:3000/api/social/google/callback");
  // A plain http host is never used as the return address.
  assert.equal(getGoogleConfig(env, "http://evil.example")?.redirectUri, "https://comas-sepia.vercel.app/api/social/google/callback");
});

test("a token encrypted with another key asks for a new consent", () => {
  const sealed = encryptRefreshToken("refresh", "autora@example.com", key);
  assert.throws(() => decryptRefreshToken(sealed, "autora@example.com", Buffer.alloc(32, 9)),
    (error: unknown) => error instanceof GoogleTokenError && error.kind === "invalid");
});

test("exchangeCode enforces calendar list and events scopes and distinguishes missing tokens", async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => Response.json({
      access_token: "access",
      refresh_token: "refresh",
      scope: CALENDAR_LIST_SCOPE,
    });
    await assert.rejects(exchangeCode(config, "auth-code"), error => error instanceof GoogleScopeError);

    globalThis.fetch = async () => Response.json({
      access_token: "access",
      scope: `${CALENDAR_LIST_SCOPE} ${CALENDAR_EVENTS_SCOPE}`,
    });
    await assert.rejects(
      exchangeCode(config, "auth-code"),
      error => error instanceof GoogleTokenError && error.kind === "invalid",
    );

    globalThis.fetch = async () => Response.json({
      access_token: "access",
      refresh_token: "refresh",
      scope: "https://www.googleapis.com/auth/calendar",
    });
    const tokens = await exchangeCode(config, "auth-code");
    assert.deepEqual(tokens, { accessToken: "access", refreshToken: "refresh" });
  } finally {
    globalThis.fetch = original;
  }
});

test("rate limits and Google API network failures resolve to unavailable errors", async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response("rate_limit", { status: 429 });
    await assert.rejects(
      refreshAccessToken(config, "refresh"),
      error => error instanceof GoogleTokenError && error.kind === "unavailable",
    );

    globalThis.fetch = async () => { throw new Error("network reset"); };
    await assert.rejects(
      listWritableCalendars("access"),
      error => error instanceof GoogleTokenError && error.kind === "unavailable",
    );
    await assert.rejects(
      listCalendarEvents("access", "primary", "2026-12-01", "2026-12-31"),
      error => error instanceof GoogleTokenError && error.kind === "unavailable",
    );
  } finally {
    globalThis.fetch = original;
  }
});

test("saveGoogleConnection persists pre-selected or preserved calendar fields", async () => {
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const previousFetch = globalThis.fetch;
  let capturedBody: Record<string, unknown> | null = null;
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
  globalThis.fetch = async (_input, init) => {
    capturedBody = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    return Response.json([capturedBody]);
  };
  try {
    await saveGoogleConnection("autora@example.com", "enc-token", "autora@gmail.com", {
      id: "cal-1",
      name: "Pautas",
    });
    const body = capturedBody as Record<string, unknown> | null;
    assert.equal(body?.calendar_id, "cal-1");
    assert.equal(body?.calendar_name, "Pautas");
  } finally {
    globalThis.fetch = previousFetch;
    if (previousUrl === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = previousKey;
  }
});

test("setGoogleEventLink and deleteGoogleEventLink abort without overwriting links on transient read failure", async () => {
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const previousFetch = globalThis.fetch;
  const methods: string[] = [];
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
  globalThis.fetch = async (_input, init) => {
    const method = init?.method ?? "GET";
    methods.push(method);
    return new Response("Service Unavailable", { status: 503 });
  };

  try {
    await assert.rejects(
      setGoogleEventLink("default", {
        postId: "post-1",
        eventId: "ev-1",
        calendarId: "primary",
        date: "2026-12-20",
        syncedAt: "2026-12-10T20:00:00.000Z",
      }),
    );
    await assert.rejects(deleteGoogleEventLink("default", "post-1"));
    assert.deepEqual(methods, ["GET", "GET"]);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousUrl === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = previousKey;
  }
});

test("a troca recusada guarda o código de erro do Google e vira uma mensagem específica", async () => {
  assert.equal(await googleErrorCode(new Response(JSON.stringify({ error: "invalid_client", error_description: "x" }), { status: 401 })), "invalid_client");
  assert.equal(await googleErrorCode(new Response("<html>", { status: 400 })), undefined);
  assert.equal(await googleErrorCode(new Response(JSON.stringify({ error: "<script>" }), { status: 400 })), undefined);
  assert.equal(tokenErrorStatus("invalid_client"), "cliente");
  assert.equal(tokenErrorStatus("redirect_uri_mismatch"), "uri");
  assert.equal(tokenErrorStatus("invalid_grant"), "codigo");
  assert.equal(tokenErrorStatus("sem_refresh_token"), "refresh");
  assert.equal(tokenErrorStatus(undefined), "token");
});
