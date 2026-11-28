import catalog from "@/content/social/studio-resources.json";

export const studioResources = catalog;
export type StudioResource = (typeof catalog.assets)[number];

export function studioResourceUrl(asset: StudioResource, light = false): string {
  const suffix = asset.category === "icons" && light ? "-light" : "";
  return `/studio-resources/${asset.category}/${asset.id}${suffix}.webp`;
}
