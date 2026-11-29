import type { CanvasSlide } from "./canvas";

/** Preserve the selected image's original URL across saves, without altering other layers. */
export function applyBackgroundCutout(
  slide: CanvasSlide, elementId: string, expectedSource: string, cutoutSource: string,
): CanvasSlide | null {
  if (!cutoutSource.trim() || !expectedSource.trim() || expectedSource === cutoutSource) return null;
  const current = slide.elements.find(el => el.id === elementId);
  if (!current || current.type !== "image" || current.src !== expectedSource) return null;
  return {
    ...slide,
    elements: slide.elements.map(el =>
      el.id === elementId && el.type === "image"
        ? { ...el, src: cutoutSource, backgroundOriginalSrc: el.backgroundOriginalSrc || el.src }
        : el),
  };
}

/** Restore a cutout's source without moving or resizing the image. Also supports regular undo. */
export function restoreBackgroundOriginal(slide: CanvasSlide, elementId: string): CanvasSlide | null {
  const current = slide.elements.find(el => el.id === elementId);
  if (!current || current.type !== "image" || !current.backgroundOriginalSrc) return null;
  return {
    ...slide,
    elements: slide.elements.map(el =>
      el.id === elementId && el.type === "image"
        ? (() => {
          const { backgroundOriginalSrc, ...rest } = el;
          return { ...rest, src: backgroundOriginalSrc! };
        })()
        : el),
  };
}
