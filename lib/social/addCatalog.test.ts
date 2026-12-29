import assert from "node:assert/strict";
import { test } from "node:test";
import { ADD_CATEGORIES, addItems, addSample, addSections } from "./addCatalog";
import { ELEMENT_DOCK_GROUPS, ELEMENT_PRESETS } from "./canvas";
import { OBJECT_LIBRARY } from "./objectLibrary";
import { searchElements } from "./elementSearch";
import { ALL_VECTOR_ASSETS } from "./vectorCatalog";

test("todo elemento pronto está em um grupo de ELEMENT_DOCK_GROUPS, e só em um", () => {
  const placed = ELEMENT_DOCK_GROUPS.flatMap(g => g.presets);
  assert.deepEqual(placed.filter((id, i) => placed.indexOf(id) !== i), [], "repetidos");
  // "imagem" é a foto vazia: quem quer foto entra por Fotos.
  assert.deepEqual(ELEMENT_PRESETS.map(p => p.id).filter(id => id !== "imagem" && !placed.includes(id)), [], "sem grupo");
});

test("nada da biblioteca fica de fora, e cada peça aparece uma vez", () => {
  const keys = addItems().map(i => i.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.ok(keys.length >= ELEMENT_PRESETS.length + OBJECT_LIBRARY.length + ALL_VECTOR_ASSETS.length);
  const shown = [...ADD_CATEGORIES.map(c => c.id), "letras" as const].flatMap(id => addSections(id).flatMap(s => s.items));
  assert.equal(shown.length, keys.length);
});

test("cada categoria tem amostra, e a busca numa categoria fica nela", () => {
  for (const { id } of ADD_CATEGORIES) assert.equal(addSample(id, 4).length, 4, id);
  assert.deepEqual(searchElements("seta", 12, "formas").map(g => g.category), ["formas"]);
});
