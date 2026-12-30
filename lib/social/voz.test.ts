import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSlide, ELEMENT_PRESETS, TEXT_STYLE_KEYS, type CanvasTextEl } from "./canvas";
import { searchElements } from "./elementSearch";
import { VOZ_COVERS } from "./ideiasVoz";
import { followPath, pathStrokes } from "./pathPoints";

const preset = (id: string) => ELEMENT_PRESETS.find(p => p.id === id)!.make("carousel") as CanvasTextEl;

test("letra protagonista: as peças continuam texto e a busca as acha", () => {
  assert.ok(pathStrokes(followPath(preset("texto-contorno")).d)[0]!.length >= 3);
  assert.ok(preset("letra-neon").glow! > 0);
  assert.equal(preset("letra-abraco").warp, "abraco");
  for (const [word, id] of [["neon", "letra-neon"], ["abraça", "letra-abraco"], ["anda num traço", "texto-contorno"]] as const) {
    assert.equal(preset(id).type, "text");
    assert.ok(JSON.stringify(searchElements(word)).includes(id), word);
  }
  for (const key of ["glow", "glowColor"] as const) assert.ok((TEXT_STYLE_KEYS as readonly string[]).includes(key));
});

test("texto no contorno: o caminho dá a volta na pessoa e fica dentro da página", () => {
  for (const aspect of ["carousel", "story"] as const) {
    const slide = buildSlide({ kind: "cover", title: "Comece hoje", subtitle: "Quem espera a hora certa espera para sempre" }, "voz-volta", aspect);
    const el = slide.elements.find((e): e is CanvasTextEl => e.type === "text" && !!e.follow)!;
    const pts = pathStrokes(el.follow!)[0]!;
    assert.ok(pts.length > 8 && pts[0]!.x < pts.at(-1)!.x);
    assert.ok(el.x >= 0 && el.y >= 0 && el.x + el.w <= 1080);
    // Começa e termina embaixo; o ponto mais alto fica no meio.
    const topAt = pts.reduce((a, p, i) => (p.y < pts[a]!.y ? i : a), 0);
    assert.ok(topAt > 2 && topAt < pts.length - 3);
  }
});

test("cada história da letra protagonista tem capa para os mesmos nichos", () => {
  const keys = Object.values(VOZ_COVERS).map(v => Object.keys(v).sort().join());
  assert.equal(new Set(keys).size, 1);
});
