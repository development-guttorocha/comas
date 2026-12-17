import recipesData from "./data/receitas-arquetipos.json";
import {
  SITE_THEME_PRESETS,
  normalizeSiteDocumentV2,
  type SiteBlock,
  type SiteContactBlock,
  type SiteContactVariant,
  type SiteContentBlock,
  type SiteContentVariant,
  type SiteDecorativeEffect,
  type SiteGalleryBlock,
  type SiteGalleryVariant,
  type SiteHeroBlock,
  type SiteHeroVariant,
  type SiteLayoutMode,
  type SiteMediaRef,
  type SiteMotionLevel,
  type SiteNiche,
  type SiteOffersBlock,
  type SiteOffersVariant,
  type SiteProjectItem,
  type SiteProjectPresentation,
  type SiteSurface,
  type SiteThemeConfig,
} from "./schema";
import type { SiteTemplate } from "./templates";

type RawMedia = {
  url: string;
  mobileUrl?: string;
  alt?: string;
  decorative?: boolean;
  focalPoint?: { x: number; y: number };
  focus?: string;
};

type RawHeroRecipeBlock = {
  id?: string;
  type: "hero";
  variant?: SiteHeroVariant;
  surface?: string;
  toggles?: {
    floatingCard?: boolean;
    stepBar?: boolean;
    trustBadge?: boolean;
    credential?: boolean;
    staticOnly?: boolean;
  };
  data: {
    brand?: string;
    megaWord?: string;
    eyebrow?: string;
    credential?: string;
    title: string;
    subtitle: string;
    image?: RawMedia;
    primaryCta: string;
    primaryHref?: string;
    primaryWhatsappMessage?: string;
    secondaryCta?: string;
    secondaryHref?: string;
    secondaryWhatsappMessage?: string;
    floatingCard?: { eyebrow: string; title: string; image?: RawMedia };
    steps?: string[];
    trustBadge?: { metric: string; label: string; avatars?: RawMedia[] };
    decorativeEffect?: SiteDecorativeEffect;
  };
};

type RawContentRecipeBlock = {
  id?: string;
  type: "content";
  variant?: SiteContentVariant;
  surface?: string;
  toggles?: {
    watermark?: boolean;
    trustBadge?: boolean;
    frameless?: boolean;
  };
  data: {
    eyebrow?: string;
    title?: string;
    subtitle?: string;
    projectId?: string;
    watermark?: string;
    body?: string;
    cta?: string;
    ctaHref?: string;
    ctaWhatsappMessage?: string;
    image?: RawMedia;
    trustBadge?: { metric: string; label: string; avatars?: RawMedia[] };
    collageImages?: Array<{ id?: string; image: RawMedia; caption?: string }>;
    captions?: string[];
    badges?: string[];
    cards?: Array<{
      id?: string;
      tag?: string;
      title: string;
      body: string;
      image?: RawMedia;
      span?: "wide" | "normal";
    }>;
  };
};

type RawOffersRecipeBlock = {
  id?: string;
  type: "offers";
  variant?: SiteOffersVariant;
  surface?: string;
  toggles?: { frameless?: boolean };
  data: {
    eyebrow?: string;
    title: string;
    subtitle?: string;
    cta?: string;
    ctaHref?: string;
    ctaWhatsappMessage?: string;
    items: Array<{
      id?: string;
      title: string;
      line?: string;
      description?: string;
      badge?: string;
      tags?: string[];
      image?: RawMedia;
      ctaLabel?: string;
      ctaHref?: string;
      whatsappMessage?: string;
      featured?: boolean;
    }>;
  };
};

type RawGalleryRecipeBlock = {
  id?: string;
  type: "gallery";
  variant?: SiteGalleryVariant;
  surface?: string;
  toggles?: { frameless?: boolean };
  data: {
    eyebrow?: string;
    title: string;
    subtitle?: string;
    beforeLabel?: string;
    afterLabel?: string;
    beforeImage?: RawMedia;
    afterImage?: RawMedia;
    items?: Array<{
      id?: string;
      image: RawMedia;
      caption?: string;
      beforeLabel?: string;
      afterImage?: RawMedia;
      afterLabel?: string;
      pairLabel?: string;
    }>;
  };
};

type RawContactRecipeBlock = {
  id?: string;
  type: "contact";
  variant?: SiteContactVariant;
  surface?: string;
  data: {
    eyebrow?: string;
    title: string;
    subtitle?: string;
    description?: string;
    cta?: string;
    ctaHref?: string;
    ctaWhatsappMessage?: string;
    address?: string;
    hours?: string;
    mapUrl?: string;
    decorativeEffect?: SiteDecorativeEffect;
  };
};

export type ArchetypeRecipeBlock =
  | RawHeroRecipeBlock
  | RawContentRecipeBlock
  | RawOffersRecipeBlock
  | RawGalleryRecipeBlock
  | RawContactRecipeBlock;

