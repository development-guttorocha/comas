import type { CanvasElement } from "./canvas";

/**
 * Perspectiva da figura que anda pela sala: quem tem `horizon` (a altura da linha do horizonte, em px da
 * página) encolhe ao subir e cresce ao descer, com os pés no lugar em que foi solta.
 */
const NEAR = 24;
const round = (v: number) => Math.round(v * 100) / 100;

type Spot = { x: number; y: number; w: number; h: number };
/** Caixa da figura depois de andar `dx`, `dy`. Os pés não passam da linha do horizonte. */
export function walk(box: Spot, horizon: number, dx: number, dy: number): Spot {
  const foot = box.y + box.h, from = foot - horizon;
  if (from < NEAR) return { ...box, x: Math.round(box.x + dx), y: Math.round(box.y + dy) };
  const to = Math.max(NEAR, from + dy), k = to / from, w = round(box.w * k), h = round(box.h * k);
  return { x: round(box.x + dx + (box.w - w) / 2), y: round(horizon + to - h), w, h };
}
export const horizonOf = (el: CanvasElement): number | undefined => (el.type === "image" && !el.rotation ? el.horizon : undefined);
/**
 * Grupo que anda junto: se todo mundo nele tem horizonte, cada um muda de tamanho; misturado com outras
 * peças, a sala inteira se desloca e o horizonte vai junto.
 */
export function shiftElement<T extends CanvasElement>(el: T, dx: number, dy: number, crowd: boolean): T {
  if (el.type !== "image" || el.horizon === undefined) return { ...el, x: el.x + dx, y: el.y + dy };
  return crowd && !el.rotation ? { ...el, ...walk(el, el.horizon, dx, dy) } : { ...el, x: el.x + dx, y: el.y + dy, horizon: el.horizon + dy };
}
/** Horizonte que mantém o tamanho da figura coerente depois que a página muda de formato. */
export const carryHorizon = (before: Spot & { horizon: number }, after: Spot): number =>
  Math.round(after.y + after.h - (before.y + before.h - before.horizon) * (after.h / before.h));
