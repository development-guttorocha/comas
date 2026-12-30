import assert from "node:assert/strict";
import test from "node:test";
import { parseMarks, stripMarks } from "./canvas";
import { hasEmphasis, removeBoldEmphasis, toggleEmphasis } from "./textEmphasis";

test("negrito na seleção vira *marca* que o motor lê como negrito", () => {
  const text = "Uma frase já tira seu post do branco.";
  const start = text.indexOf("seu post");
  const out = toggleEmphasis(text, { start, end: start + "seu post".length }, "*");
  assert.equal(out, "Uma frase já tira *seu post* do branco.");
  assert.ok(parseMarks(out).some(r => r.bold && r.text === "seu post"));
});

test("a mesma ação tira a marca, com ou sem os asteriscos na seleção", () => {
  const text = "tira *seu post* do branco";
  const inner = text.indexOf("seu post");
  assert.equal(toggleEmphasis(text, { start: inner, end: inner + 8 }, "*"), "tira seu post do branco");
  assert.equal(toggleEmphasis(text, { start: inner - 1, end: inner + 9 }, "*"), "tira seu post do branco");
});

test("sem seleção marca a última palavra e, se já houver marca, tira", () => {
  assert.equal(toggleEmphasis("Agende hoje.", null, "=="), "Agende ==hoje==.");
  assert.equal(toggleEmphasis("Agende ==hoje==.", null, "=="), "Agende hoje.");
});

test("itálico deixa os espaços fora da marca para o _ fechar a palavra", () => {
  const text = "uma palavra só";
  assert.equal(toggleEmphasis(text, { start: 3, end: 12 }, "_"), "uma _palavra_ só");
});

test("hasEmphasis diz se a seleção está dentro da marca", () => {
  const text = "tira ==seu post== do branco";
  const inner = text.indexOf("seu");
  assert.equal(hasEmphasis(text, { start: inner, end: inner + 3 }, "=="), true);
  assert.equal(hasEmphasis(text, { start: 0, end: 4 }, "=="), false);
  assert.equal(hasEmphasis(text, null, "*"), false);
});

test("em fonte restrita, selecionar parte da expressão retira o par existente inteiro", () => {
  const text = "*meu post* e *seu*";
  assert.equal(removeBoldEmphasis(text, { start: 1, end: 4 }), "meu post e *seu*");
  assert.equal(removeBoldEmphasis(text, { start: 5, end: 9 }), "meu post e *seu*");
  assert.equal(removeBoldEmphasis(text, { start: 0, end: 10 }), "meu post e *seu*");
});

test("remover vários negritos mantém palavras sem marca e outras ênfases", () => {
  const text = "*meu* e *seu* com _itálico_";
  for (const range of [null, { start: 0, end: 13 }]) {
    const next = removeBoldEmphasis(text, range);
    assert.equal(next, "meu e seu com _itálico_");
    assert.ok(parseMarks(next).every(run => !run.bold));
  }
  assert.equal(removeBoldEmphasis(text, { start: 6, end: 7 }), text);
});

test("uma edição recente sem negrito não recebe marcas nem perde asteriscos literais", () => {
  assert.equal(removeBoldEmphasis("Na loja hoje", { start: 3, end: 7 }), "Na loja hoje");
  const literal = "==no *meu* post==";
  assert.equal(removeBoldEmphasis(literal, null), literal);
});

test("a remoção preserva asteriscos literais em grifo e itálico na mesma seleção", () => {
  const text = "==no *meu* post== e *seu*";
  for (const range of [null, { start: 0, end: text.length }]) {
    const next = removeBoldEmphasis(text, range);
    assert.equal(next, "==no *meu* post== e seu");
    assert.equal(stripMarks(next), stripMarks(text));
    assert.deepEqual(parseMarks(next)[0], { text: "no *meu* post", mark: true });
  }

  for (const literal of ["==Preço*==", "_leia*_"]) {
    const mixed = `${literal} *hoje*`;
    const start = mixed.indexOf("hoje");
    assert.equal(removeBoldEmphasis(mixed, { start, end: start + 4 }), `${literal} hoje`);
  }
});

test("a remoção usa os intervalos do texto original dentro de uma marca de cor", () => {
  const text = "🎨 {accent|*hoje*} e *amanhã*";
  const start = text.indexOf("hoje");
  const next = removeBoldEmphasis(text, { start, end: start + 4 });
  assert.equal(next, "🎨 {accent|hoje} e *amanhã*");
  assert.deepEqual(parseMarks(next).filter(run => run.bold).map(run => run.text), ["amanhã"]);
});
