import { imageEl, type CanvasElement, type CanvasImageEl } from "./canvas";

/** Público do museu: figuras de maquete vistas de costas. Largura dividida pela altura e parte sólida (sem a sombra). */
export const VISITORS: ReadonlyArray<{ id: number; label: string; wide: number; solid: number }> = [
  { id: 1, label: "Mãos para trás", wide: 291 / 460, solid: 0.481 }, { id: 2, label: "De braços cruzados", wide: 292 / 460, solid: 0.507 },
  { id: 3, label: "Apontando", wide: 335 / 460, solid: 0.567 }, { id: 4, label: "Parada", wide: 283 / 460, solid: 0.452 },
  { id: 5, label: "Pensando", wide: 281 / 460, solid: 0.477 }, { id: 6, label: "Olhando", wide: 279 / 460, solid: 0.423 },
  { id: 7, label: "Com criança", wide: 331 / 460, solid: 0.692 }, { id: 8, label: "Dupla", wide: 412 / 460, solid: 0.663 },
  { id: 9, label: "De lado", wide: 281 / 460, solid: 0.48 }, { id: 10, label: "Sozinha", wide: 286 / 460, solid: 0.462 },
];
const DIR = "/studio-resources/museu/pessoa-";
export const visitorSrc = (id: number) => `${DIR}${id}.webp`;
export const visitorOf = (src: string) => VISITORS.find(v => src === visitorSrc(v.id));
/** Uma pessoa em pé em `foot`, centrada pelo corpo. Com `horizon`, muda de tamanho quando anda. */
export function visitor(id: number, cx: number, foot: number, h: number, horizon?: number): CanvasImageEl {
  const v = VISITORS.find(x => x.id === id) ?? VISITORS[0]!, w = h * v.wide;
  return imageEl("decor", visitorSrc(v.id), { x: cx - (w * v.solid) / 2, y: foot - h, w, h }, { fit: "contain", ...(horizon === undefined ? {} : { horizon: Math.round(horizon) }) });
}
/** Altura da figura dividida pela distância dos pés até o horizonte, nas páginas do pacote Exposição. */
const STANCE = 0.6;
/** Liga a perspectiva em uma figura solta, a partir do tamanho e do lugar em que ela está. */
export const horizonFor = (el: Pick<CanvasImageEl, "y" | "h">) => Math.round(el.y + el.h - el.h / STANCE);
/** Mais uma pessoa ao lado de `el`: outra figura, um passo para o lado e um pouco à frente ou atrás. */
export function companion(el: CanvasImageEl, all: readonly CanvasElement[], page: { width: number; height: number }): CanvasImageEl {
  const used = new Set(all.flatMap(x => (x.type === "image" ? [visitorOf(x.src)?.id] : []))), at = visitorOf(el.src)?.id ?? 1;
  const next = Array.from({ length: VISITORS.length }, (_, i) => VISITORS[(at + i) % VISITORS.length]!), who = next.find(v => !used.has(v.id)) ?? next[0]!;
  const horizon = el.horizon ?? horizonFor(el), foot = el.y + el.h, body = el.w * (visitorOf(el.src)?.solid ?? 0.5), step = Math.round((foot - horizon) * 0.08);
  const near = foot + step <= page.height ? foot + step : foot - step, h = (el.h * (near - horizon)) / (foot - horizon);
  const right = el.x + body * 2.4 + h * who.wide <= page.width, cx = Math.min(page.width - h * 0.3, Math.max(h * 0.2, el.x + body / 2 + (right ? 1 : -1) * (body / 2 + h * who.wide * who.solid * 0.75)));
  return { ...visitor(who.id, cx, near, h, el.horizon === undefined ? undefined : horizon), role: "free" };
}
/** Troca a pessoa sem tirar os pés do lugar nem mudar a altura. */
export function swapVisitor(el: Pick<CanvasImageEl, "x" | "w" | "h" | "src">, id: number): Partial<CanvasImageEl> {
  const from = visitorOf(el.src), to = VISITORS.find(v => v.id === id);
  if (!to) return {};
  const cx = el.x + (el.w * (from?.solid ?? 1)) / 2, w = Math.round(el.h * to.wide);
  return { src: visitorSrc(id), x: Math.round(cx - (w * to.solid) / 2), w };
}
