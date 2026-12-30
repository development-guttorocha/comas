import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { canvasFromCompiled, ELEMENT_PRESETS, TEXT_STYLE_KEYS } from "./canvas";
import { compileDocToSlides } from "./compileDoc";
import { TECLA_COVERS } from "./ideiasTecla";
import { GENERAL_NICHE, NICHES, templateForNiche } from "./niches";
import { STARTER_TEMPLATES } from "./starterTemplates";

const OWN = STARTER_TEMPLATES.filter(t => t.family === "tecla");
const canvasOf = (t: (typeof STARTER_TEMPLATES)[number]) => canvasFromCompiled(compileDocToSlides(t.blocks), t.aspect, t.paletteId, 0, t.family, t.layouts, t.look);

test("Mesma Tecla: capa própria e curta em cada nicho", () => {
  for (const [idea, covers] of Object.entries(TECLA_COVERS)) for (const kit of [GENERAL_NICHE, ...NICHES]) {
    const pair = covers[kit.id];
    assert.ok(pair, `${idea} ${kit.id}`);
    assert.ok(pair[0].length <= 44 && pair[1].length <= 34, `${idea} ${kit.id}: ${pair.join(" / ")}`);
  }
});

test("Mesma Tecla: em todos os nichos, o texto fica na página e as imagens existem", () => {
  assert.equal(OWN.length, 20);
  for (const kit of [GENERAL_NICHE, ...NICHES]) for (const t of OWN) {
    const canvas = canvasOf(templateForNiche(t, kit)), high = t.aspect === "story" ? 1920 : 1350;
    for (const s of canvas.slides) for (const el of s.elements) {
      if (el.type === "text") assert.ok(el.x >= 0 && el.x + el.w <= 1082 && el.y >= 0 && el.y + el.h <= high, `${kit.id} ${t.id}: ${el.text} ${el.x} ${el.y} ${el.w} ${el.h}`);
      if (el.type === "image") assert.ok(existsSync(`public${el.src}`), el.src);
    }
  }
});

test("Mesma Tecla: a capa traz a palavra em três adesivos ovais, cada um editável", () => {
  const els = canvasOf(OWN.find(t => t.id === "tec-repete-serie")!).slides[0]!.elements;
  const ovals = els.filter(el => el.type === "text" && el.oval);
  assert.equal(ovals.length, 3);
  assert.ok(ovals.every(el => el.type === "text" && el.text === "repete" && el.dash === "inside"));
});

test("borda ondulada, tracejado, oval e justificado têm peça pronta e seguem ao copiar estilo", () => {
  for (const key of ["wave", "dash", "oval", "justify"]) assert.ok((TEXT_STYLE_KEYS as readonly string[]).includes(key), key);
  for (const id of ["tarja-tracejada", "adesivo-oval", "cartao-ondulado", "oval-ondulado"]) assert.ok(ELEMENT_PRESETS.some(p => p.id === id), id);
});
