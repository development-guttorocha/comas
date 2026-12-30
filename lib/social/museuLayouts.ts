import {
  imageEl, shapeEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { sceneSrc } from "./cutouts";
import { rowsOf, thing, under } from "./ensaioLayouts";
import { closing, giantOf, line, nth, page, read, setOf, sheet, type Line, type LineOpts } from "./entreLayouts";
import { measuredWidth } from "./fontMetrics";
import { MUSEU_IDEAS } from "./ideiasMuseu";
import { balance, headOf, headRole } from "./mesaLayouts";
import { isCta, isStory } from "./recorte";
import { visitor } from "./visitors";

/**
 * Exposição: uma coisa comum do nicho em tamanho de estátua, com gente pequena em volta. Por dentro, o post
 * é a visita: etiqueta de parede, catálogo, texto de abertura, planta das salas e ingresso. Sala, pedestal,
 * cordão, redoma e cada pessoa são peças soltas; as pessoas mudam de tamanho quando andam pela sala.
 */

const EDGE = 72;
const INK: CanvasColor = "contrast";
/** No quadrado a página é montada numa folha de 1350 de lado e reduzida: a letra sobe para compensar. */
const isSquare = (ctx: LayoutCtx) => ctx.H <= ctx.W * 1.05;
const topY = (ctx: LayoutCtx) => (isStory(ctx) ? 280 : isSquare(ctx) ? 140 : 150);
const lowY = (ctx: LayoutCtx) => ctx.H - (isStory(ctx) ? 300 : 84);
export const clean = (text: string) => text.replace(/\*/g, "");
const ideaOf = (c: SlideContent) => MUSEU_IDEAS.find(i => i.typeSet === setOf(c).id);
const wordOf = (c: SlideContent) => ideaOf(c)?.word ?? "Acervo";
const num = (c: SlideContent) => Math.max(1, Number.parseInt(c.step ?? "1", 10) || 1);

/* ------------------------------------------------------------------ letra */

type Face = { family: string; styles: string; scale?: number };
const heavy = (f: Face) => Math.max(...f.styles.split(",").map(v => Number.parseInt(v, 10) || 400));
const block = (c: SlideContent): Face => setOf(c).fonts.display ?? { family: "Archivo Black", styles: "400" };
const slim = (c: SlideContent): Face => setOf(c).fonts.condensed ?? { family: "League Gothic", styles: "400" };
const pen = (c: SlideContent): Face => setOf(c).fonts.script ?? { family: "Mr Dafoe", styles: "400" };
type Opts = Omit<LineOpts, "voice" | "role"> & { role?: LineOpts["role"]; up?: boolean };
/** Linha de uma fonte só, posta pela tinta: `top` é o alto da maiúscula. */
export function put(f: Face, text: string, box: { x: number; w: number; top: number }, { up, role = "decor", ...o }: Opts): Line {
  const l = line(up ? text.toUpperCase() : text, box, { voice: { family: f.family, styles: f.styles, weight: heavy(f) }, role, ...o });
  return { ...l, el: { ...l.el, text, ...(up ? { upper: true } : {}) } };
}
/** Título em linhas do mesmo corpo, na quebra que deixa a letra maior. */
function vinyl(c: SlideContent, box: Frame, o: { max?: number; rows?: number; color?: CanvasColor; align?: CanvasTextEl["align"]; up?: boolean; face?: Face } = {}): { el: CanvasTextEl; top: number; end: number } {
  const { max = 120, rows = 4, color = INK, align = "left", up = false } = o, f = o.face ?? block(c), weight = heavy(f), text = clean(headOf(c)), lead = 1.02, track = -0.02;
  const em = (l: string) => measuredWidth(f.family, weight, false, up ? l.toUpperCase() : l, track) ?? l.length * 0.6;
  let best = { size: 0, lines: [text] };
  for (let n = 1; n <= Math.min(rows, text.split(/\s+/).length); n++) {
    const lines = balance(text, n), size = Math.min(max, (box.w - 8) / Math.max(...lines.map(em)), box.h / (n * lead));
    if (size > best.size * 1.04) best = { size, lines };
  }
  const size = Math.floor(best.size), h = Math.ceil(best.lines.length * size * lead) + 10;
  const el: CanvasTextEl = {
    ...textEl(headRole(c), best.lines.join("\n"), { ...box, h }, { font: "display", size, weight, lineHeight: lead, letterSpacing: track, color, align, ...(up ? { upper: true } : {}) }),
    webFont: f.family, webFontStyles: f.styles, measured: "lines",
  };
  return { el, top: box.y, end: box.y + h };
}
const body = (c: SlideContent, role: CanvasTextEl["role"], text: string, box: { x: number; y: number; w: number; h?: number }, o: Partial<CanvasTextEl> = {}) =>
  read(c, role, text, box, { size: 40, weight: 400, lineHeight: 1.3, letterSpacing: -0.01, color: INK, ...o });
/** Texto com a altura que ele ocupa de fato, para a etiqueta fechar rente. */
export const snug = (c: SlideContent, el: CanvasTextEl): CanvasTextEl => {
  const sans = setOf(c).fonts.sans, k = el.size * (sans?.scale ?? 1), space = (measuredWidth(sans?.family ?? "Figtree", 400, false, "a a") ?? 1.3) - 2 * (measuredWidth(sans?.family ?? "Figtree", 400, false, "a") ?? 0.55);
  let rows = 1, at = 0, strong = false;
  for (const raw of el.text.split(/\s+/)) {
    const bold = strong || raw.startsWith("*"), w = (measuredWidth(sans?.family ?? "Figtree", bold ? 700 : el.weight, false, clean(raw)) ?? raw.length * 0.55) * k * 1.015;
    if ((raw.match(/\*/g)?.length ?? 0) % 2) strong = !strong;
    if (at && at + space * k + w > el.w - 4) { rows++; at = w; } else at += (at ? space * k : 0) + w;
  }
  return { ...el, h: Math.min(el.h, Math.ceil(rows * k * (el.lineHeight ?? 1.3)) + 12) };
};
const small = (text: string, x: number, y: number, w: number, o: Partial<CanvasTextEl> = {}) =>
  textEl("decor", text, { x, y, w, h: 38 }, { size: 25, weight: 600, lineHeight: 1.3, letterSpacing: 0, color: INK, ...o });
export const rule = (x: number, y: number, w: number, color: CanvasColor = INK, h = 2) => shapeEl("decor", "rect", { x, y, w, h }, color, { radius: 0 });

/** Assinatura e página nos cantos de cima, com o nome da mostra no meio. */
function chrome(c: SlideContent, ctx: LayoutCtx, color: CanvasColor = INK): CanvasElement[] {
  const y = isStory(ctx) ? 190 : isSquare(ctx) ? 58 : 66, o = { size: isSquare(ctx) ? 29 : 25, weight: 600, lineHeight: 1.3, letterSpacing: 0, color } as const;
  return [
    textEl("chrome", "{{handle}}", { x: EDGE, y, w: 340, h: 40 }, o), textEl("decor", wordOf(c), { x: ctx.W / 2 - 190, y, w: 380, h: 40 }, { ...o, align: "center" }),
    textEl("chrome", "{{counter}}", { x: ctx.W - EDGE - 260, y, w: 260, h: 40 }, { ...o, align: "right" }),
  ];
}
const go = (c: SlideContent, x: number, y: number, w: number): CanvasElement[] => (isCta(c) ? closing({ ...c, subtitle: "", body: "" }, { x, y, w, h: 92 }, { align: "left", pill: "accent" }).els : []);

/* ------------------------------------------------------------------ sala */

const img = (id: string, x: number, y: number, w: number, tall: number, o: Partial<CanvasImageEl> = {}) =>
  imageEl("decor", `/studio-resources/museu/${id}.webp`, { x, y, w, h: w * tall }, { fit: "contain", ...o });
/** Sala com claraboia. Devolve a altura da linha do horizonte e o começo do chão. */
function hall(ctx: LayoutCtx): { els: CanvasElement[]; horizon: number; floor: number } {
  const h = (ctx.W * 16) / 9, off = (ctx.H - h) / 2;
  return { els: [imageEl("decor", "/studio-resources/photos/cenario-museu.webp", { x: 0, y: 0, w: ctx.W, h: ctx.H })], horizon: Math.round(off + h * 0.601), floor: Math.round(off + h * 0.68) };
}
/** Parede iluminada, com rodapé. O chão fica sempre no pé da página. */
function wall(ctx: LayoutCtx): { els: CanvasElement[]; skirting: number; horizon: number } {
  const h = (ctx.W * 16) / 9;
  return { els: [imageEl("decor", "/studio-resources/photos/cenario-museu-parede.webp", { x: 0, y: 0, w: ctx.W, h: ctx.H }, { focusY: 100 })], skirting: Math.round(ctx.H - h * 0.098), horizon: Math.round(ctx.H - h * 0.34) };
}

type Piece = { src: string; tall: number; right: number; size: number };
const OWN: Record<string, Piece> = {
  emenda: { src: "museu/vaso-ouro", tall: 1.104, right: 0.758, size: 1 },
  visita: { src: "museu/audioguia", tall: 1.492, right: 0.992, size: 1 },
  rascunho: { src: "ideias/papel-2", tall: 0.839, right: 0.9, size: 0.9 },
  calma: { src: "museu/banco", tall: 0.325, right: 0.954, size: 1 },
};
/** A peça da história em pé em `foot`. O pedestal vazio e a miudeza têm tratamento próprio. */
function exhibit(c: SlideContent, cx: number, foot: number, maxW: number, maxH: number, k = 0): CanvasElement[] {
  const id = ideaOf(c)?.id, own = id && !k ? OWN[id] : undefined;
  if (own) {
    const w = Math.min((maxW * own.size) / own.right, (maxH * own.size) / own.tall);
    return [imageEl("decor", `/studio-resources/${own.src}.webp`, { x: cx - (w * own.right) / 2, y: foot - w * own.tall, w, h: w * own.tall }, { fit: "contain" })];
  }
  const size = Math.min(maxW, maxH), at = (s: number, y = foot) => thing(id === "detalhe" && !k ? "clipe" : nth(c, k), cx, y - s * 0.46, s);
  if (id !== "redoma" || k) return [at(size)];
  const w = Math.min(maxW, maxH / 1.295);
  return [at(w * 0.78, foot - w * 0.18), img("redoma", cx - w * 0.484, foot - w * 1.28, w, 1.295)];
}
/** Pedestal, com a peça em cima. Devolve o alto do tampo. */
const plinth = (cx: number, foot: number, w: number) => ({ el: img("pedestal", cx - w * 0.484, foot - w * 0.277, w, 0.28), top: Math.round(foot - w * 0.2) });
const crowd = (list: Array<[id: number, x: number, foot: number]>, horizon: number, k = 0.62) =>
  [...list].sort((a, b) => a[2] - b[2]).map(([id, x, foot]) => visitor(id, x, foot, (foot - horizon) * k, horizon));

/* ------------------------------------------------------------------ páginas */

/** Capa: a palavra forte na parede, a peça no pedestal, a cursiva atravessando a sala e o público em volta. */
function room(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), story = isStory(ctx), h = hall(ctx), cta = isCta(c), sec = under(c), role = headRole(c), { lead, giant, tail } = giantOf(clean(headOf(c)));
  let y = topY(ctx);
  const els: CanvasElement[] = [];
  let part = 0;
  if (lead) { const l = put(slim(c), lead, { x: EDGE, w: W - 2 * EDGE, top: y }, { role, up: true, max: 128, cap: 92, align: "center", color: INK, part: part++, track: 0.005 }); els.push(l.el); y = l.base + 30; }
  const big = put(block(c), giant, { x: 36, w: W - 72, top: y }, { role, up: true, max: 560, cap: square ? 300 : 360, align: "center", color: "pop", part: part++, track: -0.03 });
  els.push(big.el);
  if (tail) els.push(put(slim(c), tail, { x: EDGE, w: W - 2 * EDGE, top: big.base + 28 }, { role, up: true, max: 84, cap: 60, align: "center", color: INK, part: part++ }).el);
  const short = sec && sec.text.length <= 34, note = sec && !short ? body(c, sec.role, sec.text, { x: EDGE + 40, y: big.base + (tail ? 110 : 34), w: W - 2 * EDGE - 80, h: 180 }, { align: "center", weight: 600, size: square ? 48 : 42 }) : null;
  const low = ctx.H - (story ? 210 : 26), foot = low - (story ? 250 : square ? 150 : 170), pw = square ? 700 : 640, p = plinth(W / 2, foot, pw), vacant = ideaOf(c)?.id === "vago";
  // A peça encosta na palavra, mas só cobre o pé das letras.
  const roof = note ? note.y + note.h + 10 : tail ? big.base + 100 : big.base - (big.base - big.top) * 0.12, high = p.top + 16 - roof;
  const script = short ? put(pen(c), clean(sec.text), { x: 80, w: W - 160, top: 0 }, { role: sec.role, max: square ? 250 : 230, cap: 150, align: "center", color: "twist", track: 0 }) : null;
  const sy = script ? Math.round(vacant ? roof + high * 0.42 : p.top - (script.base - script.top) * 0.95) : 0;
  return page("background", [
    ...h.els, shapeEl("decor", "fade", { x: 0, y: 0, w: W, h: Math.round(big.base + 60) }, "background", { glyph: "cima", opacity: 0.72 }), ...els, p.el,
    ...(vacant ? [small("Reservado", W / 2 - 150, p.top - 40, 300, { align: "center", size: 30, variant: "card", fill: "#FFFFFF", boxPad: 0, h: 54, corner: 4 })] : exhibit(c, W / 2, p.top + 16, pw * 1.12, high)),
    ...crowd([[8, W * 0.09, foot - 24], [4, W * 0.92, foot - 40]], h.horizon, 0.56),
    ...(cta ? [] : [img("cordao", W / 2 - pw * 0.57, foot - pw * 0.17, pw * 1.18, 0.25)]),
    ...(script ? [rim(script.el, sy)] : []),
    ...(cta ? go(c, W / 2 - 280, lowY(ctx) - 60, 560) : crowd([[1, W * 0.2, low - 22], [3, W * 0.34, low - 44], [7, W * 0.82, low - 4]], h.horizon, 0.52)),
    ...(note ? [note] : []), ...chrome(c, ctx),
  ]);
}
/** Cursiva com beira clara, que se lê por cima da peça. */
const rim = (el: CanvasTextEl, dy: number): CanvasTextEl => ({ ...el, y: Math.round(el.y + dy), variant: "contour", fill: "#FBFAF7" });

