import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { canvasFromCompiled, ELEMENT_PRESETS, TEXT_STYLE_KEYS, type CanvasElement, type CanvasImageEl, type CanvasSlide, type CanvasTextEl } from "./canvas";
import { compileDocToSlides } from "./compileDoc";
import { syncRuns } from "./pageContinuity";
import { GENERAL_NICHE, NICHES, templateForNiche } from "./niches";
import { followPhoto, frontSrc, isFrontCutout, swapPhoto } from "./photoTrace";
import { STARTER_TEMPLATES } from "./starterTemplates";

const PHOTO = "/studio-resources/photos/cena-moda-7.webp", OTHER = "/studio-resources/photos/cena-moda-1.webp", LOOSE = "/studio-resources/photos/cena-inexistente.webp";
const img = (id: string, src: string, more: Partial<CanvasImageEl> = {}) => ({ id, type: "image", role: "image", x: 70, y: 300, w: 940, h: 700, rotation: 0, src, focusX: 40, focusY: 60, ...more }) as CanvasImageEl;
const at = (els: CanvasElement[], id: string) => els.find(e => e.id === id) as CanvasImageEl;

test("recorte da frente troca junto com a foto e sai quando a nova não tem recorte", () => {
  const els = [img("a", PHOTO), img("b", frontSrc(PHOTO)!, { y: 220, h: 780 })];
  assert.equal(at(swapPhoto(els, "a", OTHER), "b").src, frontSrc(OTHER));
  assert.equal(swapPhoto(els, "a", LOOSE).length, 1);
});

test("recorte da frente acompanha a foto que anda, cresce ou muda de enquadramento", () => {
  const before = [img("a", PHOTO), img("b", frontSrc(PHOTO)!, { y: 220, h: 780 })];
  const moved = followPhoto(before, [{ ...before[0]!, x: 100, y: 340 }, before[1]!]);
  assert.deepEqual([at(moved, "b").x, at(moved, "b").y, at(moved, "b").h], [100, 260, 780]);
  const big = at(followPhoto(before, [{ ...before[0]!, w: 470, h: 350 }, before[1]!]), "b");
  assert.deepEqual([big.w, big.h], [470, 390]);
  assert.equal(at(followPhoto(before, [{ ...before[0]!, zoom: 2 }, before[1]!]), "b").zoom, 2);
  const same = [...before];
  assert.equal(followPhoto(before, same), same);
});

test("palavra que atravessa a emenda muda nas duas páginas", () => {
  const word = (id: string, x: number) => ({ id, type: "text", role: "decor", x, y: 900, w: 1800, h: 500, rotation: 0, text: "lá fora", size: 400, run: "dia-1" }) as unknown as CanvasTextEl;
  const slide = (id: string, el: CanvasTextEl) => ({ id, elements: [el] }) as unknown as CanvasSlide;
  const one = slide("1", word("a", 180)), two = slide("2", word("b", -900));
  const next = syncRuns([{ ...one, elements: [{ ...one.elements[0]!, text: "respire", y: 920 } as CanvasElement] }, two], 0, one);
  const got = next[1]!.elements[0] as CanvasTextEl;
  assert.deepEqual([got.text, got.x, got.y, got.id], ["respire", -900, 920, "b"]);
});

test("contorno na frente e colunas vão no pincel de estilo; peças novas estão no menu", () => {
  for (const k of ["frontLine", "columns"]) assert.ok((TEXT_STYLE_KEYS as readonly string[]).includes(k));
  for (const id of ["faixa-arroba", "cursiva-bloco", "texto-colunas"]) assert.ok(ELEMENT_PRESETS.some(p => p.id === id));
});

test("todo recorte usado por um modelo existe e tem a foto dele na mesma página", () => {
  for (const base of STARTER_TEMPLATES.filter(t => t.family === "dia")) for (const niche of [GENERAL_NICHE, ...NICHES]) {
    const t = templateForNiche(base, niche);
    const canvas = canvasFromCompiled(compileDocToSlides(t.blocks), t.aspect, t.paletteId, 0, t.family, t.layouts, t.look);
    for (const slide of canvas.slides) for (const el of slide.elements) {
      if (el.type !== "image" || !isFrontCutout(el.src)) continue;
      assert.ok(existsSync(`public${el.src}`), el.src);
      assert.ok(slide.elements.some(p => p.type === "image" && frontSrc(p.src) === el.src), `${t.id} ${niche.id}`);
    }
  }
});
