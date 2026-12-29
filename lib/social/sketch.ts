import { parseMarks } from "./canvas";
import { ACENTOS, CURSIVA, FORMA, TROCA } from "./sketchGlyphs";
import { brushLayers, type BrushLayer, type BrushTip } from "./brush";

/**
 * Letra desenhada: o texto continua sendo texto, e cada letra é feita de traços (`sketchGlyphs.ts`).
 * A frase enche a caixa, segue uma curva, e qualquer letra pode ser movida, girada, aumentada ou pintada
 * sozinha (`letters`). Tudo é conta pura e sempre igual: a tela, a capa e o PNG saem com o mesmo desenho.
 */
export type SketchVoice = "forma" | "corrida";
export const SKETCH_CURVES = ["reto", "arco", "sorriso", "sobe", "desce", "onda", "volta"] as const;
export type SketchCurve = (typeof SKETCH_CURVES)[number];
export const CURVE_LABELS: Record<SketchCurve, string> = {
  reto: "Reta", arco: "Arco", sorriso: "Sorriso", sobe: "Subindo", desce: "Descendo", onda: "Onda", volta: "Em volta",
};
/** Ajuste de uma letra só. `dx`/`dy` em % da altura dela, `r` em graus, `s` em % do tamanho. */
export type LetterEdit = { dx?: number; dy?: number; r?: number; s?: number; color?: string; form?: "troca" | "forma" };
/** Ajuste de uma palavra inteira: cor, jeito e tamanho (%). */
export type WordEdit = { color?: string; voice?: SketchVoice; s?: number };
export type SketchStyle = {
  voice: SketchVoice;
  tip: BrushTip;
  curve: SketchCurve;
  /** 0 a 100. */
  bend?: number;
  /** Espessura do traço, em % da altura da letra. */
  thick?: number;
  /** Quanto as letras saem do prumo, 0 a 100. */
  bounce?: number;
  /** Quantas maiúsculas trocam de forma, 0 a 100. */
  swap?: number;
  /** Sombra de cor deslocada, 0 a 100. */
  shade?: number;
  letters?: Record<string, LetterEdit>;
  /** Ajustes por palavra, na ordem em que aparecem (0 é a primeira). */
  words?: Record<string, WordEdit>;
};
export const SKETCH_DEFAULT: SketchStyle = { voice: "forma", tip: "giz", curve: "arco", bend: 40, thick: 11, bounce: 45, swap: 35, shade: 45 };

export type Pt = [number, number];
type Anchor = { x: number; y: number; hard: boolean };

const parsed = new Map<string, Anchor[][]>();
function read(src: string): Anchor[][] {
  const held = parsed.get(src);
  if (held) return held;
  const out = src.split(";").map(s => s.trim().split(/\s+/).map(p => {
    const [x, y] = p.replace("*", "").split(",").map(Number);
    return { x: x!, y: y!, hard: p.endsWith("*") };
  }));
  parsed.set(src, out);
  return out;
}

/** Curva passando pelos pontos, com quina onde há `*`, já em retas curtas. */
export function flow(points: readonly Anchor[], step = 0.16): Pt[] {
  if (points.length < 2) return points.map((p): Pt => [p.x, p.y]);
  const out: Pt[] = [[points[0]!.x, points[0]!.y]];
  for (let i = 0; i < points.length - 1; i++) {
    const b = points[i]!, c = points[i + 1]!;
    const a = b.hard ? b : points[i - 1] ?? b, d = c.hard ? c : points[i + 2] ?? c;
    const straight = (points.length === 2) || (b === a && c === d);
    if (straight) { for (let t = step; t < 1; t += step) out.push([b.x + (c.x - b.x) * t, b.y + (c.y - b.y) * t]); out.push([c.x, c.y]); continue; }
    const k1x = b.x + (c.x - a.x) / 6, k1y = b.y + (c.y - a.y) / 6, k2x = c.x - (d.x - b.x) / 6, k2y = c.y - (d.y - b.y) / 6;
    for (let t = step; t < 1.0001 - step / 2; t += step) {
      const s = 1 - t;
      out.push([s * s * s * b.x + 3 * s * s * t * k1x + 3 * s * t * t * k2x + t * t * t * c.x, s * s * s * b.y + 3 * s * s * t * k1y + 3 * s * t * t * k2y + t * t * t * c.y]);
    }
    out.push([c.x, c.y]);
  }
  return out;
}

