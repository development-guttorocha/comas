import assert from "node:assert/strict";
import test from "node:test";
import { compileDocToSlides } from "./compileDoc";
import { layoutById, reflowCanvas } from "./canvas";
import { isLegacySlidesPost, studioViewOfLegacyPost } from "./legacyToStudio";
import { STARTER_POSTS } from "./presets";

test("old carousel posts open as Studio documents with every slide", () => {
  for (const post of STARTER_POSTS) {
    assert.ok(isLegacySlidesPost(post), post.id);
    const view = studioViewOfLegacyPost(post);
    assert.equal(view.format, "studio_doc");
    assert.equal(view.id, post.id);
    assert.deepEqual(view.slides, post.slides, "the original text stays on the post");
    const slides = view.studioDoc?.canvas?.slides ?? [];
    assert.equal(slides.length, post.slides.length);
    for (const slide of slides) assert.equal(layoutById(slide.layoutId)?.family, "colagem", slide.layoutId);
    // The script (roteiro) rebuilt from the canvas compiles back to the same number of slides.
    assert.equal(compileDocToSlides(view.studioDoc!.blocks).length, post.slides.length);
  }
});

test("every title of the old post is on the Studio canvas", () => {
  const post = STARTER_POSTS[0]!;
  const text = JSON.stringify(studioViewOfLegacyPost(post).studioDoc?.canvas);
  for (const slide of post.slides) assert.ok(text.includes(slide.title.slice(0, 20)), slide.title);
});

test("Studio documents and reels are left as they are", () => {
  const studio = studioViewOfLegacyPost({ ...STARTER_POSTS[0]!, format: "studio_doc", studioDoc: { artDirection: "editorial", aspect: "carousel", blocks: [] } });
  assert.equal(studio.studioDoc?.blocks.length, 0);
  const reel = { ...STARTER_POSTS[0]!, format: "reel" as const };
  assert.equal(studioViewOfLegacyPost(reel), reel);
});

test("photos on any old slide stay on the Studio canvas", () => {
  const post = STARTER_POSTS[0]!;
  const src = "https://example.com/foto-antiga.jpg";
  const slides = post.slides.map(slide => ({ ...slide, imageUrl: src }));
  const canvas = studioViewOfLegacyPost({ ...post, slides }).studioDoc?.canvas;
  for (const slide of canvas?.slides ?? []) {
    const photos = slide.elements.filter(el => el.type === "image" && el.src === src);
    assert.equal(photos.length, 1, slide.layoutId);
  }
});

test("restored photos survive a change of format", () => {
  const post = STARTER_POSTS[0]!;
  const src = "https://example.com/foto-antiga.jpg";
  const slides = post.slides.map(slide => ({ ...slide, imageUrl: src }));
  const canvas = studioViewOfLegacyPost({ ...post, slides }).studioDoc!.canvas!;
  const story = reflowCanvas(canvas, "carousel", "story");
  for (const slide of story.slides) {
    assert.ok(slide.elements.some(el => el.type === "image" && el.src === src), slide.layoutId);
  }
});
