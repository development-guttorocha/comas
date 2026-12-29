import assert from "node:assert/strict";
import { test } from "node:test";
import type { CanvasElement, CanvasSlide } from "./canvas";
import { continueOnNextPage, placeCutoutInFront } from "./pageContinuity";

const el = (id: string, x: number, w: number, extra: object = {}) => ({ id, type: "image", role: "image", src: `/${id}.webp`, x, y: 0, w, h: 100, rotation: 0, opacity: 1, ...extra }) as unknown as CanvasElement;
const page = (id: string, elements: CanvasElement[]) => ({ id, name: id, layout: "x", background: "background", elements }) as unknown as CanvasSlide;

test("a parte que sai pela direita entra pela esquerda da próxima página, atrás do texto", () => {
  const text = el("t", 100, 400, { type: "text", role: "title" });
  const [a, b] = continueOnNextPage([page("a", [el("fita", 800, 600)]), page("b", [el("fundo", 0, 1080), text])], 0, ["fita"], 1080)!;
  assert.equal(a!.elements[0]!.x, 800);
  assert.equal(b!.elements[1]!.x, 800 - 1080);
  assert.equal(b!.elements[2]!.id, "t");
  assert.notEqual(b!.elements[1]!.id, "fita");
});

test("peça que não passa da borda é encostada nela, metade de cada lado", () => {
  const [a, b] = continueOnNextPage([page("a", [el("p", 100, 400)]), page("b", [])], 0, ["p"], 1080)!;
  assert.equal(a!.elements[0]!.x, 880);
  assert.equal(b!.elements[0]!.x, -200);
});

test("última página, seleção vazia, peça travada e assinatura não continuam", () => {
  const pages = [page("a", [el("p", 100, 400, { locked: true }), el("s", 900, 400, { role: "chrome" })]), page("b", [])];
  assert.equal(continueOnNextPage(pages, 1, ["p"], 1080), null);
  assert.equal(continueOnNextPage(pages, 0, [], 1080), null);
  assert.equal(continueOnNextPage(pages, 0, ["p", "s"], 1080), null);
});

test("o recorte entra acima dos textos, abaixo da assinatura e preso à foto", () => {
  const slide = page("a", [el("foto", 0, 1080), el("t", 0, 500, { type: "text", role: "title" }), el("s", 0, 100, { role: "chrome" })]);
  const out = placeCutoutInFront(slide, "foto", "/foto.webp", "/recorte.webp")!;
  assert.deepEqual(out.elements.map(e => e.role), ["image", "title", "free", "chrome"]);
  assert.equal(out.elements[0]!.groupId, out.elements[2]!.groupId);
  assert.equal(placeCutoutInFront(slide, "foto", "/outra.webp", "/recorte.webp"), null);
});

test("foto com borda: o recorte ocupa a área de dentro e casa com a foto de trás", () => {
  const slide = page("a", [el("foto", 100, 400, { borderWidth: 20, h: 300, y: 50 })]);
  const front = placeCutoutInFront(slide, "foto", "/foto.webp", "/recorte.webp")!.elements[1]!;
  assert.deepEqual([front.x, front.y, front.w, front.h], [120, 70, 360, 260]);
  assert.equal((front as { borderWidth?: number }).borderWidth, undefined);
});
