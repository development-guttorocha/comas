import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { ECHO_MAX, readEcho } from "./canvas";
import { searchElements } from "./elementSearch";
import { studioResourceUrl } from "./resources";
import { SCENE_RESOURCES } from "./sceneResources";

test("toda cena 3D tem arquivo, medida e nome próprio na biblioteca", () => {
  for (const scene of SCENE_RESOURCES) {
    assert.ok(existsSync(`public${studioResourceUrl(scene)}`), scene.id);
    assert.notEqual(scene.label, scene.id, `${scene.id} sem nome`);
    assert.ok(scene.width > 100 && scene.height > 100, scene.id);
  }
  assert.equal(new Set(SCENE_RESOURCES.map(s => s.label)).size, SCENE_RESOURCES.length);
});

test("a busca do editor acha as cenas e as fitas pelo assunto", () => {
  const hits = (q: string) => searchElements(q).flatMap(g => g.hits);
  const labels = (q: string) => hits(q).map(h => h.label);
  assert.ok(labels("fechadura").includes("Monte de chaves"));
  assert.ok(labels("sono").some(l => l.includes("travesseiro")));
  assert.ok(hits("fita").some(h => h.kind === "preset"));
});

test("a cascata tem limite de cópias e ignora valor inválido", () => {
  assert.equal(readEcho({ n: 999, dx: 10, dy: 10 })?.n, ECHO_MAX);
  assert.equal(readEcho({ n: 0, dx: 10, dy: 10 }), undefined);
  assert.equal(readEcho("x"), undefined);
});
