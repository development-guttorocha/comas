import {
  imageEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { cutSrc, wholeCutSrc } from "./cutouts";
import { rowsOf, under } from "./ensaioLayouts";
import { breakLines, closing, foot, giantOf, head, nth, page, read, setOf } from "./entreLayouts";
import { measuredWidth } from "./fontMetrics";
import { illoElements, ILLOS, type IlloId } from "./illustrations";
import { person } from "./interfLayouts";
import { headOf, headRole } from "./mesaLayouts";
import { curvePoints, refitPath } from "./pathPoints";
import { groupStrokes, traceFor } from "./photoTrace";
import { isCta, isStory, M, rect, sign } from "./recorte";
import type { WarpKind } from "./warp";

/**
 * Voz Alta: a letra é a personagem. Ela cobre o rosto, acende em volta do corpo, anda pelo contorno da
 * pessoa ou cresce até abraçar a cabeça. Nada é imagem pronta: a frase continua texto, e forma, caminho,
 * brilho e fonte mudam no painel.
 */

/** Folga da letra gigante: passa da margem de leitura de propósito. */
const S = 72;
const objectSrc = (id: string) => `/studio-resources/objetos/${id}.webp`;

/* ------------------------------------------------------------------ letra */

type Loud = { kind?: WarpKind; amount?: number; loose?: number; color?: CanvasColor; part?: number; role?: CanvasTextEl["role"]; rotation?: number; upper?: boolean };
/** Bloco de letra que enche a caixa. */
function loud(c: SlideContent, text: string, box: Frame, o: Loud = {}): CanvasTextEl {
  return {
    ...textEl(o.role ?? headRole(c), text, { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.w), h: Math.round(box.h) }, {
      font: "display", weight: 400, upper: o.upper ?? true, align: "center", lineHeight: 1, color: o.color ?? "contrast",
      // Só vale enquanto a pessoa digita: o desenho pronto sempre enche a caixa.
      size: Math.round(Math.max(48, Math.min(190, Math.sqrt((box.w * box.h) / Math.max(4, text.length)) * 0.8))),
    }),
    warp: o.kind ?? "reto", warpAmount: o.amount ?? 60, warpEdge: 0, ...(o.loose ? { warpLoose: o.loose } : {}),
    ...(o.part !== undefined ? { part: o.part } : {}), ...(o.rotation ? { rotation: o.rotation } : {}),
  };
}
const handOf = (c: SlideContent) => setOf(c).fonts.hand ?? { family: "Covered By Your Grace", styles: "400", scale: 1.2 };
/** Largura da linha à mão, em corpos do texto (já com a escala da combinação de fontes). */
const handEm = (c: SlideContent, text: string) => { const f = handOf(c); return (measuredWidth(f.family, 400, false, text) ?? text.length * 0.42) * f.scale; };
/** Linha escrita à mão que cabe em `w`, com o centro em `cx`. */
function hand(c: SlideContent, text: string, cx: number, y: number, w: number, max: number, o: Partial<CanvasTextEl> = {}): CanvasTextEl {
  const em = handEm(c, o.upper ? text.toUpperCase() : text), size = Math.round(Math.min(max, w / Math.max(0.4, em * 1.08))), wide = Math.ceil(size * em * 1.08 + 24), h = Math.ceil(size * 1.24);
  return { ...textEl(headRole(c), text, { x: Math.round(cx - wide / 2), y: Math.round(y), w: wide, h }, { font: "hand", size, weight: 400, align: "center", lineHeight: 1.2, color: "pop" }), ...o };
}
/** Quebra em até `max` linhas sem deixar palavra curta sozinha: num cartaz ela viraria uma letra gigante. */
function loudLines(text: string, max: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  let best: string[] = [text], cost = max > 1 ? Infinity : 0;
  const walk = (from: number, rows: string[]) => {
    if (from === words.length) {
      const sizes = rows.map(l => l.length), long = Math.max(...sizes);
      const c = long + (long - Math.min(...sizes)) * 0.25 + rows.filter(l => l.replace(/[^\p{L}\d]/gu, "").length < 3).length * 6 - rows.filter((l, i) => i < rows.length - 1 && /[.,?!:]$/.test(l)).length * 1.5;
      if (c < cost) { cost = c; best = rows; }
      return;
    }
    if (rows.length === max) return;
    for (let to = from + 1; to <= words.length; to++) walk(to, [...rows, words.slice(from, to).join(" ")]);
  };
  if (max > 1 && words.length > 1 && words.length < 16) walk(0, []);
  return best;
}
/** Altura natural de uma linha que enche `w` sem ficar espremida nem esticada demais. */
const tallOf = (text: string, w: number, low: number, high: number) => Math.max(low, Math.min(high, w / Math.max(1.6, text.length * 0.6)));