/** Página de dentro: foto emoldurada na parede, etiqueta com o texto e uma pessoa olhando. O lado troca a cada passo. */
function label(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), story = isStory(ctx), w = wall(ctx), top = topY(ctx), sec = under(c), low = w.skirting - 30, flip = num(c) % 3 === 0;
  const t = vinyl(c, { x: EDGE, y: top, w: W - 2 * EDGE, h: square ? 210 : 270 }, { rows: 3, max: square ? 128 : 118 });
  const y = t.end + 40, high = Math.min(low - y, story ? 860 : 700), fw = Math.round(W * (square ? 0.52 : 0.58)), cw = W - 2 * EDGE - fw + 50, fx = flip ? W - EDGE - fw : EDGE, cx = flip ? EDGE : W - EDGE - cw;
  const s = sec ? snug(c, body(c, sec.role, sec.text, { x: cx + 32, y: 0, w: cw - 58 }, { size: square ? 46 : 39 })) : null, ch = (s?.h ?? 0) + 116, cy = Math.round(y + 56);
  const who = [2, 8, 3, 5, 10, 4][num(c) % 6]!;
  return page("background", [
    ...w.els, t.el,
    shapeEl("decor", "rect", { x: fx, y, w: fw, h: high }, "#1B1B1D", { radius: 2, shadow: "note" }), shapeEl("decor", "rect", { x: fx + 16, y: y + 16, w: fw - 32, h: high - 32 }, "#FBFAF7", { radius: 0 }),
    imageEl("image", sceneSrc(c), { x: fx + 58, y: y + 58, w: fw - 116, h: high - 116 }, {}),
    ...(s ? [
      shapeEl("decor", "rect", { x: cx, y: cy, w: cw, h: ch }, "#FFFFFF", { radius: 3, shadow: "note" }), small(`Peça ${num(c)}`, cx + 32, cy + 28, cw - 60, { color: "pop", weight: 700, size: square ? 30 : 26 }),
      { ...s, y: cy + 80 },
    ] : []),
    ...crowd([[who, W * (flip ? 0.24 : 0.78), ctx.H - 40]], w.horizon, square ? 0.6 : 0.66), ...go(c, flip ? W - EDGE - 560 : EDGE, lowY(ctx) - 40, 560), ...chrome(c, ctx),
  ]);
}

