import { publicPathForPage, sanitizeSiteSlug, type SitePage, type SitePageTemplate } from "./model";

export type SiteNiche = "education" | "health" | "aesthetics" | "custom";
export type SiteLayoutMode = "page" | "links";
export type SiteSurface = "default" | "soft" | "contrast";
export type SiteRadiusScale = "sharp" | "gentle" | "soft" | "pill";
/** `static` draws the block's ornament; `motion` adds one short entrance on wide screens. */
export type SiteDecorativeEffect = "none" | "static" | "motion";

export type SiteThemePalette = {
  background: string;
  surface: string;
  primary: string;
  accent: string;
  accentSoft?: string;
  muted?: string;
};

export type SiteThemeConfig = {
  presetId: string;
  useBrandPalette: boolean;
  palette: SiteThemePalette;
  fontPairId: string;
  radiusScale: SiteRadiusScale;
  decorativeEffectsEnabled: boolean;
  /** Absent on pages created before the refined finish, which keep the look they were published with. */
  finish?: "refined";
};

export type SiteMediaRef = {
  url: string;
  alt: string;
  decorative?: boolean;
  focalPoint?: { x: number; y: number };
};

export type SiteCtaLink = {
  label: string;
  href: string;
  whatsappMessage?: string;
};

export type SiteHeroBlock = {
  id: string;
  type: "hero";
  variant: "split" | "editorial";
  surface: SiteSurface;
  hidden?: boolean;
  props: {
    eyebrow: string;
    credential?: string;
    title: string;
    subtitle: string;
    image?: SiteMediaRef;
    primaryCta: SiteCtaLink;
    secondaryCta?: SiteCtaLink;
    decorativeEffect?: SiteDecorativeEffect;
  };
};

export type SiteContentStep = {
  id: string;
  title: string;
  description: string;
};

export type SiteContentBlock = {
  id: string;
  type: "content";
  variant: "reading" | "split";
  surface: SiteSurface;
  hidden?: boolean;
  props: {
    eyebrow: string;
    title: string;
    body: string;
    image?: SiteMediaRef;
    badges: string[];
    steps?: SiteContentStep[];
  };
};

export type SiteOfferBlockItem = {
  id: string;
  title: string;
  badge?: string;
  description: string;
  image?: SiteMediaRef;
  price?: string;
  tags?: string[];
  ctaLabel: string;
  ctaHref: string;
  whatsappMessage?: string;
  featured?: boolean;
};

export type SiteOffersBlock = {
  id: string;
  type: "offers";
  variant: "list" | "cards";
  surface: SiteSurface;
  hidden?: boolean;
  props: {
    eyebrow: string;
    title: string;
    items: SiteOfferBlockItem[];
  };
};

export type SiteProofItem = {
  id: string;
  quote: string;
  author: string;
  credential?: string;
  rating?: number;
};

export type SiteProofBlock = {
  id: string;
  type: "proof";
  variant: "featured" | "grid";
  surface: SiteSurface;
  hidden?: boolean;
  props: {
    eyebrow: string;
    title: string;
    items: SiteProofItem[];
  };
};

export type SiteGalleryItem = {
  id: string;
  image: SiteMediaRef;
  caption?: string;
  pairAfterImage?: SiteMediaRef;
  pairLabel?: string;
};

export type SiteGalleryBlock = {
  id: string;
  type: "gallery";
  variant: "grid" | "featured";
  surface: SiteSurface;
  hidden?: boolean;
  props: {
    eyebrow: string;
    title: string;
    /** `full` shows each picture whole, for results that a crop would hide. Refined finish only. */
    imageFit?: "crop" | "full";
    items: SiteGalleryItem[];
  };
};

export type SiteFaqBlockItem = {
  id: string;
  question: string;
  answer: string;
};

export type SiteFaqBlock = {
  id: string;
  type: "faq";
  variant: "single" | "split";
  surface: SiteSurface;
  hidden?: boolean;
  props: {
    eyebrow: string;
    title: string;
    intro?: string;
    items: SiteFaqBlockItem[];
  };
};

export type SiteStudioFeedBlock = {
  id: string;
  type: "studio_feed";
  variant: "cards" | "list";
  surface: SiteSurface;
  hidden?: boolean;
  props: {
    eyebrow: string;
    title: string;
    mode: "auto" | "manual";
    pinnedPostIds: string[];
    limit: number;
    linkLabel?: string;
    linkHref?: string;
  };
};

