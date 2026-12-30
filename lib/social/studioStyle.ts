import type { StyleFamily } from "./canvas";
import { STARTER_TEMPLATES } from "./starterTemplates";
import type { TemplatePreset } from "./types";

/**
 * The visual lines Gutto chose for the studio's posts, newest reference packs included.
 * "Criar com IA" builds posts in these families, never in the older editorial/minimal/pop/jornal ones.
 */
export const CURRENT_FAMILIES: readonly StyleFamily[] = ["meia", "museu", "achado", "tecla", "natureza", "prazer", "preco", "dia", "voz", "figura", "metafora", "interf", "traco", "entre", "ordem", "gente", "dentro", "ideia", "letra", "rasgo", "mural", "respiro", "cena", "revista", "tiragem", "ensaio", "mesa", "costura", "setenta", "colagem", "poster", "zine", "duo", "numerada", "rosa", "datilo"];

/** The first family tried for each kind of post; the rest follow in CURRENT_FAMILIES order. */
const PRIMARY_FAMILY: Record<TemplatePreset, StyleFamily> = {
  repertorio_banca: "colagem",
  cycle_steps: "numerada",
  before_after: "colagem",
  radar_temas: "duo",
  quick_tip: "poster",
};

/** Palettes each family is drawn with, taken from its own models so colours and composition match. */
export function palettesForFamily(family: StyleFamily): string[] {
  const seen = new Set<string>();
  for (const t of STARTER_TEMPLATES) if (t.family === family) seen.add(t.paletteId);
  return [...seen];
}

export function familyOrderFor(preset: TemplatePreset): StyleFamily[] {
  const first = PRIMARY_FAMILY[preset] ?? "colagem";
  return [first, ...CURRENT_FAMILIES.filter(f => f !== first)];
}

/**
 * Family and palette for the `index`-th option of one AI request: each option a different family,
 * and `seed` turns the palette so two requests for the same kind of post don't look identical.
 */
export function pickStudioStyle(preset: TemplatePreset, index = 0, seed = 0): { family: StyleFamily; paletteId: string } {
  const families = familyOrderFor(preset);
  const family = families[index % families.length]!;
  const palettes = palettesForFamily(family);
  const paletteId = palettes.length ? palettes[Math.abs(seed) % palettes.length]! : "vermelho_tipografico";
  return { family, paletteId };
}

/** Next palette of the same family, for "Trocar visual" on a generated option. */
export function nextPaletteInFamily(family: StyleFamily | undefined, current: string): string {
  const palettes = family ? palettesForFamily(family) : [];
  if (!palettes.length) return current;
  const i = palettes.indexOf(current);
  return palettes[(i + 1) % palettes.length]!;
}
