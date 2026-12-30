import {
  imageEl, shapeEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { sceneSrc, wholeCutSrc } from "./cutouts";
import { rowsOf, thing, under } from "./ensaioLayouts";
import { breakLines, closing, giantOf, line, nth, page, prop, read, setOf, TALL, type Line } from "./entreLayouts";
import { lineMetrics, measuredWidth } from "./fontMetrics";
import { MEIA_IDEAS } from "./ideiasMeia";
import { headOf, headRole } from "./mesaLayouts";
import { clean, rule, snug } from "./museuLayouts";
import { traceFor } from "./photoTrace";
import { isCta, isStory } from "./recorte";
import { typeSetById } from "./typeSets";
import { parseStyles } from "./webFonts";

/**
 * Meia Voz: um tom só por post, muito espaço e a frase em duas letras coladas, serifa fina em cima e uma palavra
 * redonda e enorme embaixo, sempre em minúsculas. A pessoa, o vão de um prédio ou uma foto deitada seguram a
 * página. Vão, fio, etiqueta e recorte são peças soltas; a cor de tudo sai da paleta (ou da foto, no editor).
 */

const EDGE = 92;
/** No quadrado a página é montada numa folha de 1350 de lado e reduzida: a letra sobe para compensar. */
const isSquare = (ctx: LayoutCtx) => ctx.H <= ctx.W * 1.05;
const topY = (ctx: LayoutCtx) => (isStory(ctx) ? 300 : 178);
const lowY = (ctx: LayoutCtx) => ctx.H - (isStory(ctx) ? 310 : 92);
/** As duas letras da página; combinação de outro pacote, sem serifa própria, usa a do Sussurro. */
const facesOf = (c: SlideContent) => {
  const own = setOf(c).fonts, base = typeSetById("mei_sussurro")!.fonts;
  return { serif: own.serif ?? base.serif!, round: own.display ?? base.display! };
};
const ideaOf = (c: SlideContent) => MEIA_IDEAS.find(i => i.typeSet === setOf(c).id);
const num = (c: SlideContent) => Math.max(1, Number.parseInt(c.step ?? "1", 10) || 1);
/** Começo em minúscula; sigla fica como está. */
const soft = (text: string) => (/^\p{Lu}[\p{Lu}\d]/u.test(text) ? text : text.charAt(0).toLowerCase() + text.slice(1));

/* ------------------------------------------------------------------ letra */

type Align = CanvasTextEl["align"];
type SayOpts = { align?: Align; color?: CanvasColor; giant?: CanvasColor; lead?: number; cap?: number; rows?: number };
/**
 * A frase em duas vozes: o começo na serifa, uma palavra reta e outra itálica, e a palavra forte na letra redonda,
 * encostada nele. `y` é o alto da tinta; o corpo diminui até caber em `h`.
 */
function say(c: SlideContent, box: Frame, o: SayOpts = {}): { els: CanvasTextEl[]; big: Line; top: number; end: number } {
  const { serif, round } = facesOf(c), st = parseStyles(serif.styles), wt = st.normal[0] ?? 400, tilt = st.italic[0] ?? wt;
  const role = headRole(c), { lead, giant, tail } = giantOf(soft(clean(headOf(c)))), align = o.align ?? "center";
  const face = { family: round.family, styles: round.styles, weight: Number.parseInt(round.styles, 10) || 700 }, thin = { family: serif.family, styles: serif.styles, weight: wt };
  const rm = lineMetrics(face.family, face.weight, false), sm = lineMetrics(serif.family, wt, false), high = /[bdfhkltáàâãéêíóôõúçi!?]/i.test(giant);
  const build = (k: number) => {
    const els: CanvasTextEl[] = [], max = (o.lead ?? 92) * k * (serif.scale ?? 1);
    let y = box.y, part = 0;
    const run = (text: string) => {
      const wide = (measuredWidth(serif.family, wt, false, text, -0.03) ?? text.length * 0.42) * max > box.w;
      const rows = breakLines(text, wide ? o.rows ?? 2 : 1), opts = { voice: thin, align, color: o.color ?? "contrast", track: -0.03, role, mix: { kind: "words" as const, weight: tilt, italic: st.italic.length > 0 } };
      const size = Math.min(...rows.map(r => line(r, { x: box.x, w: box.w, top: 0 }, { ...opts, max }).el.size));
      let last: Line | undefined;
      for (const r of rows) { last = line(r, { x: box.x, w: box.w, top: y }, { ...opts, max: size, part: part++ }); els.push(last.el); y = last.base + size * (1 - sm.cap) * 0.92; }
      return { base: last!.base, size };
    };
    const first = lead ? run(lead) : null;
    // Palavra sem haste sobe até encostar na linha de cima.
    const em = measuredWidth(face.family, face.weight, false, giant, -0.055) ?? giant.length * 0.6, size = Math.min((box.w * 0.985) / em, ((o.cap ?? 210) * k) / rm.cap);
    const top = first ? first.base + size * 0.13 - (high ? 0 : (rm.cap - rm.x) * size) : box.y - (high ? 0 : (rm.cap - rm.x) * size);
    const big = line(giant, { x: box.x, w: box.w, top }, { voice: face, max: size, align, color: o.giant ?? "pop", track: -0.055, role, part: part++ });
    els.push(big.el);
    let end = big.base + big.drop;
    if (tail) { y = end + (big.drop ? 12 : 30); const t = run(tail); end = t.base + t.size * 0.2; }
    return { els, big, top: box.y, end: Math.round(end) };
  };
  let k = 1, out = build(k);
  while (out.end - box.y > box.h && k > 0.45) { k -= 0.05; out = build(k); }
  return out;
}
const body = (c: SlideContent, role: CanvasTextEl["role"], text: string, box: { x: number; y: number; w: number; h?: number }, o: Partial<CanvasTextEl> = {}) =>
  snug(c, read(c, role, text, box, { size: 40, weight: 400, lineHeight: 1.36, letterSpacing: -0.012, color: "contrast", ...o }));

/** Etiqueta de fita, torta, na cor do destaque. */
function tab(role: CanvasTextEl["role"], text: string, cx: number, cy: number, size: number, o: Partial<CanvasTextEl> = {}): CanvasTextEl {
  const w = Math.ceil((measuredWidth("Figtree", 600, false, text) ?? text.length * 0.55) * size * 1.04 + size * 1.5), h = Math.ceil(size * 1.85);
  return { ...textEl(role, text, { x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w, h }, { size, weight: 600, align: "center", lineHeight: 1.2, letterSpacing: -0.01, color: "contrast", variant: "card", fill: "accent" }), boxPad: 0, corner: 3, shadow: "soft", rotation: 4, ...o };
}
const handle = (ctx: LayoutCtx, y: number, color: CanvasColor = "contrast", o: Partial<CanvasTextEl> = {}) =>
  textEl("chrome", "{{handle}}", { x: ctx.W / 2 - 220, y, w: 440, h: 42 }, { size: isSquare(ctx) ? 30 : 26, weight: 600, align: "center", lineHeight: 1.3, letterSpacing: -0.01, color, ...o });
/** Etiqueta com o @, que corta o fio da moldura. */
const strap = (ctx: LayoutCtx, cx: number, cy: number, tilt = 4) => ({ ...tab("chrome", "{{handle}}", cx, cy, isSquare(ctx) ? 30 : 26, { rotation: tilt }), x: Math.round(cx - 150), w: 300 });
const pages = (ctx: LayoutCtx, color: CanvasColor = "contrast") =>
  textEl("chrome", "{{counter}}", { x: ctx.W - EDGE - 200, y: isStory(ctx) ? 200 : 74, w: 200, h: 40 }, { size: isSquare(ctx) ? 29 : 25, weight: 500, align: "right", lineHeight: 1.3, letterSpacing: 0, color });
const go = (c: SlideContent, x: number, y: number, w: number, align: "left" | "center" = "center", pill: CanvasColor = "accent"): CanvasElement[] => (isCta(c) ? closing({ ...c, subtitle: "", body: "" }, { x, y, w, h: 92 }, { align, pill }).els : []);
const wire = (box: Frame, color: CanvasColor, o: Partial<Parameters<typeof shapeEl>[4]> = {}) =>
  shapeEl("decor", "frame", { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.w), h: Math.round(box.h) }, color, { radius: 72, borderWidth: 2.5, opacity: 0.75, single: true, ...o });

