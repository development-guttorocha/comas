import { blocksFromCanvas, CANVAS_SIZE, canvasFromCompiled, imageEl, type CanvasSlide } from "./canvas";
import type { CompiledSlide } from "./studioTypes";
import type { SocialPost, SocialSlide } from "./types";

/**
 * Posts made in the old form editor ("Carrosséis") keep their text in `slides` and have no
 * Studio document. The Studio is now the only editor, so these posts are shown and opened
 * as Studio documents built from the same text. Nothing is written until the person saves
 * in the Studio, and the original `slides` stay on the post.
 */
export const LEGACY_POST_PALETTE = "vermelho_tipografico";

export function isLegacySlidesPost(post: Pick<SocialPost, "format" | "studioDoc" | "slides">): boolean {
  return (post.format === "carousel" || post.format === "single_card") && !post.studioDoc && post.slides.length > 0;
}

function compiledFromLegacy(slide: SocialSlide, index: number): CompiledSlide {
  const id = slide.id || `legacy_${index}`;
  switch (slide.kind) {
    case "cover":
      return {
        id, kind: "cover", eyebrow: slide.eyebrow, title: slide.title, subtitle: slide.body,
        cta: slide.highlight, imageUrl: slide.imageUrl, imageOverlay: slide.imageOverlay,
      };
    case "comparison":
      return {
        id, kind: "before_after", eyebrow: slide.eyebrow, title: slide.title,
        wrongLabel: slide.wrongLabel || "Antes", wrongText: slide.wrongText || "",
        rightLabel: slide.rightLabel || "Depois", rightText: slide.rightText || "",
        note: slide.highlight || slide.body,
      };
    case "quote":
      return { id, kind: "quote", eyebrow: slide.eyebrow, quote: slide.body || slide.title, author: slide.author };
    case "cta":
      return { id, kind: "cta", eyebrow: slide.eyebrow, title: slide.title, body: slide.body, buttonLabel: slide.highlight };
    case "content":
    default:
      return {
        id, kind: "step", stepNumber: slide.stepNumber || String(index).padStart(2, "0"),
        eyebrow: slide.eyebrow, title: slide.title, body: slide.body || "", tip: slide.highlight,
      };
  }
}

/** Stable per post, so each old post gets its own composition and keeps it on every visit. */
function seedFromId(id: string): number {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash;
}

/**
 * The old editor let any slide carry a photo, drawn full-bleed under a wash of the background
 * colour. Studio layouts only place a photo on covers and image slides, so on the other kinds
 * the photo goes back in as the bottom layer, faded the same way (a 0.78 wash leaves 22% of it).
 */
function keepLegacyPhoto(slide: CanvasSlide, legacy: SocialSlide | undefined): CanvasSlide {
  const src = legacy?.imageUrl?.trim();
  if (!src || slide.elements.some(el => el.type === "image" && el.src === src)) return slide;
  const { width, height } = CANVAS_SIZE.carousel;
  const wash = typeof legacy?.imageOverlay === "number" ? legacy.imageOverlay : 0.78;
  const photo = imageEl("image", src, { x: 0, y: 0, w: width, h: height }, {
    opacity: Math.max(0.12, Math.min(1, 1 - wash)),
    // Marked as the person's own photo, so changing format or layout keeps it (see rebuildSlide).
    edited: true,
  });
  return { ...slide, elements: [photo, ...slide.elements] };
}

/** The same post as a Studio document in the Colagem Editorial line, with every slide's text. */
export function studioViewOfLegacyPost(post: SocialPost): SocialPost {
  if (!isLegacySlidesPost(post)) return post;
  const compiled = post.slides.map(compiledFromLegacy);
  const built = canvasFromCompiled(compiled, "carousel", LEGACY_POST_PALETTE, seedFromId(post.id), "colagem");
  const canvas = { ...built, slides: built.slides.map((slide, i) => keepLegacyPhoto(slide, post.slides[i])) };
  return {
    ...post,
    format: "studio_doc",
    studioDoc: { artDirection: "editorial", aspect: "carousel", blocks: blocksFromCanvas(canvas), canvas },
  };
}
