import { parseMarks } from "./canvas";

/**
 * Letra deformada: o texto continua sendo texto, e o desenho sai dos contornos da fonte
 * (`content/social/contornos`, gerados por `scripts/fontes-cartaz/contornos.py`). Cada linha enche a
 * largura, o bloco enche a caixa e a página inteira de letras passa por uma deformação só.
 * Tudo aqui é conta pura e sempre igual: a tela, a capa e o PNG saem com o mesmo desenho.
 */

export const WARP_KINDS = ["reto", "bojo", "funil", "perspectiva", "onda", "bandeira", "leque", "torto", "abraco", "fuga"] as const;
export type WarpKind = (typeof WARP_KINDS)[number];
export const WARP_LABELS: Record<WarpKind, string> = {
  reto: "Bloco reto", bojo: "Bojo", funil: "Funil", perspectiva: "Perspectiva", onda: "Onda", bandeira: "Bandeira", leque: "Arco", torto: "Torto", abraco: "Abraço", fuga: "Fuga",
};

/** Fontes com contorno pronto: a primeira é a reserva de quando o texto usa outra. */
export const POSTER_FONTS: ReadonlyArray<{ family: string; styles: string; label: string }> = [
  { family: "Londrina Solid", styles: "100,300,400,900", label: "Recortada" },
  { family: "Protest Strike", styles: "400", label: "Faixa" },
  { family: "Protest Guerrilla", styles: "400", label: "Estêncil" },
  { family: "Anton", styles: "400", label: "Condensada" },
  { family: "Dela Gothic One", styles: "400", label: "Larga" },
  { family: "Pirata One", styles: "400", label: "Gótica" },
  { family: "New Rocker", styles: "400", label: "Espinho" },
  { family: "Modak", styles: "400", label: "Gorda" },
  { family: "Chango", styles: "400", label: "Desenho animado" },
  { family: "Bagel Fat One", styles: "400", label: "Fofa" },
  { family: "Caprasimo", styles: "400", label: "Serifa macia" },
  { family: "Ranchers", styles: "400", label: "Rancho" },
  { family: "Rammetto One", styles: "400", label: "Massinha" },
];
export const hasOutline = (family: string): boolean => POSTER_FONTS.some(f => f.family === family);
export const posterFont = (family: string | undefined): string => (POSTER_FONTS.some(f => f.family === family) ? family! : POSTER_FONTS[0]!.family);

export type GlyphFile = { family: string; cap: number; glyphs: Record<string, [advance: number, path: string]> };

/** `edge`: borda rasgada; `loose`: letras fora do prumo; `amount` negativo inverte a deformação. Todos de 0 a 100. */
export type WarpOptions = { kind: WarpKind; amount?: number; edge?: number; loose?: number; upper?: boolean; tracking?: number };
export type WarpPath = { color: string | undefined; d: string };

type Pt = [number, number];
type Letter = { ch: string; color: string | undefined };
type Word = { letters: Letter[]; width: number };

/** Contornos já achatados em retas, em unidades de maiúscula (altura 1, base em 0, y para baixo). */
const flat = new WeakMap<GlyphFile, Map<string, Pt[][]>>();
function contours(font: GlyphFile, ch: string): Pt[][] {
  let made = flat.get(font);
  if (!made) flat.set(font, (made = new Map()));
  const known = made.get(ch);
  if (known) return known;
  const out: Pt[][] = [];
  const at = (x: number, y: number): Pt => {
    const up = y / font.cap;
    // Acento e cedilha mais curtos: num bloco apertado eles não encostam na linha vizinha.
    return [x / font.cap, -(up > 1 ? 1 + (up - 1) * 0.55 : up < 0 ? up * 0.6 : up)];
  };
  let cur: Pt[] = [];
  let pen: Pt = [0, 0];
  for (const [, op, args] of (font.glyphs[ch]?.[1] ?? "").matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
    const n = args!.trim() ? args!.trim().split(" ").map(Number) : [];
    const p: Pt[] = [];
    for (let i = 0; i < n.length; i += 2) p.push([n[i]!, n[i + 1]!]);
    if (op === "M") { cur = [at(...p[0]!)]; out.push(cur); pen = p[0]!; }
    else if (op === "L") { cur.push(at(...p[0]!)); pen = p[0]!; }
    else if (op === "Q" || op === "C") {
      const a = pen, end = p[p.length - 1]!, steps = 6;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, s = 1 - t;
        const mix = (k: 0 | 1) => op === "Q"
          ? s * s * a[k] + 2 * s * t * p[0]![k] + t * t * end[k]
          : s * s * s * a[k] + 3 * s * s * t * p[0]![k] + 3 * s * t * t * p[1]![k] + t * t * t * end[k];
        cur.push(at(mix(0), mix(1)));
      }
      pen = end;
    }
  }
  const done = out.filter(c => c.length > 2);
  made.set(ch, done);
  return done;
}