/** A mesma frase em duas letras, solta, para o menu Adicionar. O trecho entre asteriscos é a palavra enorme. */
export function softHeadline(text: string, box: Frame, groupId: string, light = false): CanvasTextEl[] {
  const c = { kind: "cover", title: text, typeSet: "mei_sussurro" } as unknown as SlideContent;
  return say(c, box, { lead: box.w * 0.12, cap: box.w * 0.24, ...(light ? { color: "background" as const, giant: "background" as const } : {}) }).els.map(el => ({ ...el, role: "free", groupId }));
}

/* ------------------------------------------------------------------ cena */

/** Foto do nicho no tom do post. */
const shot = (c: SlideContent, box: Frame, o: Partial<CanvasImageEl> = {}) =>
  imageEl("image", sceneSrc(c), { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.w), h: Math.round(box.h) }, { tone: "tint", duoDark: "accent", ...o });

type Gap = "patio" | "escada" | "arco";
/** Onde fica o vazio de cada vão, em fração da largura e da altura da imagem (9:16). */
const GAP: Record<Gap, { cx: number; cy: number; w: number; top: number; low: number }> = {
  patio: { cx: 0.5, cy: 0.5, w: 0.66, top: 0.34, low: 0.66 }, escada: { cx: 0.49, cy: 0.503, w: 0.49, top: 0.37, low: 0.64 }, arco: { cx: 0.5, cy: 0.5, w: 0.56, top: 0.35, low: 0.77 },
};
const gapOf = (c: SlideContent): Gap => {
  const id = ideaOf(c)?.id;
  if (c.kind === "step" || c.kind === "cta") return num(c) % 2 ? "escada" : "patio";
  return id === "alicerce" ? "arco" : id === "folga" || id === "demora" ? "patio" : "escada";
};

