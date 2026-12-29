import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { POSTER_FONTS, posterFont, WARP_KINDS, warpText, type GlyphFile } from "./warp";

const fontOf = (family: string) => JSON.parse(readFileSync(`content/social/contornos/${family.toLowerCase().replace(/ /g, "-")}.json`, "utf8")) as GlyphFile;
const span = (d: string) => {
  const n = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  const xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] as const;
};

test("letra deformada: em toda forma e fonte o desenho sai inteiro e perto da caixa", () => {
  for (const { family } of POSTER_FONTS) {
    const font = fontOf(family);
    for (const kind of WARP_KINDS) for (const amount of [-100, 0, 100]) {
      const [path] = warpText("Ninguém solta a mão, já!", font, 900, 700, { kind, amount, edge: 60, loose: 40 });
      assert.ok(path && !/NaN|Infinity/.test(path.d), `${family} ${kind} ${amount}`);
      const [x0, x1, y0, y1] = span(path.d);
      assert.ok(x0 > -90 && x1 < 990 && y0 > -90 && y1 < 790, `${family} ${kind} ${amount}: ${[x0, x1, y0, y1]}`);
    }
  }
});

test("letra deformada: mesmo texto, mesmo desenho; cor marcada vira um traço à parte; vazio não desenha", () => {
  const font = fontOf(posterFont("Fonte que não existe"));
  const o = { kind: "bojo", amount: 70, edge: 50, loose: 20 } as const;
  assert.deepEqual(warpText("Viver não cabe na folga", font, 800, 600, o), warpText("Viver não cabe na folga", font, 800, 600, o));
  assert.deepEqual(warpText("Viver {accent|livre}", font, 800, 600, o).map(p => p.color), [undefined, "accent"]);
  assert.deepEqual(warpText("  ", font, 800, 600, o), []);
});
