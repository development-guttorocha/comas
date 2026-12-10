import assert from "node:assert/strict";
import test from "node:test";
import {
  applyFamilyToCanvas,
  applyLayout,
  buildSlide,
  isSlicedHeadline,
  markEditedElements,
  rebuildSlide,
  reflowCanvas,
  resliceRole,
  syncContent,
  type CanvasElement,
  type CanvasImageEl,
  type CanvasSlide,
  type CanvasTextEl,
  type SlideContent,
} from "./canvas";

const COVER: SlideContent = {
  kind: "cover",
  eyebrow: "dica rápida",
  title: "Como escrever um bom título para o seu post",
  subtitle: "Três passos simples",
  image: "https://example.com/original.jpg",
};

/** Simula uma edição feita no editor: aplica `change` e marca o que mudou, como o `updateSlideAt`. */
function edit(slide: CanvasSlide, change: (s: CanvasSlide) => CanvasSlide): CanvasSlide {
  return syncContent(markEditedElements(slide, change(slide)));
}

function patch(slide: CanvasSlide, pick: (e: CanvasElement) => boolean, changes: Record<string, unknown>): CanvasSlide {
  return edit(slide, s => ({ ...s, elements: s.elements.map(e => (pick(e) ? ({ ...e, ...changes } as CanvasElement) : e)) }));
}

const texts = (s: CanvasSlide, role: string) =>
  s.elements.filter((e): e is CanvasTextEl => e.type === "text" && e.role === role).sort((a, b) => (a.part ?? 0) - (b.part ?? 0));
const photo = (s: CanvasSlide) => s.elements.find((e): e is CanvasImageEl => e.type === "image" && e.role === "image");

test("markEditedElements marca estilo, posição e foto, mas não mudança só de texto", () => {
  const slide = buildSlide(COVER, "foto-tarja", "carousel");
  const title = texts(slide, "title")[0]!;
  const onlyText = patch(slide, e => e.id === title.id, { text: "Outro título" });
  assert.equal(texts(onlyText, "title")[0]!.edited, undefined);
  assert.equal(onlyText.content.title, "Outro título");

  const styled = patch(slide, e => e.id === title.id, { font: "script" });
  assert.equal(texts(styled, "title")[0]!.edited, true);

  const moved = patch(slide, e => e.id === title.id, { x: title.x + 20 });
  assert.equal(texts(moved, "title")[0]!.edited, true);

  const swapped = patch(slide, e => e.type === "image", { src: "https://example.com/nova.jpg" });
  assert.equal(photo(swapped)!.edited, true);

  const decor = slide.elements.find(e => e.role === "decor" || e.role === "chrome");
  if (decor) {
    const d = patch(slide, e => e.id === decor.id, { x: decor.x + 10 });
    assert.equal(d.elements.find(e => e.id === decor.id)!.edited, undefined);
  }
});

test("trocar layout leva fonte e cor editadas, com posição do novo layout", () => {
  let slide = buildSlide(COVER, "foto-tarja", "carousel");
  const title = texts(slide, "title")[0]!;
  slide = patch(slide, e => e.id === title.id, { font: "script", color: "#ff0066", letterSpacing: 0.08, x: title.x + 33 });

  const next = applyLayout(slide, "manchete", "carousel");
  const fresh = buildSlide(syncContent(slide).content, "manchete", "carousel");
  const nt = texts(next, "title")[0]!;
  const ft = texts(fresh, "title")[0]!;
  assert.equal(next.layoutId, "manchete");
  assert.equal(nt.text, ft.text, "texto vem do conteúdo");
  assert.equal(nt.font, "script");
  assert.equal(nt.color, "#ff0066");
  assert.equal(nt.letterSpacing, 0.08);
  assert.equal(nt.edited, true);
  assert.deepEqual([nt.x, nt.y, nt.w, nt.h, nt.size], [ft.x, ft.y, ft.w, ft.h, ft.size], "posição e tamanho do novo layout");
  // o que não foi editado continua com o estilo do layout novo
  assert.equal(nt.weight, ft.weight);
  assert.equal(nt.variant, ft.variant);
  // subtítulo intocado: igual ao layout novo
  assert.deepEqual(
    texts(next, "subtitle").map(t => [t.font, t.color]),
    texts(fresh, "subtitle").map(t => [t.font, t.color]),
  );
});

test("estilo editado vale para todas as linhas de uma manchete fatiada no novo layout", () => {
  let slide = buildSlide(COVER, "foto-tarja", "carousel");
  const title = texts(slide, "title")[0]!;
  slide = patch(slide, e => e.id === title.id, { color: "#123456" });
  const next = applyLayout(slide, "duo-capa-foto", "carousel");
  const lines = texts(next, "title");
  assert.ok(lines.length > 1, "duo-capa-foto fatia a manchete");
  assert.ok(lines.every(l => l.color === "#123456"));
  assert.ok(lines.every(l => l.variant === "label"), "variante do layout novo continua (não foi editada)");
});

