import { horizonOf, shiftElement } from "./perspective";
import { CANVAS_SIZE, type CanvasElement } from "./canvas";
import type { StudioAspect } from "./studioTypes";

export type SelectionBounds = { x: number; y: number; w: number; h: number };

export function multiSelectable(el: CanvasElement) {
  return el.role !== "chrome" && !isPassiveDecor(el);
}

/** Moldura e margem de caderno dos modelos ficam fora do clique; as colocadas pelo usuário são editáveis. */
export function isPassiveDecor(el: CanvasElement) {
  return el.type === "shape" && el.role !== "free" && (el.shape === "frame" || el.shape === "notebook-margin" || el.shape === "veil");
}

export function selectedBounds(elements: CanvasElement[], selectedIds: readonly string[], min = 2): SelectionBounds | null {
  const ids = new Set(selectedIds);
  const chosen = elements.filter(el => ids.has(el.id) && multiSelectable(el));
  if (chosen.length < min || !chosen.length) return null;
  const left = Math.min(...chosen.map(el => el.x));
  const top = Math.min(...chosen.map(el => el.y));
  const right = Math.max(...chosen.map(el => el.x + el.w));
  const bottom = Math.max(...chosen.map(el => el.y + el.h));
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/** Move selected layers as one unit while preserving their spacing and dimensions. */
export function moveSelectedElements(
  all: CanvasElement[], ids: readonly string[], dx: number, dy: number, aspect: StudioAspect,
): CanvasElement[] {
  if (!selectedBounds(all, ids) || !Number.isFinite(dx) || !Number.isFinite(dy)) return all;
  // Travados ficam parados; o bloco é limitado pelos que se movem.
  const bounds = selectedBounds(all, ids.filter(id => all.some(el => el.id === id && !el.locked)), 1);
  if (!bounds) return all;
  const { width, height } = CANVAS_SIZE[aspect];
  // Clamp the whole group, not individual elements, so they never drift apart.
  const mx = Math.round(Math.min(Math.max(dx, -bounds.x), Math.max(-bounds.x, width - bounds.x - bounds.w)));
  const my = Math.round(Math.min(Math.max(dy, -bounds.y), Math.max(-bounds.y, height - bounds.y - bounds.h)));
  const chosen = new Set(ids), goes = (el: CanvasElement) => chosen.has(el.id) && multiSelectable(el) && !el.locked;
  const crowd = all.filter(goes).every(el => horizonOf(el) !== undefined);
  return all.map(el => goes(el) ? shiftElement(el, mx, my, crowd) : el);
}

/**
 * Uniform scaling anchored to the selection's top-left corner.
 * Text font sizes, image corner radii and strokes follow their containing boxes.
 */
export function scaleSelectedElements(
  all: CanvasElement[], ids: readonly string[], requestedFactor: number, aspect: StudioAspect,
): CanvasElement[] {
  if (!selectedBounds(all, ids) || !Number.isFinite(requestedFactor) || requestedFactor <= 0) return all;
  ids = ids.filter(id => all.some(el => el.id === id && !el.locked));
  const bounds = selectedBounds(all, ids, 1);
  if (!bounds) return all;
  const { width, height } = CANVAS_SIZE[aspect];
  const maxW = bounds.w ? (width - bounds.x) / bounds.w : 1;
  const maxH = bounds.h ? (height - bounds.y) / bounds.h : 1;
  const minElement = all.filter(el => ids.includes(el.id) && multiSelectable(el));
  const minScale = Math.max(.15, ...minElement.map(el => Math.max(14 / Math.max(1, el.w), 14 / Math.max(1, el.h))));
  const factor = Math.max(Math.min(requestedFactor, maxW, maxH), Math.min(minScale, maxW, maxH));
  const chosen = new Set(ids);
  return all.map(el => {
    if (!chosen.has(el.id) || !multiSelectable(el)) return el;
    const box = {
      x: Math.round(bounds.x + (el.x - bounds.x) * factor),
      y: Math.round(bounds.y + (el.y - bounds.y) * factor),
      w: Math.max(14, Math.round(el.w * factor)),
      h: Math.max(14, Math.round(el.h * factor)),
    };
    if (el.type === "text") return {
      ...el, ...box, size: Math.max(8, Math.min(400, Math.round(el.size * factor))),
      ...(el.borderWidth ? { borderWidth: Math.max(1, el.borderWidth * factor) } : {}),
    };
    if (el.type === "image") return {
      ...el, ...box,
      ...(el.radius !== undefined ? { radius: Math.round(el.radius * factor) } : {}),
      ...(el.borderWidth ? { borderWidth: Math.max(1, el.borderWidth * factor) } : {}),
    };
    if (el.type === "icon" || el.type === "path") return {
      ...el, ...box,
    };
    return {
      ...el, ...box,
      ...(el.radius !== undefined ? { radius: Math.round(el.radius * factor) } : {}),
      ...(el.borderWidth ? { borderWidth: Math.max(1, el.borderWidth * factor) } : {}),
    };
  });
}

export type LayerMove = "forward" | "backward" | "front" | "back";

/** FigCraft-style z-order actions. An array's last item renders above its siblings. */
export function reorderSelectedElements(all: CanvasElement[], selectedIds: readonly string[], move: LayerMove): CanvasElement[] {
  const ids = new Set(selectedIds);
  const isSelected = (el: CanvasElement) => ids.has(el.id) && multiSelectable(el);
  if (!all.some(isSelected)) return all;
  if (move === "front") return [...all.filter(el => !isSelected(el)), ...all.filter(isSelected)];
  if (move === "back") return [...all.filter(isSelected), ...all.filter(el => !isSelected(el))];
  const next = [...all];
  if (move === "forward") {
    for (let i = next.length - 2; i >= 0; i--) {
      if (isSelected(next[i]!) && !isSelected(next[i + 1]!)) {
        [next[i], next[i + 1]] = [next[i + 1]!, next[i]!];
      }
    }
  } else {
    for (let i = 1; i < next.length; i++) {
      if (isSelected(next[i]!) && !isSelected(next[i - 1]!)) {
        [next[i], next[i - 1]] = [next[i - 1]!, next[i]!];
      }
    }
  }
  return next;
}
