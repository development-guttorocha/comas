import {
  shapeEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { button, footer, isPair, rowsOf, shot, tag, tightHeadline, under } from "./ensaioLayouts";
import { area, para } from "./mesaLayouts";
import { oneLine } from "./revistaLayouts";
import { typeSetById } from "./typeSets";

/**
 * Cena: a foto ocupa a página inteira e o texto mora nela. Quem garante a leitura é a sombra da
 * própria foto (`shade`), que escurece só o lado onde o texto está. O nicho traz fotos de exemplo
 * (`photos`), e a pessoa troca pela dela sem mexer no resto.
 */

const M = 64;

const setOf = (c: SlideContent) => (typeSetById(c.typeSet)?.voices ? typeSetById(c.typeSet)! : typeSetById("gestao")!);
/** Manchete da página. Cursiva inclinada desce além da caixa: o que vem depois ganha um respiro. */
function headline(els: CanvasElement[], c: SlideContent, box: Frame, o: Parameters<typeof tightHeadline>[3] = {}): number {
  const set = setOf(c);
  const slack = set.fonts.script && !set.fonts.script.italic ? 26 : 0;
  return slack + tightHeadline(els, { ...c, typeSet: set.id }, { ...box, h: box.h - slack }, { align: "left", ratio: 1.6, lines: 4, clear: true, leading: 0.08, color: "contrast", accent: "pop", ...o });
}

/** A foto da página. Sem foto, fica o objeto do nicho na parede da cor de destaque. */
const scene = (c: SlideContent, ctx: LayoutCtx, o: Partial<CanvasImageEl>): CanvasImageEl =>
  shot(c, { x: 0, y: 0, w: ctx.W, h: ctx.H }, { radius: 0, artWall: "accent", ...o });
const line = (x: number, y: number, w: number, h = 2, opacity = 0.55, color: CanvasColor = "white"): CanvasElement => shapeEl("decor", "line", { x, y, w, h }, color, { opacity });
/** Centraliza o item na linha pela altura real do texto. */
const inRow = (c: SlideContent, el: CanvasTextEl, y: number, row: number): CanvasTextEl => {
  const h = oneLine(c, el, setOf(c));
  return { ...el, y: Math.round(y + (row - h) / 2), h };
};
const block = (box: Frame, fill: CanvasColor): CanvasElement => shapeEl("decor", "rect", box, fill, { radius: 0 });
const text = (role: CanvasTextEl["role"], value: string, box: Frame, size: number, o: Partial<CanvasTextEl> = {}) =>
  para(role, value, box, { size, weight: 500, lineHeight: 1.28, ...o });
/** Letra de caneta some em corpo pequeno: nesses conjuntos a nota vai na letra de texto. */
const noteFont = (c: SlideContent): Partial<CanvasTextEl> => (setOf(c).fonts.script && !setOf(c).fonts.script!.italic ? { weight: 700 } : { font: "script" });
const isCta = (c: SlideContent) => Boolean(c.cta && c.kind === "cta");
const page = (els: CanvasElement[], ctx: LayoutCtx) => ({ background: "accent" as const, texture: "none" as const, elements: [...els, ...footer(ctx)] });
const noteOf = (c: SlideContent) => (c.note && under(c)?.role !== "note" ? c.note : "");

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function cenaLayouts(): LayoutDef[] {
  return [
    {
      id: "cena-abertura", family: "cena", label: "Abertura", hint: "Foto na página inteira e manchete grande embaixo", kinds: ["cover", "cta", "image"],
      build: (c, ctx) => {
        const a = area(ctx);
        const sup = under(c);
        const bottom = a.y + a.h;
        const w = ctx.W - 2 * M;
        const foot = isCta(c) ? 112 : 0;
        const supH = sup ? 104 : 0;
        const top = ctx.H * 0.54;
        const els: CanvasElement[] = [scene(c, ctx, { shade: "bottom" }), ...tag(c, M, a.y - 6, w)];
        headline(els, c, { x: M - 4, y: top, w: w + 8, h: bottom - foot - supH - 30 - top }, { valign: "bottom", max: 300 });
        if (sup) els.push(text(sup.role, sup.text, { x: M, y: bottom - foot - supH + 2, w: w * 0.86, h: supH - 8 }, 40));
        if (foot) els.push(button(c.cta!, { x: M, y: bottom - 88, w: 620, h: 82 }, { align: "left" }));
        return page(els, ctx);
      },
    },
    {
      id: "cena-ceu", family: "cena", label: "Título no alto", hint: "Manchete no alto da foto e apoio no pé, com o meio livre", kinds: ["cover", "image", "step", "quote"],
      build: (c, ctx) => {
        const a = area(ctx);
        const sup = under(c);
        const bottom = a.y + a.h;
        const w = ctx.W - 2 * M;
        const y = a.y + (c.eyebrow ? 70 : 0);
        const els: CanvasElement[] = [scene(c, ctx, { shade: "top" }), ...tag(c, M, a.y - 6, w)];
        headline(els, c, { x: M - 4, y, w: w + 8, h: ctx.H * 0.43 - y }, { max: 260 });
        const note = noteOf(c);
        const supH = note ? 190 : 130;
        if (sup) {
          els.push(line(M, bottom - supH - 10, w), text(sup.role, sup.text, { x: M, y: bottom - supH + 16, w: note ? w * 0.6 : w * 0.8, h: supH - 20 }, 42));
          if (note) els.push(text("note", note, { x: M + w * 0.68, y: bottom - supH + 16, w: w * 0.32, h: supH - 20 }, 42, { ...noteFont(c), color: "pop", lineHeight: 1.14 }));
        }
        return page(els, ctx);
      },
    },
    {
      id: "cena-frase", family: "cena", label: "Frase cheia", hint: "Foto escurecida com a frase ocupando a página toda", kinds: ["quote", "cover", "cta"],
      build: (c, ctx) => {
        const a = area(ctx);
        const sup = under(c);
        const bottom = a.y + a.h;
        const w = ctx.W - 2 * M;
        const foot = (sup ? 110 : 0) + (isCta(c) ? 112 : 0);
        const y = a.y + (c.eyebrow ? 60 : 0);
        const els: CanvasElement[] = [scene(c, ctx, { overlay: 0.5 }), ...tag(c, M, a.y - 6, w)];
        headline(els, c, { x: M - 4, y, w: w + 8, h: bottom - foot - 30 - y }, { valign: "center", max: 420, lines: 5, ratio: 1.9 });
        if (sup) els.push(text(sup.role, sup.text, { x: M, y: bottom - foot + 6, w: w * 0.8, h: 100 }, 40));
        if (isCta(c)) els.push(button(c.cta!, { x: M, y: bottom - 88, w: 620, h: 82 }, { align: "left" }));
        return page(els, ctx);
      },
    },
    {
      id: "cena-filme", family: "cena", label: "Cartaz de filme", hint: "Título centralizado embaixo, com fio e linha de créditos", kinds: ["cover", "quote", "cta", "image"],
      build: (c, ctx) => {
        const a = area(ctx);
        const sup = under(c);
        const bottom = a.y + a.h;
        const w = ctx.W - 2 * M;
        const foot = isCta(c) ? 112 : 0;
        const supH = sup ? 136 : 0;
        const top = ctx.H * 0.52;
        const els: CanvasElement[] = [scene(c, ctx, { shade: "bottom" }), ...tag(c, M, a.y - 6, w, { align: "center" })];
        headline(els, c, { x: M, y: top, w, h: bottom - foot - supH - 40 - top }, { align: "center", valign: "bottom", max: 230, ratio: 2 });
        if (sup) els.push(line(ctx.W / 2 - 60, bottom - foot - supH - 4, 120, 3, 1), text(sup.role, sup.text, { x: 170, y: bottom - foot - supH + 20, w: ctx.W - 340, h: supH - 24 }, 42, { align: "center" }));
        if (foot) els.push(button(c.cta!, { x: ctx.W / 2 - 310, y: bottom - 88, w: 620, h: 82 }));
        return page(els, ctx);
      },
    },
    {
      id: "cena-coluna", family: "cena", label: "Coluna lateral", hint: "Texto numa coluna à esquerda, com a foto aberta à direita", kinds: ["step", "cover", "free", "cta"],
      build: (c, ctx) => {
        const a = area(ctx);
        const sup = under(c);
        const bottom = a.y + a.h;
        const w = 600;
        const els: CanvasElement[] = [scene(c, ctx, { shade: "left", overlay: 0.25, focusX: 60 }), ...tag(c, M, a.y - 6, w)];
        const y = a.y + a.h * 0.16;
        if (c.step) els.push(textEl("step", c.step, { x: M, y: a.y + 52, w: 200, h: 60 }, { size: 46, weight: 600, color: "pop", lineHeight: 1.2 }));
        const end = headline(els, c, { x: M - 3, y, w, h: a.h * 0.42 }, { max: 220 });
        const note = noteOf(c);
        const low = bottom - (isCta(c) ? 116 : 0);
        els.push(line(M, end + 44, 120, 4, 1));
        if (sup) els.push(text(sup.role, sup.text, { x: M, y: end + 76, w: w - 50, h: low - end - 90 - (note ? 130 : 0) }, 48));
        if (note) els.push(text("note", note, { x: M, y: low - 118, w: w - 50, h: 112 }, 48, { ...noteFont(c), color: "pop", lineHeight: 1.14 }));
        if (isCta(c)) els.push(button(c.cta!, { x: M, y: bottom - 88, w, h: 82 }, { align: "left" }));
        return page(els, ctx);
      },
    },
    {
      id: "cena-numero", family: "cena", label: "Passo", hint: "Número enorme sobre a foto, título e explicação embaixo", kinds: ["step", "free"],
      build: (c, ctx) => {
        const a = area(ctx);
        const sup = under(c);
        const bottom = a.y + a.h;
        const w = ctx.W - 2 * M;
        const n = (c.step ?? "").replace(/^0+(?=\d)/, "");
        const top = ctx.H * 0.55;
        const els: CanvasElement[] = [scene(c, ctx, { shade: "ends" }), ...tag(c, M, a.y - 6, w - 220)];
        const font = setOf(c).fonts.serif;
        if (n) els.push({ ...textEl("step", n, { x: ctx.W - M - 300, y: a.y - 40, w: 300, h: 300 }, { font: "serif", size: 270, weight: 400, align: "right", lineHeight: 1.1, letterSpacing: -0.02 }), ...(font ? { webFont: font.family, webFontStyles: font.styles } : {}) } as CanvasElement);
        const end = headline(els, c, { x: M - 3, y: top, w: w + 6, h: a.h * 0.2 }, { lines: 2, max: 190 });
        const note = noteOf(c);
        const ty = end + 40;
        els.push(line(M, ty, w));
        if (sup) els.push(text(sup.role, sup.text, { x: M, y: ty + 24, w: note ? w * 0.62 : w, h: bottom - ty - 30 }, 46));
        if (note) els.push(text("note", note, { x: M + w * 0.7, y: ty + 24, w: w * 0.3, h: bottom - ty - 30 }, 48, { ...noteFont(c), color: "pop", lineHeight: 1.14 }));
        return page(els, ctx);
      },
    },
    {
      id: "cena-lista", family: "cena", label: "Lista na foto", hint: "Itens separados por fios sobre a foto escurecida", kinds: ["checklist", "before_after", "free"],
      build: (c, ctx) => {
        const a = area(ctx);
        const rows = rowsOf(c, 6);
        const bottom = a.y + a.h;
        const w = ctx.W - 2 * M;
        const els: CanvasElement[] = [scene(c, ctx, { overlay: 0.56 }), ...tag(c, M, a.y - 6, w)];
        const y = a.y + (c.eyebrow ? 70 : 0);
        const end = headline(els, c, { x: M - 3, y, w: w + 6, h: a.h * 0.32 }, { max: 220, lines: 3 });
        const note = c.note && !isPair(c) ? 84 : 0;
        const top = end + 54;
        const row = Math.min(190, (bottom - note - top) / Math.max(1, rows.length));
        const start = bottom - note - row * rows.length;
        rows.forEach((r, i) => {
          const ry = start + i * row;
          els.push(line(M, ry, w));
          if (r.label) els.push(text(r.label.role, r.label.text, { x: M, y: ry + 26, w: 270, h: row - 36 }, 50, { font: "script", color: "pop", lineHeight: 1.12 }));
          else els.push(textEl("decor", String(i + 1), { x: M, y: Math.round(ry + row / 2 - 33), w: 80, h: 65 }, { size: 47, weight: 600, color: "pop", lineHeight: 1.22 }));
          const x = M + (r.label ? 300 : 100);
          const item = text(r.role, r.text, { x, y: ry + 12, w: ctx.W - M - x, h: row - 20 }, 47, { part: r.part, lineHeight: 1.22 });
          els.push(inRow(c, item, ry, row));
        });
        if (note) els.push(line(M, bottom - note, w), text("note", c.note!, { x: M, y: bottom - note + 18, w, h: note - 18 }, 42, { ...noteFont(c), lineHeight: 1.2 }));
        return page(els, ctx);
      },
    },
    {
      id: "cena-ficha", family: "cena", label: "Ficha", hint: "Quadro de papel no pé da foto com título e texto", kinds: ["step", "checklist", "cta", "cover", "image"],
      build: (c, ctx) => {
        const a = area(ctx);
        const sup = under(c);
        const bottom = a.y + a.h;
        const rows = c.items ? rowsOf(c, 5) : [];
        const w = ctx.W - 2 * M;
        const pad = 48;
        const h = Math.round(a.h * (rows.length ? 0.6 : isCta(c) ? 0.48 : 0.43));
        const y = bottom - h - 10;
        const inner = w - 2 * pad;
        const x = M + pad;
        const els: CanvasElement[] = [scene(c, ctx, { shade: "foot", focusY: 30 }), block({ x: M, y, w, h }, "surface")];
        if (c.step) els.push(textEl("step", c.step, { x: M + w - pad - 120, y: y + 34, w: 120, h: 40 }, { size: 30, weight: 600, align: "right", color: "pop", lineHeight: 1.25 }));
        els.push(...tag(c, x, y + 36, inner - 140, { color: "pop" }));
        const headY = y + (c.eyebrow || c.step ? 92 : pad);
        const low = y + h - pad;
        const foot = isCta(c) ? 104 : 0;
        const end = headline(els, c, { x: x - 2, y: headY, w: inner, h: rows.length ? h * 0.27 : (low - headY) * (sup ? 0.52 : 0.9) }, { max: 170, lines: 3 });
        if (rows.length) {
          const top = end + 36;
          const row = (low + 20 - top) / rows.length;
          rows.forEach((r, i) => {
            els.push(line(x, top + i * row, inner, 2, 0.3, "primary"));
            const item = text(r.role, r.text, { x, y: 0, w: inner, h: row - 14 }, 42, { part: r.part, lineHeight: 1.2 });
            els.push(inRow(c, item, top + i * row, row));
          });
        } else if (sup) els.push(text(sup.role, sup.text, { x, y: end + 36, w: inner, h: low - foot - end - 36 }, 50));
        if (foot) els.push(button(c.cta!, { x, y: low - 80, w: inner, h: 80 }, { align: "left" }));
        return page(els, ctx);
      },
    },
    {
      id: "cena-faixa", family: "cena", label: "Meia cor", hint: "Foto em cima, cor embaixo e a manchete pisando nas duas", kinds: ["cover", "step", "cta", "quote"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const sup = under(c);
        const bottom = a.y + a.h;
        const w = W - 2 * M;
        const cut = Math.round(H * (isCta(c) ? 0.53 : 0.57));
        const els: CanvasElement[] = [shot(c, { x: 0, y: 0, w: W, h: cut }, { radius: 0, artWall: "accentSoft", shade: "head" }), ...tag(c, M, a.y - 6, w), block({ x: 0, y: cut, w: W, h: H - cut }, "accent")];
        const note = noteOf(c);
        const foot = isCta(c) ? 112 : 0;
        const end = headline(els, c, { x: M - 4, y: cut + 52, w: w + 8, h: (bottom - cut) * (sup ? (foot ? 0.44 : 0.5) : 0.84) }, { max: 230, lines: 3, accent: "contrast" });
        if (c.step) els.push(textEl("step", c.step, { x: W - M - 160, y: a.y - 6, w: 160, h: 60 }, { size: 46, weight: 600, align: "right", lineHeight: 1.2 }));
        if (sup) els.push(text(sup.role, sup.text, { x: M, y: end + 38, w: note ? w * 0.62 : w * 0.9, h: bottom - foot - end - 44 }, 48));
        if (note) els.push(text("note", note, { x: M + w * 0.7, y: end + 38, w: w * 0.3, h: bottom - end - 44 }, 46, { ...noteFont(c), lineHeight: 1.14 }));
        if (foot) els.push(button(c.cta!, { x: M, y: bottom - 88, w: 620, h: 82 }, { align: "left", fill: "surface" }));
        return page(els, ctx);
      },
    },
    {
      id: "cena-legenda", family: "cena", label: "Legenda", hint: "Foto quase limpa com legendas em tarja, como no Instagram", kinds: ["image", "quote", "cover", "step"],
      build: (c, ctx) => {
        const a = area(ctx);
        const sup = under(c);
        const bottom = a.y + a.h;
        const w = ctx.W - 2 * M;
        const els: CanvasElement[] = [scene(c, ctx, { shade: "bottom" }), ...tag(c, M, a.y - 6, w)];
        const supH = sup ? 118 : 0;
        const strips: CanvasElement[] = [];
        headline(strips, c, { x: M + 6, y: a.y + a.h * 0.5, w: w - 40, h: a.h * 0.5 - supH - 30 }, { valign: "bottom", max: 124, lines: 3, ratio: 1.25, leading: 0.62 });
        const accent = setOf(c).voices!.accent.font;
        els.push(...strips.map(el => (el.type === "text" ? { ...el, rotation: 0, variant: "highlight" as const, fill: el.font === accent ? ("accent" as const) : ("surface" as const), color: "contrast" as const } : el)));
        if (sup) els.push(text(sup.role, sup.text, { x: M + 6, y: bottom - supH + 22, w: w * 0.8, h: supH - 26 }, 42));
        return page(els, ctx);
      },
    },
    {
      id: "cena-comparar", family: "cena", label: "Dois lados", hint: "Dois quadros lado a lado sobre a mesma foto", kinds: ["before_after", "checklist"],
      build: (c, ctx) => {
        const a = area(ctx);
        const rows = rowsOf(c, 2);
        const bottom = a.y + a.h;
        const w = ctx.W - 2 * M;
        const y = a.y + (c.eyebrow ? 70 : 0);
        const els: CanvasElement[] = [scene(c, ctx, { shade: "top" }), ...tag(c, M, a.y - 6, w)];
        headline(els, c, { x: M - 3, y, w: w + 6, h: ctx.H * 0.36 - y }, { max: 220, lines: 3 });
        const cw = (w - 24) / 2;
        const h = Math.min(440, a.h * 0.38);
        const top = bottom - h - 10;
        rows.forEach((r, i) => {
          const x = M + i * (cw + 24);
          els.push(block({ x, y: top - (i ? 60 : 0), w: cw, h: h + (i ? 60 : 0) }, i ? "accent" : "surface"));
          const ty = top - (i ? 60 : 0) + 40;
          if (r.label) els.push(text(r.label.role, r.label.text, { x: x + 38, y: ty, w: cw - 76, h: 74 }, 58, { font: "script", lineHeight: 1.12, color: i ? "contrast" : "pop" }));
          const by = ty + (r.label ? 96 : 0);
          els.push(line(x + 38, by - 8, cw - 76, 2, 0.4, "contrast"), text(r.role, r.text, { x: x + 38, y: by + 16, w: cw - 76, h: bottom - 40 - by - 16 }, 52, { part: r.part }));
        });
        return page(els, ctx);
      },
    },
  ];
}
