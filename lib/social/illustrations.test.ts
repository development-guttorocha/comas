import assert from "node:assert/strict";
import test from "node:test";
import { ELEMENT_DOCK_GROUPS, ELEMENT_PRESETS, type CanvasPathEl } from "./canvas";
import { searchElements } from "./elementSearch";
import { groupColors, recolorElement } from "./groupColors";
import { illo, ILLO_IDS, ILLOS } from "./illustrations";
import { pathStrokes, refitPath } from "./pathPoints";
import { tubeLayers } from "./tube";

test("toda ilustração é feita de traços com pontos e entra no painel e na busca", () => {
  const dock = ELEMENT_DOCK_GROUPS.find(g => g.id === "ilustracoes")!.presets;
  for (const id of ILLO_IDS) {
    const preset = ELEMENT_PRESETS.find(p => p.id === `ilustra-${id}`)!;
    assert.ok(dock.includes(preset.id), id);
    const all = preset.all!("carousel");
    assert.ok(all.every(el => el.type === "path" && pathStrokes(el.d).some(s => s.length > 1)), id);
    assert.equal(new Set(all.map(el => el.groupId)).size, 1, id);
    for (const el of all) assert.ok(el.x > -40 && el.x + el.w < 1120 && el.y > -40 && el.y + el.h < 1390, id);
    assert.ok(searchElements(ILLOS[id].label, 60).flatMap(g => g.hits).some(h => h.kind === "preset" && h.presetId === preset.id), id);
  }
});

test("mudar uma cor do grupo muda todas as partes que a usam", () => {
  const els = illo("cobra", { x: 0, y: 0, w: 400 }, { colors: { main: "accent" } });
  const next = els.map(el => recolorElement(el, "accent", "#123456"));
  assert.ok(groupColors(els).includes("accent"));
  assert.ok(!groupColors(next).includes("accent") && groupColors(next).includes("#123456"));
  assert.equal(groupColors(next).length, groupColors(els).length);
});

test("abrir e fechar a forma mantém os pontos no lugar", () => {
  const el = illo("raio", { x: 100, y: 100, w: 300 })[0] as CanvasPathEl;
  const open = { ...el, closed: undefined };
  const moved = { ...open, ...refitPath(open, pathStrokes(el.d)) };
  assert.equal(pathStrokes(moved.d)[0]!.length, pathStrokes(el.d)[0]!.length);
  const p = (e: CanvasPathEl) => { const q = pathStrokes(e.d)[0]![0]!; return [e.x + (q.x / 1000) * e.w, e.y + (q.y / 1000) * e.h]; };
  p(moved).forEach((v, i) => assert.ok(Math.abs(v - p(el)[i]!) < 3));
});

test("traço grosso: a emenda para o contorno antes da ponta", () => {
  const line = Array.from({ length: 40 }, (_, i) => [i * 10, 0] as const);
  const right = (butt: boolean, kind: string) => Math.max(...tubeLayers(line, { width: 60, edge: 8, butt }).filter(l => l.kind === kind).flatMap(l => [...l.d.matchAll(/[ML](-?[\d.]+)/g)].map(m => Number(m[1]))));
  assert.ok(right(true, "edge") < right(true, "body"));
  assert.ok(right(false, "edge") > right(false, "body"));
});