/** Página de catálogo: a peça isolada, com as linhas de medida, e o texto em coluna. */
function catalogue(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), story = isStory(ctx), top = topY(ctx), low = lowY(ctx) - (isCta(c) ? 120 : 0), sec = under(c);
  const s = sec ? snug(c, body(c, sec.role, sec.text, { x: W * 0.36, y: 0, w: W * 0.64 - EDGE, h: 330 }, { size: square ? 52 : 45 })) : null;
  const t = vinyl(c, { x: EDGE, y: 0, w: W - 2 * EDGE, h: square ? 200 : 260 }, { rows: 2, max: square ? 134 : 126, color: "pop" }), th = t.end - t.top;
  const sy = low - (s?.h ?? 0), ty = sy - th - 34, box = { x: EDGE, y: top, w: W - 2 * EDGE, h: Math.min(ty - 44 - top, story ? 800 : 640) }, oy = top + Math.max(0, (ty - 44 - top - box.h) / 2), foot = oy + box.h - 70, size = Math.min(box.h - 110, box.w * 0.7), cx = W / 2 + 30;
  return page("surface", [
    shapeEl("decor", "rect", { x: 0, y: 0, w: W, h: ctx.H }, "surface", { radius: 0 }), shapeEl("decor", "rect", { ...box, y: oy }, "background", { radius: 0 }),
    ...exhibit(c, cx, foot, size, size, ideaOf(c)?.id === "vago" || num(c) > 1 && num(c) % 2 === 0 ? 1 : 0),
    rule(EDGE + 54, oy + 60, 2, INK, foot - oy - 60), rule(EDGE + 40, oy + 60, 30), rule(EDGE + 40, foot, 30), small("altura", EDGE + 76, (oy + foot) / 2, 120, { weight: 500 }),
    small(`Fig. ${num(c)}`, W - EDGE - 230, oy + 26, 200, { align: "right" }),
    { ...t.el, y: Math.round(ty) }, rule(EDGE, sy - 4, W * 0.36 - EDGE - 40, "accent", 5), small(`Catálogo, peça ${num(c)}`, EDGE, sy + 14, W * 0.36 - EDGE - 30, { h: 74 }),
    ...(s ? [{ ...s, y: sy - 10 }] : []), ...go(c, EDGE, lowY(ctx) - 92, 560), ...chrome(c, ctx),
  ]);
}

