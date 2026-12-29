import assert from "node:assert/strict";
import { test } from "node:test";
import { searchElements } from "./elementSearch";
import { isSigned, studioResources } from "./resources";

const first = (q: string) => searchElements(q)[0]?.hits[0]?.label;

test("acha pelo nome, sem acento e por apelido", () => {
  assert.equal(first("circulo"), "Círculo");
  assert.ok(searchElements("quadrado").some(g => g.hits.some(h => h.label === "Bloco")));
  assert.ok(searchElements("titulo").some(g => g.group === "Textos"));
});

test("uma palavra traz vários tipos de resultado", () => {
  assert.ok(searchElements("seta").length >= 2);
});

test("todos os termos precisam bater, e vazio não traz nada", () => {
  assert.deepEqual(searchElements("seta xyzxyz"), []);
  assert.deepEqual(searchElements("  "), []);
});

test("cada grupo respeita o limite e informa o total", () => {
  for (const group of searchElements("a", 3)) {
    assert.ok(group.hits.length <= 3);
    assert.ok(group.total >= group.hits.length);
  }
});

test("cenas com `source` não aparecem soltas na busca", () => {
  const signed = studioResources.assets.filter(isSigned);
  assert.ok(signed.length);
  for (const asset of signed) {
    const keys = searchElements(asset.label, 1000).flatMap(g => g.hits).map(h => h.key);
    assert.ok(!keys.includes(`r:${asset.id}`), asset.id);
  }
});
