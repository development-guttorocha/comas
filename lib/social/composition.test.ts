import test from "node:test";
import assert from "node:assert/strict";
import { shapeEl, textEl, type CanvasElement } from "./canvas";
import {
  alignSelectedElements, distributeSelectedElements, duplicateSelectedElements, expandGroupSelection,
  groupElements, nudgeSelectedElements, pasteElements, shouldCoalesce, toggleInSelection,
  toggleLockElements, ungroupElements,
} from "./composition";
import { moveSelectedElements, scaleSelectedElements } from "./multiSelection";

function ids() {
  let n = 0;
  return (prefix: string) => `${prefix}_${++n}`;
}

function art(): CanvasElement[] {
  return [
    { ...shapeEl("free", "rect", { x: 100, y: 100, w: 100, h: 100 }, "black"), id: "a" },
    { ...shapeEl("free", "rect", { x: 300, y: 200, w: 50, h: 50 }, "black"), id: "b" },
    { ...shapeEl("free", "rect", { x: 700, y: 400, w: 100, h: 200 }, "black"), id: "c" },
    { ...textEl("title", "Título", { x: 80, y: 900, w: 400, h: 120 }, { size: 60 }), id: "t", part: 0 },
  ];
}

test("duplicar cria cópias livres, deslocadas, logo acima do original", () => {
  const all = art();
  const { elements, newIds } = duplicateSelectedElements(all, ["a", "t"], "carousel", 24, ids());
  assert.deepEqual(newIds, ["el_1", "el_2"]);
  assert.deepEqual(elements.map(el => el.id), ["a", "b", "c", "t", "el_1", "el_2"]);
  const copyT = elements.find(el => el.id === "el_2")!;
  assert.equal(copyT.role, "free");
  assert.equal("part" in copyT, false);
  assert.deepEqual([copyT.x, copyT.y], [104, 924]);
  assert.deepEqual(all, art());
});

test("cópias ficam dentro da página e não herdam trava", () => {
  const all = toggleLockElements(art(), ["c"]).map(el => el.id === "c" ? { ...el, x: 980 } : el);
  const { elements } = duplicateSelectedElements(all, ["c"], "carousel", 24, ids());
  const copy = elements.at(-2)!;
  assert.equal(copy.x, 980);
  assert.equal(copy.locked, undefined);
});

test("colar entre páginas: grupos inteiros ganham grupo novo e vão para o topo", () => {
  const grouped = groupElements(art(), ["a", "b"], () => "grp_x");
  const clipboard = grouped.filter(el => el.groupId);
  const other = [art()[2]!];
  const { elements, newIds } = pasteElements(other, clipboard, "carousel", 48, ids());
  assert.equal(elements.length, 3);
  assert.equal(elements[0]!.id, "c");
  const pasted = elements.filter(el => newIds.includes(el.id));
  assert.ok(pasted.every(el => el.groupId && el.groupId !== "grp_x"));
  assert.equal(new Set(pasted.map(el => el.groupId)).size, 1);
  assert.deepEqual([pasted[0]!.x, pasted[0]!.y], [148, 148]);
});

test("setas movem 1 ou 10 px, respeitam a página e ignoram travados", () => {
  const all = art();
  assert.deepEqual(nudgeSelectedElements(all, ["a"], 1, 0, "carousel")[0]!.x, 101);
  assert.deepEqual(nudgeSelectedElements(all, ["a"], 0, -10, "carousel")[0]!.y, 90);
  assert.equal(nudgeSelectedElements(all, ["a"], -500, 0, "carousel")[0]!.x, 0);
  const locked = toggleLockElements(all, ["a"]);
  assert.equal(nudgeSelectedElements(locked, ["a"], 10, 0, "carousel"), locked);
  const moved = nudgeSelectedElements(locked, ["a", "b"], 10, 0, "carousel");
  assert.deepEqual([moved[0]!.x, moved[1]!.x], [100, 310]);
});

