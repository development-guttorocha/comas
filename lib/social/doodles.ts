import type { CanvasColor, CanvasPathEl, Frame } from "./canvas";
import type { StrokePoint } from "./freehand";
import { strokesD } from "./pathPoints";

/**
 * Rabiscos feitos de traços: cada um é um elemento `path`, com pontos que a pessoa pode arrastar, ponta de
 * giz, pincel ou caneta, cor, sombra e riscado por dentro. Coordenadas de 0 a 1000 na caixa; `tall` é a
 * altura dividida pela largura em que ele foi desenhado.
 */
type Doodle = { label: string; tall: number; strokes: number[][] };
const D = {
  raios: { label: "Três raios", tall: 0.9, strokes: [[60, 780, 160, 960], [360, 340, 420, 760], [900, 60, 700, 620]] },
  raiosLado: { label: "Raios de lado", tall: 1.1, strokes: [[80, 60, 620, 330], [30, 500, 640, 540], [110, 950, 620, 740]] },
  setaVolta: { label: "Seta com laço", tall: 0.8, strokes: [[30, 180, 240, 90, 470, 190, 520, 420, 400, 560, 290, 440, 400, 270, 620, 320, 800, 560, 900, 880], [690, 790, 905, 900], [905, 900, 985, 660]] },
  setaCurva: { label: "Seta em curva", tall: 0.9, strokes: [[40, 60, 160, 420, 460, 720, 920, 800], [700, 600, 930, 800], [930, 800, 730, 965]] },
  setaReta: { label: "Seta reta", tall: 0.34, strokes: [[20, 560, 320, 480, 640, 540, 960, 490], [760, 80, 970, 490], [970, 490, 780, 930]] },
  sublinhado: { label: "Risco embaixo", tall: 0.09, strokes: [[10, 620, 260, 380, 620, 420, 990, 300]] },
  sublinhadoDuplo: { label: "Risco duplo", tall: 0.16, strokes: [[10, 340, 300, 180, 660, 200, 990, 90], [120, 850, 420, 680, 720, 690, 930, 610]] },
  nuvem: { label: "Risco em nuvem", tall: 0.16, strokes: [[10, 300, 70, 760, 170, 880, 250, 420, 330, 820, 430, 860, 510, 400, 600, 830, 690, 850, 770, 390, 850, 800, 940, 740, 990, 260]] },
  volta: { label: "Volta na palavra", tall: 0.42, strokes: [[560, 60, 240, 90, 30, 420, 180, 830, 560, 950, 900, 780, 970, 420, 760, 120, 380, 20, 200, 110]] },
  balao: { label: "Balão de fala", tall: 0.78, strokes: [[420, 800, 170, 740, 30, 480, 110, 190, 420, 40, 740, 70, 960, 280, 950, 570, 760, 760, 560, 805, 330, 975, 420, 800]] },
  check: { label: "Certo", tall: 0.86, strokes: [[60, 520, 220, 700, 340, 930, 560, 460, 950, 50]] },
  xis: { label: "Errado", tall: 1, strokes: [[90, 100, 480, 460, 920, 930], [900, 60, 520, 500, 70, 920]] },
  asterisco: { label: "Asterisco riscado", tall: 1, strokes: [[500, 40, 510, 960], [90, 270, 910, 740], [900, 250, 110, 760]] },
  espiral: { label: "Espiral", tall: 0.95, strokes: [[520, 520, 580, 440, 500, 380, 390, 450, 400, 610, 560, 690, 730, 560, 700, 320, 480, 210, 250, 340, 200, 610, 370, 860, 660, 900, 900, 720]] },
  moldura: { label: "Moldura riscada", tall: 1.25, strokes: [[60, 40, 340, 28, 700, 44, 960, 30], [958, 20, 972, 360, 950, 700, 966, 975], [980, 962, 640, 976, 300, 955, 30, 970], [42, 985, 28, 660, 50, 320, 36, 14]] },
  coracao: { label: "Coração riscado", tall: 0.92, strokes: [[500, 260, 380, 60, 140, 70, 50, 320, 190, 620, 510, 950, 830, 610, 960, 300, 840, 70, 610, 70, 490, 280]] },
  estrela: { label: "Estrela de um traço", tall: 0.96, strokes: [[230, 960, 370, 520, 500, 40], [500, 40, 640, 470, 810, 950], [810, 950, 450, 670, 40, 370], [40, 370, 480, 370, 970, 345], [970, 345, 610, 640, 230, 960]] },
  marcador: { label: "Marcador de página", tall: 1.24, strokes: [[120, 60, 480, 40, 880, 70], [890, 40, 870, 480, 900, 960], [910, 950, 690, 800, 500, 690], [510, 680, 320, 810, 110, 970], [100, 980, 130, 520, 100, 30]] },
  chave: { label: "Chave", tall: 2.6, strokes: [[900, 20, 520, 60, 480, 260, 430, 440, 80, 500, 430, 560, 480, 740, 520, 940, 900, 980]] },
} satisfies Record<string, Doodle>;
export type DoodleId = keyof typeof D;
export const DOODLES: Record<DoodleId, Doodle> = D;

let seq = 0;
const pathId = () => `d_${Date.now().toString(36)}${(seq = (seq + 1) % 1e6).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const points = (flat: readonly number[]): StrokePoint[] => Array.from({ length: flat.length / 2 }, (_, i) => ({ x: flat[i * 2]!, y: flat[i * 2 + 1]! }));

export type DoodleLook = Partial<Pick<CanvasPathEl, "strokeWidth" | "tip" | "shade" | "hatch" | "rotation" | "flipX" | "flipY" | "opacity" | "role" | "h">>;
/** Rabisco na largura pedida; sem `h`, ele mantém a proporção do desenho. */
export function doodle(id: DoodleId, box: Omit<Frame, "h">, color: CanvasColor, o: DoodleLook = {}): CanvasPathEl {
  const { tall, strokes } = D[id] as Doodle;
  const { h, ...look } = o;
  return {
    id: pathId(), type: "path", role: "decor", x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.w), h: Math.round(h ?? box.w * tall),
    rotation: 0, d: strokesD(strokes.map(points)), color, strokeWidth: 9, tip: "giz", ...look,
  };
}
/** Traço solto, com pontos já em px da página. */
export function freeLine(strokes: ReadonlyArray<ReadonlyArray<readonly [number, number]>>, color: CanvasColor, o: DoodleLook = {}): CanvasPathEl {
  const all = strokes.flat(), pad = (o.strokeWidth ?? 9) / 2 + 2;
  const x = Math.min(...all.map(p => p[0])) - pad, y = Math.min(...all.map(p => p[1])) - pad;
  const w = Math.max(24, Math.max(...all.map(p => p[0])) + pad - x), h = Math.max(24, Math.max(...all.map(p => p[1])) + pad - y);
  return { id: pathId(), type: "path", role: "decor", x, y, w, h, rotation: 0, d: strokesD(strokes.map(s => s.map(([a, b]) => ({ x: ((a - x) / w) * 1000, y: ((b - y) / h) * 1000 })))), color, strokeWidth: 9, tip: "giz", ...o };
}