/* ------------------------------------------------------------------ contorno da pessoa */

type Pt = [number, number];
/** A volta de fora do recorte, já em pontos da página. */
function outlineOf(img: CanvasImageEl): Pt[] {
  const t = traceFor(img.src);
  if (!t) {
    // Foto sem contorno medido (enviada pela pessoa): um busto médio, para o texto dar a volta mesmo assim.
    const half = [[0, 0.02], [0.13, 0.06], [0.18, 0.16], [0.17, 0.28], [0.2, 0.36], [0.36, 0.44], [0.42, 0.6], [0.44, 1]] as const;
    return half.flatMap(([dx, y]): Pt[] => [[img.x + (0.5 - dx) * img.w, img.y + y * img.h], [img.x + (0.5 + dx) * img.w, img.y + y * img.h]]);
  }
  const pts = groupStrokes(t.groups.at(-1)!).flat();
  return pts.map((p): Pt => [img.x + (p.x / 1000) * img.w, img.y + (p.y / 1000) * img.h]);
}
/** De onde a onde o corpo vai numa altura da página. */
function bodyAt(line: readonly Pt[], y0: number, y1: number): [number, number] | null {
  const xs = line.filter(([, y]) => y >= y0 - 20 && y <= y1 + 20).map(p => p[0]);
  return xs.length > 1 ? [Math.min(...xs), Math.max(...xs)] : null;
}
/**
 * O caminho do texto: sobe pelo lado esquerdo do corpo, passa por cima da cabeça e desce pelo direito,
 * afastado `gap` do contorno. `floor` é a altura em que o texto começa e termina.
 */
function around(line: readonly Pt[], gap: number, floor: number): Pt[] {
  const top = Math.min(...line.map(p => p[1])), rows = 11, step = (floor - top) / rows;
  const left: Pt[] = [], right: Pt[] = [];
  for (let i = 0; i <= rows; i++) {
    const y = top + i * step, at = bodyAt(line, y - step * 0.7, y + step * 0.7);
    if (!at) continue;
    left.push([at[0] - gap, y]); right.push([at[1] + gap, y]);
  }
  // Dobra funda (entre o braço e a cintura) prende a letra: a linha só anda pela parte de fora.
  const ease = (pts: Pt[], out: 1 | -1) => pts.map(([x, y], i): Pt => {
    const a = pts[Math.max(0, i - 1)]![0], b = pts[Math.min(pts.length - 1, i + 1)]![0], mid = (a + b + x) / 3;
    return [out > 0 ? Math.max(x, mid) : Math.min(x, mid), y];
  });
  // De cima para baixo o caminho só abre: na cintura ele não volta para dentro do corpo.
  const open = (pts: Pt[], out: 1 | -1) => { let far = -Infinity; return pts.map(([x, y]): Pt => { far = Math.max(far, x * out); return [far * out, y]; }); };
  const l = ease(ease(ease(open(left, -1), -1), -1), -1), r = ease(ease(ease(open(right, 1), 1), 1), 1);
  const headX = line.filter(p => p[1] < top + step * 0.8).reduce((a, p, _, all) => a + p[0] / all.length, 0);
  return [...l.slice(1).reverse(), [headX, top - gap], ...r.slice(1)];
}

/* ------------------------------------------------------------------ peças */