/* ------------------------------------------------------------------ páginas */

/** Capa: a frase no alto, a cabeça cobrindo o pé da palavra e um fio que passa por trás da pessoa. */
function head(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), story = isStory(ctx), top = topY(ctx) + (story ? 60 : 24), sec = under(c), cta = isCta(c), short = sec && !isCta(c) && sec.text.length <= 34;
  const t = say(c, { x: EDGE - 20, y: top, w: W - 2 * EDGE + 40, h: ctx.H * 0.36 }, { lead: square ? 104 : 96, cap: square ? 200 : 220 });
  const src = wholeCutSrc(c), r = traceFor(src)?.r ?? 0.75, tall = t.big.base - t.big.top, from = t.end > t.big.base + t.big.drop + 20 ? t.end + 16 : t.big.base - tall * 0.16;
  const ph = Math.max(ctx.H - from, (W * 0.6) / r), pw = ph * r, person = imageEl("image", src, { x: Math.round((W - pw) / 2), y: Math.round(from), w: Math.round(pw), h: Math.round(ph) }, { fit: "contain" });
  const low = lowY(ctx), note = sec && !short ? body(c, sec.role, sec.text, { x: EDGE + 50, y: 0, w: W - 2 * EDGE - 100, h: 200 }, { align: "center", size: square ? 48 : 42, weight: 500, color: "background" }) : null;
  const foot = cta || note ? Math.round((note?.h ?? 0) + (cta ? 130 : 0) + 60) : 0;
  return page("background", [
    shapeEl("decor", "fade", { x: 0, y: 0, w: W, h: Math.round(ctx.H * 0.7) }, "surface", { glyph: "cima", opacity: 0.75 }),
    wire({ x: EDGE - 30, y: topY(ctx) - 78, w: W - 2 * EDGE + 60, h: ctx.H }, "accent"), ...t.els, person,
    ...(foot ? [shapeEl("decor", "fade", { x: 0, y: low - foot - 220, w: W, h: ctx.H - low + foot + 220 }, "primary"), shapeEl("decor", "rect", { x: 0, y: Math.round(low - foot), w: W, h: Math.round(ctx.H - low + foot) }, "primary", { radius: 0 })] : []),
    ...(note ? [{ ...note, y: Math.round(low - (cta ? 130 : 0) - note.h) }] : []), ...go(c, W / 2 - 280, low - 92, 560),
    ...(short ? [tab(sec.role, clean(sec.text), W * 0.74, t.big.base + (square ? 58 : 50), square ? 44 : 38)] : []), strap(ctx, W / 2, topY(ctx) - 78),
  ]);
}

