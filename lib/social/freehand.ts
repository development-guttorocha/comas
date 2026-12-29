/**
 * Caneta de desenho livre: transforma os pontos de um arrasto (coordenadas do slide)
 * num elemento `path` suavizado, com o traço normalizado num viewBox 0..1000.
 */
import type { BrushTip } from "./brush";
import type { CanvasColor, CanvasPathEl, CanvasRole } from "./canvas";

export type StrokePoint = { x: number; y: number };

/** Tamanho do viewBox em que o `d` do elemento path é guardado. */
export const PATH_VIEWBOX = 1000;

export type PenKind = "caneta" | "marcador" | "giz" | "pincel";

/** Estilos da caneta: a caneta é fina e opaca; o marcador é grosso e translúcido. */
export const PEN_STYLES: Record<PenKind, { label: string; strokeWidth: number; opacity: number; min: number; max: number; tip?: BrushTip; shade?: number }> = {
  caneta: { label: "Traço de caneta", strokeWidth: 8, opacity: 1, min: 2, max: 30 },
  marcador: { label: "Marcador", strokeWidth: 34, opacity: 0.5, min: 14, max: 80 },
  giz: { label: "Giz", strokeWidth: 12, opacity: 1, min: 6, max: 60, tip: "giz", shade: 45 },
  pincel: { label: "Pincel seco", strokeWidth: 26, opacity: 1, min: 10, max: 90, tip: "pincel" },
};

/** Tira pontos repetidos ou colados demais (o dedo gera muitos eventos quase no mesmo lugar). */
export function dedupePoints(points: readonly StrokePoint[], minDist = 1.5): StrokePoint[] {
  const out: StrokePoint[] = [];
  for (const p of points) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const last = out.at(-1);
    if (last && Math.hypot(p.x - last.x, p.y - last.y) < minDist) continue;
    out.push({ x: p.x, y: p.y });
  }
  // Garante que o ponto final do arrasto fique no traço.
  const tail = points.at(-1);
  const last = out.at(-1);
  if (tail && last && out.length > 1 && (tail.x !== last.x || tail.y !== last.y) && Number.isFinite(tail.x) && Number.isFinite(tail.y)) {
    out[out.length - 1] = { x: tail.x, y: tail.y };
  }
  return out;
}

/** Média móvel leve (mantém as pontas) para tirar o tremido do mouse/dedo. */
export function relaxPoints(points: readonly StrokePoint[], passes = 1): StrokePoint[] {
  let pts = points.map(p => ({ ...p }));
  for (let k = 0; k < passes; k++) {
    if (pts.length < 3) return pts;
    pts = pts.map((p, i) => {
      if (i === 0 || i === pts.length - 1) return p;
      const a = pts[i - 1]!;
      const b = pts[i + 1]!;
      return { x: (a.x + 2 * p.x + b.x) / 4, y: (a.y + 2 * p.y + b.y) / 4 };
    });
  }
  return pts;
}

function distToSegment(p: StrokePoint, a: StrokePoint, b: StrokePoint) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (!len2) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Ramer–Douglas–Peucker: reduz os pontos mantendo o desenho dentro de `tolerance` px. */
export function simplifyPoints(points: readonly StrokePoint[], tolerance = 1.5): StrokePoint[] {
  if (points.length <= 2) return points.map(p => ({ ...p }));
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, points.length - 1]];
  while (stack.length) {
    const [first, last] = stack.pop()!;
    let maxD = 0;
    let index = -1;
    for (let i = first + 1; i < last; i++) {
      const d = distToSegment(points[i]!, points[first]!, points[last]!);
      if (d > maxD) {
        maxD = d;
        index = i;
      }
    }
    if (index > 0 && maxD > tolerance) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }
  return points.filter((_, i) => keep[i]).map(p => ({ ...p }));
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Curva suave passando pelos pontos (Catmull-Rom convertida em Bézier cúbica).
 * Um ponto só vira um pingo (`M x y L x y`, que a ponta redonda desenha como bolinha).
 */