type RawProjectRecipeItem = {
  id?: string;
  title: string;
  category?: string;
  year?: string;
  description?: string;
  image?: RawMedia;
  imageFit?: "contain" | "cover";
  presentation?: SiteProjectPresentation;
  accentBg?: string;
  sceneBg?: string;
  sceneText?: string;
};

export type ArchetypeRecipe = {
  id: string;
  name: string;
  niche?: SiteNiche;
  nicheLabel?: string;
  tagline: string;
  recommendedTheme: string;
  motionLevel?: SiteMotionLevel;
  goodFor: ReadonlyArray<string>;
  layoutMode?: SiteLayoutMode;
  projects?: ReadonlyArray<RawProjectRecipeItem>;
  blocks: ReadonlyArray<ArchetypeRecipeBlock>;
};

function mapSurface(raw?: string, fallback: SiteSurface = "default"): SiteSurface {
  if (raw === "soft") return "soft";
  if (raw === "strong" || raw === "contrast") return "contrast";
  if (raw === "paper" || raw === "default" || raw === "photo") return "default";
  return fallback;
}

function toMediaRef(raw?: RawMedia): SiteMediaRef | undefined {
  if (!raw?.url) return undefined;
  return {
    url: raw.url,
    ...(raw.mobileUrl ? { mobileUrl: raw.mobileUrl } : {}),
    alt: raw.alt ?? "",
    ...(raw.decorative ? { decorative: true } : {}),
    ...(raw.focalPoint ? { focalPoint: raw.focalPoint } : {}),
  };
}

function themeForRecipe(presetId: string, niche: SiteNiche, motionLevel?: SiteMotionLevel): SiteThemeConfig {
  const preset = SITE_THEME_PRESETS.find(item => item.id === presetId) ?? SITE_THEME_PRESETS[0]!;
  return {
    presetId: preset.id,
    useBrandPalette: false,
    palette: { ...preset.palette },
    fontPairId: preset.recommendedFontPairId,
    radiusScale: preset.radiusScale,
    decorativeEffectsEnabled: niche !== "health",
    ...(motionLevel ? { motionLevel: niche === "health" ? "off" : motionLevel } : {}),
    finish: "refined",
  };
}

const DEFAULT_FALLBACK_MEDIA = "/site-modelos/estetica-flores.svg";

