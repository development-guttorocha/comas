import type { ReelDoc } from "@/lib/reel/types";
import type { SocialSlide } from "./types";

export type ArtDirection = "editorial" | "notebook" | "dark" | "book";
/** Formatos da arte. Os ids antigos ficam: `carousel` é o post 4:5 e `story` é o 9:16. */
export type StudioAspect = "carousel" | "portrait" | "square" | "story";

export const ART_DIRECTIONS: Array<{ id: ArtDirection; label: string; hint: string }> = [
  { id: "editorial", label: "Editorial", hint: "Papel creme, serifada e respiro limpo" },
  { id: "notebook", label: "Caderno", hint: "Pautas sutis de caderno e marca-texto" },
  { id: "dark", label: "Escuro", hint: "Alto contraste em grafite e terracota" },
  { id: "book", label: "Página de livro", hint: "Moldura literária clássica e centralizada" },
];

export const ASPECT_DIMENSIONS: Record<StudioAspect, { width: number; height: number; label: string; ratio: string }> = {
  carousel: { width: 1080, height: 1350, label: "Post 4:5", ratio: "4 / 5" },
  portrait: { width: 1080, height: 1440, label: "Post 3:4", ratio: "3 / 4" },
  square: { width: 1080, height: 1080, label: "Quadrado 1:1", ratio: "1 / 1" },
  story: { width: 1080, height: 1920, label: "Stories 9:16", ratio: "9 / 16" },
};

export const STUDIO_ASPECTS = Object.keys(ASPECT_DIMENSIONS) as StudioAspect[];

/** Lê um formato vindo de fora; o desconhecido vira post 4:5. */
export function readAspect(raw: unknown): StudioAspect {
  return STUDIO_ASPECTS.includes(raw as StudioAspect) ? (raw as StudioAspect) : "carousel";
}

/**
 * A API de publicação do Instagram aceita no feed de 4:5 a 1.91:1 e Stories em 9:16
 * (`contentType: "story"`). O formato 3:4 ainda não é enviado pela API.
 */
export function canScheduleAspect(aspect: StudioAspect): boolean {
  if (aspect === "story") return true;
  const { width, height } = ASPECT_DIMENSIONS[aspect];
  return width / height >= 4 / 5;
}

/**
 * Portable JSON representation of a BlockNote document stored inside SocialPost.studioDoc.
 * We keep it loosely typed as records so it stays decoupled from internal BlockNote AST versions.
 */
export type StudioBlockJson = {
  id?: string;
  type: string;
  props?: Record<string, unknown>;
  content?: unknown;
  children?: StudioBlockJson[];
};

import type { StudioCanvas } from "./canvas";

export type StudioDocumentData = {
  artDirection: ArtDirection;
  aspect: StudioAspect;
  blocks: StudioBlockJson[];
  canvas?: StudioCanvas | null;
};

/** Compiled slide produced from a Studio BlockNote document for preview and PNG/ZIP export. */
export type CompiledSlide =
  | {
      id: string;
      kind: "cover";
      eyebrow?: string;
      title: string;
      subtitle?: string;
      cta?: string;
      imageUrl?: string;
      imageOverlay?: number;
    }
  | {
      id: string;
      kind: "before_after";
      eyebrow?: string;
      title: string;
      wrongLabel: string;
      wrongText: string;
      rightLabel: string;
      rightText: string;
      note?: string;
    }
  | {
      id: string;
      kind: "step";
      stepNumber: string;
      eyebrow?: string;
      title: string;
      body: string;
      tip?: string;
    }
  | {
      id: string;
      kind: "checklist";
      eyebrow?: string;
      title: string;
      items: string[];
      footerNote?: string;
    }
  | {
      id: string;
      kind: "quote";
      eyebrow?: string;
      quote: string;
      author?: string;
    }
  | {
      id: string;
      kind: "image";
      eyebrow?: string;
      title?: string;
      caption?: string;
      imageUrl?: string;
      imageOverlay?: number;
    }
  | {
      id: string;
      kind: "cta";
      eyebrow?: string;
      title: string;
      body?: string;
      buttonLabel?: string;
    }
  | {
      id: string;
      kind: "free";
      eyebrow?: string;
      heading?: string;
      paragraphs: Array<{ text: string; kind: "p" | "bullet" | "numbered" | "quote" }>;
    };

export const STARTER_STUDIO_DOC: StudioDocumentData = {
  artDirection: "notebook",
  aspect: "carousel",
  blocks: [
    {
      type: "socialCover",
      props: {
        eyebrow: "GUIA PRÁTICO",
        title: "3 ajustes simples para ganhar clareza",
        subtitle: "Trocas diretas para deixar sua mensagem mais fácil de entender na primeira leitura.",
        cta: "Arraste para ver →",
        imageUrl: "",
        imageOverlay: 0.78,
      },
    },
    {
      type: "socialStep",
      props: {
        stepNumber: "01",
        eyebrow: "DIAGNÓSTICO",
        title: "Comece pelo ponto principal",
        body: "Quando uma ideia demora a aparecer, quem está lendo perde o fio antes da metade. Traga a conclusão logo para a primeira frase.",
        tip: "Se precisar explicar demais, divida em dois passos curtos.",
      },
    },
    {
      type: "socialBeforeAfter",
      props: {
        eyebrow: "ANTES × DEPOIS",
        title: "Troque o rodeio por ação direta",
        wrongLabel: "Vago e longo",
        wrongText: "Estamos trabalhando na implementação de melhorias para otimizar a entrega da semana.",
        rightLabel: "Mais direto e limpo",
        rightText: "Reduzimos duas etapas para entregar o pedido ainda nesta semana.",
        note: "Mostrar o que mudou na prática vale mais do que prometer qualidade.",
      },
    },
    {
      type: "socialChecklist",
      props: {
        eyebrow: "CHECKLIST",
        title: "3 pontos para conferir antes de publicar",
        itemsJson: JSON.stringify([
          "A primeira página deixa claro para quem é o conteúdo",
          "Cada página resolve uma única ideia sem excesso de texto",
          "O fechamento convida para um próximo passo concreto",
        ]),
        footerNote: "Revise sempre com olhar de quem está vendo pela primeira vez.",
      },
    },
    {
      type: "socialQuote",
      props: {
        eyebrow: "DESTAQUE",
        quote: "Comunicar bem não é enfeitar a mensagem; é tirar o que atrapalha a pessoa de chegar à ideia.",
        author: "",
      },
    },
    {
      type: "socialCta",
      props: {
        eyebrow: "SALVE PARA CONSULTAR",
        title: "Quer aplicar isso na sua rotina?",
        body: "Salve este guia para consultar no próximo post e envie para quem trabalha com você.",
        buttonLabel: "Comente sua dúvida aqui embaixo ↓",
      },
    },
  ],
};

export type StudioExportPayload = {
  studioDoc: StudioDocumentData;
  slides: SocialSlide[];
  reel?: ReelDoc | null;
};
