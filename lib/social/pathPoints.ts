import type { CanvasElement, CanvasPathEl, CanvasTextEl } from "./canvas";
import { PATH_VIEWBOX, smoothPathD, type StrokePoint } from "./freehand";

/**
 * Pontos de um traço livre. O `d` guardado é uma curva que passa pelos pontos (`smoothPathD`), então eles
 * podem ser lidos de volta e arrastados. Um elemento pode ter vários traços soltos (cada `M` começa um).
 */
export function pathStrokes(d: string): StrokePoint[][] {
  return d.split(/(?=M)/).filter(s => s.trim()).map(part => {
    const out: StrokePoint[] = [];
    const closed = /Z\s*$/i.test(part);
    for (const [, cmd, args] of part.matchAll(/([MLC])([^MLC]*)/g)) {
      const n = (args!.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number), step = cmd === "C" ? 6 : 2;
      for (let i = step; i <= n.length; i += step) out.push({ x: n[i - 2]!, y: n[i - 1]! });
    }
    // Forma fechada: a curva volta ao primeiro ponto, que não vira dois.
    if (closed && out.length > 2 && out[0]!.x === out.at(-1)!.x && out[0]!.y === out.at(-1)!.y) out.pop();
    return out;
  }).filter(s => s.length);
}
/** Como os pontos se ligam: em curva ou em linha reta, soltos ou de volta ao começo. */
export type StrokeJoin = Pick<CanvasPathEl, "closed" | "sharp">;
const r1 = (n: number) => Math.round(n * 10) / 10;
function strokeD(s: readonly StrokePoint[], { closed, sharp }: StrokeJoin): string {
  if (s.length < 3 || (!closed && !sharp)) return smoothPathD(s);
  if (sharp) return s.map((p, i) => `${i ? "L" : "M"}${r1(p.x)} ${r1(p.y)}`).join(" ") + (closed ? " Z" : "");
  const n = s.length, at = (i: number) => s[(i + n) % n]!;
  return `M${r1(s[0]!.x)} ${r1(s[0]!.y)} ` + s.map((p, i) => {
    const a = at(i - 1), c = at(i + 1), d = at(i + 2);
    return `C${r1(p.x + (c.x - a.x) / 6)} ${r1(p.y + (c.y - a.y) / 6)} ${r1(c.x - (d.x - p.x) / 6)} ${r1(c.y - (d.y - p.y) / 6)} ${r1(c.x)} ${r1(c.y)}`;
  }).join(" ") + " Z";
}
export const strokesD = (strokes: readonly StrokePoint[][], join: StrokeJoin = {}) => strokes.map(s => strokeD(s, join)).join(" ");

/** Refaz a caixa em volta dos traços sem mudar o desenho na página (vale também com giro). */
export function refitPath(el: CanvasPathEl, strokes: readonly StrokePoint[][]): Pick<CanvasPathEl, "x" | "y" | "w" | "h" | "d"> {
  const kx = el.w / PATH_VIEWBOX, ky = el.h / PATH_VIEWBOX;
  const fx = (x: number) => (el.flipX ? PATH_VIEWBOX - x : x), fy = (y: number) => (el.flipY ? PATH_VIEWBOX - y : y);
  const pts = strokes.map(s => s.map(p => ({ x: fx(p.x) * kx, y: fy(p.y) * ky })));
  const all = pts.flat(), pad = el.strokeWidth / 2 + 2;
  let x0 = Math.min(...all.map(p => p.x)) - pad, x1 = Math.max(...all.map(p => p.x)) + pad;
  let y0 = Math.min(...all.map(p => p.y)) - pad, y1 = Math.max(...all.map(p => p.y)) + pad;
  if (x1 - x0 < 24) { const c = (x0 + x1) / 2; x0 = c - 12; x1 = c + 12; }
  if (y1 - y0 < 24) { const c = (y0 + y1) / 2; y0 = c - 12; y1 = c + 12; }
  const w = x1 - x0, h = y1 - y0;
  // O giro é em torno do centro da caixa: o centro novo anda junto com a página.
  const a = ((el.rotation ?? 0) * Math.PI) / 180, dx = (x0 + x1 - el.w) / 2, dy = (y0 + y1 - el.h) / 2;
  const cx = el.x + el.w / 2 + dx * Math.cos(a) - dy * Math.sin(a), cy = el.y + el.h / 2 + dx * Math.sin(a) + dy * Math.cos(a);
  const norm = pts.map(s => s.map(p => ({ x: fx(((p.x - x0) / w) * PATH_VIEWBOX), y: fy(((p.y - y0) / h) * PATH_VIEWBOX) })));
  return { x: cx - w / 2, y: cy - h / 2, w, h, d: strokesD(norm, el) };
}