const thing = (id: string, cx: number, cy: number, size: number, rotation = 0): CanvasImageEl =>
  imageEl("decor", objectSrc(id), { x: Math.round(cx - size / 2), y: Math.round(cy - size / 2), w: Math.round(size), h: Math.round(size) }, { fit: "contain", rotation });
/** Metades da frase, uma em cima e outra embaixo do que está no meio. */
function halves(text: string): [string, string] {
  const stop = /^(.{3,}?[.?!:,]) (.{3,})$/.exec(text);
  if (stop && Math.max(stop[1]!.length, stop[2]!.length) < text.length * 0.68) return [stop[1]!, stop[2]!];
  const [a, b] = breakLines(text, 2);
  return [a!, b ?? ""];
}

const INK: CanvasColor = "#171310";
/** O desenho de cada história sai da combinação de fontes dela; página solta usa o microfone. */
const DRAWN: Record<string, IlloId> = {
  megafone: "berro", giz_neon: "lampada", chiclete_voz: "berrante", vitrine_voz: "megafone", radio_voz: "microfone", recado_voz: "despertador", cursiva_voz: "coroa", muro_voz: "tenis",
};
const drawnOf = (c: SlideContent): IlloId => DRAWN[c.typeSet ?? ""] ?? "microfone";
function drawing(id: IlloId, cx: number, cy: number, size: number, main: CanvasColor, soft: CanvasColor, rotation = 0): CanvasElement[] {
  const w = Math.min(size, size / ILLOS[id].tall);
  return illoElements(id, { x: cx - w / 2, y: cy - (w * ILLOS[id].tall) / 2, w }, { colors: { main, soft, ink: INK, light: "#FFFFFF" }, rotation, bold: Math.max(0.9, Math.min(1.5, 420 / w)), groupId: `voz-${id}` });
}

/* ------------------------------------------------------------------ páginas */

/** A frase cobre o rosto: bloco, linha à mão, bloco. */
function face(c: SlideContent, ctx: LayoutCtx) {
  const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05;
  const p = person(c, { x: 0, y: 0, w: ctx.W, h: ctx.H }, ctx.H * (story ? 0.66 : square ? 0.76 : 0.74), story ? 1130 : square ? 860 : 900, true);
  const text = headOf(c), lines = loudLines(text, text.split(/\s+/).length < 3 ? 2 : 3), w = 860, x = (ctx.W - w) / 2;
  const mid = lines.length > 2 ? 1 : lines.length === 2 && lines[0]!.length <= lines[1]!.length ? 0 : lines.length === 2 ? 1 : -1;
  const handSize = (l: string) => Math.min(230, w / (handEm(c, l.toUpperCase()) * 1.08));
  const tall = lines.map((l, i) => (i === mid ? handSize(l) * 0.86 : tallOf(l, w, 130, square ? 190 : 260)));
  const total = tall.reduce((a, b) => a + b, 0) + (lines.length - 1) * 14;
  // O bloco cai entre a testa e a boca; o apoio e a assinatura ficam no pé.
  const s = closing(c, { x: M, y: foot(ctx) + (story ? 0 : 12), w: 640, h: 150 }, { up: true, size: 38, weight: 500, color: "paper", pill: "accent" });
  let y = Math.min(s.top - 40 - total, p.at.cy + (p.at.chin - p.at.top) * 0.08 - total / 2);
  const els = lines.map((l, i): CanvasTextEl => {
    const h = tall[i]!, at = y;
    y += h + 14;
    if (i !== mid) return loud(c, l, { x, y: at, w, h }, { part: i, color: "pop" });
    const el = hand(c, l, ctx.W / 2, 0, w, 230, { part: i, rotation: -1.5, upper: true });
    return { ...el, y: Math.round(at + h / 2 - el.h / 2) };
  });
  return page("primary", [
    rect({ x: 0, y: 0, w: ctx.W, h: ctx.H }, "background", { radius: 0, opacity: 0.42 }), p.img, rect({ x: 0, y: 0, w: ctx.W, h: ctx.H }, "primary", { radius: 0, opacity: 0.24 }), night(ctx, story ? 820 : 460), ...els, ...s.els, ...sign(ctx, { color: "paper" }),
  ]);
}
const night = (ctx: LayoutCtx, h: number): CanvasElement => ({ ...rect({ x: 0, y: ctx.H - h, w: ctx.W, h }, "primary"), shape: "fade" }) as CanvasElement;

