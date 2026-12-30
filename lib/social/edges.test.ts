import assert from "node:assert/strict";
import { test } from "node:test";
import { dashGap, edgeCss, wavyBox, wavyOval } from "./edges";

const ends = (d: string) => [...d.matchAll(/(?:M|0 0 1) (-?[\d.]+) (-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])] as const);

test("a borda ondulada fecha e não sai da caixa", () => {
  for (const [w, h, size] of [[600, 400, 60], [300, 900, 40], [80, 80, 200]] as const) {
    for (const d of [wavyBox(w, h, size), wavyOval(w, h, size)]) {
      const pts = ends(d);
      assert.ok(pts.length > 4 && !d.includes("NaN"), d.slice(0, 80));
      assert.deepEqual(pts[0], pts.at(-1), "fecha no ponto de partida");
      assert.ok(pts.every(([x, y]) => x >= 0 && y >= 0 && x <= w && y <= h));
    }
  }
});

test("as ondas da oval têm quase o mesmo tamanho", () => {
  const pts = ends(wavyOval(900, 500, 60)), steps = pts.slice(1).map(([x, y], i) => Math.hypot(x - pts[i]![0], y - pts[i]![1]));
  assert.ok(Math.max(...steps) / Math.min(...steps) < 1.12);
});

test("o tracejado vai na beira ou por dentro", () => {
  assert.deepEqual(edgeCss(0, "#000"), {});
  assert.equal(edgeCss(3, "#000").border, "3px solid #000");
  assert.equal(edgeCss(3, "#000", "edge").border, "3px dashed #000");
  const inside = edgeCss(4, "#000", "inside");
  assert.equal(inside.border, undefined);
  assert.equal(inside.outlineOffset, `-${dashGap(4) + 4}px`);
});
