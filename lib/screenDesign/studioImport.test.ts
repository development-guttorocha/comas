import test from "node:test";
import assert from "node:assert/strict";
import { screenLayoutToStudio } from "./studioImport";
import { paletteById, resolveColor } from "@/lib/social/canvas";

const frame = { type: "frame", x: 31, y: 72, w: 400, h: 300, fill: "#ffffff" };
const text = { type: "text", x: 12, y: 24, w: 132, h: 20, text: "Editável", fontSize: 16, fill: "#123abc" };

function pack(children: unknown[], images: Record<string, string> = {}) {
  return { format: "gutto-screen-layout", version: 1, name: "Exemplo", family: "Georgia", root: { ...frame, children }, images };
}

test("maps native canvas elements in draw order and resolves nested frame coordinates", () => {
  const nested = { ...frame, x: 20, y: 30, w: 200, h: 150, children: [text] };
  const image = { type: "image", x: 10, y: 10, w: 50, h: 50, image: "img0" };
  const base64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jfZ0AAAAASUVORK5CYII=";
  const { canvas, count, flattened } = screenLayoutToStudio(pack([nested, image], { img0: base64 }), "carousel");
  const [background, group, label, crop] = canvas.slides[0].elements;
  assert.equal(count, 4);
  assert.equal(flattened, 1);
  assert.deepEqual([background.type, group.type, label.type, crop.type], ["shape", "shape", "text", "image"]);
  assert.equal(background.x, 56);
  assert.equal(label.x, Math.round(56 + 32 * 2.42));
  assert.equal(label.y, Math.round(background.y + 54 * 2.42));
  assert.ok(label.type === "text");
  assert.equal(label.font, "serif");
  assert.equal(label.text, "Editável");
  assert.equal(resolveColor(label.color, paletteById(canvas.paletteId)), "#123abc");
  assert.ok(crop.type === "image");
  assert.equal(crop.src, `data:image/png;base64,${base64}`);
  assert.ok(canvas.slides[0].elements.every(el => el.role === "free"));
});

test("rejects unsupported layouts, image references, geometry and excessive layer count", () => {
  assert.throws(() => screenLayoutToStudio({ ...pack([]), version: 2 }, "story"), /Formato/);
  assert.throws(() => screenLayoutToStudio(pack([{ type: "image", x: 0, y: 0, w: 5, h: 5, image: "img0" }], { img0: "<svg/>" }), "story"), /imagem inválida/);
  assert.throws(() => screenLayoutToStudio(pack([{ ...text, w: -10 }]), "story"), /tamanho/);
  assert.throws(() => screenLayoutToStudio(pack(Array(201).fill(text)), "story"), /complexo/);
});

test("counts repeated crops against the serialized post size", () => {
  const crop = { type: "image", x: 0, y: 0, w: 5, h: 5, image: "img0" };
  const bytes = `iVBORw0KGgo${"A".repeat(750_000)}`;
  assert.throws(() => screenLayoutToStudio(pack([crop, crop, crop], { img0: bytes }), "story"), /grande demais/);
});
