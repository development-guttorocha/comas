import assert from "node:assert/strict";
import test from "node:test";
import { postFromTemplate } from "./postFromTemplate";
import { summarizePost, summarizePosts } from "./postSummary";
import { STARTER_TEMPLATES } from "./starterTemplates";
import type { SocialPost } from "./types";

const template = STARTER_TEMPLATES.find(t => t.blocks.length > 3)!;

test("o resumo leva só a capa e a contagem de páginas", () => {
  const post = postFromTemplate(template, "Meu título");
  const slides = post.studioDoc!.canvas!.slides;
  const card = summarizePost(post)!;
  assert.equal(card.id, post.id);
  assert.equal(card.title, "Meu título");
  assert.equal(card.pageCount, slides.length);
  assert.deepEqual(card.cover?.elements, slides[0]!.elements);
  assert.ok(!("studioDoc" in card) && !("slides" in card));
  assert.ok(JSON.stringify(card).length < JSON.stringify(post).length / 2);
});

test("post antigo ganha capa do Estúdio, e reel fica fora da lista", () => {
  const base = { title: "Antigo", status: "draft_ai", caption: "", createdAt: "2026-01-01", updatedAt: "2026-01-01" } as const;
  const legacy: SocialPost = { ...base, id: "a", format: "carousel", slides: [{ id: "1", kind: "cover", title: "Capa antiga" }, { id: "2", kind: "cta", title: "Fim" }] };
  const reel: SocialPost = { ...base, id: "b", format: "reel", slides: [] };
  const cards = summarizePosts([legacy, reel]);
  assert.deepEqual(cards.map(c => [c.id, c.pageCount]), [["a", 2]]);
  assert.match(JSON.stringify(cards[0]!.cover), /Capa antiga/i);
});

test("documento sem canvas é compilado a partir dos blocos", () => {
  const post = postFromTemplate(template, "");
  delete (post.studioDoc as { canvas?: unknown }).canvas;
  assert.ok(summarizePost(post)!.cover!.elements.length > 0);
});
