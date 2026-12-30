import assert from "node:assert/strict";
import { test } from "node:test";
import { canvasFromCompiled } from "./canvas";
import { changeCharacter, personOf, sameCharacterEverywhere, SKINS } from "./characters";
import { compileDocToSlides } from "./compileDoc";
import { isCutAtSide } from "./cutouts";
import { GENERAL_NICHE, NICHES, templateForNiche } from "./niches";
import { STARTER_TEMPLATES } from "./starterTemplates";

const OWN = STARTER_TEMPLATES.filter(t => t.family === "prazer");
const canvasOf = (t: (typeof STARTER_TEMPLATES)[number]) => canvasFromCompiled(compileDocToSlides(t.blocks), t.aspect, t.paletteId, 0, t.family, t.layouts, t.look);
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1, `${a} ~ ${b}`);

test("Muito Prazer: o personagem da capa continua na segunda página, no mesmo lugar, em todos os nichos", () => {
  assert.equal(OWN.length, 20);
  for (const kit of [GENERAL_NICHE, ...NICHES]) for (const t of OWN.filter(x => x.layouts?.[1] === "prz-outra")) {
    const [one, two] = canvasOf(templateForNiche(t, kit)).slides;
    const a = personOf(one!.elements)!, b = personOf(two!.elements)!;
    assert.deepEqual(a.person, b.person, `${kit.id} ${t.id}`);
    near(a.x - 1080, b.x); near(a.y, b.y); near(a.w, b.w);
  }
});

test("Muito Prazer: trocar o personagem na capa troca a outra metade", () => {
  const slides = canvasOf(OWN.find(t => t.layouts?.[1] === "prz-outra")!).slides, me = personOf(slides[0]!.elements)!;
  const next = changeCharacter(slides, me.id, { ...me.person, hair: "raspado", hat: undefined, skin: 4 });
  const [a, b] = next.slice(0, 2).map(s => personOf(s.elements)!);
  assert.deepEqual([a!.person.hair, b!.person.hair, a!.person.skin, b!.person.skin], ["raspado", "raspado", 4, 4]);
  near(a!.x - 1080, b!.x);
});

test("Muito Prazer: textos dentro da página e recorte inteiro em todos os nichos", () => {
  for (const kit of [GENERAL_NICHE, ...NICHES]) for (const t of OWN) {
    const canvas = canvasOf(templateForNiche(t, kit));
    for (const s of canvas.slides) for (const el of s.elements) {
      if (el.type === "text") assert.ok(el.x >= 0 && el.x + el.w <= 1082, `${kit.id} ${t.id}: ${el.text}`);
      if (el.type === "image") assert.ok(el.src && !isCutAtSide(el.src), `${kit.id} ${t.id}: ${el.src}`);
    }
  }
});

test("Muito Prazer: o personagem montado vai para o post inteiro, com a mão no mesmo tom de pele", () => {
  const slides = canvasOf(OWN.find(t => t.id === "prz-jogo-serie")!).slides, me = personOf(slides[0]!.elements)!, skin = me.person.skin === 4 ? 0 : 4;
  const next = sameCharacterEverywhere(changeCharacter(slides, me.id, { ...me.person, hair: "raspado", hat: undefined, skin }), me.id);
  const people = next.map(s => personOf(s.elements)?.person).filter(Boolean);
  assert.ok(people.length >= 4 && people.every(p => p!.hair === "raspado" && p!.skin === skin));
  const fills = next.flatMap(s => s.elements).map(el => (el.type === "path" ? el.fill : ""));
  assert.ok(fills.includes(SKINS[skin]) && !fills.includes(SKINS[me.person.skin]));
});
