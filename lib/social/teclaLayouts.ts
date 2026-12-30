import {
  imageEl, shapeEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { cutSrc } from "./cutouts";
import { rowsOf, under } from "./ensaioLayouts";
import { backdrop, closing, page, read, setOf } from "./entreLayouts";
import { measuredWidth } from "./fontMetrics";
import { TECLA_IDEAS } from "./ideiasTecla";
import { illoElements } from "./illustrations";
import { balance, headOf, headRole } from "./mesaLayouts";
import { isCta, isStory, M, rect } from "./recorte";

/**
 * Mesma Tecla: a página repete para falar de repetição. A palavra da história vai em três adesivos ovais, o
 * mesmo personagem aparece em moldura, em par, em fila ou em grade, e o texto fica em tarjas de borda
 * tracejada. O papel amassado é uma foto neutra tingida pela paleta; o resto é texto e forma editável.
 */

const INK: CanvasColor = "primary";
/** No quadrado a página é montada numa folha de 1350 de lado e reduzida: a letra sobe para compensar. */
const isSquare = (ctx: LayoutCtx) => ctx.H <= ctx.W * 1.05;
const topY = (ctx: LayoutCtx) => (isStory(ctx) ? 270 : isSquare(ctx) ? 128 : 150);
const lowY = (ctx: LayoutCtx) => ctx.H - (isStory(ctx) ? 300 : isSquare(ctx) ? 72 : 96);

/* ------------------------------------------------------------------ papel */

/** Papel amassado branco ou na cor da história. */
const paper = (ctx: LayoutCtx, color: CanvasColor = "background") => backdrop("folha-amassada", ctx, [color, INK]);
function chrome(ctx: LayoutCtx, color: CanvasColor = "contrast", high = false): CanvasElement[] {
  const y = isStory(ctx) ? (high ? 176 : ctx.H - 250) : isSquare(ctx) ? 52 : 66, o = { size: 25, weight: 500, lineHeight: 1.3, letterSpacing: 0.01, color } as const;
  return [textEl("chrome", "{{handle}}", { x: M - 28, y, w: 560, h: 36 }, o), textEl("chrome", "{{counter}}", { x: ctx.W - M + 28 - 260, y, w: 260, h: 36 }, { ...o, align: "right" })];
}

/* ------------------------------------------------------------------ letra */

const poster = (c: SlideContent) => setOf(c).fonts.display ?? { family: "Gabarito", styles: "800", scale: 1 };
/** Peso mais grosso que a fonte oferece. */
const heavy = (styles: string) => Math.max(...styles.split(",").map(v => Number.parseInt(v, 10) || 400));
const clean = (text: string) => text.replace(/\*/g, "");
/** A palavra vem da história, que tem a sua combinação de fontes. */
const wordOf = (c: SlideContent) => TECLA_IDEAS.find(i => i.typeSet === setOf(c).id)?.word ?? "de novo";

type StickOpts = Partial<CanvasTextEl> & { max?: number; rows?: number; up?: boolean };
/** Título em adesivo, na quebra que deixa a letra maior. `up`: a caixa cresce do pé para cima. */
function stick(c: SlideContent, box: Frame, o: StickOpts = {}): { el: CanvasTextEl; top: number; end: number } {
  const { max = 128, rows = 4, up = false, upper = false, ...rest } = o;
  const f = poster(c), weight = heavy(f.styles), text = clean(rest.text ?? headOf(c)), lead = upper ? 1.04 : 1.06, tight = 0;
  let best = { size: 0, lines: [text] };
  for (let n = 1; n <= Math.min(rows, text.split(/\s+/).length); n++) {
    const lines = balance(text, n), em = Math.max(...lines.map(l => measuredWidth(f.family, weight, false, upper ? l.toUpperCase() : l, tight) ?? l.length * 0.6));
    const size = Math.min(max, (box.w - 60) / em, box.h / (n * lead));
    if (size > best.size * 1.05) best = { size, lines };
  }
  const size = Math.floor(best.size), h = Math.ceil(best.lines.length * size * lead) + 10, y = Math.round(up ? box.y + box.h - h : box.y);
  const el: CanvasTextEl = {
    ...textEl(rest.role ?? headRole(c), best.lines.join("\n"), { x: Math.round(box.x), y, w: Math.round(box.w), h }, { font: "display", size, weight, upper, align: "center", lineHeight: lead, letterSpacing: tight, variant: "contour", fill: "background", color: "primary" }),
    webFont: f.family, webFontStyles: f.styles, measured: "lines", rim: 11, rimFlat: true, borderWidth: 3, borderColor: "primary", ...rest, text: best.lines.join("\n"),
  };
  return { el, top: y, end: y + h };
}

type Tone = "black" | "line" | "color";
const TONES: Record<Tone, Partial<CanvasTextEl>> = {
  black: { fill: INK, color: "contrast", borderColor: "accent" },
  line: { fill: "background", color: "primary", borderColor: "primary" },
  color: { fill: "accent", color: "contrast", borderColor: "contrast" },
};
type TagOpts = Partial<CanvasTextEl> & { tone?: Tone; at?: "left" | "center" | "right"; up?: boolean; pad?: number };
/** Tarja de borda tracejada, justa no texto: a largura encolhe enquanto o número de linhas não muda. */
function tag(c: SlideContent, role: CanvasTextEl["role"], text: string, box: { x: number; y: number; w: number; h?: number }, o: TagOpts = {}): CanvasTextEl {
  const { tone = "black", at = "center", up, pad = 30, ...rest } = o;
  const look = { align: "center" as const, size: 50, weight: 300, lineHeight: 1.12, letterSpacing: -0.03, ...rest };
  const fit = (w: number, size = look.size) => read(c, role, text, { x: 0, y: 0, w: w - 2 * pad, h: box.h ? box.h - 2 * pad : undefined }, { ...look, size });
  const first = fit(box.w);
  let w = box.w;
  while (w > 240 && fit(w - 12, first.size).h <= first.h && fit(w - 12, first.size).size === first.size) w -= 12;
  // Palavra sozinha não pode passar da caixa.
  const sans = setOf(c).fonts.sans, longest = Math.max(...clean(text).split(/\s+/).map(t => (measuredWidth(sans?.family ?? "Figtree", 700, false, t) ?? t.length * 0.58) * first.size * (sans?.scale ?? 1)));
  w = Math.min(box.w, Math.max(w, longest + 2 * pad + 12));
  const t = fit(w, first.size), h = t.h + 2 * pad - 6;
  return {
    ...t, x: Math.round(at === "left" ? box.x : at === "right" ? box.x + box.w - w : box.x + (box.w - w) / 2), y: Math.round(up ? box.y - h : box.y), w: Math.round(w), h,
    variant: "card", corner: 0, boxPad: pad - 4, borderWidth: 3, dash: "edge", ...TONES[tone], ...rest,
  };
}
/** Recado à mão, em adesivo de uma linha. */
function hand(c: SlideContent, role: CanvasTextEl["role"], text: string, box: { x: number; y: number; w: number }, o: Partial<CanvasTextEl> = {}): CanvasTextEl {
  const f = setOf(c).fonts.hand ?? { family: "Gochi Hand", styles: "400", scale: 1 }, em = measuredWidth(f.family, 400, false, clean(text)) ?? text.length * 0.46;
  const size = Math.floor(Math.min(o.size ?? 66, (box.w - 40) / em));
  return { ...textEl(role, clean(text), { ...box, h: Math.ceil(size * 1.34) }, { font: "hand", weight: 400, align: "center", lineHeight: 1.3, variant: "contour", fill: "background", color: "primary", ...o, size }), webFont: f.family, webFontStyles: f.styles, measured: true, rim: 13, rimFlat: true, borderWidth: 3, borderColor: "primary" };
}
/** A palavra da história num adesivo oval com costura por dentro. */
function oval(c: SlideContent, cx: number, cy: number, size: number, rotation: number, fill: CanvasColor = "#FFFFFF"): CanvasTextEl {
  const f = poster(c), weight = heavy(f.styles), word = wordOf(c), em = measuredWidth(f.family, weight, false, word, -0.02) ?? word.length * 0.6;
  const w = Math.round(em * size + size * 1.6), h = Math.round(size * 2.05);
  return {
    ...textEl("decor", word, { x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w, h }, { font: "display", size, weight, align: "center", lineHeight: 1.1, letterSpacing: -0.02, variant: "card", fill, color: "contrast" }),
    webFont: f.family, webFontStyles: f.styles, measured: true, oval: true, boxPad: 0, borderWidth: 3, borderColor: "contrast", dash: "inside", rotation,
  };
}
/** Os três adesivos, com o do meio mais para dentro. */
const trio = (c: SlideContent, at: ReadonlyArray<readonly [number, number, number]>, size: number): CanvasElement[] => at.map(([x, y, r], i) => oval(c, x, y, size, r, i === 1 ? "accentSoft" : "#FFFFFF"));
/** Os três em fila no alto da página, do tamanho que cabe sem um encostar no outro. */
function row(c: SlideContent, ctx: LayoutCtx, y: number, size: number): CanvasElement[] {
  const f = poster(c), word = wordOf(c), em = measuredWidth(f.family, heavy(f.styles), false, word, -0.02) ?? word.length * 0.6;
  const step = Math.min(330, ctx.W * 0.305), s = Math.floor(Math.min(size, (step - 6) / (em + 1.6)));
  return trio(c, [[ctx.W / 2 - step, y + 24, -5], [ctx.W / 2, y + 4, 3], [ctx.W / 2 + step, y + 28, 6]], s);
}

/* ------------------------------------------------------------------ personagem */

/** Largura dividida pela altura de cada recorte. */
const RATIO: Record<string, number> = {
  miado: 0.736, pug: 0.746, orelhas: 0.734, bocejo: 0.766, feliz: 1.121, lambida: 0.735, grito: 0.8, akita: 0.664, camisa: 0.878,
  framboesa: 0.929, "bolo-velas": 0.753, pote: 0.637, melancia: 0.792, poltrona: 0.682, cadeira: 0.649, oculos: 0.61, jornal: 0.805,
};
/** Peças inteiras, que não têm corte reto no pé. */
const WHOLE = new Set(["framboesa", "bolo-velas", "pote", "poltrona", "cadeira", "feliz"]);
const idOf = (c: SlideContent) => /recortes\/([\w-]+)\.webp$/.exec(cutSrc(c))?.[1] ?? "";
const ratioOf = (c: SlideContent) => RATIO[idOf(c)] ?? 0.75;
const whole = (c: SlideContent) => WHOLE.has(idOf(c));
/** O personagem em pé, com o pé em `y`, dentro de `w` por `h`. */
function who(c: SlideContent, cx: number, y: number, w: number, h: number, part: number, o: Partial<CanvasImageEl> = {}): CanvasImageEl {
  const r = ratioOf(c), hh = Math.round(Math.min(h, w / r)), ww = Math.round(hh * r);
  return imageEl("image", cutSrc(c), { x: Math.round(cx - ww / 2), y: Math.round(y - hh), w: ww, h: hh }, { fit: "contain", focusY: 100, ...(part ? { part } : {}), ...o });
}
const burst = (cx: number, cy: number, w: number, main: CanvasColor = "accent", rotation = 0): CanvasElement[] => illoElements("estouro", { x: Math.round(cx - w / 2), y: Math.round(cy - w / 2), w: Math.round(w) }, { colors: { main }, rotation });

/** Moldura dourada: onde fica a abertura, em fração da peça. */
const FRAME = { tall: 1300 / 1002, x: 0.482, y: 0.492, w: 0.5, h: 0.51 };
function framed(c: SlideContent, cx: number, cy: number, w: number): CanvasElement[] {
  const h = w * FRAME.tall, x = cx - w * FRAME.x, y = cy - h * FRAME.y, iw = w * FRAME.w + 34, ih = h * FRAME.h + 40;
  return [
    ...burst(cx, cy, w * 1.56, "accent", 9),
    imageEl("image", cutSrc(c), { x: Math.round(cx - iw / 2), y: Math.round(cy - ih / 2), w: Math.round(iw), h: Math.round(ih) }, { mask: "oval", focusY: whole(c) ? 50 : 30, zoom: 1 }),
    imageEl("decor", "/studio-resources/cenarios/moldura-oval.webp", { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) }, { fit: "contain" }),
  ];
}