/** Sorteio fixo por lugar, entre -1 e 1. */
export const roll = (i: number, salt: number) => {
  let t = Math.imul(i + 1, 374761393) ^ Math.imul(salt + 7, 668265263);
  t = Math.imul(t ^ (t >>> 13), 1274126177);
  return ((t ^ (t >>> 16)) >>> 0) / 2147483648 - 1;
};

type Letter = {
  /** Posição da letra no texto sem marcas: é a chave de `letters`. */
  at: number; ch: string; color?: string; cursive: boolean; /** Quanto a letra cresce em relação à linha. */ grow: number; word: number;
  strokes: Anchor[][]; width: number; joins: boolean; highExit: boolean;
};
type Word = { letters: Letter[]; width: number; mark: boolean };

const isUpper = (ch: string) => ch !== ch.toLowerCase();
const SIDE = 13, SPACE = 34;

function shape(raw: string, at: number, cursive: boolean, o: SketchStyle): Omit<Letter, "at" | "ch" | "color" | "grow" | "word"> {
  const parts = [...raw.normalize("NFD")];
  const base = parts[0]!.replace(/[“”]/, "\"").replace(/[‘’]/, "'");
  const script = cursive && CURSIVA[base] !== undefined;
  const form = o.letters?.[at]?.form;
  const swapped = !script && TROCA[base] !== undefined && (form ? form === "troca" : base === "I" ? roll(at, 3) < 0.55 : (roll(at, 3) + 1) * 50 < (o.swap ?? 0));
  const src = script ? CURSIVA[base]! : (swapped ? TROCA[base]! : FORMA[base]) ?? "0,0 34,0* 34,100* 0,100* 0,0";
  const strokes = read(src).map(s => s.map(p => ({ ...p })));
  let right = 0, left = Infinity;
  for (const s of strokes) for (const p of s) { right = Math.max(right, p.x); left = Math.min(left, p.x); }
  const tall = isUpper(base) || /[bdfhklt0-9]/.test(base);
  const mid = (script ? right * 0.42 : (left + right) / 2);
  const marks = parts.slice(1).filter(m => ACENTOS[m]);
  // Letra com acento perde o pingo do i.
  if (marks.some(m => m !== "\u0327") && /[iIjJ]/.test(base) && strokes.length > 1) strokes.pop();
  const dotTop = swapped ? (base === "I" ? 30 : 10) : 0;
  for (const m of marks) {
    const lift = m === "\u0327" ? 0 : tall ? dotTop : 42;
    for (const s of read(ACENTOS[m]!)) strokes.push(s.map(p => ({ x: mid + p.x, y: p.y + lift, hard: p.hard })));
  }
  const last = strokes[0]!.at(-1)!;
  return { cursive: script, strokes, width: script ? last.x : right + SIDE, joins: script, highExit: script && last.y < 75 };
}