export type SiteContactBlock = {
  id: string;
  type: "contact";
  variant: "banner" | "card";
  surface: SiteSurface;
  hidden?: boolean;
  props: {
    eyebrow?: string;
    title: string;
    description?: string;
    cta?: SiteCtaLink;
    secondaryCta?: SiteCtaLink;
    address?: string;
    mapUrl?: string;
    hours?: string;
    decorativeEffect?: SiteDecorativeEffect;
  };
};

export type SiteBlock =
  | SiteHeroBlock
  | SiteContentBlock
  | SiteOffersBlock
  | SiteProofBlock
  | SiteGalleryBlock
  | SiteFaqBlock
  | SiteStudioFeedBlock
  | SiteContactBlock;

export type SiteBlockType = SiteBlock["type"];

export type SiteDocumentV2 = {
  schemaVersion: 2;
  slug: string;
  name: string;
  niche: SiteNiche;
  templateId: string;
  /** Revisão visual gravada ao criar a página. Documentos anteriores não ganham novos padrões ao abrir. */
  templateRevision?: 3;
  legacyTemplate: SitePageTemplate;
  layoutMode: SiteLayoutMode;
  theme: SiteThemeConfig;
  header: {
    navAnchors?: Array<{ label: string; href: string }>;
    ctaLabel?: string;
    ctaHref?: string;
  };
  floatingWhatsApp: {
    enabled: boolean;
    message?: string;
  };
  contact: SitePage["contact"];
  seo: SitePage["seo"];
  blocks: SiteBlock[];
  updatedAt: string;
};

export type SitePageRecord = {
  slug: string;
  schemaVersion: 2;
  niche: SiteNiche;
  templateId: string;
  draftDoc: SiteDocumentV2;
  publishedDoc: SiteDocumentV2 | null;
  previousPublishedDoc: SiteDocumentV2 | null;
  draftRevision: string;
  hasUnpublishedChanges: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export const SITE_THEME_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  description: string;
  niche: SiteNiche;
  recommendedFontPairId: string;
  palette: SiteThemePalette;
  radiusScale: SiteRadiusScale;
}> = [
  {
    id: "brand",
    label: "Identidade da marca",
    description: "Segue automaticamente as cores salvas em Identidade da Marca (/admin/marca).",
    niche: "custom",
    recommendedFontPairId: "editorial_serif",
    palette: {
      background: "#F7F5F3",
      surface: "#FFFFFF",
      primary: "#190701",
      accent: "#C84B28",
      accentSoft: "#F3E5DE",
      muted: "#6E635C",
    },
    radiusScale: "soft",
  },
  {
    id: "editorial_linho",
    label: "Editorial Linho",
    description: "Papel claro com tinta índigo e destaque suave para cursos e mentorias.",
    niche: "education",
    recommendedFontPairId: "editorial_serif",
    palette: {
      background: "#F4F2FA",
      surface: "#FFFFFF",
      primary: "#241954",
      accent: "#3E2A8D",
      accentSoft: "#E5DFF8",
      muted: "#5B537B",
    },
    radiusScale: "soft",
  },
  {
    id: "lavanda_caderno",
    label: "Lavanda & Caderno",
    description: "Papel creme acolhedor com roxo profundo e faixa lavanda inspirada em cadernos.",
    niche: "education",
    recommendedFontPairId: "editorial_serif",
    palette: {
      background: "#FAF3E5",
      surface: "#FFFFFF",
      primary: "#271938",
      accent: "#38204F",
      accentSoft: "#EDE3FA",
      muted: "#5B4B6B",
    },
    radiusScale: "soft",
  },
  {
    id: "saude_calma",
    label: "Saúde Calma",
    description: "Fundo mineral sereno e verde botânico para consultórios, psicologia e terapias.",
    niche: "health",
    recommendedFontPairId: "classic_editorial",
    palette: {
      background: "#F5F7F5",
      surface: "#FFFFFF",
      primary: "#162A24",
      accent: "#2D6A56",
      accentSoft: "#E3EFEA",
      muted: "#536961",
    },
    radiusScale: "soft",
  },
  {
    id: "estetica_areia",
    label: "Estética Areia & Vinho",
    description: "Areia quente e vinho editorial com cantos retos para beleza e portfólios visuais.",
    niche: "aesthetics",
    recommendedFontPairId: "atelier_serif",
    palette: {
      background: "#EFEAD8",
      surface: "#FAF7EE",
      primary: "#2F1518",
      accent: "#7F1C21",
      accentSoft: "#F6D2D2",
      muted: "#6B4A4E",
    },
    radiusScale: "sharp",
  },
  {
    id: "salvia_marfim",
    label: "Sálvia & Marfim",
    description: "Marfim sereno, sálvia e verde pinho para consultórios e terapias.",
    niche: "health",
    recommendedFontPairId: "classic_editorial",
    palette: {
      background: "#F5F3E8",
      surface: "#FFFDF6",
      primary: "#17342B",
      accent: "#21483A",
      accentSoft: "#E3ECE1",
      muted: "#4C6359",
    },
    radiusScale: "gentle",
  },
  {
    id: "vinho_rosa",
    label: "Vinho & Rosa queimado",
    description: "Creme rosado e vinho para beleza, estética e portfólios visuais.",
    niche: "aesthetics",
    recommendedFontPairId: "editorial_serif",
    palette: {
      background: "#FCF0E8",
      surface: "#FFF9F4",
      primary: "#40242A",
      accent: "#572E3B",
      accentSoft: "#F0DDD6",
      muted: "#745058",
    },
    radiusScale: "sharp",
  },
  {
    id: "espresso_papel",
    label: "Espresso & Terracota",
    description: "Papel neutro de alta leitura com espresso profundo e destaque terracota.",
    niche: "custom",
    recommendedFontPairId: "clean_sans",
    palette: {
      background: "#F7F5F3",
      surface: "#FFFFFF",
      primary: "#190701",
      accent: "#9E3B1D",
      accentSoft: "#EFE4DE",
      muted: "#635249",
    },
    radiusScale: "soft",
  },
];

