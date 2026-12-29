import frentes from "@/content/social/frentes.json";
import { cropFromText } from "@/lib/mediaCrop";
import traces from "@/content/social/tracos.json";
import type { CanvasColor, CanvasElement, CanvasImageEl, CanvasPathEl } from "./canvas";
import type { StrokePoint } from "./freehand";
import { cropLayout, readFocus } from "./imageFrame";
import { refitPath, strokesD } from "./pathPoints";
import { photoArea, readPhotoMask } from "./photoMask";

/**
 * Traço por cima da foto: contornos da roupa, da pessoa ou do objeto, desenhados como se a caneta tivesse
 * passado por cima. As fotos da biblioteca já vêm com os traços (`content/social/tracos.json`, gerado por
 * `scripts/tracos/gerar.ts`); para foto enviada, o editor acha a borda na hora (`contour.ts`).
 * Cada traço vira um elemento comum: dá para mover pontos, trocar a cor, a ponta ou apagar.
 */
/** `r` é a proporção da foto; cada grupo é uma peça (blusa, calça, objeto), com pontos de 0 a 1000. */
export type PhotoTrace = { r: number; groups: number[][][] };
const TABLE = traces as Record<string, PhotoTrace>;
const nameOf = (src: string) => /\/studio-resources\/(?:photos|recortes)\/([\w-]+)\.webp$/.exec(src)?.[1] ?? "";
export const traceFor = (src: string): PhotoTrace | undefined => TABLE[nameOf(src)];
export const groupStrokes = (group: readonly number[][]): StrokePoint[][] => group.map(flat => Array.from({ length: flat.length / 2 }, (_, i) => ({ x: flat[i * 2]!, y: flat[i * 2 + 1]! })));

export type TraceLook = { color: CanvasColor; strokeWidth: number; tip?: CanvasPathEl["tip"]; shade?: number; hatch?: number };

/** Põe os traços de uma foto no lugar certo da moldura, com o mesmo recorte e aproximação. */
export function traceOver(img: CanvasImageEl, ratio: number, groups: readonly StrokePoint[][][], look: TraceLook, ids: (i: number) => string): CanvasPathEl[] {
  const area = photoArea({ w: img.w, h: img.h, borderWidth: img.borderWidth, mask: readPhotoMask(img.mask) });
  const crop = img.crop ? cropFromText(img.crop) : undefined;
  const { region, image } = cropLayout(area, crop ?? { x: 0, y: 0, w: 100, h: 100, r: ratio }, readFocus(img), img.fit === "contain" ? "contain" : "cover");
  const left = (img.w - area.w) / 2 + region.left + image.left, top = (img.h - area.h) / 2 + region.top + image.top;
  const a = ((img.rotation ?? 0) * Math.PI) / 180, cx = img.w / 2, cy = img.h / 2;
  const box = { x: img.x, y: img.y, w: img.w, h: img.h };
  return groups.flatMap((strokes, i) => {
    // Só o que está à vista: o traço para na borda da moldura.
    const pts = strokes.flatMap(s => {
      const runs: StrokePoint[][] = [[]];
      for (const p of s) {
        const x = left + (p.x / 1000) * image.width, y = top + (p.y / 1000) * image.height;
        if (x < 0 || y < 0 || x > box.w || y > box.h) { if (runs.at(-1)!.length) runs.push([]); continue; }
        const dx = x - cx, dy = y - cy;
        runs.at(-1)!.push({ x: box.x + cx + dx * Math.cos(a) - dy * Math.sin(a), y: box.y + cy + dx * Math.sin(a) + dy * Math.cos(a) });
      }
      return runs.filter(r => r.length > 2);
    });
    if (!pts.length) return [];
    const base: CanvasPathEl = { id: ids(i), type: "path", role: "decor", x: 0, y: 0, w: 1000, h: 1000, rotation: 0, d: strokesD(pts), over: img.id, ...look };
    return [{ ...base, ...refitPath(base, pts) }];
  });
}

