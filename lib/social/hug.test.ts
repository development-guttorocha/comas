import assert from "node:assert/strict";
import { test } from "node:test";
import { imageEl } from "./canvas";
import { hugBoxes, photosTogether, rounded, unionLoops } from "./hug";
import { pathStrokes } from "./pathPoints";
import { browserGeometry, photoArea } from "./photoMask";
import { textureFadeCss } from "./textureCss";

const big = { x: 100, y: 200, w: 600, h: 400 }, small = { x: 500, y: 450, w: 400, h: 300 };

test("two overlapping boxes become one outline with the steps between them", () => {
  const [loop, ...rest] = unionLoops([big, small]);
  assert.equal(rest.length, 0);
  assert.equal(loop!.length, 8);
  assert.deepEqual(unionLoops([big]).map(l => l.length), [4]);
  assert.equal(unionLoops([big, { x: 1200, y: 0, w: 50, h: 50 }]).length, 2);
});

test("a hole inside the boxes gets no outline", () => {
  const ring = [{ x: 0, y: 0, w: 300, h: 50 }, { x: 0, y: 250, w: 300, h: 50 }, { x: 0, y: 0, w: 50, h: 300 }, { x: 250, y: 0, w: 50, h: 300 }];
  assert.equal(unionLoops(ring).length, 1);
});

test("rounded corners stay on the outline, never outside it", () => {
  for (const [x, y] of rounded(unionLoops([big])[0]!, 60)) assert.ok(x >= 100 && x <= 700 && y >= 200 && y <= 600, `${x} ${y}`);
});

test("the hug is an editable closed path around the photos", () => {
  const line = hugBoxes([big, small], "accent", { pad: 20 });
  assert.equal(line.type, "path");
  assert.equal(line.closed, true);
  assert.ok(line.x < 80 && line.y < 180 && line.x + line.w > 920 && line.y + line.h > 770);
  assert.ok(pathStrokes(line.d)[0]!.length > 30);
});

test("only the photos that touch are hugged together", () => {
  const a = imageEl("free", "/a.webp", big), b = imageEl("free", "/b.webp", small), c = imageEl("free", "/c.webp", { x: 950, y: 1000, w: 50, h: 50 }), page = imageEl("free", "/d.webp", { x: 0, y: 0, w: 1080, h: 1350 });
  assert.deepEqual(photosTogether([page, a, b, c], a.id).map(e => e.id), [a.id, b.id]);
  assert.deepEqual(photosTogether([page, a, b, c], c.id).map(e => e.id), [c.id]);
});

test("a browser window keeps the bar out of the photo area", () => {
  const g = browserGeometry(800, 600), area = photoArea({ w: 800, h: 600, mask: "browser" });
  assert.deepEqual(area, { w: 800, h: 600 - g.bar });
  assert.ok(g.address.left > g.left + 3 * g.dot && g.address.left + g.address.width < 800);
});

test("a texture can fade to one side", () => {
  assert.match(String(textureFadeCss("top").maskImage), /to bottom/);
  assert.deepEqual(textureFadeCss(undefined), {});
});