/** Texto de abertura da mostra, em vinil na parede, com uma pessoa lendo. */
function statement(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), story = isStory(ctx), w = wall(ctx), top = topY(ctx) + 20, sec = under(c), short = sec && sec.text.length <= 34;
  const t = vinyl(c, { x: EDGE, y: top, w: W - 2 * EDGE, h: story ? 780 : square ? 580 : 600 }, { rows: 5, max: 236, color: "pop" });
  const p = short ? put(pen(c), clean(sec.text), { x: EDGE, w: (W - 2 * EDGE) * 0.7, top: t.end + 40 }, { role: sec.role, max: 190, color: "twist", track: 0 }) : null;
  const s = sec && !short ? body(c, sec.role, sec.text, { x: EDGE, y: t.end + 40, w: W * 0.62, h: 260 }, { size: square ? 52 : 45 }) : null, bw = square ? 440 : 420;
  return page("background", [
    ...w.els, t.el, ...(p ? [p.el] : []), ...(s ? [s] : []),
    img("banco", EDGE, ctx.H - 60 - bw * 0.325, bw, 0.325), ...crowd([[6, W * 0.82, ctx.H - 46]], w.horizon, square ? 0.68 : 0.76), ...go(c, EDGE, lowY(ctx) - 40, 560), ...chrome(c, ctx),
  ]);
}

