import catalog from "@/content/social/studio-resources.json";
import { isSigned, studioResourceUrl, type StudioResource } from "./resources";

/** Fotos de página inteira de um nicho (`cena-<nicho>-<n>` no catálogo). Nicho sem fotos usa as gerais. */
export function scenesOf(nicheId: string | undefined): string[] {
  const of = (id: string) => catalog.assets.filter(a => a.category === "photos" && a.id.startsWith(`cena-${id}-`)).map(a => a.id);
  const own = nicheId ? of(nicheId) : [];
  return own.length ? own : of("geral");
}

const signed = new Set(catalog.assets.filter(a => isSigned(a as StudioResource)).map(a => a.id));
/** Cena da curadoria autoral (Pexels e Unsplash). */
export const isSignedScene = (id: string): boolean => signed.has(id);

/** Endereço das fotos de exemplo pedidas (ids de fotos do catálogo separados por vírgula); id desconhecido fica de fora. */
export function sceneUrls(ids: string | undefined | null): string[] {
  return (ids ?? "").split(",").flatMap(id => {
    const asset = catalog.assets.find(a => a.category === "photos" && a.id === id.trim());
    return asset ? [studioResourceUrl(asset as StudioResource)] : [];
  });
}
