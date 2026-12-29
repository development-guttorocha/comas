import assert from "node:assert/strict";
import test from "node:test";
import { aspectFor, clearAround, fillHoles, placeText, snapColor, textMask } from "./importPost";

const paint = (width: number, height: number, at: (x: number, y: number) => [number, number, number]) => {
  const data = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(at(x, y), (y * width + x) * 3);
  return { data, width, height };
};

test("o formato vem da proporção da arte", () => {
  assert.equal(aspectFor(1080, 1350), "carousel");
  assert.equal(aspectFor(1080, 1440), "portrait");
  assert.equal(aspectFor(600, 610), "square");
  assert.equal(aspectFor(720, 1280), "story");
});

test("a cor lida pela IA é trocada pela dos pixels", () => {
  const p = paint(40, 40, x => (x < 30 ? [250, 204, 21] : [10, 10, 10]));
  assert.equal(snapColor(p, { x: 0, y: 0, w: 40, h: 40 }, "#F0C020"), "#FACC15");
  assert.equal(snapColor(p, { x: 0, y: 0, w: 40, h: 40 }, "#0000FF"), "#0000FF");
  assert.equal(snapColor(p, { x: 0, y: 0, w: 40, h: 40 }, "azul"), undefined);
});

test("as letras saem da foto e o fundo volta no lugar", () => {
  const p = paint(80, 80, (x, y) => (x > 30 && x < 50 && y > 35 && y < 45 ? [255, 255, 255] : [40, 90, 160]));
  const mask = textMask(p, [{ box: { x: 28, y: 32, w: 24, h: 16 }, color: "#FFFFFF", size: 12 }]);
  const out = fillHoles(p, mask);
  const i = (40 * 80 + 40) * 3;
  assert.ok(Math.abs(out[i]! - 40) < 4 && Math.abs(out[i + 2]! - 160) < 4);
  assert.deepEqual([...out.subarray(0, 3)], [40, 90, 160]);
});

test("o recorte perde a cor chapada em volta, mas não a mesma cor dentro dele", () => {
  const p = paint(40, 40, (x, y) => { const r = Math.hypot(x - 20, y - 20); return r < 4 || r > 14 ? [255, 255, 255] : [200, 0, 0]; });
  const out = clearAround(p)!;
  assert.equal(out[3], 0);
  assert.equal(out[(20 * 40 + 20) * 4 + 3], 255);
  assert.equal(clearAround(paint(40, 40, (x, y) => [x * 6, y * 6, 90])), null);
});

test("o texto refeito ocupa a caixa do original", () => {
  const one = placeText({ text: "SEMANA", font: "Inter", weight: 700, upper: true }, { x: 100, y: 100, w: 400, h: 74 }) as { size: number; y: number };
  assert.ok(one.size > 85 && one.size < 115, String(one.size));
  assert.ok(one.y < 100);
  const three = placeText({ text: "uma linha\\nduas linhas\\ntrês linhas", font: "Lora" }, { x: 0, y: 0, w: 300, h: 180 }) as { lineHeight: number; text: string };
  assert.ok(three.lineHeight >= 0.86 && three.lineHeight <= 1.7);
  assert.equal(three.text.split("\n").length, 3);
});