function words(text: string, o: SketchStyle, upper: boolean): Word[][] {
  const lines: Word[][] = [[]];
  let word: Word | null = null, at = 0, n = -1;
  for (const run of parseMarks(text)) {
    for (const raw of run.text) {
      const key = at++;
      if (raw === "\n") { lines.push([]); word = null; continue; }
      if (/\s/.test(raw)) { word = null; continue; }
      if (!word) { word = { letters: [], width: 0, mark: Boolean(run.mark) }; lines.at(-1)!.push(word); n++; }
      const own = o.words?.[n];
      const cursive = run.font === "script" || (run.font === undefined && (own?.voice ?? o.voice) === "corrida");
      const ch = upper && !cursive ? raw.toUpperCase() : raw;
      word.letters.push({ at: key, ch, color: run.color ?? own?.color, grow: (run.bold ? 1.2 : 1) * ((own?.s ?? 100) / 100), word: n, ...shape(ch, key, cursive, o) });
    }
  }
  for (const l of lines) for (const w of l) {
    w.width = w.letters.reduce((a, x) => a + x.width * x.grow, 0) - (w.letters.at(-1)!.joins ? 0 : SIDE);
    for (let i = 1; i < w.letters.length; i++) if (w.letters[i - 1]!.joins && !w.letters[i]!.joins) w.width += SIDE;
  }
  return lines.filter(l => l.length);
}
const widthOf = (l: Word[]) => l.reduce((a, w) => a + w.width, 0) + SPACE * (l.length - 1);
const inkOf = (l: Word[]): Pt => {
  let top = 40, foot = 100;
  for (const w of l) for (const x of w.letters) for (const s of x.strokes) for (const p of s) { const k = x.grow; top = Math.min(top, 100 - (100 - p.y) * k); foot = Math.max(foot, p.y); }
  return [top, foot];
};
const GAP = 24;
/** Linha curta cresce até este tanto além da mais comprida. */
const GROW = 1.65;

type Fit = { lines: Word[][]; scales: number[]; height: number; score: number };
function fit(lines: Word[][], w: number, h: number): Fit {
  const widths = lines.map(widthOf), base = w / Math.max(...widths);
  let scales = widths.map(x => Math.min(w / x, base * GROW));
  const inks = lines.map(inkOf);
  const tall = () => inks.reduce((a, [t, f], i) => a + (f - t) * scales[i]!, 0) + scales.slice(1).reduce((a, s) => a + GAP * s, 0);
  let height = tall();
  if (height > h) { const k = h / height; scales = scales.map(s => s * k); height = h; }
  let sum = 0, n = 0;
  lines.forEach((l, i) => { const c = l.reduce((a, x) => a + x.letters.length, 0); sum += scales[i]! * c; n += c; });
  // Palavrinha sozinha na linha fica solta.
  const lone = lines.filter(l => l.length === 1 && l[0]!.letters.length < 3).length;
  return { lines, scales, height, score: (sum / n) * (1 - lone * 0.12) };
}
function breakLines(all: Word[][], w: number, h: number): Fit {
  if (all.length !== 1) return fit(all, w, h);
  const list = all[0]!;
  let best = fit(all, w, h);
  for (let n = 2; n <= Math.min(list.length, 8); n++) {
    const goal = widthOf(list) / n;
    const cost: number[][] = Array.from({ length: n + 1 }, () => Array(list.length + 1).fill(Infinity) as number[]);
    const from = cost.map(r => r.map(() => 0));
    cost[0]![0] = 0;
    for (let k = 1; k <= n; k++) for (let e = k; e <= list.length; e++) for (let s = k - 1; s < e; s++) {
      const c = cost[k - 1]![s]! + Math.log(widthOf(list.slice(s, e)) / goal) ** 2;
      if (c < cost[k]![e]!) { cost[k]![e] = c; from[k]![e] = s; }
    }
    const lines: Word[][] = [];
    for (let k = n, e = list.length; k > 0; k--) { const s = from[k]![e]!; lines.unshift(list.slice(s, e)); e = s; }
    const f = fit(lines, w, h);
    if (f.score > best.score) best = f;
  }
  return best;
}

export type SketchLetter = { at: number; word: number; ch: string; color?: string; size: number; /** Altura da letra da linha, em px: a régua de `dx` e `dy`. */ unit: number; box: { x: number; y: number; w: number; h: number }; cx: number; cy: number };
export type SketchStroke = { color?: string; width: number; pts: Pt[]; seed: number };
export type Sketch = { letters: SketchLetter[]; strokes: SketchStroke[]; /** Caixa da tinta. */ ink: { x: number; y: number; w: number; h: number } };

