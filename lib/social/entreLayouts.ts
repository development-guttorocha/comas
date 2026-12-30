import {
  imageEl, shapeEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { sceneSrc, scenesFor, wholeCutSrc } from "./cutouts";
import { rowsOf, under } from "./ensaioLayouts";
import { lineMetrics, measuredWidth } from "./fontMetrics";
import { arts, headOf, headRole } from "./mesaLayouts";
import { inRow, invite, isCta, isStory, M, noteOf, rect, sign } from "./recorte";
import { mixedWidth, SWASH_FONTS, type TextMix } from "./textMix";
import { typeSetById, type TypeSet } from "./typeSets";
import { parseStyles } from "./webFonts";

/**
 * Entrelinhas: uma palavra da frase cresce e passa por trás do objeto; o resto da frase fica pequeno, por
 * perto. Os cenários são renders neutros tingidos com a paleta ("Duas cores"), e tudo é peça solta.
 */

export const setOf = (c: SlideContent): TypeSet => {
  const own = typeSetById(c.typeSet || "entrelinha");
  return own?.fonts.serif ? own : typeSetById("entrelinha")!;
};

/* ------------------------------------------------------------------ peças */

/** Altura dividida pela largura de cada peça de `public/studio-resources/cenarios`. */
export const TALL = {
  abajur: 0.983, caderno: 1.176, "livros-xicara": 0.524, "moldura-madeira": 1.248, "moldura-preta": 1.241, "moldura-selo": 1.227, "moldura-ouro": 1.266,
  placa: 1.188, prendedor: 0.76, sofa: 0.441, "xicara-cima": 0.985, fruteira: 0.659, portal: 1.164, campo: 16 / 9, relva: 0.537, "fita-longa": 0.192,
} as const;
type Prop = keyof typeof TALL;
/** Abertura das molduras (esquerda, alto, direita, pé), em fração da peça. */
const HOLE: Partial<Record<Prop, [number, number, number, number]>> = {
  "moldura-madeira": [0.067, 0.055, 0.895, 0.907], "moldura-preta": [0.053, 0.039, 0.914, 0.921], "moldura-selo": [0.123, 0.101, 0.865, 0.886], "moldura-ouro": [0.202, 0.16, 0.759, 0.801],
};
export const prop = (id: Prop, x: number, y: number, w: number, o: Partial<CanvasImageEl> = {}): CanvasImageEl =>
  imageEl("decor", `/studio-resources/cenarios/${id}.webp`, { x, y, w, h: w * TALL[id] }, { fit: "contain", ...o });
const hole = (id: Prop, x: number, y: number, w: number): Frame => {
  const [l, t, r, b] = HOLE[id]!;
  const h = w * TALL[id];
  return { x: Math.round(x + w * l), y: Math.round(y + h * t), w: Math.round(w * (r - l)), h: Math.round(h * (b - t)) };
};
/** Cor cheia escondida atrás de uma peça clara: o contraste do texto é calculado sobre ela. */
export const sheet = (box: Frame, fill: CanvasColor) => rect({ x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.w), h: Math.round(box.h) }, fill, { radius: 0 });
type Backdrop = "folha-amassada" | "parede-estudio" | "edredom" | "seda" | "xadrez" | "parede" | "porta" | "mesa";
/** Cenário na página inteira. Sem cores, fica como foi fotografado. */
export const backdrop = (id: Backdrop, ctx: LayoutCtx, tint?: [light: CanvasColor, dark: CanvasColor], o: Partial<CanvasImageEl> = {}, box: Frame = { x: 0, y: 0, w: ctx.W, h: ctx.H }): CanvasImageEl =>
  imageEl("decor", `/studio-resources/photos/cenario-${id}.webp`, box, { ...(tint ? { tone: "duo" as const, duoLight: tint[0], duoDark: tint[1] } : {}), ...o });
const object = (id: string, x: number, y: number, size: number, rotation = 0): CanvasElement =>
  shapeEl("decor", "object-photo", { x, y, w: size, h: size }, "accent", { glyph: id, rotation });
const ui = (shape: "alert" | "menu-bar" | "search-pill" | "text-select" | "bracket-tag", box: Frame, fill: CanvasColor, glyph = "", o: Parameters<typeof shapeEl>[4] = {}): CanvasElement =>
  shapeEl("decor", shape, box, fill, { ...(glyph ? { glyph } : {}), ...o });