const SPACE = 0.32;

/** Palavras com a cor de cada letra. `\n` separa as linhas escolhidas pela pessoa. */
function readWords(text: string, font: GlyphFile, upper: boolean, tracking: number): Word[][] {
  const lines: Word[][] = [[]];
  let word: Word | null = null;
  for (const run of parseMarks(text)) {
    for (const raw of upper ? run.text.toUpperCase() : run.text) {
      if (raw === "\n") { lines.push([]); word = null; continue; }
      if (/\s/.test(raw)) { word = null; continue; }
      const ch = font.glyphs[raw] ? raw : raw.normalize("NFD")[0]!;
      const glyph = font.glyphs[ch];
      if (!glyph) continue;
      if (!word) { word = { letters: [], width: 0 }; lines[lines.length - 1]!.push(word); }
      word.letters.push({ ch, color: run.color });
      word.width += glyph[0] / font.cap + tracking;
    }
  }
  return lines.filter(l => l.length);
}
const lineWidth = (line: Word[]) => line.reduce((a, w) => a + w.width, 0) + SPACE * (line.length - 1);

const tiny = (line: Word[]) => line.reduce((a, w) => a + w.letters.length, 0) < 4;

/** A quebra em `n` linhas mais parelhas (programação dinâmica sobre as palavras). */
function split(words: Word[], n: number): Word[][] {
  const goal = lineWidth(words) / n;
  const best: number[][] = Array.from({ length: n + 1 }, () => Array(words.length + 1).fill(Infinity) as number[]);
  const from: number[][] = best.map(r => r.map(() => 0));
  best[0]![0] = 0;
  for (let k = 1; k <= n; k++) {
    for (let end = k; end <= words.length; end++) {
      for (let start = k - 1; start < end; start++) {
        const line = words.slice(start, end);
        // Palavra miúda ("de", "é") sozinha viraria a maior do cartaz.
        const c = best[k - 1]![start]! + Math.log(lineWidth(line) / goal) ** 2 + (tiny(line) ? 1.5 : 0);
        if (c < best[k]![end]!) { best[k]![end] = c; from[k]![end] = start; }
      }
    }
  }
  const out: Word[][] = [];
  for (let k = n, end = words.length; k > 0; k--) { const start = from[k]![end]!; out.unshift(words.slice(start, end)); end = start; }
  return out;
}

const inkOf = (font: GlyphFile, line: Word[]): [number, number] => {
  let top = 0, foot = 0;
  for (const w of line) for (const l of w.letters) for (const c of contours(font, l.ch)) for (const [, y] of c) { top = Math.min(top, y); foot = Math.max(foot, y); }
  return [top, foot];
};
const GAP = 0.09;
/** Largura que conta para o tamanho da linha: a curta demais ganha espaço entre as palavras em vez de virar gigante. */
function sizes(lines: Word[][]): number[] {
  const widths = lines.map(lineWidth), mid = [...widths].sort((a, b) => a - b)[Math.floor(widths.length / 2)]!;
  return widths.map((width, i) => (lines[i]!.length > 1 ? Math.max(width, mid * 0.74) : Math.max(width, mid * 0.5)));
}
/** Altura do bloco quando cada linha enche a largura sem esticar. */
const naturalHeight = (font: GlyphFile, lines: Word[][], w: number) =>
  sizes(lines).reduce((acc, size, i) => { const [t, f] = inkOf(font, lines[i]!); return acc + ((f - t + GAP) * w) / size; }, 0);

/** Linhas do bloco: as da pessoa ou a quebra que menos estica a letra nesta caixa. */
export function warpLines(text: string, font: GlyphFile, w: number, h: number, upper = true, tracking = 0): Word[][] {
  const own = readWords(text, font, upper, tracking);
  if (own.length !== 1) return own;
  const words = own[0]!;
  let pick: Word[][] = own, least = Infinity;
  for (let n = 1; n <= Math.min(words.length, 9); n++) {
    const lines = split(words, n);
    // Letra de cartaz aguenta esticar para cima bem mais do que para os lados.
    const ratio = Math.log(h / naturalHeight(font, lines, w));
    const widths = lines.map(lineWidth);
    const cost = (ratio > 0 ? ratio * 0.8 : -ratio * 1.25) + Math.log(Math.max(...widths) / Math.min(...widths)) * 0.22 + (n > 1 ? lines.filter(tiny).length * 0.6 : 0);
    if (cost < least) { least = cost; pick = lines; }
  }
  return pick;
}

