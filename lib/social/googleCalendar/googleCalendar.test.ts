import assert from "node:assert/strict";
import test from "node:test";
import { listWritableCalendars } from "./client";
import {
  authorizationUrl, CALENDAR_LIST_SCOPE, createOAuthState, decryptRefreshToken,
  encryptRefreshToken, getGoogleConfig, GoogleTokenError, refreshAccessToken, verifyOAuthState,
  type GoogleConfig,
} from "./oauth";
import { deleteGoogleConnection, getGoogleConnection, selectGoogleCalendar } from "./store";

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
  assert.equal(url.searchParams.get("scope"), CALENDAR_LIST_SCOPE);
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
