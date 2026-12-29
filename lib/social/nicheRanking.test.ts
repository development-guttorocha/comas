import assert from "node:assert/strict";
import { test } from "node:test";
import { PACK_FAMILIES } from "./familyPreview";
import { bestTemplates, rankPacks, rankTemplates } from "./nicheRanking";
import { GENERAL_NICHE, NICHES, nicheById, type NicheKit } from "./niches";

test("todo nicho tem pacotes indicados e nenhum pacote some da tela", () => {
  for (const kit of NICHES) {
    const { best, others } = rankPacks(kit);
    assert.ok(best.length >= 6, kit.id);
    assert.deepEqual([...best, ...others].sort(), [...PACK_FAMILIES].sort(), kit.id);
  }
});

test("os melhores do nicho enchem a seleção, sem repetir, com variedade de pacotes", () => {
  for (const kit of NICHES) for (const format of ["carousel", "single", "story"] as const) {
    const picks = bestTemplates(kit, format, 10);
    assert.equal(new Set(picks.map(t => t.id)).size, 10, `${kit.id} ${format}`);
    assert.ok(picks.every(t => t.format === format));
    const first = rankPacks(kit).best.length;
    assert.equal(new Set(picks.slice(0, first).map(t => t.family)).size, first, `${kit.id} ${format}`);
  }
});

test("o modelo desenhado para o nicho vem na frente do pacote", () => {
  assert.equal(rankTemplates("cena", "carousel", nicheById("moda"))[0]?.id, "cena-moda-look");
  assert.equal(rankTemplates("cena", "carousel", nicheById("pet"))[0]?.id, "cena-passeio-dia");
  assert.ok(bestTemplates(nicheById("moda"), "carousel", 10).some(t => t.id === "rev-banca-estilo"));
});

test("sem nicho certo a biblioteca fica na ordem de sempre; nicho da IA segue o mais parecido", () => {
  for (const kit of [null, GENERAL_NICHE]) {
    assert.deepEqual(rankPacks(kit), { best: [], others: [...PACK_FAMILIES] });
    assert.deepEqual(bestTemplates(kit, "carousel", 10), []);
  }
  const custom: NicheKit = { ...nicheById("moda")!, id: "ia-x", label: "Brechó", photosFrom: "moda" };
  assert.deepEqual(rankPacks(custom), rankPacks(nicheById("moda")));
  assert.deepEqual(rankPacks({ ...custom, photosFrom: "geral" }).best, []);
});