/** Altura da linha de base em cada x (0–1), em fração da largura; e a inclinação ali. */
function baseline(curve: SketchCurve, k: number, u: number): Pt {
  const x = u - 0.5;
  switch (curve) {
    case "arco": return [k * 0.92 * x * x, k * 1.84 * x];
    case "sorriso": return [k * 0.92 * (0.25 - x * x), -k * 1.84 * x];
    case "sobe": return [k * 0.3 * (0.5 - x), -k * 0.3];
    case "desce": return [k * 0.3 * (0.5 + x), k * 0.3];
    case "onda": return [k * 0.09 * (1 + Math.sin(u * Math.PI * 2)), k * 0.18 * Math.PI * Math.cos(u * Math.PI * 2)];
    default: return [0, 0];
  }
}
const span = (curve: SketchCurve, k: number) => ({ reto: 0, volta: 0, arco: k * 0.23, sorriso: k * 0.23, sobe: k * 0.3, desce: k * 0.3, onda: k * 0.18 })[curve];

type Settle = { k: number; ox: number; oy: number };
type SketchLook = { upper?: boolean; align?: "left" | "center" | "right" };
/** Balanço e giro empurram a tinta para fora: encolhe tudo de volta para dentro da caixa. */
function settle({ ink }: Sketch, w: number, h: number, align: SketchLook["align"]): Settle {
  const x1 = ink.x + ink.w, y1 = ink.y + ink.h;
  const k = Math.min(1, w / ink.w, h / ink.h);
  const mx = Math.max(-ink.x * k, Math.min((w - (ink.x + x1) * k) / 2, w - x1 * k));
  return { k, ox: align === "left" ? Math.max(-ink.x * k, 0) : align === "right" ? Math.min(0, w - x1 * k) : mx, oy: Math.max(-ink.y * k, Math.min(h - y1 * k, (h - h * k) / 2)) };
}

export function sketchText(text: string, w: number, h: number, o: SketchStyle, style: SketchLook = {}): Sketch {
  const raw = layText(text, w, h, o, style);
  if (!raw.letters.length) return raw;
  // Letra ajustada à mão não muda o tamanho das outras: o encaixe na caixa vem do texto sem os ajustes.
  const moved = Object.values(o.letters ?? {}).some(e => e.dx || e.dy || e.r || e.s !== undefined);
  const still = moved ? Object.fromEntries(Object.entries(o.letters!).map(([at, { form, color }]) => [at, { form, color }])) : undefined;
  const { k, ox, oy } = settle(still ? layText(text, w, h, { ...o, letters: still }, style) : raw, w, h, style.align);
  const box = (b: { x: number; y: number; w: number; h: number }) => ({ x: b.x * k + ox, y: b.y * k + oy, w: b.w * k, h: b.h * k });
  return {
    letters: raw.letters.map(l => ({ ...l, size: l.size * k, unit: l.unit * k, box: box(l.box), cx: l.cx * k + ox, cy: l.cy * k + oy })),
    strokes: raw.strokes.map(s => ({ ...s, width: s.width * k, pts: s.pts.map(([x, y]): Pt => [x * k + ox, y * k + oy]) })),
    ink: box(raw.ink),
  };
}

/** Chaves que continuam valendo depois de trocar um trecho de uma lista por outro. */
function carry<T>(edits: Record<string, T> | undefined, a: readonly string[], b: readonly string[]): Record<string, T> | undefined {
  if (!edits) return edits;
  let head = 0, tail = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const out: Record<string, T> = {};
  for (const [key, edit] of Object.entries(edits)) {
    const at = Number(key);
    if (at < head) out[at] = edit; else if (at >= a.length - tail) out[at + b.length - a.length] = edit;
    // Lista do mesmo tamanho: o item trocado fica com o ajuste do antigo.
    else if (a.length === b.length) out[at] = edit;
  }
  return Object.keys(out).length ? out : undefined;
}
/** Texto editado: os ajustes continuam nas mesmas letras e palavras. */
export function moveSketchEdits(sketch: SketchStyle, before: string, after: string): SketchStyle {
  const plain = (t: string) => parseMarks(t).map(r => r.text).join("");
  const a = plain(before), b = plain(after), list = (t: string) => t.split(/\s+/).filter(Boolean);
  return { ...sketch, letters: carry(sketch.letters, [...a], [...b]), words: carry(sketch.words, list(a), list(b)) };
}