export const SITE_FONT_PAIRS: ReadonlyArray<{
  id: string;
  label: string;
  description: string;
  displayVar: string;
  bodyVar: string;
}> = [
  {
    id: "editorial_serif",
    label: "Editorial (Fraunces + DM Sans)",
    description: "Títulos expressivos em serifa moderna com leitura limpa no corpo.",
    displayVar: "var(--font-studio-serif)",
    bodyVar: "var(--font-dm-sans)",
  },
  {
    id: "clean_sans",
    label: "Contemporânea (Plus Jakarta + DM Sans)",
    description: "Sem serifa, direta e leve para cursos, serviços e links.",
    displayVar: "var(--font-site-jakarta)",
    bodyVar: "var(--font-dm-sans)",
  },
  {
    id: "classic_editorial",
    label: "Serena (Lora + DM Sans)",
    description: "Serifa clássica e acolhedora para saúde, terapia e textos longos.",
    displayVar: "var(--font-site-lora)",
    bodyVar: "var(--font-dm-sans)",
  },
  {
    id: "atelier_serif",
    label: "Atelier (Cormorant + DM Sans)",
    description: "Serifa fina de revista para estética, beleza e portfólios visuais.",
    displayVar: "var(--font-site-cormorant)",
    bodyVar: "var(--font-dm-sans)",
  },
  {
    id: "studio_mono",
    label: "Estúdio (Fraunces + Space Mono)",
    description: "Contraste editorial com detalhes técnicos em monoespaçada.",
    displayVar: "var(--font-studio-serif)",
    bodyVar: "var(--font-studio-mono)",
  },
];

export function createDefaultSiteThemeConfig(): SiteThemeConfig {
  const brand = SITE_THEME_PRESETS[0]!;
  return {
    presetId: brand.id,
    useBrandPalette: true,
    palette: { ...brand.palette },
    fontPairId: "editorial_serif",
    radiusScale: brand.radiusScale,
    decorativeEffectsEnabled: true,
  };
}

const SAFE_RASTER_DATA_IMAGE_PATTERN =
  /^data:image\/(?:png|jpeg|jpg|webp|gif|avif);base64,[a-z0-9+/=\s]+$/i;
const CONTROL_OR_BACKSLASH_PATTERN = /[\u0000-\u001f\u007f\\]/;
const BARE_DOMAIN_HREF_PATTERN =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+(?:[/?#][^\s]*)?$/i;
const HEX_COLOR_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  return HEX_COLOR_PATTERN.test(trimmed) ? trimmed : fallback;
}

/** Explicit allowlist sanitizer for links (`#anchor`, `/path`, `http(s):`, `mailto:`, `tel:`, bare domains). */
export function sanitizeSiteHref(raw?: string | null): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed || CONTROL_OR_BACKSLASH_PATTERN.test(trimmed)) return "";

  if (trimmed.startsWith("#")) {
    return /^#[^\s]*$/.test(trimmed) ? trimmed : "";
  }

  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//") || /^\/[\s]*\//.test(trimmed)) return "";
    return trimmed;
  }

  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    if (/^mailto:/i.test(trimmed)) {
      return trimmed.slice(7).trim().length > 0 ? trimmed : "";
    }
    if (/^tel:/i.test(trimmed)) {
      return /^tel:[+\d][\d\s().-]*$/i.test(trimmed) ? trimmed : "";
    }
    if (/^https?:\/\//i.test(trimmed)) {
      try {
        const parsed = new URL(trimmed);
        return (parsed.protocol === "http:" || parsed.protocol === "https:") && Boolean(parsed.hostname)
          ? trimmed
          : "";
      } catch {
        return "";
      }
    }
    return "";
  }

  return BARE_DOMAIN_HREF_PATTERN.test(trimmed) ? trimmed : "";
}

