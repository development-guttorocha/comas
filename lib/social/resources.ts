import catalog from "@/content/social/studio-resources.json";

export const studioResources = catalog;
export type StudioResource = (typeof catalog.assets)[number];

export function studioResourceUrl(asset: StudioResource, light = false): string {
  const suffix = asset.category === "icons" && light ? "-light" : "";
  return `/studio-resources/${asset.category}/${asset.id}${suffix}.webp`;
}

/**
 * Foto do Pexels ou do Unsplash (campo `source`). A licença permite usar dentro de uma arte, mas não
 * oferecer a foto solta para baixar: ela aparece nos modelos e fica fora da busca de fotos avulsas.
 */
export const isSigned = (asset: StudioResource): boolean => "source" in asset && Boolean(asset.source);