function compileBlock(block: ArchetypeRecipeBlock, index: number, niche: SiteNiche): SiteBlock {
  const id = block.id ?? `${block.type}-${index + 1}`;
  switch (block.type) {
    case "hero": {
      const d = block.data;
      const t = block.toggles ?? {};
      const isHealth = niche === "health";
      const image = toMediaRef(d.image);
      const floatImg = toMediaRef(d.floatingCard?.image);
      const result: SiteHeroBlock = {
        id,
        type: "hero",
        variant: block.variant ?? "split",
        surface: mapSurface(block.surface, "default"),
        props: {
          eyebrow: d.eyebrow ?? "",
          ...(d.brand ? { brandLabel: d.brand } : {}),
          ...(d.megaWord ? { megaWord: d.megaWord } : {}),
          ...(d.credential && t.credential !== false ? { credential: d.credential } : {}),
          title: d.title,
          subtitle: d.subtitle,
          ...(image ? { image } : {}),
          primaryCta: {
            label: d.primaryCta,
            href: d.primaryHref ?? "",
            ...(d.primaryHref ? {} : { whatsappMessage: d.primaryWhatsappMessage ?? "Olá! Vim pelo site e gostaria de mais informações." }),
          },
          ...(d.secondaryCta
            ? {
                secondaryCta: {
                  label: d.secondaryCta,
                  href: d.secondaryHref ?? "#metodo",
                  ...(d.secondaryWhatsappMessage ? { whatsappMessage: d.secondaryWhatsappMessage } : {}),
                },
              }
            : {}),
          ...(d.floatingCard
            ? {
                floatingCard: {
                  enabled: t.floatingCard !== false,
                  eyebrow: d.floatingCard.eyebrow,
                  title: d.floatingCard.title,
                  ...(floatImg ? { image: floatImg } : {}),
                },
              }
            : {}),
          ...(d.steps ? { steps: [...d.steps], showStepBar: t.stepBar !== false } : {}),
          ...(d.trustBadge
            ? {
                trustBadge: {
                  enabled: t.trustBadge !== false,
                  metric: d.trustBadge.metric,
                  label: d.trustBadge.label,
                  ...(d.trustBadge.avatars
                    ? { avatars: d.trustBadge.avatars.map(a => toMediaRef(a)).filter((a): a is SiteMediaRef => Boolean(a)) }
                    : {}),
                },
              }
            : {}),
          ...(isHealth || t.staticOnly ? { staticOnly: true } : {}),
          decorativeEffect: isHealth || t.staticOnly ? "none" : d.decorativeEffect ?? "none",
        },
      };
      return result;
    }

    case "content": {
      const d = block.data;
      const t = block.toggles ?? {};
      const image = toMediaRef(d.image);
      const collageImages = d.collageImages
        ? d.collageImages
            .map((item, idx) => {
              const media = toMediaRef(item.image);
              if (!media) return null;
              return {
                id: item.id ?? `col-${idx + 1}`,
                image: media,
                ...(item.caption ? { caption: item.caption } : {}),
              };
            })
            .filter((item): item is NonNullable<typeof item> => item !== null)
        : undefined;
      const steps = d.cards?.map((card, idx) => {
        const cardImg = toMediaRef(card.image);
        return {
          id: card.id ?? `step-${idx + 1}`,
          ...(card.tag ? { tag: card.tag } : {}),
          title: card.title,
          description: card.body,
          ...(cardImg ? { image: cardImg } : {}),
          ...(card.span ? { span: card.span } : {}),
        };
      });
      const result: SiteContentBlock = {
        id,
        type: "content",
        variant: block.variant ?? "reading",
        surface: mapSurface(block.surface, "default"),
        props: {
          eyebrow: d.eyebrow ?? "",
          title: d.title ?? "",
          ...(d.subtitle ? { subtitle: d.subtitle } : {}),
          ...(d.projectId ? { projectId: d.projectId } : {}),
          body: d.body ?? "",
          ...(image ? { image } : {}),
          ...(d.watermark ? { watermark: d.watermark, showWatermark: t.watermark !== false } : {}),
          ...(collageImages?.length ? { collageImages } : {}),
          ...(d.cta
            ? {
                cta: {
                  label: d.cta,
                  href: d.ctaHref ?? "#ofertas",
                  ...(d.ctaWhatsappMessage ? { whatsappMessage: d.ctaWhatsappMessage } : {}),
                },
              }
            : {}),
          ...(d.trustBadge
            ? {
                trustBadge: {
                  enabled: t.trustBadge !== false,
                  metric: d.trustBadge.metric,
                  label: d.trustBadge.label,
                },
              }
            : {}),
          ...(typeof t.frameless === "boolean" ? { frameless: t.frameless } : {}),
          badges: d.badges ?? [],
          ...(steps ? { steps } : {}),
        },
      };
      return result;
    }

    case "offers": {
      const d = block.data;
      const t = block.toggles ?? {};
      const result: SiteOffersBlock = {
        id,
        type: "offers",
        variant: block.variant ?? "cards",
        surface: mapSurface(block.surface, "default"),
        props: {
          eyebrow: d.eyebrow ?? "",
          title: d.title,
          ...(d.subtitle ? { subtitle: d.subtitle } : {}),
          ...(typeof t.frameless === "boolean" ? { frameless: t.frameless } : {}),
          ...(d.cta
            ? {
                footerCta: {
                  label: d.cta,
                  href: d.ctaHref ?? "",
                  ...(d.ctaHref ? {} : { whatsappMessage: d.ctaWhatsappMessage ?? "Olá! Vim pelo site e gostaria de mais informações." }),
                },
              }
            : {}),
          items: d.items.map((item, idx) => {
            const img = toMediaRef(item.image);
            return {
              id: item.id ?? `item-${idx + 1}`,
              title: item.title,
              ...(item.badge ? { badge: item.badge } : {}),
              description: item.description ?? item.line ?? "",
              ...(img ? { image: img } : {}),
              ...(item.tags ? { tags: item.tags } : {}),
              ctaLabel: item.ctaLabel ?? "",
              ctaHref: item.ctaHref ?? "",
              ...(item.whatsappMessage !== undefined ? { whatsappMessage: item.whatsappMessage } : {}),
              ...(item.featured ? { featured: true } : {}),
            };
          }),
        },
      };
      return result;
    }

    case "gallery": {
      const d = block.data;
      const t = block.toggles ?? {};
      const items = d.items?.length
        ? d.items.map((item, idx) => ({
            id: item.id ?? `gallery-${idx + 1}`,
            image: toMediaRef(item.image) ?? { url: DEFAULT_FALLBACK_MEDIA, alt: "" },
            ...(item.caption ? { caption: item.caption } : {}),
            ...(item.beforeLabel ? { beforeLabel: item.beforeLabel } : {}),
            ...(item.afterImage ? { pairAfterImage: toMediaRef(item.afterImage) } : {}),
            ...(item.afterLabel ? { afterLabel: item.afterLabel } : {}),
            ...(item.pairLabel ? { pairLabel: item.pairLabel } : {}),
          }))
        : d.beforeImage
          ? [
              {
                id: "compare-1",
                image: toMediaRef(d.beforeImage)!,
                ...(d.beforeLabel ? { beforeLabel: d.beforeLabel } : {}),
                ...(d.afterImage ? { pairAfterImage: toMediaRef(d.afterImage) } : {}),
                ...(d.afterLabel ? { afterLabel: d.afterLabel } : {}),
              },
            ]
          : [];
      const result: SiteGalleryBlock = {
        id,
        type: "gallery",
        variant: block.variant ?? "grid",
        surface: mapSurface(block.surface, "default"),
        props: {
          eyebrow: d.eyebrow ?? "",
          title: d.title,
          ...(d.subtitle ? { subtitle: d.subtitle } : {}),
          ...(typeof t.frameless === "boolean" ? { frameless: t.frameless } : {}),
          items,
        },
      };
      return result;
    }

    case "contact": {
      const d = block.data;
      const isHealth = niche === "health";
      const contactVariant: SiteContactVariant =
        block.variant === "card" || block.variant === "poster" ? block.variant : "banner";
      const result: SiteContactBlock = {
        id,
        type: "contact",
        variant: contactVariant,
        surface: mapSurface(block.surface, "contrast"),
        props: {
          ...(d.eyebrow ? { eyebrow: d.eyebrow } : {}),
          title: d.title,
          ...(d.description || d.subtitle ? { description: d.description ?? d.subtitle } : {}),
          ...(d.cta
            ? {
                cta: {
                  label: d.cta,
                  href: d.ctaHref ?? "",
                  ...(d.ctaHref ? {} : { whatsappMessage: d.ctaWhatsappMessage ?? "Olá! Vim pelo site e gostaria de falar no WhatsApp." }),
                },
              }
            : {}),
          ...(d.address ? { address: d.address } : {}),
          ...(d.hours ? { hours: d.hours } : {}),
          ...(d.mapUrl ? { mapUrl: d.mapUrl } : {}),
          decorativeEffect: isHealth ? "none" : d.decorativeEffect ?? "none",
        },
      };
      return result;
    }
  }
}