test("foto trocada e recortada acompanha a troca de layout", () => {
  let slide = buildSlide(COVER, "foto-tarja", "carousel");
  slide = patch(slide, e => e.type === "image", { src: "https://example.com/nova.jpg" });
  slide = patch(slide, e => e.type === "image", { crop: "0.1,0.1,0.8,0.8", focusX: 30, focusY: 70, zoom: 1.6, tone: "duo", duoLight: "accent", duoDark: "#112233" });

  const next = applyLayout(slide, "foto-dividida", "carousel");
  const img = photo(next)!;
  assert.equal(img.src, "https://example.com/nova.jpg");
  assert.equal(img.crop, "0.1,0.1,0.8,0.8");
  assert.equal(img.focusX, 30);
  assert.equal(img.focusY, 70);
  assert.equal(img.zoom, 1.6);
  assert.equal(img.tone, "duo");
  assert.equal(img.duoLight, "accent");
  assert.equal(img.duoDark, "#112233");
  const fresh = photo(buildSlide(syncContent(slide).content, "foto-dividida", "carousel"))!;
  assert.deepEqual([img.x, img.y, img.w, img.h], [fresh.x, fresh.y, fresh.w, fresh.h]);
});

test("sem tratamento de foto editado, o layout novo aplica o dele (ex.: P&B da numerada)", () => {
  let slide = buildSlide(COVER, "foto-tarja", "carousel");
  slide = patch(slide, e => e.type === "image", { src: "https://example.com/nova.jpg" });
  const next = applyLayout(slide, "num-foto-cheia", "carousel");
  const ref = photo(buildSlide(syncContent(slide).content, "num-foto-cheia", "carousel"))!;
  assert.equal(photo(next)!.tone, ref.tone);
  assert.equal(photo(next)!.src, "https://example.com/nova.jpg");
});

test("layout sem foto: a foto trocada fica na página como elemento livre", () => {
  let slide = buildSlide(COVER, "foto-tarja", "carousel");
  slide = patch(slide, e => e.type === "image", { src: "https://example.com/nova.jpg", zoom: 2 });
  const next = applyLayout(slide, "manchete", "carousel");
  assert.equal(photo(next), undefined);
  const free = next.elements.find((e): e is CanvasImageEl => e.type === "image" && e.role === "free");
  assert.ok(free, "foto mantida como livre");
  assert.equal(free.src, "https://example.com/nova.jpg");
  assert.equal(free.zoom, 2);
  assert.equal(next.content.image, undefined, "não duplica a foto num próximo layout com moldura");

  // Foto não trocada pelo usuário não vira elemento livre.
  const untouched = applyLayout(buildSlide(COVER, "foto-tarja", "carousel"), "manchete", "carousel");
  assert.equal(untouched.elements.some(e => e.type === "image"), false);
});

test("decoração apagada não volta na troca de formato (mesmo layout), mas volta em outro layout", () => {
  const base = buildSlide(COVER, "stickers", "carousel");
  const decor = base.elements.filter(e => e.role === "decor");
  assert.ok(decor.length > 2);
  const removed = decor[1]!;
  const slide = edit(base, s => ({ ...s, elements: s.elements.filter(e => e.id !== removed.id) }));

  const story = reflowCanvas({ version: 1, paletteId: "x", slides: [slide] }, "carousel", "story").slides[0]!;
  const storyFresh = buildSlide(syncContent(slide).content, "stickers", "story");
  assert.equal(story.elements.filter(e => e.role === "decor").length, storyFresh.elements.filter(e => e.role === "decor").length - 1);

  const back = reflowCanvas({ version: 1, paletteId: "x", slides: [story] }, "story", "carousel").slides[0]!;
  assert.equal(back.elements.filter(e => e.role === "decor").length, decor.length - 1, "continua apagada na volta");

  const same = applyLayout(slide, "stickers", "carousel");
  assert.equal(same.elements.filter(e => e.role === "decor").length, decor.length - 1);

  const other = applyLayout(slide, "manchete", "carousel");
  const otherFresh = buildSlide(syncContent(slide).content, "manchete", "carousel");
  assert.equal(other.elements.filter(e => e.role === "decor").length, otherFresh.elements.filter(e => e.role === "decor").length);
});

