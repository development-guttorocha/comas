import temasData from "./data/temas.json";
import { publicPathForPage, sanitizeSiteSlug, type SitePage, type SitePageTemplate } from "./model";

export type SiteNiche = "education" | "health" | "aesthetics" | "custom";
export type SiteLayoutMode = "page" | "links";
export type SiteSurface = "default" | "soft" | "contrast";
export type SiteRadiusScale = "sharp" | "gentle" | "soft" | "pill";
/** `static` draws the block's ornament; `motion` adds one short entrance on wide screens; `shader` adds an ambient canvas shader on desktop. */
export type SiteDecorativeEffect = "none" | "static" | "motion" | "shader";
export type SiteMotionLevel = "expressive" | "subtle" | "off";
export type SiteProjectPresentation = "image" | "disc" | "book" | "posters";

export type SiteProjectItem = {
  id: string;
  title: string;
  category?: string;
  year?: string;
  description?: string;
  image?: SiteMediaRef;
  imageFit?: "contain" | "cover";
  presentation?: SiteProjectPresentation;
  accentBg?: string;
  sceneBg?: string;
  sceneText?: string;
};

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
  motionLevel?: SiteMotionLevel;
  /** Absent on pages created before the refined finish, which keep the look they were published with. */
  finish?: "refined";
};

export type SiteMediaRef = {
  url: string;
  mobileUrl?: string;
  alt: string;
  decorative?: boolean;
  focalPoint?: { x: number; y: number };
};

export type SiteTrustBadge = {
  enabled?: boolean;
  metric: string;
  label: string;
  avatars?: SiteMediaRef[];
};

export type SiteFloatingCard = {
  enabled?: boolean;
  eyebrow: string;
  title: string;
  image?: SiteMediaRef;
};

export type SiteCollageImage = {
  id: string;
  image: SiteMediaRef;
  caption?: string;
};

export type SiteCtaLink = {
  label: string;
  href: string;
  whatsappMessage?: string;
};

export type SiteHeroVariant = "split" | "editorial" | "cinema" | "split_warm" | "split_card" | "editorial_fan";

export type SiteHeroBlock = {
  id: string;
  type: "hero";
  variant: SiteHeroVariant;
  surface: SiteSurface;
  anchorId?: string;
  hidden?: boolean;
  props: {
    eyebrow: string;
    brandLabel?: string;
    megaWord?: string;
    credential?: string;
    title: string;
    subtitle: string;
    image?: SiteMediaRef;
    primaryCta: SiteCtaLink;
    secondaryCta?: SiteCtaLink;
    floatingCard?: SiteFloatingCard;
    steps?: string[];
    showStepBar?: boolean;
    trustBadge?: SiteTrustBadge;
    staticOnly?: boolean;
    decorativeEffect?: SiteDecorativeEffect;
  };
};

export type SiteContentStep = {
  id: string;
  tag?: string;
  title: string;
  description: string;
  image?: SiteMediaRef;
  span?: "wide" | "normal";
};

export type SiteContentVariant = "reading" | "split" | "collage" | "bento" | "manifesto" | "process_stack";

