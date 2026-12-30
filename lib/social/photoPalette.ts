import type { SocialPalette } from "./types";

/**
 * Cores da foto: uma foto vira uma paleta de um tom só, do claro ao escuro. O id guarda a cor de origem
 * (`foto-8a6b4f`), então o post salvo não depende da foto continuar no lugar.
 */
const PREFIX = "foto-";
type Hsl = [h: number, s: number, l: number];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const hexOf = (r: number, g: number, b: number) => `#${[r, g, b].map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
const rgbOf = (hex: string): [number, number, number] => { const n = Number.parseInt(hex.replace("#", ""), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export function hslOf(r: number, g: number, b: number): Hsl {
  const [x, y, z] = [r / 255, g / 255, b / 255], hi = Math.max(x, y, z), lo = Math.min(x, y, z), l = (hi + lo) / 2, d = hi - lo;
  if (!d) return [0, 0, l];
  const h = hi === x ? ((y - z) / d + 6) % 6 : hi === y ? (z - x) / d + 2 : (x - y) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}
function fromHsl(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l), f = (n: number) => { const k = (n + (((h % 360) + 360) % 360) / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
  return hexOf(f(0), f(8), f(4));
}
const light = (hex: string) => rgbOf(hex).map(v => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0);
const ratio = (a: string, b: string) => { const [x, y] = [light(a), light(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** Escurece até dar leitura sobre o fundo. */
function readable(h: number, s: number, from: number, bg: string, min = 4.7): string {
  let l = from, hex = fromHsl(h, s, l);
  while (ratio(hex, bg) < min && l > 0.04) { l -= 0.01; hex = fromHsl(h, s, l); }
  return hex;
}

/** Paleta de um tom só a partir de uma cor: fundo claro, destaque médio e tinta escura, todos legíveis entre si. */
export function tonalPalette(hex: string): SocialPalette {
  const [h, raw] = hslOf(...rgbOf(hex)), s = raw < 0.05 ? raw : clamp(raw, 0.12, 0.62);
  const background = fromHsl(h, s * 0.72, 0.845);
  return {
    background, surface: fromHsl(h, s * 0.6, 0.95), primary: fromHsl(h, s * 0.75, 0.125),
    accent: readable(h, s, 0.42, background), accentSoft: readable(h + 14, s * 0.8, 0.33, background, 5.6), muted: readable(h, s * 0.35, 0.36, background, 5),
    wrong: "#8E2F22", right: "#1C5A40",
  };
}

export const photoPaletteId = (hex: string) => PREFIX + hex.replace("#", "").toLowerCase();
export const photoColorOf = (id: string | undefined): string | undefined => (id && /^foto-[0-9a-f]{6}$/i.test(id) ? `#${id.slice(PREFIX.length).toUpperCase()}` : undefined);

/** Até `max` cores que dominam a foto, da mais presente para a menos, com tons bem diferentes entre si. `pixels` é RGBA. */
export function photoColors(pixels: ArrayLike<number>, max = 3): string[] {
  const bins = Array.from({ length: 24 }, () => ({ w: 0, r: 0, g: 0, b: 0 })), grey = { w: 0, r: 0, g: 0, b: 0 };
  let seen = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3]! < 128) continue;
    const r = pixels[i]!, g = pixels[i + 1]!, b = pixels[i + 2]!, [h, s, l] = hslOf(r, g, b);
    seen++;
    // Quase branco e quase preto não dizem a cor da foto; o meio-tom diz.
    const mid = clamp(1 - Math.abs(l - 0.5) * 1.9, 0, 1), chroma = s * (1 - Math.abs(2 * l - 1)), bin = chroma < 0.06 ? grey : bins[Math.floor(h / 15) % 24]!, w = (bin === grey ? 0.25 : 0.3 + chroma) * mid;
    bin.w += w; bin.r += r * w; bin.g += g * w; bin.b += b * w;
  }
  if (!seen) return [];
  const total = bins.reduce((n, b) => n + b.w, grey.w), out: Array<{ hex: string; h: number; grey: boolean }> = [];
  for (const b of [...bins, grey].filter(b => b.w > total * 0.05).sort((a, b) => b.w - a.w)) {
    const rgb = [b.r / b.w, b.g / b.w, b.b / b.w] as const, [h, s] = hslOf(...rgb), isGrey = b === grey || s < 0.14;
    // Dois tons que o olho lê como o mesmo não viram duas opções.
    if (out.some(o => rgbOf(o.hex).reduce((n, v, i) => n + Math.abs(v - rgb[i]!), 0) < 60)) continue;
    if (out.some(o => (isGrey ? o.grey : !o.grey && Math.min(Math.abs(o.h - h), 360 - Math.abs(o.h - h)) < 26))) continue;
    out.push({ hex: hexOf(...rgb), h, grey: isGrey });
    if (out.length === max) break;
  }
  return out.map(o => o.hex);
}
