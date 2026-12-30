import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync } from "node:fs";
import { CANVAS_SIZE, ELEMENT_PRESETS, scaleElement, type CanvasImageEl } from "./canvas";
import { giantOf } from "./entreLayouts";
import { MUSEU_COVERS, MUSEU_IDEAS } from "./ideiasMuseu";
import { moveSelectedElements } from "./multiSelection";
import { carryHorizon, walk } from "./perspective";
import { companion, swapVisitor, VISITORS, visitor, visitorOf, visitorSrc } from "./visitors";

const close = (a: number, b: number, tol = 1.5) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);

test("quem anda pela sala muda de tamanho com a distância do horizonte", () => {
  const box = { x: 100, y: 800, w: 60, h: 200 }, far = walk(box, 800, 0, -100);
  close(far.h, 100); close(far.w, 30); close(far.y + far.h, 900); close(far.x + far.w / 2, 130);
  const back = walk(far, 800, 0, 100);
  close(back.h, 200); close(back.y + back.h, 1000);
  const gone = walk(box, 800, 0, -900);
  assert.ok(gone.h > 0 && gone.y + gone.h > 800, "os pés não passam do horizonte");
});

test("cem passos de um pixel dão o mesmo tamanho que um passo de cem", () => {
  let box = { x: 100, y: 800, w: 60, h: 200 };
  for (let i = 0; i < 100; i++) box = walk(box, 800, 0, -1);
  close(box.h, 100, 3);
});

test("o horizonte acompanha a mudança de escala e de formato", () => {
  const el = visitor(1, 300, 1000, 200, 700), half = scaleElement(el, 0.5);
  assert.equal(half.horizon, 350);
  const after = { x: 0, y: 1200, w: el.w, h: el.h };
  assert.equal(carryHorizon({ ...el, horizon: 700 }, after), after.y + after.h - 300);
});

test("grupo só de pessoas anda em perspectiva; com outras peças, a sala inteira se desloca", () => {
  const a = visitor(1, 300, 1000, 200, 700), b = visitor(4, 500, 900, 130, 700), prop = ELEMENT_PRESETS.find(p => p.id === "retangulo")!.make("carousel");
  const alone = moveSelectedElements([a, b], [a.id, b.id], 0, -50, "carousel") as CanvasImageEl[];
  assert.ok(alone.every((el, i) => el.h < [a, b][i]!.h && el.horizon === 700));
  const mixed = moveSelectedElements([a, prop], [a.id, prop.id], 0, -50, "carousel")[0] as CanvasImageEl;
  assert.equal(mixed.h, a.h); assert.equal(mixed.horizon, 650);
});

test("trocar a pessoa mantém altura, pés e centro; mais gente entra na página com outra figura", () => {
  const el = visitor(1, 300, 1000, 200, 700), other = { ...el, ...swapVisitor(el, 7) };
  assert.equal(visitorOf(other.src)?.id, 7); assert.equal(other.h, el.h); assert.equal(other.y, el.y);
  const mate = companion(el, [el], CANVAS_SIZE.carousel);
  assert.notEqual(mate.src, el.src); assert.equal(mate.horizon, 700); assert.notEqual(mate.id, el.id);
  assert.ok(mate.x >= 0 && mate.y + mate.h <= CANVAS_SIZE.carousel.height);
  for (const v of VISITORS) assert.ok(existsSync(`public${visitorSrc(v.id)}`), visitorSrc(v.id));
});

test("cada história tem capa para os 19 públicos, com a palavra forte no fim e cursiva curta", () => {
  for (const idea of MUSEU_IDEAS) {
    const covers = MUSEU_COVERS[idea.id as keyof typeof MUSEU_COVERS];
    assert.equal(Object.keys(covers).length, 19, idea.id);
    for (const [niche, [title, script]] of Object.entries(covers)) {
      const { giant } = giantOf(title);
      assert.ok(title.split(" ").length <= 8, `${idea.id}/${niche}: ${title}`);
      assert.ok(giant.length <= 12, `${idea.id}/${niche}: ${giant}`);
      assert.ok(script.length <= 34, `${idea.id}/${niche}: ${script}`);
    }
  }
});
