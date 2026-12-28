import assert from "node:assert/strict";
import { test } from "node:test";
import { CANVAS_MARGIN, CANVAS_SIZE, imageEl, shapeEl } from "./canvas";
import { snapGuides, snapMove, snapResize, snapTargets } from "./snapping";

const { width: W, height: H } = CANVAS_SIZE.carousel;
const other = shapeEl("free", "rect", { x: 200, y: 300, w: 200, h: 100 }, "accent");
const min = { w: 90, h: 44 };

test("gruda no centro da página e mostra a linha", () => {
  const targets = snapTargets([], [], "carousel");
  const box = snapMove({ x: W / 2 - 100 + 5, y: 200, w: 200, h: 80 }, targets, 8);
  assert.equal(box.x, W / 2 - 100);
  assert.equal(box.y, 200);
  assert.deepEqual(snapGuides(box, targets), [{ axis: "x", at: W / 2, from: 0, to: H }]);
});

test("longe de tudo não gruda nem mostra linha", () => {
  const targets = snapTargets([other], [], "carousel");
  const box = { x: 611, y: 777, w: 133, h: 61 };
  assert.deepEqual(snapMove(box, targets, 8), box);
  assert.deepEqual(snapGuides(box, targets), []);
});

test("gruda na borda de outro elemento e a linha cobre os dois", () => {
  const targets = snapTargets([other], [], "carousel");
  const box = snapMove({ x: 204, y: 600, w: 211, h: 90 }, targets, 8);
  assert.equal(box.x, 200);
  assert.deepEqual(snapGuides(box, targets), [{ axis: "x", at: 200, from: 300, to: 690 }]);
});

test("o próprio elemento, o fundo inteiro e o que está girado não atrapalham", () => {
  const full = imageEl("image", "/a.png", { x: 0, y: 0, w: W, h: H });
  const own = snapTargets([other, full], [other.id], "carousel");
  assert.equal(own.x.length, 3);
  const turned = snapTargets([{ ...other, rotation: 10 }], [], "carousel");
  assert.deepEqual(turned.x.slice(3).map(l => l.at), [300]);
});

test("redimensionar move só a borda puxada", () => {
  const targets = snapTargets([other], [], "carousel");
  assert.deepEqual(snapResize({ x: 100, y: 700, w: 296, h: 90 }, "e", targets, 8, min), { x: 100, y: 700, w: 300, h: 90 });
  assert.deepEqual(snapResize({ x: CANVAS_MARGIN + 4, y: 700, w: 300, h: 90 }, "w", targets, 8, min), { x: CANVAS_MARGIN, y: 700, w: 304, h: 90 });
});

test("redimensionar respeita o tamanho mínimo", () => {
  const targets = snapTargets([other], [], "carousel");
  const box = { x: 114, y: 700, w: 90, h: 90 };
  assert.deepEqual(snapResize(box, "e", targets, 8, min), box);
});

test("o centro da página ganha de um vizinho quase no mesmo lugar", () => {
  const near = shapeEl("free", "rect", { x: 238, y: 300, w: 605, h: 100 }, "accent");
  const box = snapMove({ x: 443, y: 700, w: 200, h: 80 }, snapTargets([near], [], "carousel"), 8);
  assert.equal(box.x, W / 2 - 100);
});