/** Borda e giro das letras passam um pouco do quadrado. */
const clamp = (t: number) => Math.max(0, t);

/** Deforma um ponto do quadrado 0–1. O resultado é reencaixado na caixa depois. */
function bend(kind: WarpKind, k: number, u: number, v: number): Pt {
  const x = u - 0.5, y = v - 0.5;
  switch (kind) {
    case "bojo": return k >= 0
      ? [x * (1 - k * 0.42 * (2 * y) ** 2), y * (1 - k * 0.3 * (2 * x) ** 2)]
      : [x * (1 + k * 0.34 * (1 - (2 * y) ** 2)), y * (1 + k * 0.42 * (1 - (2 * x) ** 2))];
    case "funil": { const t = clamp(k >= 0 ? v : 1 - v); return [x * (1 - Math.abs(k) * 0.5 * t ** 0.8), y - k * 0.16 * (2 * x) ** 2 * (0.4 + t)]; }
    case "perspectiva": { const t = clamp(k >= 0 ? v : 1 - v), a = Math.abs(k), far = 1 - a * 0.5; return [x * (far + (1 - far) * t), (k >= 0 ? 1 : -1) * t ** (1 + a * 0.7)]; }
    case "onda": return [x + k * 0.035 * Math.sin(v * Math.PI * 2), y + k * 0.13 * Math.sin(u * Math.PI * 2)];
    case "bandeira": { const s = k >= 0 ? u : 1 - u, a = Math.abs(k); return [x, y * (1 + a * 0.35 * s) - a * (0.24 * s + 0.07 * Math.sin(s * Math.PI * 2))]; }
    case "leque": { const span = Math.max(0.02, Math.abs(k)) * 2.7, r = 1.25 / Math.max(0.35, Math.abs(k)) + (k >= 0 ? 1 - v : v), a = x * span; return [r * Math.sin(a), (k >= 0 ? -1 : 1) * r * Math.cos(a)]; }
    case "torto": return [x - k * 0.16 * y, y - k * 0.26 * x + k * 0.07 * x * y];
    // Um lado reto e o outro cavado em cúpula: a letra das pontas cresce em volta do que está no meio.
    case "abraco": { const dome = Math.max(0, 1 - (2 * x) ** 2) ** 0.62 * Math.abs(k) * 0.72; return [x, k >= 0 ? v * (1 - dome) : 1 - (1 - v) * (1 - dome)]; }
    // Fachada vista de lado: uma ponta perto e enorme, a outra longe e pequena, com a base reta.
    case "fuga": { const a = Math.abs(k) * 1.7, s = k >= 0 ? u : 1 - u, near = 1 / (1 + a * s), t = s * (1 + a) * near; return [(k >= 0 ? t : 1 - t) - 0.5, 1 - (1 - v) * near]; }
    default: return [x, y];
  }
}

/** Ruído macio entre -1 e 1, sempre o mesmo no mesmo lugar. */
const hash = (i: number, j: number, s: number) => {
  let t = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(s, 1274126177);
  t = Math.imul(t ^ (t >>> 13), 1274126177);
  return ((t ^ (t >>> 16)) >>> 0) / 2147483648 - 1;
};
function noise(x: number, y: number, s: number): number {
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j;
  const u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j + 1, s) * (1 - u) + hash(i + 1, j + 1, s) * u) * v;
}

/** Onde a página deformada cai, para reencaixar na caixa. */
function reach(kind: WarpKind, k: number): [x0: number, x1: number, y0: number, y1: number] {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i <= 24; i++) for (let j = 0; j <= 24; j++) {
    const [x, y] = bend(kind, k, i / 24, j / 24);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return [x0, x1, y0, y1];
}

/** Placa atrás da letra: o contorno da caixa com a mesma deformação. A folga e os cantos saem da espessura da linha. */
export function warpPlate(w: number, h: number, kind: WarpKind, amount = 60): string {
  const k = Math.max(-1, Math.min(1, amount / 100)), [x0, x1, y0, y1] = reach(kind, k), n = 24, pts: Pt[] = [];
  for (let i = 0; i < n; i++) pts.push([i / n, 0]);
  for (let i = 0; i < n; i++) pts.push([1, i / n]);
  for (let i = 0; i < n; i++) pts.push([1 - i / n, 1]);
  for (let i = 0; i < n; i++) pts.push([0, 1 - i / n]);
  return `${pts.map(([u, v], i) => { const [a, b] = bend(kind, k, u, v); return `${i ? "L" : "M"}${(((a - x0) / (x1 - x0)) * w).toFixed(1)} ${(((b - y0) / (y1 - y0)) * h).toFixed(1)}`; }).join("")}Z`;
}

