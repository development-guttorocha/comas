import { lineMetrics, measuredWidth } from "./fontMetrics";

/**
 * Preço de vitrine: "R$ 49,90 /mês" continua sendo um texto só, e o desenho separa o cifrão, o número, os
 * centavos e o resto. Serve também para porcentagem ("50% OFF") e parcela ("3x sem juros").
 */
export type PriceParts = { before: string; whole: string; up: string; down: string };

/** Tamanho de cada parte em relação ao número. */
export const PRICE_SCALE = { before: 0.34, up: 0.46, down: 0.24 } as const;
/** Respiro entre as partes, em `em` do número. */
export const PRICE_GAP = 0.05;

/** As partes do preço, ou `null` quando o texto não tem número. */
export function splitPrice(text: string): PriceParts | null {
  const m = /^(\D*?)\s*(\d{1,3}(?:\.\d{3})+|\d+)(,\d{1,2}|\s?%|x(?![a-zà-ú]))?\s*([\s\S]*)$/iu.exec(text.trim());
  if (!m) return null;
  return { before: m[1]!.trim(), whole: m[2]!, up: (m[3] ?? "").trim(), down: m[4]!.replace(/\s+/g, " ").trim() };
}

const width = (family: string | undefined, weight: number, text: string, track: number) =>
  text ? measuredWidth(family, weight, false, text, track) ?? text.length * 0.56 : 0;

/** Largura do preço em `em` do número. O espaço entre letras vale só para o número. */
export function priceEm(p: PriceParts, family: string | undefined, weight: number, track = 0): number {
  const s = PRICE_SCALE;
  const side = Math.max(width(family, weight, p.up, 0) * s.up, width(family, weight, p.down, 0) * s.down);
  return (p.before ? width(family, weight, p.before, 0) * s.before + PRICE_GAP : 0) + width(family, weight, p.whole, track) + (side ? side + PRICE_GAP : 0);
}

/** Quanto uma parte de tamanho `scale` sobe para alinhar o alto dela com o do número, em `em` da própria parte. */
export function priceLift(family: string | undefined, weight: number, scale: number): number {
  const cap = family ? lineMetrics(family, weight, false).cap : 0.72;
  return cap / scale - cap;
}