/** O texto no vazio de um prédio: pátio visto do chão, escada vista de cima ou passagem em arco. */
function gap(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), story = isStory(ctx), id = gapOf(c), g = GAP[id], h = (W * 16) / 9, off = Math.round((ctx.H - h) / 2), sec = under(c), cta = isCta(c), short = sec && !isCta(c) && sec.text.length <= 34, arch = id === "arco";
  const w = W * g.w, x = W * g.cx - w / 2, top = off + h * g.top, low = off + h * g.low, room = low - top;
  const t = say(c, { x, y: 0, w, h: room * (arch ? 0.36 : short || !sec ? 0.62 : 0.42) }, { lead: square ? 80 : 74, cap: 170, color: "contrast", giant: "paper", rows: 2 }), th = t.end;
  const s = sec && !short ? body(c, sec.role, sec.text, { x: x + 20, y: 0, w: w - 40, h: room * 0.46 }, { align: "center", size: square ? 42 : 36, lineHeight: 1.3 }) : null;
  const total = th + (s ? 40 + s.h : short ? 60 : 0) + (cta ? 122 : 0), y = Math.round(arch ? top + 40 : top + (room - total) / 2), art = Math.min(420, low - (y + total) - 10);
  const down = <T extends CanvasElement>(el: T): T => ({ ...el, y: Math.round(el.y + y) });
  return page("accent", [
    imageEl("decor", `/studio-resources/vaos/${id}.webp`, { x: 0, y: off, w: W, h: Math.round(h) }, { fit: "contain", tone: "tint", duoDark: "accent" }),
    ...t.els.map(down), ...(s ? [{ ...s, y: y + th + 40 }] : []),
    ...(arch && art > 180 ? [thing(nth(c), W * g.cx, low + 26 - art * 0.46, art)] : []),
    ...(short ? [tab(sec.role, clean(sec.text), W * g.cx + w * 0.16, y + th + (arch ? 44 : 40), square ? 40 : 34, { fill: "background" })] : []),
    ...go(c, W * g.cx - 230, y + total - 92, 460, "center", "background"),
    strap(ctx, W / 2, story ? 250 : 96),
  ]);
}