const go = (c: SlideContent, ctx: LayoutCtx, y: number): CanvasElement[] => (isCta(c) ? closing({ ...c, subtitle: "", body: "" }, { x: M, y, w: ctx.W - 2 * M, h: 92 }, { up: true, align: "center", pill: "accent" }).els : []);

/* ------------------------------------------------------------------ páginas */

/** Moldura dourada com o personagem, a palavra três vezes e o título numa tarja. */
function gallery(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), top = topY(ctx), low = lowY(ctx), sec = under(c), cta = isCta(c);
  const note = sec && sec.text.length <= 34 ? hand(c, sec.role, sec.text, { x: W / 2 - 20, y: 0, w: 480 }, { rotation: -3 }) : null;
  const floor = low - (cta ? 122 : 0) - (note ? note.h * 0.62 : 0);
  const t = tag(c, headRole(c), headOf(c), { x: 120, y: floor, w: W - 240, h: 250 }, { up: true, size: square ? 74 : 70, rotation: -2 });
  const fh = t.y - top + (square ? 74 : 60), fw = Math.min(isStory(ctx) ? 800 : 720, fh / FRAME.tall), cx = W / 2, cy = top + fh * FRAME.y - (square ? 34 : 16), s = 62;
  return page("background", [
    paper(ctx),
    ...framed(c, cx, cy, fw), ...trio(c, [[cx - fw * 0.42, cy - fh * 0.27, -7], [cx + fw * 0.45, cy + fh * 0.02, 8], [cx - fw * 0.36, cy + fh * 0.25, -5]], s),
    t, ...(note ? [{ ...note, x: Math.round(Math.min(W - 80 - note.w, t.x + t.w - note.w + 40)), y: Math.round(t.y + t.h - note.h * 0.36) }] : []), ...go(c, ctx, low), ...chrome(ctx),
  ]);
}

