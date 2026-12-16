import assert from "node:assert/strict";
import test from "node:test";
import { copyStudioPost } from "./copyPost";
import type { SocialPost } from "./types";

test("Studio copies have their own identity and never inherit the original publication link", () => {
  const original: SocialPost = {
    id: "original",
    title: "Post original",
    format: "studio_doc",
    status: "exported",
    slides: [],
    caption: "Legenda",
    instagramPermalink: "https://www.instagram.com/p/original/",
    createdAt: "2026-12-15T00:00:00.000Z",
    updatedAt: "2026-12-15T00:00:00.000Z",
  };

  for (const label of ["cópia", "Story 9:16", "Carrossel 4:5"]) {
    const copy = copyStudioPost(original, label, "2026-12-16T00:00:00.000Z");
    assert.notEqual(copy.id, original.id);
    assert.equal(copy.title, `Post original (${label})`);
    assert.equal(copy.status, "exported");
    assert.equal(copy.caption, original.caption);
    assert.equal(Object.hasOwn(copy, "instagramPermalink"), false);
  }

  assert.equal(original.instagramPermalink, "https://www.instagram.com/p/original/");
});