/** A linha de um texto que segue um traço, como desenho livre: serve para arrastar os pontos. */
export const followPath = (el: CanvasTextEl): CanvasPathEl => ({ id: el.id, type: "path", role: "decor", x: el.x, y: el.y, w: el.w, h: el.h, rotation: el.rotation, d: el.follow ?? "", color: el.color, strokeWidth: el.size });

/** Cópia com ids novos: o traço continua preso à cópia da foto; sem ela na cópia, fica solto. */
export function relinkTraces<T extends CanvasElement>(source: readonly CanvasElement[], copies: readonly T[]): T[] {
  return copies.map(el => {
    if (el.type !== "path" || !el.over) return el;
    const at = source.findIndex(s => s.id === el.over);
    return { ...el, over: at < 0 ? undefined : copies[at]!.id };
  });
}

/** Curva pelos pontos, em retas curtas, na escala pedida. */
export function curvePoints(stroke: readonly StrokePoint[], kx = 1, ky = 1, steps = 8, { closed, sharp }: StrokeJoin = {}): Array<[number, number]> {
  const p = stroke.map(q => ({ x: q.x * kx, y: q.y * ky }));
  if (p.length < 3) return p.map(q => [q.x, q.y]);
  if (sharp) return (closed ? [...p, p[0]!] : p).map(q => [q.x, q.y]);
  const out: Array<[number, number]> = [[p[0]!.x, p[0]!.y]];
  const n = p.length, near = (i: number) => (closed ? p[(i + n) % n] : p[i]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const b = p[i]!, c = near(i + 1)!, a = near(i - 1) ?? b, d = near(i + 2) ?? c;
    for (let k = 1; k <= steps; k++) {
      const t = k / steps, s = 1 - t;
      const f = (A: number, B: number, C: number, D: number) => s * s * s * B + 3 * s * s * t * (B + (C - A) / 6) + 3 * s * t * t * (C - (D - B) / 6) + t * t * t * C;
      out.push([f(a.x, b.x, c.x, d.x), f(a.y, b.y, c.y, d.y)]);
    }
  }
  return out;
}

/** Riscado por dentro de uma forma: linhas inclinadas, um pouco tortas, como quem pinta com a caneta. */
export function hatchStrokes(shape: ReadonlyArray<[number, number]>, gap: number, slope = -0.75): Array<Array<[number, number]>> {
  if (shape.length < 3 || gap < 2) return [];
  const cos = Math.cos(slope), sin = Math.sin(slope);
  const turned = shape.map(([x, y]): [number, number] => [x * cos + y * sin, -x * sin + y * cos]);
  const back = (x: number, y: number): [number, number] => [x * cos - y * sin, x * sin + y * cos];
  const ys = turned.map(p => p[1]), top = Math.min(...ys), foot = Math.max(...ys);
  const out: Array<Array<[number, number]>> = [];
  const wob = (i: number) => Math.sin(i * 12.9898) * 0.5;
  for (let y = top + gap * 0.6, i = 0; y < foot && i < 400; y += gap, i++) {
    const hits: number[] = [];
    for (let k = 0; k < turned.length; k++) {
      const a = turned[k]!, b = turned[(k + 1) % turned.length]!;
      if ((a[1] <= y) !== (b[1] <= y)) hits.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    }
    hits.sort((a, b) => a - b);
    for (let k = 0; k + 1 < hits.length; k += 2) {
      const l = hits[k]! + gap * 0.35, r = hits[k + 1]! - gap * 0.35;
      if (r - l < gap * 0.6) continue;
      out.push([back(l, y + wob(i) * gap * 0.4), back((l + r) / 2, y + wob(i + 9) * gap * 0.25), back(r, y + wob(i + 3) * gap * 0.4)]);
    }
  }
  return out;
}

/** O ponto da página cai dentro da forma cheia? Serve para o texto por cima escolher a cor que contrasta. */
export function insidePath(el: CanvasPathEl, px: number, py: number): boolean {
  const x = ((el.flipX ? el.x + el.w - px : px - el.x) / el.w) * PATH_VIEWBOX, y = ((el.flipY ? el.y + el.h - py : py - el.y) / el.h) * PATH_VIEWBOX;
  let inside = false;
  for (const stroke of pathStrokes(el.d)) {
    const pts = curvePoints(stroke, 1, 1, 6, { closed: true, sharp: el.sharp });
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [ax, ay] = pts[i]!, [bx, by] = pts[j]!;
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
  }
  return inside;
}
