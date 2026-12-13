import assert from "node:assert/strict";
import test from "node:test";
import { addWorkspaceDomain, clearDomainCache, normalizeHost, workspaceForHost } from "./domains";

test("hosts are normalized and anything odd is refused", () => {
  assert.equal(normalizeHost("Site.COM.br:443"), "site.com.br");
  assert.equal(normalizeHost("site.com.br."), "site.com.br");
  assert.equal(normalizeHost("localhost:3000"), null);
  assert.equal(normalizeHost("evil.com/path"), null);
  assert.equal(normalizeHost("a,b"), null);
  assert.equal(normalizeHost(""), null);
});

test("a domain shows its workspace's site; unknown hosts keep the default one", async () => {
  const prev = { fetch: globalThis.fetch, url: process.env.SUPABASE_URL, key: process.env.SUPABASE_SERVICE_ROLE_KEY };
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "sb_secret_test_key";
  const posted: unknown[] = [];
  let up = true;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (init?.method === "POST") {
      posted.push(JSON.parse(String(init.body)));
      return new Response(null, { status: url.includes("comas_workspace_domains") ? 201 : 404 });
    }
    if (!up) return new Response("down", { status: 503 });
    return Response.json([{ host: "anaestudio.com.br", workspace_id: "cliente-a" }]);
  };
  clearDomainCache();
  try {
    assert.equal(await workspaceForHost("anaestudio.com.br"), "cliente-a");
    assert.equal(await workspaceForHost("www.anaestudio.com.br"), "cliente-a");
    assert.equal(await workspaceForHost("comas-sepia.vercel.app"), "default");
    assert.equal(await workspaceForHost(null), "default");

    // The map is cached for a minute, so a short database outage does not move the site.
    clearDomainCache();
    assert.equal(await workspaceForHost("anaestudio.com.br"), "cliente-a");
    up = false;
    assert.equal(await workspaceForHost("anaestudio.com.br"), "cliente-a");

    await addWorkspaceDomain("cliente-a", "https://Novo.com.br/qualquer");
    assert.deepEqual(posted, [{ host: "novo.com.br", workspace_id: "cliente-a" }]);
    await assert.rejects(addWorkspaceDomain("cliente-a", "não é domínio"), /Informe só o domínio/);
  } finally {
    globalThis.fetch = prev.fetch;
    clearDomainCache();
    if (prev.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = prev.url;
    if (prev.key === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = prev.key;
  }
});
