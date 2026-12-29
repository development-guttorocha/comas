import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { BEAD_IDS, beadSrc } from "./letterBeads";
import { pixelMosaicUrl, wornMaskUrl } from "./grainPng";
import { VEILS, veilCss } from "./textureCss";

test("toda letra do alfabeto de miçangas tem arquivo", () => {
  for (const id of BEAD_IDS) assert.ok(existsSync(`public/studio-resources/letras/letra-${id}.webp`), id);
});

test("texto em português vira miçanga, com acento e cedilha", () => {
  for (const ch of "FEITO À MÃO, CORAÇÃO É VOCÊ!".replace(/[\s,]/g, "")) assert.ok(beadSrc(ch), ch);
  assert.equal(beadSrc("ç"), beadSrc("Ç"));
  assert.equal(beadSrc("@"), null);
});

test("tinta gasta, mosaico e luz vazada saem sempre iguais, para a tela e o PNG baterem", () => {
  assert.match(wornMaskUrl(), /^url\("data:image\/png;base64,/);
  assert.notEqual(pixelMosaicUrl(0.2), pixelMosaicUrl(1));
  assert.equal(pixelMosaicUrl(0.2), pixelMosaicUrl(0.2));
  for (const v of VEILS) assert.ok(veilCss(v.id, "#FF0000").backgroundImage, v.id);
});
