import assert from "node:assert/strict";
import test from "node:test";
import { FONT_WEIGHTS, measureTextHeight, parseMarks, stripMarks } from "./canvas";

test("parseMarks lê _itálico_ junto com ==grifo== e *negrito*", () => {
  const runs = parseMarks("Um ==grifo==, um *negrito* e um _itálico_ aqui.");
  assert.deepEqual(
    runs.filter(r => r.mark || r.bold || r.italic),
    [
      { text: "grifo", mark: true },
      { text: "negrito", bold: true },
      { text: "itálico", italic: true },
    ],
  );
  assert.equal(runs.map(r => r.text).join(""), "Um grifo, um negrito e um itálico aqui.");
});

test("_ dentro de palavras não vira itálico", () => {
  const text = "siga @texto_em_ciclo e snake_case_ok";
  assert.deepEqual(parseMarks(text), [{ text }]);
  assert.equal(stripMarks(text), text);
});

test("itálico no começo, no fim e com acentos", () => {
  assert.deepEqual(parseMarks("_ação_"), [{ text: "ação", italic: true }]);
  assert.deepEqual(parseMarks("fim _é aqui_."), [{ text: "fim " }, { text: "é aqui", italic: true }, { text: "." }]);
});

test("stripMarks remove as três marcas", () => {
  assert.equal(stripMarks("==a== *b* _c_ d"), "a b c d");
});

test("measureTextHeight cresce com espaçamento entre letras", () => {
  const text = "Uma frase comprida o bastante para quebrar em várias linhas no bloco de texto";
  const base = measureTextHeight(text, { w: 600, size: 48 });
  const wide = measureTextHeight(text, { w: 600, size: 48, letterSpacing: 0.3 });
  assert.ok(wide > base, `${wide} > ${base}`);
  assert.equal(measureTextHeight("_x_ *y*", { w: 600, size: 48 }), measureTextHeight("x y", { w: 600, size: 48 }));
});

test("FONT_WEIGHTS: Anton e Archivo Black têm só 400", () => {
  assert.deepEqual(FONT_WEIGHTS.display, [400]);
  assert.deepEqual(FONT_WEIGHTS.condensed, [400]);
});
