import test from "node:test";
import assert from "node:assert/strict";
import type { CustomStudioTemplate } from "./customTemplates";

function tpl(id: string): CustomStudioTemplate {
  return {
    id, name: id, description: "", aspect: "carousel", paletteId: "p", blocks: [],
    canvas: { paletteId: "p", slides: [] } as unknown as CustomStudioTemplate["canvas"],
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

test("mesclar por id: salvar troca só o próprio modelo e excluir tira só o pedido", async () => {
  const { mergeSavedTemplate, mergeDeletedTemplate } = await import("./customTemplates");
  const list = [tpl("a"), tpl("b")];
  assert.deepEqual(mergeSavedTemplate(list, { ...tpl("b"), name: "novo" }).map(t => [t.id, t.name]), [["b", "novo"], ["a", "a"]]);
  assert.deepEqual(mergeDeletedTemplate(list, "a").map(t => t.id), ["b"]);
});

test("gravação concorrente não apaga o modelo salvo pela outra aba", async () => {
  const env = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_SERVICE_ROLE_KEY };
  process.env.SUPABASE_URL = "https://exemplo.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "chave";
  // Banco falso com controle de versão por updated_at.
  let row = { theme: { items: [tpl("a")] }, updated_at: "v1" };
  let sneakIn = true;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    if (!init?.method || init.method === "GET") {
      const snapshot = structuredClone(row);
      if (sneakIn) {
        // Outra aba grava o modelo "b" logo depois desta leitura.
        sneakIn = false;
        row = { theme: { items: [tpl("b"), ...row.theme.items] }, updated_at: "v2" };
      }
      return new Response(JSON.stringify([snapshot]));
    }
    if (init.method === "PATCH") {
      const expected = decodeURIComponent(url.match(/updated_at=eq\.([^&]+)/)?.[1] ?? "");
      if (expected !== row.updated_at) return new Response("[]");
      const body = JSON.parse(String(init.body));
      row = { theme: body.theme, updated_at: `v${Number(row.updated_at.slice(1)) + 1}` };
      return new Response(JSON.stringify([row]));
    }
    return new Response("[]", { status: 500 });
  }) as typeof fetch;
  try {
    const { saveCustomTemplate, deleteCustomTemplate } = await import("./customTemplates");
    const saved = await saveCustomTemplate("default", tpl("c"));
    assert.deepEqual(saved.map(t => t.id).sort(), ["a", "b", "c"]);
    assert.deepEqual(row.theme.items.map(t => t.id).sort(), ["a", "b", "c"]);
    const afterDelete = await deleteCustomTemplate("default", "a");
    assert.deepEqual(afterDelete.map(t => t.id).sort(), ["b", "c"]);
  } finally {
    globalThis.fetch = realFetch;
    if (env.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = env.url;
    if (env.key === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = env.key;
  }
});
