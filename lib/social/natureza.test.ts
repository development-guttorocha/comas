import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { canvasFromCompiled, ELEMENT_PRESETS, readEcho, TEXT_STYLE_KEYS } from "./canvas";
import { compileDocToSlides } from "./compileDoc";
import { NATUREZA_COVERS } from "./ideiasNatureza";
import { staggerEm } from "./looseLines";
import { GENERAL_NICHE, NICHES, templateForNiche } from "./niches";
import { STARTER_TEMPLATES } from "./starterTemplates";

const OWN = STARTER_TEMPLATES.filter(t => t.family === "natureza");
const canvasOf = (t: (typeof STARTER_TEMPLATES)[number]) => canvasFromCompiled(compileDocToSlides(t.blocks), t.aspect, t.paletteId, 0, t.family, t.layouts, t.look);

test("Natureza-morta: capa própria e curta em cada nicho", () => {
  for (const [idea, covers] of Object.entries(NATUREZA_COVERS)) for (const kit of [GENERAL_NICHE, ...NICHES]) {
    const pair = covers[kit.id];
    assert.ok(pair, `${idea} ${kit.id}`);
    assert.ok(pair[0].split(" ").length <= 4 && pair[1].length <= 46, `${idea} ${kit.id}: ${pair.join(" / ")}`);
  }
});

test("Natureza-morta: em todos os nichos, o texto fica na página e as imagens existem", () => {
  assert.equal(OWN.length, 20);
  for (const kit of [GENERAL_NICHE, ...NICHES]) for (const t of OWN) {
    const canvas = canvasOf(templateForNiche(t, kit)), high = t.aspect === "story" ? 1920 : 1350;
    for (const s of canvas.slides) for (const el of s.elements) {
      if (el.type === "text") assert.ok(el.x >= 0 && el.x + el.w <= 1082 && el.y >= 0 && el.y + el.h <= high, `${kit.id} ${t.id}: ${el.text}`);
      if (el.type === "image") assert.ok(existsSync(`public${el.src}`), el.src);
    }
  }
});

test("Natureza-morta: a folha da pilha é um texto só, com as cópias giradas", () => {
  const card = canvasOf(OWN.find(t => t.id === "nat-toco")!).slides[0]!.elements.find(el => el.type === "text" && el.variant === "card");
  assert.ok(card?.type === "text" && card.echo?.turn && card.echo.n === 2 && card.corner === 0);
  assert.deepEqual(readEcho(card.echo), card.echo);
});

test("massinha, linhas soltas, fio e folhas têm peça pronta e seguem ao copiar estilo", () => {
  for (const key of ["clay", "stagger", "lineRule", "corner", "boxPad"]) assert.ok((TEXT_STYLE_KEYS as readonly string[]).includes(key), key);
  for (const id of ["letra-massinha", "frase-solta", "frase-fio", "folhas-pilha"]) assert.ok(ELEMENT_PRESETS.some(p => p.id === id), id);
  assert.equal(staggerEm(undefined, 3), 0);
  assert.ok(staggerEm(100, 1) > staggerEm(50, 1));
});
