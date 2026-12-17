import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import type { SocialTheme } from "@/lib/social/types";
import {
  SITE_FONT_PAIRS,
  SITE_THEME_PRESETS,
  normalizeSiteThemeConfig,
  type SiteRadiusScale,
  type SiteSurface,
  type SiteThemeConfig,
  type SiteThemePalette,
} from "./schema";

export type SiteRadiusTokens = {
  id: SiteRadiusScale;
  label: string;
  card: string;
  media: string;
  btn: string;
  chip: string;
};

export const SITE_RADIUS_OPTIONS: ReadonlyArray<SiteRadiusTokens> = [
  { id: "sharp", label: "Retos", card: "4px", media: "2px", btn: "6px", chip: "4px" },
  { id: "gentle", label: "Discretos", card: "14px", media: "8px", btn: "8px", chip: "6px" },
  { id: "soft", label: "Suaves", card: "18px", media: "4px", btn: "9999px", chip: "0px" },
  { id: "pill", label: "Arredondados", card: "28px", media: "20px", btn: "9999px", chip: "9999px" },
];

export const SITE_SURFACE_OPTIONS: ReadonlyArray<{
  id: SiteSurface;
  label: string;
  hint: string;
}> = [
  { id: "default", label: "Padrão", hint: "Fundo principal da página" },
  { id: "soft", label: "Suave", hint: "Fundo acolhedor com tom da marca" },
  { id: "contrast", label: "Contraste", hint: "Fundo escuro com texto claro" },
];

/** Relative luminance (0–1) for #rgb or #rrggbb colors; invalid formats count as dark. */
export function luminance(hex: string): number {
  const clean = hex.trim().replace(/^#/, "");
  let full = clean;
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    full = clean
      .split("")
      .map(ch => ch + ch)
      .join("");
  }
  if (!/^[0-9a-f]{6}$/i.test(full)) return 0;
  const n = parseInt(full, 16);
  const channel = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * channel((n >> 16) & 255) +
    0.7152 * channel((n >> 8) & 255) +
    0.0722 * channel(n & 255)
  );
}