/** Página de foto: moldura redonda que sai pela lateral, com a foto deitada quando a história pede outro ângulo. */
function lying(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), story = isStory(ctx), top = topY(ctx), low = lowY(ctx) - (isCta(c) ? 130 : 0), sec = under(c), short = sec && !isCta(c) && sec.text.length <= 34, left = num(c) % 2 === 0, turned = ideaOf(c)?.id === "angulo";
  const x = left ? EDGE : EDGE, t = say(c, { x, y: top, w: W - 2 * EDGE, h: square ? 260 : 330 }, { align: "left", lead: square ? 96 : 88, cap: square ? 170 : 160 });
  const s = sec && !short ? body(c, sec.role, sec.text, { x: EDGE, y: 0, w: W - 2 * EDGE - (square ? 0 : 60), h: 300 }, { size: square ? 48 : 42 }) : null, sy = low - (s?.h ?? 0);
  const box = { x: left ? -80 : EDGE, y: t.end + (square ? 56 : 74), w: W - EDGE + 80, h: 0 }; box.h = (s ? sy - 56 : ctx.H - (story ? 330 : 120)) - box.y;
  const bw = 500, bx = left ? W - EDGE - bw - 60 : EDGE + 60;
  return page("surface", [
    ...t.els, shot(c, box, { radius: 84, ...(turned ? { turn: left ? 270 as const : 90 as const } : {}) }),
    ...(turned ? [shapeEl("decor", "menu-bar", { x: bx, y: box.y - 34, w: bw, h: 70 }, "primary", { glyph: "Cortar/Copiar/Girar" })] : []),
    ...(short ? [tab(sec.role, clean(sec.text), left ? W * 0.34 : W * 0.68, box.y + box.h - 6, square ? 46 : 40)] : []),
    ...(s ? [{ ...s, y: Math.round(sy) }] : []), ...go(c, EDGE, lowY(ctx) - 92, 560, "left"),
    { ...handle(ctx, story ? 200 : 74), x: EDGE, align: "left" }, pages(ctx),
  ]);
}

/** Foto na página inteira, no tom do post, com a frase no pé e um fio de cada lado. */
function full(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), story = isStory(ctx), low = lowY(ctx) - (isCta(c) ? 130 : 0), sec = under(c), short = sec && !isCta(c) && sec.text.length <= 34, right = num(c) % 2 === 0, align: Align = right ? "right" : "left";
  const s = sec && !short ? body(c, sec.role, sec.text, { x: right ? EDGE + 100 : EDGE, y: 0, w: W - 2 * EDGE - 100, h: 280 }, { size: square ? 48 : 41, align, color: "contrast" }) : null;
  const probe = say(c, { x: EDGE, y: 0, w: W - 2 * EDGE, h: square ? 330 : 380 }, { align, lead: square ? 104 : 98, cap: square ? 190 : 200, color: "contrast", giant: "contrast" }), y = low - (s ? s.h + 44 : short ? 76 : 0) - probe.end;
  const t = say(c, { x: EDGE, y, w: W - 2 * EDGE, h: square ? 330 : 380 }, { align, lead: square ? 104 : 98, cap: square ? 190 : 200, color: "contrast", giant: "contrast" });
  return page("primary", [
    shot(c, { x: 0, y: 0, w: W, h: ctx.H }), shapeEl("decor", "rect", { x: 0, y: 0, w: W, h: ctx.H }, "primary", { radius: 0, opacity: 0.26 }),
    shapeEl("decor", "fade", { x: 0, y: Math.round(ctx.H * 0.24), w: W, h: Math.round(ctx.H * 0.76) }, "primary", { opacity: 0.94 }),
    wire({ x: 44, y: story ? 180 : 44, w: W - 88, h: ctx.H - (story ? 400 : 88) }, "contrast", { opacity: 0.6 }), ...t.els,
    ...(s ? [{ ...s, y: Math.round(low - s.h) }] : []), ...(short ? [tab(sec.role, clean(sec.text), right ? W * 0.32 : W * 0.68, t.end + 44, square ? 46 : 40, { fill: "background" })] : []),
    ...go(c, right ? W - EDGE - 560 : EDGE, lowY(ctx) - 92, 560, "left", "background"), strap(ctx, right ? W * 0.28 : W * 0.72, story ? 180 : 46, right ? -4 : 4),
  ]);
}