/** Título em adesivo, tarja de apoio e o personagem em par, um virado para o outro. */
function pair(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), top = topY(ctx), sec = under(c), cover = c.kind === "cover", s = square ? 66 : 56;
  const from = cover ? top + (square ? 98 : 100) : top;
  const t = stick(c, { x: 64, y: from, w: W - 128, h: square ? 260 : 400 }, { upper: !cover, max: 132, rows: cover ? 3 : 4 });
  const g = sec ? tag(c, sec.role, sec.text, { x: 120, y: t.end + (square ? 8 : 20), w: W - 240, h: 220 }, { tone: "color", size: square ? 60 : 54, rotation: 1 }) : null;
  const end = g ? g.y + g.h : t.end, floor = whole(c) ? lowY(ctx) : ctx.H + 14, room = floor - end - 26, each = Math.min(W * 0.52, room * ratioOf(c)), gap = each * 0.49;
  return page("background", [
    paper(ctx), ...burst(W / 2 - gap, floor - room * 0.5, each * 1.7, "accent", 4), ...burst(W / 2 + gap, floor - room * 0.46, each * 1.6, "accentSoft", 20),
    who(c, W / 2 - gap, floor, each, room, 0, { cutline: 12, borderColor: "white", rotation: whole(c) ? -4 : 0 }), who(c, W / 2 + gap, floor, each, room * 0.95, 1, { cutline: 12, borderColor: "accent", flipX: true, rotation: whole(c) ? 5 : 0 }),
    ...(g ? [g] : []), t.el, ...(cover ? row(c, ctx, top, s) : []), ...go(c, ctx, lowY(ctx)), ...chrome(ctx, "contrast", true),
  ]);
}