test("troca de formato 4:5 → 9:16 mantém estilo, foto e elementos livres", () => {
  let slide = buildSlide(COVER, "foto-tarja", "carousel");
  const title = texts(slide, "title")[0]!;
  slide = patch(slide, e => e.id === title.id, { font: "mono", fill: "accent", variant: "tarja", italic: true, upper: true, markColor: "primary", weight: 800 });
  slide = patch(slide, e => e.type === "image", { src: "https://example.com/nova.jpg", focusY: 20 });
  slide = { ...slide, elements: [...slide.elements, { ...texts(slide, "title")[0]!, id: "livre", role: "free", text: "nota", y: 1000, edited: undefined }] };

  const story = reflowCanvas({ version: 1, paletteId: "x", slides: [slide] }, "carousel", "story").slides[0]!;
  const t = texts(story, "title")[0]!;
  assert.deepEqual(
    [t.font, t.fill, t.variant, t.italic, t.upper, t.markColor, t.weight],
    ["mono", "accent", "tarja", true, true, "primary", 800],
  );
  assert.equal(photo(story)!.src, "https://example.com/nova.jpg");
  assert.equal(photo(story)!.focusY, 20);
  const free = story.elements.find(e => e.id === "livre")!;
  assert.equal(free.y, Math.round(1000 * (1920 / 1350)));
  assert.equal(story.id, slide.id);
});

test("aplicar família no post inteiro preserva estilos e foto editados", () => {
  let slide = buildSlide(COVER, "foto-tarja", "carousel");
  const title = texts(slide, "title")[0]!;
  slide = patch(slide, e => e.id === title.id, { color: "#abcdef" });
  slide = patch(slide, e => e.type === "image", { src: "https://example.com/nova.jpg", crop: "0,0,0.5,0.5" });
  const out = applyFamilyToCanvas({ version: 1, paletteId: "x", slides: [slide] }, "duo", "carousel").slides[0]!;
  assert.ok(texts(out, "title").every(t => t.color === "#abcdef"));
  const img = photo(out) ?? out.elements.find((e): e is CanvasImageEl => e.type === "image");
  assert.ok(img);
  assert.equal(img.src, "https://example.com/nova.jpg");
  assert.equal(img.crop, "0,0,0.5,0.5");
});

test("rebuildSlide com conteúdo novo (IA) mantém estilos editados", () => {
  let slide = buildSlide(COVER, "manchete", "carousel");
  const title = texts(slide, "title")[0]!;
  slide = patch(slide, e => e.id === title.id, { font: "hand" });
  const out = rebuildSlide(slide, { layoutId: "manchete", fromAspect: "carousel", toAspect: "carousel", content: { ...COVER, title: "Título reescrito" } });
  assert.equal(texts(out, "title")[0]!.text, "Título reescrito");
  assert.equal(texts(out, "title")[0]!.font, "hand");
});

test("manchete fatiada: editar uma parte recompõe o título e refaz as linhas", () => {
  let slide = buildSlide(COVER, "duo-capa-foto", "carousel");
  assert.ok(isSlicedHeadline(slide, "title"));
  const before = texts(slide, "title");
  slide = patch(slide, e => e.id === before[0]!.id, { color: "#00aa00" });

  // Usuário reescreve a primeira linha com uma frase bem mais longa.
  const longer = edit(slide, s => ({
    ...s,
    elements: s.elements.map(e => (e.id === before[0]!.id && e.type === "text" ? { ...e, text: "Um jeito muito mais simples e direto de" } : e)),
  }));
  const joined = longer.content.title!;
  assert.equal(joined, ["Um jeito muito mais simples e direto de", ...before.slice(1).map(b => b.text)].join(" "));

  const resliced = resliceRole(longer, "title", "carousel");
  const lines = texts(resliced, "title");
  const expected = texts(buildSlide(longer.content, "duo-capa-foto", "carousel"), "title").map(l => l.text);
  assert.deepEqual(lines.map(l => l.text), expected, "linhas quebradas pelas regras do layout");
  assert.equal(syncContent(resliced).content.title, joined.replace(/\s+/g, " "));
  assert.equal(lines[0]!.x, texts(longer, "title")[0]!.x, "primeira linha fica onde estava");
  assert.equal(lines[0]!.y, texts(longer, "title")[0]!.y);
  assert.equal(lines[0]!.id, before[0]!.id, "mantém o id (seleção continua)");
  assert.ok(lines.every(l => l.color === "#00aa00"), "estilo editado mantido");
  // outros elementos não mudam
  const others = (s: CanvasSlide) => s.elements.filter(e => e.role !== "title").map(e => e.id);
  assert.deepEqual(others(resliced), others(longer));

  // Título completo editado pelo campo do aviso.
  const viaField = resliceRole(slide, "title", "carousel", "Frase nova curta");
  assert.equal(syncContent(viaField).content.title, texts(viaField, "title").map(l => l.text).join(" "));
  assert.equal(viaField.content.title, "Frase nova curta");
});

test("resliceRole não mexe em quem não é manchete fatiada", () => {
  const slide = buildSlide(COVER, "manchete", "carousel");
  assert.equal(isSlicedHeadline(slide, "title"), false);
  assert.equal(resliceRole(slide, "title", "carousel", "x"), slide);
});
