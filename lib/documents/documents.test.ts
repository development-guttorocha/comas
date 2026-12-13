import assert from "node:assert/strict";
import test from "node:test";
import { emptyDocument, isDocumentImage, parseDocumentWrite, type DocumentWrite } from "./model";
import { createDocumentSaver, type SaveStatus } from "./save";
import { getDocument, listDocuments, listTrashedDocuments, restoreDocument, trashDocument, writeDocument } from "./store";

const first = "d523172d-d077-4daa-a6cb-8bdac9fd6ec6";
const next = "765e0205-61f9-4a28-9628-ce9d9a5e42fa";

test("document payload preserves rich text, nested lists, and image order", () => {
  const text = { type: "text", text: "Calendário", styles: { bold: true, underline: true } };
  const block = (id: string, type: string, props: object, content: unknown[], children: unknown[] = []) =>
    ({ id, type, props, content, children });
  const heading = block("h", "heading", { level: 2 }, [text]);
  const link = block("p", "paragraph", {}, [{ type: "link", href: "https://example.test/pauta", content: [text] }]);
  const list = block("l", "bulletListItem", {}, [text], [block("item", "numberedListItem", {}, [text])]);
  const image = { id: "i", type: "image", props: { url: "data:image/png;base64,iVBORw0KGgo=", caption: "Exemplo" }, children: [] };
  const payload = { title: "Plano editorial de dezembro", baseRevision: first, revision: next, blocks: [heading, link, list, image] };

  assert.deepEqual(parseDocumentWrite(JSON.parse(JSON.stringify(payload))), payload);
  assert.equal(parseDocumentWrite({ ...payload, revision: first }), null);
  assert.equal(parseDocumentWrite({ ...payload, blocks: [heading, heading] }), null);
  assert.equal(parseDocumentWrite({ ...payload, blocks: [block("l", "paragraph", {}, [{ type: "link", href: " java\nscript:alert(1)", content: [text] }])] }), null);
  assert.equal(parseDocumentWrite({ ...payload, blocks: [{ ...image, props: { url: "data:image/svg+xml;base64,abc" } }] }), null);
  assert.equal(isDocumentImage("blob:https://example.test/temporary"), false);
});

test("changes during a save are sent before confirmation, including repeated save clicks", async () => {
  let content = { ...emptyDocument, title: "A" };
  let release!: () => void;
  const delayed = new Promise<void>(resolve => { release = resolve; });
  const writes: DocumentWrite[] = [];
  const statuses: SaveStatus[] = [];

  const save = createDocumentSaver({
    initial: { content: emptyDocument, revision: first },
    read: () => content,
    send: async write => { writes.push(write); if (writes.length === 1) await delayed; },
    onSaved: () => {},
    onStatus: status => statuses.push(status),
  });

  const saving = save();
  content = { ...content, title: "B" };
  assert.equal(save(), saving);
  assert.deepEqual(statuses, [{ state: "saving" }]);
  release();

  assert.equal(await saving, true);
  assert.deepEqual(writes.map(write => write.title), ["A", "B"]);
  assert.equal(writes[1].baseRevision, writes[0].revision);
  assert.deepEqual(statuses.at(-1), { state: "saved" });
});

test("retry after a lost response confirms the same write before sending the latest edit", async () => {
  let content = { ...emptyDocument, title: "A" };
  const writes: DocumentWrite[] = [];
  const statuses: SaveStatus[] = [];

  const save = createDocumentSaver({
    initial: { content: emptyDocument, revision: first },
    read: () => content,
    send: async write => { writes.push(write); if (writes.length === 1) throw new TypeError("Network error"); },
    onSaved: () => {},
    onStatus: status => statuses.push(status),
  });

  assert.equal(await save(), false);
  assert.equal(statuses.at(-1)?.state, "failed");
  content = { ...content, title: "B" };

  assert.equal(await save(), true);
  assert.deepEqual(writes[1], writes[0]);
  assert.equal(writes[2].baseRevision, writes[1].revision);
  assert.equal(writes[2].title, "B");
});

test("document trash filters active reads and restores only within 30 days", async () => {
  const oldUrl = process.env.SUPABASE_URL;
  const oldKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const oldFetch = globalThis.fetch;
  const calls: { url: URL; method: string; body: unknown }[] = [];
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
  globalThis.fetch = async (input, init) => {
    calls.push({ url: new URL(String(input)), method: init?.method ?? "GET", body: init?.body ? JSON.parse(String(init.body)) : null });
    return Response.json([]);
  };
  try {
    await listDocuments("default", 1);
    await getDocument("default", first);
    await listTrashedDocuments("default", 1);
    await trashDocument("default", first);
    await restoreDocument("default", first);
    assert.equal(calls[0].url.searchParams.get("deleted_at"), "is.null");
    assert.equal(calls[1].url.searchParams.get("deleted_at"), "is.null");
    assert.match(calls[2].url.searchParams.get("deleted_at") ?? "", /^gt\.\d{4}-/);
    assert.equal(calls[3].method, "PATCH");
    assert.equal(calls[3].url.searchParams.get("deleted_at"), "is.null");
    assert.equal(typeof (calls[3].body as { deleted_at: unknown }).deleted_at, "string");
    assert.equal(calls[4].method, "PATCH");
    assert.match(calls[4].url.searchParams.get("deleted_at") ?? "", /^gt\.\d{4}-/);
    assert.equal((calls[4].body as { deleted_at: unknown }).deleted_at, null);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldUrl === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = oldUrl;
    if (oldKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = oldKey;
  }
});

test("a late save cannot recreate a trashed document", async () => {
  const oldUrl = process.env.SUPABASE_URL;
  const oldKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const oldFetch = globalThis.fetch;
  const calls: { method: string; deletedAtFilter: string | null }[] = [];
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    calls.push({ method: init?.method ?? "GET", deletedAtFilter: url.searchParams.get("deleted_at") });
    return Response.json(calls.length === 1 ? [] : [{ revision: first, deleted_at: "2026-11-28T00:00:00Z" }]);
  };
  try {
    const result = await writeDocument("default", first, { title: "Novo", blocks: [], baseRevision: first, revision: next });
    assert.equal(result, "trashed");
    assert.deepEqual(calls, [
      { method: "PATCH", deletedAtFilter: "is.null" },
      { method: "GET", deletedAtFilter: null },
    ]);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldUrl === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = oldUrl;
    if (oldKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = oldKey;
  }
});