/** Grade de quatro retratos do mesmo personagem: três em preto e branco e um em cor. */
function grid(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), top = topY(ctx), low = lowY(ctx), sec = under(c), x = 118, w = W - 2 * x;
  const t = stick(c, { x: 64, y: top, w: W - 128, h: square ? 100 : 190 }, { max: 92, rows: square ? 1 : 2 });
  const b = sec ? read(c, sec.role, sec.text, { x, y: 0, w, h: square ? 170 : 270 }, { size: square ? 52 : 47, weight: 300, lineHeight: 1.2, letterSpacing: -0.025, color: "primary", justify: true }) : null;
  const from = t.end + (square ? 26 : 40), to = low - (b ? b.h + (square ? 20 : 32) : 0) - (isCta(c) ? 120 : 0), gap = 12, cw = (w - gap) / 2, ch = (Math.min(to - from, w * 1.02) - gap) / 2, lit = (c.title ?? "").length % 4;
  const y0 = from + (to - from - 2 * ch - gap) / 2, fills: CanvasColor[] = ["accentSoft", INK, "muted", "accentSoft"];
  return page("background", [
    paper(ctx), t.el,
    ...[0, 1, 2, 3].flatMap((i): CanvasElement[] => {
      const cx = x + (i % 2) * (cw + gap), cy = y0 + Math.floor(i / 2) * (ch + gap), on = i === lit;
      const box = { x: Math.round(cx), y: Math.round(cy), w: Math.round(cw), h: Math.round(ch) };
      return [rect(box, on ? "accent" : fills[i]!, { radius: 0 }), who(c, cx + cw / 2, cy + ch, cw * 0.96, ch * 0.93, i, { flipX: i % 2 === 1, ...(on ? {} : { tone: "bw" as const }) })];
    }),
    oval(c, x + (lit % 2 ? w - 90 : 90), y0 + (lit > 1 ? 2 * ch + gap - 34 : 34), square ? 50 : 46, lit % 2 ? 7 : -7),
    ...(b ? [{ ...b, y: Math.round(to + (square ? 20 : 32)) }] : []), ...go(c, ctx, low), ...chrome(ctx),
  ]);
}

