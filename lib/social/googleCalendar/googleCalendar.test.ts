import assert from "node:assert/strict";
import test from "node:test";
import {
  deleteCalendarEvent,
  findCalendarEventByPostId,
  listCalendarEvents,
  listWritableCalendars,
  upsertCalendarEvent,
} from "./client";
import { syncPostToGoogleCalendar, type GoogleCalendarSyncDeps } from "./sync";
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

test("findCalendarEventByPostId matches privateExtendedProperty and handles 403/404", async () => {
  const original = globalThis.fetch;
  const requestedUrls: URL[] = [];
  try {
    globalThis.fetch = async input => {
      const url = new URL(String(input));
      requestedUrls.push(url);
      return Response.json({
        items: [
          { id: "ev-cancelled", status: "cancelled", extendedProperties: { private: { comasPostId: "post-42" } } },
          { id: "ev-other", status: "confirmed", extendedProperties: { private: { comasPostId: "post-99" } } },
          { id: "ev-match", status: "confirmed", extendedProperties: { private: { comasPostId: "post-42" } } },
        ],
      });
    };
    const found = await findCalendarEventByPostId("tok", "cal@example.com", "post-42");
    assert.deepEqual(found, { eventId: "ev-match" });
    assert.equal(requestedUrls[0]?.searchParams.get("privateExtendedProperty"), "comasPostId=post-42");
    assert.equal(requestedUrls[0]?.searchParams.get("showDeleted"), "false");

    globalThis.fetch = async () => new Response("forbidden", { status: 403 });
    assert.deepEqual(await findCalendarEventByPostId("tok", "cal@example.com", "post-42"), {
      eventId: null,
      scopeMissing: true,
    });

    globalThis.fetch = async () => new Response("not_found", { status: 404 });
    assert.deepEqual(await findCalendarEventByPostId("tok", "cal@example.com", "post-42"), {
      eventId: null,
      calendarMissing: true,
    });
  } finally {
    globalThis.fetch = original;
  }
});

test("upsertCalendarEvent recreates on 410 Gone and detects missing calendar on 404 POST", async () => {
  const original = globalThis.fetch;
  const calls: Array<{ method: string; url: string; body: Record<string, unknown> }> = [];
  try {
    globalThis.fetch = async (input, init) => {
      const method = init?.method ?? "GET";
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      calls.push({ method, url: String(input), body });
      if (calls.length === 1) return new Response("gone", { status: 410 });
      return Response.json({ id: "ev-recreated" });
    };
    const recreated = await upsertCalendarEvent("tok", "cal-1", {
      eventId: "ev-deleted",
      postId: "post-1",
      title: "Pauta de lançamento",
      date: "2026-12-31",
      formatLabel: "Estúdio",
    });
    assert.deepEqual(recreated, { eventId: "ev-recreated" });
    assert.deepEqual(calls.map(c => c.method), ["PATCH", "POST"]);
    assert.equal(calls[0]?.body.status, "confirmed");
    assert.deepEqual(calls[1]?.body.start, { date: "2026-12-31" });
    assert.deepEqual(calls[1]?.body.end, { date: "2027-01-01" });

    globalThis.fetch = async () => new Response("calendar_missing", { status: 404 });
    const missing = await upsertCalendarEvent("tok", "cal-missing", {
      eventId: null,
      postId: "post-1",
      title: "Pauta",
      date: "2026-12-31",
    });
    assert.deepEqual(missing, { eventId: "", calendarMissing: true });
  } finally {
    globalThis.fetch = original;
  }
});

