import { canvasFromCompiled, DEFAULT_PALETTE_ID, readCanvas, type CanvasSlide, type StudioCanvas } from "./canvas";
import { compileDocToSlides } from "./compileDoc";
import { studioViewOfLegacyPost } from "./legacyToStudio";
import { readAspect, STARTER_STUDIO_DOC, type StudioAspect } from "./studioTypes";
import type { SocialPost } from "./types";

/**
 * O que as telas que listam posts precisam: os dados do cartão e só a capa.
 * É um tipo à parte de `SocialPost` de propósito: um resumo nunca pode ser salvo como post,
 * porque apagaria as outras páginas. Para copiar ou editar, busque o post inteiro por id.
 */
export type PostSummary = {
  id: string;
  title: string;
  caption: string;
  updatedAt: string;
  aspect: StudioAspect;
  paletteId: string;
  pageCount: number;
  cover: CanvasSlide | null;
};

/** A arte do post; documentos sem canvas são compilados a partir dos blocos. */
export function ensurePostCanvas(post: SocialPost): StudioCanvas {
  const doc = post.studioDoc ?? STARTER_STUDIO_DOC;
  const existing = readCanvas(doc.canvas);
  if (existing && existing.slides.length) return existing;
  const compiled = compileDocToSlides(doc.blocks?.length ? doc.blocks : STARTER_STUDIO_DOC.blocks);
  return canvasFromCompiled(compiled, readAspect(doc.aspect), DEFAULT_PALETTE_ID);
}

/** Resumo de um post do Estúdio, ou null para o que não abre no Estúdio (reels). */
export function summarizePost(source: SocialPost): PostSummary | null {
  const post = studioViewOfLegacyPost(source);
  if (post.format !== "studio_doc" && !post.studioDoc) return null;
  const canvas = ensurePostCanvas(post);
  return {
    id: post.id,
    title: post.title,
    caption: post.caption,
    updatedAt: post.updatedAt,
    aspect: readAspect(post.studioDoc?.aspect),
    paletteId: canvas.paletteId,
    pageCount: canvas.slides.length,
    cover: canvas.slides[0] ?? null,
  };
}

export const summarizePosts = (posts: SocialPost[]): PostSummary[] =>
  posts.map(summarizePost).filter((item): item is PostSummary => item !== null);
