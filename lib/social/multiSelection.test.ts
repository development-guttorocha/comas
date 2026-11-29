import test from "node:test";
import assert from "node:assert/strict";
import { imageEl, shapeEl, textEl, type CanvasElement } from "./canvas";
import { moveSelectedElements, multiSelectable, scaleSelectedElements, selectedBounds } from "./multiSelection";

function artwork(): CanvasElement[] {
  return [
    { ...imageEl("free", "/foto.jpg", { x: 100, y: 120, w: 200, h: 300 }), id: "foto" },
    { ...textEl("free", "Título", { x: 380, y: 220, w: 250, h: 80 }, { size: 40 }), id: "texto" },
    { ...shapeEl("free", "rect", { x: 800, y: 800, w: 80, h: 80 }, "black"), id: "fora" },
  ];
}
const ids = ["foto", "texto"];

test("group selection bounds include distinct layer types and exclude non-selected", () => {
  const art = artwork();
  assert.deepEqual(selectedBounds(art, ids), { x: 100, y: 120, w: 530, h: 300 });
  assert.equal(selectedBounds(art, ["foto"]), null);
  assert.equal(multiSelectable(shapeEl("decor", "frame", { x: 0, y: 0, w: 20, h: 20 }, "white")), false);
});

test("moving a group maintains relative gaps and does not alter other layers", () => {
  const initial = artwork();
  const next = moveSelectedElements(initial, ids, 20, 70, "carousel");
  assert.deepEqual(next.slice(0, 2).map(x => [x.x, x.y]), [[120, 190], [400, 290]]);
  assert.deepEqual(next[2], initial[2]);
  assert.deepEqual(initial, artwork());
});

test("moving a group clamps its combined bounding box to the canvas", () => {
  const next = moveSelectedElements(artwork(), ids, 5000, 5000, "carousel");
  assert.equal(Math.max(...next.slice(0, 2).map(x => x.x + x.w)), 1080);
  assert.equal(Math.max(...next.slice(0, 2).map(x => x.y + x.h)), 1350);
});

test("resizing group scales text, images, spacing and dimensions proportionally", () => {
  const next = scaleSelectedElements(artwork(), ids, 1.5, "carousel");
  assert.equal(next[0].type, "image");
  assert.deepEqual([next[0].x, next[0].y, next[0].w, next[0].h], [100, 120, 300, 450]);
  assert.deepEqual([next[1].x, next[1].y, next[1].w, next[1].h], [520, 270, 375, 120]);
  assert.equal(next[1].type === "text" && next[1].size, 60);
  assert.deepEqual(next[2], artwork()[2]);
});

test("scale respects canvas bounds, min dimensions and invalid values", () => {
  const art = artwork();
  const scaled = scaleSelectedElements(art, ids, 30, "carousel");
  assert.ok(Math.max(...scaled.slice(0, 2).map(x => x.x + x.w)) <= 1080);
  assert.ok(Math.max(...scaled.slice(0, 2).map(x => x.y + x.h)) <= 1350);
  assert.ok(scaleSelectedElements(art, ids, .00001, "carousel").every(x => x.w >= 14 && x.h >= 14));
  assert.equal(scaleSelectedElements(art, ids, NaN, "carousel"), art);
  assert.equal(moveSelectedElements(art, ids, NaN, 1, "carousel"), art);
});

test("layer order moves selected groups together and preserves their relative order", async () => {
  const { reorderSelectedElements } = await import("./multiSelection");
  const all = artwork();
  assert.deepEqual(reorderSelectedElements(all, ["foto"], "front").map(el => el.id), ["texto", "fora", "foto"]);
  assert.deepEqual(reorderSelectedElements(all, ["fora"], "back").map(el => el.id), ["fora", "foto", "texto"]);
  assert.deepEqual(reorderSelectedElements(all, ["foto", "texto"], "front").map(el => el.id), ["fora", "foto", "texto"]);
  assert.deepEqual(reorderSelectedElements(all, ["foto"], "forward").map(el => el.id), ["texto", "foto", "fora"]);
  assert.deepEqual(reorderSelectedElements(all, ["fora"], "backward").map(el => el.id), ["foto", "fora", "texto"]);
  assert.deepEqual(all, artwork());
});

test("moving an interleaved selection forward is stable and crosses each unselected element once", async () => {
  const { reorderSelectedElements } = await import("./multiSelection");
  const all = [...artwork(), { ...imageEl("free", "/extra.png", { x: 5, y: 5, w: 20, h: 30 }), id: "extra" }];
  const ids = ["foto", "fora"];
  assert.deepEqual(reorderSelectedElements(all, ids, "forward").map(el => el.id), ["texto", "foto", "extra", "fora"]);
  assert.deepEqual(reorderSelectedElements(all, ids, "backward").map(el => el.id), ["foto", "fora", "texto", "extra"]);
});