/** Pessoa inteira, em preto e branco, do pé da página até `top`. */
function body(c: SlideContent, ctx: LayoutCtx, top: number, max: number, cx = ctx.W / 2): CanvasImageEl {
  const src = wholeCutSrc(c), r = traceFor(src)?.r ?? 0.7, w = Math.round(Math.min(max, (ctx.H - top) * r)), h = Math.round(w / r);
  return imageEl("image", src, { x: Math.round(cx - w / 2), y: ctx.H - h + 4, w, h }, { fit: "contain", focusY: 100, tone: "bw" });
}

/** Palavras acesas empilhadas no corpo: cada linha tem a largura da pessoa naquela altura. */
function neon(c: SlideContent, ctx: LayoutCtx) {
  const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05, bottom = foot(ctx);
  const img = body(c, ctx, story ? 420 : square ? 90 : 170, story ? 1000 : square ? 900 : 800), line = outlineOf(img);
  const s = closing(c, { x: M, y: bottom + 8, w: 560, h: 150 }, { up: true, size: 38, color: "paper", pill: "accent" });
  const words = headOf(c).split(/\s+/).filter(Boolean), rows = loudLines(words.join(" "), Math.min(story ? 6 : 5, Math.max(2, Math.ceil(words.length / 1.7))));
  const from = img.y + (story ? 40 : 10), to = s.top - 40, step = (to - from) / rows.length;
  const key = giantOf(headOf(c)).giant;
  const els = rows.map((r, i): CanvasTextEl => {
    const y = from + i * step, at = bodyAt(line, y, y + step) ?? [ctx.W * 0.25, ctx.W * 0.75];
    const cx = Math.max(330, Math.min(ctx.W - 330, (at[0] + at[1]) / 2 + (i % 2 ? 26 : -18)));
    const room = Math.min(2 * Math.min(cx - 56, ctx.W - 56 - cx), Math.max(560, (at[1] - at[0]) * 1.24));
    const el = hand(c, r, cx, 0, room, step * 1.02, { part: i, rotation: i % 2 ? 2 : -3, glow: 46, color: i === 0 && !r.includes(key) ? "paper" : "pop", upper: true });
    return { ...el, y: Math.round(y + (step - el.h) / 2) };
  });
  const cxs = (Math.min(...line.map(p => p[0]), ctx.W * 0.3) + Math.max(...line.map(p => p[0]), ctx.W * 0.7)) / 2;
  return page("primary", [
    { ...rect({ x: Math.round(cxs - 620), y: Math.round(img.y - 260), w: 1240, h: 1240 }, "surface", { opacity: 0.26 }), shape: "blob" } as CanvasElement,
    // Luz apagada: a letra acesa se lê mesmo por cima de roupa clara.
    img, rect({ x: 0, y: 0, w: ctx.W, h: ctx.H }, "primary", { radius: 0, opacity: 0.38 }), night(ctx, story ? 760 : 520), ...els, ...s.els, ...sign(ctx, { color: "paper" }),
  ]);
}

