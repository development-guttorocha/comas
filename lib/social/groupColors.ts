import type { CanvasColor, CanvasElement } from "./canvas";

/** As cores que uma peça usa, na ordem em que mais aparecem no olho: miolo, linha, contorno e tracinhos. */
function colorsOf(el: CanvasElement): CanvasColor[] {
  if (el.type !== "path") return [];
  return [...(el.fill ? [el.fill] : []), ...(el.strokeWidth > 0 ? [el.color] : []), ...(el.edge ? [el.edge.color] : []), ...(el.dash ? [el.dash] : [])];
}

/** Cores diferentes de um grupo de traços, com ou sem texto junto. Grupo com foto ou forma fica de fora: cada elemento tem o seu painel. */
export function groupColors(els: readonly CanvasElement[]): CanvasColor[] {
  return els.every(el => el.type === "path" || el.type === "text") ? [...new Set(els.flatMap(colorsOf))] : [];
}

/** Troca uma cor por outra em todos os lugares em que ela aparece no traço. */
export function recolorElement(el: CanvasElement, from: CanvasColor, to: CanvasColor): CanvasElement {
  if (el.type !== "path") return el;
  return {
    ...el,
    ...(el.color === from ? { color: to } : {}),
    ...(el.fill === from ? { fill: to } : {}),
    ...(el.edge?.color === from ? { edge: { ...el.edge, color: to } } : {}),
    ...(el.dash === from ? { dash: to } : {}),
  };
}