/** Lista sem caixa: um fio por linha e o número na serifa. */
function list(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), story = isStory(ctx), top = topY(ctx), rows = rowsOf(c, 5), { serif } = facesOf(c), st = parseStyles(serif.styles), wt = st.italic[0] ?? 400;
  const t = say(c, { x: EDGE, y: top, w: W - 2 * EDGE, h: square ? 280 : 340 }, { align: "left", lead: square ? 100 : 92, cap: 170 }), y = t.end + (square ? 56 : 80), end = ctx.H - (story ? 340 : 110), each = Math.min(story ? 240 : 176, (end - y) / Math.max(1, rows.length));
  return page("background", [
    shapeEl("decor", "fade", { x: 0, y: 0, w: W, h: Math.round(ctx.H * 0.6) }, "surface", { glyph: "cima", opacity: 0.7 }), ...t.els,
    ...rows.flatMap((r, i): CanvasElement[] => {
      const ry = y + i * each, mid = ry + each / 2, el = body(c, r.role, r.label ? `*${clean(r.label.text)}:* ${r.text}` : r.text, { x: EDGE + 150, y: 0, w: W - 2 * EDGE - 150, h: each - 20 }, { size: square ? 50 : 44, lineHeight: 1.24, weight: 500, part: r.part });
      const n = line(String(i + 1), { x: EDGE, w: 120, top: mid - 50 }, { voice: { family: serif.family, styles: serif.styles, weight: wt, italic: true }, max: 150, cap: 76, color: "pop", role: "decor" });
      return [rule(EDGE, Math.round(ry), W - 2 * EDGE, "accent"), n.el, { ...el, y: Math.round(mid - el.h / 2 + 4) }];
    }), rule(EDGE, Math.round(y + rows.length * each), W - 2 * EDGE, "accent"),
    { ...handle(ctx, story ? 200 : 74), x: EDGE, align: "left" }, pages(ctx),
  ]);
}

/** Dois arcos com a mesma foto: no primeiro ela quase some, no segundo aparece inteira. */
function pair(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), story = isStory(ctx), top = topY(ctx), rows = rowsOf(c, 2), low = lowY(ctx);
  const t = say(c, { x: EDGE - 20, y: top, w: W - 2 * EDGE + 40, h: square ? 240 : 290 }, { lead: square ? 92 : 84, cap: 140 }), cw = (W - 2 * EDGE - 44) / 2, y = t.end + (square ? 50 : 64);
  const cols = rows.map((r, i) => {
    const x = EDGE + i * (cw + 44);
    const l = r.label ? body(c, r.label.role, clean(r.label.text), { x, y: 0, w: cw, h: 110 }, { size: square ? 50 : 42, weight: 700, lineHeight: 1.14, align: "center", color: i ? "pop" : "contrast" }) : null;
    return { x, l, s: body(c, r.role, r.text, { x, y: 0, w: cw, h: 260 }, { size: square ? 45 : 38, lineHeight: 1.3, align: "center", part: r.part }) };
  });
  const textH = Math.max(...cols.map(k => (k.l?.h ?? 0) + 12 + k.s.h)), lh = Math.max(...cols.map(k => k.l?.h ?? 0)), ah = Math.min(story ? 860 : 640, low - textH - 36 - y);
  return page("surface", [
    ...t.els, ...cols.flatMap((k, i): CanvasElement[] => [
      ...(i ? [wire({ x: k.x - 14, y: y - 14, w: cw + 28, h: ah + 28 }, "accent", { arch: true, radius: 14, opacity: 0.9 })] : []),
      shot(c, { x: k.x, y, w: cw, h: ah }, { mask: "arch", focusX: i ? undefined : 20, ...(i ? {} : { opacity: 0.32 }) }),
      ...(k.l ? [{ ...k.l, y: Math.round(y + ah + 36) }] : []), { ...k.s, y: Math.round(y + ah + 36 + lh + 12) },
    ]), { ...handle(ctx, story ? 200 : 74), x: EDGE, align: "left" as const }, pages(ctx),
  ]);
}