/** O texto de apoio anda em volta da pessoa; a frase fica no pé. */
function outline(c: SlideContent, ctx: LayoutCtx) {
  const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05, cta = isCta(c);
  const img = body(c, ctx, story ? 400 : square ? 150 : 170, story ? 820 : square ? 860 : 740), line = outlineOf(img);
  const text = headOf(c), bottom = foot(ctx);
  const lines = loudLines(text, text.length > 12 ? 2 : 1), w = ctx.W - 2 * S;
  const go = cta ? closing(c, { x: M, y: bottom + 20, w: 560, h: 92 }, { up: true, size: 38, color: "paper", pill: "accent" }).els.slice(-1) : [];
  const low = go.length ? go[0]!.y - 40 : bottom + 16;
  const tall = lines.map(l => tallOf(l, w, 96, story ? 250 : 190)), total = tall.reduce((a, b) => a + b, 0) + (lines.length - 1) * 20;
  let y = low - total;
  const title = lines.map((l, i) => { const at = y; y += tall[i]! + 20; return loud(c, l, { x: S, y: at, w, h: tall[i]! }, { part: i, color: "paper" }); });
  const loop: CanvasElement[] = [];
  const second = under(c), phrase = second?.text || c.eyebrow || text;
  {
    const pts = around(line, 40, low - total - 46).map(([x, py]) => ({ x: Math.max(50, Math.min(ctx.W - 50, x)), y: Math.max(56, py) }));
    const role = second?.role ?? "decor";
    const base = textEl(role, phrase, { x: 0, y: 0, w: 1000, h: 1000 }, { font: "hand", size: 88, weight: 400, color: "pop", lineHeight: 1, align: "center", upper: true });
    const { d, ...box } = refitPath({ id: "x", type: "path", role: "decor", x: 0, y: 0, w: 1000, h: 1000, d: "", color: "pop", strokeWidth: 0, rotation: 0, opacity: 1 }, [pts]);
    // Frase curta cresce até encher o caminho; a comprida encolhe sozinha.
    const run = curvePoints(pts, 1, 1, 8).reduce((a, p, i, all) => a + (i ? Math.hypot(p[0] - all[i - 1]![0], p[1] - all[i - 1]![1]) : 0), 0);
    const size = Math.max(40, Math.min(112, Math.floor((run / handEm(c, phrase.toUpperCase())) * 0.98)));
    loop.push({ ...base, ...box, size, follow: d, spread: true } as CanvasTextEl);
  }
  return page("primary", [img, night(ctx, story ? 1000 : 620), ...loop, ...title, ...go, ...sign(ctx, { color: "paper" })]);
}

/** Letra gorda que abraça a cabeça: metade em cima, metade embaixo. */
function hug(c: SlideContent, ctx: LayoutCtx, object = false) {
  const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05, [a, b] = halves(headOf(c));
  const s = closing(c, { x: (ctx.W - 740) / 2, y: foot(ctx) + (story ? 0 : 16), w: 740, h: isCta(c) ? 240 : 110 }, { up: true, size: 39, color: "contrast", align: "center", pill: "primary" });
  const top = story ? 230 : 64, end = s.top - (s.els.length ? 40 : 0), high = end - top, w = ctx.W - 2 * 54;
  const h1 = high * (b ? 0.47 : 0.56), h2 = b ? high * (object ? 0.47 : 0.3) : 0;
  const up = loud(c, a, { x: 54, y: top, w, h: h1 }, { kind: "abraco", amount: 72, part: 0 });
  const down = b ? [loud(c, b, { x: 54, y: end - h2, w, h: h2 }, { kind: object ? "abraco" : "reto", amount: object ? -72 : 0, part: 1 })] : [];
  if (object) {
    const d = Math.min(square ? 430 : 560, high * 0.52), cy = top + high * (b ? 0.5 : 0.7);
    return page("accentSoft", [up, ...down, thing(nth(c), ctx.W / 2, cy, d, -6), ...s.els, ...sign(ctx)]);
  }
  // A pessoa fica atrás de uma faixa de cor, como atrás de um balcão: a segunda metade da frase não cai na roupa.
  const line = Math.round(b ? end - h2 - 34 : end - 20);
  const chin = line - (story ? 90 : square ? 20 : 44);
  // A cabeça entra no vão da letra, sem cobrir a segunda linha.
  const p = person(c, { x: 0, y: 0, w: ctx.W, h: ctx.H }, chin, Math.min(story ? 620 : 480, chin - top - h1 * (a.length > 11 ? 0.62 : 0.55)), true);
  return page("background", [up, p.img, rect({ x: 0, y: line, w: ctx.W, h: ctx.H - line }, "accent", { radius: 0 }), ...down, ...s.els, ...sign(ctx)]);
}