export type SiteContentBlock = {
  id: string;
  type: "content";
  variant: SiteContentVariant;
  surface: SiteSurface;
  anchorId?: string;
  hidden?: boolean;
  props: {
    eyebrow: string;
    title: string;
    subtitle?: string;
    body: string;
    image?: SiteMediaRef;
    watermark?: string;
    showWatermark?: boolean;
    collageImages?: SiteCollageImage[];
    cta?: SiteCtaLink;
    trustBadge?: SiteTrustBadge;
    frameless?: boolean;
    projectId?: string;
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

export type SiteOffersVariant = "list" | "cards" | "showcase" | "accordion_list";

export type SiteOffersBlock = {
  id: string;
  type: "offers";
  variant: SiteOffersVariant;
  surface: SiteSurface;
  anchorId?: string;
  hidden?: boolean;
  props: {
    eyebrow: string;
    title: string;
    subtitle?: string;
    frameless?: boolean;
    footerCta?: SiteCtaLink;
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
  anchorId?: string;
  hidden?: boolean;
  props: {
    eyebrow: string;
    title: string;
    frameless?: boolean;
    items: SiteProofItem[];
  };
};

export type SiteGalleryItem = {
  id: string;
  image: SiteMediaRef;
  caption?: string;
  beforeLabel?: string;
  pairAfterImage?: SiteMediaRef;
  afterLabel?: string;
  pairLabel?: string;
};

export type SiteGalleryVariant = "grid" | "featured" | "compare" | "showcase_rail";

export type SiteGalleryBlock = {
  id: string;
  type: "gallery";
  variant: SiteGalleryVariant;
  surface: SiteSurface;
  anchorId?: string;
  hidden?: boolean;
  props: {
    eyebrow: string;
    title: string;
    subtitle?: string;
    frameless?: boolean;
    /** `full` shows each picture whole, for results that a crop would hide. Refined finish only. */
    imageFit?: "crop" | "full";
    /** When `variant === "showcase_rail"`, how many leading `items` entered `doc.projects` on conversion so return reconciliation never treats edited or removed items as overflow. */
    syncedProjectsCount?: number;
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
  anchorId?: string;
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
  anchorId?: string;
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

export type SiteContactVariant = "banner" | "card" | "poster";

export type SiteContactBlock = {
  id: string;
  type: "contact";
  variant: SiteContactVariant;
  surface: SiteSurface;
  anchorId?: string;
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

export type SitePilotFlowId = "por_dentro_v1";
export type SitePilotStartMode = "blank" | "sample";
export type SitePilotContactChannel = "whatsapp" | "email" | "none";
export type SitePilotConfig = {
  flow: SitePilotFlowId;
  originTemplateId: string;
  startMode: SitePilotStartMode;
  createdAt?: string;
  /** Opcional: força canal no piloto mesmo quando o espaço tem WhatsApp configurado. */
  contactChannel?: SitePilotContactChannel;
  /** IDs de blocos antes visíveis que ficaram ocultos na última troca de modelo (persiste na recarga e some ao restaurar visibilidade ou publicar). */
  lastSwitchHiddenBlockIds?: string[];
  /** Nome do modelo de destino da última troca que ocultou blocos. */
  lastSwitchTemplateLabel?: string;
};

export type SiteDocumentV2 = {
  schemaVersion: 2;
  slug: string;
  name: string;
  niche: SiteNiche;
  templateId: string;
  /** Revisão visual gravada ao criar a página. Documentos anteriores não ganham novos padrões ao abrir. */
  templateRevision?: 3;
  pilot?: SitePilotConfig;
  brandDisplayName?: string;
  /** Opt-in explícito do criador: publicar a página sem botões de contato. */
  publishWithoutContact?: boolean;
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
  projects?: SiteProjectItem[];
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

export type SiteThemeExpressive = {
  darkBg: string;
  darkInk: string;
  darkHighlight: string;
  stickerBg: string;
  stickerInk: string;
  contactBg: string;
  contactInk: string;
  decoA: string;
  decoB: string;
};

export type SiteThemePreset = {
  id: string;
  label: string;
  description: string;
  niche: SiteNiche;
  recommendedFontPairId: string;
  palette: SiteThemePalette;
  radiusScale: SiteRadiusScale;
  expressive?: SiteThemeExpressive;
};

export const SITE_THEME_PRESETS: ReadonlyArray<SiteThemePreset> = temasData.themes as ReadonlyArray<SiteThemePreset>;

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
  {
    id: "grotesk_impact",
    label: "Editorial Sans (Arial / Neo-Grotesk)",
    description: "Sem serifa de alto impacto com títulos densos e leitura direta.",
    displayVar: "var(--font-site-grotesk)",
    bodyVar: "var(--font-site-grotesk)",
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

const clampPct = (value: number) => Math.min(100, Math.max(0, value));

export function parseFocalPoint(
  raw?: string | { x?: unknown; y?: unknown } | null,
): { x: number; y: number } | undefined {
  if (!raw) return undefined;
  if (typeof raw === "string") {
    const match = /^\s*([+-]?\d+(?:\.\d+)?)%?\s+([+-]?\d+(?:\.\d+)?)%?\s*$/.exec(raw);
    if (!match) return undefined;
    const x = Number(match[1]);
    const y = Number(match[2]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return undefined;
    return { x: clampPct(x), y: clampPct(y) };
  }
  if (typeof raw === "object" && typeof raw.x === "number" && typeof raw.y === "number") {
    if (Number.isFinite(raw.x) && Number.isFinite(raw.y)) {
      return { x: clampPct(raw.x), y: clampPct(raw.y) };
    }
  }
  return undefined;
}

export function formatFocalPoint(fp?: { x: number; y: number } | null): string | undefined {
  if (!fp || !Number.isFinite(fp.x) || !Number.isFinite(fp.y)) return undefined;
  return `${clampPct(fp.x)}% ${clampPct(fp.y)}%`;
}

function normalizeAnchorId(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const cleaned = raw
    .trim()
    .replace(/^#+/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/^-+|-+$/g, "");
  return cleaned || undefined;
}

function normalizeMediaRef(
  raw?: (Partial<SiteMediaRef> & { focus?: string }) | null,
): SiteMediaRef | undefined {
  const url = sanitizeSiteImageUrl(raw?.url);
  if (!url) return undefined;
  const mobileUrl = sanitizeSiteImageUrl(raw?.mobileUrl);
  const focalPoint = parseFocalPoint(raw?.focalPoint ?? raw?.focus);
  const ref: SiteMediaRef = {
    url,
    ...(mobileUrl ? { mobileUrl } : {}),
    alt: typeof raw?.alt === "string" ? raw.alt.trim() : "",
  };
  if (raw?.decorative) ref.decorative = true;
  if (focalPoint) ref.focalPoint = focalPoint;
  return ref;
}

function normalizeTrustBadge(raw?: Partial<SiteTrustBadge> | null): SiteTrustBadge | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const metric = typeof raw.metric === "string" ? raw.metric.trim() : "";
  const label = typeof raw.label === "string" ? raw.label.trim() : "";
  const avatars = Array.isArray(raw.avatars)
    ? raw.avatars.map(a => normalizeMediaRef(a)).filter((a): a is SiteMediaRef => Boolean(a)).slice(0, 3)
    : [];
  const enabled = typeof raw.enabled === "boolean" ? raw.enabled : undefined;
  if (!metric && !label && avatars.length === 0 && enabled === undefined) return undefined;
  return {
    ...(enabled !== undefined ? { enabled } : {}),
    metric,
    label,
    ...(avatars.length > 0 ? { avatars } : {}),
  };
}

function normalizeFloatingCard(raw?: Partial<SiteFloatingCard> | null): SiteFloatingCard | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const eyebrow = typeof raw.eyebrow === "string" ? raw.eyebrow.trim() : "";
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const image = normalizeMediaRef(raw.image);
  const enabled = typeof raw.enabled === "boolean" ? raw.enabled : undefined;
  if (!eyebrow && !title && !image && enabled === undefined) return undefined;
  return {
    ...(enabled !== undefined ? { enabled } : {}),
    eyebrow,
    title,
    ...(image ? { image } : {}),
  };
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
  return value === "none" || value === "static" || value === "motion" || value === "shader"
    ? { decorativeEffect: value }
    : {};
}

function normalizeSurface(value: unknown, fallback: SiteSurface = "default"): SiteSurface {
  return value === "soft" || value === "contrast" || value === "default" ? value : fallback;
}

function normalizeBlock(raw: Partial<SiteBlock> & { type?: string }, index: number): SiteBlock | null {
  if (!raw || typeof raw !== "object" || typeof raw.type !== "string") return null;
  const id = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : `${raw.type}-${index + 1}`;
  const anchorId = normalizeAnchorId(raw.anchorId);
  const hidden = Boolean(raw.hidden);
  const sharedMeta = {
    ...(anchorId ? { anchorId } : {}),
    ...(hidden ? { hidden: true } : {}),
  };

  switch (raw.type) {
    case "hero": {
      const p = (raw.props ?? {}) as Partial<SiteHeroBlock["props"]>;
      const image = normalizeMediaRef(p.image);
      const secondary =
        p.secondaryCta && (p.secondaryCta.label || p.secondaryCta.href || p.secondaryCta.whatsappMessage !== undefined)
          ? normalizeCtaLink(p.secondaryCta)
          : undefined;
      const floatingCard = normalizeFloatingCard(p.floatingCard);
      const trustBadge = normalizeTrustBadge(p.trustBadge);
      const steps = Array.isArray(p.steps)
        ? p.steps.filter((s): s is string => typeof s === "string").slice(0, 6)
        : undefined;
      const variant: SiteHeroVariant =
        raw.variant === "editorial" ||
        raw.variant === "cinema" ||
        raw.variant === "split_warm" ||
        raw.variant === "split_card" ||
        raw.variant === "editorial_fan"
          ? raw.variant
          : "split";
      return {
        id,
        type: "hero",
        variant,
        surface: normalizeSurface(raw.surface, "default"),
        ...sharedMeta,
        props: {
          eyebrow: typeof p.eyebrow === "string" ? p.eyebrow : "",
          ...(typeof p.brandLabel === "string" && p.brandLabel ? { brandLabel: p.brandLabel } : {}),
          ...(typeof p.megaWord === "string" && p.megaWord ? { megaWord: p.megaWord } : {}),
          ...(typeof p.credential === "string" && p.credential.trim() ? { credential: p.credential.trim() } : {}),
          title: typeof p.title === "string" ? p.title : "",
          subtitle: typeof p.subtitle === "string" ? p.subtitle : "",
          ...(image ? { image } : {}),
          primaryCta: normalizeCtaLink(p.primaryCta),
          ...(secondary ? { secondaryCta: secondary } : {}),
          ...(floatingCard ? { floatingCard } : {}),
          ...(steps ? { steps } : {}),
          ...(typeof p.showStepBar === "boolean" ? { showStepBar: p.showStepBar } : {}),
          ...(trustBadge ? { trustBadge } : {}),
          ...(typeof p.staticOnly === "boolean" ? { staticOnly: p.staticOnly } : {}),
          ...normalizeDecorativeEffect(p.decorativeEffect),
        },
      };
    }

    case "content": {
      const p = (raw.props ?? {}) as Partial<SiteContentBlock["props"]>;
      const image = normalizeMediaRef(p.image);
      const steps = Array.isArray(p.steps)
        ? p.steps.slice(0, 12).map((s, j) => {
            const stepImage = normalizeMediaRef(s?.image);
            return {
              id: typeof s?.id === "string" && s.id.trim() ? s.id.trim() : `step-${j + 1}`,
              ...(typeof s?.tag === "string" && s.tag ? { tag: s.tag } : {}),
              title: typeof s?.title === "string" ? s.title : "",
              description: typeof s?.description === "string" ? s.description : "",
              ...(stepImage ? { image: stepImage } : {}),
              ...(s?.span === "wide" || s?.span === "normal" ? { span: s.span } : {}),
            };
          })
        : undefined;
      const collageImages: SiteCollageImage[] = [];
      for (const [j, item] of (Array.isArray(p.collageImages) ? p.collageImages : []).slice(0, 4).entries()) {
        const collageMedia = normalizeMediaRef(item?.image);
        if (!collageMedia) continue;
        collageImages.push({
          id: typeof item?.id === "string" && item.id.trim() ? item.id.trim() : `collage-${j + 1}`,
          image: collageMedia,
          ...(typeof item?.caption === "string" && item.caption ? { caption: item.caption } : {}),
        });
      }
      const cta =
        p.cta && (p.cta.label || p.cta.href || p.cta.whatsappMessage !== undefined)
          ? normalizeCtaLink(p.cta)
          : undefined;
      const trustBadge = normalizeTrustBadge(p.trustBadge);
      const variant: SiteContentVariant =
        raw.variant === "split" ||
        raw.variant === "collage" ||
        raw.variant === "bento" ||
        raw.variant === "manifesto" ||
        raw.variant === "process_stack"
          ? raw.variant
          : "reading";
      return {
        id,
        type: "content",
        variant,
        surface: normalizeSurface(raw.surface, "default"),
        ...sharedMeta,
        props: {
          eyebrow: typeof p.eyebrow === "string" ? p.eyebrow : "",
          title: typeof p.title === "string" ? p.title : "",
          ...(typeof p.subtitle === "string" && p.subtitle ? { subtitle: p.subtitle } : {}),
          body: typeof p.body === "string" ? p.body : "",
          ...(image ? { image } : {}),
          ...(typeof p.watermark === "string" && p.watermark ? { watermark: p.watermark } : {}),
          ...(typeof p.showWatermark === "boolean" ? { showWatermark: p.showWatermark } : {}),
          ...(collageImages.length > 0 ? { collageImages } : {}),
          ...(cta ? { cta } : {}),
          ...(trustBadge ? { trustBadge } : {}),
          ...(typeof p.frameless === "boolean" ? { frameless: p.frameless } : {}),
          ...(typeof p.projectId === "string" && p.projectId.trim() ? { projectId: p.projectId.trim() } : {}),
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
      const footerCta =
        p.footerCta && (p.footerCta.label || p.footerCta.href || p.footerCta.whatsappMessage !== undefined)
          ? normalizeCtaLink(p.footerCta)
          : undefined;
      const variant: SiteOffersVariant =
        raw.variant === "list" || raw.variant === "showcase" || raw.variant === "accordion_list"
          ? raw.variant
          : "cards";
      return {
        id,
        type: "offers",
        variant,
        surface: normalizeSurface(raw.surface, "default"),
        ...sharedMeta,
        props: {
          eyebrow: typeof p.eyebrow === "string" ? p.eyebrow : "",
          title: typeof p.title === "string" ? p.title : "",
          ...(typeof p.subtitle === "string" && p.subtitle ? { subtitle: p.subtitle } : {}),
          ...(typeof p.frameless === "boolean" ? { frameless: p.frameless } : {}),
          ...(footerCta ? { footerCta } : {}),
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
        ...sharedMeta,
        props: {
          eyebrow: typeof p.eyebrow === "string" ? p.eyebrow : "",
          title: typeof p.title === "string" ? p.title : "",
          ...(typeof p.frameless === "boolean" ? { frameless: p.frameless } : {}),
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
          ...(typeof item?.beforeLabel === "string" && item.beforeLabel ? { beforeLabel: item.beforeLabel } : {}),
          ...(pairAfterImage ? { pairAfterImage } : {}),
          ...(typeof item?.afterLabel === "string" && item.afterLabel ? { afterLabel: item.afterLabel } : {}),
          ...(typeof item?.pairLabel === "string" && item.pairLabel ? { pairLabel: item.pairLabel } : {}),
        });
      }
      const variant: SiteGalleryVariant =
        raw.variant === "featured" || raw.variant === "compare" || raw.variant === "showcase_rail"
          ? raw.variant
          : "grid";
      const syncedProjectsCount =
        variant === "showcase_rail" &&
        typeof p.syncedProjectsCount === "number" &&
        Number.isInteger(p.syncedProjectsCount) &&
        p.syncedProjectsCount >= 0 &&
        p.syncedProjectsCount <= SITE_MAX_PROJECTS
          ? p.syncedProjectsCount
          : undefined;
      return {
        id,
        type: "gallery",
        variant,
        surface: normalizeSurface(raw.surface, "default"),
        ...sharedMeta,
        props: {
          eyebrow: typeof p.eyebrow === "string" ? p.eyebrow : "",
          title: typeof p.title === "string" ? p.title : "",
          ...(typeof p.subtitle === "string" && p.subtitle ? { subtitle: p.subtitle } : {}),
          ...(typeof p.frameless === "boolean" ? { frameless: p.frameless } : {}),
          ...(p.imageFit === "full" || p.imageFit === "crop" ? { imageFit: p.imageFit } : {}),
          ...(syncedProjectsCount !== undefined ? { syncedProjectsCount } : {}),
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
        ...sharedMeta,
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
        ...sharedMeta,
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
      const contactVariant: SiteContactVariant =
        raw.variant === "card" || raw.variant === "poster" ? raw.variant : "banner";
      return {
        id,
        type: "contact",
        variant: contactVariant,
        surface: normalizeSurface(raw.surface, "contrast"),
        ...sharedMeta,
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
    ...(raw.motionLevel === "expressive" || raw.motionLevel === "subtle" || raw.motionLevel === "off"
      ? { motionLevel: raw.motionLevel }
      : {}),
    ...(raw.finish === "refined" ? { finish: "refined" as const } : {}),
  };
}

export const SITE_MAX_PROJECTS = 24;

function normalizeProjectPresentation(value: unknown): SiteProjectPresentation | undefined {
  return value === "image" || value === "disc" || value === "book" || value === "posters"
    ? value
    : undefined;
}

function deduplicateItemId(rawId: string | undefined, fallbackPrefix: string, index: number, used: Set<string>): string {
  const base = rawId?.trim() || `${fallbackPrefix}-${index + 1}`;
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${base}-${suffix++}`;
  }
  used.add(candidate);
  return candidate;
}

/** Converts gallery items into shared portfolio projects, capping at `SITE_MAX_PROJECTS`. */
export function galleryItemsToProjects(
  items: ReadonlyArray<SiteGalleryItem>,
  imageFit?: "crop" | "full",
): { projects: SiteProjectItem[]; truncatedCount: number } {
  const usedIds = new Set<string>();
  const slice = items.slice(0, SITE_MAX_PROJECTS);
  const projects: SiteProjectItem[] = slice.map((item, idx) => {
    const caption = item.caption?.trim() || "";
    const pairLabel = item.pairLabel?.trim() || "";
    const alt = item.image.alt?.trim() || "";
    const title = caption || pairLabel || alt || `Projeto ${idx + 1}`;
    const category = caption && pairLabel && pairLabel !== caption ? pairLabel : undefined;
    return {
      id: deduplicateItemId(item.id, "proj", idx, usedIds),
      title,
      ...(category ? { category } : {}),
      image: structuredClone(item.image),
      imageFit: imageFit === "crop" ? "cover" : "contain",
      presentation: "image",
    };
  });
  return {
    projects,
    truncatedCount: Math.max(0, items.length - SITE_MAX_PROJECTS),
  };
}

/** Converts shared portfolio projects with images back into standard gallery items. */
export function projectsToGalleryItems(projects: ReadonlyArray<SiteProjectItem>): SiteGalleryItem[] {
  const usedIds = new Set<string>();
  const out: SiteGalleryItem[] = [];
  for (const [idx, project] of projects.entries()) {
    if (!project.image?.url) continue;
    const caption = project.title.trim() || project.image.alt?.trim() || "";
    const pairLabel = project.category?.trim() || "";
    out.push({
      id: deduplicateItemId(project.id, "gallery", idx, usedIds),
      image: structuredClone(project.image),
      ...(caption ? { caption } : {}),
      ...(pairLabel ? { pairLabel } : {}),
    });
  }
  return out;
}

/**
 * Reconciles `projects` back into `existingItems` without losing overflow items beyond
 * `syncedProjectsCount` (or `SITE_MAX_PROJECTS` for legacy drafts) or gallery-only fields (`pairAfterImage`,
 * `beforeLabel`, `afterLabel`, `pairLabel`) that projects cannot represent. An empty `projects`
 * array means the collection was intentionally cleared (callers must skip when
 * `projects === undefined`), so only uneditable overflow items remain.
 */
export function mergeProjectsIntoGalleryItems(
  projects: ReadonlyArray<SiteProjectItem>,
  existingItems: ReadonlyArray<SiteGalleryItem>,
  imageFit?: "crop" | "full",
  syncedProjectsCount?: number,
): SiteGalleryItem[] {
  if (existingItems.length === 0) return projectsToGalleryItems(projects);

  const representedLimit =
    typeof syncedProjectsCount === "number" &&
    Number.isInteger(syncedProjectsCount) &&
    syncedProjectsCount >= 0
      ? Math.min(syncedProjectsCount, existingItems.length)
      : Math.min(SITE_MAX_PROJECTS, existingItems.length);
  const representedItems = existingItems.slice(0, representedLimit);
  const baseline = galleryItemsToProjects(representedItems, imageFit).projects;
  const baselineById = new Map<string, { original: SiteGalleryItem; projected: SiteProjectItem }>();
  for (let i = 0; i < baseline.length; i += 1) {
    const projected = baseline[i]!;
    const original = representedItems[i];
    if (original) {
      baselineById.set(projected.id, { original, projected });
    }
  }
  const overflowItems = existingItems.slice(representedLimit);

  const usedIds = new Set<string>();
  const out: SiteGalleryItem[] = [];

  for (const project of projects) {
    const matched = baselineById.get(project.id);
    if (matched) {
      baselineById.delete(project.id);
      if (!project.image?.url) continue;

      const original = matched.original;
      const projected = matched.projected;
      const projectTitle = project.title.trim();
      const projectCategory = project.category?.trim() || "";
      const titleChanged = projectTitle !== projected.title.trim();
      const categoryChanged = projectCategory !== (projected.category?.trim() || "");

      let nextCaption = original.caption;
      let nextPairLabel = original.pairLabel;
      if (titleChanged && categoryChanged) {
        nextCaption = projectTitle || undefined;
        nextPairLabel = projectCategory || undefined;
      } else if (titleChanged && !categoryChanged) {
        nextCaption = projectTitle || undefined;
        if (!original.caption?.trim() && original.pairLabel?.trim()) {
          nextPairLabel = undefined;
        }
      } else if (!titleChanged && categoryChanged) {
        if (!original.caption?.trim() && original.pairLabel?.trim() && projectCategory) {
          nextCaption = original.pairLabel.trim();
          nextPairLabel = projectCategory;
        } else {
          nextPairLabel = projectCategory || undefined;
        }
      }

      const merged: SiteGalleryItem = {
        id: deduplicateItemId(original.id, "gallery", out.length, usedIds),
        image: structuredClone(project.image),
        ...(nextCaption ? { caption: nextCaption } : {}),
        ...(original.beforeLabel ? { beforeLabel: original.beforeLabel } : {}),
        ...(original.pairAfterImage ? { pairAfterImage: structuredClone(original.pairAfterImage) } : {}),
        ...(original.afterLabel ? { afterLabel: original.afterLabel } : {}),
        ...(nextPairLabel ? { pairLabel: nextPairLabel } : {}),
      };
      out.push(merged);
      continue;
    }

    if (!project.image?.url) continue;
    const caption = project.title.trim() || project.image.alt?.trim() || "";
    const pairLabel = project.category?.trim() || "";
    out.push({
      id: deduplicateItemId(project.id, "gallery", out.length, usedIds),
      image: structuredClone(project.image),
      ...(caption ? { caption } : {}),
      ...(pairLabel ? { pairLabel } : {}),
    });
  }

  for (const item of overflowItems) {
    const cloned = structuredClone(item);
    out.push({
      ...cloned,
      id: deduplicateItemId(item.id, "gallery", out.length, usedIds),
    });
  }

  return out;
}

/**
 * Reconciles `items` back into `existingProjects` while preserving project-only metadata
 * (`year`, `description`, `presentation`, colors, `imageFit`) and reserving slots for
 * imageless projects in their relative order up to `SITE_MAX_PROJECTS`.
 */
export function mergeGalleryItemsIntoProjects(
  items: ReadonlyArray<SiteGalleryItem>,
  existingProjects?: ReadonlyArray<SiteProjectItem>,
  imageFit?: "crop" | "full",
): { projects: SiteProjectItem[]; truncatedCount: number; syncedGalleryCount: number } {
  if (!existingProjects?.length) {
    const res = galleryItemsToProjects(items, imageFit);
    return { ...res, syncedGalleryCount: res.projects.length };
  }

  type ExistingEntry =
    | { kind: "imaged"; projectedId: string; project: SiteProjectItem }
    | { kind: "imageless"; project: SiteProjectItem };

  const baselineById = new Map<
    string,
    { original: SiteProjectItem; projected: { caption: string; pairLabel: string } }
  >();
  const existingEntries: ExistingEntry[] = [];
  let imagelessCount = 0;
  const projectedUsedIds = new Set<string>();

  for (const [idx, project] of existingProjects.entries()) {
    if (!project.image?.url) {
      imagelessCount += 1;
      existingEntries.push({ kind: "imageless", project });
      continue;
    }
    const projectedId = deduplicateItemId(project.id, "gallery", idx, projectedUsedIds);
    const caption = project.title.trim() || project.image.alt?.trim() || "";
    const pairLabel = project.category?.trim() || "";
    baselineById.set(projectedId, {
      original: project,
      projected: { caption, pairLabel },
    });
    existingEntries.push({ kind: "imaged", projectedId, project });
  }

  const reservedImageless = Math.min(imagelessCount, SITE_MAX_PROJECTS);
  const maxImagedSlots = Math.max(0, SITE_MAX_PROJECTS - reservedImageless);
  const slice = items.slice(0, maxImagedSlots);

  const convertedSlots: Array<{ matchedProjectedId: string | null; project: SiteProjectItem }> = [];
  const survivingProjectedIds = new Set<string>();

  for (const [idx, item] of slice.entries()) {
    const caption = item.caption?.trim() || "";
    const pairLabel = item.pairLabel?.trim() || "";
    const alt = item.image.alt?.trim() || "";
    const convertedTitle = caption || pairLabel || alt || `Projeto ${idx + 1}`;
    const convertedCategory = caption && pairLabel && pairLabel !== caption ? pairLabel : undefined;

    const matched = baselineById.get(item.id);
    if (matched) {
      baselineById.delete(item.id);
      survivingProjectedIds.add(item.id);
      const captionChanged = caption !== matched.projected.caption;
      const pairLabelChanged = pairLabel !== matched.projected.pairLabel;
      const merged: SiteProjectItem = {
        ...structuredClone(matched.original),
        id: matched.original.id,
        image: structuredClone(item.image),
        title: captionChanged || pairLabelChanged ? convertedTitle : matched.original.title,
      };
      const nextCategory = captionChanged || pairLabelChanged ? convertedCategory : matched.original.category;
      if (nextCategory) merged.category = nextCategory;
      else delete merged.category;
      convertedSlots.push({ matchedProjectedId: item.id, project: merged });
    } else {
      convertedSlots.push({
        matchedProjectedId: null,
        project: {
          id: item.id,
          title: convertedTitle,
          ...(convertedCategory ? { category: convertedCategory } : {}),
          image: structuredClone(item.image),
          imageFit: imageFit === "crop" ? "cover" : "contain",
          presentation: "image",
        },
      });
    }
  }

  const leadingImageless: SiteProjectItem[] = [];
  const imagelessAfter = new Map<string, SiteProjectItem[]>();
  let lastSurvivingProjectedId: string | null = null;
  let keptImageless = 0;

  for (const entry of existingEntries) {
    if (entry.kind === "imaged") {
      if (survivingProjectedIds.has(entry.projectedId)) {
        lastSurvivingProjectedId = entry.projectedId;
      }
      continue;
    }
    if (keptImageless >= reservedImageless) continue;
    keptImageless += 1;
    if (lastSurvivingProjectedId === null) {
      leadingImageless.push(entry.project);
    } else {
      const bucket = imagelessAfter.get(lastSurvivingProjectedId);
      if (bucket) bucket.push(entry.project);
      else imagelessAfter.set(lastSurvivingProjectedId, [entry.project]);
    }
  }

  const usedIds = new Set<string>();
  const projects: SiteProjectItem[] = [];
  const pushProject = (project: SiteProjectItem) => {
    const cloned = structuredClone(project);
    projects.push({
      ...cloned,
      id: deduplicateItemId(project.id, "proj", projects.length, usedIds),
    });
  };

  for (const project of leadingImageless) pushProject(project);
  for (const slot of convertedSlots) {
    pushProject(slot.project);
    if (slot.matchedProjectedId) {
      const followers = imagelessAfter.get(slot.matchedProjectedId);
      if (followers) {
        for (const project of followers) pushProject(project);
      }
    }
  }

  return {
    projects,
    truncatedCount: Math.max(0, items.length - slice.length),
    syncedGalleryCount: slice.length,
  };
}

function normalizeProjectsList(rawProjects: unknown): SiteProjectItem[] | undefined {
  if (!Array.isArray(rawProjects)) return undefined;
  const out: SiteProjectItem[] = [];
  for (const [idx, entry] of rawProjects.slice(0, SITE_MAX_PROJECTS).entries()) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Partial<SiteProjectItem>;
    const id = typeof item.id === "string" && item.id.trim() ? item.id.trim() : `proj-${idx + 1}`;
    const image = normalizeMediaRef(item.image);
    const presentation = normalizeProjectPresentation(item.presentation);
    const accentBg = typeof item.accentBg === "string" && HEX_COLOR_PATTERN.test(item.accentBg.trim()) ? item.accentBg.trim() : undefined;
    const sceneBg = typeof item.sceneBg === "string" && HEX_COLOR_PATTERN.test(item.sceneBg.trim()) ? item.sceneBg.trim() : undefined;
    const sceneText = typeof item.sceneText === "string" && HEX_COLOR_PATTERN.test(item.sceneText.trim()) ? item.sceneText.trim() : undefined;
    out.push({
      id,
      title: typeof item.title === "string" ? item.title : "",
      ...(typeof item.category === "string" && item.category.trim() ? { category: item.category.trim() } : {}),
      ...(typeof item.year === "string" && item.year.trim() ? { year: item.year.trim() } : {}),
      ...(typeof item.description === "string" && item.description.trim() ? { description: item.description } : {}),
      ...(image ? { image } : {}),
      ...(item.imageFit === "contain" || item.imageFit === "cover" ? { imageFit: item.imageFit } : {}),
      ...(presentation ? { presentation } : {}),
      ...(accentBg ? { accentBg } : {}),
      ...(sceneBg ? { sceneBg } : {}),
      ...(sceneText ? { sceneText } : {}),
    });
  }
  return out;
}

function normalizeSitePilotConfig(
  raw: unknown,
  blocks: ReadonlyArray<SiteBlock>,
): SitePilotConfig | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const candidate = raw as Partial<SitePilotConfig>;
  if (candidate.flow !== "por_dentro_v1") return undefined;

  const originTemplateId =
    typeof candidate.originTemplateId === "string" && candidate.originTemplateId.trim()
      ? candidate.originTemplateId.trim().slice(0, 64)
      : "por-dentro-caso";
  const startMode: SitePilotStartMode = candidate.startMode === "sample" ? "sample" : "blank";
  const createdAt =
    typeof candidate.createdAt === "string" && candidate.createdAt.trim()
      ? candidate.createdAt.trim().slice(0, 64)
      : undefined;
  const contactChannel: SitePilotContactChannel | undefined =
    candidate.contactChannel === "whatsapp" ||
    candidate.contactChannel === "email" ||
    candidate.contactChannel === "none"
      ? candidate.contactChannel
      : undefined;

  const hiddenIds = new Set(blocks.filter(block => block.hidden).map(block => block.id));
  const seenHidden = new Set<string>();
  const lastSwitchHiddenBlockIds = Array.isArray(candidate.lastSwitchHiddenBlockIds)
    ? candidate.lastSwitchHiddenBlockIds
        .slice(0, 20)
        .map(id => (typeof id === "string" ? id.trim().slice(0, 64) : ""))
        .filter(id => {
          if (!id || !hiddenIds.has(id) || seenHidden.has(id)) return false;
          seenHidden.add(id);
          return true;
        })
    : [];

  const lastSwitchTemplateLabel =
    lastSwitchHiddenBlockIds.length > 0 &&
    typeof candidate.lastSwitchTemplateLabel === "string" &&
    candidate.lastSwitchTemplateLabel.trim()
      ? candidate.lastSwitchTemplateLabel.trim().slice(0, 120)
      : undefined;

  return {
    flow: "por_dentro_v1",
    originTemplateId,
    startMode,
    ...(createdAt ? { createdAt } : {}),
    ...(contactChannel ? { contactChannel } : {}),
    ...(lastSwitchHiddenBlockIds.length > 0 ? { lastSwitchHiddenBlockIds } : {}),
    ...(lastSwitchTemplateLabel ? { lastSwitchTemplateLabel } : {}),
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
  const projects = normalizeProjectsList(raw?.projects);
  const pilot = normalizeSitePilotConfig(raw?.pilot, blocks);
  const brandDisplayName =
    typeof raw?.brandDisplayName === "string" && raw.brandDisplayName.trim()
      ? raw.brandDisplayName.trim().slice(0, 120)
      : undefined;

  const ogImageUrl = sanitizeSiteImageUrl(raw?.seo?.ogImageUrl);

  return {
    schemaVersion: 2,
    slug,
    name: typeof raw?.name === "string" && raw.name.trim() ? raw.name : "Página sem título",
    niche: normalizeSiteNiche(raw?.niche),
    templateId: typeof raw?.templateId === "string" && raw.templateId.trim() ? raw.templateId.trim() : legacyTemplate,
    ...(raw?.templateRevision === 3 ? { templateRevision: 3 as const } : {}),
    ...(pilot ? { pilot } : {}),
    ...(brandDisplayName ? { brandDisplayName } : {}),
    ...(raw?.publishWithoutContact === true ? { publishWithoutContact: true as const } : {}),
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
    ...(projects !== undefined ? { projects } : {}),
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
  const addMedia = (media?: SiteMediaRef | null) => {
    if (!media) return;
    add(media.url);
    add(media.mobileUrl);
  };

  add(doc.seo.ogImageUrl);
  for (const project of doc.projects ?? []) {
    addMedia(project.image);
  }
  for (const block of doc.blocks) {
    switch (block.type) {
      case "hero":
        addMedia(block.props.image);
        addMedia(block.props.floatingCard?.image);
        for (const avatar of block.props.trustBadge?.avatars ?? []) addMedia(avatar);
        break;
      case "content":
        addMedia(block.props.image);
        for (const item of block.props.collageImages ?? []) addMedia(item.image);
        for (const step of block.props.steps ?? []) addMedia(step.image);
        for (const avatar of block.props.trustBadge?.avatars ?? []) addMedia(avatar);
        break;
      case "offers":
        for (const item of block.props.items) addMedia(item.image);
        break;
      case "gallery":
        for (const item of block.props.items) {
          addMedia(item.image);
          addMedia(item.pairAfterImage);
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
