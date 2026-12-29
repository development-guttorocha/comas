/**
 * Pontas de desenho: transformam a linha do meio de um traço nos caminhos que o SVG pinta.
 * Servem à letra desenhada (`sketch.ts`) e à caneta livre (`FreehandLayer`). Sempre o mesmo desenho
 * para o mesmo traço, para a tela e o PNG saírem iguais.
 */
export const BRUSH_TIPS = ["caneta", "giz", "pincel"] as const;
export type BrushTip = (typeof BRUSH_TIPS)[number];
export const TIP_LABELS: Record<BrushTip, string> = { caneta: "Caneta", giz: "Giz", pincel: "Pincel seco" };
export type BrushLayer = { d: string; width: number };
type Pt = [number, number];

const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const n1 = (v: number) => Math.round(v * 10) / 10;
const line = (pts: readonly Pt[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${n1(x)} ${n1(y)}`).join("");

/** Pontos a cada `gap` px, com a direção em cada um. */
function even(pts: readonly Pt[], gap: number): Array<{ x: number; y: number; nx: number; ny: number }> {
  const flat: Pt[] = [];
  let carry = 0;
  pts.forEach((p, i) => {
    if (!i) { flat.push(p); return; }
    const q = pts[i - 1]!, len = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (!len) return;
    let at = gap - carry;
    while (at < len) { flat.push([q[0] + ((p[0] - q[0]) * at) / len, q[1] + ((p[1] - q[1]) * at) / len]); at += gap; }
    carry = len - (at - gap);
  });
  const end = pts.at(-1)!;
  const last = flat.at(-1)!;
  if (Math.hypot(end[0] - last[0], end[1] - last[1]) > gap * 0.3) flat.push(end);
  return flat.map(([x, y], i) => {
    const a = flat[Math.max(0, i - 1)]!, b = flat[Math.min(flat.length - 1, i + 1)]!;
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    return { x, y, nx: -dy / len, ny: dx / len };
  });
}

export function brushLayers(pts: readonly Pt[], width: number, tip: BrushTip, seed = 1): BrushLayer[] {
  if (!pts.length) return [];
  const w = Math.max(1, width);
  const rand = dice(seed * 7919 + 13);
  let length = 0;
  for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
  if (length < w * 0.4) {
    // Pingo: um tracinho curto e gordo.
    const [x, y] = pts[0]!;
    return [{ d: line([[x - w * 0.1, y - w * 0.06], [x + w * 0.12, y + w * 0.08]]), width: n1(w * 1.25) }];
  }
  if (tip === "caneta" || w < 5) return [{ d: line(pts), width: n1(w) }];
  const path = even(pts, Math.max(2.5, w * 0.2));
  const n = path.length;
  const out: BrushLayer[] = [];
  const add = (width: number, d: string) => { const s = out.find(l => l.width === width); if (s) s.d += d; else out.push({ width, d }); };
  /** Ondulação macia ao longo do traço, entre -1 e 1. */
  const sway = () => { const a = rand() * 7, b = rand() * 7, f = 0.16 + rand() * 0.14; return (i: number) => (Math.sin(i * f + a) + Math.sin(i * f * 2.7 + b)) / 2; };
  if (tip === "giz") {
    // Miolo cheio e dois fios na borda, que engordam e afinam: o grão vem da máscara.
    add(n1(w * 0.84), line(path.map(p => [p.x, p.y])));
    for (const side of [-1, 1]) {
      const wave = sway();
      add(n1(w * 0.26), line(path.map((p, i) => { const o = side * w * (0.37 + wave(i) * 0.06 + (rand() - 0.5) * 0.025); return [p.x + p.nx * o, p.y + p.ny * o]; })));
    }
    return out;
  }
  // Pincel seco: cerdas lado a lado, cheias no começo; no fim algumas secam antes e abrem riscos finos.
  const count = Math.max(5, Math.min(11, Math.round(w / 4.2)));
  const fat = n1((w / count) * 1.45);
  const step = Math.max(2.5, w * 0.2);
  for (let b = 0; b < count; b++) {
    const lane = (b + 0.5) / count - 0.5, wave = sway();
    const from = Math.floor((rand() * w * 0.3) / step);
    const dry = rand() < 0.42;
    const to = n - Math.floor(dry ? n * (0.12 + rand() * 0.3) : (rand() * w * 0.35) / step);
    const pts: Pt[] = [];
    for (let i = from; i < to; i++) {
      const p = path[i]!, o = (lane * 0.92 + wave(i) * 0.014) * w;
      pts.push([p.x + p.nx * o, p.y + p.ny * o]);
    }
    if (pts.length > 1) add(fat, line(pts));
  }
  return out.length ? out : [{ d: line(pts), width: n1(w) }];
}