/** A frase em arco por cima de um desenho grande. */
function sketch(c: SlideContent, ctx: LayoutCtx) {
  const story = isStory(ctx), s = closing(c, { x: (ctx.W - 700) / 2, y: foot(ctx) + (story ? 0 : 14), w: 700, h: isCta(c) ? 240 : 110 }, { up: true, size: 40, color: "contrast", align: "center", pill: "primary" });
  const top = story ? 240 : 76, end = s.top - 44, high = end - top, w = ctx.W - 2 * S, text = headOf(c);
  const h = Math.min(high * 0.56, text.length > 18 ? 560 : 430), size = Math.min(story ? 760 : 620, high - h * 0.66);
  return page("accent", [
    loud(c, text, { x: S, y: top, w, h }, { kind: "abraco", amount: 60 }),
    ...drawing(drawnOf(c), ctx.W / 2, end - size / 2, size, "accentSoft", "surface", -5), ...s.els, ...sign(ctx),
  ]);
}

/** Cartão de cor com a palavra enorme por cima da pessoa e os textos pequenos de interface. */
function giant(c: SlideContent, ctx: LayoutCtx, object = false) {
  const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05, cta = isCta(c);
  const card: Frame = story ? { x: 44, y: 210, w: ctx.W - 88, h: ctx.H - 210 - 300 } : { x: 44, y: 44, w: ctx.W - 88, h: ctx.H - 88 };
  const { lead, giant: word, tail } = giantOf(headOf(c)), rest = [lead, tail].filter(Boolean);
  const x = card.x + 60, w = card.w - 120, big = word.replace(/[.,:;]$/, "");
  const small = (t: string, part: number, y: number) => ({ ...textEl(headRole(c), t, { x, y, w, h: 64 }, { font: "sans", size: Math.min(46, Math.floor(w / (t.length * 0.52))), weight: 600, lineHeight: 1.2, letterSpacing: -0.02, color: "contrast" }), part });
  let y = card.y + 54;
  const heads: CanvasTextEl[] = [];
  if (lead) { heads.push(small(lead, 0, y)); y += 78; }
  const h = tallOf(big, w, 210, story ? 470 : square ? 310 : 400);
  heads.push(loud(c, big, { x: x - 14, y, w: w + 28, h }, { kind: "torto", amount: 16, loose: 34, part: lead ? 1 : 0, color: "pop", upper: false }));
  y += h + 20;
  if (tail) { heads.push(small(tail, rest.length, y)); y += 70; }
  const low = card.y + card.h - (story ? 70 : 112);
  // Com a pessoa no pé direito, o número da página sobe para cima da assinatura.
  const chromeRow: CanvasElement[] = story ? sign(ctx, { color: "paper" }) : sign(ctx).map((el, i) => (el.type !== "text" ? el : !i ? { ...el, x } : object ? { ...el, x: card.x + card.w - 60 - el.w } : { ...el, x, y: el.y - 44, align: "left" }));
  if (object) {
    const s = closing(c, { x, y: low - (story ? 0 : 6), w: 760, h: 150 }, { up: true, size: 40, weight: 500, lineHeight: 1.28, color: "contrast", pill: "accentSoft" });
    const room = s.top - 24 - y, d = Math.min(700, room);
    return page("primary", [rect(card, "accent", { radius: 44 }), thing(nth(c), card.x + card.w - d * 0.47 - 30, y + room / 2, d, 8), ...heads, ...s.els, ...chromeRow]);
  }
  // A cabeça começa atrás da palavra e o corpo vai até o pé do cartão; o que passa da lateral é cortado com ele.
  const src = cutSrc(c), r = traceFor(src)?.r ?? 0.75, from = y - (tail ? 110 : 60), tall = card.y + card.h - from, full = tall * r;
  const left = Math.max(card.x + card.w - full * 0.84, card.x + card.w * 0.3), wide = Math.min(full, card.x + card.w - left);
  const img = imageEl("image", src, { x: Math.round(left), y: Math.round(from), w: Math.round(wide), h: Math.round(tall) }, { focusX: 0, focusY: 0, radius: 0 });
  const s = closing(c, { x, y: y + 24, w: Math.max(300, Math.round(left - x + full * 0.1)), h: cta ? 420 : 330 }, { size: 37, weight: 600, lineHeight: 1.28, color: "contrast", pill: "accentSoft" });
  return page("primary", [rect(card, "accent", { radius: 44 }), img, ...heads, ...s.els, ...chromeRow]);
}

