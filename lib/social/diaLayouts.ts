import frentes from "@/content/social/frentes.json";
import {
  imageEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { cutSrc, isCutAtSide, sceneSrc } from "./cutouts";
import { rowsOf, under } from "./ensaioLayouts";
import { closing, foot, giantOf, head, line, nth, page, read, setOf, type Line } from "./entreLayouts";
import { lineMetrics, measuredWidth } from "./fontMetrics";
import { headOf, headRole } from "./mesaLayouts";
import { frontSrc, traceFor } from "./photoTrace";
import { isCta, isStory, M, rect } from "./recorte";

/**
 * Dia Bom: um momento comum, uma palavra enorme que passa por trás de quem está na foto, o começo da frase
 * em cursiva por cima e emojis 3D em volta. Foto, recorte da frente, letra e emoji são peças separadas.
 */

/** Folga da palavra em bloco: passa da margem de leitura de propósito. */
const S = 68;
/** Altura da faixa de arrobas no pé. */
const BAND = 78;

/* ------------------------------------------------------------------ letra */

const blockVoice = (c: SlideContent) => { const s = setOf(c), f = s.fonts.display ?? { family: "Anton", styles: "400", scale: 1 }; return { family: f.family, styles: f.styles, weight: s.voices?.main.weight ?? 400 }; };
const scriptOf = (c: SlideContent) => setOf(c).fonts.hand ?? { family: "Pacifico", styles: "400", scale: 1 };

type Opts = { color?: CanvasColor; part?: number; align?: CanvasTextEl["align"]; role?: CanvasTextEl["role"] };
/** Linha em bloco que enche `w` até a altura `cap`; `top` é o alto da tinta. */
function block(c: SlideContent, text: string, x: number, top: number, w: number, cap: number, o: Opts = {}): Line {
  return line(text.toUpperCase(), { x, w, top }, { voice: blockVoice(c), max: 900, cap, align: o.align ?? "center", color: o.color ?? "contrast", track: -0.012, part: o.part, role: o.role ?? headRole(c) });
}
/** Altura da maiúscula de uma linha em bloco que enche `w`. */
const capFor = (c: SlideContent, text: string, w: number, max: number) => { const v = blockVoice(c); return Math.min(max, (w / (measuredWidth(v.family, v.weight, false, text.toUpperCase(), -0.012) ?? text.length * 0.45)) * lineMetrics(v.family, v.weight, false).cap); };
/** Linha em cursiva com o centro em `cx` e a linha de base em `base`. */
function cursive(c: SlideContent, text: string, cx: number, base: number, w: number, max: number, o: Partial<CanvasTextEl> = {}): CanvasTextEl {
  const f = scriptOf(c), em = measuredWidth(f.family, 400, false, text) ?? text.length * 0.45, size = Math.round(Math.min(max * f.scale, w / (em * 1.04)));
  const m = lineMetrics(f.family, 400, false), wide = Math.ceil(em * size * 1.04 + 24), h = Math.ceil(size * 1.5);
  return {
    ...textEl(headRole(c), text, { x: Math.round(cx - wide / 2), y: Math.round(base - h / 2 - ((m.asc - m.desc) / 2) * size), w: wide, h }, { font: "hand", size, weight: 400, align: "center", lineHeight: 1.5, color: "accent" }),
    webFont: f.family, webFontStyles: "400", measured: true, letterSpacing: 0, rotation: -4, ...o,
  };
}
const cap1 = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

type TitleColors = { block: CanvasColor; script: CanvasColor; text: CanvasColor };
type Title = { word: CanvasTextEl; over: CanvasTextEl[]; top: number; peak: number; dodge: number; base: number; end: number };
/**
 * A frase em volta da palavra: começo em cursiva por cima dela, a palavra em bloco e o resto logo abaixo.
 * `base` é o pé da palavra. Começo comprido demais para a cursiva vai em letra de texto.
 */
function title(c: SlideContent, o: { base: number; minTop: number; w: number; x: number; cap: number; colors: TitleColors; tail?: { x: number; y: number; w: number; h: number } }): Title {
  const { lead, giant, tail } = giantOf(headOf(c)), big = giant.replace(/[.,:;]$/, "");
  const long = lead.length > 20, leadH = !lead ? 0 : long ? 150 : 128;
  // Acento de maiúscula sobe acima da palavra: a cursiva dá lugar a ele.
  const accent = /[ÁÀÂÃÉÊÍÓÔÕÚ]/i.test(big) && lead ? 0.17 : 0;
  const cap = Math.max(110, Math.min(capFor(c, big, o.w, o.cap), (o.base - o.minTop - leadH) / (1 + accent))), rise = Math.round(cap * accent);
  const top = Math.round(o.base - cap);
  const word = block(c, big, o.x, top, o.w, cap, { color: o.colors.block, part: lead ? 1 : 0 });
  const over: CanvasTextEl[] = [];
  if (lead) {
    if (long) { const el = read(c, headRole(c), lead, { x: o.x + 8, y: 0, w: o.w - 16, h: 130 }, { size: 46, weight: 700, lineHeight: 1.14, letterSpacing: -0.02, color: o.colors.text, part: 0 }); over.push({ ...el, y: Math.max(o.minTop, top - el.h - 16) }); }
    // A cursiva encosta no alto da palavra, como escrita por cima.
    else over.push(cursive(c, cap1(lead), o.x + o.w * (lead.length < 8 ? 0.34 : 0.4), top + 6 - rise, o.w * 0.72, 172, { color: o.colors.script, part: 0 }));
  }
  let end = o.base;
  if (tail && o.tail) {
    const t = o.tail, el = read(c, headRole(c), tail, t, { size: 58, weight: 700, lineHeight: 1.1, letterSpacing: -0.025, color: o.colors.text, part: lead ? 2 : 1 });
    over.push(el); end = el.y + el.h;
  }
  // O emoji do canto desvia do acento da última letra: sobe com a cursiva ou, sem ela, anda para o lado.
  const high = /[ÁÀÂÃÉÊÍÓÔÕÚ].?$/i.test(big), peak = high && lead ? top - Math.round(cap * 0.24) : top, dodge = high && !lead ? 250 : 0;
  return { word: word.el, over, top, peak, dodge, base: o.base, end };
}

/* ------------------------------------------------------------------ peças */

/** Altura dividida pela largura de cada emoji de `public/studio-resources/figurinhas`. */
const EMOJI = { olhos: 0.68, flor: 1.01, brilhos: 1.04, estrela: 1.01, fogo: 1.57, raio: 1.62, cereja: 1.05, laco: 0.75, sacola: 1.55, gelado: 2.07, croissant: 0.69, globo: 1.13, selo: 1.03, sino: 1.25 } as const;
type Emoji = keyof typeof EMOJI;
/** Os três emojis de cada história, pela combinação de fontes dela. */
const SET: Record<string, readonly [Emoji, Emoji, Emoji]> = {
  padaria: ["croissant", "brilhos", "olhos"], calcada: ["estrela", "raio", "sacola"], varanda: ["flor", "brilhos", "sino"], domingo_cedo: ["selo", "estrela", "raio"],
  maresia: ["gelado", "brilhos", "flor"], vitrola_pop: ["globo", "cereja", "fogo"], banca: ["olhos", "sino", "raio"], camarim: ["laco", "flor", "brilhos"],
};
const emojisOf = (c: SlideContent) => SET[c.typeSet ?? ""] ?? SET.padaria!;
function emoji(id: Emoji, cx: number, cy: number, size: number, rotation = 0): CanvasImageEl {
  const k = EMOJI[id], w = Math.round(k > 1 ? size / Math.sqrt(k) : size), h = Math.round(w * k);
  return imageEl("decor", `/studio-resources/figurinhas/${id}.webp`, { x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w, h }, { fit: "contain", rotation });
}
/** O @ três vezes no pé, com o do meio em negrito. */
function band(ctx: LayoutCtx, fill: CanvasColor, color: CanvasColor): CanvasElement[] {
  const y = ctx.H - (isStory(ctx) ? 290 : BAND), w = 300;
  return [
    rect({ x: 0, y, w: ctx.W, h: BAND + (isStory(ctx) ? 0 : 4) }, fill, { radius: 0 }),
    ...[0, 1, 2].map(i => textEl("chrome", "{{handle}}", { x: Math.round(ctx.W * (0.19 + 0.31 * i) - w / 2), y: y + 22, w, h: 36 }, { size: 25, weight: i === 1 ? 700 : 400, align: "center", lineHeight: 1.3, letterSpacing: -0.02, color })),
  ];
}
const floorOf = (ctx: LayoutCtx) => ctx.H - (isStory(ctx) ? 290 : BAND);

/** A palavra de cada história, escrita gigante no fundo; ela começa numa página e termina na seguinte. */
const RUN: Record<string, string> = { padaria: "devagar", calcada: "lá fora", varanda: "respire", domingo_cedo: "confiança", maresia: "sem pressa", vitrola_pop: "com você", banca: "silêncio", camarim: "carinho" };
function ribbon(c: SlideContent, ctx: LayoutCtx, color: CanvasColor, splitOnly = false): CanvasElement[] {
  const f = scriptOf(c), text = RUN[c.typeSet ?? ""] ?? "bom dia", em = measuredWidth(f.family, 400, false, text) ?? text.length * 0.45;
  // Os passos 1 e 2 são vizinhos e dividem a palavra; fora deles ela aparece inteira, menor.
  const half = c.kind === "step" ? { "01": 1, "02": 2 }[c.step ?? ""] : undefined, story = isStory(ctx), square = ctx.H <= ctx.W * 1.05;
  // Com objeto e texto no pé, a palavra inteira atrapalha a leitura: ali só entra a metade.
  if (splitOnly && !half) return [];
  const total = ctx.W * (half ? 1.72 : 0.96), size = Math.round(Math.min(half ? 620 : 460, total / em)), w = Math.ceil(em * size * 1.03), h = Math.ceil(size * 1.5);
  // A mesma altura em toda página: sem isso as metades não se encontram na emenda.
  const cy = floorOf(ctx) - (story ? 330 : square ? 170 : 200);
  const m = lineMetrics(f.family, 400, false), x = Math.round((half ? ctx.W * (half === 1 ? 1 : 0) : ctx.W / 2) - w / 2);
  const y = Math.round(cy + (m.x * size) / 2 - h / 2 - ((m.asc - m.desc) / 2) * size);
  return [{ ...textEl("decor", text, { x, y, w, h }, { font: "hand", size, weight: 400, align: "center", lineHeight: 1.5, color }), webFont: f.family, webFontStyles: "400", measured: true, letterSpacing: 0, ...(half ? { run: "dia-1" } : {}) } as CanvasTextEl];
}

/* ------------------------------------------------------------------ foto */

type Shot = { photo: CanvasImageEl; front: CanvasImageEl | null; top: number; left: number; right: number; light: boolean };
type FrontInfo = readonly [w: number, h: number, top: number, left: number, right: number, light: number];
/** Foto na caixa com o recorte da pessoa por cima, no mesmo enquadramento. `want` é a altura em que a cabeça deve cair. */
function shot(c: SlideContent, box: Frame, want: number, rise = 0): Shot {
  const src = sceneSrc(c), front = frontSrc(src);
  const [iw, ih, t, l, r, lum] = (front ? (frentes as unknown as Record<string, FrontInfo>)[/([\w-]+)\.webp$/.exec(front)![1]!]! : [960, 1200, 0.34, 0.25, 0.75, 0.4]) as FrontInfo;
  const k = Math.max(box.w / iw, box.h / ih), fw = iw * k, fh = ih * k, clamp = (v: number) => Math.max(0, Math.min(100, v));
  const slackX = fw - box.w, slackY = fh - box.h;
  const fx = slackX > 1 ? clamp((((l + r) / 2) * fw - box.w / 2) / slackX * 100) : 50, fy = slackY > 1 ? clamp(((t * fh - (want - box.y)) / slackY) * 100) : 50;
  const ox = (slackX * fx) / 100, oy = (slackY * fy) / 100;
  const photo = imageEl("image", src, box, { focusX: Math.round(fx * 10) / 10, focusY: Math.round(fy * 10) / 10, radius: 0 });
  // A pessoa pode passar do alto da moldura: a caixa da frente cresce para cima e o enquadramento acompanha.
  const up = Math.min(rise, oy), fh2 = box.h + up, slack2 = fh - fh2;
  const over = front ? imageEl("decor", front, { x: box.x, y: Math.round(box.y - up), w: box.w, h: Math.round(fh2) }, { focusX: photo.focusX, focusY: slack2 > 1 ? ((oy - up) / slack2) * 100 : 50, radius: 0 }) : null;
  return { photo, front: over, top: box.y + t * fh - oy, left: box.x + l * fw - ox, right: box.x + r * fw - ox, light: lum > 0.57 };
}
const shade = (ctx: LayoutCtx, y: number, color: CanvasColor): CanvasElement => ({ ...rect({ x: 0, y: Math.round(y), w: ctx.W, h: Math.round(ctx.H - y) }, color, { radius: 0 }), shape: "fade" }) as CanvasElement;
/** Apoio e botão no pé. */
const low = (c: SlideContent, ctx: LayoutCtx, color: CanvasColor, w = 720) => closing(c, { x: M, y: floorOf(ctx) - 56, w, h: isCta(c) ? 250 : 150 }, { up: true, size: 42, weight: 600, lineHeight: 1.24, letterSpacing: -0.02, color, pill: "accent" });

/* ------------------------------------------------------------------ páginas */

/** Foto na página inteira e a palavra entre o fundo e a pessoa. `line`: o contorno da letra volta na frente. */
function photoPage(c: SlideContent, ctx: LayoutCtx, outlined = false) {
  const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05, minTop = story ? 270 : 92, want = story ? 760 : square ? 400 : 520;
  const p = shot(c, { x: 0, y: 0, w: ctx.W, h: ctx.H }, want), w = ctx.W - 2 * S, ink: CanvasColor = "contrast", s = low(c, ctx, ink);
  const { giant, tail } = giantOf(headOf(c)), cap = capFor(c, giant.replace(/[.,:;]$/, ""), w, story ? 440 : 360);
  // A cabeça cobre só o pé da palavra; na versão com contorno ela entra mais.
  const base = Math.min(s.top - (tail ? 200 : 60), Math.max(minTop + 130 + 190, p.top + cap * (outlined ? 0.62 : 0.26)));
  const colors: TitleColors = p.light ? { block: outlined ? "accent" : "contrast", script: outlined ? "contrast" : "accent", text: "contrast" } : { block: "contrast", script: "accentSoft", text: "contrast" };
  const t = title(c, { base, minTop, w, x: S, cap: story ? 440 : 360, colors, tail: { x: M, y: s.top - 24 - 124, w: 720, h: 124 } });
  const [a, b, d] = emojisOf(c), side = p.left > ctx.W - p.right ? 1 : 0;
  return page(p.light ? "background" : "primary", [
    p.photo, { ...t.word, ...(outlined && p.front ? { frontLine: true } : {}) }, ...(p.front ? [p.front] : []), shade(ctx, s.top - (tail ? 420 : 280), p.light ? "background" : "primary"),
    ...t.over, emoji(a, ctx.W - S - 90 - t.dodge, t.peak - 92, 150, 10), emoji(b, side ? S + 60 : ctx.W - S - 60, t.base + 96, 138, -8), emoji(d, side ? ctx.W - M - 20 : ctx.W - M - 40, s.top - 6, 150, 8),
    ...s.els, ...band(ctx, p.light ? "accentSoft" : "background", "contrast"),
  ]);
}

/** Página de cor: a palavra, a pessoa recortada na frente e a cursiva gigante no fundo. */
function flat(c: SlideContent, ctx: LayoutCtx) {
  const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05, floor = floorOf(ctx), top = story ? 280 : 96, w = ctx.W - 2 * S;
  const { lead, giant } = giantOf(headOf(c)), cap = capFor(c, giant.replace(/[.,:;]$/, ""), w, story ? 420 : square ? 250 : 330), base = top + (lead ? 128 : 104) + cap;
  const src = cutSrc(c), r = traceFor(src)?.r ?? 0.75, side = isCutAtSide(src) || src.endsWith("/espelho.webp");
  // A cabeça entra no pé da palavra e o corpo vai até a faixa; quem é largo demais encosta na direita.
  const from = base - cap * 0.3, room = ctx.W - 424, h = Math.min(floor - from, Math.max(room * (side ? 1.12 : 1.06), 560) / r), iw = h * r;
  // O apoio tem a coluna da esquerda só para ele; o que não couber da pessoa sai pela lateral da página.
  const x = side ? Math.max(424, ctx.W - iw) : Math.max(424, Math.min(ctx.W - 40 - iw, ctx.W * 0.68 - iw / 2));
  const img = imageEl("image", src, { x: Math.round(x), y: Math.round(floor - h), w: Math.round(iw), h: Math.round(h) }, { fit: "contain", focusY: 100, radius: 0 });
  const free = Math.min(460, Math.round(x - M - 10));
  const t = title(c, { base, minTop: top, w, x: S, cap: story ? 420 : square ? 250 : 330, colors: { block: "contrast", script: "accent", text: "contrast" }, tail: { x: M, y: base + 44, w: free, h: 180 } });
  const s = closing(c, { x: M, y: t.end + (t.end > base ? 26 : 56), w: free, h: Math.max(150, floor - t.end - (isCta(c) ? 240 : 110)) }, { size: 38, weight: 600, lineHeight: 1.26, letterSpacing: -0.015, color: "contrast", pill: "accent" });
  const [a, b, d] = emojisOf(c);
  return page("accentSoft", [
    ...ribbon(c, ctx, "background"), t.word, img, ...t.over, ...s.els,
    emoji(b, ctx.W - S - 90 - t.dodge, t.peak - 88, 140, 9), emoji(a, S + 40, Math.min(floor - 90, Math.max(s.end + 90, floor - 150)), 140, -9), ...(story ? [emoji(d, ctx.W - 130, base + 130, 130, 6)] : []),
    ...band(ctx, "primary", "paper"),
  ]);
}

/** A palavra e o objeto do nicho na frente dela, com o apoio embaixo. */
function thingPage(c: SlideContent, ctx: LayoutCtx) {
  const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05, floor = floorOf(ctx), top = story ? 290 : 100, w = ctx.W - 2 * S;
  const { lead, giant, tail } = giantOf(headOf(c)), cap = capFor(c, giant.replace(/[.,:;]$/, ""), w, story ? 420 : square ? 240 : 340), base = top + (lead ? 128 : 104) + cap;
  const s = closing(c, { x: M, y: floor - 56, w: ctx.W - 2 * M, h: isCta(c) ? 270 : 170 }, { up: true, size: 40, weight: 500, lineHeight: 1.3, color: "contrast", pill: "accent" });
  const low2 = s.top - (tail ? 150 : 24), size = Math.min(story ? 780 : 620, (low2 - base) / 0.84), cy = low2 - size * 0.46;
  const t = title(c, { base, minTop: top, w, x: S, cap: story ? 420 : square ? 240 : 340, colors: { block: "contrast", script: "accent", text: "contrast" }, tail: { x: M, y: s.top - 140, w: ctx.W - 2 * M, h: 116 } });
  const [a, b] = emojisOf(c), id = nth(c);
  return page("background", [
    ...ribbon(c, ctx, "accentSoft", true), t.word,
    imageEl("decor", `/studio-resources/objetos/${id}.webp`, { x: Math.round(ctx.W / 2 - size / 2), y: Math.round(cy - size / 2), w: Math.round(size), h: Math.round(size) }, { fit: "contain", rotation: -5 }),
    ...t.over, emoji(a, ctx.W - S - 90 - t.dodge, t.peak - 88, 140, 10), emoji(b, S + 60, cy + size * 0.26, 134, -10), ...s.els, ...band(ctx, "accentSoft", "contrast"),
  ]);
}

/** Texto em colunas embaixo da frase, com a cursiva cortada no pé. */
function columns(c: SlideContent, ctx: LayoutCtx) {
  const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05, floor = floorOf(ctx), top = story ? 300 : 112, w = ctx.W - 2 * S;
  const { lead, giant, tail } = giantOf(headOf(c)), cap = capFor(c, giant.replace(/[.,:;]$/, ""), w, square ? 240 : 400), base = top + (lead ? 128 : 96) + cap;
  const t = title(c, { base, minTop: top, w, x: S, cap: square ? 240 : 400, colors: { block: "paper", script: "accentSoft", text: "paper" }, tail: { x: M, y: base + 40, w: ctx.W - 2 * M, h: 120 } });
  const y = t.end + (tail ? 34 : 64), room = floor - y - (isCta(c) ? 190 : 70), sec = under(c), [a, b] = emojisOf(c);
  const long = (sec?.text.length ?? 0) > 60, half = sec ? read(c, sec.role, sec.text, { x: M, y, w: long ? (ctx.W - 2 * M) * 0.44 : ctx.W - 2 * M, h: long ? room * 1.7 : room }, { size: 50, weight: 500, lineHeight: 1.28, letterSpacing: -0.01, color: "paper" }) : null;
  const body = half ? [long ? { ...half, w: ctx.W - 2 * M, h: Math.min(room, Math.ceil(half.h / 2 + half.size * 1.5)), columns: 2 } : half] : [];
  const end = body[0] ? body[0].y + body[0].h : y;
  const go = isCta(c) ? closing(c, { x: M, y: floor - 60, w: 560, h: 92 }, { up: true, color: "paper", pill: "accentSoft" }).els.slice(-1) : [];
  return page("primary", [
    ...(floor - end > 260 ? ribbon(c, ctx, "accent") : []), t.word, ...t.over, ...body, ...go,
    emoji(a, ctx.W - S - 90 - t.dodge, t.peak - 88, 146, 10), ...(floor - end > 260 ? [emoji(b, ctx.W - M - 60, floor - 120, 150, -8)] : []), ...band(ctx, "accentSoft", "contrast"),
  ]);
}

/** Foto em janela: a pessoa sai por cima da moldura e a palavra fica atrás dela. */
function windowPage(c: SlideContent, ctx: LayoutCtx) {
  const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05, floor = floorOf(ctx), top = story ? 280 : 88, w = ctx.W - 2 * S;
  const { lead, giant, tail } = giantOf(headOf(c)), capMax = story ? 380 : square ? 210 : 290, cap = capFor(c, giant.replace(/[.,:;]$/, ""), w, capMax), base = top + (lead ? 128 : 100) + cap;
  const s = closing(c, { x: M, y: floor - 44, w: ctx.W - 2 * M, h: isCta(c) ? 230 : 110 }, { up: true, size: 39, weight: 600, lineHeight: 1.24, letterSpacing: -0.015, color: "contrast", pill: "accent" });
  const cardTop = base + 34, cardEnd = s.top - (tail ? 130 : 0) - 34, rise = cap * 0.42 + 34;
  const p = shot(c, { x: S, y: Math.round(cardTop), w, h: Math.round(cardEnd - cardTop) }, cardTop - cap * 0.3, rise);
  const t = title(c, { base, minTop: top, w, x: S, cap: capMax, colors: { block: "contrast", script: "accent", text: "contrast" }, tail: { x: M, y: cardEnd + 28, w: ctx.W - 2 * M, h: 108 } });
  const [a, b, d] = emojisOf(c);
  return page("accentSoft", [
    t.word, p.photo, ...(p.front ? [p.front] : []), ...t.over,
    emoji(a, ctx.W - S - 90 - t.dodge, t.peak - 84, 136, 10), emoji(b, S + 14, cardTop + (cardEnd - cardTop) * 0.62, 140, -8), emoji(d, ctx.W - S - 16, cardEnd - 40, 146, 8), ...s.els, ...band(ctx, "background", "contrast"),
  ]);
}

/** Só letra: começo em cursiva e a palavra em bloco, que se repete até encher a página. */
function stack(c: SlideContent, ctx: LayoutCtx) {
  const story = isStory(ctx), floor = floorOf(ctx), top = story ? 290 : 108, w = ctx.W - 2 * S, { lead, giant, tail } = giantOf(headOf(c)), big = giant.replace(/[.,:;]$/, "");
  const s = closing(c, { x: M, y: floor - 60, w: 740, h: isCta(c) ? 260 : 180 }, { up: true, size: 42, weight: 600, lineHeight: 1.26, letterSpacing: -0.015, color: "contrast", pill: "primary" });
  const cap = capFor(c, big, w, 420), after = tail.length > 18 ? 150 : tail ? 170 : 0, end = s.top - 56 - after, base = top + (lead ? 128 + (/[ÁÀÂÃÉÊÍÓÔÕÚ]/i.test(big) ? cap * 0.17 : 0) : 96) + cap;
  const t = title(c, { base, minTop: top, w, x: S, cap: 420, colors: { block: "paper", script: "accentSoft", text: "paper" }, tail: tail.length > 18 ? { x: M, y: end + 24, w: ctx.W - 2 * M, h: 124 } : undefined });
  const dy = Math.round((base - t.top) * (/[ÁÀÂÃÉÊÍÓÔÕÚÇ]/i.test(big) ? 1.24 : 1.1)), n = Math.max(0, Math.min(6, Math.floor((end - base) / dy)));
  const close = tail && tail.length <= 18 ? [cursive(c, tail, ctx.W * 0.56, base + n * dy + 142 + (/Ç/i.test(big) ? cap * 0.16 : 0), w * 0.7, 172, { part: lead ? 2 : 1, color: "accentSoft" })] : [];
  const [a, b, d] = emojisOf(c), last = base + n * dy;
  return page("accent", [
    { ...t.word, ...(n ? { echo: { n, dx: 0, dy, fade: true } } : {}) }, ...t.over, ...close,
    emoji(a, ctx.W - S - 90 - t.dodge, t.peak - 88, 146, 10), ...(n > 1 ? [emoji(b, S + 30, base + dy * 0.6, 140, -9)] : []), emoji(d, ctx.W - M - 40, Math.max(last + 70, s.top + 20), 150, 8),
    ...s.els, ...band(ctx, "primary", "paper"),
  ]);
}

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function diaLayouts(): LayoutDef[] {
  return [
    { id: "dia-foto", family: "dia", label: "Palavra atrás", hint: "Foto na página inteira e a palavra passando por trás da pessoa", kinds: ["cover", "quote", "image", "cta"], build: (c, ctx) => photoPage(c, ctx) },
    { id: "dia-linha", family: "dia", label: "Contorno na frente", hint: "A palavra passa por trás da pessoa e o contorno volta na frente", kinds: ["cover", "quote", "image", "cta"], build: (c, ctx) => photoPage(c, ctx, true) },
    { id: "dia-janela", family: "dia", label: "Foto em janela", hint: "A pessoa sai por cima da moldura da foto", kinds: ["cover", "quote", "image", "cta", "step"], build: windowPage },
    { id: "dia-tela", family: "dia", label: "Pessoa na cor", hint: "Pessoa recortada, palavra por trás e cursiva que segue na próxima página", kinds: ["step", "quote", "cover", "cta"], build: flat },
    { id: "dia-objeto", family: "dia", label: "Palavra e objeto", hint: "O objeto do nicho na frente da palavra", kinds: ["step", "quote", "free", "cta"], build: thingPage },
    { id: "dia-texto", family: "dia", label: "Texto em colunas", hint: "Frase grande e texto corrido em duas colunas", kinds: ["step", "free", "quote", "cta"], build: columns },
    { id: "dia-pilha", family: "dia", label: "Frase empilhada", hint: "Só letra: bloco e cursiva enchem a página", kinds: ["quote", "step", "cover", "cta", "free"], build: stack },
    {
      id: "dia-lista", family: "dia", label: "Lista com emojis", hint: "Título com cursiva e um emoji 3D por item", kinds: ["checklist", "free"],
      build: (c, ctx) => {
        const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05, floor = floorOf(ctx), top = story ? 290 : 96, w = ctx.W - 2 * S;
        const { lead, giant, tail } = giantOf(headOf(c)), capMax = square ? 130 : 190, cap = capFor(c, giant.replace(/[.,:;]$/, ""), w, capMax), base = top + (lead ? 128 : 6) + cap;
        const t = title(c, { base, minTop: top, w, x: S, cap: capMax, colors: { block: "contrast", script: "accent", text: "contrast" }, tail: { x: M, y: base + 30, w: ctx.W - 2 * M, h: 70 } });
        const rows = rowsOf(c, 5), from = t.end + (tail ? 34 : 56), high = Math.min(story ? 230 : 206, (floor - 40 - from) / Math.max(1, rows.length));
        const set = emojisOf(c), size = Math.min(104, high * 0.72);
        return page("background", [
          t.word, ...t.over,
          ...rows.flatMap((r, i): CanvasElement[] => {
            const at = from + i * high, el = read(c, r.role, r.label ? `${r.label.text}: ${r.text}` : r.text, { x: M + 150, y: 0, w: ctx.W - 2 * M - 150, h: high - 26 }, { size: 42, weight: 600, part: r.part, lineHeight: 1.2, letterSpacing: -0.015, color: "contrast" });
            return [
              rect({ x: S, y: Math.round(at), w, h: Math.round(high - 16) }, i % 2 ? "surface" : "accentSoft", { radius: 30 }),
              emoji(set[i % 3]!, M + 54, at + (high - 16) / 2, size, i % 2 ? 6 : -6), { ...el, y: Math.round(at + (high - 16 - el.h) / 2) },
            ];
          }),
          ...band(ctx, "accentSoft", "contrast"),
        ]);
      },
    },
    {
      id: "dia-dois", family: "dia", label: "Dois jeitos", hint: "O mesmo dia de dois jeitos, um em cada metade", kinds: ["before_after"],
      build: (c, ctx) => {
        const story = isStory(ctx), rows = rowsOf(c, 2), floor = floorOf(ctx), top = story ? 280 : head(ctx) - 24, w = ctx.W - 2 * M, half = Math.round(top + 96 + (floor - top - 96) * 0.45);
        const h1 = read(c, headRole(c), headOf(c), { x: M, y: top, w, h: 96 }, { size: 40, weight: 700, lineHeight: 1.16, letterSpacing: -0.02, color: "contrast" });
        const [a, b, d] = emojisOf(c);
        const side = (r: (typeof rows)[number] | undefined, y: number, end: number, ink: CanvasColor, tone: CanvasColor, loud: boolean): CanvasElement[] => {
          if (!r) return [];
          const label = r.label ? (loud ? block(c, r.label.text, S, y, ctx.W - 2 * S, 200, { color: ink, role: r.label.role }).el : cursive(c, r.label.text, 0, y + 96, w * 0.8, 130, { role: r.label.role, color: tone, rotation: -3 })) : null;
          const from = label ? (loud ? y + capFor(c, r.label!.text, ctx.W - 2 * S, 200) + 44 : y + 160) : y;
          return [...(label ? [loud ? label : { ...label, x: M - 6 }] : []), read(c, r.role, r.text, { x: M, y: from, w: loud ? w : w - 110, h: end - from }, { size: loud ? 56 : 50, weight: loud ? 600 : 500, part: r.part, lineHeight: 1.24, letterSpacing: -0.015, color: ink })];
        };
        return page("background", [
          rect({ x: 0, y: half, w: ctx.W, h: ctx.H - half }, "accentSoft", { radius: 0 }), h1,
          ...side(rows[0], h1.y + h1.h + 50, half - 24, "contrast", "accent", false), ...side(rows[1], half + 80, floor - 30, "contrast", "accent", true),
          emoji(a, ctx.W - M - 40, half - 20, 168, 9), ...(floor - half > 520 ? [emoji(b, ctx.W - M - 50, floor - 100, 140, -8)] : []), ...(story ? [emoji(d, M + 60, floor - 110, 140, 8)] : []), ...band(ctx, "primary", "paper"),
        ]);
      },
    },
  ];
}
