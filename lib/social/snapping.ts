import { CANVAS_MARGIN, CANVAS_SIZE, type CanvasElement } from "./canvas";
import { multiSelectable } from "./multiSelection";
import type { StudioAspect } from "./studioTypes";

/**
 * Alinhamento que gruda ao arrastar e redimensionar no Estúdio: bordas e centros do elemento procuram
 * o centro da página, a margem segura e as bordas e centros dos outros elementos. Funções puras.
 */

export type SnapBox = { x: number; y: number; w: number; h: number };

/** Linha de alinhamento: vertical (`axis: "x"`) na posição `at`, desenhada de `from` a `to`. */
export type SnapGuide = { axis: "x" | "y"; at: number; from: number; to: number };

type Line = { at: number; from: number; to: number };
export type SnapTargets = { x: Line[]; y: Line[] };

/** Área segura vertical do Story (a interface do Instagram cobre o resto). */
export const STORY_SAFE = { top: 210, bottom: 240 } as const;

/** Distância, em pixels de tela, em que o elemento gruda na linha. */
export const SNAP_SCREEN_PX = 6;

/** Diferença ainda considerada "alinhada" depois do arredondamento das posições. */
const ALIGNED = 1;

export function snapTargets(elements: readonly CanvasElement[], movingIds: readonly string[], aspect: StudioAspect): SnapTargets {
  const { width: W, height: H } = CANVAS_SIZE[aspect];
  const top = aspect === "story" ? STORY_SAFE.top : CANVAS_MARGIN;
  const bottom = H - (aspect === "story" ? STORY_SAFE.bottom : CANVAS_MARGIN);
  const targets: SnapTargets = {
    x: [W / 2, CANVAS_MARGIN, W - CANVAS_MARGIN].map(at => ({ at, from: 0, to: H })),
    y: [H / 2, top, bottom].map(at => ({ at, from: 0, to: W })),
  };
  const moving = new Set(movingIds);
  for (const el of elements) {
    if (moving.has(el.id) || !multiSelectable(el)) continue;
    // Fundo de página inteira só repetiria as bordas da arte.
    if (el.w >= W && el.h >= H) continue;
    const xs = el.rotation ? [el.x + el.w / 2] : [el.x, el.x + el.w / 2, el.x + el.w];
    const ys = el.rotation ? [el.y + el.h / 2] : [el.y, el.y + el.h / 2, el.y + el.h];
    for (const at of xs) targets.x.push({ at, from: el.y, to: el.y + el.h });
    for (const at of ys) targets.y.push({ at, from: el.x, to: el.x + el.w });
  }
  return targets;
}

/** Menor deslocamento que leva uma das linhas a um alvo dentro do limite (0 quando nada está perto). */
function nearest(lines: readonly number[], targets: readonly Line[], threshold: number): number {
  let best = 0;
  let distance = Infinity;
  for (const line of lines) {
    for (const target of targets) {
      const delta = target.at - line;
      // As linhas da página vêm primeiro na lista e ganham de um vizinho praticamente no mesmo lugar.
      if (Math.abs(delta) <= threshold && Math.abs(delta) < distance - ALIGNED) {
        best = delta;
        distance = Math.abs(delta);
      }
    }
  }
  return best;
}

const linesX = (box: SnapBox, rotated: boolean) => (rotated ? [box.x + box.w / 2] : [box.x, box.x + box.w / 2, box.x + box.w]);
const linesY = (box: SnapBox, rotated: boolean) => (rotated ? [box.y + box.h / 2] : [box.y, box.y + box.h / 2, box.y + box.h]);

/** Move a caixa até a linha mais próxima em cada eixo. Elemento girado alinha só pelo centro. */
export function snapMove(box: SnapBox, targets: SnapTargets, threshold: number, rotated = false): SnapBox {
  return {
    ...box,
    x: box.x + nearest(linesX(box, rotated), targets.x, threshold),
    y: box.y + nearest(linesY(box, rotated), targets.y, threshold),
  };
}

/** Gruda só as bordas puxadas (`handle` traz n, s, e, w); a borda oposta fica parada. */
export function snapResize(box: SnapBox, handle: string, targets: SnapTargets, threshold: number, min: { w: number; h: number }): SnapBox {
  const out = { ...box };
  if (handle.includes("e")) out.w += nearest([box.x + box.w], targets.x, threshold);
  if (handle.includes("w")) {
    const d = nearest([box.x], targets.x, threshold);
    out.x += d;
    out.w -= d;
  }
  if (handle.includes("s")) out.h += nearest([box.y + box.h], targets.y, threshold);
  if (handle.includes("n")) {
    const d = nearest([box.y], targets.y, threshold);
    out.y += d;
    out.h -= d;
  }
  // Grudar nunca deixa o elemento menor que o mínimo.
  if (out.w < min.w) { out.x = box.x; out.w = box.w; }
  if (out.h < min.h) { out.y = box.y; out.h = box.h; }
  return out;
}

/** Linhas a desenhar: os alvos com que a caixa ficou alinhada, uma por posição. */
export function snapGuides(box: SnapBox, targets: SnapTargets, options: { rotated?: boolean; handle?: string } = {}): SnapGuide[] {
  const { rotated = false, handle } = options;
  const xs = handle === undefined
    ? linesX(box, rotated)
    : [...(handle.includes("w") ? [box.x] : []), ...(handle.includes("e") ? [box.x + box.w] : [])];
  const ys = handle === undefined
    ? linesY(box, rotated)
    : [...(handle.includes("n") ? [box.y] : []), ...(handle.includes("s") ? [box.y + box.h] : [])];
  const collect = (axis: "x" | "y", lines: number[], all: Line[], start: number, end: number) => {
    const found = new Map<number, SnapGuide>();
    for (const target of all) {
      if (!lines.some(line => Math.abs(line - target.at) <= ALIGNED)) continue;
      const key = Math.round(target.at);
      const current = found.get(key);
      found.set(key, {
        axis,
        at: target.at,
        from: Math.min(current?.from ?? start, target.from),
        to: Math.max(current?.to ?? end, target.to),
      });
    }
    return [...found.values()];
  };
  return [
    ...collect("x", xs, targets.x, box.y, box.y + box.h),
    ...collect("y", ys, targets.y, box.x, box.x + box.w),
  ];
}