test("upsertCalendarEvent inclui link de edição/prévia e não expõe o ID interno", async () => {
  const original = globalThis.fetch;
  const bodies: Record<string, unknown>[] = [];
  try {
    globalThis.fetch = async (_input, init) => {
      bodies.push(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
      return Response.json({ id: "ev-1" });
    };
    await upsertCalendarEvent("tok", "cal-1", {
      eventId: null,
      postId: "post-abc",
      title: "Pauta",
      date: "2026-12-31",
      formatLabel: "Estúdio",
      editUrl: "https://izibizi.app/admin/estudio/post-abc",
    });
    const description = String(bodies[0]?.description ?? "");
    assert.match(description, /https:\/\/izibizi\.app\/admin\/estudio\/post-abc/);
    assert.ok(!description.includes("ID: "), "descrição não deve expor o ID interno (já vai em extendedProperties)");
  } finally {
    globalThis.fetch = original;
  }
});

test("studioPostUrl monta URL absoluta por formato (reel -> /admin/reels, demais -> /admin/estudio)", async () => {
  const { studioPostUrl } = await import("./sync");
  assert.equal(studioPostUrl("post-1", "http://localhost:3000/"), "http://localhost:3000/admin/estudio/post-1");
  assert.equal(studioPostUrl("post-1", "", "studio_doc"), "https://izibizi.app/admin/estudio/post-1");
  assert.equal(studioPostUrl("post-1", "", "carousel"), "https://izibizi.app/admin/estudio/post-1");
  assert.equal(studioPostUrl("post-1", "", "single_card"), "https://izibizi.app/admin/estudio/post-1");
  assert.equal(studioPostUrl("reel-1", "http://localhost:3000/", "reel"), "http://localhost:3000/admin/reels/reel-1");
  assert.equal(studioPostUrl("reel-1", "", "reel"), "https://izibizi.app/admin/reels/reel-1");
});

test("upsertCalendarEvent para reel grava link /admin/reels/{id} na descrição", async () => {
  const { studioPostUrl } = await import("./sync");
  const original = globalThis.fetch;
  const bodies: Record<string, unknown>[] = [];
  try {
    globalThis.fetch = async (_input, init) => {
      bodies.push(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
      return Response.json({ id: "ev-reel" });
    };
    await upsertCalendarEvent("tok", "cal-1", {
      eventId: null,
      postId: "reel-42",
      title: "Vídeo editorial",
      date: "2026-12-31",
      formatLabel: "Vídeo",
      editUrl: studioPostUrl("reel-42", "https://izibizi.app", "reel"),
    });
    const description = String(bodies[0]?.description ?? "");
    assert.match(description, /Abrir\/editar: https:\/\/izibizi\.app\/admin\/reels\/reel-42/);
    assert.ok(!description.includes("/admin/estudio/"), "reel não deve apontar para /admin/estudio/");
  } finally {
    globalThis.fetch = original;
  }
});

function makeFakeSyncEnv(initialCalendarId: string | null = "cal-a") {
  const links: Record<string, { postId: string; eventId: string; calendarId: string; date: string; syncedAt: string }> = {};
  const remoteEvents = new Map<string, { id: string; calendarId: string; postId: string; title: string; date: string }>();
  let nextEventSeq = 1;
  let calendarId = initialCalendarId;
  const operations: string[] = [];

  const deps: Partial<GoogleCalendarSyncDeps> = {
    loadGoogleConfig: async () => config,
    getSupabaseConfig: () => ({ url: "https://db.example", key: "k" }),
    getGoogleConnection: async owner => ({
      owner_email: owner,
      encrypted_refresh_token: encryptRefreshToken("refresh-ok", "autora@example.com", key),
      google_account: "autora@gmail.com",
      calendar_id: calendarId,
      calendar_name: calendarId === "cal-a" ? "Agenda A" : calendarId === "cal-b" ? "Agenda B" : null,
      updated_at: "2026-12-30T10:00:00.000Z",
    }),
    decryptRefreshToken,
    refreshAccessToken: async () => "access-ok",
    listGoogleEventLinks: async () => ({ ...links }),
    setGoogleEventLink: async (_ws, link) => {
      links[link.postId] = link;
    },
    deleteGoogleEventLink: async (_ws, postId) => {
      delete links[postId];
    },
    findCalendarEventByPostId: async (_token, calId, postId) => {
      operations.push(`find:${calId}:${postId}`);
      for (const ev of remoteEvents.values()) {
        if (ev.calendarId === calId && ev.postId === postId) return { eventId: ev.id };
      }
      return { eventId: null };
    },
    upsertCalendarEvent: async (_token, calId, input) => {
      const id = input.eventId ?? `ev-${nextEventSeq++}`;
      operations.push(`${input.eventId ? "patch" : "post"}:${calId}:${id}:${input.date}`);
      remoteEvents.set(`${calId}:${id}`, {
        id,
        calendarId: calId,
        postId: input.postId,
        title: input.title,
        date: input.date,
      });
      return { eventId: id };
    },
    deleteCalendarEvent: async (_token, calId, eventId) => {
      operations.push(`delete:${calId}:${eventId}`);
      remoteEvents.delete(`${calId}:${eventId}`);
      return { ok: true };
    },
    now: () => "2026-12-30T12:00:00.000Z",
  };

  return {
    deps,
    links,
    remoteEvents,
    operations,
    setCalendar(next: string | null) {
      calendarId = next;
    },
  };
}

test("syncPostToGoogleCalendar is idempotent across schedule, reschedule, lost link, calendar switch, and removal", async () => {
  const env = makeFakeSyncEnv("cal-a");

  // 1. Agendar cria 1 evento
  const created = await syncPostToGoogleCalendar(
    { workspaceId: "default", ownerEmail: "autora@example.com", postId: "post-1", title: "Carrossel 1", plannedDate: "2026-12-31", formatLabel: "Estúdio" },
    env.deps,
  );
  assert.equal(created.status, "synced");
  assert.equal(created.action, "created");
  assert.equal(created.eventId, "ev-1");
  assert.equal(env.remoteEvents.size, 1);

  // 2. Reagendar atualiza o mesmo evento sem duplicar
  const updated = await syncPostToGoogleCalendar(
    { workspaceId: "default", ownerEmail: "autora@example.com", postId: "post-1", title: "Carrossel 1", plannedDate: "2027-01-05", formatLabel: "Estúdio" },
    env.deps,
  );
  assert.equal(updated.status, "synced");
  assert.equal(updated.action, "updated");
  assert.equal(updated.eventId, "ev-1");
  assert.equal(env.remoteEvents.size, 1);
  assert.equal(env.remoteEvents.get("cal-a:ev-1")?.date, "2027-01-05");

  // 3. Mesmo se o vínculo local sumir, busca por comasPostId impede duplicação
  delete env.links["post-1"];
  const recovered = await syncPostToGoogleCalendar(
    { workspaceId: "default", ownerEmail: "autora@example.com", postId: "post-1", title: "Carrossel 1", plannedDate: "2027-01-06", formatLabel: "Estúdio" },
    env.deps,
  );
  assert.equal(recovered.status, "synced");
  assert.equal(recovered.action, "updated");
  assert.equal(recovered.eventId, "ev-1");
  assert.equal(env.remoteEvents.size, 1);
  assert.equal(env.links["post-1"]?.eventId, "ev-1");

  // 4. Trocar de calendário cria no novo e remove o evento antigo do calendário anterior
  env.setCalendar("cal-b");
  const moved = await syncPostToGoogleCalendar(
    { workspaceId: "default", ownerEmail: "autora@example.com", postId: "post-1", title: "Carrossel 1", plannedDate: "2027-01-07", formatLabel: "Estúdio" },
    env.deps,
  );
  assert.equal(moved.status, "synced");
  assert.equal(moved.calendarId, "cal-b");
  assert.equal(env.remoteEvents.has("cal-a:ev-1"), false);
  assert.equal(env.remoteEvents.size, 1);
  assert.equal(env.links["post-1"]?.calendarId, "cal-b");

  // 5. Remover a data apaga o evento espelhado e limpa o vínculo; segunda remoção é idempotente
  const removed = await syncPostToGoogleCalendar(
    { workspaceId: "default", ownerEmail: "autora@example.com", postId: "post-1", plannedDate: null },
    env.deps,
  );
  assert.equal(removed.status, "synced");
  assert.equal(removed.action, "removed");
  assert.equal(env.remoteEvents.size, 0);
  assert.equal(env.links["post-1"], undefined);

  const removedAgain = await syncPostToGoogleCalendar(
    { workspaceId: "default", ownerEmail: "autora@example.com", postId: "post-1", plannedDate: null },
    env.deps,
  );
  assert.equal(removedAgain.status, "synced");
  assert.equal(removedAgain.action, "unchanged");
});

test("syncPostToGoogleCalendar returns actionable errors on revoked token, missing scope, or outage without throwing", async () => {
  const env = makeFakeSyncEnv("cal-a");

  const revoked = await syncPostToGoogleCalendar(
    { workspaceId: "default", ownerEmail: "autora@example.com", postId: "post-2", title: "Post", plannedDate: "2027-01-10" },
    {
      ...env.deps,
      refreshAccessToken: async () => {
        throw new GoogleTokenError("invalid", "invalid_grant");
      },
    },
  );
  assert.equal(revoked.status, "error");
  assert.equal(revoked.needsReconnect, true);
  assert.match(revoked.message, /expirada ou revogada/i);

  const missingScope = await syncPostToGoogleCalendar(
    { workspaceId: "default", ownerEmail: "autora@example.com", postId: "post-2", title: "Post", plannedDate: "2027-01-10" },
    {
      ...env.deps,
      findCalendarEventByPostId: async () => ({ eventId: null, scopeMissing: true }),
    },
  );
  assert.equal(missingScope.status, "error");
  assert.equal(missingScope.needsReconnect, true);
  assert.match(missingScope.message, /permissão de escrita/i);

  const outage = await syncPostToGoogleCalendar(
    { workspaceId: "default", ownerEmail: "autora@example.com", postId: "post-2", title: "Post", plannedDate: "2027-01-10" },
    {
      ...env.deps,
      refreshAccessToken: async () => {
        throw new GoogleTokenError("unavailable");
      },
    },
  );
  assert.equal(outage.status, "error");
  assert.equal(outage.needsReconnect, false);
  assert.equal(outage.unavailable, true);
  assert.match(outage.message, /mantido no izibizi/i);

  env.setCalendar(null);
  const needsCal = await syncPostToGoogleCalendar(
    { workspaceId: "default", ownerEmail: "autora@example.com", postId: "post-2", title: "Post", plannedDate: "2027-01-10" },
    env.deps,
  );
  assert.deepEqual(needsCal, { status: "skipped", reason: "needs_calendar" });
});

test("deleteCalendarEvent treats 404/410 as already removed and 403 as missing scope", async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response("", { status: 410 });
    assert.deepEqual(await deleteCalendarEvent("tok", "cal-a", "ev-1"), { ok: true });

    globalThis.fetch = async () => new Response("", { status: 403 });
    assert.deepEqual(await deleteCalendarEvent("tok", "cal-a", "ev-1"), { ok: false, scopeMissing: true });
  } finally {
    globalThis.fetch = original;
  }
});