/** Objetos do nicho na ordem do passo, para páginas seguidas não repetirem. */
export const nth = (c: SlideContent, k = 0) => {
  const ids = arts(c);
  return ids[(Math.max(1, Number.parseInt(c.step ?? "1", 10) || 1) - 1 + k) % ids.length]!;
};
/** Palavras curtas para as peças de interface: o rótulo da página, sem ponto final. */
const short = (text: string | undefined, max: number, fallback: string) => {
  const t = (text ?? "").replace(/[/*.]/g, "").trim();
  return t && t.length <= max ? t : fallback;
};

/* ------------------------------------------------------------------ manchete */

type Voice = { family: string; styles: string; weight: number; italic?: boolean };
function voices(c: SlideContent): { serif: Voice; sans: Voice; mix?: TextMix; swash: { family: string; scale: number } } {
  const set = setOf(c);
  const s = set.fonts.serif!;
  const sans = set.fonts.sans ?? typeSetById("entrelinha")!.fonts.sans!;
  const weight = set.voices?.main.font === "serif" ? set.voices.main.weight : parseStyles(s.styles).normal[0] ?? 400;
  const script = SWASH_FONTS.find(f => f.family === set.fonts.script?.family) ?? SWASH_FONTS[0]!;
  const italics = parseStyles(s.styles).italic;
  return {
    serif: { family: s.family, styles: s.styles, weight },
    sans: { family: sans.family, styles: sans.styles, weight: 500 },
    mix: italics.length ? { kind: "half", weight: italics.includes(weight) ? weight : italics[0]!, italic: true } : undefined,
    swash: { family: script.family, scale: script.scale },
  };
}

export type LineOpts = { voice: Voice; max: number; cap?: number; align?: CanvasTextEl["align"]; color?: CanvasColor; mix?: TextMix; swash?: { family: string; scale: number }; track?: number; part?: number; role: CanvasTextEl["role"] };
export type Line = { el: CanvasTextEl; top: number; base: number; drop: number; width: number };
/** Uma linha posta pela tinta: `top` é o alto da maiúscula. */
export function line(text: string, box: { x: number; w: number; top: number }, o: LineOpts): Line {
  const { voice } = o;
  const track = o.track ?? -0.015;
  const look = { webFont: voice.family, weight: voice.weight, italic: voice.italic, letterSpacing: track, ...(o.mix ? { mix: o.mix } : {}), ...(o.swash ? { swash: o.swash } : {}) };
  const em = mixedWidth(look, text) ?? text.length * 0.5;
  const m = lineMetrics(voice.family, voice.weight, Boolean(voice.italic));
  const size = Math.max(22, Math.floor(Math.min(o.max, (box.w * 0.985) / em, o.cap ? o.cap / m.cap : 1e4)));
  const h = Math.ceil(size * 1.2);
  const base = box.top + m.cap * size;
  const el: CanvasTextEl = {
    ...textEl(o.role, text, { x: box.x, y: base - h / 2 - ((m.asc - m.desc) / 2) * size, w: box.w, h }, { font: "serif", size, align: o.align ?? "left", lineHeight: 1.2, color: o.color ?? "contrast" }),
    ...look, webFontStyles: voice.styles, measured: true, ...(o.part !== undefined ? { part: o.part } : {}),
  };
  const deep = /[gjpqyç,;Q]/.test(text) ? m.drop * size : 0;
  return { el, top: box.top, base: Math.round(base), drop: Math.round(deep), width: em * size };
}

const WEAK = /^(a|o|e|é|as|os|um|uma|de|da|do|das|dos|em|no|na|nos|nas|com|por|que|sem|se|para|pra|sua|seu|mais|muito|também|quando|antes|depois|ainda|você|não|como|isso)[.,?!:]*$/i;
/** A palavra que cresce: longa e perto do fim. O resto vira a entrada e a saída da frase. */
export function giantOf(text: string): { lead: string; giant: string; tail: string } {
  const words = text.split(/\s+/).filter(Boolean);
  let best = words.length - 1, score = -1e9;
  words.forEach((w, i) => {
    const n = w.replace(/[^\p{L}]/gu, "").length;
    const s = Math.min(n, 9) - Math.max(0, n - 11) * 1.4 - (words.length - 1 - i) * 1.1 - (WEAK.test(w) ? 9 : 0);
    if (s >= score) { score = s; best = i; }
  });
  return { lead: words.slice(0, best).join(" "), giant: words[best] ?? text, tail: words.slice(best + 1).join(" ") };
}

/** Quebra em até `max` linhas com a linha mais longa o mais curta possível, sem preposição no fim. */
export function breakLines(text: string, max: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (max < 2 || words.length < 2) return text ? [text] : [];
  let best: string[] = [text], cost = text.length;
  for (let i = 1; i < words.length; i++) {
    const head = words.slice(0, i).join(" ");
    for (const rest of [breakLines(words.slice(i).join(" "), max - 1)]) {
      const long = Math.max(head.length, ...rest.map(r => r.length)) + (WEAK.test(words[i - 1]!) ? 3 : 0) + (/[.,?!:]$/.test(words[i - 1]!) ? -2 : 0);
      if (long < cost) { best = [head, ...rest]; cost = long; }
    }
  }
  return best;
}

type HeadOpts = {
  /** Corpo da entrada da frase. */ lead?: number; max?: number; cap?: number; align?: CanvasTextEl["align"]; color?: CanvasColor; giant?: CanvasColor;
  style?: "mix" | "swash" | "plain"; leadVoice?: "serif" | "sans"; leadW?: number; gap?: number; breaks?: number; giantBox?: { x: number; w: number };
};
/** Frase com a palavra grande. `y` é o alto da tinta. */
function phrase(c: SlideContent, box: { x: number; y: number; w: number }, o: HeadOpts = {}) {
  const v = voices(c);
  const role = headRole(c);
  const { lead, giant, tail } = giantOf(headOf(c));
  const align = o.align ?? "left";
  const small: Omit<LineOpts, "role"> = { voice: o.leadVoice === "sans" ? v.sans : v.serif, max: o.lead ?? 76, align, color: o.color, track: -0.015 };
  const lines: Line[] = [];
  let y = box.y, part = 0;
  const w = o.leadW ?? box.w;
  const x = align === "center" ? box.x + (box.w - w) / 2 : box.x;
  const run = (text: string) => {
    const rows = breakLines(text, (measuredWidth(small.voice.family, small.voice.weight, false, text) ?? text.length * 0.5) * small.max > w ? o.breaks ?? 2 : 1);
    // As linhas da entrada têm o mesmo corpo: o da mais longa.
    const max = Math.min(...rows.map(r => line(r, { x, w, top: 0 }, { ...small, role }).el.size));
    for (const r of rows) {
      const l = line(r, { x, w, top: y }, { ...small, max, role, part: part++ });
      lines.push(l);
      y = l.base + Math.round(max * 0.42);
    }
  };
  if (lead) { run(lead); y = lines.at(-1)!.base + lines.at(-1)!.drop + (o.gap ?? 46); }
  const swash = o.style === "swash" && /^\p{L}/u.test(giant) ? v.swash : undefined;
  const text = swash && lead ? giant.charAt(0).toUpperCase() + giant.slice(1) : giant;
  // O floreio passa da largura medida: a palavra com capital cursiva ocupa um pouco menos da linha.
  const slack = swash ? box.w * 0.07 : 0;
  const gb = o.giantBox ?? { x: box.x + slack, w: box.w - 2 * slack };
  // O laço da capital sobe acima da maiúscula comum: a frase abre espaço para ele.
  const bigO: LineOpts = { voice: v.serif, max: o.max ?? 330, cap: o.cap, align, color: o.giant ?? o.color, mix: o.style === "plain" || swash ? undefined : v.mix, swash, track: -0.03, role };
  if (swash && lead) {
    const probe = line(text, { ...gb, top: 0 }, bigO);
    y += Math.round(Math.max(0, lineMetrics(swash.family, 400, false).cap * swash.scale - lineMetrics(v.serif.family, v.serif.weight, false).cap) * probe.el.size * 1.15);
  }
  const big = line(text, { ...gb, top: y }, { ...bigO, part: part++ });
  lines.push(big);
  y = big.base + big.drop + (o.gap ?? 40);
  if (tail) run(tail);
  const last = lines.at(-1)!;
  return { els: lines.map(l => l.el), big, end: last.base + last.drop };
}
/** Frase inteira no mesmo corpo, com palavras alternando reta e itálica. */
function even(c: SlideContent, box: Frame, o: { max?: number; lines?: number; align?: CanvasTextEl["align"]; color?: CanvasColor; mix?: "words" | "half" | "none"; swash?: boolean; text?: string; role?: CanvasTextEl["role"] } = {}) {
  const v = voices(c);
  const role = o.role ?? headRole(c);
  const text = o.text ?? headOf(c);
  const mix = o.mix === "none" || !v.mix ? undefined : { ...v.mix, kind: o.mix ?? ("words" as const) };
  let best: { rows: string[]; size: number } = { rows: [text], size: 0 };
  const m = lineMetrics(v.serif.family, v.serif.weight, false);
  for (let n = 1; n <= (o.lines ?? 4); n++) {
    const rows = breakLines(text, n);
    const size = Math.min(o.max ?? 130, (box.h / (m.cap + (rows.length - 1) * 0.98 + m.drop)) , ...rows.map(r => line(r, { x: 0, w: box.w, top: 0 }, { voice: v.serif, max: 999, mix, role }).el.size));
    if (size > best.size * 1.04) best = { rows, size };
  }
  let y = box.y;
  let words = 0;
  const lines = best.rows.map((r, i) => {
    // A alternância segue de uma linha para a outra: linha que começa em palavra par abre na outra voz.
    const flip = mix?.kind === "words" && words % 2 === 1;
    words += r.split(" ").length;
    const voice: Voice = flip ? { ...v.serif, weight: v.mix!.weight ?? v.serif.weight, italic: true } : v.serif;
    const l = line(r, { x: box.x, w: box.w, top: y }, { voice, max: Math.floor(best.size), mix: flip ? { kind: "words", weight: v.serif.weight, italic: false } : mix, swash: o.swash && !i ? v.swash : undefined, align: o.align, color: o.color, role, part: i });
    y += Math.round(best.size * 0.98);
    return l;
  });
  return { els: lines.map(l => l.el), end: lines.at(-1)!.base + lines.at(-1)!.drop, size: best.size };
}

/* ------------------------------------------------------------------ texto de apoio */

/** Texto corrido com a altura das linhas contadas na fonte real. */
export function read(c: SlideContent, role: CanvasTextEl["role"], value: string, box: { x: number; y: number; w: number; h?: number }, o: Partial<CanvasTextEl> = {}): CanvasTextEl {
  const el = textEl(role, value, { ...box, h: 40 }, { size: 41, weight: 400, lineHeight: 1.36, ...o });
  const sans = setOf(c).fonts.sans ?? typeSetById("entrelinha")!.fonts.sans!;
  const rows = (size: number) => {
    const width = (t: string) => (measuredWidth(sans.family, 700, false, t) ?? t.length * 0.56) * size * (sans.scale ?? 1);
    let n = 1, cur = "";
    for (const word of value.split(/\s+/)) {
      const next = cur ? `${cur} ${word}` : word;
      if (cur && width(next) > el.w - 8) { n++; cur = word; } else cur = next;
    }
    return n;
  };
  let size = el.size;
  const high = (z: number) => Math.ceil(rows(z) * z * (sans.scale ?? 1) * (el.lineHeight ?? 1.36)) + 12;
  while (box.h && high(size) > box.h && size > 26) size--;
  return { ...el, size, h: high(size) };
}
/** Altura provável do texto, medida no peso normal (`read` mede no negrito, com folga). */
export function tight(c: SlideContent, el: CanvasTextEl): number {
  const sans = setOf(c).fonts.sans ?? typeSetById("entrelinha")!.fonts.sans!;
  const em = measuredWidth(sans.family, 400, false, el.text) ?? el.text.length * 0.5;
  const size = el.size * (sans.scale ?? 1);
  return Math.ceil(Math.max(1, Math.ceil((em * size) / (el.w * 1.02))) * size * (el.lineHeight ?? 1.36));
}
function support(c: SlideContent, box: { x: number; y: number; w: number; h?: number }, o: Partial<CanvasTextEl> = {}): CanvasTextEl | null {
  const s = under(c);
  return s ? read(c, s.role, s.text, box, o) : null;
}
/** Apoio e botão empilhados; `up` diz se crescem do pé para cima. */
export function closing(c: SlideContent, box: { x: number; y: number; w: number; h?: number }, o: Partial<CanvasTextEl> & { up?: boolean; pill?: CanvasColor } = {}): { els: CanvasElement[]; top: number; end: number } {
  const { up, pill, ...text } = o;
  const s = support(c, box, text);
  const go = isCta(c) ? invite(c, { x: text.align === "center" ? box.x + (box.w - Math.min(box.w, 560)) / 2 : box.x, y: 0, w: Math.min(box.w, 560), h: 92 }, { align: text.align === "center" ? "center" : "left", ...(pill ? { fill: pill } : {}) }) : [];
  const total = (s?.h ?? 0) + (go.length ? 92 + (s ? 30 : 0) : 0);
  const top = up ? box.y - total : box.y;
  return {
    els: [...(s ? [{ ...s, y: top }] : []), ...go.map(el => ({ ...el, y: top + (s ? s.h + 30 : 0) }))],
    top, end: top + total,
  };
}
export const foot = (ctx: LayoutCtx) => ctx.H - (isStory(ctx) ? 330 : 176);
export const head = (ctx: LayoutCtx) => (isStory(ctx) ? 260 : M);
export const page = (background: CanvasColor, elements: CanvasElement[]) => ({ background, texture: "none" as const, elements });

/* ------------------------------------------------------------------ layouts */

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function entreLayouts(): LayoutDef[] {
  return [
    {
      id: "ent-atras", family: "entre", label: "Palavra atrás", hint: "A palavra forte da frase passa por trás da pessoa ou do objeto", kinds: ["cover", "quote", "image", "cta"],
      build: (c, ctx) => {
        const y = head(ctx);
        const t = phrase(c, { x: 64, y, w: ctx.W - 128 }, { align: "center", leadW: ctx.W - 2 * M, lead: 74, color: "paper", max: 360 });
        // O recorte cobre no máximo o pé das letras.
        const top = Math.round(t.big.base - (t.big.base - t.big.top) * 0.22);
        const person = imageEl("image", wholeCutSrc(c), { x: 190, y: Math.max(top, t.end - (t.end - t.big.base > 60 ? -20 : 400)), w: ctx.W - 380, h: 10 }, { fit: "contain", focusY: 100, art: arts(c).join(","), artPhoto: true });
        const s = closing(c, { x: M, y: foot(ctx) - 6, w: 640, h: 150 }, { up: true, color: "paper", size: 39, pill: "background" });
        const veil = shapeEl("decor", "fade", { x: 0, y: ctx.H - 430, w: ctx.W, h: 430 }, "accent");
        return page("accent", [
          backdrop("parede", ctx, ["accent", "primary"], { opacity: 0.55 }), ...t.els,
          { ...person, h: ctx.H - person.y + 20 }, veil, ...s.els, ...sign(ctx, { color: "paper" }),
        ]);
      },
    },
    {
      id: "ent-campo", family: "entre", label: "No campo", hint: "A palavra nasce atrás do morro e a relva passa na frente do objeto", kinds: ["cover", "step", "quote", "image", "cta"],
      build: (c, ctx) => {
        const hill = ctx.H * (isStory(ctx) ? 0.47 : 0.48);
        const h = ctx.W * TALL.campo;
        const y = head(ctx);
        const probe = phrase(c, { x: 72, y: 0, w: ctx.W - 144 }, { align: "center", leadW: ctx.W - 2 * M, lead: 72 });
        const tall = probe.big.base - probe.big.top;
        const { tail } = giantOf(headOf(c));
        // Só a frase que termina na palavra grande pode encostar no morro.
        const start = tail ? y : Math.max(y, Math.round(hill + tall * 0.1 - probe.big.base));
        const t = phrase(c, { x: 72, y: start, w: ctx.W - 144 }, { align: "center", leadW: ctx.W - 2 * M, lead: 72 });
        const ground = Math.max(hill, tail ? t.end + 40 : 0);
        const size = Math.min(400, ctx.H - ground - 330);
        const ox = ctx.W - M - size;
        const s = closing(c, { x: M, y: foot(ctx) - 20, w: 520, h: 240 }, { up: true, color: "white", size: 40, pill: "background" });
        return page("accentSoft", [
          // O chão é uma cor cheia atrás do morro: o texto do pé tem fundo certo mesmo sem as imagens.
          ...t.els, rect({ x: 0, y: ground + 120, w: ctx.W, h: ctx.H - ground - 120 }, "#14240F", { radius: 0 }), prop("campo", 0, ground - h * 0.527, ctx.W),
          object(nth(c), ox, ground + 26, size, -6), prop("relva", -20, ground + 26 + size * 0.76, ctx.W + 40, { focusY: 0 }),
          shapeEl("decor", "fade", { x: 0, y: ctx.H - 500, w: ctx.W, h: 500 }, "#14240F"),
          ...s.els, ...sign(ctx, { color: "white" }),
        ]);
      },
    },
    {
      id: "ent-placa", family: "entre", label: "Placa", hint: "A frase escrita em uma placa pendurada", kinds: ["cover", "quote", "step", "cta"],
      build: (c, ctx) => {
        const w = isStory(ctx) ? 850 : 760;
        const x = (ctx.W - w) / 2 + 24;
        const y = isStory(ctx) ? 150 : -24;
        const h = w * TALL.placa;
        const board: Frame = { x: x + w * 0.165, y: y + h * 0.275, w: w * 0.62, h: h * 0.6 };
        const t0 = phrase(c, { x: board.x, y: 0, w: board.w }, { align: "center", lead: 62, style: "swash", max: 160, color: "contrast", gap: 44 });
        const t = phrase(c, { x: board.x, y: Math.round(board.y + (board.h - t0.end) / 2), w: board.w }, { align: "center", lead: 62, style: "swash", max: 160, color: "contrast", gap: 44 });
        const s = closing(c, { x: M + 40, y: y + h + 40, w: ctx.W - 2 * M - 80, h: foot(ctx) - y - h - 60 }, { align: "center", color: "paper", pill: "background" });
        return page("primary", [backdrop("porta", ctx, ["accent", "primary"]), sheet(board, "#F3E8CB"), prop("placa", x, y, w), ...t.els, ...s.els, ...sign(ctx, { color: "paper" })]);
      },
    },
    {
      id: "ent-moldura", family: "entre", label: "Moldura", hint: "A frase emoldurada, um pouco torta, sobre tecido", kinds: ["quote", "cover", "step", "cta"],
      build: (c, ctx) => {
        const w = isStory(ctx) ? 960 : 890;
        const h = w * TALL["moldura-ouro"];
        const x = (ctx.W - w) / 2;
        const y = isStory(ctx) ? 330 : (ctx.H - 100 - h) / 2;
        const f = hole("moldura-ouro", x, y, w);
        const inner = { x: f.x + 58, w: f.w - 104 };
        const s0 = closing(c, { x: inner.x, y: 0, w: inner.w, h: 190 }, { align: "center", size: 32, color: "contrast", pill: "accent" });
        const room = f.h - 120 - (s0.end ? s0.end + 44 : 0);
        const probe = even(c, { x: inner.x, y: 0, w: inner.w, h: room }, { align: "center", max: 112, lines: 5 });
        const block = probe.end + (s0.end ? s0.end + 44 : 0);
        const top = Math.round(f.y + (f.h - block) / 2);
        const t = even(c, { x: inner.x, y: top, w: inner.w, h: room }, { align: "center", max: 112, lines: 5, color: "contrast" });
        const s = closing(c, { x: inner.x, y: t.end + 44, w: inner.w, h: 190 }, { align: "center", size: 32, color: "contrast", pill: "accent" });
        return page("accent", [
          backdrop("seda", ctx, ["accent", "primary"]), rect({ x: f.x - 14, y: f.y - 14, w: f.w + 28, h: f.h + 28 }, "surface", { radius: 0 }),
          prop("moldura-ouro", x, y, w), ...t.els, ...s.els, ...sign(ctx, { color: "paper" }),
        ]);
      },
    },
    {
      id: "ent-galeria", family: "entre", label: "Entre quadros", hint: "Duas fotos emolduradas e a frase no vão entre elas", kinds: ["cover", "image", "quote", "step", "cta"],
      build: (c, ctx) => {
        const photos = scenesFor(c);
        const w = isStory(ctx) ? 520 : 420;
        const a = { x: ctx.W - w + 40, y: isStory(ctx) ? 150 : -90 };
        const b = { x: -60, y: ctx.H - (isStory(ctx) ? 760 : 430) };
        const pic = (at: { x: number; y: number }, src: string, role: "image" | "decor") => {
          const f = hole("moldura-preta", at.x, at.y, w);
          return [imageEl(role, src, { x: f.x - 4, y: f.y - 4, w: f.w + 8, h: f.h + 8 }, role === "image" ? { art: arts(c).join(","), artPhoto: true } : {}), prop("moldura-preta", at.x, at.y, w)];
        };
        const from = a.y + w * TALL["moldura-preta"] + 44;
        const to = b.y - 44;
        const o: HeadOpts = { lead: 80, max: 320, cap: 190, leadW: 680 };
        const probe = phrase(c, { x: M, y: 0, w: ctx.W - 2 * M }, o);
        const t = phrase(c, { x: M, y: Math.round(from + (to - from - probe.end) / 2), w: ctx.W - 2 * M }, { ...o, color: "contrast", giant: "pop" });
        const sx = b.x + w + 40;
        const s = closing(c, { x: sx, y: Math.max(b.y + 30, t.end + 40), w: ctx.W - M - sx, h: 210 }, { size: 38, color: "contrast", pill: "accent" });
        return page("background", [...pic(a, photos[1] ?? photos[0]!, "decor"), ...pic(b, sceneSrc(c), "image"), ...t.els, ...s.els, textEl("chrome", "{{handle}}", { x: sx, y: ctx.H - (isStory(ctx) ? 270 : 112), w: 300, h: 34 }, { size: 23, weight: 500 }), textEl("chrome", "{{counter}}", { x: ctx.W - M - 160, y: ctx.H - (isStory(ctx) ? 270 : 112), w: 160, h: 34 }, { size: 23, weight: 500, align: "right" })]);
      },
    },
    {
      id: "ent-selo", family: "entre", label: "Selo no edredom", hint: "Foto em moldura de selo sobre tecido de duas cores", kinds: ["cover", "image", "step", "quote", "cta"],
      build: (c, ctx) => {
        const y = head(ctx);
        const o: HeadOpts = { align: "center", lead: 66, style: "swash", max: 210, cap: 122, leadW: 760, color: "paper" };
        const t = phrase(c, { x: M, y, w: ctx.W - 2 * M }, o);
        const s = closing(c, { x: M + 40, y: foot(ctx) - 4, w: ctx.W - 2 * M - 80, h: 150 }, { up: true, align: "center", color: "paper", size: 39, pill: "background" });
        const room = s.top - 34 - (t.end + 34);
        const w = Math.min(690, room / TALL["moldura-selo"]);
        const x = (ctx.W - w) / 2;
        const f = hole("moldura-selo", x, t.end + 34, w);
        return page("accent", [
          backdrop("edredom", ctx, ["accent", "primary"]),
          imageEl("image", sceneSrc(c), { x: f.x - 6, y: f.y - 6, w: f.w + 12, h: f.h + 12 }, { art: arts(c).join(","), artPhoto: true }),
          prop("moldura-selo", x, t.end + 34, w), ...t.els, ...s.els, ...sign(ctx, { color: "paper" }),
        ]);
      },
    },
    {
      id: "ent-caderno", family: "entre", label: "Caderno", hint: "Uma ideia por página de caderno, sobre pano xadrez", kinds: ["step", "quote", "cta", "cover"],
      build: (c, ctx) => {
        const w = isStory(ctx) ? 900 : 850;
        const x = (ctx.W - w) / 2 + 6;
        const y = isStory(ctx) ? 330 : 92;
        const h = w * TALL.caderno;
        const inner = { x: x + w * 0.19, w: w * 0.67 };
        const s0 = closing(c, { x: inner.x, y: 0, w: inner.w, h: 290 }, { size: 41 });
        const n = c.step ? 170 : 0;
        const top = y + h * 0.17;
        const t = even(c, { x: inner.x, y: Math.round(top + n), w: inner.w, h: h * 0.72 - n - s0.end - 60 }, { max: 128, lines: 4, color: "contrast" });
        const s = closing(c, { x: inner.x, y: t.end + 46, w: inner.w, h: 290 }, { size: 41, color: "contrast", pill: "accent" });
        const v = voices(c);
        const num = c.step ? [line(c.step, { x: inner.x, w: 300, top }, { voice: { ...v.serif, italic: Boolean(v.mix), weight: v.mix?.weight ?? v.serif.weight }, max: 150, role: "step", color: "pop" }).el] : [];
        return page("accentSoft", [
          backdrop("xadrez", ctx, ["accentSoft", "accent"]), sheet({ x: x + w * 0.2, y: y + h * 0.1, w: w * 0.66, h: h * 0.76 }, "#F6F4EE"), prop("caderno", x, y, w), prop("prendedor", x + w * 0.62, y - 62, 210),
          ...num, ...t.els, ...s.els,
        ]);
      },
    },
    {
      id: "ent-lista", family: "entre", label: "Lista no caderno", hint: "Itens escritos na página do caderno", kinds: ["checklist", "before_after"],
      build: (c, ctx) => {
        const w = isStory(ctx) ? 960 : 930;
        const x = (ctx.W - w) / 2 + 10;
        const y = isStory(ctx) ? 300 : 76;
        const h = w * TALL.caderno;
        const inner = { x: x + w * 0.17, w: w * 0.71 };
        const t = even(c, { x: inner.x, y: Math.round(y + h * 0.13), w: inner.w, h: 230 }, { max: 100, lines: 3, color: "contrast" });
        const rows = rowsOf(c, 6);
        const from = t.end + 56;
        const end = y + h * 0.9;
        const step = Math.min(148, (end - from) / rows.length);
        const els = rows.flatMap((r, i): CanvasElement[] => {
          const ry = Math.round(from + i * step);
          // A caixa pode ter uma linha de folga: centraliza pelo que o texto ocupa.
          const el = read(c, r.role, r.text, { x: inner.x + 78, y: ry, w: inner.w - 78, h: step - 12 }, { size: 42, color: "contrast", lineHeight: 1.2 });
          return [
            shapeEl("decor", "circle", { x: inner.x + 4, y: ry + step / 2 - 21, w: 42, h: 42 }, "transparent", { borderWidth: 4, borderColor: "accent" }),
            { ...inRow({ ...el, h: tight(c, el) }, ry, step), h: el.h, ...(r.part !== undefined ? { part: r.part } : {}) },
          ];
        });
        return page("accent", [backdrop("seda", ctx, ["accent", "primary"]), sheet({ x: x + w * 0.2, y: y + h * 0.1, w: w * 0.66, h: h * 0.76 }, "#F6F4EE"), prop("caderno", x, y, w), ...t.els, ...els]);
      },
    },
    {
      id: "ent-mesa", family: "entre", label: "Mesa à noite", hint: "Frase no escuro, com um abajur aceso embaixo", kinds: ["quote", "cover", "step", "cta"],
      build: (c, ctx) => {
        const y = head(ctx) + 20;
        const t = phrase(c, { x: M, y, w: ctx.W - 2 * M }, { align: "center", style: "swash", lead: 76, max: 260, cap: 170, color: "#F6EBD8" });
        const s = closing(c, { x: M + 60, y: t.end + 44, w: ctx.W - 2 * M - 120, h: 180 }, { align: "center", color: "#E7D6BC", size: 40, pill: "accentSoft" });
        return page("#0B0A0C", [backdrop("mesa", ctx, undefined, { focusY: 100 }), ...t.els, ...s.els]);
      },
    },
    {
      id: "ent-ficha", family: "entre", label: "Ficha com foto", hint: "Pasta sobre o tecido com foto presa e a explicação", kinds: ["step", "image", "cta", "quote"],
      build: (c, ctx) => {
        const y = isStory(ctx) ? 640 : 420;
        const box: Frame = { x: 74, y, w: ctx.W - 148, h: (isStory(ctx) ? ctx.H - 330 : ctx.H - 84) - y };
        const px = ctx.W - M - 440, py = y - (isStory(ctx) ? 360 : 296);
        const inner = { x: box.x + 62, w: box.w - 124 };
        const from = y + 268;
        const s0 = closing(c, { x: inner.x, y: 0, w: inner.w, h: 260 }, { size: 41 });
        const t = even(c, { x: inner.x, y: from, w: inner.w, h: box.y + box.h - from - s0.end - 110 }, { max: 128, lines: 3, color: "contrast" });
        const s = closing(c, { x: inner.x, y: t.end + 40, w: inner.w, h: 260 }, { size: 41, color: "contrast", pill: "accent" });
        const v = voices(c);
        const num = c.step ? [line(c.step, { x: inner.x, w: 300, top: y + 142 }, { voice: { ...v.serif, italic: Boolean(v.mix), weight: v.mix?.weight ?? v.serif.weight }, max: 96, role: "step", color: "pop" }).el] : [];
        return page("accentSoft", [
          backdrop("edredom", ctx, ["accentSoft", "accent"]), shapeEl("decor", "folder", box, "background"),
          { ...imageEl("image", sceneSrc(c), { x: px, y: py, w: 440, h: 510 }, { art: arts(c).join(","), artPhoto: true, borderWidth: 14, borderColor: "white", shadow: "soft" }), rotation: 4 },
          prop("prendedor", px + 150, py - 54, 176), ...num, ...t.els, ...s.els,
        ]);
      },
    },
    {
      id: "ent-lembrete", family: "entre", label: "Lembrete", hint: "Um lembrete de celular aparece por trás do objeto", kinds: ["quote", "cover", "cta", "step"],
      build: (c, ctx) => {
        const y = head(ctx);
        const t = phrase(c, { x: M, y, w: ctx.W - 2 * M }, { lead: 76, max: 270, cap: 160, color: "contrast" });
        const s = closing(c, { x: M, y: t.end + 40, w: 720, h: 150 }, { color: "contrast", size: 40, pill: "accent" });
        const top = Math.max(s.end, t.end) + 60;
        const h = isCta(c) ? 310 : 372;
        const size = Math.min(560, ctx.H - top - 150);
        const row = Math.max(top, (top + ctx.H - 90 - (h + size * 0.62)) / 2);
        const fw = Math.min(600, (ctx.H - (isStory(ctx) ? 340 : 140) - row - h * 0.74) / TALL.fruteira);
        return page("accentSoft", [
          backdrop("seda", ctx, ["accentSoft", "accent"], { opacity: 0.5 }), ...t.els, ...s.els,
          ui("alert", { x: M, y: row, w: 720, h }, "surface", `Lembrete/${short(noteOf(c) || c.eyebrow, 44, "Isto aqui também é importante")}/*Combinado/Depois`, { borderColor: "accent" }),
          prop("fruteira", ctx.W - fw - 40, row + h * 0.74, fw), ...sign(ctx),
        ]);
      },
    },
    {
      id: "ent-selecao", family: "entre", label: "Texto selecionado", hint: "Uma palavra selecionada, com a barra de ações, acima do sofá", kinds: ["cover", "quote", "step", "cta"],
      build: (c, ctx) => {
        const y = head(ctx) + (isStory(ctx) ? 120 : 30);
        const { lead } = giantOf(headOf(c));
        const o: HeadOpts = { lead: 82, max: 300, cap: 165, color: "paper", style: "plain", gap: lead ? 188 : 40 };
        const t = phrase(c, { x: M, y: lead ? y : y + 130, w: ctx.W - 2 * M }, o);
        const b = t.big;
        const pad = (b.base - b.top) * 0.24;
        const sel: Frame = { x: M - 8, y: b.top - pad, w: Math.min(ctx.W - 2 * M + 16, b.width + 22), h: b.base - b.top + pad + Math.max(b.drop, pad) };
        const s = closing(c, { x: M, y: t.end + 76, w: 640, h: 150 }, { color: "paper", size: 40, pill: "background" });
        const sb = ctx.H - (isStory(ctx) ? 380 : 140);
        const sw = Math.min(isStory(ctx) ? 1010 : 860, (sb - s.end - 24) / TALL.sofa);
        const sy = sb - sw * TALL.sofa;
        return page("accent", [
          backdrop("porta", ctx, ["accent", "primary"]), prop("sofa", ctx.W - sw + 60, sy, sw, { tone: "duo", duoLight: "accentSoft", duoDark: "primary" }),
          ui("text-select", sel, "accentSoft"), ...t.els,
          ui("menu-bar", { x: M + 20, y: sel.y - 118, w: 520, h: 100 }, "primary", "Cortar/Copiar/*Guardar", { borderColor: "accentSoft" }), ...s.els, ...sign(ctx, { color: "paper" }),
        ]);
      },
    },
    {
      id: "ent-antes", family: "entre", label: "Dois quadros", hint: "Os dois lados, um em cada quadro", kinds: ["before_after"],
      build: (c, ctx) => {
        const y = head(ctx);
        const t = even(c, { x: M, y, w: ctx.W - 2 * M, h: 190 }, { max: 104, lines: 2, align: "center", color: "paper" });
        const w = 476;
        const tall = w * TALL["moldura-madeira"];
        const top = Math.max(t.end + (isStory(ctx) ? 130 : 84), Math.round((t.end + foot(ctx) - tall - 96) / 2));
        const els = rowsOf(c, 2).flatMap((r, i): CanvasElement[] => {
          const x = i ? ctx.W - 64 - w + 20 : 64;
          const dy = i ? 96 : 0;
          const id = i ? "moldura-madeira" as const : "moldura-preta" as const;
          const [l, tt, rr, bb] = HOLE[id]!;
          const f: Frame = { x: x + w * l, y: top + dy + tall * tt, w: w * (rr - l), h: tall * (bb - tt) };
          const inner = { x: f.x + 32, w: f.w - 60 };
          const label = r.label ? even(c, { x: inner.x, y: f.y + 64, w: inner.w, h: 120 }, { text: r.label.text, role: r.label.role, max: 66, lines: 2, mix: "half", color: i ? "paper" : "pop" }) : null;
          return [
            rect({ x: f.x - 8, y: f.y - 8, w: f.w + 16, h: f.h + 16 }, i ? "accent" : "surface", { radius: 0 }),
            prop(id, x, top + dy, w),
            ...(label?.els ?? []),
            read(c, r.role, r.text, { x: inner.x, y: (label?.end ?? f.y + 40) + 40, w: inner.w, h: f.h - 210 }, { size: 39, color: i ? "paper" : "contrast", lineHeight: 1.32 }),
          ];
        });
        return page("primary", [backdrop("porta", ctx, ["accent", "primary"], { opacity: 0.6 }), ...t.els, ...els, ...sign(ctx, { color: "paper" })]);
      },
    },
    {
      id: "ent-etiquetas", family: "entre", label: "Etiquetas em volta", hint: "Pessoa ou objeto no centro, com etiquetas, busca e a palavra atrás", kinds: ["cover", "image", "quote", "cta", "checklist"],
      build: (c, ctx) => {
        const y = head(ctx);
        const t = phrase(c, { x: 64, y, w: ctx.W - 128 }, { align: "center", leadW: ctx.W - 2 * M, lead: 70, color: "contrast", giant: "pop", max: 340 });
        const top = Math.max(Math.round(t.big.base - (t.big.base - t.big.top) * 0.2), t.end > t.big.base + 60 ? t.end + 10 : 0);
        const rows = rowsOf(c, 3).map(r => r.text);
        const tags = [short(c.eyebrow, 22, "sem pressa"), short(noteOf(c) || rows[0], 24, "um passo por vez")];
        const s = closing(c, { x: M, y: foot(ctx) + 10, w: ctx.W - 2 * M, h: 130 }, { up: true, align: "center", color: "contrast", size: 38, pill: "accent" });
        const person = imageEl("image", wholeCutSrc(c), { x: 200, y: top, w: ctx.W - 400, h: s.top - 60 - top }, { fit: "contain", focusY: 100, art: arts(c).join(","), artPhoto: true });
        const mid = top + (s.top - top) * 0.36;
        return page("background", [
          shapeEl("decor", "circle", { x: ctx.W / 2 - 290, y: s.top - 640, w: 580, h: 580 }, "accentSoft"), ...t.els, person,
          { ...ui("bracket-tag", { x: 76, y: mid, w: 300, h: 72 }, "primary", tags[0], { borderColor: "background" }), rotation: -4 }, { ...ui("bracket-tag", { x: ctx.W - 76 - 330, y: Math.min(mid + 150, s.top - 220), w: 330, h: 72 }, "primary", tags[1], { borderColor: "background" }), rotation: 3 },
          ui("search-pill", { x: ctx.W / 2 - 330, y: s.top - 104, w: 660, h: 92 }, "surface", short(headOf(c).replace(/[?!]/g, ""), 34, "por onde começar").toLowerCase()),
          ...s.els, ...sign(ctx),
        ]);
      },
    },
    {
      id: "ent-fita", family: "entre", label: "Fita contínua", hint: "Uma fita atravessa o carrossel de uma página para a outra", kinds: ["cover", "step", "cta", "quote", "checklist"],
      build: (c, ctx) => {
        // A fita tem quatro páginas de comprimento: a capa mostra a primeira, os passos as do meio.
        const at = c.kind === "cover" ? 0 : c.kind === "cta" ? 3 : Math.min(2, Math.max(1, Number.parseInt(c.step ?? "1", 10) || 1));
        const fw = ctx.W * 4;
        const fh = fw * TALL["fita-longa"];
        const mid = ctx.H * (isStory(ctx) ? 0.6 : 0.69);
        const y = head(ctx);
        const v = voices(c);
        const num = c.step ? line(c.step, { x: M, w: 300, top: y }, { voice: { ...v.serif, italic: Boolean(v.mix), weight: v.mix?.weight ?? v.serif.weight }, max: 90, role: "step", color: "pop" }) : null;
        const hy = num ? num.base + 60 : y;
        const t = c.kind === "cover" ? phrase(c, { x: M, y: hy, w: ctx.W - 2 * M }, { lead: 84, max: 290, cap: 180, color: "contrast", giant: "pop" }) : even(c, { x: M, y: hy, w: ctx.W - 2 * M, h: 250 }, { max: 118, lines: 3, color: "contrast" });
        const s = closing(c, { x: M, y: t.end + 40, w: 720, h: 170 }, { color: "contrast", size: 41, pill: "accent" });
        const size = 330;
        return page("background", [
          prop("fita-longa", -ctx.W * at, mid - fh / 2, fw, { tone: "duo", duoLight: "accentSoft", duoDark: "accent" }), object(nth(c, 1), ctx.W - M - size, mid - size / 2, size, 8),
          ...(num ? [num.el] : []), ...t.els, ...s.els, ...sign(ctx),
        ]);
      },
    },
    {
      id: "ent-cafe", family: "entre", label: "Livros e xícara", hint: "A palavra grande atrás de uma xícara sobre livros", kinds: ["cta", "quote", "cover", "step"],
      build: (c, ctx) => {
        const y = head(ctx);
        const t = phrase(c, { x: 64, y, w: ctx.W - 128 }, { align: "center", leadW: ctx.W - 2 * M, lead: 72, color: "contrast", giant: "pop", max: 380 });
        const { tail } = giantOf(headOf(c));
        const s = closing(c, { x: M + 40, y: foot(ctx) - 4, w: ctx.W - 2 * M - 80, h: 150 }, { up: true, align: "center", color: "contrast", size: 40, pill: "accent" });
        const top = tail ? t.end + 40 : Math.round(t.big.base - (t.big.base - t.big.top) * 0.24);
        const floorY = s.top - 60;
        const w = Math.min(isStory(ctx) ? 860 : 740, (floorY - top) / TALL["livros-xicara"]);
        // Mais espaço que a pilha de livros: ela desce até o texto de apoio e a frase desce junto.
        const dy = Math.max(0, Math.round((floorY - (top + w * TALL["livros-xicara"])) / 2));
        const down = <T extends CanvasElement>(el: T): T => ({ ...el, y: el.y + dy });
        return page("accentSoft", [
          backdrop("porta", ctx, ["accentSoft", "accent"], { opacity: 0.55 }), ...t.els.map(down),
          prop("livros-xicara", (ctx.W - w) / 2 + 20, top + dy, w), ...s.els, ...sign(ctx),
        ]);
      },
    },
  ];
}