/** Quase nada: a frase no alto, um fio em pé e uma coisa só pousada no pé da página. */
function still(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), story = isStory(ctx), sec = under(c), cta = isCta(c), short = sec && !isCta(c) && sec.text.length <= 34, id = ideaOf(c), top = topY(ctx) + (story ? 60 : 30), seat = id?.id === "demora", ground = ctx.H - (story ? 420 : 210);
  const word = id?.word ?? "sem pressa", arc = { ...textEl("decor", word, { x: W / 2 - 200, y: top - 70, w: 400, h: 110 }, { size: square ? 38 : 34, weight: 500, align: "center", lineHeight: 1.3, color: "contrast" }), arc: 46 } as CanvasTextEl;
  const t = say(c, { x: EDGE - 10, y: top + 128, w: W - 2 * EDGE + 20, h: square ? 320 : 370 }, { lead: square ? 104 : 98, cap: square ? 200 : 210 });
  const s = sec && !short ? body(c, sec.role, sec.text, { x: EDGE + 60, y: t.end + 34, w: W - 2 * EDGE - 120, h: 200 }, { align: "center", size: square ? 46 : 40 }) : null;
  const from = (s ? s.y + s.h : t.end) + (cta ? 126 : 0) + (short ? 96 : 30), size = Math.min(story ? 760 : 600, (ctx.H - (story ? 330 : 70) - from) / 0.9), sw = Math.min(square ? 760 : 820, (ground + 80 - from) / TALL.sofa);
  return page("background", [
    shapeEl("decor", "fade", { x: 0, y: 0, w: W, h: Math.round(ctx.H * 0.8) }, "surface", { glyph: "cima", opacity: 0.85 }), arc, rule(W / 2 - 1, top + 34, 2, "accent", 66), ...t.els,
    ...(short ? [tab(sec.role, clean(sec.text), W * 0.68, t.end + 44, square ? 46 : 40)] : []), ...(s ? [s] : []), ...go(c, W / 2 - 280, (s ? s.y + s.h : t.end + (short ? 80 : 0)) + 34, 560),
    ...(seat
      ? [prop("sofa", W / 2 - sw / 2, ground + 60 - sw * TALL.sofa, sw, { tone: "duo", duoLight: "surface", duoDark: "primary" }), prop("relva", -30, ground - 40, W + 60, { tone: "tint", duoDark: "accent" }), shapeEl("decor", "rect", { x: 0, y: Math.min(ctx.H - 4, Math.round(ground - 60 + (W + 60) * TALL.relva)), w: W, h: 400 }, "accent", { radius: 0 })]
      : [shapeEl("decor", "rect", { x: 0, y: ctx.H - (story ? 420 : 190), w: W, h: story ? 420 : 190 }, "accent", { radius: 0 }), thing(nth(c, num(c) > 1 ? 1 : 0), W / 2, ctx.H - (story ? 330 : 70) - size * 0.46, size)]),
    { ...strap(ctx, W * 0.5, ctx.H - (story ? 280 : 56), -3), fill: "background" as const },
  ]);
}

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function meiaLayouts(): LayoutDef[] {
  return [
    { id: "mei-cabeca", family: "meia", label: "Pessoa na palavra", hint: "A cabeça cobre o pé da palavra e um fio passa por trás da pessoa", kinds: ["cover", "quote", "cta"], build: head },
    { id: "mei-vao", family: "meia", label: "Texto no vão", hint: "A frase no vazio de um pátio, de uma escada ou de um arco", kinds: ["quote", "cover", "cta", "step"], build: gap },
    { id: "mei-foto", family: "meia", label: "Foto que sai da página", hint: "Moldura redonda até a borda, com a foto em pé ou deitada", kinds: ["step", "image", "cover", "free", "quote"], build: lying },
    { id: "mei-cena", family: "meia", label: "Foto inteira", hint: "Foto no tom do post, frase no pé e um fio em volta", kinds: ["step", "cover", "quote", "image", "cta"], build: full },
    { id: "mei-lista", family: "meia", label: "Lista com fios", hint: "Um fio por linha e número em serifa", kinds: ["checklist", "free"], build: list },
    { id: "mei-par", family: "meia", label: "Dois arcos", hint: "A mesma foto apagada e inteira, com o texto embaixo", kinds: ["before_after"], build: pair },
    { id: "mei-quieta", family: "meia", label: "Uma coisa só", hint: "Frase no alto, fio em pé e um objeto no pé da página", kinds: ["cta", "cover", "quote", "free"], build: still },
  ];
}
