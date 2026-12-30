import type { CanvasElement, CanvasImageEl, CanvasSlide } from "./canvas";
import { browserGeometry, photoArea } from "./photoMask";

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
  const group = chosen.length > 1 ? newId("g") : undefined;
  // Personagem vai inteiro para as duas páginas: sem o rosto, a outra metade não acompanha a troca de traços.
  const people = new Set(chosen.filter(el => el.type === "path" && el.person).map(el => el.groupId));
  const crosses = (el: CanvasElement) => (people.has(el.groupId) && el.groupId ? true : el.x + move + el.w > width);
  // As duas metades ficam ligadas: o que mudar numa muda na outra.
  const runs = new Map(chosen.filter(crosses).map(el => [el.id, el.run ?? newId("r")]));
  const moved = page.elements.map(el => (chosen.includes(el) && (move || runs.has(el.id)) ? { ...el, x: el.x + move, ...(runs.has(el.id) ? { run: runs.get(el.id) } : {}) } : el));
  const copies = chosen
    .filter(crosses)
    .map(el => ({ ...el, id: newId(el.type[0]!), role: "free" as const, part: undefined, x: el.x + move - width, groupId: group, run: runs.get(el.id) }) as CanvasElement);
  // Na página seguinte a peça fica atrás dos textos que já estavam lá.
  const text = next.elements.findIndex(el => el.type === "text" && el.role !== "decor");
  const at = text < 0 ? next.elements.length : text;
  return slides.map((s, i) => (i === index ? { ...s, elements: moved } : i === index + 1 ? { ...s, elements: [...s.elements.slice(0, at), ...copies, ...s.elements.slice(at)] } : s));
}

/** O que uma cópia ligada recebe da outra; posição vai como deslocamento, e o resto é da página. */
const OWN_KEYS = new Set(["id", "role", "part", "x", "y", "groupId", "locked", "edited", "run"]);

/**
 * Repete nas outras páginas o que mudou numa peça que atravessa a emenda (`run`): texto, estilo, tamanho e
 * posição. Cada cópia anda o mesmo tanto, então a emenda continua certa mesmo com páginas fora de ordem.
 */
export function syncRuns(slides: CanvasSlide[], index: number, before: CanvasSlide): CanvasSlide[] {
  const now = slides[index];
  if (!now) return slides;
  const old = new Map(before.elements.map(el => [el.id, el]));
  const changes = now.elements.flatMap(el => {
    const was = el.run ? old.get(el.id) : undefined;
    if (!was || was === el || was.type !== el.type) return [];
    const a = was as unknown as Record<string, unknown>, b = el as unknown as Record<string, unknown>;
    const patch = Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => !OWN_KEYS.has(k) && a[k] !== b[k]).map(k => [k, b[k]]));
    const dx = el.x - was.x, dy = el.y - was.y;
    return dx || dy || Object.keys(patch).length ? [{ run: el.run, type: el.type, patch, dx, dy }] : [];
  });
  if (!changes.length) return slides;
  return slides.map((s, i) => (i === index || !s.elements.some(el => changes.some(c => c.run === el.run)) ? s : {
    ...s,
    elements: s.elements.map(el => {
      const c = el.run ? changes.find(c => c.run === el.run && c.type === el.type) : undefined;
      return c ? { ...el, ...c.patch, x: el.x + c.dx, y: el.y + c.dy } as CanvasElement : el;
    }),
  }));
}

/** Põe o recorte da foto por cima de tudo, no mesmo lugar: os textos passam por trás da pessoa ou do objeto. */
export function placeCutoutInFront(slide: CanvasSlide, elementId: string, expectedSource: string, cutoutSource: string): CanvasSlide | null {
  const photo = slide.elements.find((el): el is CanvasImageEl => el.id === elementId && el.type === "image");
  if (!photo || photo.src !== expectedSource || !cutoutSource.trim() || cutoutSource === expectedSource) return null;
  const { overlay: _o, shade: _s, borderWidth: _b, shadow: _h, backgroundOriginalSrc: _g, ...rest } = photo;
  const groupId = photo.groupId ?? newId("g");
  // A borda encolhe a área da foto dos dois lados: sem ela, o recorte ocupa essa mesma área para casar com a foto de trás.
  const area = photoArea(photo);
  if (rest.mask === "phone" || rest.mask === "browser") delete rest.mask;
  else if (rest.radius && !rest.mask) rest.radius = Math.max(0, rest.radius - (photo.borderWidth ?? 0));
  const inner = { x: photo.x + (photo.w - area.w) / 2, y: photo.y + (photo.mask === "browser" ? browserGeometry(photo.w, photo.h, photo.borderWidth).screen.top : (photo.h - area.h) / 2), w: area.w, h: area.h };
  const front: CanvasImageEl = { ...rest, ...inner, id: newId("i"), role: "free", part: undefined, src: cutoutSource, groupId };
  const elements = slide.elements.map(el => (el.id === elementId ? { ...el, groupId } : el));
  const at = topIndex(elements);
  return { ...slide, elements: [...elements.slice(0, at), front, ...elements.slice(at)] };
}