/** Desenho do texto na caixa `w` × `h`, um caminho por cor. */
export function warpText(text: string, font: GlyphFile, w: number, h: number, o: WarpOptions): WarpPath[] {
  const k = Math.max(-1, Math.min(1, (o.amount ?? 60) / 100));
  const [x0, x1, y0, y1] = reach(o.kind, k);
  // No arco a faixa de letras é bem mais comprida e baixa do que a caixa em volta dela.
  const lines = warpLines(text, font, w, o.kind === "leque" ? h / (y1 - y0) : h, o.upper ?? true, o.tracking ?? 0);
  if (!lines.length) return [];
  const loose = Math.max(0, o.loose ?? 0) / 100;
  const wide = sizes(lines);
  const spans = lines.map((line, i) => {
    const [top, foot] = inkOf(font, line);
    const spare = wide[i]! - lineWidth(line);
    // A sobra vai primeiro para os espaços e depois alarga as letras: sem o teto, "O SUS" abre um buraco no meio.
    const gaps = line.length - 1;
    const extra = gaps ? Math.min(spare / gaps, 0.22) : 0;
    const stretchX = gaps ? wide[i]! / (lineWidth(line) + extra * gaps) : 1;
    // Palavra sozinha abre as letras.
    return { top, foot, scale: w / wide[i]!, stretchX, space: SPACE + extra, open: line.length > 1 ? 0 : spare / Math.max(1, line[0]!.letters.length - 1) };
  });
  const total = spans.reduce((a, s) => a + (s.foot - s.top) * s.scale, 0) + spans.slice(1).reduce((a, s) => a + GAP * s.scale, 0);
  const stretch = h / total;

  const torn = (Math.max(0, o.edge ?? 0) / 100) * Math.min(11, (h / lines.length) * 0.1);
  const place = (x: number, y: number): Pt => {
    const [a, b] = bend(o.kind, k, x / w, y / h);
    const px = ((a - x0) / (x1 - x0)) * w, py = ((b - y0) / (y1 - y0)) * h;
    if (!torn) return [px, py];
    return [
      px + torn * (noise(px / 26, py / 26, 1) * 0.62 + noise(px / 6, py / 6, 2) * 0.5),
      py + torn * (noise(px / 26, py / 26, 3) * 0.62 + noise(px / 6, py / 6, 4) * 0.5),
    ];
  };
  const step = torn ? 7 : 20;
  const paths = new Map<string | undefined, string[]>();
  let y = 0, count = 0;
  lines.forEach((line, i) => {
    const { top, foot, scale, stretchX, space, open } = spans[i]!;
    if (i) y += GAP * scale * stretch;
    const base = y - top * scale * stretch;
    let x = 0;
    for (const word of line) {
      for (const { ch, color } of word.letters) {
        const adv = font.glyphs[ch]![0] / font.cap, seed = ++count;
        const turn = loose * 0.13 * hash(seed, 7, 9), grow = 1 + loose * 0.13 * hash(seed, 3, 5), lift = loose * 0.07 * hash(seed, 1, 8);
        const cos = Math.cos(turn) * grow, sin = Math.sin(turn) * grow;
        const d: string[] = [];
        for (const contour of contours(font, ch)) {
          const pts = contour.map(([gx, gy]): Pt => {
            const ox = gx - adv / 2, oy = gy + 0.5;
            return [(x + adv / 2 + ox * cos - oy * sin) * scale * stretchX, base + (oy * cos + ox * sin - 0.5 + lift) * scale * stretch];
          });
          let out = "";
          pts.forEach((p, n) => {
            const q = pts[(n + 1) % pts.length]!;
            const parts = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step));
            for (let m = 0; m < parts; m++) {
              const [a, b] = place(p[0] + ((q[0] - p[0]) * m) / parts, p[1] + ((q[1] - p[1]) * m) / parts);
              out += `${out ? "L" : "M"}${a.toFixed(1)} ${b.toFixed(1)}`;
            }
          });
          d.push(`${out}Z`);
        }
        const held = paths.get(color);
        if (held) held.push(...d); else paths.set(color, d);
        x += adv + (o.tracking ?? 0) + open;
      }
      x += space;
    }
    y += (foot - top) * scale * stretch;
  });
  return [...paths].map(([color, d]) => ({ color, d: d.join("") }));
}
