import assert from "node:assert/strict";
import test from "node:test";
import { connectAi, getRuntimeEnv, listKeys, listKeysFor, saveKey, targetsPlatformKey, workspaceBaseEnv } from "./apiKeys";

test("other workspaces start without the deploy's provider keys but keep the platform ones", () => {
  const env = workspaceBaseEnv({
    OPENAI_API_KEY: "sk-gutto",
    OPENAI_MODEL: "gpt-gutto",
    ZERNIO_API_KEY: "zk",
    UNSPLASH_ACCESS_KEY: "u",
    REPLICATE_API_TOKEN: "r8",
    SUPABASE_URL: "https://x.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "sb",
    RESEND_API_KEY: "re",
    GOOGLE_OAUTH_CLIENT_ID: "gid",
    BLOB_READ_WRITE_TOKEN: "blob",
    AUTH_SECRET: "auth",
    NODE_ENV: "production",
  });
  assert.deepEqual(Object.keys(env).sort(), [
    "AUTH_SECRET", "BLOB_READ_WRITE_TOKEN", "GOOGLE_OAUTH_CLIENT_ID", "NODE_ENV",
    "RESEND_API_KEY", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_URL",
  ]);
});

test("each workspace reads and writes only its own keys", async () => {
  const saved = new Map<string, unknown>();
  const prev = {
    fetch: globalThis.fetch,
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_SERVICE_ROLE_KEY,
    secret: process.env.AUTH_SECRET,
    openai: process.env.OPENAI_API_KEY,
    vercel: process.env.VERCEL,
  };
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "sb_secret_test_key";
  process.env.AUTH_SECRET ||= "test-api-keys-secret";
  process.env.OPENAI_API_KEY = "sk-gutto";
  process.env.VERCEL = "1"; // no local files

  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    if (!url.pathname.endsWith("/rest/v1/social_settings")) return new Response("[]", { status: 404 });
    if ((init?.method ?? "GET") === "POST") {
      const row = JSON.parse(String(init?.body)) as { id: string; theme: unknown };
      saved.set(row.id, row.theme);
      return new Response(null, { status: 201 });
    }
    const id = (url.searchParams.get("id") ?? "").replace(/^eq\./, "");
    return Response.json(saved.has(id) ? [{ theme: saved.get(id) }] : []);
  };

  try {
    await saveKey({ id: "openai", value: "sk-cliente-a", model: "gpt-a" }, "cliente-a");
    assert.deepEqual([...saved.keys()], ["cliente-a:api_keys"]);
    assert.equal(process.env.OPENAI_API_KEY, "sk-gutto");

    const a = await getRuntimeEnv("cliente-a", true);
    assert.equal(a.OPENAI_API_KEY, "sk-cliente-a");
    assert.equal(a.OPENAI_MODEL, "gpt-a");

    const b = await getRuntimeEnv("cliente-b", true);
    assert.equal(b.OPENAI_API_KEY, undefined, "a new workspace must not use the deploy's key");
    assert.equal(b.SUPABASE_URL, "https://example.supabase.co");

    const main = await getRuntimeEnv("default", true);
    assert.equal(main.OPENAI_API_KEY, "sk-gutto");

    const rows = await listKeys("cliente-a");
    assert.equal(rows.find(r => r.id === "openai")?.set, true);
    assert.equal(rows.some(r => ["supabase-url", "supabase-key", "resend", "google-oauth-client-id"].includes(r.id)), false);
    assert.equal((await listKeys("cliente-b")).find(r => r.id === "openai")?.set, false);

    await assert.rejects(saveKey({ label: "Convites", env: "EXTRA_ADMIN_EMAILS", value: "x@y.com" }, "cliente-a"), /plataforma/);
    await assert.rejects(saveKey({ id: "supabase-key", value: "outra" }, "cliente-a"));

    // The platform's keys follow the administrator to any space, and no owner sees them, not even in `default`.
    const hasPlatform = async (ws: string, admin: boolean) => (await listKeysFor(ws, admin)).filter(r => r.id === "supabase-key").length;
    assert.equal(await hasPlatform("cliente-a", true), 1);
    assert.equal(await hasPlatform("default", true), 1);
    assert.equal(await hasPlatform("default", false), 0);
    assert.equal(await hasPlatform("cliente-a", false), 0);
    assert.equal(await targetsPlatformKey({ id: "supabase-key" }), true);
    assert.equal(await targetsPlatformKey({ env: " extra_admin_emails " }), true);
    assert.equal(await targetsPlatformKey({ id: "openai" }), false);

    await assert.rejects(getRuntimeEnv("../default"), /Espaço inválido/);
  } finally {
    globalThis.fetch = prev.fetch;
    for (const [k, v] of [
      ["SUPABASE_URL", prev.url], ["SUPABASE_SERVICE_ROLE_KEY", prev.key], ["AUTH_SECRET", prev.secret],
      ["OPENAI_API_KEY", prev.openai], ["VERCEL", prev.vercel],
    ] as const) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

test("connectAi refuses a bad key without saving, and saves a good one on automatic, falling back to a model it can reach", async () => {
  const prev = { fetch: globalThis.fetch, url: process.env.SUPABASE_URL, key: process.env.SUPABASE_SERVICE_ROLE_KEY, secret: process.env.AUTH_SECRET, vercel: process.env.VERCEL };
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "sb_secret_test_key";
  process.env.AUTH_SECRET ||= "test-api-keys-secret";
  process.env.VERCEL = "1";
  const saved = new Map<string, unknown>();
  let broke = false;
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    if (url.hostname === "generativelanguage.googleapis.com") {
      const key = new Headers(init?.headers).get("x-goog-api-key");
      if (key !== "AIza-chave-boa-de-teste") return Response.json({ error: { message: "API key not valid" } }, { status: 400 });
      if (url.pathname.endsWith("/models")) return Response.json({ models: [{ name: "models/gemini-3.5-flash-lite", supportedGenerationMethods: ["generateContent"] }] });
      // Esta chave não abre os modelos de cima da lista: a pergunta desce até o que ela alcança.
      if (!url.pathname.endsWith("/gemini-3.5-flash-lite:generateContent")) return Response.json({ error: { message: "model not found", status: "NOT_FOUND" } }, { status: 404 });
      return broke ? Response.json({}, { status: 429 }) : Response.json({ candidates: [{ content: { parts: [{ text: "ok" }] } }] });
    }
    if (!url.pathname.endsWith("/rest/v1/social_settings")) return new Response("[]", { status: 404 });
    if ((init?.method ?? "GET") === "POST") {
      const row = JSON.parse(String(init?.body)) as { id: string; theme: unknown };
      saved.set(row.id, row.theme);
      return new Response(null, { status: 201 });
    }
    const id = (url.searchParams.get("id") ?? "").replace(/^eq\./, "");
    return Response.json(saved.has(id) ? [{ theme: saved.get(id) }] : []);
  };
  try {
    const bad = await connectAi("antigravity", "AIza-chave-errada-de-teste", "cliente-c");
    assert.deepEqual([bad.saved, bad.ok, saved.size], [false, false, 0]);
    assert.equal((await connectAi("antigravity", "curta", "cliente-c")).saved, false);
    const good = await connectAi("antigravity", " AIza-chave-boa-de-teste\n", "cliente-c");
    assert.deepEqual([good.saved, good.ok], [true, true]);
    assert.equal((await getRuntimeEnv("cliente-c", true)).GEMINI_MODEL ?? "", "");
    broke = true;
    const limited = await connectAi("antigravity", "AIza-chave-boa-de-teste", "cliente-c");
    assert.deepEqual([limited.saved, limited.ok], [true, false]);
    assert.match(limited.message, /limite de uso/);
  } finally {
    globalThis.fetch = prev.fetch;
    for (const [name, value] of [["SUPABASE_URL", prev.url], ["SUPABASE_SERVICE_ROLE_KEY", prev.key], ["AUTH_SECRET", prev.secret], ["VERCEL", prev.vercel]] as const) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});
