import assert from "node:assert/strict";
import test from "node:test";
import {
  applyStyleMark,
  bubbleText,
  ELEMENT_DOCK_GROUPS,
  ELEMENT_PRESETS,
  FONT_WEIGHTS,
  layoutFamilyOf,
  LAYOUTS,
  measureTextHeight,
  parseMarks,
  renderFont,
  stripMarks,
} from "./canvas";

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

test("{fonte|trecho} e {cor|trecho} trocam fonte e cor do trecho", () => {
  assert.deepEqual(parseMarks("Uma {script|palavra} e outra em {#C0392B|vermelho} e {accent|destaque}."), [
    { text: "Uma " },
    { text: "palavra", font: "script" },
    { text: " e outra em " },
    { text: "vermelho", color: "#c0392b" },
    { text: " e " },
    { text: "destaque", color: "accent" },
    { text: "." },
  ]);
  assert.equal(stripMarks("Uma {script|palavra} e {#c0392b|outra}"), "Uma palavra e outra");
});

test("marcas dentro de {fonte|…} continuam valendo", () => {
  assert.deepEqual(parseMarks("{script|==oi== *já*}"), [
    { text: "oi", mark: true, font: "script" },
    { text: " ", font: "script" },
    { text: "já", bold: true, font: "script" },
  ]);
});

test("chaves comuns continuam texto literal", () => {
  for (const text of ["{oi}", "conjunto {a, b}", "{xyz|abc}", "{{handle}}", "a | b", "{ |x}", "{#12|x}", "{a|b"]) {
    assert.deepEqual(parseMarks(text), [{ text }], text);
    assert.equal(stripMarks(text), text, text);
  }
  // Chave desconhecida não engole uma marca válida que vem depois.
  assert.deepEqual(parseMarks("{x|y} e {script|z}"), [{ text: "{x|y} e " }, { text: "z", font: "script" }]);
});

test("textos antigos não mudam", () => {
  const old = "Um ==grifo==, um *negrito* e um _itálico_ com snake_case e {chaves}.";
  assert.equal(stripMarks(old), "Um grifo, um negrito e um itálico com snake_case e {chaves}.");
});

test("measureTextHeight ignora as chaves e pondera a fonte do trecho", () => {
  const opts = { w: 600, size: 48, font: "display" as const };
  assert.equal(measureTextHeight("{accent|x} y", opts), measureTextHeight("x y", opts));
  const text = "Uma frase comprida o bastante para quebrar em várias linhas de texto aqui";
  const narrow = measureTextHeight(`{condensed|${text}}`, opts);
  assert.ok(narrow < measureTextHeight(text, opts), "trecho condensado ocupa menos linhas");
});

test("applyStyleMark: seleção, troca, retirada e última palavra", () => {
  const t = "Escreva com calma";
  assert.equal(applyStyleMark(t, { start: 12, end: 17 }, "script", "font"), "Escreva com {script|calma}");
  assert.equal(applyStyleMark(t, null, "script", "font"), "Escreva com {script|calma}");
  // espaço nas pontas fica fora
  assert.equal(applyStyleMark(t, { start: 7, end: 12 }, "accent", "color"), "Escreva {accent|com} calma");
  const colored = "Escreva {accent|com} calma";
  // selecionar só a palavra dentro da marca troca a cor
  assert.equal(applyStyleMark(colored, { start: 16, end: 19 }, "#ff0000", "color"), "Escreva {#ff0000|com} calma");
  // mesma chave tira
  assert.equal(applyStyleMark(colored, { start: 8, end: 20 }, "accent", "color"), t);
  // sem seleção: troca todas as cores; null tira
  assert.equal(applyStyleMark(colored, null, "primary", "color"), "Escreva {primary|com} calma");
  assert.equal(applyStyleMark(colored, null, null, "color"), t);
  // fonte não mexe em marca de cor
  assert.equal(applyStyleMark(colored, null, "script", "font"), "Escreva {accent|com} {script|calma}");
  // chave inválida não faz nada
  assert.equal(applyStyleMark(t, null, "rosa-choque", "color"), t);
});

test("bubbleText e presets de balão", () => {
  const left = bubbleText("free", "oi", { x: 0, y: 0, w: 400, h: 100 });
  assert.equal(left.variant, "bubble");
  assert.equal(left.bubbleSide, "left");
  assert.equal(left.bubbleTail, true);
  const right = bubbleText("body", "tchau", { x: 0, y: 0, w: 400, h: 100 }, { side: "right", tail: false, fill: "#ffcc00" });
  assert.equal(right.bubbleSide, "right");
  assert.equal(right.bubbleTail, false);
  assert.equal(right.fill, "#ffcc00");
  const ids = ["balao-recebido", "balao-enviado"];
  for (const id of ids) assert.ok(ELEMENT_PRESETS.some(p => p.id === id), id);
  assert.deepEqual(ELEMENT_DOCK_GROUPS.find(g => g.id === "baloes")!.presets.filter(p => ids.includes(p)), ids);
  assert.ok(measureTextHeight("oi", { w: 400, size: 34, variant: "bubble" }) > measureTextHeight("oi", { w: 400, size: 34 }));
});

test("renderFont: tema sans só troca serif em modelos antigos", () => {
  const legacy = LAYOUTS.find(l => !["meia", "museu", "achado", "tecla", "natureza", "prazer", "preco", "dia", "voz", "figura", "metafora", "interf", "traco", "entre", "ordem", "gente", "dentro", "ideia", "letra", "rasgo", "mural", "respiro", "cena", "revista", "tiragem", "ensaio", "mesa", "costura", "setenta", "colagem", "poster", "zine", "duo", "numerada", "rosa", "datilo"].includes(l.family));
  const fresh = LAYOUTS.find(l => l.family === "rosa") ?? LAYOUTS.find(l => l.family === "colagem")!;
  const el = { font: "serif" as const, role: "title" as const };
  assert.equal(layoutFamilyOf("nao-existe"), undefined);
  assert.equal(renderFont(el, fresh.id, "sans"), "serif");
  assert.equal(renderFont({ ...el, fontPicked: true }, legacy?.id, "sans"), "serif");
  assert.equal(renderFont({ ...el, role: "free" }, legacy?.id, "sans"), "serif");
  assert.equal(renderFont(el, legacy?.id, "serif"), "serif");
  assert.equal(renderFont({ font: "display", role: "title" }, legacy?.id, "sans"), "display");
  if (legacy) assert.equal(renderFont(el, legacy.id, "sans"), "sans");
  // id desconhecido = modelo antigo
  assert.equal(renderFont(el, "nao-existe", "sans"), "sans");
});