export function contrastRatio(hexA: string, hexB: string): number {
  const la = luminance(hexA);
  const lb = luminance(hexB);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Text color that reads best on `bg`, choosing between candidate `a` and `b`. */
export function readableOn(bg: string, a: string, b: string): string {
  return contrastRatio(bg, a) >= contrastRatio(bg, b) ? a : b;
}

export type ResolvedSiteThemeTokens = {
  palette: Required<SiteThemePalette>;
  fontPair: (typeof SITE_FONT_PAIRS)[number];
  radiusScale: SiteRadiusScale;
  radiusTokens: SiteRadiusTokens;
  contrastPrimaryOnBg: number;
  contrastPrimaryOnSurface: number;
  contrastAccentMinimum: number;
  contrastAccentAccessible: boolean;
  contrastAccessible: boolean;
  cssVars: Record<string, string>;
};

/** Resolves effective theme palette, typography vars, radius tokens, and WCAG contrast for a SiteDocumentV2. */
export function resolveSiteThemeTokens(
  rawTheme?: Partial<SiteThemeConfig> | null,
  brandTheme?: SocialTheme | null,
): ResolvedSiteThemeTokens {
  const normalized = normalizeSiteThemeConfig(rawTheme);
  const brandPalette = brandTheme?.palette ?? DEFAULT_SOCIAL_THEME.palette;
  const sourcePalette = normalized.useBrandPalette ? brandPalette : normalized.palette;

  const background = sourcePalette.background || normalized.palette.background || "#F7F5F3";
  const surface = sourcePalette.surface || normalized.palette.surface || "#FFFFFF";
  const primary = sourcePalette.primary || normalized.palette.primary || "#190701";
  const accent = sourcePalette.accent || normalized.palette.accent || primary;
  const accentSoft =
    sourcePalette.accentSoft ||
    normalized.palette.accentSoft ||
    `color-mix(in srgb, ${accent} 12%, ${background})`;
  const muted =
    sourcePalette.muted ||
    normalized.palette.muted ||
    `color-mix(in srgb, ${primary} 68%, ${background})`;

  const palette: Required<SiteThemePalette> = {
    background,
    surface,
    primary,
    accent,
    accentSoft,
    muted,
  };

  const fontPair =
    SITE_FONT_PAIRS.find(item => item.id === normalized.fontPairId) ?? SITE_FONT_PAIRS[0]!;
  const radiusTokens =
    SITE_RADIUS_OPTIONS.find(item => item.id === normalized.radiusScale) ?? SITE_RADIUS_OPTIONS[1]!;

  const contrastPrimaryOnBg = Number(contrastRatio(primary, background).toFixed(2));
  const contrastPrimaryOnSurface = Number(contrastRatio(primary, surface).toFixed(2));

  const onAccent = readableOn(accent, primary, background === primary ? surface : background);
  const accentMinimum = Math.min(contrastRatio(accent, background), contrastRatio(accent, surface), contrastRatio(onAccent, accent));
  // The page background is the natural ink-on text; the surface only steps in when that would not read.
  const onInk = contrastPrimaryOnBg >= 4.5 ? background : readableOn(primary, background, surface);

  // The refined finish fills bands and buttons with the accent, as long as it is deep enough to carry text.
  const band = contrastRatio(accent, background) >= 7 ? accent : primary;
  const onBand = band === primary ? onInk : background;

  const matchedPreset = !normalized.useBrandPalette
    ? SITE_THEME_PRESETS.find(item => item.id === normalized.presetId)
    : undefined;
  const expressive = matchedPreset?.expressive;

  const stageDark = expressive?.darkBg ?? (luminance(primary) < 0.12 ? primary : "#16151B");
  const stageOnDark = readableOn(stageDark, expressive?.darkInk ?? "#FFFFFF", background);
  const candidateHighlight = expressive?.darkHighlight;
  const highlightDark =
    candidateHighlight && contrastRatio(candidateHighlight, stageDark) >= 4.5
      ? candidateHighlight
      : contrastRatio(accentSoft, stageDark) >= 4.5
        ? accentSoft
        : "#FFB6DA";
  const stickerBg = expressive?.stickerBg ?? accentSoft;
  const stickerInk = readableOn(stickerBg, expressive?.stickerInk ?? primary, "#181622");
  const posterCta = expressive?.contactBg ?? accentSoft;
  const onPosterCta = readableOn(posterCta, expressive?.contactInk ?? primary, "#FFFFFF");
  const posterDecoA = expressive?.decoA ?? accentSoft;
  const posterDecoB = expressive?.decoB ?? surface;

  const cssVars: Record<string, string> = {
    "--sp-bg": background,
    "--sp-surface": surface,
    "--sp-ink": primary,
    "--sp-accent": accent,
    "--sp-on-accent": onAccent,
    "--sp-on-ink": onInk,
    "--sp-band": band,
    "--sp-on-band": onBand,
    "--sp-soft": accentSoft,
    "--sp-muted": muted,
    "--sp-line": `color-mix(in srgb, ${primary} 16%, transparent)`,
    "--sp-stage-dark": stageDark,
    "--sp-stage-on-dark": stageOnDark,
    "--sp-highlight-dark": highlightDark,
    "--sp-sticker-bg": stickerBg,
    "--sp-sticker-ink": stickerInk,
    "--sp-poster-cta": posterCta,
    "--sp-on-poster-cta": onPosterCta,
    "--sp-poster-deco-a": posterDecoA,
    "--sp-poster-deco-b": posterDecoB,
    "--sp-font-display": fontPair.displayVar,
    "--sp-font-body": fontPair.bodyVar,
    "--sp-font-mono": "var(--font-studio-mono)",
    "--sp-radius-card": radiusTokens.card,
    "--sp-radius-media": radiusTokens.media,
    "--sp-radius-btn": radiusTokens.btn,
    "--sp-radius-chip": radiusTokens.chip,
    backgroundColor: background,
    color: primary,
    fontFamily: `${fontPair.bodyVar}, var(--font-dm-sans), system-ui, sans-serif`,
  };

  return {
    palette,
    fontPair,
    radiusScale: radiusTokens.id,
    radiusTokens,
    contrastPrimaryOnBg,
    contrastPrimaryOnSurface,
    contrastAccentMinimum: Number(accentMinimum.toFixed(2)),
    contrastAccentAccessible: accentMinimum >= 4.5,
    contrastAccessible: contrastPrimaryOnBg >= 4.5 && contrastPrimaryOnSurface >= 4.5,
    cssVars,
  };
}

/** Applies a theme preset (`"brand"` or a named palette preset) onto a `SiteThemeConfig`. */
export function applyThemePresetToConfig(
  current: SiteThemeConfig,
  presetId: string,
  brandTheme?: SocialTheme | null,
  options?: { applyRecommendedFont?: boolean },
): SiteThemeConfig {
  if (presetId === "brand") {
    const brandPalette = brandTheme?.palette ?? DEFAULT_SOCIAL_THEME.palette;
    return normalizeSiteThemeConfig({
      ...current,
      presetId: "brand",
      useBrandPalette: true,
      palette: {
        background: brandPalette.background,
        surface: brandPalette.surface,
        primary: brandPalette.primary,
        accent: brandPalette.accent,
        accentSoft: brandPalette.accentSoft,
        muted: brandPalette.muted,
      },
      ...(options?.applyRecommendedFont ? { fontPairId: "editorial_serif" } : {}),
    });
  }

  const preset = SITE_THEME_PRESETS.find(item => item.id === presetId) ?? SITE_THEME_PRESETS[0]!;
  return normalizeSiteThemeConfig({
    ...current,
    presetId: preset.id,
    useBrandPalette: false,
    palette: { ...preset.palette },
    radiusScale: preset.radiusScale,
    ...(options?.applyRecommendedFont ? { fontPairId: preset.recommendedFontPairId } : {}),
  });
}
