/*
 * Bordas de caixa e de forma: ondulada (biscoito, selo, guardanapo) e tracejada.
 * O desenho sai do tamanho da caixa, para a onda fechar certa em qualquer proporção.
 */
export type DashKind = "edge" | "inside";

const n = (v: number) => Math.round(v * 10) / 10;

/** Meias-luas ao longo de um caminho de pontos já fechado. */
function bumps(points: Array<[number, number]>, bulge: number): string {
  let d = `M ${n(points[0]![0])} ${n(points[0]![1])}`;
  for (let i = 1; i <= points.length; i++) {
    const [ax, ay] = points[i - 1]!, [bx, by] = points[i % points.length]!;
    const r = (Math.hypot(bx - ax, by - ay) / 2) * bulge;
    d += ` A ${n(r)} ${n(r)} 0 0 1 ${n(bx)} ${n(by)}`;
  }
  return `${d} Z`;
}

/** Contorno ondulado de uma caixa `w` por `h`. `size`: largura de cada onda. As ondas não saem da caixa. */
export function wavyBox(w: number, h: number, size: number): string {
  const step = Math.max(8, Math.min(size, w / 2, h / 2)), inset = step * 0.42;
  const iw = Math.max(1, w - 2 * inset), ih = Math.max(1, h - 2 * inset);
  const nx = Math.max(1, Math.round(iw / step)), ny = Math.max(1, Math.round(ih / step));
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < nx; i++) pts.push([inset + (iw * i) / nx, inset]);
  for (let i = 0; i < ny; i++) pts.push([w - inset, inset + (ih * i) / ny]);
  for (let i = 0; i < nx; i++) pts.push([w - inset - (iw * i) / nx, h - inset]);
  for (let i = 0; i < ny; i++) pts.push([inset, h - inset - (ih * i) / ny]);
  return bumps(pts, 1.06);
}

/** Contorno ondulado de uma oval `w` por `h`, com ondas do mesmo tamanho na volta toda. */
export function wavyOval(w: number, h: number, size: number): string {
  const step = Math.max(8, Math.min(size, w / 3, h / 3)), a = w / 2 - step * 0.42, b = h / 2 - step * 0.42;
  const at = (t: number): [number, number] => [w / 2 + a * Math.cos(t), h / 2 + b * Math.sin(t)];
  const N = 720, len = [0];
  for (let i = 1; i <= N; i++) {
    const p = at(((i - 1) / N) * 2 * Math.PI), q = at((i / N) * 2 * Math.PI);
    len.push(len[i - 1]! + Math.hypot(q[0] - p[0], q[1] - p[1]));
  }
  const total = len[N]!, count = Math.max(6, Math.round(total / step)), pts: Array<[number, number]> = [];
  for (let k = 0, i = 0; k < count; k++) {
    const goal = (total * k) / count;
    while (len[i + 1]! < goal) i++;
    pts.push(at(((i + (goal - len[i]!) / (len[i + 1]! - len[i]! || 1)) / N) * 2 * Math.PI));
  }
  return bumps(pts, 1.06);
}

/** Distância do tracejado de dentro até a beira, proporcional à espessura. */
export const dashGap = (width: number) => Math.round(6 + width * 2.2);

/** Borda de uma caixa em CSS: lisa, tracejada na beira ou tracejada por dentro. */
export function edgeCss(width: number | undefined, color: string | undefined, dash?: DashKind): { border?: string; outline?: string; outlineOffset?: string } {
  if (!width || !color) return {};
  if (dash === "inside") return { outline: `${width}px dashed ${color}`, outlineOffset: `${-(dashGap(width) + width)}px` };
  return { border: `${width}px ${dash ? "dashed" : "solid"} ${color}` };
}
