import {
  imageEl, shapeEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasTextEl, type Frame, type LayoutCtx, type SlideContent,
} from "./canvas";
import { cutSrc, sceneSrc } from "./cutouts";
import { button, isPair, tightHeadline, under } from "./ensaioLayouts";
import { lineMetrics, measuredWidth } from "./fontMetrics";
import { arts, para } from "./mesaLayouts";
import { oneLine } from "./revistaLayouts";

/** Peças comuns aos pacotes Letra à Mão, Papel Rasgado e Mural. */

/** Margem larga medida nas referências (11% da largura). */
export const M = 112;
export const PAPER: CanvasColor = "#F7F2E6";

export type HeadOpts = NonNullable<Parameters<typeof tightHeadline>[3]>;
export type Row = Frame & { bottom: number };

export const isCta = (c: SlideContent) => Boolean(c.cta && c.kind === "cta");
/** A dica da página, quando ela ainda não é o texto de apoio. */
export const noteOf = (c: SlideContent) => (c.note && !isPair(c) && under(c)?.role !== "note" ? c.note : "");
export const isStory = (ctx: LayoutCtx) => ctx.aspect === "story";
export const shift = (els: CanvasElement[], dy: number, dx = 0) => els.map(el => ({ ...el, x: Math.round(el.x + dx), y: Math.round(el.y + dy) }));

export function field(ctx: LayoutCtx): Row {
  const y = isStory(ctx) ? 260 : M;
  const bottom = ctx.H - (isStory(ctx) ? 330 : 176);
  return { x: M, y, w: ctx.W - 2 * M, h: bottom - y, bottom };
}

export function sign(ctx: LayoutCtx, o: Partial<CanvasTextEl> = {}): CanvasElement[] {
  const y = ctx.H - (isStory(ctx) ? 270 : 112);
  const s = { size: 23, weight: 500, lineHeight: 1.2, ...o };
  return [
    textEl("chrome", "{{handle}}", { x: M, y, w: 420, h: 34 }, s),
    textEl("chrome", "{{counter}}", { x: ctx.W - M - 240, y, w: 240, h: 34 }, { ...s, align: "right" }),
  ];
}

/** Linhas da manchete na ordem em que se leem, mais o fim da tinta. */
export function headLines(c: SlideContent, box: Frame, o: HeadOpts): { lines: CanvasTextEl[]; end: number } {
  const els: CanvasElement[] = [];
  const end = tightHeadline(els, c, box, { clear: true, ...o });
  const lines = els.filter((e): e is CanvasTextEl => e.type === "text").sort((a, b) => (a.part ?? 0) - (b.part ?? 0));
  return { lines, end };
}

/** Largura da linha na fonte real. */
export const inkWidth = (el: CanvasTextEl) =>
  (measuredWidth(el.webFont, el.weight, Boolean(el.italic), el.upper ? el.text.toUpperCase() : el.text, el.letterSpacing ?? 0) ?? el.text.length * 0.55) * el.size;
/** Topo da maiúscula e linha de base, dentro da página. */
export function inkSpan(el: CanvasTextEl): { top: number; base: number } {
  const m = lineMetrics(el.webFont, el.weight, Boolean(el.italic));
  const base = el.y + el.h / 2 + ((m.asc - m.desc) / 2) * el.size;
  return { top: base - m.cap * el.size, base };
}
/** Onde a linha começa na horizontal, conforme o alinhamento. */
export const inkLeft = (el: CanvasTextEl) => (el.align === "center" ? el.x + (el.w - inkWidth(el)) / 2 : el.align === "right" ? el.x + el.w - inkWidth(el) : el.x);

/** Pessoa ou objeto recortado: encosta no pé da caixa. */
export const cut = (c: SlideContent, box: Frame, o: Partial<CanvasImageEl> = {}): CanvasImageEl =>
  imageEl("image", cutSrc(c), box, { fit: "contain", focusY: 100, art: arts(c).join(","), artPhoto: true, ...o });
export const scene = (c: SlideContent, box: Frame, o: Partial<CanvasImageEl> = {}): CanvasImageEl =>
  imageEl("image", sceneSrc(c), box, { art: arts(c).join(","), artPhoto: true, artWall: "accentSoft", ...o });

export const mark = (shape: "ticks" | "loop" | "swash" | "scrap" | "rip" | "fade" | "burst" | "tape" | "dot-fade" | "checker" | "sparkle", box: Frame, fill: CanvasColor, o: { rotation?: number; glyph?: string; borderWidth?: number; opacity?: number; flipX?: boolean; flipY?: boolean } = {}): CanvasElement =>
  shapeEl("decor", shape, box, fill, o);
export const rect = (box: Frame, fill: CanvasColor, o: Parameters<typeof shapeEl>[4] = {}): CanvasElement => shapeEl("decor", "rect", box, fill, o);

/** Texto corrido com a altura que ele ocupa de verdade. */
export function copy(c: SlideContent, role: CanvasTextEl["role"], value: string, box: Frame, o: Partial<CanvasTextEl> = {}): CanvasTextEl {
  const el = para(role, value, box, { size: 37, weight: 500, lineHeight: 1.36, ...o });
  const line = Math.ceil(el.size * (el.lineHeight ?? 1.36)) + 4;
  // `oneLine` mede no negrito quando falta o peso certo; texto de peso médio é uns 4% mais estreito.
  const slim = oneLine(c, { ...el, w: el.w * 1.04 });
  return { ...el, h: slim < el.h ? line : el.h };
}
export function support(c: SlideContent, box: Frame, o: Partial<CanvasTextEl> = {}): CanvasTextEl | null {
  const s = under(c);
  return s ? copy(c, s.role, s.text, box, o) : null;
}
export const invite = (c: SlideContent, box: Frame, o: Partial<CanvasTextEl> = {}): CanvasElement[] => (isCta(c) ? [button(c.cta!, box, { fill: "accentSoft", ...o })] : []);
/** Centraliza na faixa pela altura real. */
export const inRow = (el: CanvasTextEl, y: number, row: number): CanvasTextEl => ({ ...el, y: Math.round(y + (row - el.h) / 2) });