test("travar alterna e travados não se movem nem escalam em grupo", () => {
  const locked = toggleLockElements(art(), ["a", "b"]);
  assert.equal(locked[0]!.locked, true);
  assert.equal(locked[1]!.locked, true);
  const unlocked = toggleLockElements(locked, ["a", "b"]);
  assert.equal("locked" in unlocked[0]!, false);
  const partly = toggleLockElements(art(), ["a"]);
  const moved = moveSelectedElements(partly, ["a", "b", "c"], 20, 0, "carousel");
  assert.deepEqual(moved.slice(0, 3).map(el => el.x), [100, 320, 720]);
  const scaled = scaleSelectedElements(partly, ["a", "b", "c"], 1.2, "carousel");
  assert.deepEqual(scaled[0], partly[0]);
  assert.notDeepEqual(scaled[2], partly[2]);
});

test("agrupar: clicar num membro escolhe o grupo; desagrupar desfaz", () => {
  const grouped = groupElements(art(), ["a", "b"], () => "grp_1");
  assert.deepEqual(expandGroupSelection(grouped, ["b"]), ["b", "a"]);
  assert.deepEqual(toggleInSelection(grouped, ["c"], "a"), ["c", "a", "b"]);
  assert.deepEqual(toggleInSelection(grouped, ["c", "a", "b"], "b"), ["c"]);
  const single = art();
  assert.equal(groupElements(single, ["a"]), single);
  const ungrouped = ungroupElements(grouped, ["a"]);
  assert.ok(ungrouped.every(el => !("groupId" in el)));
});

test("alinhar um elemento usa a página; vários usam a caixa da seleção", () => {
  const all = art();
  const centered = alignSelectedElements(all, ["a"], "center", "carousel");
  assert.equal(centered[0]!.x, 490);
  assert.equal(alignSelectedElements(all, ["a"], "bottom", "carousel")[0]!.y, 1250);
  const left = alignSelectedElements(all, ["a", "b", "c"], "left", "carousel");
  assert.deepEqual(left.slice(0, 3).map(el => el.x), [100, 100, 100]);
  const right = alignSelectedElements(all, ["a", "b", "c"], "right", "carousel");
  assert.deepEqual(right.slice(0, 3).map(el => el.x + el.w), [800, 800, 800]);
  const middle = alignSelectedElements(all, ["a", "b", "c"], "middle", "carousel");
  assert.deepEqual(middle.slice(0, 3).map(el => el.y + el.h / 2), [350, 350, 350]);
  assert.deepEqual(alignSelectedElements(all, ["a", "b"], "top", "carousel")[3], all[3]);
});

test("um grupo alinha como peça única e mantém o desenho interno", () => {
  const grouped = groupElements(art(), ["a", "b"], () => "g");
  const aligned = alignSelectedElements(grouped, ["a", "b"], "left", "carousel");
  assert.deepEqual([aligned[0]!.x, aligned[1]!.x], [0, 200]);
});

test("distribuir deixa espaços iguais com 3 ou mais", () => {
  const all = art();
  const h = distributeSelectedElements(all, ["a", "b", "c"], "horizontal");
  const [a, b, c] = h;
  assert.equal(b!.x - (a!.x + a!.w), c!.x - (b!.x + b!.w));
  assert.equal(a!.x, 100);
  assert.equal(c!.x, 700);
  assert.equal(distributeSelectedElements(all, ["a", "b"], "vertical"), all);
  const v = distributeSelectedElements(all, ["a", "b", "c"], "vertical");
  assert.equal(v[1]!.y - (v[0]!.y + v[0]!.h), v[2]!.y - (v[1]!.y + v[1]!.h));
});

test("desfazer agrupado: mesmo controle no mesmo gesto ou em menos de 500 ms vira um passo", () => {
  const last = { key: "k", at: 1000, gesture: 3 };
  assert.equal(shouldCoalesce(last, "k", 1400, 9, false), true);
  assert.equal(shouldCoalesce(last, "k", 1600, 9, false), false);
  assert.equal(shouldCoalesce(last, "k", 5000, 3, true), true);
  assert.equal(shouldCoalesce(last, "outro", 1001, 3, true), false);
  assert.equal(shouldCoalesce(last, undefined, 1001, 3, true), false);
  assert.equal(shouldCoalesce(null, "k", 1001, 3, true), false);
});
