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

/** Troca a foto de um elemento: o enquadramento volta ao começo e os traços da foto antiga saem. */
export function swapPhoto(elements: readonly CanvasElement[], id: string, src: string): CanvasElement[] {
  return elements.filter(el => !(el.type === "path" && el.over === id)).map(el => (el.id === id && el.type === "image"
    ? { ...el, src, backgroundOriginalSrc: undefined, crop: undefined, focusX: undefined, focusY: undefined, zoom: undefined } : el));
}