function compileProjects(rawProjects?: ReadonlyArray<RawProjectRecipeItem>): SiteProjectItem[] | undefined {
  if (!rawProjects) return undefined;
  return rawProjects.map((item, idx) => {
    const img = toMediaRef(item.image);
    return {
      id: item.id ?? `proj-${idx + 1}`,
      title: item.title,
      ...(item.category ? { category: item.category } : {}),
      ...(item.year ? { year: item.year } : {}),
      ...(item.description ? { description: item.description } : {}),
      ...(img ? { image: img } : {}),
      ...(item.imageFit ? { imageFit: item.imageFit } : {}),
      ...(item.presentation ? { presentation: item.presentation } : {}),
      ...(item.accentBg ? { accentBg: item.accentBg } : {}),
      ...(item.sceneBg ? { sceneBg: item.sceneBg } : {}),
      ...(item.sceneText ? { sceneText: item.sceneText } : {}),
    };
  });
}

/** Compiles any declarative JSON archetype recipe into a modular SiteTemplate without custom React code. */
export function compileArchetypeRecipe(recipe: ArchetypeRecipe): SiteTemplate {
  const niche: SiteNiche = recipe.niche ?? "custom";
  const layoutMode: SiteLayoutMode = recipe.layoutMode ?? "page";
  const blocks = recipe.blocks.map((block, idx) => compileBlock(block, idx, niche));
  const projects = compileProjects(recipe.projects);
  const theme = themeForRecipe(recipe.recommendedTheme, niche, recipe.motionLevel);

  // Validate compiled structure through the shared normalizer so any JSON recipe is guaranteed safe.
  const normalized = normalizeSiteDocumentV2(
    {
      slug: recipe.id,
      name: recipe.name,
      niche,
      templateId: recipe.id,
      templateRevision: 3,
      legacyTemplate: "landing",
      layoutMode,
      theme,
      ...(projects ? { projects } : {}),
      blocks,
    },
    recipe.id,
  );

  return {
    id: recipe.id,
    label: recipe.name,
    niche,
    nicheLabel: recipe.nicheLabel ?? recipe.goodFor.slice(0, 3).join(" · "),
    description: recipe.tagline,
    tagline: recipe.tagline,
    goodFor: [...recipe.goodFor],
    isArchetype: true,
    layoutMode,
    legacyTemplate: "landing",
    theme: normalized.theme,
    ...(normalized.projects ? { projects: normalized.projects } : {}),
    blocks: normalized.blocks,
  };
}

export const SITE_ARCHETYPE_RECIPES = recipesData.archetypes as ReadonlyArray<ArchetypeRecipe>;

export const SITE_ARCHETYPE_TEMPLATES: ReadonlyArray<SiteTemplate> =
  SITE_ARCHETYPE_RECIPES.map(compileArchetypeRecipe);
