import assert from "node:assert/strict";
import { test } from "node:test";
import { CANVAS_SIZE, ELEMENT_PRESETS } from "./canvas";
import { groupColors } from "./groupColors";
import { faceOf, propSet, type PropSet } from "./metaforaLayouts";
import { insidePath } from "./pathPoints";
import { searchElements } from "./elementSearch";

test("peças com texto: um grupo só, o texto cabe na face do objeto e a busca acha", () => {
  for (const id of ["outdoor", "monitor", "maquina", "pastas"] as PropSet[]) {
    const { width, height } = CANVAS_SIZE.carousel;
    const els = propSet(id, width, height);
    assert.equal(new Set(els.map(e => e.groupId)).size, 1, id);
    assert.ok(els.some(e => e.type === "text"), id);
    if (id !== "pastas") {
      const face = faceOf(id, els[0]!);
      for (const e of els.slice(1)) assert.ok(e.x >= face.x && e.y >= face.y && e.x + e.w <= face.x + face.w + 1 && e.y + e.h <= face.y + face.h + 1, id);
    }
    const label = ELEMENT_PRESETS.find(p => p.id === `metafora-${id}`)!.label;
    assert.ok(JSON.stringify(searchElements(label)).includes(`metafora-${id}`), label);
  }
});

test("pasta: o texto lê a cor da forma por baixo, e as cores do grupo mudam juntas", () => {
  const els = propSet("pastas", 1080, 1350);
  const [folder, label] = els;
  assert.ok(folder!.type === "path" && folder!.closed);
  if (folder!.type !== "path") return;
  assert.ok(insidePath(folder!, label!.x + label!.w / 2, label!.y + label!.h / 2));
  // Ao lado da aba não há pasta.
  assert.ok(!insidePath(folder!, folder!.x + folder!.w - 20, folder!.y + 10));
  assert.equal(groupColors(els).length, 3);
});
