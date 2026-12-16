import type { SiteBlock, SiteDecorativeEffect, SiteDocumentV2 } from "./schema";

export type ResolvedBlockEffect = Exclude<SiteDecorativeEffect, "none">;

/** A page that shows the refined finish. The links layout has a single look. */
export function isRefinedPage(doc: Pick<SiteDocumentV2, "theme" | "layoutMode">): boolean {
  return doc.theme.finish === "refined" && doc.layoutMode === "page";
}

/** Health pages keep plain backgrounds, so their blocks take no ornament. */
export function isEffectEligible(doc: Pick<SiteDocumentV2, "theme" | "layoutMode" | "niche">, type: SiteBlock["type"]): boolean {
  return isRefinedPage(doc) && doc.niche !== "health" && (type === "hero" || type === "contact");
}

/**
 * Ornament of each visible block. The theme decides who may have one, the author picks it, and only the first
 * block that asks for movement gets it: a page never has two moving surfaces.
 */
export function resolveBlockEffects(
  doc: Pick<SiteDocumentV2, "theme" | "layoutMode" | "niche">,
  blocks: ReadonlyArray<SiteBlock>,
): Map<string, ResolvedBlockEffect> {
  const effects = new Map<string, ResolvedBlockEffect>();
  if (!doc.theme.decorativeEffectsEnabled) return effects;
  let moving = false;
  for (const block of blocks) {
    if (block.hidden || (block.type !== "hero" && block.type !== "contact")) continue;
    if (block.type === "hero" && block.props.staticOnly) continue;
    if (!isEffectEligible(doc, block.type)) continue;
    const asked = block.props.decorativeEffect;
    if (!asked || asked === "none") continue;
    const animated = asked === "motion" || asked === "shader";
    const effect: ResolvedBlockEffect = animated && !moving ? asked : "static";
    if (animated && effect !== "static") moving = true;
    effects.set(block.id, effect);
  }
  return effects;
}

const RULES = 15;
const WIDTH = 480;
const HEIGHT = 360;

/** Ruled notebook lines that swell into a wave, as SVG paths. Drawn once: no script runs on the page. */
export const NOTEBOOK_WAVE_PATHS: ReadonlyArray<string> = Array.from({ length: RULES }, (_, row) => {
  const y = ((row + 1) * HEIGHT) / (RULES + 1);
  const points: string[] = [];
  for (let x = 0; x <= WIDTH; x += 12) {
    const swell = Math.exp(-(((x - 300) / 105) ** 2)) * Math.exp(-(((row - 7) / 5) ** 2));
    const lift = 46 * swell * Math.sin((x - 180) / 38 + row * 0.16);
    points.push(`${x} ${(y - lift).toFixed(1)}`);
  }
  return `M${points.join("L")}`;
});