const FRONT_DIR = "/studio-resources/frente/";
const sceneIdOf = (src: string) => /\/studio-resources\/photos\/cena-([\w-]+)\.webp/.exec(src)?.[1];
/** Recorte alinhado de uma foto de cena, quando existe: por cima dela, faz a palavra passar por trás da pessoa. */
/** Recorte da pessoa que fica na frente da palavra: nunca vira fundo da página. */
export const isFrontCutout = (src: string) => src.startsWith(FRONT_DIR);
export const frontSrc = (src: string): string | null => { const id = sceneIdOf(src); return id && id in frentes ? `${FRONT_DIR}${id}.webp` : null; };

/**
 * Troca a foto de um elemento: o enquadramento volta ao começo e os traços da foto antiga saem. O recorte
 * que ficava na frente dela vira o da foto nova; sem um, sai também, para a pessoa antiga não sobrar na página.
 */
export function swapPhoto(elements: readonly CanvasElement[], id: string, src: string): CanvasElement[] {
  const old = elements.find(el => el.id === id), was = old?.type === "image" ? frontSrc(old.src) : null, now = frontSrc(src);
  const fresh = { backgroundOriginalSrc: undefined, crop: undefined, focusX: undefined, focusY: undefined, zoom: undefined };
  return elements.flatMap((el): CanvasElement[] => {
    if (el.type === "path" && el.over === id) return [];
    if (el.type !== "image") return [el];
    if (el.id === id) return [{ ...el, src, ...fresh }];
    if (was && el.src === was) return now ? [{ ...el, src: now, ...fresh }] : [];
    return [el];
  });
}

type FrontSize = readonly [w: number, h: number, ...rest: number[]];
/**
 * Quando a foto muda de lugar, tamanho ou enquadramento, o recorte da frente acompanha. A pessoa pode passar do
 * alto da moldura (`up`): essa sobra cresce ou diminui junto com a foto.
 */
export function followPhoto(before: readonly CanvasElement[], after: CanvasElement[]): CanvasElement[] {
  let next = after;
  for (const photo of after) {
    if (photo.type !== "image") continue;
    const front = frontSrc(photo.src), old = before.find(el => el.id === photo.id);
    if (!front || old?.type !== "image" || old === photo || old.src !== photo.src) continue;
    if ((["x", "y", "w", "h", "rotation", "focusX", "focusY", "zoom", "crop", "opacity", "tone"] as const).every(k => old[k] === photo[k])) continue;
    const was = before.find(el => el.type === "image" && el.src === front), now = next.find(el => el.type === "image" && el.src === front);
    // Os dois mudaram juntos (seleção múltipla): já estão alinhados.
    if (!was || !now || was.x !== now.x || was.y !== now.y || was.w !== now.w || was.h !== now.h) continue;
    const [iw, ih] = (frentes as unknown as Record<string, FrontSize>)[sceneIdOf(photo.src)!]!;
    const fh = ih * Math.max(photo.w / iw, photo.h / ih), cut = (fh - photo.h) * (photo.focusY ?? 50) / 100;
    const plain = !photo.crop && !photo.rotation && (photo.zoom ?? 1) === 1;
    const up = plain ? Math.max(0, Math.min(cut, ((old.y - was.y) * photo.h) / old.h)) : 0, h = photo.h + up, slack = fh - h;
    const at = {
      x: photo.x, y: photo.y - up, w: photo.w, h, rotation: photo.rotation, focusX: photo.focusX, zoom: photo.zoom, crop: photo.crop, opacity: photo.opacity, tone: photo.tone,
      focusY: up && slack > 1 ? ((cut - up) / slack) * 100 : photo.focusY,
    };
    next = next.map(el => (el.id === now.id ? { ...el, ...at } as CanvasElement : el));
  }
  return next;
}