/** Planta das salas: placa na cor da mostra, uma linha por sala. */
function directory(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), w = wall(ctx), top = topY(ctx), rows = rowsOf(c, 5), f = block(c);
  const t = vinyl(c, { x: EDGE, y: top, w: W - 2 * EDGE, h: square ? 190 : 250 }, { rows: 2, max: 120 }), y = t.end + 40, end = w.skirting - (square ? 10 : 70), each = Math.min(190, (end - y - 40) / Math.max(1, rows.length)), box = { x: EDGE, y, w: W - 2 * EDGE, h: Math.round(each * rows.length + 40) };
  return page("background", [
    ...w.els, t.el, shapeEl("decor", "rect", box, "accent", { radius: 6, shadow: "note" }),
    ...rows.flatMap((r, i): CanvasElement[] => {
      const ry = y + 20 + i * each, mid = ry + each / 2, el = body(c, r.role, r.label ? `*${clean(r.label.text)}:* ${r.text}` : r.text, { x: EDGE + 200, y: 0, w: box.w - 240, h: each - 24 }, { size: square ? 50 : 44, lineHeight: 1.2, weight: 500, color: "contrast", part: r.part });
      return [
        ...(i ? [rule(EDGE + 44, Math.round(ry), box.w - 88, "#FFFFFF")] : []),
        put(f, String(i + 1), { x: EDGE + 44, w: 130, top: Math.round(mid - 36) }, { max: 130, cap: 72, color: "contrast" }).el, { ...el, y: Math.round(mid - el.h / 2) },
      ];
    }), ...crowd([[3, W * 0.83, ctx.H - 34]], w.horizon, square ? 0.36 : 0.42), ...chrome(c, ctx),
  ]);
}

