import assert from "node:assert/strict";
import test from "node:test";
import { CANVAS_SIZE, contrastRatio, reflowCanvas, rebuildSlide, type CanvasTextEl } from "./canvas";
import { breakLines, compileFreePage, FREE_OBJECTS, fulfillWish } from "./freeDesign";
import { DIRECTIONS, nearestAspect, newDesignPrompt, pickDirections } from "./newDesign";

const text = (over: Record<string, unknown> = {}) => ({ type: "text", text: "Organize a semana", x: 80, y: 200, w: 900, h: 300, font: "Bebas Neue", size: 180, color: "#111111", ...over });
const texts = (page: ReturnType<typeof compileFreePage>) => page.slide.elements.filter((e): e is CanvasTextEl => e.type === "text" && e.role !== "chrome");

test("entrada estranha não derruba a página", () => {
  for (const raw of [null, 3, "x", { elements: "y" }, { elements: [null, 1, { type: "???" }, { type: "text" }, { type: "object", id: "nada" }, { type: "shape", fill: "red" }, text({ x: "abc", size: NaN })] }]) {
    const { slide } = compileFreePage(raw, { aspect: "carousel" });
    assert.match(slide.background, /^#[\dA-F]{6}$/);
    assert.ok(slide.elements.every(e => [e.x, e.y, e.w, e.h].every(Number.isFinite)));
  }
});

test("o texto fica na margem, cabe na página e não encosta no próximo", () => {
  const page = compileFreePage({ background: "#FFFFFF", elements: [text({ x: -40, w: 1400, text: "Uma frase bem comprida que não cabe em uma linha só neste tamanho", h: 100 }), text({ y: 620, size: 40, text: "Depois vem a explicação, em letra menor.", font: "Inter" })] }, { aspect: "carousel" });
  const [a, b] = texts(page) as [CanvasTextEl, CanvasTextEl];
  assert.ok(a.x >= 56 && a.x + a.w <= 1080 - 56);
  assert.ok(a.y + a.h <= b.y, `${a.y + a.h} passa de ${b.y}`);
  assert.ok(a.text.includes("\n"));
});

test("letra ilegível sobre o fundo é trocada; sobre a foto, a foto escurece", () => {
  const flat = texts(compileFreePage({ background: "#111111", elements: [text({ color: "#222222" })] }, { aspect: "carousel" }))[0]!;
  assert.ok(contrastRatio(flat.color as string, "#111111") >= 4.5);
  const { slide } = compileFreePage({ elements: [{ type: "image", prompt: "praia ao entardecer", x: 0, y: 0, w: 1080, h: 1350 }, text({ color: "#333333" })] }, { aspect: "carousel" });
  const photo = slide.elements.find(e => e.type === "image")!;
  assert.ok(photo.type === "image" && (photo.overlay ?? 0) >= 0.4);
});

test("a cópia de um post não mexe nas cores nem põe assinatura", () => {
  const { slide } = compileFreePage({ background: "#111111", elements: [text({ color: "#222222" })] }, { aspect: "carousel", exact: true });
  assert.equal(slide.elements.length, 1);
  assert.equal((slide.elements[0] as CanvasTextEl).color, "#222222");
});

test("cada texto ganha um papel e a reescrita troca só as palavras", () => {
  const { slide } = compileFreePage({ elements: [text({ y: 100, size: 30, h: 40, text: "GUIA", font: "Inter" }), text({ y: 200 }), text({ y: 700, size: 40, font: "Inter", text: "Comece pelo que não pode esperar e deixe o resto para depois do almoço." }), { type: "shape", shape: "rect", x: 0, y: 1000, w: 500, h: 200, fill: "#FF0000" }] }, { aspect: "carousel" });
  assert.equal(slide.content.eyebrow, "GUIA");
  assert.match(slide.content.title!, /Organize/);
  assert.match(slide.content.body!, /Comece/);
  const next = rebuildSlide(slide, { layoutId: "free", fromAspect: "carousel", toAspect: "carousel", content: { ...slide.content, title: "Semana leve" } });
  assert.deepEqual(next.elements.map(e => [e.id, e.x, e.y, e.w]), slide.elements.map(e => [e.id, e.x, e.y, e.w]));
  assert.equal(next.elements.filter(e => e.type === "text" && e.text === "Semana leve").length, 1);
});

test("a página desenhada vai inteira para os outros formatos", () => {
  const { slide } = compileFreePage({ elements: [{ type: "shape", shape: "rect", x: 0, y: 0, w: 1080, h: 1350, fill: "#FFCC00" }, text(), text({ y: 900, size: 40, text: "Fim da página", font: "Inter" })] }, { aspect: "carousel" });
  for (const to of ["story", "square", "portrait"] as const) {
    const [moved] = reflowCanvas({ version: 1, paletteId: "x", slides: [slide] }, "carousel", to).slides;
    const { width, height } = CANVAS_SIZE[to];
    assert.equal(moved!.elements.length, slide.elements.length);
    assert.deepEqual([moved!.elements[0]!.w, moved!.elements[0]!.h], [width, height]);
    assert.ok(moved!.elements.every(e => e.y >= 0 && e.y + e.h <= height + 1), to);
  }
});

test("trocar de formato e voltar devolve o desenho no tamanho original", () => {
  for (const start of ["carousel", "story", "square"] as const) {
    const { slide } = compileFreePage({ elements: [text(), text({ y: 700, size: 40, text: "Fim da página", font: "Inter" })] }, { aspect: start });
    let canvas = { version: 1 as const, paletteId: "x", slides: [slide] };
    let at: "carousel" | "story" | "square" | "portrait" = start;
    for (const to of ["story", "square", "portrait", "carousel", "square", start] as const) { canvas = reflowCanvas(canvas, at, to); at = to; }
    canvas.slides[0]!.elements.forEach((el, i) => {
      const was = slide.elements[i]!;
      for (const key of ["x", "y", "w", "h"] as const) assert.ok(Math.abs(el[key] - was[key]) <= 4, `${start} ${key}: ${was[key]} virou ${el[key]}`);
      if (el.type === "text" && was.type === "text") assert.ok(Math.abs(el.size - was.size) <= 2);
    });
  }
});

test("o que foi posto na sobra do Stories continua na página ao voltar para 4:5", () => {
  const { slide } = compileFreePage({ elements: [text()] }, { aspect: "carousel" });
  const story = reflowCanvas({ version: 1, paletteId: "x", slides: [slide] }, "carousel", "story");
  const page = story.slides[0]!;
  const extra = { ...page.elements.find(e => e.type === "text")!, id: "extra", role: "free" as const, y: 1800, h: 80 };
  const [back] = reflowCanvas({ ...story, slides: [{ ...page, elements: [...page.elements, extra] }] }, "story", "carousel").slides;
  const el = back!.elements.find(e => e.id === "extra")!;
  assert.ok(el.y >= 0 && el.y + el.h <= CANVAS_SIZE.carousel.height);
});

test("a imagem criada entra no lugar; o recorte que falhou some e a foto que falhou deixa a moldura", () => {
  const { slide, wishes } = compileFreePage({ elements: [{ type: "image", prompt: "vaso de planta", cutout: true, x: 100, y: 100, w: 300, h: 300 }, { type: "image", prompt: "mesa vista de cima", x: 0, y: 600, w: 1080, h: 500 }] }, { aspect: "carousel" });
  assert.deepEqual(wishes.map(w => w.cutout), [true, false]);
  assert.equal(fulfillWish(slide, wishes[0]!, null).elements.filter(e => e.type === "image").length, 1);
  assert.equal(fulfillWish(slide, wishes[1]!, null).elements.filter(e => e.type === "image").length, 2);
  const done = fulfillWish(slide, wishes[1]!, "/a.webp");
  assert.equal(done.content.image, "/a.webp");
});

test("grifo que atravessa a quebra continua fechado em cada linha", () => {
  assert.deepEqual(breakLines("um ==dois três== quatro", l => l.replace(/=/g, "").length <= 8), ["um ==dois==", "==três==", "quatro"]);
});

test("o pedido cita só o que o editor aceita e nenhuma foto licenciada", () => {
  const prompt = newDesignPrompt({ idea: "Como cuidar de plantas", output: "carousel", aspect: "carousel", images: false, directions: pickDirections(() => 0) });
  assert.ok(prompt.includes("Como cuidar de plantas") && !prompt.includes('"type":"image"'));
  assert.ok(FREE_OBJECTS.length > 100 && FREE_OBJECTS.every(o => o.kind === "image" && !("source" in o.asset)));
  assert.equal(new Set(pickDirections(Math.random, DIRECTIONS.length)).size, DIRECTIONS.length);
  assert.equal(nearestAspect(1080 / 1350), "4:5");
});
