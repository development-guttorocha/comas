import type { CanvasColor, CanvasElement, CanvasPathEl, Frame } from "./canvas";
import { freeLine, type DoodleLook } from "./doodles";
import { strokesD } from "./pathPoints";

/**
 * Traço que abraça: um risco só em volta de várias caixas, que contorna os degraus entre elas. O resultado
 * é um `path` fechado comum, com os pontos para arrastar, a ponta, a cor e a espessura do editor.
 */
type Pt = readonly [number, number];
type Box = Frame & { rotation?: number };

/** A caixa em pé que cobre a peça, já com o giro dela. */
function upright({ x, y, w, h, rotation = 0 }: Box): Frame {
  const a = (rotation * Math.PI) / 180, cos = Math.abs(Math.cos(a)), sin = Math.abs(Math.sin(a));
  const W = w * cos + h * sin, H = w * sin + h * cos;
  return { x: x + (w - W) / 2, y: y + (h - H) / 2, w: W, h: H };
}
const touch = (a: Frame, b: Frame) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Cantos da união das caixas, um laço por ilha, no sentido do relógio. Buracos ficam de fora. */
export function unionLoops(boxes: readonly Frame[]): Pt[][] {
  const xs = [...new Set(boxes.flatMap(b => [b.x, b.x + b.w]))].sort((a, b) => a - b), ys = [...new Set(boxes.flatMap(b => [b.y, b.y + b.h]))].sort((a, b) => a - b);
  const full = (i: number, j: number) => i >= 0 && j >= 0 && i < xs.length - 1 && j < ys.length - 1 && boxes.some(b => b.x <= xs[i]! && b.x + b.w >= xs[i + 1]! && b.y <= ys[j]! && b.y + b.h >= ys[j + 1]!);
  // Cada lado entre cheio e vazio vira uma seta com o cheio à direita; as setas se ligam pelas pontas.
  const next = new Map<string, string[]>(), key = (i: number, j: number) => `${i},${j}`;
  const add = (a: string, b: string) => next.set(a, [...(next.get(a) ?? []), b]);
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    if (!full(i, j)) continue;
    if (!full(i, j - 1)) add(key(i, j), key(i + 1, j));
    if (!full(i + 1, j)) add(key(i + 1, j), key(i + 1, j + 1));
    if (!full(i, j + 1)) add(key(i + 1, j + 1), key(i, j + 1));
    if (!full(i - 1, j)) add(key(i, j + 1), key(i, j));
  }
  const loops: Pt[][] = [];
  while (next.size) {
    const start = next.keys().next().value!, at: Pt[] = [];
    let k = start;
    do {
      const [i, j] = k.split(",").map(Number) as [number, number];
      at.push([xs[i]!, ys[j]!]);
      const out = next.get(k)!, to = out.pop()!;
      if (!out.length) next.delete(k);
      k = to;
    } while (k !== start && next.has(k));
    const corners = at.filter((p, i) => {
      const a = at[(i + at.length - 1) % at.length]!, b = at[(i + 1) % at.length]!;
      return !((a[0] === p[0] && p[0] === b[0]) || (a[1] === p[1] && p[1] === b[1]));
    });
    const area = corners.reduce((s, p, i) => { const q = corners[(i + 1) % corners.length]!; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
    if (area > 0) loops.push(corners);
  }
  return loops;
}

/** Cantos arredondados e lados um pouco tortos, como quem passa o pincel sem régua. */
export function rounded(corners: readonly Pt[], radius: number, wobble = 0): Pt[] {
  const n = corners.length, out: Pt[] = [];
  const side = (i: number) => { const a = corners[i % n]!, b = corners[(i + 1) % n]!; return Math.hypot(b[0] - a[0], b[1] - a[1]); };
  const r = corners.map((_, i) => Math.min(radius, side((i + n - 1) % n) / 2.6, side(i) / 2.6));
  for (let i = 0; i < n; i++) {
    const p = corners[i]!, a = corners[(i + n - 1) % n]!, b = corners[(i + 1) % n]!, inn = side((i + n - 1) % n), go = side(i);
    const u: Pt = [(a[0] - p[0]) / inn, (a[1] - p[1]) / inn], v: Pt = [(b[0] - p[0]) / go, (b[1] - p[1]) / go], k = r[i]!;
    // Quarto de volta: do lado que chega ao lado que sai, com o centro para dentro da quina.
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const s = 1 - Math.sin((t * Math.PI) / 2), c = 1 - Math.cos((t * Math.PI) / 2);
      out.push([p[0] + (u[0] * s + v[0] * c) * k, p[1] + (u[1] * s + v[1] * c) * k]);
    }
    const free = go - k - r[(i + 1) % n]!, steps = Math.floor(free / 150);
    for (let q = 1; q < steps; q++) {
      const d = k + (free * q) / steps, off = Math.sin(i * 7.3 + q * 2.4) * wobble;
      out.push([p[0] + v[0] * d - v[1] * off, p[1] + v[1] * d + v[0] * off]);
    }
  }
  return out;
}

export type HugLook = DoodleLook & { pad?: number; radius?: number };
/** O risco em volta das caixas. Caixas soltas ganham um laço cada, no mesmo desenho. */
export function hugBoxes(boxes: readonly Box[], color: CanvasColor, { pad = 26, radius = 46, ...o }: HugLook = {}): CanvasPathEl {
  const look = { strokeWidth: 14, tip: "pincel" as const, ...o };
  const loops = unionLoops(boxes.map(upright).map(b => ({ x: b.x - pad, y: b.y - pad, w: b.w + 2 * pad, h: b.h + 2 * pad }))).map(l => rounded(l, radius, look.strokeWidth * 0.22));
  const line = freeLine(loops, color, look);
  const at = loops.map(l => l.map(([x, y]) => ({ x: ((x - line.x) / line.w) * 1000, y: ((y - line.y) / line.h) * 1000 })));
  return { ...line, closed: true, d: strokesD(at, { closed: true }) };
}

/** A foto e as que encostam nela, de uma em uma: é o conjunto que o traço abraça. */
export function photosTogether(elements: readonly CanvasElement[], id: string): CanvasElement[] {
  const photos = elements.filter(el => el.type === "image" && !(el.w >= 1000 && el.h >= 1000)), first = photos.find(el => el.id === id);
  if (!first) return elements.filter(el => el.id === id);
  const found = [first];
  for (let i = 0; i < found.length; i++) for (const el of photos) if (!found.includes(el) && touch(upright(found[i]!), upright(el))) found.push(el);
  return found;
}