/** Duas peças em cubos: a que cansa, caída, e a que resolve, em pé. O texto vai impresso no cubo. */
function pair(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), story = isStory(ctx), h = hall(ctx), top = topY(ctx), rows = rowsOf(c, 2);
  const t = vinyl(c, { x: EDGE, y: top, w: W - 2 * EDGE, h: square ? 180 : 200 }, { rows: 2, max: 104, align: "center" }), feet = ctx.H - (story ? 130 : 24), cw = square ? 740 : 640, ch = cw * 1.175, foot = ctx.H + (story ? -200 : square ? 230 : 70), face = cw * 0.575;
  const side = (r: (typeof rows)[number] | undefined, i: number): CanvasElement[] => {
    if (!r) return [];
    const x = i ? W - 34 - cw * 0.774 : 34, y = foot - ch, fx = x + cw * 0.172, tx = fx + 22, tw = face - 40, ty = y + ch * 0.13, art = Math.min(square ? 330 : 380, y - t.end + 30);
    const l = r.label ? snug(c, body(c, r.label.role, clean(r.label.text), { x: tx, y: ty, w: tw, h: 110 }, { size: square ? 50 : 42, weight: 700, lineHeight: 1.12, color: i ? "pop" : "contrast" })) : null;
    return [
      sheet({ x: fx + 8, y: y + 60, w: face - 16, h: ch - 130 }, "#EDEBE4"), img("cubo", x, y, cw, 1.175),
      thing(ideaOf(c)?.id === "detalhe" ? "clipe" : nth(c), x + cw * 0.387, y - art * (i ? 0.4 : 0.28), art, i ? 0 : -82),
      ...(l ? [l] : []), body(c, r.role, r.text, { x: tx, y: ty + (l ? l.h + 10 : 0), w: tw, h: (story ? foot - 200 : feet - 190) - ty - (l?.h ?? 0) }, { size: square ? 50 : 44, lineHeight: 1.22, part: r.part }),
    ];
  };
  return page("background", [...h.els, shapeEl("decor", "fade", { x: 0, y: 0, w: W, h: Math.round(t.end + 40) }, "background", { glyph: "cima", opacity: 0.72 }), t.el, ...side(rows[0], 0), ...side(rows[1], 1), ...crowd([[10, W * 0.17, feet - 14], [7, W * 0.84, feet]], h.horizon, 0.42), ...chrome(c, ctx)]);
}

