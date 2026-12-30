import assert from "node:assert/strict";
import { test } from "node:test";
import { readSiteCreateDraft, saveSiteCreateDraft } from "./createDraft";

const draft = { templateId: "links_bio", name: "Minha página", slug: "minha-pagina" };
const storageKey = "izibizi:site-create-draft";

function makeTab() {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
  return { storage, getStorage: () => storage };
}

test("restores the name and slug when the account and workspace match", () => {
  const { getStorage } = makeTab();
  assert.equal(saveSiteCreateDraft("ana:loja", draft, getStorage), true);
  assert.deepEqual(readSiteCreateDraft("ana:loja", getStorage), draft);
});

test("discards a draft when the account, workspace or session changes", () => {
  for (const scope of ["outra-conta:loja", "ana:outro-espaco", null]) {
    const { storage, getStorage } = makeTab();
    saveSiteCreateDraft("ana:loja", draft, getStorage);

    assert.equal(readSiteCreateDraft(scope, getStorage), null);
    assert.equal(storage.getItem(storageKey), null);
  }
});

test("discards legacy drafts without a scope and handles unavailable storage", () => {
  const { storage, getStorage } = makeTab();
  storage.setItem(storageKey, JSON.stringify(draft));
  assert.equal(readSiteCreateDraft("ana:loja", getStorage), null);
  assert.equal(storage.getItem(storageKey), null);
  assert.equal(saveSiteCreateDraft(null, draft, getStorage), false);

  const unavailable = () => { throw new Error("Storage blocked"); };
  assert.equal(readSiteCreateDraft("ana:loja", unavailable), null);
  assert.equal(saveSiteCreateDraft("ana:loja", draft, unavailable), false);
});
