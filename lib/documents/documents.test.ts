import assert from "node:assert/strict";
import test from "node:test";
import { emptyDocument, isDocumentImage, parseDocumentWrite, type DocumentWrite } from "./model";
import { createDocumentSaver, type SaveStatus } from "./save";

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
