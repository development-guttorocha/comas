import assert from "node:assert/strict";
import test from "node:test";
import { buildSlide, CANVAS_SIZE, imageEl, LAYOUTS, rebuildSlide, reflowCanvas, textEl, type CanvasElement, type SlideContent } from "./canvas";
import { canScheduleAspect, readAspect, STUDIO_ASPECTS } from "./studioTypes";

const content = (kind: SlideContent["kind"]): SlideContent => ({
  kind,
  eyebrow: "GUIA RÁPIDO",
  title: "Três passos para ==organizar== a semana",
  subtitle: "Comece pelo que não pode esperar.",
  body: "Separe uma hora no domingo e escolha só três prioridades.",
  wrong: "Fazer tudo de uma vez",
  right: "Fazer uma coisa por vez",
  items: "Escolher as prioridades\nReservar os horários\nRever na sexta",
  quote: "Feito é melhor que perfeito.",
  author: "Sua marca",
  step: "01",
  cta: "Salve este post",
});

/** Quanto do elemento fica fora da página, de 0 a 1. */
function outside(el: CanvasElement, W: number, H: number) {
  const w = Math.max(0, Math.min(el.x + el.w, W) - Math.max(el.x, 0));
  const h = Math.max(0, Math.min(el.y + el.h, H) - Math.max(el.y, 0));
  return 1 - (w * h) / (el.w * el.h);
}

test("nos formatos novos, nenhum layout tira da página texto que cabia no 4:5", () => {
  for (const layout of LAYOUTS) {
    const texts = (aspect: "carousel" | "portrait" | "square") => {
      const { width, height } = CANVAS_SIZE[aspect];
      return buildSlide(content(layout.kinds[0] ?? "free"), layout.id, aspect).elements
        .filter(e => e.type === "text" && e.role !== "decor")
        .filter(e => outside(e, width, height) > 0.02).length;
    };
    const base = texts("carousel");
    for (const aspect of ["portrait", "square"] as const) assert.ok(texts(aspect) <= base, `${layout.id} em ${aspect}`);
  }
});

test("ir para o quadrado e voltar devolve os elementos livres ao lugar", () => {
  const photo = imageEl("free", "/a.webp", { x: 200, y: 900, w: 700, h: 400 });
  const note = textEl("free", "Oi", { x: 100, y: 1200, w: 300, h: 80 }, { size: 40 });
  const slide = { ...buildSlide(content("cover"), LAYOUTS[0]!.id, "carousel") };
  const canvas = { version: 1 as const, paletteId: "brand", slides: [{ ...slide, elements: [...slide.elements, photo, note] }] };
  const square = reflowCanvas(canvas, "carousel", "square");
  for (const el of square.slides[0]!.elements.filter(e => e.role === "free")) assert.equal(outside(el, 1080, 1080), 0);
  const back = reflowCanvas(square, "square", "carousel").slides[0]!.elements.filter(e => e.role === "free");
  for (const [i, before] of [photo, note].entries()) {
    for (const key of ["x", "y", "w", "h"] as const) assert.ok(Math.abs(back[i]![key] - before[key]) <= 2, `${key}: ${back[i]![key]}`);
  }
  assert.equal(back[1]!.type === "text" && back[1]!.size, 40);
});

test("trocar o layout sem trocar o formato não mexe nos elementos livres", () => {
  const note = textEl("free", "Oi", { x: 100, y: 900, w: 300, h: 80 }, { size: 40 });
  const slide = buildSlide(content("cover"), LAYOUTS[0]!.id, "square", [note]);
  const next = rebuildSlide(slide, { layoutId: LAYOUTS[1]!.id, fromAspect: "square", toAspect: "square" });
  assert.deepEqual(next.elements.find(e => e.id === note.id), note);
});

test("formato desconhecido vira 4:5 e o agendamento segue os limites da API do Instagram", () => {
  assert.equal(readAspect("square"), "square");
  assert.equal(readAspect("toString"), "carousel");
  assert.equal(readAspect(undefined), "carousel");
  assert.deepEqual(STUDIO_ASPECTS.filter(canScheduleAspect), ["carousel", "square", "story"]);
});
