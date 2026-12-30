import assert from "node:assert/strict";
import { test } from "node:test";
import type { CanvasElement, CanvasSlide } from "./canvas";
import { changeCharacter, characterParts, drawCharacter, PEOPLE, personOf, redrawCharacter, type CharacterLook } from "./characters";
import { continueOnNextPage } from "./pageContinuity";

const LOOK = PEOPLE[0]!.look;
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.6, `${a} ~ ${b}`);
const slide = (id: string, elements: CanvasElement[]) => ({ id, elements }) as unknown as CanvasSlide;

test("toda combinação de traços desenha um rosto só, com a receita guardada", () => {
  for (const hair of ["chanel", "longo", "cacheado", "coque", "curto", "raspado", "ondulado"] as const)
    for (const top of ["gola", "camisa", "jaqueta", "regata"] as const)
      for (const hat of [undefined, "bone", "gorro", "lenco"] as const)
        for (const glasses of [undefined, "redondo", "quadrado", "gatinho"] as const) {
          const look: CharacterLook = { ...LOOK, hair, top, hat, glasses }, els = drawCharacter(look, { x: 0, y: 0, w: 500 });
          assert.equal(els.length, characterParts(look).parts.length);
          assert.equal(els.filter(el => el.person).length, 1);
          for (const el of els) assert.ok([el.x, el.y, el.w, el.h].every(Number.isFinite) && !/NaN/.test(el.d));
        }
});

test("trocar um traço mantém lugar, tamanho e as cores escolhidas", () => {
  const els = drawCharacter(LOOK, { x: 120, y: 300, w: 640 }).map(el => (el.fill === "accent" ? { ...el, fill: "#123456" as const } : el));
  const next = redrawCharacter(els, { ...LOOK, hat: undefined, hair: "cacheado", skin: 3 })!, a = personOf(els)!, b = personOf(next)!;
  near(a.x, b.x); near(a.y, b.y); near(a.w, b.w);
  assert.equal(b.id, a.id);
  // Muitas trocas seguidas não fazem o desenho andar nem encolher, nem espelhado.
  for (const flipX of [undefined, true] as const) {
    let turn: CanvasElement[] = els.map(el => ({ ...el, flipX }));
    for (let i = 0; i < 20; i++) turn = redrawCharacter(turn, { ...LOOK, skin: (i % 5) as CharacterLook["skin"] })!;
    const c = personOf(turn)!;
    near(c.x, a.x); near(c.w, a.w); near(c.y, a.y);
  }
  assert.ok(next.some(el => el.fill === "#123456") && !next.some(el => el.fill === "accent"));
  assert.equal(new Set(next.map(el => el.groupId)).size, 1);
});

test("personagem que atravessa a emenda troca nas duas páginas e continua alinhado", () => {
  const els = drawCharacter(LOOK, { x: 700, y: 200, w: 700 });
  const [one, two] = continueOnNextPage([slide("1", els), slide("2", [])], 0, els.map(el => el.id), 1080)!;
  assert.equal(two!.elements.length, els.length);
  const changed = changeCharacter([one!, two!], personOf(one!.elements)!.id, { ...LOOK, glasses: undefined, top: "camisa" });
  const [a, b] = changed.map(s => personOf(s.elements)!);
  assert.deepEqual([a!.person.top, b!.person.top], ["camisa", "camisa"]);
  near(a!.x - 1080, b!.x); near(a!.y, b!.y);
  assert.deepEqual(changed[0]!.elements.map(el => el.run), changed[1]!.elements.map(el => el.run));
});