function layText(text: string, w: number, h: number, o: SketchStyle, style: SketchLook): Sketch {
  const all = words(text, o, style.upper ?? true);
  const empty: Sketch = { letters: [], strokes: [], ink: { x: 0, y: 0, w: 0, h: 0 } };
  if (!all.length || w < 8 || h < 8) return empty;
  const thick = (o.thick ?? 11) / 100;
  const pad = 2;
  const letters: SketchLetter[] = [], strokes: SketchStroke[] = [];
  const bounce = (o.bounce ?? 0) / 100, k = (o.bend ?? 0) / 100;

  /** Põe uma linha: `place` leva (posição na linha, altura acima da base) para a página. */
  const setLine = (line: Word[], scale: number, place: (along: number) => { x: number; y: number; a: number }) => {
    let run = 0;
    for (const word of line) {
      const begin = run;
      let cursive: Anchor[] = [], held: { color?: string; width: number; seed: number } | null = null, prevHigh = false;
      const flush = () => {
        if (held && cursive.length) strokes.push({ ...held, pts: flow(cursive) });
        cursive = []; held = null; prevHigh = false;
      };
      word.letters.forEach((l, n) => {
        if (n && word.letters[n - 1]!.joins && !l.joins) run += SIDE;
        const e = o.letters?.[l.at] ?? {};
        const big = l.grow, calm = l.joins ? 0.35 : 1;
        const size = big * (1 + bounce * 0.13 * calm * roll(l.at, 11)) * ((e.s ?? 100) / 100);
        const at = place((run + (l.width * big - (l.joins ? 0 : SIDE)) / 2) * scale);
        const turn = at.a + bounce * 0.13 * calm * roll(l.at, 23) + ((e.r ?? 0) * Math.PI) / 180;
        const cos = Math.cos(turn), sin = Math.sin(turn);
        const half = (l.width - (l.joins ? 0 : SIDE)) / 2;
        const lift = bounce * 8 * calm * roll(l.at, 31);
        const dx = ((e.dx ?? 0) / 100) * 100 * scale, dy = ((e.dy ?? 0) / 100) * 100 * scale;
        const color = e.color ?? l.color;
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        // Gira em torno do pé da letra, que é onde a mão apoia.
        const put = (p: Anchor): Anchor => {
          const px = (p.x - half) * size * scale, py = ((p.y - 100) * size + lift) * scale;
          const x = at.x + px * cos - py * sin + dx, y = at.y + px * sin + py * cos + dy;
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
          return { x, y, hard: p.hard };
        };
        const width = thick * 100 * scale * (0.72 + 0.28 * size);
        l.strokes.forEach((s, si) => {
          const pts = s.map(put);
          if (l.joins && si === 0) {
            if (held && held.color !== color) flush();
            if (cursive.length) cursive.push(...pts.slice(prevHigh ? 1 : 1)); else { held = { color, width, seed: l.at * 13 }; cursive.push(...pts); }
            prevHigh = l.highExit;
          } else strokes.push({ color, width, pts: flow(pts), seed: l.at * 13 + si + 1 });
        });
        if (!l.joins) flush();
        letters.push({ at: l.at, word: l.word, ch: l.ch, ...(color ? { color } : {}), size: 100 * scale * size, unit: 100 * scale, box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, cx: at.x, cy: at.y });
        run += l.width * big;
      });
      flush();
      const tail = word.letters.at(-1)!;
      const end = run - (tail.joins ? 0 : SIDE);
      if (word.mark) {
        // Grifo vira um risco embaixo da palavra.
        const line: Anchor[] = [0, 0.33, 0.66, 1].map((t, i) => {
          const p = place((begin - 4 + (end - begin + 8) * t) * scale), off = (118 + roll(tail.at + i, 5) * 4) * scale - 100 * scale;
          return { x: p.x - Math.sin(p.a) * off, y: p.y + Math.cos(p.a) * off, hard: false };
        });
        strokes.push({ color: tail.color, width: thick * 78 * scale, pts: flow(line), seed: tail.at * 13 + 9 });
      }
      run = end + SPACE;
    }
  };

  if (o.curve === "volta") {
    // Uma linha só, da esquerda embaixo, por cima, até a direita embaixo. `bend` fecha a volta.
    const line = all.flat();
    const sweep = Math.PI * (0.62 + 0.95 * k);
    const total = widthOf(line);
    let scale = 0;
    const ring = (s: number) => ({ rx: w / 2 - 100 * s, ry: h / (1 - Math.cos(sweep / 2)) - 100 * s });
    // A letra cresce até a frase ocupar a volta inteira.
    for (let i = 0, lo = 0, hi = Math.min(w, h) / 320; i < 24; i++) {
      scale = (lo + hi) / 2;
      const { rx, ry } = ring(scale);
      if (total * scale > sweep * Math.sqrt((rx * rx + ry * ry) / 2) * 0.98) hi = scale; else lo = scale;
    }
    const { rx, ry } = ring(scale);
    const N = 240, table: number[] = [0];
    const pt = (t: number): Pt => { const a = -sweep / 2 + sweep * t; return [w / 2 + rx * Math.sin(a), 100 * scale + ry - ry * Math.cos(a)]; };
    for (let i = 1; i <= N; i++) { const a = pt((i - 1) / N), b = pt(i / N); table.push(table[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const start = (table[N]! - total * scale) / 2;
    setLine(line, scale, along => {
      const goal = Math.max(0, Math.min(table[N]!, start + along));
      let i = 1; while (i < N && table[i]! < goal) i++;
      const f = (goal - table[i - 1]!) / Math.max(0.001, table[i]! - table[i - 1]!);
      const p = pt((i - 1 + f) / N), q = pt((i - 0.99 + f) / N);
      return { x: p[0], y: p[1], a: Math.atan2(q[1] - p[1], q[0] - p[0]) };
    });
  } else {
    const rise = Math.min(span(o.curve, k) * w, h * 0.45);
    const bend = span(o.curve, k) ? k * (rise / (span(o.curve, k) * w)) : 0;
    const inner = w * (1 - 2 * pad / 100);
    const f = breakLines(all, inner, h - rise);
    let y = (h - rise - f.height) / 2;
    f.lines.forEach((line, i) => {
      const s = f.scales[i]!, [top, foot] = inkOf(line);
      const wide = widthOf(line) * s;
      const x0 = style.align === "left" ? (w - inner) / 2 : style.align === "right" ? w - (w - inner) / 2 - wide : (w - wide) / 2;
      const base = y + (100 - top) * s;
      setLine(line, s, along => {
        const x = x0 + along, [d, slope] = baseline(o.curve, bend, x / w);
        return { x, y: base + d * w, a: Math.atan(slope) };
      });
      y += (foot - top + GAP) * s;
    });
  }
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const s of strokes) for (const [x, y] of s.pts) { x0 = Math.min(x0, x - s.width / 2); x1 = Math.max(x1, x + s.width / 2); y0 = Math.min(y0, y - s.width / 2); y1 = Math.max(y1, y + s.width / 2); }
  return { letters, strokes, ink: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } };
}

export type SketchPaint = { color: string | undefined; layers: BrushLayer[] };
/** Traços agrupados por cor, prontos para o SVG. */
export function paintSketch(sketch: Sketch, tip: BrushTip): SketchPaint[] {
  const by = new Map<string | undefined, BrushLayer[]>();
  for (const s of sketch.strokes) {
    const list = by.get(s.color) ?? [];
    if (!by.has(s.color)) by.set(s.color, list);
    for (const l of brushLayers(s.pts, s.width, tip, s.seed)) {
      const same = list.find(x => x.width === l.width);
      if (same) same.d += l.d; else list.push({ ...l });
    }
  }
  return [...by].map(([color, layers]) => ({ color, layers }));
}
