import assert from "node:assert/strict";
import test from "node:test";
import { parseMarks } from "./canvas";
import { hasEmphasis, toggleEmphasis } from "./textEmphasis";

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