/** Cartão de borda ondulada sobre papel colorido, com o título em tarjas e o texto justificado. */
function cookie(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), top = topY(ctx), low = lowY(ctx) + (isStory(ctx) ? 0 : 20), sec = under(c), x = 84, w = W - 2 * x, cta = isCta(c);
  const f = poster(c), weight = heavy(f.styles), text = clean(headOf(c)), n = Math.min(3, Math.max(1, Math.ceil(text.length / 13))), lines = balance(text, n);
  const em = Math.max(...lines.map(l => measuredWidth(f.family, weight, false, l, -0.02) ?? l.length * 0.6)), size = Math.floor(Math.min(square ? 116 : 92, (w - 200) / (em + 0.85)));
  const th = Math.ceil(n * size * 1.3), b = sec ? read(c, sec.role, sec.text, { x: x + 78, y: 0, w: w - 156, h: low - top - th - (square ? 220 : 330) }, { size: square ? 64 : 52, weight: 300, lineHeight: 1.24, letterSpacing: -0.025, color: "contrast", justify: true }) : null;
  const total = th + (b ? b.h + 54 : 0) + (cta ? 130 : 0), ch = Math.min(low - top, Math.max(total + (square ? 180 : 300), (low - top) * (isStory(ctx) ? 0.74 : 1))), cy = top + (low - top - ch) / 2, y = Math.round(cy + (ch - total) / 2 - (square ? 14 : 30));
  const title: CanvasTextEl = {
    ...textEl(headRole(c), lines.join("\n"), { x: x + 80, y, w: w - 160, h: th }, { font: "display", size, weight, align: "center", lineHeight: 1, letterSpacing: -0.02, variant: "tags", fill: INK, color: "contrast" }),
    webFont: f.family, webFontStyles: f.styles, fillAlt: "accent", borderWidth: 3, borderColor: "contrast", dash: "inside",
  };
  const near = who(c, W - 176, cy + ch + (whole(c) ? 6 : 0), 250, square ? 200 : 290, 0, { cutline: 10, borderColor: "white" });
  return page("accent", [
    paper(ctx, "accent"), shapeEl("decor", "rect", { x, y: Math.round(cy), w, h: Math.round(ch) }, "#FFFFFF", { wave: 58, radius: 0 }),
    title, ...(b ? [{ ...b, y: y + th + 54 }] : []), ...(cta ? go(c, ctx, y + total) : []), ...(isStory(ctx) || ch - total > 250 ? [near] : []),
    hand(c, "decor", `${wordOf(c)}, ${wordOf(c)}...`, { x: x + 40, y: Math.round(cy + ch - (square ? 84 : 112)), w: 460 }, { size: 68, rotation: -4 }), ...chrome(ctx),
  ]);
}

