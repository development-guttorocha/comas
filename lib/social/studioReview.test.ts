import assert from "node:assert/strict";
import test from "node:test";
import { buildSlide, LAYOUTS, paletteById, textEl, type CanvasSlide } from "./canvas";
import { minAutoFitSize, reviewStudioCanvas, textOverflowsBox } from "./studioReview";

const palette = paletteById(undefined);
const review = (slides: CanvasSlide[]) => reviewStudioCanvas({ version: 1, paletteId: "x", slides }, palette, "carousel", "legenda");

test("piso do autoajuste é 38% (mínimo 16px), igual ao CanvasSlideView", () => {
  assert.equal(minAutoFitSize(100), 38);
  assert.equal(minAutoFitSize(30), 16);
});

test("avisa texto que não cabe na caixa nem no menor tamanho, com o número da página", () => {
  const ok = buildSlide({ kind: "cover", title: "Título curto" }, "manchete", "carousel");
  const long = "Um texto enorme que alguém colou inteiro aqui ".repeat(12);
  const cut: CanvasSlide = {
    ...ok,
    id: "cortada",
    elements: [...ok.elements, textEl("body", long, { x: 100, y: 900, w: 400, h: 80 }, { size: 40 })],
  };
  assert.equal(textOverflowsBox(cut.elements.at(-1) as never), true);

  const issues = review([ok, cut]).filter(i => i.id.startsWith("clipped_"));
  assert.equal(issues.length, 1);
  assert.equal(issues[0]!.slideIndex, 1);
  assert.match(issues[0]!.title, /Texto cortado na página 2/);
  assert.match(issues[0]!.detail, /não cabe na caixa/);
});

test("texto que cabe reduzindo a letra não gera aviso", () => {
  const el = textEl("title", "Uma frase de tamanho normal", { x: 0, y: 0, w: 500, h: 120 }, { size: 120 });
  assert.equal(textOverflowsBox(el), false);
  assert.equal(textOverflowsBox(textEl("title", "", { x: 0, y: 0, w: 10, h: 10 })), false);
});

test("layouts prontos não disparam o aviso de texto cortado", () => {
  const content = { kind: "cover" as const, eyebrow: "dica rápida", title: "Como escrever um bom título para o seu post", subtitle: "Três passos simples", image: "https://example.com/a.jpg" };
  const slides = LAYOUTS.map(l => buildSlide(content, l.id, "carousel"));
  assert.deepEqual(review(slides).filter(i => i.id.startsWith("clipped_")).map(i => i.title), []);
});
