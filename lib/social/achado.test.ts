import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { canvasFromCompiled } from "./canvas";
import { compileDocToSlides } from "./compileDoc";
import { ACHADO_COVERS } from "./ideiasAchado";
import { GENERAL_NICHE, NICHES, templateForNiche } from "./niches";
import { STARTER_TEMPLATES } from "./starterTemplates";

const OWN = STARTER_TEMPLATES.filter(t => t.family === "achado");
const canvasOf = (t: (typeof STARTER_TEMPLATES)[number]) => canvasFromCompiled(compileDocToSlides(t.blocks), t.aspect, t.paletteId, 0, t.family, t.layouts, t.look);

test("Achados: capa própria e curta em cada nicho", () => {
  for (const [idea, covers] of Object.entries(ACHADO_COVERS)) for (const kit of [GENERAL_NICHE, ...NICHES]) {
    const pair = covers[kit.id];
    assert.ok(pair, `${idea} ${kit.id}`);
    assert.ok(pair[0].length <= 44 && pair[1].length <= 34, `${idea} ${kit.id}: ${pair.join(" / ")}`);
  }
});

test("Achados: em todos os nichos, o texto fica na página e as imagens existem", () => {
  assert.equal(OWN.length, 20);
  for (const kit of [GENERAL_NICHE, ...NICHES]) for (const t of OWN) {
    const canvas = canvasOf(templateForNiche(t, kit)), high = t.aspect === "story" ? 1920 : 1350;
    for (const s of canvas.slides) for (const el of s.elements) {
      if (el.type === "text") assert.ok(el.x >= 0 && el.x + el.w <= 1082 && el.y >= 0 && el.y + el.h <= high, `${kit.id} ${t.id}: ${el.text} ${el.x} ${el.y} ${el.w} ${el.h}`);
      if (el.type === "image") assert.ok(existsSync(`public${el.src}`), el.src);
    }
  }
});

test("Achados: cada site aparece na janela com o próprio endereço, abraçado por um risco editável", () => {
  for (const kit of [GENERAL_NICHE, ...NICHES]) {
    const steps = canvasOf(templateForNiche(OWN.find(t => t.id === "ach-sites-serie")!, kit)).slides.slice(1, 4);
    const seen = steps.map(s => {
      const pic = s.elements.find(el => el.type === "image" && el.mask === "browser");
      assert.ok(pic?.type === "image" && pic.address && !pic.address.startsWith("busca"), `${kit.id}: ${s.content.title}`);
      assert.ok(s.elements.some(el => el.type === "path"), kit.id);
      return pic.address;
    });
    assert.equal(new Set(seen).size, 3, `${kit.id}: ${seen.join(", ")}`);
  }
});
