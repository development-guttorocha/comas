import { relinkTraces } from "./pathPoints";
import { templateForBrand } from "./brandLook";
import { BRAND_PALETTE_ID, canvasFromCompiled, type CanvasSlide } from "./canvas";
import { compileDocToSlides } from "./compileDoc";
import { bestTemplates } from "./nicheRanking";
import { ALL_NICHES, nicheById, templateForNiche } from "./niches";
import type { PostSummary } from "./postSummary";
import { DEFAULT_SOCIAL_THEME } from "./presets";
import { STARTER_TEMPLATES } from "./starterTemplates";
import type { StudioAspect } from "./studioTypes";
import type { SocialTheme } from "./types";

/** O que da marca aparece numa página: o resto do tema não muda a imagem. */
export type CoverTheme = Pick<SocialTheme, "handle" | "palette" | "displayFont" | "showSlideNumbers" | "showFooterHandle" | "logo" | "signature">;

/** Tudo que define a imagem de uma capa. Duas capas iguais têm o mesmo conteúdo aqui, e a mesma imagem. */
export type CoverArt = { slide: CanvasSlide; total: number; aspect: StudioAspect; paletteId: string; theme: CoverTheme };

/** Id de nicho que mostra os textos com que o modelo foi escrito. */
export const ORIGINAL_NICHE = "original";

function coverTheme(theme: SocialTheme, paletteId: string): CoverTheme {
  const { handle, palette, displayFont, showSlideNumbers, showFooterHandle, logo, signature } = theme;
  return {
    handle, displayFont, showSlideNumbers, showFooterHandle, logo, signature,
    // Fora da paleta da marca, as cores dela não aparecem e não podem separar imagens iguais.
    palette: paletteId === BRAND_PALETTE_ID ? palette : DEFAULT_SOCIAL_THEME.palette,
  };
}

/** Compilar uma página sorteia ids novos, também os de grupo das ilustrações; a imagem não depende deles, e o resumo da arte precisa repetir. */
const steadyIds = (slide: CanvasSlide): CanvasSlide => ({
  ...slide,
  id: "capa",
  elements: relinkTraces(slide.elements, slide.elements.map((el, i) => ({ ...el, id: `e${i}`, ...(el.type === "path" && el.groupId ? { groupId: undefined } : {}) }))),
});

/**
 * A capa de um modelo. Sem a marca ligada, todos os espaços dividem a mesma imagem, com um @ de exemplo.
 * Devolve null para modelo ou nicho que não existe.
 */
export function templateCoverArt(templateId: string, nicheId: string, theme: SocialTheme | null): CoverArt | null {
  const base = STARTER_TEMPLATES.find(t => t.id === templateId);
  const kit = nicheId === ORIGINAL_NICHE ? null : nicheById(nicheId);
  if (!base || kit === undefined) return null;
  const brand = theme?.useInPosts ? theme : null;
  const t = templateForBrand(templateForNiche(base, kit), brand);
  const aspect = t.aspect || "carousel";
  const canvas = canvasFromCompiled(compileDocToSlides(t.blocks), aspect, t.paletteId, 0, t.family, t.layouts, t.look);
  const slide = canvas.slides[0];
  if (!slide) return null;
  return { slide: steadyIds(slide), total: canvas.slides.length, aspect, paletteId: t.paletteId, theme: coverTheme(brand ?? { ...DEFAULT_SOCIAL_THEME, handle: "@seuperfil" }, t.paletteId) };
}

/** As capas sem marca de todos os modelos, em todos os nichos: primeiro as que cada nicho mostra ao abrir Modelos. */
export function modelCovers(): CoverArt[] {
  const art = (niche: string) => (t: { id: string }) => templateCoverArt(t.id, niche, null) ?? [];
  return [
    ...ALL_NICHES.flatMap(kit => (["carousel", "single", "story"] as const).flatMap(format => bestTemplates(kit, format, 12).flatMap(art(kit.id)))),
    ...[...ALL_NICHES.map(kit => kit.id), ORIGINAL_NICHE].flatMap(niche => STARTER_TEMPLATES.flatMap(art(niche))),
  ];
}

export function postCoverArt(post: PostSummary, theme: SocialTheme): CoverArt | null {
  if (!post.cover) return null;
  return { slide: steadyIds(post.cover), total: post.pageCount, aspect: post.aspect, paletteId: post.paletteId, theme: coverTheme(theme, post.paletteId) };
}

/** Resumo curto e estável do que a marca muda na capa, para o endereço da imagem mudar junto com ela. */
export function themeStamp(theme: SocialTheme): string {
  const text = JSON.stringify([coverTheme(theme, BRAND_PALETTE_ID), theme.fonts ?? null]);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

const VERSION = process.env.COVER_VERSION ?? "dev";

export function templateCoverUrl(templateId: string, nicheId: string, theme: SocialTheme): string {
  const q = new URLSearchParams({ modelo: templateId, nicho: nicheId, v: VERSION });
  if (theme.useInPosts) q.set("marca", themeStamp(theme));
  return `/api/capas?${q}`;
}

export function postCoverUrl(post: Pick<PostSummary, "id" | "updatedAt">, theme: SocialTheme): string {
  return `/api/capas?${new URLSearchParams({ post: post.id, em: post.updatedAt, marca: themeStamp(theme), v: VERSION })}`;
}