/** Só letra: a frase enche a página, cada linha com um tamanho. */
function wall(c: SlideContent, ctx: LayoutCtx) {
  const s = closing(c, { x: M, y: foot(ctx) + 10, w: 700, h: 190 }, { up: true, size: 41, color: "contrast", pill: "primary" });
  const top = isStory(ctx) ? 250 : 84, text = headOf(c), w = ctx.W - 2 * S;
  // A quebra que mais se aproxima da altura livre, sem espremer nem esticar a letra.
  const room = s.top - 56 - top;
  const natural = (rows: string[]) => rows.reduce((a, l) => a + tallOf(l, w, 110, 420) + 22, 0);
  const lines = [2, 3, 4, 5].map(n => loudLines(text, n)).reduce((a, b) => (Math.abs(Math.log(natural(b) / room)) < Math.abs(Math.log(natural(a) / room)) - 0.02 ? b : a));
  const want = lines.map(l => tallOf(l, w, 110, 420)), k = Math.min(1.7, (room - (lines.length - 1) * 22) / want.reduce((a, b) => a + b, 0));
  let y = top;
  const els = lines.map((l, i) => { const h = want[i]! * k, at = y; y += h + 22; return loud(c, l, { x: S, y: at, w, h }, { part: i, color: "contrast" }); });
  return page("accent", [...els, ...s.els, ...sign(ctx)]);
}

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function vozLayouts(): LayoutDef[] {
  return [
    { id: "voz-rosto", family: "voz", label: "Letra no rosto", hint: "Bloco pesado, linha à mão e bloco pesado por cima do retrato em preto e branco", kinds: ["cover", "quote", "image", "cta"], build: face },
    { id: "voz-neon", family: "voz", label: "Palavras acesas", hint: "Palavras à mão com brilho neon, uma por altura do corpo", kinds: ["cover", "quote", "image", "cta", "step"], build: neon },
    { id: "voz-volta", family: "voz", label: "Texto no contorno", hint: "O texto anda pelo contorno da pessoa e a frase fica no pé", kinds: ["cover", "quote", "image", "step", "cta"], build: outline },
    { id: "voz-abraco", family: "voz", label: "Letra que abraça", hint: "Letra gorda que cresce em volta da cabeça", kinds: ["cover", "quote", "image", "cta"], build: (c, ctx) => hug(c, ctx) },
    { id: "voz-abraca", family: "voz", label: "Abraço no objeto", hint: "A frase em letra gorda em volta do objeto do nicho", kinds: ["step", "quote", "free"], build: (c, ctx) => hug(c, ctx, true) },
    { id: "voz-desenho", family: "voz", label: "Frase e desenho", hint: "A frase em arco por cima de um desenho grande, editável por partes", kinds: ["step", "quote", "cta", "free"], build: sketch },
    { id: "voz-gigante", family: "voz", label: "Palavra gigante", hint: "Uma palavra enorme passa por cima da pessoa, num cartão de cor", kinds: ["cover", "quote", "image", "cta"], build: (c, ctx) => giant(c, ctx) },
    { id: "voz-tela", family: "voz", label: "Palavra e objeto", hint: "Cartão de cor com a palavra enorme e o objeto do nicho", kinds: ["step", "quote", "free"], build: (c, ctx) => giant(c, ctx, true) },
    { id: "voz-parede", family: "voz", label: "Parede de letra", hint: "A frase enche a página, uma linha de cada tamanho", kinds: ["step", "quote", "cover", "cta", "free"], build: wall },
    {
      id: "voz-lista", family: "voz", label: "Lista em voz alta", hint: "Título em bloco e itens com número à mão", kinds: ["checklist", "free"],
      build: (c, ctx) => {
        const top = isStory(ctx) ? 250 : 92, bottom = foot(ctx) + 6, rows = rowsOf(c, 5), w = ctx.W - 2 * S, lines = loudLines(headOf(c), headOf(c).length > 12 ? 2 : 1);
        let y = top;
        const t = lines.map((l, i) => { const h = tallOf(l, w, 90, lines.length > 1 ? 150 : 210), at = y; y += h + 18; return loud(c, l, { x: S, y: at, w, h }, { part: i, color: "pop" }); });
        const from = y + 44, high = Math.min(200, (bottom - from) / Math.max(1, rows.length));
        return page("primary", [
          ...t,
          ...rows.flatMap((r, i): CanvasElement[] => {
            const at = from + i * high, text = r.label ? `${r.label.text}: ${r.text}` : r.text;
            const el = read(c, r.role, text, { x: S + 150, y: 0, w: w - 150, h: high - 22 }, { size: 45, weight: 500, part: r.part, lineHeight: 1.2, color: "paper" });
            const n = hand(c, String(i + 1), S + 56, 0, 110, 118, { role: "decor", rotation: i % 2 ? 5 : -6, glow: 34 });
            return [rect({ x: S, y: Math.round(at), w, h: 3 }, "paper", { radius: 0, opacity: 0.28 }), { ...n, y: Math.round(at + (high - n.h) / 2) }, { ...el, y: Math.round(at + (high - el.h) / 2) }];
          }),
          ...sign(ctx, { color: "paper" }),
        ]);
      },
    },
    {
      id: "voz-dois", family: "voz", label: "Baixo e alto", hint: "Um lado fala baixo, em letra fina; o outro fala alto, em bloco", kinds: ["before_after"],
      build: (c, ctx) => {
        const rows = rowsOf(c, 2), cutAt = Math.round(ctx.H * (isStory(ctx) ? 0.42 : 0.39)), w = ctx.W - 2 * M, top = head(ctx) - 10;
        const t = { ...textEl(headRole(c), headOf(c), { x: M, y: top, w, h: 60 }, { font: "sans", size: 40, weight: 700, lineHeight: 1.2, letterSpacing: -0.02, color: "contrast" }) };
        const [a, b] = rows, y1 = top + 110;
        const la = a?.label ? hand(c, a.label.text, 0, y1, w * 0.7, 120, { role: a.label.role, color: "contrast", align: "left", rotation: -2 }) : null;
        const ya = la ? y1 + la.h + 14 : y1;
        const lb = b?.label ? loud(c, b.label.text, { x: S, y: cutAt + 64, w: ctx.W - 2 * S, h: tallOf(b.label.text, ctx.W - 2 * S, 210, isStory(ctx) ? 420 : 340) }, { role: b.label.role, color: "contrast" }) : null;
        const yb = lb ? lb.y + lb.h + 36 : cutAt + 70;
        return page("background", [
          rect({ x: 0, y: cutAt, w: ctx.W, h: ctx.H - cutAt }, "accent", { radius: 0 }), t,
          ...(la ? [{ ...la, x: M - 8 }] : []),
          ...(a ? [read(c, a.role, a.text, { x: M, y: ya, w: w - 120, h: cutAt - ya - 30 }, { size: 44, part: a.part, color: "contrast" })] : []),
          ...(lb ? [lb] : []), ...(b ? [read(c, b.role, b.text, { x: M, y: yb, w, h: foot(ctx) + 10 - yb }, { size: 62, weight: 600, part: b.part, lineHeight: 1.24, color: "contrast" })] : []),
          ...(ctx.H - 150 - yb > 280 ? drawing(drawnOf(c), ctx.W - M - 110, ctx.H - (isStory(ctx) ? 480 : 236), isStory(ctx) ? 340 : 216, "accentSoft", "surface", 8) : []),
          ...sign(ctx),
        ]);
      },
    },
  ];
}