/** Uma fila do mesmo personagem em preto e branco e um só em cor, com contorno. */
function crowd(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), top = topY(ctx), sec = under(c), cover = c.kind === "cover", r = ratioOf(c), cta = isCta(c);
  const from = cover ? top + (square ? 94 : 96) : top;
  const t = stick(c, { x: 64, y: from, w: W - 128, h: square ? 200 : 290 }, { max: cover ? 104 : 116, rows: 3 });
  const bleed = !whole(c), floor = bleed && !isStory(ctx) ? ctx.H - 30 : lowY(ctx), g = sec ? tag(c, sec.role, sec.text, { x: 96, y: floor - (cta ? 120 : 0) - (isStory(ctx) ? 0 : 50), w: W - 192, h: square ? 230 : 330 }, { up: true, size: square ? 56 : 50, rotation: -1, justify: sec.text.length > 60, align: sec.text.length > 60 ? "left" : "center", lineHeight: 1.18 }) : null;
  const end = bleed ? ctx.H + 16 : g ? g.y + 60 : floor, room = end - t.end - 30, rows = room > 1050 ? 4 : room > 620 ? 3 : room > 300 ? 2 : 1, cols = r > 0.95 ? 4 : 5, lit = [Math.max(0, rows - (bleed && g ? 2 : 1)), 2] as const;
  const step = (room * 0.92) / (rows + 0.55), h = step * 1.62, cw = (W + 120) / cols;
  const at = (i: number, k: number) => ({ cx: -60 + cw * (k + 0.5) + (i % 2 ? cw * 0.5 : 0) - cw * 0.25, y: end - (rows - 1 - i) * step });
  const els = Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, k) => ({ i, k, ...at(i, k) }))).flat();
  const found = els.find(e => e.i === lit[0] && e.k === lit[1])!, star = { ...found, y: bleed && g ? Math.min(found.y, g.y + 30) : found.y };
  return page("background", [
    paper(ctx), ...els.filter(e => e !== found).map((e, n) => who(c, e.cx, e.y, cw * 1.12, h, n + 1, { tone: "bw", flipX: (e.i + e.k) % 2 === 1 })),
    ...burst(star.cx, star.y - h * 0.62, h * 1.5), who(c, star.cx, star.y + 14, cw * 1.6, h * 1.28, 0, { cutline: 12, borderColor: "accent" }),
    ...(g ? [g] : []), t.el, ...(cover ? row(c, ctx, top, square ? 64 : 56) : []), ...go(c, ctx, lowY(ctx)), ...chrome(ctx, "contrast", true),
  ]);
}

/** A palavra repetida de cima a baixo, atrás do personagem. */
function echo(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), top = topY(ctx), low = lowY(ctx), sec = under(c), f = poster(c), weight = heavy(f.styles), word = wordOf(c), cta = isCta(c);
  const em = measuredWidth(f.family, weight, false, word.toUpperCase(), -0.03) ?? word.length * 0.7, size = Math.floor(Math.min(300, (W - 90) / em)), lead = size * 0.86;
  const s = sec ? tag(c, sec.role, sec.text, { x: 96, y: low - (cta ? 120 : 0), w: W - 192, h: square ? 230 : 330 }, { up: true, tone: "line", size: square ? 56 : 50, lineHeight: 1.18, justify: sec.text.length > 60, align: sec.text.length > 60 ? "left" : "center" }) : null;
  const t = stick(c, { x: 64, y: 0, w: W - 128, h: square ? 150 : 230 }, { max: 104, rows: 2 }), ty = (s ? s.y : low) - t.end - 34;
  const free = Math.max(0, ty - top - size * 0.96), n = Math.min(6, 1 + Math.floor(free / lead)), room = ty + 40 - top + 20;
  const words: CanvasTextEl = {
    ...textEl("decor", word, { x: 30, y: Math.round(top - 10), w: W - 60, h: Math.ceil(size * 1.1) }, { font: "display", size, weight, upper: true, align: "center", lineHeight: 1.08, letterSpacing: -0.03, color: INK }),
    webFont: f.family, webFontStyles: f.styles, measured: true, ...(n > 1 ? { echo: { n: n - 1, dx: 0, dy: Math.round(free / (n - 1)) } } : {}),
  };
  return page("accent", [
    paper(ctx, "accent"), words, who(c, W / 2, ty + 40, W * 0.72, room - (n > 1 ? size * 0.74 : -10), 0, { cutline: 14, borderColor: "white" }),
    { ...t.el, y: Math.round(ty) }, ...(s ? [s] : []), ...go(c, ctx, low), ...chrome(ctx),
  ]);
}

