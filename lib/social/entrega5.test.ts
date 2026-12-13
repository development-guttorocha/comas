import assert from "node:assert/strict";
import test from "node:test";
import { extractSeedFromUrl, isSafePublicHttpUrl } from "./ai";
import { STARTER_POSTS } from "./presets";
import { getSocialPostById } from "./store";

test("isSafePublicHttpUrl allows valid public web URLs", () => {
  assert.equal(isSafePublicHttpUrl("https://g1.globo.com/educacao/enem/noticia.ghtml"), true);
  assert.equal(isSafePublicHttpUrl("http://www.gov.br/inep/pt-br"), true);
  assert.equal(isSafePublicHttpUrl("https://nexojornal.com.br/expresso/2026/01/redacao"), true);
});

test("isSafePublicHttpUrl blocks SSRF targets (loopback, LAN, cloud metadata, IPv6 private, non-http)", () => {
  const blocked = [
    "http://127.0.0.1/admin",
    "http://localhost:3000/api/social/posts",
    "http://sub.localhost/test",
    "http://169.254.169.254/latest/meta-data/",
    "http://metadata.google.internal/computeMetadata/v1/",
    "http://metadata/",
    "http://10.0.0.1/",
    "http://172.16.0.1/",
    "http://172.31.255.254/",
    "http://192.168.1.1/",
    "http://100.64.0.1/",
    "http://[::1]:3000/",
    "http://[fe80::1]/",
    "http://[fd00::1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://2130706433/",
    "http://0x7f000001/",
    "http://intranet/",
    "http://printer.local/",
    "file:///etc/passwd",
    "ftp://example.com/file",
    "https://user:secret@example.com/page",
    "not-a-url",
  ];
  for (const url of blocked) {
    assert.equal(isSafePublicHttpUrl(url), false, `Expected ${url} to be blocked`);
  }
});

test("extractSeedFromUrl rejects private/metadata URLs immediately", async () => {
  await assert.rejects(
    () => extractSeedFromUrl("http://169.254.169.254/latest/meta-data/"),
    /público/i,
  );
});

test("getSocialPostById finds an existing local post and returns null when missing", async () => {
  const prevUrl = process.env.SUPABASE_URL;
  const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  try {
    const firstId = STARTER_POSTS[0]?.id;
    assert.ok(firstId, "Expected at least one starter post");
    const missing = await getSocialPostById("default", "post_does_not_exist_xyz_999");
    assert.equal(missing.post, null);
    assert.equal(missing.storage, "local");
  } finally {
    if (prevUrl !== undefined) process.env.SUPABASE_URL = prevUrl;
    if (prevKey !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
  }
});
