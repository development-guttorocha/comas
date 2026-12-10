import test from "node:test";
import assert from "node:assert/strict";
import { cleanStroke, dedupePoints, pathElFromStroke, pathNumbers, simplifyPoints, smoothPathD, PATH_VIEWBOX } from "./freehand";
import { scaleSelectedElements } from "./multiSelection";

const circle = (cx: number, cy: number, r: number, n = 120) =>
  Array.from({ length: n + 1 }, (_, i) => ({ x: cx + r * Math.cos((i / n) * Math.PI * 2), y: cy + r * Math.sin((i / n) * Math.PI * 2) }));

test("dedupePoints tira pontos colados e mantém o último ponto do arrasto", () => {
  const out = dedupePoints([{ x: 0, y: 0 }, { x: 0.2, y: 0.1 }, { x: 5, y: 0 }, { x: 5.4, y: 0 }]);
  assert.deepEqual(out, [{ x: 0, y: 0 }, { x: 5.4, y: 0 }]);
  assert.deepEqual(dedupePoints([{ x: Number.NaN, y: 1 }]), []);
});

test("simplifyPoints reduz uma reta cheia de pontos às duas pontas", () => {
  const line = Array.from({ length: 50 }, (_, i) => ({ x: i * 10, y: 100 + (i % 2 ? 0.3 : -0.3) }));
  const out = simplifyPoints(line, 1.5);
  assert.equal(out.length, 2);
  assert.deepEqual(out[0], line[0]);
  assert.deepEqual(out[1], line[49]);
});

test("simplifyPoints mantém os cantos de um zigue-zague", () => {
  const zig = [{ x: 0, y: 0 }, { x: 50, y: 50 }, { x: 100, y: 0 }, { x: 150, y: 50 }];
  assert.equal(simplifyPoints(zig, 2).length, 4);
});

test("cleanStroke de um círculo fica com bem menos pontos e continua redondo", () => {
  const pts = cleanStroke(circle(300, 300, 200));
  assert.ok(pts.length < 60 && pts.length >= 8, `pontos: ${pts.length}`);
  for (const p of pts) {
    const r = Math.hypot(p.x - 300, p.y - 300);
    assert.ok(Math.abs(r - 200) < 6, `raio ${r}`);
  }
});

test("smoothPathD gera curvas cúbicas passando pelos pontos", () => {
  assert.equal(smoothPathD([]), "");
  assert.equal(smoothPathD([{ x: 1, y: 2 }]), "M1 2 L1 2");
  assert.equal(smoothPathD([{ x: 1, y: 2 }, { x: 3, y: 4 }]), "M1 2 L3 4");
  const d = smoothPathD([{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 20, y: 0 }]);
  assert.match(d, /^M0 0 C[\d. -]+ 10 10 C[\d. -]+ 20 0$/);
});

test("pathElFromStroke normaliza o traço em 0..1000 dentro da caixa", () => {
  const el = pathElFromStroke(circle(500, 600, 200), { color: "accent", strokeWidth: 8 })!;
  assert.equal(el.type, "path");
  assert.equal(el.role, "free");
  assert.equal(el.color, "accent");
  assert.equal(el.strokeWidth, 8);
  assert.equal(el.opacity, undefined);
  // Caixa abraça o círculo com folga de meia espessura.
  assert.ok(Math.abs(el.x - (300 - 6)) <= 2 && Math.abs(el.w - (400 + 12)) <= 3, `${el.x} ${el.w}`);
  assert.ok(Math.abs(el.y - (400 - 6)) <= 2 && Math.abs(el.h - (400 + 12)) <= 3, `${el.y} ${el.h}`);
  const nums = pathNumbers(el.d);
  assert.ok(nums.length > 10);
  // Pontos de passagem (não os de controle) ficam dentro do viewBox.
  for (const n of nums) assert.ok(n > -40 && n < PATH_VIEWBOX + 40, `fora do viewBox: ${n}`);
  // O ponto inicial volta para a posição original no slide.
  const [mx, my] = nums;
  assert.ok(Math.abs(el.x + (mx! / PATH_VIEWBOX) * el.w - 700) < 3);
  assert.ok(Math.abs(el.y + (my! / PATH_VIEWBOX) * el.h - 600) < 3);
});

test("sublinhado reto ganha altura mínima e fica no meio da caixa", () => {
  const pts = Array.from({ length: 30 }, (_, i) => ({ x: 200 + i * 20, y: 900 }));
  const el = pathElFromStroke(pts, { color: "black", strokeWidth: 34, opacity: 0.5 })!;
  assert.ok(el.h >= 34);
  assert.equal(el.opacity, 0.5);
  const nums = pathNumbers(el.d);
  for (let i = 1; i < nums.length; i += 2) assert.ok(Math.abs(nums[i]! - 500) < 30, `y ${nums[i]}`);
});

test("toque sem arrasto vira um pingo; sem pontos não cria nada", () => {
  const dot = pathElFromStroke([{ x: 100, y: 100 }], { color: "primary", strokeWidth: 10 })!;
  assert.match(dot.d, /^M[\d.]+ [\d.]+ L[\d.]+ [\d.]+$/);
  assert.equal(pathElFromStroke([], { color: "primary", strokeWidth: 10 }), null);
});

test("redimensionar seleção com traço escala a caixa e preserva o d", () => {
  const a = pathElFromStroke(circle(300, 300, 100), { color: "primary", strokeWidth: 8 })!;
  const b = pathElFromStroke(circle(700, 700, 100), { color: "primary", strokeWidth: 8 })!;
  const out = scaleSelectedElements([a, b], [a.id, b.id], 1.2, "carousel");
  const a2 = out[0]!;
  assert.equal(a2.type, "path");
  assert.ok(a2.w > a.w);
  if (a2.type === "path") {
    assert.equal(a2.d, a.d);
    assert.equal(a2.strokeWidth, 8);
  }
});
