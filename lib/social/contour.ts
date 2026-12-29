import { simplifyPoints, type StrokePoint } from "./freehand";

/**
 * Risca em volta: segue a borda de uma máscara (pessoa, roupa, objeto) e devolve traços soltos, como quem
 * passa a caneta por cima da foto. Serve ao botão "Riscar em volta" do editor e aos traços prontos das
 * fotos da biblioteca (`content/social/tracos.json`, gerado por `scripts/tracos/gerar.ts`).
 */
export type Mask = { w: number; h: number; on: Uint8Array };

/** Aproxima do vizinho: abre e fecha buracos pequenos. */
function soften(m: Mask, r: number, need: number): Mask {
  const { w, h } = m, sum = new Uint32Array((w + 1) * (h + 1)), on = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sum[(y + 1) * (w + 1) + x + 1] = m.on[y * w + x]! + sum[y * (w + 1) + x + 1]! + sum[(y + 1) * (w + 1) + x]! - sum[y * (w + 1) + x]!;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    const n = sum[y1 * (w + 1) + x1]! - sum[y0 * (w + 1) + x1]! - sum[y1 * (w + 1) + x0]! + sum[y0 * (w + 1) + x0]!;
    on[y * w + x] = n >= (x1 - x0) * (y1 - y0) * need ? 1 : 0;
  }
  return { w, h, on };
}

/** Manchas ligadas, da maior para a menor. */
function islands(m: Mask): Array<{ size: number; mask: Mask }> {
  const { w, h } = m, seen = new Uint8Array(w * h), out: Array<{ size: number; mask: Mask }> = [];
  for (let s = 0; s < w * h; s++) {
    if (!m.on[s] || seen[s]) continue;
    const on = new Uint8Array(w * h), stack = [s];
    seen[s] = 1;
    let size = 0;
    while (stack.length) {
      const i = stack.pop()!, x = i % w;
      on[i] = 1; size++;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && m.on[j] && !seen[j]) { seen[j] = 1; stack.push(j); }
    }
    out.push({ size, mask: { w, h, on } });
  }
  return out.sort((a, b) => b.size - a.size);
}

/** Borda de fora de uma mancha, na ordem (vizinhança de Moore). */
function rim({ w, h, on }: Mask): StrokePoint[] {
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && on[y * w + x] === 1;
  const first = on.indexOf(1);
  if (first < 0) return [];
  const around: Array<[number, number]> = [[-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1]];
  const sx = first % w, sy = Math.floor(first / w);
  let x = sx, y = sy, from = 0;
  const out: StrokePoint[] = [{ x, y }];
  for (let guard = 0; guard < w * h * 4; guard++) {
    let moved = false;
    for (let k = 1; k <= 8; k++) {
      const d = (from + k) % 8, nx = x + around[d]![0], ny = y + around[d]![1];
      if (!at(nx, ny)) continue;
      x = nx; y = ny; from = (d + 4) % 8; moved = true;
      break;
    }
    if (!moved || (x === sx && y === sy)) break;
    out.push({ x, y });
  }
  return out;
}

const relaxRing = (pts: StrokePoint[], r: number): StrokePoint[] => pts.map((_, i) => {
  let x = 0, y = 0;
  for (let k = -r; k <= r; k++) { const p = pts[(i + k + pts.length) % pts.length]!; x += p.x; y += p.y; }
  return { x: x / (2 * r + 1), y: y / (2 * r + 1) };
});

export type TraceOptions = {
  /** Menor mancha que vale um traço, em fração da imagem. */
  least?: number;
  /** Quantas manchas no máximo. */
  most?: number;
  /** Fidelidade: quanto o traço pode fugir da borda, em fração do lado maior. */
  loose?: number;
};

/** Traços abertos, de 0 a 1000 na largura e na altura da máscara. */
export function traceMask(mask: Mask, o: TraceOptions = {}): StrokePoint[][] {
  const { least = 0.008, most = 4, loose = 0.007 } = o;
  const { w, h } = mask, side = Math.max(w, h), r = Math.max(1, Math.round(side * 0.006));
  const clean = soften(soften(mask, r, 0.5), r, 0.55);
  const out: StrokePoint[][] = [];
  for (const { size, mask: part } of islands(clean).slice(0, most)) {
    if (size < w * h * least) break;
    const ring = rim(part);
    if (ring.length < 24) continue;
    const soft = relaxRing(ring, Math.max(2, Math.round(side * 0.007)));
    // Onde a foto corta a pessoa não há borda para riscar.
    const edge = Math.max(2, side * 0.012);
    const inside = soft.map(p => p.x > edge && p.y > edge && p.x < w - 1 - edge && p.y < h - 1 - edge);
    const start = inside.indexOf(false);
    const runs: StrokePoint[][] = [];
    if (start < 0) {
      // Volta inteira: a caneta quase fecha, e para um pouco antes.
      runs.push(soft.slice(0, Math.round(soft.length * 0.985)));
    } else {
      let run: StrokePoint[] = [];
      for (let i = 0; i <= soft.length; i++) {
        const j = (start + i) % soft.length;
        if (inside[j] && i < soft.length) run.push(soft[j]!); else { if (run.length) runs.push(run); run = []; }
      }
    }
    for (const run of runs) {
      if (run.length < side * 0.06) continue;
      const pts = simplifyPoints(run, side * loose);
      out.push(pts.map(p => ({ x: Math.round((p.x / (w - 1)) * 1000), y: Math.round((p.y / (h - 1)) * 1000) })));
    }
  }
  return out;
}
