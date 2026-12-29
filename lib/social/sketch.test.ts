import assert from "node:assert/strict";
import { test } from "node:test";
import { brushLayers, BRUSH_TIPS } from "./brush";
import { buildSlide, imageEl, type CanvasPathEl, type CanvasTextEl } from "./canvas";
import { traceMask } from "./contour";
import { DOODLES, doodle } from "./doodles";
import { pathStrokes, refitPath } from "./pathPoints";
import { groupStrokes, swapPhoto, traceFor, traceOver } from "./photoTrace";
import { SKETCH_CURVES, SKETCH_DEFAULT, sketchText } from "./sketch";

const page = (el: CanvasPathEl) => pathStrokes(el.d).flat().map(p => [el.x + (p.x / 1000) * el.w, el.y + (p.y / 1000) * el.h] as const);

test("a letra desenhada escreve todos os sinais do português e cabe na caixa", () => {
  const text = "Ação, você já põe à mão? Três avós: é 10% (ou R$ 5)!";
  for (const curve of SKETCH_CURVES) for (const voice of ["forma", "corrida"] as const) {
    const s = sketchText(text, 800, 600, { ...SKETCH_DEFAULT, voice, curve }, { upper: voice === "forma", align: "center" });
    assert.equal(s.letters.length, text.replace(/\s/g, "").length, `${voice} ${curve}`);
    assert.ok(s.ink.w <= 840 && s.ink.h <= 640, `${voice} ${curve}: ${Math.round(s.ink.w)}x${Math.round(s.ink.h)}`);
  }
});

test("mexer em uma letra não muda as outras", () => {
  const base = sketchText("hoje não", 600, 300, SKETCH_DEFAULT, { upper: true, align: "center" });
  const moved = sketchText("hoje não", 600, 300, { ...SKETCH_DEFAULT, letters: { 2: { dx: 30, dy: 0, r: 10, s: 120, color: "pop" } } }, { upper: true, align: "center" });
  base.letters.forEach((l, i) => { if (l.at !== 2) assert.deepEqual(l.box, moved.letters[i]!.box); });
  const at = base.letters.findIndex(l => l.at === 2);
  assert.notEqual(base.letters[at]!.box.x, moved.letters[at]!.box.x);
});

test("cada ponta pinta o traço", () => {
  for (const tip of BRUSH_TIPS) assert.ok(brushLayers([[0, 0], [60, 20], [140, 10]], 12, tip, 3).length, tip);
});

test("o traço lido em pontos volta igual, e refazer a caixa não move o desenho", () => {
  const el = doodle("setaVolta", { x: 100, y: 200, w: 300 }, "pop");
  const before = page(el), after = page({ ...el, ...refitPath(el, pathStrokes(el.d)) });
  assert.equal(before.length, after.length);
  before.forEach((p, i) => assert.ok(Math.hypot(p[0] - after[i]![0], p[1] - after[i]![1]) < 1.5));
});

test("todo rabisco tem pontos editáveis", () => {
  for (const id of Object.keys(DOODLES) as (keyof typeof DOODLES)[]) assert.ok(page(doodle(id, { x: 0, y: 0, w: 200 }, "pop")).length > 1, id);
});

test("o contorno acha a borda de uma forma cheia", () => {
  const w = 100, h = 100, on = new Uint8Array(w * h);
  for (let y = 25; y < 75; y++) for (let x = 25; x < 75; x++) on[y * w + x] = 1;
  const pts = traceMask({ w, h, on }, { least: 0.01, most: 1 })[0]!;
  assert.ok(pts.every(p => p.x > 220 && p.x < 780 && p.y > 220 && p.y < 780));
});

test("o contorno acompanha a foto e sai quando ela é trocada", () => {
  const img = imageEl("image", "/studio-resources/photos/cena-fitness-3.webp", { x: 0, y: 0, w: 1080, h: 1350 });
  const t = traceFor(img.src)!;
  const lines = traceOver(img, t.r, t.groups.map(groupStrokes), { color: "pop", strokeWidth: 10 }, i => `t${i}`);
  assert.ok(lines.length);
  for (const [x, y] of lines.flatMap(page)) assert.ok(x >= -2 && x <= 1082 && y >= -2 && y <= 1352);
  const next = swapPhoto([img, ...lines], img.id, "/outra.webp");
  assert.equal(next.length, 1);
});

test("os modelos do Traço Vivo não têm letra nem risco em imagem", () => {
  for (const id of ["tra-foto", "tra-letra", "tra-volta", "tra-balao"]) {
    const s = buildSlide({ kind: "cover", title: "Seu jeito é o seu formato", photos: "cena-fitness-3,corte-relogio" }, id, "portrait");
    assert.ok(s.elements.some(e => e.type === "text" && (e as CanvasTextEl).sketch), id);
    assert.ok(s.elements.some(e => e.type === "path"), id);
  }
});
