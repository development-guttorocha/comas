import assert from "node:assert/strict";
import { createCipheriv, createHash, randomBytes } from "node:crypto";
import test from "node:test";
import {
  buildRuntimeEnv,
  getRuntimeEnv,
  isPlatformKey,
  listKeys,
  reconcileKeyStore,
  removeKey,
  type KeyStore,
} from "./apiKeys";

function encryptPayload(values: Record<string, string | null>, secret: string): string {
  const key = createHash("sha256").update(secret).digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(Buffer.from(JSON.stringify(values), "utf8")), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

test("reconcileKeyStore deduplicates custom entries against presets and preserves values and metadata", () => {
  const store: KeyStore = {
    custom: [
      { id: "custom-google_oauth_client_id", label: "Google Client ID", env: "GOOGLE_OAUTH_CLIENT_ID" },
      { id: "custom-google_oauth_client_secret", label: "Google Client Secret", env: "GOOGLE_OAUTH_CLIENT_SECRET" },
      { id: "custom-replicate_api_token", label: "Replicate", env: "REPLICATE_API_TOKEN" },
      { id: "custom-replicate_dup", label: "Replicate Dup", env: "REPLICATE_API_TOKEN" },
    ],
    meta: {
      "custom-google_oauth_client_id": { notes: "Prod OAuth ID", expires: "2027-01-01" },
      "google-oauth-client-id": { notes: "Preset note" },
      "custom-google_oauth_client_secret": { notes: "Prod OAuth Secret" },
      "custom-replicate_api_token": { notes: "Primary custom" },
      "custom-replicate_dup": { notes: "Dup custom", expires: "2028-05-01" },
    },
    values: {
      GOOGLE_OAUTH_CLIENT_ID: "cid-123",
      GOOGLE_OAUTH_CLIENT_SECRET: "csec-456",
      REPLICATE_API_TOKEN: "r8_abc",
    },
  };

  const reconciled = reconcileKeyStore(store);

  assert.deepEqual(
    reconciled.custom.map(item => item.id),
    ["custom-replicate_api_token"],
  );
  assert.deepEqual(reconciled.values, store.values);
  assert.deepEqual(reconciled.meta["google-oauth-client-id"], {
    notes: "Preset note",
    expires: "2027-01-01",
  });
  assert.deepEqual(reconciled.meta["google-oauth-client-secret"], {
    notes: "Prod OAuth Secret",
  });
  assert.deepEqual(reconciled.meta["custom-replicate_api_token"], {
    notes: "Primary custom",
    expires: "2028-05-01",
  });
  assert.equal(reconciled.meta["custom-google_oauth_client_id"], undefined);
  assert.equal(reconciled.meta["custom-google_oauth_client_secret"], undefined);
  assert.equal(reconciled.meta["custom-replicate_dup"], undefined);
});

test("listKeys, getRuntimeEnv, and removeKey handle deduplicated legacy Google OAuth custom entries safely", async () => {
  const prevFetch = globalThis.fetch;
  const prevSupabaseUrl = process.env.SUPABASE_URL;
  const prevSupabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const prevAuthSecret = process.env.AUTH_SECRET;
  const prevClientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const prevClientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;

  const secret = process.env.AUTH_SECRET?.trim() || "test-api-keys-secret";
  process.env.AUTH_SECRET = secret;
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "sb_secret_test_key";
  delete process.env.GOOGLE_OAUTH_CLIENT_ID;
  delete process.env.GOOGLE_OAUTH_CLIENT_SECRET;

  const encryptedValues = encryptPayload(
    {
      GOOGLE_OAUTH_CLIENT_ID: "cid-prod-1234",
      GOOGLE_OAUTH_CLIENT_SECRET: "csec-prod-5678",
    },
    secret,
  );

  const postCalls: string[] = [];
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    if (method === "POST") {
      postCalls.push(url);
      return new Response("", { status: 204 });
    }
    if (url.includes("/rest/v1/social_settings?id=eq.api_keys")) {
      return Response.json([
        {
          theme: {
            version: 1,
            custom: [
              { id: "custom-google_oauth_client_id", label: "Google ID", env: "GOOGLE_OAUTH_CLIENT_ID" },
              { id: "custom-google_oauth_client_secret", label: "Google Secret", env: "GOOGLE_OAUTH_CLIENT_SECRET" },
            ],
            meta: {
              "custom-google_oauth_client_id": { notes: "Prod OAuth" },
            },
            encryptedValues,
          },
        },
      ]);
    }
    return new Response("Not found", { status: 404 });
  };

  try {
    const rows = await listKeys();
    const idRows = rows.filter(r => r.env === "GOOGLE_OAUTH_CLIENT_ID");
    const secretRows = rows.filter(r => r.env === "GOOGLE_OAUTH_CLIENT_SECRET");

    assert.equal(idRows.length, 1);
    assert.equal(idRows[0]!.id, "google-oauth-client-id");
    assert.equal(idRows[0]!.set, true);
    assert.equal(idRows[0]!.notes, "Prod OAuth");

    assert.equal(secretRows.length, 1);
    assert.equal(secretRows[0]!.id, "google-oauth-client-secret");
    assert.equal(secretRows[0]!.set, true);

    assert.equal(rows.some(r => r.id.startsWith("custom-google_oauth_")), false);

    const env = await getRuntimeEnv("default", true);
    assert.equal(env.GOOGLE_OAUTH_CLIENT_ID, "cid-prod-1234");
    assert.equal(env.GOOGLE_OAUTH_CLIENT_SECRET, "csec-prod-5678");
    // Google OAuth is a platform key, so it is still mirrored for synchronous readers.
    assert.equal(process.env.GOOGLE_OAUTH_CLIENT_ID, "cid-prod-1234");
    assert.equal(process.env.GOOGLE_OAUTH_CLIENT_SECRET, "csec-prod-5678");

    await assert.rejects(
      removeKey("custom-google_oauth_client_id"),
      err => err instanceof Error && err.message === "Chave não encontrada.",
    );
    assert.equal(postCalls.length, 0);
  } finally {
    globalThis.fetch = prevFetch;
    if (prevSupabaseUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = prevSupabaseUrl;
    if (prevSupabaseKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = prevSupabaseKey;
    if (prevAuthSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = prevAuthSecret;
    if (prevClientId === undefined) delete process.env.GOOGLE_OAUTH_CLIENT_ID;
    else process.env.GOOGLE_OAUTH_CLIENT_ID = prevClientId;
    if (prevClientSecret === undefined) delete process.env.GOOGLE_OAUTH_CLIENT_SECRET;
    else process.env.GOOGLE_OAUTH_CLIENT_SECRET = prevClientSecret;
  }
});

test("workspace keys reach the request environment but never process.env", () => {
  const prev = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  try {
    const env = buildRuntimeEnv(
      {
        custom: [{ id: "custom-replicate_api_token", label: "Replicate", env: "REPLICATE_API_TOKEN" }],
        meta: { openai: { model: "gpt-x" } },
        values: { OPENAI_API_KEY: "sk-workspace", REPLICATE_API_TOKEN: "r8-workspace" },
      },
      {},
      { BLOB_READ_WRITE_TOKEN: "platform-blob" },
    );
    assert.equal(env.OPENAI_API_KEY, "sk-workspace");
    assert.equal(env.OPENAI_MODEL, "gpt-x");
    assert.equal(env.REPLICATE_API_TOKEN, "r8-workspace");
    assert.equal(env.BLOB_READ_WRITE_TOKEN, "platform-blob");
    assert.equal(Object.isFrozen(env), true);
    assert.equal(process.env.OPENAI_API_KEY, undefined);
    assert.equal(isPlatformKey("OPENAI_API_KEY"), false);
    assert.equal(isPlatformKey("SUPABASE_SERVICE_ROLE_KEY"), true);
  } finally {
    if (prev === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = prev;
  }
});

test("no module writes to process.env outside the platform-key mirror", async () => {
  const { readFile, readdir } = await import("node:fs/promises");
  const path = await import("node:path");
  const roots = ["lib", "app"];
  const offenders: string[] = [];
  const walk = async (dir: string): Promise<void> => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { await walk(full); continue; }
      if (!/\.(ts|tsx)$/.test(entry.name) || /\.test\.ts$/.test(entry.name)) continue;
      const text = await readFile(full, "utf8");
      if (/process\.env\[[^\]]+\]\s*=(?!=)|process\.env\.[A-Z_]+\s*=(?!=)|delete process\.env/.test(text)) offenders.push(full);
    }
  };
  for (const root of roots) await walk(root);
  assert.deepEqual(offenders, ["lib/admin/apiKeys.ts"]);
});
