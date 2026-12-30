import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync } from "node:fs";
import { buildSlide, contrastRatio, ELEMENT_PRESETS, paletteById, type CanvasTextEl } from "./canvas";
import { CUTOUTS } from "./cutouts";
import { giantOf } from "./entreLayouts";
import { MEIA_COVERS, MEIA_IDEAS } from "./ideiasMeia";
import { hexOf, hslOf, photoColorOf, photoColors, photoPaletteId, tonalPalette } from "./photoPalette";

test("a paleta tirada de qualquer cor continua legível", () => {
  for (let h = 0; h < 360; h += 15) for (const [r, g, b] of [[1, 0.5, 0.2], [0.4, 0.35, 0.3], [0.1, 0.1, 0.12], [0.97, 0.95, 0.9]] as const) {
    const turn = [r, g, b, r, g, b], k = Math.floor(h / 120), hex = hexOf(turn[k]! * 255, turn[k + 1]! * ((h % 120) / 120) * 255, turn[k + 2]! * 255), p = tonalPalette(hex);
    for (const c of [p.accent, p.accentSoft, p.primary, p.muted]) { assert.ok(contrastRatio(c, p.background) >= 4.5, `${hex} ${c}`); assert.ok(contrastRatio(c, p.surface) >= 4.5, `${hex} ${c} surface`); }
  }
});

test("o post guarda a cor da foto no id da paleta", () => {
  const id = photoPaletteId("#8A6B4F");
  assert.equal(id, "foto-8a6b4f"); assert.equal(photoColorOf(id), "#8A6B4F");
  assert.equal(photoColorOf("mei_areia"), undefined); assert.equal(photoColorOf("foto-xyz"), undefined);
  assert.deepEqual(paletteById(id), tonalPalette("#8A6B4F"));
});

test("as cores da foto vêm da mais presente para a menos, sem repetir tom", () => {
  const px: number[] = [], add = (n: number, c: number[]) => { for (let i = 0; i < n; i++) px.push(...c, 255); };
  add(600, [70, 110, 160]); add(250, [80, 120, 170]); add(300, [170, 90, 60]); add(200, [255, 255, 255]); add(200, [0, 0, 0]);
  const out = photoColors(px), hue = (hex: string) => { const n = Number.parseInt(hex.slice(1), 16); return hslOf((n >> 16) & 255, (n >> 8) & 255, n & 255)[0]; };
  assert.equal(out.length, 2); assert.ok(Math.abs(hue(out[0]!) - 213) < 12); assert.ok(Math.abs(hue(out[1]!) - 16) < 12);
  assert.deepEqual(photoColors([0, 0, 0, 0]), []);
  const dull: number[] = []; for (let i = 0; i < 400; i++) dull.push(...(i % 2 ? [128, 128, 130] : [116, 122, 132]), 255);
  assert.equal(photoColors(dull).length, 1, "dois cinzas são a mesma cor");
});

test("a palavra da capa cabe e a etiqueta é curta, em todos os nichos", () => {
  for (const [id, byNiche] of Object.entries(MEIA_COVERS)) {
    assert.equal(Object.keys(byNiche).length, 19, id);
    for (const [niche, [title, label]] of Object.entries(byNiche)) {
      assert.ok(title.split(/\s+/).length <= 8, `${id}/${niche}: ${title}`); assert.ok(label.length <= 34, `${id}/${niche}: ${label}`);
      assert.ok(giantOf(title).giant.length <= 12, `${id}/${niche}: ${giantOf(title).giant}`);
    }
  }
});

test("cada nicho tem um recorte que existe, e os três vãos estão na pasta", () => {
  for (const idea of MEIA_IDEAS) for (const id of Object.values(idea.nicheCuts ?? {})) assert.ok(CUTOUTS.includes(id), id);
  for (const id of ["patio", "escada", "arco"]) assert.ok(existsSync(`public/studio-resources/vaos/${id}.webp`), id);
});

test("o título começa em minúscula, menos quando é sigla", () => {
  const first = (title: string) => (buildSlide({ kind: "cover", title, typeSet: "mei_sussurro" } as never, "mei-quieta", "carousel").elements.find(e => e.type === "text" && e.role === "title") as CanvasTextEl).text;
  assert.equal(first("Poste menos e apareça melhor")[0], "p"); assert.ok(first("ENEM pede uma ideia clara").startsWith("ENEM"));
});

test("as peças em grupo entram juntas", () => {
  for (const id of ["frase-duas-vozes", "frase-vao", "foto-deitada"]) {
    const els = ELEMENT_PRESETS.find(p => p.id === id)!.all!("carousel");
    assert.ok(els.length >= 2, id); assert.equal(new Set(els.map(e => e.groupId)).size, 1, id); assert.ok(els[0]!.groupId, id);
  }
});
