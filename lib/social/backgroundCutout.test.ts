import test from "node:test";
import assert from "node:assert/strict";
import { applyBackgroundCutout, restoreBackgroundOriginal } from "./backgroundCutout";
import { imageEl, textEl, type CanvasSlide } from "./canvas";

const source = "https://media.example.com/antes.jpg";
function page(): CanvasSlide {
  return {
    id: "slide_1", layoutId: "free", background: "surface", texture: "none",
    content: { kind: "free", title: "Post" },
    elements: [
      { ...imageEl("free", source, { x: 50, y: 30, w: 450, h: 600 }), id: "image_1" },
      { ...textEl("free", "Título", { x: 12, y: 20, w: 200, h: 70 }), id: "text_2" },
    ],
  };
}

test("background cutout preserves original, geometry and other elements", () => {
  const original = page();
  const updated = applyBackgroundCutout(original, "image_1", source, "https://media.example.com/recorte.webp");
  assert.ok(updated);
  const image = updated.elements[0];
  assert.equal(image.type, "image");
  if (image.type !== "image") return;
  assert.equal(image.src, "https://media.example.com/recorte.webp");
  assert.equal(image.backgroundOriginalSrc, source);
  assert.deepEqual([image.x, image.y, image.w, image.h], [50, 30, 450, 600]);
  assert.deepEqual(updated.elements[1], original.elements[1]);
  assert.equal((original.elements[0] as { src: string }).src, source);
  assert.equal(restoreBackgroundOriginal(updated, "image_1")?.elements[0].type, "image");
  const restored = restoreBackgroundOriginal(updated, "image_1")!;
  assert.deepEqual(restored.elements[0], original.elements[0]);
});

test("stale selection and non-image elements are never overwritten", () => {
  const slide = page();
  assert.equal(applyBackgroundCutout(slide, "text_2", source, "recorte"), null);
  assert.equal(applyBackgroundCutout(slide, "image_1", "old-url", "recorte"), null);
  assert.equal(applyBackgroundCutout(slide, "image_1", source, ""), null);
  assert.equal(restoreBackgroundOriginal(slide, "image_1"), null);
});

test("a second cutout still restores the first original", () => {
  const first = applyBackgroundCutout(page(), "image_1", source, "first")!;
  const second = applyBackgroundCutout(first, "image_1", "first", "second")!;
  assert.deepEqual(restoreBackgroundOriginal(second, "image_1")?.elements[0], page().elements[0]);
});
