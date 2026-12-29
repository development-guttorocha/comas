import assert from "node:assert/strict";
import { test } from "node:test";
import { CANVAS_SIZE, ELEMENT_PRESETS, TEXT_STYLE_KEYS } from "./canvas";
import { searchElements } from "./elementSearch";
import { stickerSet, type StickerSet } from "./figurinhaLayouts";
import { TYPE_SETS } from "./typeSets";

test("figurinhas: cada peça é um grupo só, dentro da página, e a busca acha", () => {
  const { width, height } = CANVAS_SIZE.carousel;
  for (const id of ["giro", "icones", "papel", "certo"] as StickerSet[]) {
    const els = stickerSet(id, width, height);
    assert.equal(new Set(els.map(e => e.groupId)).size, 1, id);
    for (const e of els) assert.ok(e.x >= 0 && e.y >= 0 && e.x + e.w <= width && e.y + e.h <= height, id);
    const label = ELEMENT_PRESETS.find(p => p.id === `figurinha-${id}`)!.label;
    assert.ok(JSON.stringify(searchElements(label)).includes(`figurinha-${id}`), label);
  }
});

test("letra de adesivo: contorno chapado que acompanha a troca de layout", () => {
  const el = ELEMENT_PRESETS.find(p => p.id === "letra-adesivo")!.make("carousel");
  assert.ok(el.type === "text" && el.variant === "contour" && el.rimFlat && el.rim! > 5.5);
  for (const key of ["rim", "rimFlat"] as const) assert.ok((TEXT_STYLE_KEYS as readonly string[]).includes(key));
});

test("conjuntos de fontes não repetem id: o segundo nunca seria usado", () => {
  assert.equal(new Set(TYPE_SETS.map(t => t.id)).size, TYPE_SETS.length);
});
