/**
 * Onde a foto fica dentro da moldura de um elemento do canvas, sem nunca esticar:
 * o recorte (lib/mediaCrop.ts) define a área da foto que pode aparecer, essa área cobre
 * (ou cabe inteira, em `fit: "contain"`) a moldura, e `zoom` / `focusX` / `focusY` aproximam
 * e escolhem o pedaço que fica à vista.
 */
import type { MediaCrop } from "@/lib/mediaCrop";
import { photoArea, type PhotoMask } from "./photoMask";

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 4;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export type FrameFocus = { zoom: number; fx: number; fy: number };

/** Zoom 1–4 e foco 0–1, com padrões para fotos antigas sem esses campos. */
export function readFocus(el: { zoom?: number; focusX?: number; focusY?: number }): FrameFocus {
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  return {
    zoom: clamp(num(el.zoom, 1), ZOOM_MIN, ZOOM_MAX),
    fx: clamp(num(el.focusX, 50), 0, 100) / 100,
    fy: clamp(num(el.focusY, 50), 0, 100) / 100,
  };
}

export type Rect = { left: number; top: number; width: number; height: number };

/**
 * Com recorte: `region` é a área recortada já posicionada na moldura (em px da moldura) e
 * `image` é a foto inteira dentro dessa área (em px relativos à `region`). A proporção da área
 * vem do próprio recorte (`crop.r`), então não é preciso esperar a foto carregar.
 */
export function cropLayout(
  frame: { w: number; h: number },
  crop: MediaCrop,
  focus: FrameFocus,
  fit: "cover" | "contain" = "cover",
): { region: Rect; image: Rect } {
  const fw = Math.max(1, frame.w), fh = Math.max(1, frame.h);
  const r = crop.r > 0 ? crop.r : fw / fh;
  const wider = r > fw / fh;
  const byHeight = fit === "cover" ? wider : !wider;
  let width = byHeight ? fh * r : fw;
  let height = byHeight ? fh : fw / r;
  width *= focus.zoom;
  height *= focus.zoom;
  const region = { left: (fw - width) * focus.fx, top: (fh - height) * focus.fy, width, height };
  const iw = (width * 100) / Math.max(0.01, crop.w), ih = (height * 100) / Math.max(0.01, crop.h);
  const image = { left: (-crop.x / 100) * iw, top: (-crop.y / 100) * ih, width: iw, height: ih };
  return { region, image };
}

/** Proporção (largura / altura) da área útil de uma moldura (contorno, forma ou tela do celular). */
export function frameRatio(el: { w: number; h: number; borderWidth?: number; mask?: PhotoMask }): number {
  const area = photoArea(el);
  return area.w / area.h;
}