/** Fecho: ingresso para destacar, com a peça, o convite e o canhoto. */
function ticket(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), story = isStory(ctx), top = topY(ctx) + 6, end = lowY(ctx) + (story ? 0 : 10), sec = under(c), w = square ? 900 : 840, x = Math.round((W - w) / 2), h = end - top, cut = top + h * 0.74, pad = 60;
  const s = sec ? snug(c, body(c, sec.role, sec.text, { x: x + pad, y: 0, w: w - 2 * pad, h: 200 }, { size: square ? 50 : 42, color: "primary" })) : null;
  const t = vinyl(c, { x: x + pad, y: 0, w: w - 2 * pad, h: square ? 170 : 230 }, { rows: 2, max: 120, color: "pop" }), th = t.end - t.top, sy = cut - 50 - (s?.h ?? 0), ty = sy - th - 16, artTop = top + 110, art = Math.min(ty - artTop - 20, 560);
  return page("accent", [
    shapeEl("decor", "rect", { x: 0, y: 0, w: W, h: ctx.H }, "accent", { radius: 0 }), shapeEl("decor", "ticket", { x, y: top, w, h }, "surface"), sheet({ x: x + 50, y: top + 30, w: w - 100, h: h - 60 }, "surface"),
    small("Entrada", x + pad, top + 44, 300, { weight: 700, size: 30, color: "primary" }), small(wordOf(c), x + w - pad - 340, top + 44, 340, { align: "right", size: 30, color: "primary" }), rule(x + pad, top + 96, w - 2 * pad, "primary"),
    ...exhibit(c, W / 2, artTop + (ty - artTop - 20 + art) / 2, w * 0.6, art, ideaOf(c)?.id === "vago" ? 1 : 0),
    { ...t.el, y: Math.round(ty) }, ...(s ? [{ ...s, y: Math.round(sy) }] : []),
    shapeEl("decor", "dashed", { x: x + 60, y: Math.round(cut), w: w - 120, h: 3 }, "primary", { opacity: 0.5 }),
    ...(isCta(c) ? closing({ ...c, subtitle: "", body: "" }, { x: x + pad, y: cut + (end - cut - 92) / 2, w: w - 2 * pad - 230, h: 92 }, { align: "left", pill: "accent" }).els : [small("Guarde o canhoto", x + pad, cut + (end - cut) / 2 - 20, 360, { size: 30, color: "primary" })]),
    shapeEl("decor", "barcode", { x: x + w - pad - 190, y: Math.round(cut + (end - cut - 110) / 2), w: 190, h: 110 }, "primary"), ...chrome(c, ctx),
  ]);
}

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function museuLayouts(): LayoutDef[] {
  return [
    { id: "mus-sala", family: "museu", label: "Peça na sala", hint: "Palavra gigante atrás da peça, cursiva que cruza a sala e público em volta", kinds: ["cover", "quote", "cta"], build: room },
    { id: "mus-parede", family: "museu", label: "Quadro e etiqueta", hint: "Foto emoldurada, etiqueta de museu e alguém olhando", kinds: ["step", "image", "free", "quote"], build: label },
    { id: "mus-catalogo", family: "museu", label: "Página de catálogo", hint: "A peça isolada, com medida e texto em coluna", kinds: ["step", "free", "quote"], build: catalogue },
    { id: "mus-frase", family: "museu", label: "Texto de parede", hint: "Frase em vinil na parede, com uma pessoa lendo", kinds: ["quote", "cover", "cta", "step"], build: statement },
    { id: "mus-salas", family: "museu", label: "Planta das salas", hint: "Placa colorida com uma linha por sala", kinds: ["checklist", "free"], build: directory },
    { id: "mus-duas", family: "museu", label: "Duas peças", hint: "Uma caída e outra em pé, com o texto impresso no cubo", kinds: ["before_after"], build: pair },
    { id: "mus-ingresso", family: "museu", label: "Ingresso", hint: "Ingresso com canhoto, peça e convite", kinds: ["cta", "quote"], build: ticket },
  ];
}
