import type { ReelDoc } from "@/lib/reel/types";
import type { StudioDocumentData } from "./studioTypes";

export type SlideKind = "cover" | "content" | "comparison" | "quote" | "cta";

export type SocialSlide = {
  id: string;
  kind: SlideKind;
  eyebrow?: string;
  title: string;
  body?: string;
  highlight?: string;
  /** Used by `comparison` (Antes × Depois) */
  wrongLabel?: string;
  wrongText?: string;
  rightLabel?: string;
  rightText?: string;
  /** Used by `quote` (Nota / Citação) */
  author?: string;
  /** Optional step badge (e.g. "01") */
  stepNumber?: string;
  /** Optional AI-generated or uploaded background image (e.g. via MuAPI) */
  imageUrl?: string;
  /** Overlay darkness over imageUrl (0.15 to 0.9, default 0.72) */
  imageOverlay?: number;
};

export type SocialFormat = "carousel" | "single_card" | "reel" | "studio_doc";
export type SocialStatus = "draft_ai" | "in_review" | "exported";
export type TemplatePreset =
  | "repertorio_banca"
  | "cycle_steps"
  | "before_after"
  | "radar_temas"
  | "quick_tip";

export const TEMPLATE_PRESET_OPTIONS: ReadonlyArray<{
  value: TemplatePreset;
  label: string;
  hint: string;
}> = [
  {
    value: "repertorio_banca",
    label: "Análise e repertório",
    hint: "Conecte uma referência, notícia ou caso real a um ponto de vista prático da sua área",
  },
  {
    value: "cycle_steps",
    label: "Passo a passo / Guia",
    hint: "Organize um método, rotina ou explicação em etapas claras e aplicáveis",
  },
  {
    value: "before_after",
    label: "Erro comum × Forma certa",
    hint: "Compare mitos, hábitos comuns ou antes e depois com explicação direta",
  },
  {
    value: "radar_temas",
    label: "Curadoria / Lista comentada",
    hint: "Reúna exemplos, tendências, ferramentas ou pontos-chave para salvar e consultar",
  },
  {
    value: "quick_tip",
    label: "Card único (Frase / Posicionamento)",
    hint: "Uma ideia forte, opinião ou recado direto em uma única imagem",
  },
];

export function templatePresetLabel(preset: TemplatePreset): string {
  return TEMPLATE_PRESET_OPTIONS.find(opt => opt.value === preset)?.label ?? "Análise e repertório";
}

export function isValidTemplatePreset(value: unknown): value is TemplatePreset {
  return TEMPLATE_PRESET_OPTIONS.some(opt => opt.value === value);
}

export type SocialPost = {
  id: string;
  title: string;
  format: SocialFormat;
  status: SocialStatus;
  slides: SocialSlide[];
  reel?: ReelDoc | null;
  studioDoc?: StudioDocumentData | null;
  caption: string;
  instagramPermalink?: string;
  sourceIdea?: string;
  createdAt: string;
  updatedAt: string;
};

export type SocialTrashItem = Pick<SocialPost, "id" | "title" | "format"> & { expiresAt: string };

export type SocialPalette = {
  background: string;
  surface: string;
  primary: string;
  accent: string;
  accentSoft: string;
  muted: string;
  wrong: string;
  right: string;
};

export type SocialTheme = {
  brandName: string;
  handle: string;
  tagline: string;
  whatsappNumber?: string;
  palette: SocialPalette;
  displayFont: "serif" | "sans";
  showSlideNumbers: boolean;
  showFooterHandle: boolean;
  /** Logo da marca, usado na assinatura dos posts. `ink` é a cor média do desenho quando o fundo é transparente. */
  logo?: { src: string; ratio: number; ink?: string } | null;
  /** O que assina cada página: o @, o logo ou os dois. Sem logo vale o @. */
  signature?: "handle" | "logo" | "both";
  /** Fontes da marca (Google Fonts), usadas quando o post segue a marca. */
  fonts?: import("./typeSets").BrandFonts | null;
  /** Posts novos já nascem com as cores e as fontes da marca. */
  useInPosts?: boolean;
  /** Id do nicho escolhido nas boas-vindas (`niches.ts`). */
  niche?: string;
  /** Quando a pessoa terminou ou pulou as boas-vindas. */
  welcomedAt?: string;
  /** How the AI should write for this brand: who speaks, for whom, tone and subjects. */
  aiPersona?: string;
};

/** Character limits to prevent text overflow on 1080×1350px slides. */
export const SLIDE_LIMITS = {
  eyebrow: 36,
  coverTitle: 60,
  coverBody: 140,
  contentTitle: 52,
  contentBody: 220,
  highlight: 110,
  comparisonTitle: 48,
  wrongText: 140,
  rightText: 140,
  quoteTitle: 180,
  ctaTitle: 60,
  ctaBody: 140,
} as const;

export const SLIDE_WIDTH = 1080;
export const SLIDE_HEIGHT = 1350;

export function makeSlideId(): string {
  return `s_${Math.random().toString(36).slice(2, 10)}`;
}

export function createEmptySlide(kind: SlideKind, index = 1): SocialSlide {
  const stepNumber = String(index).padStart(2, "0");
  switch (kind) {
    case "cover":
      return {
        id: makeSlideId(),
        kind: "cover",
        eyebrow: "TEMA CENTRAL",
        title: "Como transformar essa ideia em resultado prático",
        body: "Um caminho direto, sem fórmulas engessadas, para aplicar no dia a dia.",
        highlight: "deslize →",
      };
    case "comparison":
      return {
        id: makeSlideId(),
        kind: "comparison",
        eyebrow: "ANTES × DEPOIS",
        title: "O ajuste que muda o resultado",
        wrongLabel: "Evite na prática",
        wrongText: "“Tentar resolver tudo ao mesmo tempo sem critério de prioridade.”",
        rightLabel: "Prefira assim",
        rightText: "“Definir o primeiro passo concreto e validar antes de avançar.”",
        body: "Pequenas trocas de método evitam retrabalho ao longo da semana.",
      };
    case "quote":
      return {
        id: makeSlideId(),
        kind: "quote",
        eyebrow: "DESTAQUE",
        title: "Clareza de método vale mais do que tentar adivinhar atalhos na última hora.",
        author: "",
      };
    case "cta":
      return {
        id: makeSlideId(),
        kind: "cta",
        eyebrow: "SALVE ESSE POST",
        title: "Salve para consultar quando precisar",
        body: "Envie este carrossel para quem vai aproveitar essas dicas com você.",
        highlight: "Ficou com alguma dúvida? Comente aqui embaixo ↓",
      };
    case "content":
    default:
      return {
        id: makeSlideId(),
        kind: "content",
        stepNumber,
        eyebrow: `PASSO ${stepNumber}`,
        title: "Ponto de partida (o que observar primeiro?)",
        body: "Conecte a ideia central a uma situação real da rotina, mostrando por que esse detalhe faz diferença.",
        highlight: "Dica prática: valide um passo de cada vez antes de mudar o resto.",
      };
  }
}
