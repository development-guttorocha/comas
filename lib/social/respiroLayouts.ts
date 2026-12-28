import {
  shapeEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { button, isPair, rowsOf, shot, tag, thing, tightHeadline, under } from "./ensaioLayouts";
import { arts, para, tilt } from "./mesaLayouts";
import { oneLine } from "./revistaLayouts";
import { typeSetById } from "./typeSets";

/**
 * Respiro: a mesma linguagem do Ensaio e da Cena com mais espaço. As regras vêm da medição das
 * referências: margem de 11% da largura, um só elemento de destaque por página, manchete que não
 * precisa encostar nas bordas e intervalos largos entre os blocos. Cada página empilha seus blocos
 * com `stack`, que mede tudo antes de posicionar: texto maior rouba do vazio, nunca do intervalo.
 */

const M = 120;
const PAPER: CanvasColor = "#FBF8F1";
/** Intervalos entre blocos: rótulo e manchete, manchete e apoio, texto e figura. */
const GAP = { tag: 42, text: 58, figure: 72 } as const;

type Block = { els: CanvasElement[]; h: number; /** Espaço antes deste bloco. */ gap?: number };
type HeadOpts = NonNullable<Parameters<typeof tightHeadline>[3]>;

const setOf = (c: SlideContent) => (typeSetById(c.typeSet)?.voices ? typeSetById(c.typeSet)! : typeSetById("gestao")!);
const isCta = (c: SlideContent) => Boolean(c.cta && c.kind === "cta");
const noteOf = (c: SlideContent) => (c.note && under(c)?.role !== "note" ? c.note : "");
const shift = (els: CanvasElement[], dy: number) => els.map(el => ({ ...el, y: Math.round(el.y + dy) }));

/** Área útil: a margem larga vale nos quatro lados, e o rodapé tem o seu próprio respiro. */
function field(ctx: LayoutCtx): Frame {
  const top = ctx.aspect === "story" ? 270 : M;
  const bottom = ctx.aspect === "story" ? 330 : 196;
  return { x: M, y: top, w: ctx.W - 2 * M, h: ctx.H - top - bottom };
}

/** Assinatura alinhada à margem do texto. */
function sign(ctx: LayoutCtx): CanvasElement[] {
  const y = ctx.H - (ctx.aspect === "story" ? 270 : 124);
  const o = { size: 22, weight: 500, lineHeight: 1.2 };
  return [
    textEl("chrome", "{{handle}}", { x: M, y, w: 420, h: 32 }, o),
    textEl("chrome", "{{counter}}", { x: ctx.W - M - 240, y, w: 240, h: 32 }, { ...o, align: "right" }),
  ];
}
const page = (els: CanvasElement[], ctx: LayoutCtx, background: CanvasColor = "background", texture: "grain" | "none" = "grain") =>
  ({ background, texture, elements: [...els, ...sign(ctx)] });

/** Empilha os blocos dentro de `box` e devolve o fim (y) do último. */
function stack(els: CanvasElement[], blocks: Array<Block | null>, box: Pick<Frame, "y" | "h">, valign: "top" | "center" | "bottom" = "top"): number {
  const list = blocks.filter((b): b is Block => Boolean(b));
  const total = list.reduce((acc, b, i) => acc + b.h + (i ? (b.gap ?? GAP.text) : 0), 0);
  let y = box.y + (valign === "center" ? Math.max(0, (box.h - total) / 2) : valign === "bottom" ? Math.max(0, box.h - total) : 0);
  list.forEach((b, i) => {
    if (i) y += b.gap ?? GAP.text;
    els.push(...shift(b.els, y));
    y += b.h;
  });
  return Math.round(y);
}

/** Manchete com linhas de tamanho parecido, menor que a coluna e com ar entre elas. */
function head(c: SlideContent, box: { x: number; w: number; h: number }, o: HeadOpts = {}, gap: number = GAP.tag): Block {
  const set = setOf(c);
  const els: CanvasElement[] = [];
  const end = tightHeadline(els, { ...c, typeSet: set.id }, { ...box, y: 0 }, { align: "left", max: 138, ratio: 1.35, lines: 4, leading: 0.12, clear: true, ...o });
  // Cursiva de caneta é girada: quando fecha a manchete, a ponta desce além da linha.
  const last = els.reduce((a, b) => (b.y + b.h > a.y + a.h ? b : a));
  const loop = last.rotation && last.type === "text" && /z/.test(last.text) ? last.size * 0.25 : 0;
  return { els, h: Math.round(end + (last.rotation ? 30 + loop : 0)), gap };
}
function text(c: SlideContent, role: CanvasTextEl["role"], value: string, box: { x: number; w: number; h: number }, o: Partial<CanvasTextEl> = {}, gap: number = GAP.text): Block {
  const el = para(role, value, { ...box, y: 0 }, { size: 38, weight: 400, lineHeight: 1.42, ...o });
  // Texto de uma linha não reserva a altura de duas: o bloco continua no centro do espaço dele.
  const h = oneLine(c, el);
  return { els: [{ ...el, h: Math.max(h, Math.ceil(el.size * (el.lineHeight ?? 1.42)) + 4) }], h, gap };
}
function label(c: SlideContent, x: number, w: number, o: Partial<CanvasTextEl> = {}): Block | null {
  return c.eyebrow ? { els: tag(c, x, 0, w, { size: 26, ...o }), h: 34 } : null;
}
function support(c: SlideContent, box: { x: number; w: number; h: number }, o: Partial<CanvasTextEl> = {}): Block | null {
  const sup = under(c);
  return sup ? text(c, sup.role, sup.text, box, o) : null;
}
function invite(c: SlideContent, x: number, w: number, align: "left" | "center", o: Partial<CanvasTextEl> = {}): Block | null {
  return isCta(c) ? { els: [button(c.cta!, { x, y: 0, w, h: 84 }, { align, ...o })], h: 84, gap: 56 } : null;
}
const rule = (x: number, y: number, w: number, opacity = 0.28): CanvasElement => shapeEl("decor", "line", { x, y, w, h: 2 }, "contrast", { opacity });
const block = (box: Frame, fill: CanvasColor, radius = 0): CanvasElement => shapeEl("decor", "rect", box, fill, { radius });
const light = (ctx: LayoutCtx, kind: "janela" | "folhas", opacity = 0.28): CanvasElement =>
  shapeEl("decor", "window-light", { x: 0, y: 0, w: ctx.W, h: ctx.H }, "black", { glyph: kind, opacity });
const full = (c: SlideContent, ctx: LayoutCtx, o: Partial<CanvasImageEl>): CanvasImageEl =>
  shot(c, { x: 0, y: 0, w: ctx.W, h: ctx.H }, { radius: 0, artWall: "accent", ...o });
/** Centraliza o item na linha pela altura real do texto. */
const inRow = (c: SlideContent, el: CanvasTextEl, y: number, row: number): CanvasTextEl => {
  const h = oneLine(c, el);
  return { ...el, y: Math.round(y + (row - h) / 2), h };
};

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function respiroLayouts(): LayoutDef[] {
  return [
    {
      id: "res-objeto", family: "respiro", label: "Um objeto", hint: "Manchete centralizada no alto e um só objeto do nicho, com espaço em volta", kinds: ["cover", "cta", "step", "quote"],
      build: (c, ctx) => {
        const f = field(ctx);
        const els: CanvasElement[] = [light(ctx, "janela")];
        const cta = isCta(c);
        const end = stack(els, [
          label(c, f.x, f.w, { align: "center" }),
          head(c, { x: f.x + 20, w: f.w - 40, h: f.h * 0.34 }, { align: "center", lines: 3 }),
          support(c, { x: f.x + 90, w: f.w - 180, h: 116 }, { align: "center" }),
          invite(c, f.x + 120, f.w - 240, "center"),
        ], f);
        const room = f.y + f.h - end - 40;
        const size = Math.min(ctx.aspect === "story" ? 720 : 560, room * 1.06);
        if (size > (cta ? 200 : 160)) els.push(thing(arts(c)[0]!, ctx.W / 2, f.y + f.h - room / 2 + 12, size, 0));
        return page(els, ctx);
      },
    },
    {
      id: "res-janela", family: "respiro", label: "Foto e título", hint: "Foto dentro da margem e título à esquerda embaixo", kinds: ["cover", "image", "cta", "step"],
      build: (c, ctx) => {
        const f = field(ctx);
        const els: CanvasElement[] = [];
        const words: CanvasElement[] = [];
        const used = stack(words, [
          label(c, f.x, f.w),
          head(c, { x: f.x - 3, w: f.w * 0.88, h: f.h * 0.27 }, { max: 120, lines: 3 }),
          support(c, { x: f.x, w: f.w * 0.72, h: 116 }),
          invite(c, f.x, 560, "left"),
        ], { y: 0, h: 0 });
        const h = f.h - used - GAP.figure + 20;
        els.push(shot(c, { x: f.x, y: f.y, w: f.w, h }, { radius: 0, focusY: 35 }), ...shift(words, f.y + f.h - used));
        return page(els, ctx);
      },
    },
    {
      id: "res-cartao", family: "respiro", label: "Cartão na foto", hint: "Foto na página inteira com um cartão de papel embaixo", kinds: ["cover", "quote", "cta", "image", "step"],
      build: (c, ctx) => {
        const f = field(ctx);
        const w = 720;
        const pad = 84;
        const x = (ctx.W - w) / 2;
        const words: CanvasElement[] = [];
        const h = 2 * pad + stack(words, [
          label(c, x + pad, w - 2 * pad, { align: "center", color: "pop" }),
          head(c, { x: x + pad, w: w - 2 * pad, h: 400 }, { align: "center", max: 112 }, 44),
          support(c, { x: x + pad, w: w - 2 * pad, h: 210 }, { align: "center", size: 35 }),
          invite(c, x + pad, w - 2 * pad, "center"),
        ], { y: 0, h: 0 });
        // No pé da página: o rosto costuma estar na metade de cima da foto.
        const y = f.y + f.h - h;
        const els = [
          full(c, ctx, { overlay: 0.25, zoom: 1.2, focusY: 100 }),
          shapeEl("decor", "rect", { x, y, w, h }, PAPER, { radius: 30, shadow: "note" }),
          ...shift(words, y + pad),
        ];
        return page(els, ctx, "accent", "none");
      },
    },
    {
      id: "res-moldura", family: "respiro", label: "Passe-partout", hint: "Papel dentro de uma moldura de cor, com texto e um objeto pequeno no centro", kinds: ["quote", "cover", "cta", "step"],
      build: (c, ctx) => {
        const f = field(ctx);
        const inset = 72;
        const top = ctx.aspect === "story" ? 210 : inset;
        const sheet = { x: inset, y: top, w: ctx.W - 2 * inset, h: ctx.H - top - (ctx.aspect === "story" ? 330 : 176) };
        const x = f.x + 70;
        const w = f.w - 140;
        const els: CanvasElement[] = [block(sheet, "surface")];
        const size = 250;
        stack(els, [
          { els: [thing(arts(c)[0]!, ctx.W / 2, size / 2, size, 0)], h: size },
          label(c, x, w, { align: "center" }) && { ...label(c, x, w, { align: "center" })!, gap: 50 },
          head(c, { x, w, h: sheet.h * 0.38 }, { align: "center", max: 122 }),
          support(c, { x: x + 40, w: w - 80, h: 160 }, { align: "center", size: 36 }),
          invite(c, x, w, "center"),
        ], { y: sheet.y + 60, h: sheet.h - 120 }, "center");
        return { ...page(els, ctx, "accent"), elements: [...els, ...shift(sign(ctx), ctx.aspect === "story" ? 0 : 14)] };
      },
    },
    {
      id: "res-arco", family: "respiro", label: "Foto em arco", hint: "Foto em pé, em arco, no centro e título embaixo", kinds: ["cover", "image", "quote", "cta"],
      build: (c, ctx) => {
        const f = field(ctx);
        const words: CanvasElement[] = [];
        const used = stack(words, [
          head(c, { x: f.x + 30, w: f.w - 60, h: f.h * 0.27 }, { align: "center", max: 116, lines: 3 }),
          support(c, { x: f.x + 110, w: f.w - 220, h: 112 }, { align: "center", size: 36 }),
          invite(c, f.x + 120, f.w - 240, "center"),
        ], { y: 0, h: 0 });
        const top = f.y + (c.eyebrow ? 34 + 48 : 0);
        const h = f.y + f.h - used - 60 - top;
        const w = Math.min(500, h * 0.84);
        const els: CanvasElement[] = [
          ...tag(c, f.x, f.y, f.w, { align: "center", size: 26 }),
          shot(c, { x: (ctx.W - w) / 2, y: top, w, h }, { mask: "arch", focusY: 35 }),
          ...shift(words, f.y + f.h - used),
        ];
        return page(els, ctx);
      },
    },
    {
      id: "res-texto", family: "respiro", label: "Página de texto", hint: "Número pequeno, título e um parágrafo à esquerda, com objeto no canto", kinds: ["step", "free", "quote"],
      build: (c, ctx) => {
        const f = field(ctx);
        const els: CanvasElement[] = [];
        const note = noteOf(c);
        const end = stack(els, [
          c.step ? { els: [textEl("step", c.step, { x: f.x, y: 0, w: 120, h: 58 }, { size: 46, weight: 500, color: "pop", lineHeight: 1.2 })], h: 58 } : label(c, f.x, f.w),
          head(c, { x: f.x - 3, w: f.w * 0.92, h: f.h * 0.34 }, { max: 132 }, 60),
          support(c, { x: f.x, w: f.w * 0.76, h: f.h * 0.28 }, { size: 42 }),
        ], f);
        const size = Math.min(ctx.aspect === "story" ? 520 : 360, f.y + f.h - end - 30);
        if (size > 170) els.push(thing(arts(c)[0]!, f.x + f.w - size / 2 + 20, f.y + f.h - size / 2, size, 4));
        if (note) {
          const el = para("note", note, { x: f.x, y: 0, w: f.w * 0.46, h: 130 }, { size: 32, weight: 600, color: "pop", lineHeight: 1.34 });
          els.push(rule(f.x, f.y + f.h - el.h - 28, 72, 0.8), { ...el, y: f.y + f.h - el.h });
        }
        return page(els, ctx);
      },
    },
    {
      id: "res-lista", family: "respiro", label: "Lista com ar", hint: "Título e poucos itens separados por fios finos", kinds: ["checklist", "before_after", "free"],
      build: (c, ctx) => {
        const f = field(ctx);
        const rows = rowsOf(c, 5);
        const els: CanvasElement[] = [];
        const note = c.note && !isPair(c) ? c.note : "";
        const end = stack(els, [label(c, f.x, f.w), head(c, { x: f.x - 3, w: f.w * 0.9, h: f.h * 0.28 }, { max: 118, lines: 3 })], f);
        const foot = note ? 92 : 0;
        const top = end + GAP.figure;
        const row = Math.min(ctx.aspect === "story" ? 200 : 132, (f.y + f.h - foot - top) / Math.max(1, rows.length));
        rows.forEach((r, i) => {
          const y = top + i * row;
          if (i) els.push(rule(f.x, y, f.w));
          if (r.label) els.push(textEl(r.label.role, r.label.text, { x: f.x, y: y + row / 2 - 24, w: 180, h: 48 }, { size: 30, weight: 600, color: "pop", lineHeight: 1.3 }));
          else els.push(textEl("decor", String(i + 1), { x: f.x, y: Math.round(y + row / 2 - 24), w: 60, h: 48 }, { size: 34, weight: 500, color: "pop", lineHeight: 1.4 }));
          const x = f.x + (r.label ? 200 : 84);
          els.push(inRow(c, para(r.role, r.text, { x, y: 0, w: f.x + f.w - x, h: row - 22 }, { part: r.part, size: 40, weight: 400, lineHeight: 1.28 }), y, row));
        });
        if (note) els.push(para("note", note, { x: f.x, y: f.y + f.h - 48, w: f.w, h: 52 }, { size: 32, weight: 600, color: "pop", lineHeight: 1.3 }));
        return page(els, ctx, "surface", "none");
      },
    },
    {
      id: "res-frase", family: "respiro", label: "Só a frase", hint: "Frase à esquerda numa página de cor, sem mais nada", kinds: ["quote", "cover", "cta", "step"],
      build: (c, ctx) => {
        const f = field(ctx);
        const els: CanvasElement[] = [...tag(c, f.x, f.y, f.w, { size: 26 })];
        const top = f.y + 90;
        stack(els, [
          head(c, { x: f.x - 4, w: f.w, h: f.h * 0.56 }, { max: 168, lines: 5, ratio: 1.45 }),
          { els: [rule(f.x, 0, 72, 0.9)], h: 2, gap: 64 },
          support(c, { x: f.x, w: f.w * 0.66, h: 170 }) && { ...support(c, { x: f.x, w: f.w * 0.66, h: 170 })!, gap: 32 },
          invite(c, f.x, 560, "left", { fill: "surface" }),
        ], { y: top, h: f.y + f.h - top }, "center");
        return page(els, ctx, "accent");
      },
    },
    {
      id: "res-lados", family: "respiro", label: "Dois cartões", hint: "Comparação em dois cartões empilhados, cada um com o seu espaço", kinds: ["before_after", "checklist"],
      build: (c, ctx) => {
        const f = field(ctx);
        const els: CanvasElement[] = [];
        const rows = rowsOf(c, 2);
        const end = stack(els, [label(c, f.x, f.w, { align: "center" }), head(c, { x: f.x + 20, w: f.w - 40, h: f.h * 0.27 }, { align: "center", max: 112, lines: 3 })], f);
        const top = end + 64;
        const gap = 32;
        const h = Math.min(ctx.aspect === "story" ? 420 : 330, (f.y + f.h - top - gap) / 2);
        rows.forEach((r, i) => {
          const y = top + i * (h + gap);
          els.push(block({ x: f.x, y, w: f.w, h }, i ? "accent" : "surface", 28));
          stack(els, [
            r.label ? { els: [textEl(r.label.role, r.label.text, { x: f.x + 64, y: 0, w: f.w - 128, h: 42 }, { size: 30, weight: 600, lineHeight: 1.3, color: i ? "contrast" : "pop" })], h: 42 } : null,
            text(c, r.role, r.text, { x: f.x + 64, w: f.w - 128, h: h - 150 }, { size: 42, lineHeight: 1.32, part: r.part }, 18),
          ], { y: y + 36, h: h - 72 }, "center");
        });
        return page(els, ctx);
      },
    },
    {
      id: "res-trio", family: "respiro", label: "Três quadros", hint: "Três objetos do nicho em quadros iguais, entre o título e o texto", kinds: ["cover", "step", "cta", "free"],
      build: (c, ctx) => {
        const f = field(ctx);
        const gap = 24;
        const w = (f.w - 2 * gap) / 3;
        const h = ctx.aspect === "story" ? 420 : 340;
        const tiles: CanvasElement[] = arts(c).flatMap((id, i) => {
          const x = f.x + i * (w + gap);
          return [block({ x, y: 0, w, h }, i === 1 ? "accent" : "accentSoft", 20), thing(id, x + w / 2, h / 2, w * 0.86, 0)];
        });
        const els: CanvasElement[] = [];
        stack(els, [
          label(c, f.x, f.w, { align: "center" }),
          head(c, { x: f.x + 20, w: f.w - 40, h: f.h * 0.32 }, { align: "center", max: 128, lines: 3 }),
          { els: tiles, h, gap: GAP.figure },
          support(c, { x: f.x + 80, w: f.w - 160, h: 170 }, { align: "center" }) && { ...support(c, { x: f.x + 80, w: f.w - 160, h: 170 }, { align: "center" })!, gap: 56 },
          invite(c, f.x + 120, f.w - 240, "center"),
        ], f, "center");
        return page(els, ctx, "surface", "none");
      },
    },
    {
      id: "res-convite", family: "respiro", label: "Convite", hint: "Retrato redondo, chamada curta e botão no centro", kinds: ["cta", "cover", "quote"],
      build: (c, ctx) => {
        const f = field(ctx);
        const d = ctx.aspect === "story" ? 400 : 320;
        const els: CanvasElement[] = [];
        stack(els, [
          { els: [shot(c, { x: (ctx.W - d) / 2, y: 0, w: d, h: d }, { mask: "circle", focusY: 35 })], h: d },
          head(c, { x: f.x + 40, w: f.w - 80, h: f.h * 0.34 }, { align: "center", max: 128, lines: 3 }, 64),
          support(c, { x: f.x + 90, w: f.w - 180, h: 170 }, { align: "center" }),
          invite(c, f.x + 100, f.w - 200, "center"),
        ], f, "center");
        return page(els, ctx, "surface", "none");
      },
    },
    {
      id: "res-foto", family: "respiro", label: "Foto e respiro", hint: "Foto na página inteira com título contido no pé, longe das bordas", kinds: ["image", "cover", "quote", "cta"],
      build: (c, ctx) => {
        const f = field(ctx);
        const els: CanvasElement[] = [full(c, ctx, { shade: "bottom" })];
        stack(els, [
          label(c, f.x, f.w, { align: "center" }),
          head(c, { x: f.x + 40, w: f.w - 80, h: f.h * 0.3 }, { align: "center", max: 132, lines: 3, color: "contrast", accent: "pop" }),
          support(c, { x: f.x + 90, w: f.w - 180, h: 110 }, { align: "center" }),
          invite(c, f.x + 120, f.w - 240, "center"),
        ], f, "bottom");
        return page(els, ctx, "accent", "none");
      },
    },
    {
      id: "res-folha", family: "respiro", label: "Folha e objeto", hint: "Folha de papel com clipe, texto com folga e o objeto apoiado no canto", kinds: ["step", "checklist", "quote", "cover", "free"],
      build: (c, ctx) => {
        const f = field(ctx);
        const w = 760;
        const x = (ctx.W - w) / 2;
        const pad = 80;
        const inner = w - 2 * pad;
        const top = f.y + 10;
        const h = f.h - 30;
        const rows = c.items ? rowsOf(c, 4) : [];
        const sheet: CanvasElement[] = [shapeEl("decor", "rect", { x, y: top, w, h }, PAPER, { radius: 6, shadow: "note" })];
        const end = stack(sheet, [
          c.step ? { els: [textEl("step", c.step, { x: x + pad, y: 0, w: 120, h: 50 }, { size: 38, weight: 500, color: "pop", lineHeight: 1.25 })], h: 50 } : label(c, x + pad, inner),
          head(c, { x: x + pad - 3, w: inner, h: h * 0.32 }, { max: rows.length ? 100 : 126, lines: rows.length ? 3 : 4 }, 48),
          rows.length ? null : support(c, { x: x + pad, w: inner, h: h * 0.27 }, { size: 42 }),
        ], { y: top + 124, h: 0 });
        const row = Math.min(108, (top + h - 200 - end - 40) / Math.max(1, rows.length));
        rows.forEach((r, i) => {
          const y = end + 40 + i * row;
          if (i) sheet.push(rule(x + pad, y, inner, 0.22));
          sheet.push(inRow(c, para(r.role, r.text, { x: x + pad, y: 0, w: inner, h: row - 14 }, { part: r.part, size: 36, weight: 400, lineHeight: 1.26 }), y, row));
        });
        const size = ctx.aspect === "story" ? 470 : rows.length ? 320 : 370;
        const note = noteOf(c);
        if (note && !rows.length) {
          const el = para("note", note, { x: x + pad, y: 0, w: inner * 0.52, h: 130 }, { size: 32, weight: 600, color: "pop", lineHeight: 1.34 });
          sheet.push(rule(x + pad, top + h - 74 - el.h - 26, 72, 0.8), { ...el, y: top + h - 74 - el.h });
        }
        const els: CanvasElement[] = [
          light(ctx, "folhas"),
          ...tilt(sheet, -1.6, ctx.W / 2, top + h / 2),
          thing("clipe", x + w - 150, top + 4, 130, 6),
          thing(arts(c)[0]!, x + w - 110, top + h + 26 - size / 2, size, 6),
        ];
        return page(els, ctx);
      },
    },
  ];
}
