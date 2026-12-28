import { contrastRatio } from "@/lib/social/canvas";
import type { SocialPalette } from "@/lib/social/types";

/** A cor mais escura da paleta, para as peças que pedem tinta (celular, alça, lombada). */
export function darkest(palette: SocialPalette): string {
  const dark = [palette.primary, palette.accent, palette.muted, palette.background].sort((a, b) => contrastRatio(b, "#FFFFFF") - contrastRatio(a, "#FFFFFF"))[0]!;
  return contrastRatio(dark, "#FFFFFF") >= 6 ? dark : "#201A1E";
}
