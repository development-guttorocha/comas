import index from "@/content/social/biblioteca.json";
import { CANVAS_SIZE, shapeEl, uid, type CanvasElement } from "./canvas";
import { NICHE_OBJECTS, OBJECT_PHOTOS } from "./nicheObjects";
import type { StudioResource } from "./resources";
import type { StudioAspect } from "./studioTypes";

/**
 * Objetos soltos da aba Objetos e da busca do editor. Não cadastre nada aqui: a lista vem de
 * `content/social/biblioteca.json`, que `scripts/biblioteca/gerar.ts` refaz a partir das pastas de
 * `public/studio-resources` e dos modelos, e dos objetos de nicho.
 */
export type LibraryObject = { id: string; group: string; label: string; keywords: string } & (
  | { kind: "image"; asset: StudioResource }
  | { kind: "piece"; el: CanvasElement }
);

const GROUP_OF = index.groups as Record<string, string>;

const images = index.images.map((i): LibraryObject => ({
  id: `${i.folder}/${i.id}`,
  group: GROUP_OF[i.folder] ?? i.folder,
  label: i.label,
  keywords: i.keywords,
  kind: "image",
  asset: { id: i.id, label: i.label, keywords: i.keywords, category: i.folder, width: i.width, height: i.height, author: "izibizi", sourceUrl: "" },
}));

const BOX = { x: 0, y: 0, w: 420, h: 420 };
const stickers = NICHE_OBJECTS.map((o): LibraryObject => ({
  id: `adesivo/${o.id}`, group: "Adesivos", label: o.label, keywords: `adesivo desenho ${o.keywords}`,
  kind: "piece", el: shapeEl("free", "sticker", BOX, "accent", { glyph: o.id, borderColor: "accentSoft" }),
}));
const labelOf = new Map(index.images.filter(i => i.folder === "objetos").map(i => [i.id, i]));
const inks = OBJECT_PHOTOS.map((id): LibraryObject => ({
  id: `reticula/${id}`, group: "Retícula", label: labelOf.get(id)?.label ?? id, keywords: `reticula impresso pontos ${labelOf.get(id)?.keywords ?? ""}`,
  kind: "piece", el: shapeEl("free", "ink-object", BOX, "accent", { glyph: id }),
}));
const pieces = index.pieces.map((p): LibraryObject => ({
  id: `peca/${p.id}`, group: "Peças dos modelos", label: p.label, keywords: p.keywords, kind: "piece", el: p.el as unknown as CanvasElement,
}));

export const OBJECT_LIBRARY: readonly LibraryObject[] = [...images, ...stickers, ...inks, ...pieces];
/** Na ordem em que aparecem. Pasta nova vira grupo novo. */
export const OBJECT_GROUPS: readonly string[] = [...new Set(OBJECT_LIBRARY.map(o => o.group))];

/** A peça pronta para entrar na página: id próprio, dentro da página e no centro. */
export function placePiece(source: CanvasElement, aspect: StudioAspect): CanvasElement {
  const { width, height } = CANVAS_SIZE[aspect];
  const scale = Math.min(1, width / source.w, height / source.h);
  const w = Math.round(source.w * scale);
  const h = Math.round(source.h * scale);
  return { ...structuredClone(source), id: uid(source.type[0]), w, h, x: Math.round((width - w) / 2), y: Math.round((height - h) / 2) };
}