export function smoothPathD(points: readonly StrokePoint[]): string {
  if (!points.length) return "";
  const p = points;
  const head = `M${r1(p[0]!.x)} ${r1(p[0]!.y)}`;
  if (p.length === 1) return `${head} L${r1(p[0]!.x)} ${r1(p[0]!.y)}`;
  if (p.length === 2) return `${head} L${r1(p[1]!.x)} ${r1(p[1]!.y)}`;
  const parts = [head];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] ?? p[i]!;
    const p1 = p[i]!;
    const p2 = p[i + 1]!;
    const p3 = p[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    parts.push(`C${r1(c1x)} ${r1(c1y)} ${r1(c2x)} ${r1(c2y)} ${r1(p2.x)} ${r1(p2.y)}`);
  }
  return parts.join(" ");
}

/** Pontos de um arrasto já limpos e suavizados (usado na prévia ao vivo e no elemento final). */
export function cleanStroke(points: readonly StrokePoint[], tolerance = 1.5): StrokePoint[] {
  return simplifyPoints(relaxPoints(dedupePoints(points), 2), tolerance);
}

/** Lê os pares de números de um `d` gerado por `smoothPathD` (só comandos absolutos M/L/C). */
export function pathNumbers(d: string): number[] {
  return (d.match(/-?\d+(?:\.\d+)?(?:e-?\d+)?/gi) ?? []).map(Number);
}

let seq = 0;
function pathId() {
  seq = (seq + 1) % 1e6;
  return `p_${Date.now().toString(36)}${seq.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Cria o elemento `path` a partir dos pontos do arrasto (coordenadas do slide).
 * A caixa abraça o traço com folga de meia espessura; o `d` vai para 0..1000 na caixa.
 * Retorna null se não houver ponto válido.
 */
export function pathElFromStroke(
  points: readonly StrokePoint[],
  opts: { color: CanvasColor; strokeWidth: number; opacity?: number; roughness?: number; role?: CanvasRole; tip?: BrushTip; shade?: number },
): CanvasPathEl | null {
  const sw = Math.max(1, opts.strokeWidth);
  const pts = cleanStroke(points, Math.max(0.8, Math.min(3, sw * 0.12)));
  if (!pts.length) return null;
  const xs = pts.map(p => p.x);
  const ys = pts.map(p => p.y);
  const pad = sw / 2 + 2;
  const MIN = Math.max(24, sw + 4);
  let x0 = Math.min(...xs) - pad;
  let x1 = Math.max(...xs) + pad;
  let y0 = Math.min(...ys) - pad;
  let y1 = Math.max(...ys) + pad;
  if (x1 - x0 < MIN) {
    const c = (x0 + x1) / 2;
    x0 = c - MIN / 2;
    x1 = c + MIN / 2;
  }
  if (y1 - y0 < MIN) {
    const c = (y0 + y1) / 2;
    y0 = c - MIN / 2;
    y1 = c + MIN / 2;
  }
  const x = Math.floor(x0);
  const y = Math.floor(y0);
  const w = Math.ceil(x1) - x;
  const h = Math.ceil(y1) - y;
  const norm = pts.map(p => ({ x: ((p.x - x) / w) * PATH_VIEWBOX, y: ((p.y - y) / h) * PATH_VIEWBOX }));
  const el: CanvasPathEl = {
    id: pathId(),
    type: "path",
    role: opts.role ?? "free",
    x,
    y,
    w,
    h,
    rotation: 0,
    d: smoothPathD(norm),
    color: opts.color,
    strokeWidth: Math.round(sw * 10) / 10,
  };
  if (opts.opacity !== undefined && opts.opacity < 1) el.opacity = opts.opacity;
  if (opts.tip) el.tip = opts.tip;
  if (opts.shade) el.shade = opts.shade;
  if (opts.roughness) el.roughness = opts.roughness;
  return el;
}