/** Allows safe relative paths, `http(s):` URLs, and raster base64 data images while rejecting SVG/HTML/blob/ftp. */
export function sanitizeSiteImageUrl(raw?: string | null): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";

  if (/^data:/i.test(trimmed)) {
    return SAFE_RASTER_DATA_IMAGE_PATTERN.test(trimmed) ? trimmed : "";
  }

  if (CONTROL_OR_BACKSLASH_PATTERN.test(trimmed)) return "";

  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//") || /^\/[\s]*\//.test(trimmed)) return "";
    return trimmed;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return (parsed.protocol === "http:" || parsed.protocol === "https:") && Boolean(parsed.hostname)
        ? trimmed
        : "";
    } catch {
      return "";
    }
  }

  return "";
}

/** Validates Google Maps URLs strictly (`https:` on official Google Maps hosts) to block arbitrary embeds. */
export function isSafeGoogleMapsUrl(raw?: string | null): boolean {
  const trimmed = (raw ?? "").trim();
  if (!trimmed || /[<>"'\s]/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    const authority = /^https:\/\/([^/?#]+)/i.exec(trimmed)?.[1];
    if (parsed.protocol !== "https:" || !authority || /[@:\\]/.test(authority)) return false;
    const host = parsed.hostname.toLowerCase();
    const pathname = parsed.pathname.toLowerCase();
    if (host === "maps.app.goo.gl") {
      return pathname.length > 1;
    }
    if (host === "goo.gl") {
      return pathname.startsWith("/maps/") && pathname.length > "/maps/".length;
    }
    if (host === "maps.google.com" || host === "maps.google.com.br") {
      return pathname === "/" || pathname === "/maps" || pathname.startsWith("/maps/");
    }
    if (
      host === "google.com" ||
      host === "www.google.com" ||
      host === "google.com.br" ||
      host === "www.google.com.br"
    ) {
      return pathname === "/maps" || pathname.startsWith("/maps/");
    }
    return false;
  } catch {
    return false;
  }
}

export function isSiteDocumentV2(value: unknown): value is SiteDocumentV2 {
  if (!value || typeof value !== "object") return false;
  const rec = value as Record<string, unknown>;
  return rec.schemaVersion === 2 && typeof rec.slug === "string" && Array.isArray(rec.blocks);
}

function normalizeMediaRef(raw?: Partial<SiteMediaRef> | null): SiteMediaRef | undefined {
  const url = sanitizeSiteImageUrl(raw?.url);
  if (!url) return undefined;
  const ref: SiteMediaRef = {
    url,
    alt: typeof raw?.alt === "string" ? raw.alt.trim() : "",
  };
  if (raw?.decorative) ref.decorative = true;
  if (
    raw?.focalPoint &&
    Number.isFinite(raw.focalPoint.x) &&
    Number.isFinite(raw.focalPoint.y)
  ) {
    ref.focalPoint = {
      x: Math.min(100, Math.max(0, raw.focalPoint.x)),
      y: Math.min(100, Math.max(0, raw.focalPoint.y)),
    };
  }
  return ref;
}

function normalizeCtaLink(raw?: Partial<SiteCtaLink> | null): SiteCtaLink {
  const link: SiteCtaLink = {
    label: typeof raw?.label === "string" ? raw.label : "",
    href: sanitizeSiteHref(raw?.href),
  };
  if (raw?.whatsappMessage !== undefined) {
    link.whatsappMessage = typeof raw.whatsappMessage === "string" ? raw.whatsappMessage : "";
  }
  return link;
}

function normalizeDecorativeEffect(value: unknown): { decorativeEffect?: SiteDecorativeEffect } {
  return value === "none" || value === "static" || value === "motion" ? { decorativeEffect: value } : {};
}

function normalizeSurface(value: unknown, fallback: SiteSurface = "default"): SiteSurface {
  return value === "soft" || value === "contrast" || value === "default" ? value : fallback;
}

function normalizeBlock(raw: Partial<SiteBlock> & { type?: string }, index: number): SiteBlock | null {
  if (!raw || typeof raw !== "object" || typeof raw.type !== "string") return null;
  const id = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : `${raw.type}-${index + 1}`;
  const hidden = Boolean(raw.hidden);

  switch (raw.type) {
    case "hero": {
      const p = (raw.props ?? {}) as Partial<SiteHeroBlock["props"]>;
      const image = normalizeMediaRef(p.image);
      const secondary =
        p.secondaryCta && (p.secondaryCta.label || p.secondaryCta.href || p.secondaryCta.whatsappMessage !== undefined)
          ? normalizeCtaLink(p.secondaryCta)
          : undefined;
      return {
        id,
        type: "hero",
        variant: raw.variant === "editorial" ? "editorial" : "split",
        surface: normalizeSurface(raw.surface, "default"),
        ...(hidden ? { hidden: true } : {}),
        props: {
          eyebrow: typeof p.eyebrow === "string" ? p.eyebrow : "",
          ...(typeof p.credential === "string" && p.credential.trim() ? { credential: p.credential.trim() } : {}),
          title: typeof p.title === "string" ? p.title : "",
          subtitle: typeof p.subtitle === "string" ? p.subtitle : "",
          ...(image ? { image } : {}),
          primaryCta: normalizeCtaLink(p.primaryCta),
          ...(secondary ? { secondaryCta: secondary } : {}),
          ...normalizeDecorativeEffect(p.decorativeEffect),
        },
      };
    }

    case "content": {
      const p = (raw.props ?? {}) as Partial<SiteContentBlock["props"]>;
      const image = normalizeMediaRef(p.image);
      const steps = Array.isArray(p.steps)
        ? p.steps.map((s, j) => ({
            id: typeof s?.id === "string" && s.id.trim() ? s.id.trim() : `step-${j + 1}`,
            title: typeof s?.title === "string" ? s.title : "",
            description: typeof s?.description === "string" ? s.description : "",
          }))
        : undefined;
      return {
        id,
        type: "content",
        variant: raw.variant === "split" ? "split" : "reading",
        surface: normalizeSurface(raw.surface, "default"),
        ...(hidden ? { hidden: true } : {}),
        props: {
          eyebrow: typeof p.eyebrow === "string" ? p.eyebrow : "",
          title: typeof p.title === "string" ? p.title : "",
          body: typeof p.body === "string" ? p.body : "",
          ...(image ? { image } : {}),
          badges: Array.isArray(p.badges) ? p.badges.filter((b): b is string => typeof b === "string" && b.trim().length > 0) : [],
          ...(steps ? { steps } : {}),
        },
      };
    }

    case "offers": {
      const p = (raw.props ?? {}) as Partial<SiteOffersBlock["props"]>;
      const items = Array.isArray(p.items)
        ? p.items.map((item, j) => {
            const image = normalizeMediaRef(item?.image);
            const normalized: SiteOfferBlockItem = {
              id: typeof item?.id === "string" && item.id.trim() ? item.id.trim() : `offer-${j + 1}`,
              title: typeof item?.title === "string" ? item.title : "",
              ...(typeof item?.badge === "string" && item.badge ? { badge: item.badge } : {}),
              description: typeof item?.description === "string" ? item.description : "",
              ...(image ? { image } : {}),
              ...(typeof item?.price === "string" && item.price ? { price: item.price } : {}),
              ...(Array.isArray(item?.tags)
                ? { tags: item.tags.filter((t): t is string => typeof t === "string" && Boolean(t.trim())) }
                : {}),
              ctaLabel: typeof item?.ctaLabel === "string" ? item.ctaLabel : "",
              ctaHref: sanitizeSiteHref(item?.ctaHref),
              ...(item?.whatsappMessage !== undefined ? { whatsappMessage: item.whatsappMessage } : {}),
              ...(item?.featured ? { featured: true } : {}),
            };
            return normalized;
          })
        : [];
      return {
        id,
        type: "offers",
        variant: raw.variant === "list" ? "list" : "cards",
        surface: normalizeSurface(raw.surface, "default"),
        ...(hidden ? { hidden: true } : {}),
        props: {
          eyebrow: typeof p.eyebrow === "string" ? p.eyebrow : "",
          title: typeof p.title === "string" ? p.title : "",
          items,
        },
      };
    }

    case "proof": {
      const p = (raw.props ?? {}) as Partial<SiteProofBlock["props"]>;
      const items = Array.isArray(p.items)
        ? p.items.map((item, j) => ({
            id: typeof item?.id === "string" && item.id.trim() ? item.id.trim() : `proof-${j + 1}`,
            quote: typeof item?.quote === "string" ? item.quote : "",
            author: typeof item?.author === "string" ? item.author : "",
            ...(typeof item?.credential === "string" && item.credential ? { credential: item.credential } : {}),
            ...(typeof item?.rating === "number" && Number.isFinite(item.rating) ? { rating: item.rating } : {}),
          }))
        : [];
      return {
        id,
        type: "proof",
        variant: raw.variant === "featured" ? "featured" : "grid",
        surface: normalizeSurface(raw.surface, "soft"),
        ...(hidden ? { hidden: true } : {}),
        props: {
          eyebrow: typeof p.eyebrow === "string" ? p.eyebrow : "",
          title: typeof p.title === "string" ? p.title : "",
          items,
        },
      };
    }

    case "gallery": {
      const p = (raw.props ?? {}) as Partial<SiteGalleryBlock["props"]>;
      const items: SiteGalleryItem[] = [];
      for (const [j, item] of (Array.isArray(p.items) ? p.items : []).entries()) {
        const image = normalizeMediaRef(item?.image);
        if (!image) continue;
        const pairAfterImage = normalizeMediaRef(item?.pairAfterImage);
        items.push({
          id: typeof item?.id === "string" && item.id.trim() ? item.id.trim() : `gallery-${j + 1}`,
          image,
          ...(typeof item?.caption === "string" && item.caption ? { caption: item.caption } : {}),
          ...(pairAfterImage ? { pairAfterImage } : {}),
          ...(typeof item?.pairLabel === "string" && item.pairLabel ? { pairLabel: item.pairLabel } : {}),
        });
      }
      return {
        id,
        type: "gallery",
        variant: raw.variant === "featured" ? "featured" : "grid",
        surface: normalizeSurface(raw.surface, "default"),
        ...(hidden ? { hidden: true } : {}),
        props: {
          eyebrow: typeof p.eyebrow === "string" ? p.eyebrow : "",
          title: typeof p.title === "string" ? p.title : "",
          ...(p.imageFit === "full" || p.imageFit === "crop" ? { imageFit: p.imageFit } : {}),
          items,
        },
      };
    }

    case "faq": {
      const p = (raw.props ?? {}) as Partial<SiteFaqBlock["props"]>;
      const items = Array.isArray(p.items)
        ? p.items.map((item, j) => ({
            id: typeof item?.id === "string" && item.id.trim() ? item.id.trim() : `faq-${j + 1}`,
            question: typeof item?.question === "string" ? item.question : "",
            answer: typeof item?.answer === "string" ? item.answer : "",
          }))
        : [];
      return {
        id,
        type: "faq",
        variant: raw.variant === "split" ? "split" : "single",
        surface: normalizeSurface(raw.surface, "default"),
        ...(hidden ? { hidden: true } : {}),
        props: {
          eyebrow: typeof p.eyebrow === "string" ? p.eyebrow : "",
          title: typeof p.title === "string" ? p.title : "",
          ...(typeof p.intro === "string" && p.intro ? { intro: p.intro } : {}),
          items,
        },
      };
    }

    case "studio_feed": {
      const p = (raw.props ?? {}) as Partial<SiteStudioFeedBlock["props"]>;
      const linkHref = sanitizeSiteHref(p.linkHref);
      return {
        id,
        type: "studio_feed",
        variant: raw.variant === "list" ? "list" : "cards",
        surface: normalizeSurface(raw.surface, "default"),
        ...(hidden ? { hidden: true } : {}),
        props: {
          eyebrow: typeof p.eyebrow === "string" ? p.eyebrow : "",
          title: typeof p.title === "string" ? p.title : "",
          mode: p.mode === "manual" ? "manual" : "auto",
          pinnedPostIds: Array.isArray(p.pinnedPostIds)
            ? p.pinnedPostIds.filter((pid): pid is string => typeof pid === "string" && pid.trim().length > 0)
            : [],
          limit: Math.min(8, Math.max(1, Number(p.limit ?? 4) || 4)),
          ...(typeof p.linkLabel === "string" && p.linkLabel ? { linkLabel: p.linkLabel } : {}),
          ...(linkHref ? { linkHref } : {}),
        },
      };
    }

    case "contact": {
      const p = (raw.props ?? {}) as Partial<SiteContactBlock["props"]>;
      const mapUrl = isSafeGoogleMapsUrl(p.mapUrl) ? p.mapUrl!.trim() : undefined;
      const cta =
        p.cta && (p.cta.label || p.cta.href || p.cta.whatsappMessage !== undefined)
          ? normalizeCtaLink(p.cta)
          : undefined;
      const secondaryCta =
        p.secondaryCta &&
        (p.secondaryCta.label || p.secondaryCta.href || p.secondaryCta.whatsappMessage !== undefined)
          ? normalizeCtaLink(p.secondaryCta)
          : undefined;
      return {
        id,
        type: "contact",
        variant: raw.variant === "card" ? "card" : "banner",
        surface: normalizeSurface(raw.surface, "contrast"),
        ...(hidden ? { hidden: true } : {}),
        props: {
          ...(typeof p.eyebrow === "string" && p.eyebrow ? { eyebrow: p.eyebrow } : {}),
          title: typeof p.title === "string" ? p.title : "",
          ...(typeof p.description === "string" && p.description ? { description: p.description } : {}),
          ...(cta ? { cta } : {}),
          ...(secondaryCta ? { secondaryCta } : {}),
          ...(typeof p.address === "string" && p.address ? { address: p.address } : {}),
          ...(mapUrl ? { mapUrl } : {}),
          ...(typeof p.hours === "string" && p.hours ? { hours: p.hours } : {}),
          ...normalizeDecorativeEffect(p.decorativeEffect),
        },
      };
    }

    default:
      return null;
  }
}

export function normalizeSiteNiche(value: unknown): SiteNiche {
  if (value === "education" || value === "health" || value === "aesthetics" || value === "custom") {
    return value;
  }
  return "education";
}

export function normalizeSiteThemeConfig(raw?: Partial<SiteThemeConfig> | null): SiteThemeConfig {
  const base = createDefaultSiteThemeConfig();
  if (!raw || typeof raw !== "object") return base;
  const preset = SITE_THEME_PRESETS.find(item => item.id === raw.presetId);
  const fontPair = SITE_FONT_PAIRS.find(item => item.id === raw.fontPairId);
  const rawPalette = raw.palette;
  return {
    presetId: preset ? preset.id : typeof raw.presetId === "string" && raw.presetId ? raw.presetId : base.presetId,
    useBrandPalette: typeof raw.useBrandPalette === "boolean" ? raw.useBrandPalette : base.useBrandPalette,
    palette: {
      background: sanitizeHexColor(rawPalette?.background, preset?.palette.background || base.palette.background),
      surface: sanitizeHexColor(rawPalette?.surface, preset?.palette.surface || base.palette.surface),
      primary: sanitizeHexColor(rawPalette?.primary, preset?.palette.primary || base.palette.primary),
      accent: sanitizeHexColor(rawPalette?.accent, preset?.palette.accent || base.palette.accent),
      accentSoft: sanitizeHexColor(
        rawPalette?.accentSoft,
        preset?.palette.accentSoft || base.palette.accentSoft || "#F1EFE8",
      ),
      muted: sanitizeHexColor(rawPalette?.muted, preset?.palette.muted || base.palette.muted || "#665E57"),
    },
    fontPairId: fontPair ? fontPair.id : base.fontPairId,
    radiusScale:
      raw.radiusScale === "sharp" || raw.radiusScale === "gentle" || raw.radiusScale === "soft" || raw.radiusScale === "pill"
        ? raw.radiusScale
        : preset?.radiusScale ?? base.radiusScale,
    decorativeEffectsEnabled:
      typeof raw.decorativeEffectsEnabled === "boolean" ? raw.decorativeEffectsEnabled : base.decorativeEffectsEnabled,
    ...(raw.finish === "refined" ? { finish: "refined" as const } : {}),
  };
}

export function normalizeSiteDocumentV2(
  raw: Partial<SiteDocumentV2> | null | undefined,
  fallbackSlug = "home",
): SiteDocumentV2 {
  const slug = raw?.slug === "home" ? "home" : sanitizeSiteSlug(raw?.slug || fallbackSlug);
  const legacyTemplate: SitePageTemplate =
    raw?.legacyTemplate === "links" || raw?.legacyTemplate === "course" ? raw.legacyTemplate : "landing";
  const layoutMode: SiteLayoutMode =
    raw?.layoutMode === "links" || (!raw?.layoutMode && legacyTemplate === "links") ? "links" : "page";
  const blocks = Array.isArray(raw?.blocks)
    ? raw.blocks.map((block, index) => normalizeBlock(block, index)).filter((b): b is SiteBlock => b !== null)
    : [];

  const ogImageUrl = sanitizeSiteImageUrl(raw?.seo?.ogImageUrl);

  return {
    schemaVersion: 2,
    slug,
    name: typeof raw?.name === "string" && raw.name.trim() ? raw.name : "Página sem título",
    niche: normalizeSiteNiche(raw?.niche),
    templateId: typeof raw?.templateId === "string" && raw.templateId.trim() ? raw.templateId.trim() : legacyTemplate,
    ...(raw?.templateRevision === 3 ? { templateRevision: 3 as const } : {}),
    legacyTemplate,
    layoutMode,
    theme: normalizeSiteThemeConfig(raw?.theme),
    header: {
      ...(Array.isArray(raw?.header?.navAnchors)
        ? {
            navAnchors: raw.header.navAnchors
              .slice(0, 4)
              .map(a => ({ label: String(a?.label ?? ""), href: sanitizeSiteHref(a?.href) }))
              .filter(a => a.label && a.href),
          }
        : {}),
      ...(typeof raw?.header?.ctaLabel === "string" && raw.header.ctaLabel ? { ctaLabel: raw.header.ctaLabel } : {}),
      ...(sanitizeSiteHref(raw?.header?.ctaHref) ? { ctaHref: sanitizeSiteHref(raw?.header?.ctaHref) } : {}),
    },
    floatingWhatsApp: {
      enabled: Boolean(raw?.floatingWhatsApp?.enabled),
      ...(typeof raw?.floatingWhatsApp?.message === "string" && raw.floatingWhatsApp.message
        ? { message: raw.floatingWhatsApp.message }
        : {}),
    },
    contact: {
      instagramHandle: typeof raw?.contact?.instagramHandle === "string" ? raw.contact.instagramHandle : "",
      whatsappNumber: typeof raw?.contact?.whatsappNumber === "string" ? raw.contact.whatsappNumber : "",
      whatsappUrl: sanitizeSiteHref(raw?.contact?.whatsappUrl),
      email: typeof raw?.contact?.email === "string" ? raw.contact.email : "",
      footerNote: typeof raw?.contact?.footerNote === "string" ? raw.contact.footerNote : "",
    },
    seo: {
      title: typeof raw?.seo?.title === "string" ? raw.seo.title : "",
      description: typeof raw?.seo?.description === "string" ? raw.seo.description : "",
      ...(ogImageUrl ? { ogImageUrl } : {}),
    },
    blocks,
    updatedAt: typeof raw?.updatedAt === "string" ? raw.updatedAt : new Date().toISOString(),
  };
}

function canonicalizeValue(value: unknown): unknown {
  if (value === undefined) return undefined;
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    return value.map(item => canonicalizeValue(item)).filter(item => item !== undefined);
  }
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value as Record<string, unknown>).sort()) {
    const next = canonicalizeValue((value as Record<string, unknown>)[key]);
    if (next !== undefined) out[key] = next;
  }
  return out;
}