/** Lista com selo ondulado em cada número. */
function listing(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), top = topY(ctx), low = lowY(ctx), f = poster(c), weight = heavy(f.styles), rows = rowsOf(c, 5);
  const t = stick(c, { x: 64, y: top, w: W - 128, h: square ? 110 : 220 }, { max: 104, rows: square ? 1 : 2 }), from = t.end + (square ? 30 : 56), each = Math.min(isStory(ctx) ? 240 : 210, (low - from) / Math.max(1, rows.length)), side = Math.min(118, each - 18);
  return page("background", [
    paper(ctx), t.el,
    ...rows.flatMap((r, i): CanvasElement[] => {
      const y = from + i * each, fill: CanvasColor = i % 2 ? INK : "accent";
      const el = read(c, r.role, r.label ? `${r.label.text}: ${r.text}` : r.text, { x: 270, y: 0, w: W - 270 - 110, h: each - 26 }, { size: 52, weight: 400, lineHeight: 1.14, letterSpacing: -0.03, part: r.part, color: "primary" });
      return [
        shapeEl("decor", "circle", { x: 104, y: Math.round(y + (each - side) / 2), w: Math.round(side), h: Math.round(side) }, fill, { wave: 26 }),
        { ...textEl("decor", String(i + 1), { x: 104, y: Math.round(y + (each - 64) / 2), w: Math.round(side), h: 64 }, { font: "display", size: 54, weight, align: "center", lineHeight: 1.15, color: "contrast" }), webFont: f.family, webFontStyles: f.styles },
        ...(i ? [shapeEl("decor", "dashed", { x: 270, y: Math.round(y - 2), w: W - 380, h: 4 }, "primary", { borderWidth: 3 })] : []), { ...el, y: Math.round(y + (each - el.h) / 2) },
      ];
    }), ...chrome(ctx),
  ]);
}

/** Dois cartões ondulados: o de sempre, em preto e branco, e o que muda, em cor. */
function versus(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), top = topY(ctx), low = lowY(ctx) + (isStory(ctx) ? 0 : 14), rows = rowsOf(c, 2);
  const t = stick(c, { x: 64, y: top, w: W - 128, h: square ? 90 : 150 }, { max: 82, rows: square ? 1 : 2 }), from = t.end + (square ? 26 : 44), half = Math.min(470, (low - from - 28) / 2), y0 = from + (low - from - 2 * half - 28) / 2;
  const side = (r: (typeof rows)[number] | undefined, i: number): CanvasElement[] => {
    if (!r) return [];
    const y = Math.round(y0 + i * (half + 28)), x = 84, w = W - 168, cw = 300, tx = i ? x + 70 : x + cw + 50, tw = w - cw - 110;
    const l = r.label ? tag(c, r.label.role, r.label.text, { x: tx, y: 0, w: tw, h: 100 }, { tone: i ? "black" : "line", size: 44, weight: 700, at: "left", pad: 20, align: "left" }) : null;
    const el = read(c, r.role, r.text, { x: tx, y: 0, w: tw, h: half - (l?.h ?? 0) - 100 }, { size: 48, weight: 300, part: r.part, lineHeight: 1.16, letterSpacing: -0.025, color: "contrast" });
    const high = (l ? l.h + 20 : 0) + el.h, ty = y + (half - high) / 2;
    return [
      shapeEl("decor", "rect", { x, y, w, h: Math.round(half) }, i ? "accent" : "#FFFFFF", { wave: 46, radius: 0 }),
      who(c, i ? x + w - cw / 2 - 36 : x + cw / 2 + 36, y + half - (whole(c) ? 40 : -8), cw, half * 0.9, i, { cutline: 9, borderColor: i ? "white" : "accent", ...(i ? { flipX: true } : { tone: "bw" as const }) }),
      ...(l ? [{ ...l, y: Math.round(ty), rotation: i ? 1 : -1 }] : []), { ...el, y: Math.round(ty + (l ? l.h + 20 : 0)) },
    ];
  };
  return page("background", [paper(ctx), t.el, ...side(rows[0], 0), ...side(rows[1], 1), ...chrome(ctx)]);
}

