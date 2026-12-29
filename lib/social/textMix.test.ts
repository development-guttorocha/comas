import assert from "node:assert/strict";
import { test } from "node:test";
import { altVoice, mixedWidth, mixRuns } from "./textMix";

const joined = (runs: Array<{ text: string }>) => runs.map(r => r.text).join("");

test("a segunda voz entra no começo de uma sílaba e nenhum caractere se perde", () => {
  for (const text of ["sufoco", "Banho sem drama", "o que você ensinaria?", "constância", "  dois  espaços "]) {
    assert.equal(joined(mixRuns(text, "half")), text);
    assert.equal(joined(mixRuns(text, "words")), text);
  }
  assert.deepEqual(mixRuns("drama", "half"), [{ text: "dra", alt: false }, { text: "ma", alt: true }]);
});

test("palavra curta não divide; palavras alternadas contam a partir do trecho anterior", () => {
  assert.deepEqual(mixRuns("com", "half"), [{ text: "com", alt: false }]);
  assert.deepEqual(mixRuns("Não abra o forno", "words").filter(r => r.alt).map(r => r.text), ["abra", "forno"]);
  assert.deepEqual(mixRuns("o forno", "words", 1).filter(r => r.alt).map(r => r.text), ["o"]);
});

test("sem outra fonte, a segunda voz é a própria fonte em itálico", () => {
  assert.deepEqual(altVoice({ webFont: "Fraunces", weight: 600, mix: { kind: "half" } }), { family: "Fraunces", weight: 600, italic: true });
  assert.equal(altVoice({ webFont: "Fraunces", weight: 600, italic: true, mix: { kind: "half" } }).italic, false);
  assert.equal(altVoice({ webFont: "Fraunces", weight: 600, mix: { kind: "half", family: "Inter" } }).italic, false);
});

test("fonte sem medida não ganha largura inventada", () => {
  assert.equal(mixedWidth({ webFont: "Fonte Que Não Existe", weight: 400, mix: { kind: "half" } }, "palavra"), null);
});