/** Deterministic structural fingerprint ignoring `updatedAt`, used to track unpublished edits accurately. */
export function stableDocumentFingerprint(doc: SiteDocumentV2): string {
  const normalized = normalizeSiteDocumentV2(doc, doc.slug);
  const withoutTimestamp: Record<string, unknown> = { ...normalized };
  delete withoutTimestamp.updatedAt;
  return JSON.stringify(canonicalizeValue(withoutTimestamp));
}

export function computeHasUnpublishedChanges(
  draftDoc: SiteDocumentV2,
  publishedDoc: SiteDocumentV2 | null,
): boolean {
  if (!publishedDoc) return true;
  return stableDocumentFingerprint(draftDoc) !== stableDocumentFingerprint(publishedDoc);
}

export function findStudioFeedBlock(doc: SiteDocumentV2): SiteStudioFeedBlock | null {
  for (const block of doc.blocks) {
    if (block.type === "studio_feed" && !block.hidden) {
      return block;
    }
  }
  return null;
}

export function hasVisibleStudioFeed(doc: SiteDocumentV2): boolean {
  return findStudioFeedBlock(doc) !== null;
}

/** Collects every media URL referenced across blocks and SEO OG image so Library deletion protection covers sites. */
export function extractSiteDocumentImageUrls(doc: SiteDocumentV2): string[] {
  const urls = new Set<string>();
  const add = (candidate?: string | null) => {
    const clean = (candidate ?? "").trim();
    if (clean) urls.add(clean);
  };

  add(doc.seo.ogImageUrl);
  for (const block of doc.blocks) {
    switch (block.type) {
      case "hero":
      case "content":
        add(block.props.image?.url);
        break;
      case "offers":
        for (const item of block.props.items) add(item.image?.url);
        break;
      case "gallery":
        for (const item of block.props.items) {
          add(item.image.url);
          add(item.pairAfterImage?.url);
        }
        break;
      default:
        break;
    }
  }
  return [...urls];
}

export function siteRecordLabel(record: SitePageRecord, publicBase = ""): string {
  return `Site: ${record.draftDoc.name} (${publicPathForPage(record.slug, publicBase)})`;
}
