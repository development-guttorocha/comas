/**
 * Traço grosso com contorno: cobra, fumaça, fita, corda. A linha do meio continua sendo o traço editável;
 * aqui ela vira pedaços pintados em ordem, para a volta de cima cobrir a de baixo quando o traço se cruza.
 */
type Pt = readonly [number, number];
export type TubeLayer = { kind: "edge" | "body" | "dash"; d: string; width?: number };

const n1 = (v: number) => Math.round(v * 10) / 10;
const poly = (pts: readonly Pt[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${n1(x)} ${n1(y)}`).join("") + "Z";

/** Pontos a cada `gap` px. */
function even(pts: readonly Pt[], gap: number): Pt[] {
  const out: Pt[] = [];
  let left = 0;
  pts.forEach((p, i) => {
    if (!i) { out.push(p); return; }
    const q = pts[i - 1]!, len = Math.hypot(p[0] - q[0], p[1] - q[1]);
    let at = gap - left;
    for (; at <= len; at += gap) out.push([q[0] + ((p[0] - q[0]) * at) / len, q[1] + ((p[1] - q[1]) * at) / len]);
    left = len - (at - gap);
  });
  const end = pts.at(-1)!, last = out.at(-1)!;
  if (Math.hypot(end[0] - last[0], end[1] - last[1]) > gap * 0.35) out.push(end);
  return out;
}

export function tubeLayers(line: readonly Pt[], o: { width: number; edge: number; taper?: number; dash?: boolean; /** Anel: sem ponta redonda na emenda. */ loop?: boolean; /** Sem ponta redonda e sem linha na ponta: emenda com outro pedaço por baixo. */ butt?: boolean }): TubeLayer[] {
  const { width, edge, taper = 0, dash, loop, butt } = o;
  if (line.length < 2) return [];
  const gap = Math.max(3, Math.min(14, width * 0.16));
  const p = even(line, gap), n = p.length;
  if (n < 3) return [];
  const dir = p.map((_, i): Pt => {
    const a = p[i ? i - 1 : loop ? n - 2 : 0]!, b = p[i < n - 1 ? i + 1 : loop ? 1 : n - 1]!, len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  });
  /** Meia largura em cada ponto: a ponta afina na metade final (ou inicial) do traço. */
  const half = p.map((_, i) => {
    const t = i / (n - 1), k = Math.max(0, ((taper < 0 ? 1 - t : t) - 0.42) / 0.58);
    return (width / 2) * (1 - (Math.abs(taper) / 100) * 0.94 * k ** 1.4);
  });
  // A ponta que afina termina sempre redonda; a emenda fica na outra.
  const open0 = butt && taper >= 0, open1 = butt && taper <= 0;
  const side = (i: number, r: number, s: number): Pt => [p[i]![0] - dir[i]![1] * r * s, p[i]![1] + dir[i]![0] * r * s];
  const cap = (i: number, r: number, out: 1 | -1): Pt[] => Array.from({ length: 7 }, (_, k) => {
    const a = ((k + 1) / 8) * Math.PI, c = Math.cos(a) * r, s = Math.sin(a) * r * out;
    return [p[i]![0] + dir[i]![0] * s - dir[i]![1] * c * out, p[i]![1] + dir[i]![1] * s + dir[i]![0] * c * out];
  });
  const strip = (from: number, to: number, extra: number): string => {
    const at = Array.from({ length: to - from + 1 }, (_, k) => from + k);
    return poly([
      ...(from === 0 && !loop && !open0 ? cap(0, half[0]! + extra, -1) : []),
      ...at.map(i => side(i, half[i]! + extra, 1)),
      ...(to === n - 1 && !loop && !open1 ? cap(to, half[to]! + extra, 1) : []),
      ...at.reverse().map(i => side(i, half[i]! + extra, -1)),
    ]);
  };
  const size = Math.max(3, Math.round((width * 2.6) / gap)), count = Math.max(1, Math.round((n - 1) / size));
  const cut = (k: number) => Math.round(((n - 1) * k) / count);
  const out: TubeLayer[] = [];
  const beat = Math.max(4, Math.round((width * 0.9) / gap));
  for (let k = 0; k < count; k++) {
    const from = cut(k), to = cut(k + 1);
    // Na emenda, o contorno para um ponto antes, para não riscar a peça de baixo.
    if (edge > 0) out.push({ kind: "edge", d: strip(open0 && !from ? 1 : from, open1 && to === n - 1 ? to - 1 : to, edge) });
    // Um ponto para trás: o miolo emenda no pedaço anterior sem linha no meio.
    out.push({ kind: "body", d: strip(Math.max(0, from - 1), to, 0) });
    if (!dash) continue;
    let d = "";
    for (let i = from; i < to; i++) if (i % beat < beat * 0.42 && i > 1 && i < n - 3) d += `M${n1(p[i]![0])} ${n1(p[i]![1])}L${n1(p[i + 1]![0])} ${n1(p[i + 1]![1])}`;
    if (d) out.push({ kind: "dash", d, width: n1(Math.max(2, width * 0.1)) });
  }
  return out;
}
