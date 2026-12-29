import type { CanvasElement, CanvasImageEl, CanvasSlide } from "./canvas";
import { photoArea } from "./photoMask";

const newId = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 10)}`;

/** Onde entra uma peça que fica acima da arte e abaixo da assinatura. */
const topIndex = (elements: CanvasElement[]) => {
  const chrome = elements.findIndex(el => el.role === "chrome");
  return chrome < 0 ? elements.length : chrome;
};

/**
 * Continua as peças escolhidas na página seguinte: a parte que sai pela direita entra pela esquerda da
 * próxima. Peça que ainda não passa da borda é encostada nela, com metade para cada lado.
 * Devolve null quando não há próxima página ou nada foi escolhido.
 */
export function continueOnNextPage(slides: CanvasSlide[], index: number, ids: readonly string[], width: number): CanvasSlide[] | null {
  const page = slides[index];
  const next = slides[index + 1];
  if (!page || !next) return null;
  const chosen = page.elements.filter(el => ids.includes(el.id) && !el.locked && el.role !== "chrome");
  if (!chosen.length) return null;
  const right = Math.max(...chosen.map(el => el.x + el.w));
  const left = Math.min(...chosen.map(el => el.x));
  const move = right > width + 8 ? 0 : Math.round(width - (left + right) / 2);
  const moved = page.elements.map(el => (move && chosen.includes(el) ? { ...el, x: el.x + move } : el));
  const group = chosen.length > 1 ? newId("g") : undefined;
  const copies = chosen
    .filter(el => el.x + move + el.w > width)
    .map(el => ({ ...el, id: newId(el.type[0]!), role: "free" as const, part: undefined, x: el.x + move - width, groupId: group }) as CanvasElement);
  // Na página seguinte a peça fica atrás dos textos que já estavam lá.
  const text = next.elements.findIndex(el => el.type === "text" && el.role !== "decor");
  const at = text < 0 ? next.elements.length : text;
  return slides.map((s, i) => (i === index ? { ...s, elements: moved } : i === index + 1 ? { ...s, elements: [...s.elements.slice(0, at), ...copies, ...s.elements.slice(at)] } : s));
}

/** Põe o recorte da foto por cima de tudo, no mesmo lugar: os textos passam por trás da pessoa ou do objeto. */
export function placeCutoutInFront(slide: CanvasSlide, elementId: string, expectedSource: string, cutoutSource: string): CanvasSlide | null {
  const photo = slide.elements.find((el): el is CanvasImageEl => el.id === elementId && el.type === "image");
  if (!photo || photo.src !== expectedSource || !cutoutSource.trim() || cutoutSource === expectedSource) return null;
  const { overlay: _o, shade: _s, borderWidth: _b, shadow: _h, backgroundOriginalSrc: _g, ...rest } = photo;
  const groupId = photo.groupId ?? newId("g");
  // A borda encolhe a área da foto dos dois lados: sem ela, o recorte ocupa essa mesma área para casar com a foto de trás.
  const area = photoArea(photo);
  if (rest.mask === "phone") delete rest.mask;
  else if (rest.radius && !rest.mask) rest.radius = Math.max(0, rest.radius - (photo.borderWidth ?? 0));
  const inner = { x: photo.x + (photo.w - area.w) / 2, y: photo.y + (photo.h - area.h) / 2, w: area.w, h: area.h };
  const front: CanvasImageEl = { ...rest, ...inner, id: newId("i"), role: "free", part: undefined, src: cutoutSource, groupId };
  const elements = slide.elements.map(el => (el.id === elementId ? { ...el, groupId } : el));
  const at = topIndex(elements);
  return { ...slide, elements: [...elements.slice(0, at), front, ...elements.slice(at)] };
}
