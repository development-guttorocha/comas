import assert from "node:assert/strict";
import { test } from "node:test";
import { familyPaletteId, familyTemplates, PACK_FAMILIES, packName, templateWithTitle } from "./familyPreview";
import { STARTER_TEMPLATES } from "./starterTemplates";

test("todo pacote tem modelos, nome e paleta", () => {
  for (const family of PACK_FAMILIES) {
    assert.ok(familyTemplates(family).length > 0, family);
    assert.ok(familyPaletteId(family), family);
    assert.notEqual(packName(family), family);
  }
});

test("familyTemplates põe o formato pedido na frente sem perder os outros", () => {
  const all = familyTemplates("colagem");
  const stories = familyTemplates("colagem", "story");
  assert.equal(stories.length, all.length);
  assert.equal(stories[0]!.format, "story");
});

test("templateWithTitle troca o título da capa sem mexer no modelo original", () => {
  const original = STARTER_TEMPLATES.find(t => t.blocks[0]?.type === "socialCover")!;
  const before = original.blocks[0]!.props!.title;
  const copy = templateWithTitle(original, "Meu assunto");
  assert.equal(copy.blocks[0]!.props!.title, "Meu assunto");
  assert.equal(original.blocks[0]!.props!.title, before);
  assert.equal(templateWithTitle(original, "   "), original);
});

test("templateWithTitle usa a citação quando a primeira página é uma citação", () => {
  const quote = STARTER_TEMPLATES.find(t => t.blocks[0]?.type === "socialQuote" && typeof t.blocks[0].props?.quote === "string");
  if (!quote) return;
  assert.equal(templateWithTitle(quote, "Frase minha").blocks[0]!.props!.quote, "Frase minha");
});
