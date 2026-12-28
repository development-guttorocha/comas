import { BRAND_PALETTE_ID, contrastRatio, type SlideLook } from "./canvas";
import type { StarterTemplate } from "./starterTemplates";
import { brandTypeSetId, readBrandFont, type BrandFonts } from "./typeSets";
import type { SocialPalette, SocialTheme } from "./types";

/**
 * A marca nos modelos: das cores e fontes de quem usa para a paleta e a combinação de fontes que
 * todos os pacotes entendem. Nada aqui toca no DOM.
 */

type Rgb = [number, number, number];
const HEX = /^#[0-9a-f]{6}$/i;
const toRgb = (hex: string): Rgb => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const toHex = (rgb: readonly number[]) => `#${rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
/** Mistura duas cores: 0 devolve a primeira, 1 a segunda. */
export const mixHex = (a: string, b: string, t: number) => toHex(toRgb(a).map((v, i) => v + (toRgb(b)[i]! - v) * t));

/** "#abc", "ABCDEF" ou "rgb(1, 2, 3)" viram "#AABBCC"; o que não é cor opaca vira null. */
export function normalizeHex(raw: string): string | null {
  const v = raw.trim().toLowerCase();
  const short = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(v);
  if (short) return `#${short.slice(1).map(c => c + c).join("")}`.toUpperCase();
  if (/^#?[0-9a-f]{6}$/.test(v)) return `#${v.replace("#", "")}`.toUpperCase();
  const rgb = /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/.exec(v);
  if (!rgb) return null;
  if (rgb[4] && parseFloat(rgb[4]) !== (rgb[4].endsWith("%") ? 100 : 1)) return null;
  return toHex(rgb.slice(1, 4).map(Number));
}

/** Quanto a cor é viva, de 0 (cinza, preto, branco) a 1. */
export function vividness(hex: string): number {
  const [r, g, b] = toRgb(hex);
  return (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
}

const distance = (a: string, b: string) => Math.hypot(...toRgb(a).map((v, i) => v - toRgb(b)[i]!));

/** Junta tons quase iguais e põe as cores vivas antes das neutras, respeitando o peso de cada uma. */
export function rankColors(found: Array<{ hex: string; weight: number }>, limit = 5): string[] {
  const groups: Array<{ hex: string; weight: number }> = [];
  for (const c of [...found].sort((a, b) => b.weight - a.weight)) {
    const near = groups.find(g => distance(g.hex, c.hex) < 42);
    if (near) near.weight += c.weight;
    else groups.push({ ...c });
  }
  return groups
    .map(g => ({ hex: g.hex, score: Math.sqrt(g.weight) * (0.08 + vividness(g.hex)) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(g => g.hex);
}

/** Cores principais de uma imagem (pixels RGBA). Ignora o que é transparente. */
export function colorsFromPixels(data: ArrayLike<number>): { colors: string[]; ink: string | null; transparent: boolean } {
  const bins = new Map<number, [number, number, number, number]>();
  let seen = 0;
  let clear = 0;
  const sum = [0, 0, 0];
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3]! < 128) { clear++; continue; }
    const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!];
    seen++;
    sum[0]! += r; sum[1]! += g; sum[2]! += b;
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bin = bins.get(key) ?? [0, 0, 0, 0];
    bin[0] += r; bin[1] += g; bin[2] += b; bin[3]++;
    bins.set(key, bin);
  }
  const transparent = clear > (seen + clear) * 0.05;
  if (!seen) return { colors: [], ink: null, transparent };
  const found = [...bins.values()].filter(b => b[3] > seen * 0.004).map(b => ({ hex: toHex([b[0] / b[3], b[1] / b[3], b[2] / b[3]]), weight: b[3] / seen }));
  return { colors: rankColors(found), ink: toHex(sum.map(v => v / seen)), transparent };
}

/** Escurece (ou clareia) uma cor até ela ter o contraste pedido com todas as outras. */
function until(hex: string, toward: string, against: string[], ratio: number): string {
  for (let t = 0; t <= 1; t += 0.04) {
    const c = mixHex(hex, toward, t);
    if (against.every(b => contrastRatio(c, b) >= ratio)) return c;
  }
  return toward;
}

/**
 * De uma a três cores da marca para a paleta completa. A principal vira destaque, a segunda (ou um
 * tom claro da principal) o apoio, e o texto é a principal bem escura. Os contrastes são garantidos
 * aqui: uma cor clara demais para texto é escurecida só no papel em que precisa ser lida.
 */