/** Fecho: a palavra em três adesivos, convite, botão e o personagem grande no pé. */
function again(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), top = topY(ctx), s = square ? 64 : 56, sec = under(c);
  const t = stick(c, { x: 64, y: top + (square ? 98 : 104), w: W - 128, h: square ? 170 : 270 }, { max: 122, rows: 3 });
  const g = sec ? tag(c, sec.role, sec.text, { x: 120, y: t.end + 24, w: W - 240, h: 260 }, { size: square ? 58 : 48, tone: "black", lineHeight: 1.18 }) : null, end = g ? g.y + g.h : t.end;
  const floor = whole(c) || isStory(ctx) ? lowY(ctx) - (whole(c) ? 110 : 60) : ctx.H + 10, pill = isCta(c) ? closing({ ...c, subtitle: "", body: "" }, { x: M, y: isStory(ctx) ? lowY(ctx) : ctx.H - 84, w: W - 2 * M, h: 92 }, { up: true, align: "center", pill: "accentSoft" }).els : [];
  const room = floor - end - 30;
  return page("accent", [
    paper(ctx, "accent"), ...burst(W / 2, floor - room * 0.5, Math.min(1050, room * 1.75), "accentSoft", 6), who(c, W / 2, floor, W * 0.8, room, 0, { cutline: 14, borderColor: "white" }),
    ...(g ? [g] : []), t.el, ...row(c, ctx, top, s), ...pill, ...chrome(ctx),
  ]);
}

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function teclaLayouts(): LayoutDef[] {
  return [
    { id: "tec-moldura", family: "tecla", label: "Moldura dourada", hint: "Personagem na moldura e a palavra em três adesivos", kinds: ["cover", "quote", "image", "cta"], build: gallery },
    { id: "tec-dupla", family: "tecla", label: "Em par", hint: "Título em adesivo e o personagem repetido", kinds: ["quote", "cover", "cta"], build: pair },
    { id: "tec-grade", family: "tecla", label: "Grade de quatro", hint: "Quatro retratos iguais, um em cor", kinds: ["step", "quote", "image", "free"], build: grid },
    { id: "tec-biscoito", family: "tecla", label: "Cartão ondulado", hint: "Borda de biscoito, título em tarjas e texto justificado", kinds: ["step", "free", "quote", "cta"], build: cookie },
    { id: "tec-fila", family: "tecla", label: "Fila de iguais", hint: "Muitos em preto e branco e um diferente", kinds: ["quote", "step", "cover"], build: crowd },
    { id: "tec-eco", family: "tecla", label: "Palavra em eco", hint: "A palavra enche a página atrás do personagem", kinds: ["step", "quote", "cover"], build: echo },
    { id: "tec-lista", family: "tecla", label: "Lista com selos", hint: "Números em selos ondulados", kinds: ["checklist", "free"], build: listing },
    { id: "tec-dois", family: "tecla", label: "Dois cartões", hint: "O de sempre e o que muda", kinds: ["before_after"], build: versus },
    { id: "tec-volta", family: "tecla", label: "Convite", hint: "Personagem grande, três adesivos e botão", kinds: ["cta", "quote", "cover"], build: again },
  ];
}
