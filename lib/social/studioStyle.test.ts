import assert from "node:assert/strict";
import test from "node:test";
import { CANVAS_PALETTES, canvasFromCompiled, layoutById } from "./canvas";
import { compileDocToSlides } from "./compileDoc";
import { CURRENT_FAMILIES, familyOrderFor, nextPaletteInFamily, palettesForFamily, pickStudioStyle } from "./studioStyle";
import { STARTER_STUDIO_DOC } from "./studioTypes";
import { TEMPLATE_PRESET_OPTIONS } from "./types";

const paletteIds = new Set(CANVAS_PALETTES.map(p => p.id));

test("every current family has its own palettes, all of them real", () => {
  for (const family of CURRENT_FAMILIES) {
    const palettes = palettesForFamily(family);
    assert.ok(palettes.length > 0, family);
    for (const id of palettes) assert.ok(paletteIds.has(id), `${family}: ${id}`);
  }
});

test("AI options use only the current families, one different family per option", () => {
  for (const { value: preset } of TEMPLATE_PRESET_OPTIONS) {
    const picks = [0, 1, 2].map(i => pickStudioStyle(preset, i, i));
    for (const pick of picks) {
      assert.ok(CURRENT_FAMILIES.includes(pick.family), `${preset}: ${pick.family}`);
      assert.ok(palettesForFamily(pick.family).includes(pick.paletteId), `${preset}: ${pick.paletteId}`);
    }
    assert.equal(new Set(picks.map(p => p.family)).size, 3, preset);
    assert.equal(familyOrderFor(preset).length, CURRENT_FAMILIES.length);
  }
});

test("a generated document is laid out in the picked family", () => {
  const compiled = compileDocToSlides(STARTER_STUDIO_DOC.blocks);
  for (const family of CURRENT_FAMILIES) {
    const canvas = canvasFromCompiled(compiled, "carousel", palettesForFamily(family)[0], 0, family);
    for (const slide of canvas.slides) assert.equal(layoutById(slide.layoutId).family, family, `${family}: ${slide.layoutId}`);
  }
});

test("Trocar visual keeps the option in its family", () => {
  const [first, second] = palettesForFamily("duo");
  if (second) assert.equal(nextPaletteInFamily("duo", first!), second);
  assert.equal(nextPaletteInFamily(undefined, "x"), "x");
});