export function paletteFromColors(main: string, second?: string, paper?: string): SocialPalette {
  const given = HEX.test(main) ? main.toUpperCase() : "#3E2A8D";
  // Amarelo, rosa claro e afins não servem de letra e escurecidos viram outra cor: ficam como estão,
  // no fundo, e quem escreve é a cor de apoio, quando ela é legível.
  const pale = contrastRatio(given, "#FFFFFF") < 2.6;
  const swap = pale && Boolean(second && HEX.test(second) && contrastRatio(second, "#FFFFFF") >= 2.6);
  const accentBase = swap ? second!.toUpperCase() : given;
  if (pale) second = given;
  const light = paper && HEX.test(paper) && contrastRatio(paper, "#120E1A") >= 13 ? paper.toUpperCase() : mixHex(accentBase, "#FFFFFF", 0.93);
  const papers = [light, "#FFFFFF"];
  const accent = until(accentBase, "#120E1A", papers, 4.6);
  const primary = until(mixHex(accentBase, "#120E1A", 0.72), "#120E1A", papers, 10);
  const soft = second && HEX.test(second) && (pale || distance(second, accentBase) >= 42) ? second : mixHex(accentBase, "#FFFFFF", 0.78);
  // O apoio fica atrás do texto principal e do destaque.
  const accentSoft = until(soft, "#FFFFFF", [primary, accent], 4.6);
  return {
    background: light,
    surface: "#FFFFFF",
    primary,
    accent,
    accentSoft,
    muted: until(mixHex(primary, light, 0.35), primary, papers, 5),
    wrong: "#A32A20",
    right: "#17573F",
  };
}

/** Fontes conferidas do tema, ou null quando a marca não escolheu. */
export function themeFonts(theme: Pick<SocialTheme, "fonts"> | null | undefined): BrandFonts | null {
  const title = readBrandFont(theme?.fonts?.title);
  const body = readBrandFont(theme?.fonts?.body);
  return title && body ? { title, body } : null;
}

export type BrandStyle = { paletteId: string; typeSet?: string };

/** Paleta e fontes da marca para um post novo; null quando a marca não está ligada nos posts. */
export function brandStyle(theme: SocialTheme | null | undefined): BrandStyle | null {
  if (!theme?.useInPosts) return null;
  const fonts = themeFonts(theme);
  return { paletteId: BRAND_PALETTE_ID, ...(fonts ? { typeSet: brandTypeSetId(fonts) } : {}) };
}

/** O modelo com as cores e as fontes da marca; sem marca ligada, volta como veio. */
export function templateForBrand(template: StarterTemplate, theme: SocialTheme | null | undefined): StarterTemplate {
  const style = brandStyle(theme);
  if (!style) return template;
  return { ...template, paletteId: style.paletteId, look: brandLook(template.look, theme) };
}

export function brandLook(look: SlideLook | undefined, theme: SocialTheme | null | undefined): SlideLook {
  const style = brandStyle(theme);
  return { ...look, ...(style?.typeSet ? { typeSet: style.typeSet } : {}) };
}

/** Assinatura das páginas: o que aparece onde o modelo põe o @. */
export function signatureOf(theme: Pick<SocialTheme, "logo" | "signature"> | null | undefined): { logo: NonNullable<SocialTheme["logo"]> | null; handle: boolean } {
  const logo = theme?.logo?.src && theme.logo.ratio > 0 ? theme.logo : null;
  const mode = logo ? (theme?.signature ?? "both") : "handle";
  return { logo: mode === "handle" ? null : logo, handle: mode !== "logo" };
}

/** Como mostrar o logo sobre um fundo: nas cores dele, ou todo branco ou preto quando não daria para ver. */
export function logoTone(ink: string | undefined, behind: string): "own" | "white" | "black" {
  if (!ink || !HEX.test(ink) || !HEX.test(behind) || contrastRatio(ink, behind) >= 2.4) return "own";
  return contrastRatio("#FFFFFF", behind) >= contrastRatio("#120E1A", behind) ? "white" : "black";
}

/** Tema recebido do navegador: mantém o que conhece e descarta logo ou fonte inválidos. */
export function cleanBrandFields(theme: SocialTheme): SocialTheme {
  const logo = theme.logo;
  const src = typeof logo?.src === "string" && /^(\/social-media\/|https:\/\/)/.test(logo.src) ? logo.src : null;
  const ratio = Number(logo?.ratio);
  return {
    ...theme,
    logo: src && ratio > 0.05 && ratio < 20 ? { src, ratio, ...(logo?.ink && HEX.test(logo.ink) ? { ink: logo.ink } : {}) } : null,
    signature: theme.signature === "logo" || theme.signature === "both" ? theme.signature : "handle",
    fonts: themeFonts(theme),
    useInPosts: theme.useInPosts === true,
    ...(typeof theme.niche === "string" ? { niche: theme.niche.slice(0, 60) } : {}),
    ...(typeof theme.welcomedAt === "string" ? { welcomedAt: theme.welcomedAt.slice(0, 40) } : {}),
  };
}
