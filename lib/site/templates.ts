import type { SitePageTemplate } from "./model";
import { SITE_ARCHETYPE_TEMPLATES } from "./recipes";
import {
  SITE_THEME_PRESETS,
  normalizeSiteDocumentV2,
  type SiteBlock,
  type SiteDocumentV2,
  type SiteLayoutMode,
  type SiteNiche,
  type SitePilotFlowId,
  type SitePilotStartMode,
  type SiteProjectItem,
  type SiteThemeConfig,
} from "./schema";

/**
 * Page templates by niche. The content is an example to write over: names and credentials say so, there is no
 * invented testimonial, price or result, and every WhatsApp message is neutral.
 */
export type SiteTemplate = {
  id: string;
  label: string;
  niche: SiteNiche;
  nicheLabel: string;
  description: string;
  tagline?: string;
  goodFor?: ReadonlyArray<string>;
  isArchetype?: boolean;
  pilotFlow?: SitePilotFlowId;
  layoutMode: SiteLayoutMode;
  legacyTemplate: SitePageTemplate;
  theme: SiteThemeConfig;
  projects?: ReadonlyArray<SiteProjectItem>;
  blocks: ReadonlyArray<SiteBlock>;
  blankBlocks?: ReadonlyArray<SiteBlock>;
};

const SAMPLE_IMAGES = "/site-modelos/";

/** Marcas fictícias que os modelos usam no lugar da marca do criador. */
export const DEMO_BRAND_PATTERN = /\bsolara\b|\bcasa ip[eê](?![a-z])|\boficina trama\b|\best[uú]dio forma\b/;

function themeFrom(presetId: string, overrides: Partial<SiteThemeConfig> = {}): SiteThemeConfig {
  const preset = SITE_THEME_PRESETS.find(item => item.id === presetId)!;
  return {
    presetId,
    useBrandPalette: false,
    palette: { ...preset.palette },
    fontPairId: preset.recommendedFontPairId,
    radiusScale: "gentle",
    decorativeEffectsEnabled: true,
    finish: "refined",
    ...overrides,
  };
}

const sampleImage = (file: string, alt: string) => ({ url: `${SAMPLE_IMAGES}${file}.svg`, alt });

const EDUCATION: ReadonlyArray<SiteBlock> = [
  {
    id: "capa",
    type: "hero",
    variant: "split",
    surface: "default",
    props: {
      eyebrow: "",
      title: "A escrita começa _no papel._",
      subtitle: "Uma mentoria para tirar sua história da gaveta, com leitura atenta e prazo combinado.",
      primaryCta: { label: "Ver turmas", href: "#ofertas" },
      secondaryCta: { label: "Tirar uma dúvida", href: "", whatsappMessage: "Olá! Vim pelo site e gostaria de tirar uma dúvida sobre as turmas." },
      decorativeEffect: "motion",
    },
  },
  {
    id: "metodo",
    type: "content",
    variant: "reading",
    surface: "default",
    props: {
      eyebrow: "",
      title: "Você escreve, eu leio, a gente conversa.",
      body: "Cada encontro parte de um texto seu. Conte aqui, em poucas linhas, como você ensina e o que muda para quem participa.",
      badges: [],
      steps: [
        { id: "etapa-1", title: "Conversa inicial", description: "Para entender o que você quer escrever e em que ponto está." },
        { id: "etapa-2", title: "Textos com devolutiva", description: "Você envia, recebe comentários e reescreve no seu ritmo." },
        { id: "etapa-3", title: "Próximos passos", description: "Ao final, você sai com um plano para continuar por conta própria." },
      ],
    },
  },
  {
    id: "turmas",
    type: "offers",
    variant: "list",
    surface: "soft",
    props: {
      eyebrow: "",
      title: "Turmas e mentorias",
      items: [
        {
          id: "turma-1",
          title: "Mentoria individual",
          description: "Para quem já tem um projeto em andamento e quer acompanhamento próximo.",
          tags: ["Online", "Data a combinar"],
          ctaLabel: "Quero participar",
          ctaHref: "",
          whatsappMessage: "Olá! Gostaria de saber mais sobre a mentoria individual.",
          featured: true,
        },
        {
          id: "turma-2",
          title: "Oficina em grupo",
          description: "Encontros com exercícios curtos e leitura compartilhada, para começar do zero.",
          tags: ["Grupo pequeno", "Próxima turma a definir"],
          ctaLabel: "Ver detalhes",
          ctaHref: "",
          whatsappMessage: "Olá! Gostaria de saber mais sobre a oficina em grupo.",
        },
      ],
    },
  },
  {
    id: "depoimentos",
    type: "proof",
    variant: "featured",
    surface: "default",
    hidden: true,
    props: {
      eyebrow: "",
      title: "Quem já participou",
      items: [
        {
          id: "depoimento-1",
          quote: "Escreva aqui um relato real, com a autorização de quem o deu.",
          author: "Nome de quem participou",
          credential: "Turma ou período",
        },
      ],
    },
  },
  {
    id: "duvidas",
    type: "faq",
    variant: "split",
    surface: "default",
    props: {
      eyebrow: "",
      title: "Antes de se inscrever",
      items: [
        { id: "duvida-1", question: "Preciso ter experiência?", answer: "Não. Conte aqui para quem a turma foi pensada e o que é preciso trazer." },
        { id: "duvida-2", question: "Como são os encontros?", answer: "Explique o formato, a duração e onde os encontros acontecem." },
        { id: "duvida-3", question: "E se eu perder um encontro?", answer: "Descreva o que você combina com quem falta: material, gravação ou reposição." },
      ],
    },
  },
  {
    id: "posts",
    type: "studio_feed",
    variant: "cards",
    surface: "default",
    props: { eyebrow: "", title: "Do caderno para o Instagram", mode: "auto", pinnedPostIds: [], limit: 4 },
  },
  {
    id: "contato",
    type: "contact",
    variant: "banner",
    surface: "contrast",
    props: {
      title: "Conte o que você quer escrever.",
      description: "Respondo com as próximas datas e o formato que combina com o seu momento.",
      cta: { label: "Conversar no WhatsApp", href: "", whatsappMessage: "Olá! Vim pelo site e gostaria de saber sobre as próximas turmas." },
    },
  },
];

const HEALTH_MESSAGE = "Olá! Vim pelo site e gostaria de informações sobre horários de atendimento.";

const HEALTH: ReadonlyArray<SiteBlock> = [
  {
    id: "capa",
    type: "hero",
    variant: "split",
    surface: "default",
    props: {
      eyebrow: "",
      credential: "Clara Martins · Psicóloga (exemplo) · CRP 00/00000",
      title: "Um espaço para falar no seu tempo.",
      subtitle: "Atendimento individual para adultos, por vídeo.",
      image: sampleImage("saude-sala", "Ilustração de uma poltrona ao lado de uma planta e de uma janela"),
      primaryCta: { label: "Agendar atendimento", href: "", whatsappMessage: HEALTH_MESSAGE },
      secondaryCta: { label: "Como funciona", href: "#metodo" },
      decorativeEffect: "none",
    },
  },
  {
    id: "servicos",
    type: "offers",
    variant: "list",
    surface: "default",
    props: {
      eyebrow: "",
      title: "Formas de atendimento",
      items: [
        {
          id: "servico-1",
          title: "Atendimento individual",
          description: "Conversas regulares, em dia e horário combinados.",
          tags: ["Por vídeo", "Adultos"],
          ctaLabel: "Consultar horários",
          ctaHref: "",
          whatsappMessage: HEALTH_MESSAGE,
          featured: true,
        },
        {
          id: "servico-2",
          title: "Primeira conversa",
          description: "Para você conhecer o trabalho, tirar dúvidas e decidir com calma.",
          tags: ["Por vídeo"],
          ctaLabel: "Consultar horários",
          ctaHref: "",
          whatsappMessage: HEALTH_MESSAGE,
        },
      ],
    },
  },
  {
    id: "como-funciona",
    type: "content",
    variant: "reading",
    surface: "soft",
    props: {
      eyebrow: "",
      title: "Do primeiro contato ao acompanhamento",
      body: "Apresente sua abordagem em linguagem simples e diga para quem o atendimento é indicado.",
      badges: [],
      steps: [
        { id: "etapa-1", title: "Você escreve", description: "Basta dizer que quer agendar. Não é preciso contar o motivo na mensagem." },
        { id: "etapa-2", title: "Combinamos um horário", description: "Você recebe as opções disponíveis e as orientações para a conversa." },
        { id: "etapa-3", title: "Seguimos no seu ritmo", description: "A frequência é decidida em conjunto, depois do primeiro encontro." },
      ],
    },
  },
  {
    id: "duvidas",
    type: "faq",
    variant: "split",
    surface: "default",
    props: {
      eyebrow: "",
      title: "Dúvidas comuns",
      items: [
        { id: "duvida-1", question: "O atendimento é sigiloso?", answer: "Explique como o sigilo profissional funciona no seu atendimento." },
        { id: "duvida-2", question: "Quanto tempo dura cada encontro?", answer: "Informe a duração e a frequência mais comum." },
        { id: "duvida-3", question: "Este canal atende urgências?", answer: "Não. Em uma emergência, ligue 192 (SAMU) ou procure o pronto atendimento mais próximo. Para apoio emocional, o CVV atende no 188." },
      ],
    },
  },
  {
    id: "contato",
    type: "contact",
    variant: "card",
    surface: "soft",
    props: {
      title: "Vamos encontrar um horário.",
      description: "Escreva apenas que deseja agendar. Os detalhes ficam para a nossa conversa.",
      cta: { label: "Agendar atendimento", href: "", whatsappMessage: HEALTH_MESSAGE },
      hours: "Segunda a sexta, das 9h às 18h (exemplo)",
      address: "Atendimento por vídeo (exemplo)",
      decorativeEffect: "none",
    },
  },
];

const BEAUTY_MESSAGE = "Olá! Vim pelo site e gostaria de consultar horários.";

const AESTHETICS: ReadonlyArray<SiteBlock> = [
  {
    id: "capa",
    type: "hero",
    variant: "split",
    surface: "default",
    props: {
      eyebrow: "",
      title: "Beleza para os seus dias de festa.",
      subtitle: "Penteados e maquiagem com atendimento agendado.",
      image: sampleImage("estetica-capa", "Ilustração de um espelho redondo com pincéis e flores"),
      primaryCta: { label: "Consultar horários", href: "", whatsappMessage: BEAUTY_MESSAGE },
      secondaryCta: { label: "Ver trabalhos", href: "#galeria" },
      decorativeEffect: "none",
    },
  },
  {
    id: "galeria",
    type: "gallery",
    variant: "featured",
    surface: "default",
    props: {
      eyebrow: "",
      title: "Trabalhos recentes",
      imageFit: "crop",
      items: [
        { id: "foto-1", image: sampleImage("estetica-flores", "Ilustração de um arranjo de flores"), caption: "Troque por uma foto sua" },
        { id: "foto-2", image: sampleImage("estetica-pinceis", "Ilustração de pincéis de maquiagem em um copo"), caption: "Maquiagem" },
        { id: "foto-3", image: sampleImage("estetica-grampos", "Ilustração de um pente e grampos de cabelo"), caption: "Penteado" },
        { id: "foto-4", image: sampleImage("estetica-po", "Ilustração de um estojo de pó compacto aberto"), caption: "Detalhe" },
        { id: "foto-5", image: sampleImage("estetica-frascos", "Ilustração de frascos de vidro"), caption: "Preparação" },
        { id: "foto-6", image: sampleImage("estetica-batom", "Ilustração de dois batons abertos"), caption: "Produtos" },
      ],
    },
  },
  {
    id: "servicos",
    type: "offers",
    variant: "list",
    surface: "soft",
    props: {
      eyebrow: "",
      title: "Serviços",
      items: [
        {
          id: "servico-1",
          title: "Maquiagem para eventos",
          description: "Diga o que está incluído e quanto tempo leva.",
          tags: ["Com hora marcada"],
          ctaLabel: "Consultar horários",
          ctaHref: "",
          whatsappMessage: "Olá! Gostaria de consultar horários para maquiagem.",
          featured: true,
        },
        {
          id: "servico-2",
          title: "Penteado",
          description: "Conte para quais ocasiões e tipos de cabelo você atende.",
          tags: ["Com hora marcada"],
          ctaLabel: "Consultar horários",
          ctaHref: "",
          whatsappMessage: "Olá! Gostaria de consultar horários para penteado.",
        },
        {
          id: "servico-3",
          title: "Maquiagem e penteado",
          description: "Para quem quer resolver tudo no mesmo atendimento.",
          tags: ["Com hora marcada"],
          ctaLabel: "Consultar horários",
          ctaHref: "",
          whatsappMessage: "Olá! Gostaria de consultar horários para maquiagem e penteado.",
        },
      ],
    },
  },
  {
    id: "depoimentos",
    type: "proof",
    variant: "grid",
    surface: "default",
    hidden: true,
    props: {
      eyebrow: "",
      title: "Quem já passou por aqui",
      items: [
        {
          id: "depoimento-1",
          quote: "Escreva aqui um relato real, com a autorização de quem o deu.",
          author: "Nome da cliente",
          credential: "Serviço realizado",
        },
      ],
    },
  },
  {
    id: "contato",
    type: "contact",
    variant: "banner",
    surface: "contrast",
    props: {
      title: "Qual é a data da sua festa?",
      description: "Envie o dia e o serviço que procura para saber os horários livres.",
      cta: { label: "Consultar horários", href: "", whatsappMessage: BEAUTY_MESSAGE },
      hours: "Terça a sábado, das 9h às 19h (exemplo)",
      address: "Rua, número e bairro (exemplo)",
      decorativeEffect: "motion",
    },
  },
];

const BIO_LINKS: ReadonlyArray<SiteBlock> = [
  {
    id: "capa",
    type: "hero",
    variant: "editorial",
    surface: "default",
    props: {
      eyebrow: "",
      title: "Conte em uma frase o que você faz",
      subtitle: "Escolha abaixo por onde começar.",
      // O WhatsApp já está em "Links principais"; a capa não repete o botão.
      primaryCta: { label: "", href: "" },
    },
  },
  {
    id: "links",
    type: "offers",
    variant: "list",
    surface: "default",
    props: {
      eyebrow: "",
      title: "Links principais",
      items: [
        { id: "link-instagram", title: "Instagram", description: "", ctaLabel: "Abrir o perfil", ctaHref: "" },
        {
          id: "link-whatsapp",
          title: "WhatsApp",
          description: "",
          ctaLabel: "Conversar",
          ctaHref: "",
          whatsappMessage: "Olá! Vim pelo link da bio e gostaria de mais informações.",
          featured: true,
        },
      ],
    },
  },
  {
    id: "posts",
    type: "studio_feed",
    variant: "list",
    surface: "default",
    props: { eyebrow: "", title: "Posts recentes", mode: "auto", pinnedPostIds: [], limit: 3 },
  },
];

export const SITE_TEMPLATES: ReadonlyArray<SiteTemplate> = [
  {
    id: "educacao_mentorias",
    label: "Educação e mentorias",
    niche: "education",
    nicheLabel: "Cursos, aulas e mentorias",
    description: "Apresenta o método, as turmas e as dúvidas antes da inscrição.",
    layoutMode: "page",
    legacyTemplate: "landing",
    theme: themeFrom("lavanda_caderno"),
    blocks: EDUCATION,
  },
  {
    id: "saude_terapia",
    label: "Saúde e terapia",
    niche: "health",
    nicheLabel: "Consultórios e terapias",
    description: "Registro profissional à vista, formas de atendimento, horários e local.",
    layoutMode: "page",
    legacyTemplate: "landing",
    theme: themeFrom("salvia_marfim", { decorativeEffectsEnabled: false }),
    blocks: HEALTH,
  },
  {
    id: "estetica_portfolio",
    label: "Estética, beleza e portfólio",
    niche: "aesthetics",
    nicheLabel: "Beleza e trabalhos visuais",
    description: "Abre com as fotos dos trabalhos e leva direto aos horários.",
    layoutMode: "page",
    legacyTemplate: "landing",
    theme: themeFrom("vinho_rosa", { radiusScale: "sharp" }),
    blocks: AESTHETICS,
  },
  {
    id: "links_bio",
    label: "Links da bio",
    niche: "custom",
    nicheLabel: "Para o perfil do Instagram",
    description: "Uma página curta com seus links, botão de WhatsApp e posts recentes.",
    layoutMode: "links",
    legacyTemplate: "links",
    theme: themeFrom("brand", { useBrandPalette: true, radiusScale: "soft", finish: undefined }),
    blocks: BIO_LINKS,
  },
];

const POR_DENTRO_CONTACT_MESSAGE = "Olá! Vi seu caso no portfólio e gostaria de conversar.";

const POR_DENTRO_BLANK_BLOCKS: ReadonlyArray<SiteBlock> = [
  {
    id: "capa",
    type: "hero",
    variant: "split",
    surface: "default",
    props: {
      eyebrow: "",
      title: "",
      subtitle: "",
      primaryCta: { label: "Falar no WhatsApp", href: "", whatsappMessage: POR_DENTRO_CONTACT_MESSAGE },
      staticOnly: true,
      decorativeEffect: "none",
    },
  },
  {
    id: "contexto",
    type: "content",
    variant: "reading",
    surface: "default",
    props: {
      eyebrow: "",
      title: "Contexto",
      body: "",
      badges: [],
    },
  },
  {
    id: "contribuicao",
    type: "content",
    variant: "reading",
    surface: "soft",
    props: {
      eyebrow: "",
      title: "O que eu fiz",
      body: "",
      badges: [],
    },
  },
  {
    id: "galeria",
    type: "gallery",
    variant: "grid",
    surface: "default",
    props: {
      eyebrow: "",
      title: "Tela final",
      imageFit: "full",
      items: [],
    },
  },
  {
    id: "contato",
    type: "contact",
    variant: "card",
    surface: "contrast",
    props: {
      title: "Vamos conversar sobre um projeto?",
      description: "",
      cta: { label: "Falar no WhatsApp", href: "", whatsappMessage: POR_DENTRO_CONTACT_MESSAGE },
      decorativeEffect: "none",
    },
  },
];

const POR_DENTRO_SAMPLE_BLOCKS: ReadonlyArray<SiteBlock> = [
  {
    id: "capa",
    type: "hero",
    variant: "split",
    surface: "default",
    props: {
      eyebrow: "",
      title: "Via · Agenda com próximo passo visível",
      subtitle: "Estudo de caso fictício de interface móvel para confirmação de horários.",
      primaryCta: { label: "Falar no WhatsApp", href: "", whatsappMessage: POR_DENTRO_CONTACT_MESSAGE },
      staticOnly: true,
      decorativeEffect: "none",
    },
  },
  {
    id: "contexto",
    type: "content",
    variant: "reading",
    surface: "default",
    props: {
      eyebrow: "",
      title: "Contexto",
      body: "Pessoas que agendavam pelo celular desistiam na tela de confirmação porque não sabiam quanto tempo a etapa levava nem se o horário já estava reservado.",
      badges: [],
    },
  },
  {
    id: "contribuicao",
    type: "content",
    variant: "reading",
    surface: "soft",
    props: {
      eyebrow: "",
      title: "O que eu fiz",
      body: "Reorganizei a tela em um passo único, deixei a próxima etapa visível no topo e reduzi os campos obrigatórios antes da confirmação.",
      badges: [],
      steps: [
        {
          id: "etapa-1",
          title: "Mapeamento do abandono no celular",
          description: "Identifiquei onde o fluxo de confirmação gerava dúvida e saída.",
        },
        {
          id: "etapa-2",
          title: "Protótipo de confirmação em um passo",
          description: "Reuni horário, resumo e ação principal na mesma dobra.",
        },
        {
          id: "etapa-3",
          title: "Validação com cinco testes no celular",
          description: "Ajustei rótulos e espaçamento para leitura em telas de 390 px.",
        },
      ],
    },
  },
  {
    id: "galeria",
    type: "gallery",
    variant: "grid",
    surface: "default",
    props: {
      eyebrow: "",
      title: "Tela final",
      imageFit: "full",
      items: [
        {
          id: "tela-exemplo-1",
          image: sampleImage("processo-testes", "Protótipo de tela final de estudo de caso (exemplo)"),
        },
      ],
    },
  },
  {
    id: "contato",
    type: "contact",
    variant: "card",
    surface: "contrast",
    props: {
      title: "Vamos conversar sobre um projeto?",
      description: "",
      cta: { label: "Falar no WhatsApp", href: "", whatsappMessage: POR_DENTRO_CONTACT_MESSAGE },
      decorativeEffect: "none",
    },
  },
];

export const POR_DENTRO_TEMPLATE: SiteTemplate = {
  id: "por-dentro-caso",
  label: "Por Dentro · Caso de projeto",
  niche: "custom",
  nicheLabel: "Piloto · Portfólio de caso único",
  description: "Um caso estático no celular com título, contexto, o que eu fiz, tela final inteira e contato.",
  goodFor: ["UX & Produto", "Design visual", "Portfólio de caso"],
  pilotFlow: "por_dentro_v1",
  layoutMode: "page",
  legacyTemplate: "landing",
  theme: themeFrom("espresso_papel", { decorativeEffectsEnabled: false, motionLevel: "off" }),
  blocks: POR_DENTRO_SAMPLE_BLOCKS,
  blankBlocks: POR_DENTRO_BLANK_BLOCKS,
};

export const SITE_PILOT_TEMPLATES: ReadonlyArray<SiteTemplate> = [POR_DENTRO_TEMPLATE];

export { SITE_ARCHETYPE_TEMPLATES };

export const SITE_GALLERY_TEMPLATES: ReadonlyArray<SiteTemplate> = [
  ...SITE_PILOT_TEMPLATES,
  ...SITE_ARCHETYPE_TEMPLATES,
  SITE_TEMPLATES[3]!,
  ...SITE_TEMPLATES.slice(0, 3),
];

export function findSiteTemplate(id: string | null | undefined): SiteTemplate | undefined {
  return (
    SITE_PILOT_TEMPLATES.find(template => template.id === id) ??
    SITE_ARCHETYPE_TEMPLATES.find(template => template.id === id) ??
    SITE_TEMPLATES.find(template => template.id === id)
  );
}

export type SiteTemplateBrand = {
  brandName?: string | null;
  handle?: string | null;
  tagline?: string | null;
  whatsappNumber?: string | null;
};

/** "Links da bio" nasce com o que a marca já tem; o que não existe não aparece. */
function personalizeBioBlocks(
  blocks: ReadonlyArray<SiteBlock>,
  brand: SiteTemplateBrand,
  pageName: string,
): SiteBlock[] {
  const rawName = (brand.brandName ?? "").trim();
  const brandName = /^(sua marca|nome da marca)$/i.test(rawName) ? "" : rawName;
  const handle = (brand.handle ?? "").trim().replace(/^@/, "");
  const instagram = /^[A-Za-z0-9._]{1,30}$/.test(handle) ? `https://instagram.com/${handle}` : "";
  const hasWhatsApp = (brand.whatsappNumber ?? "").replace(/\D/g, "").length >= 10;
  return blocks.map(block => {
    if (block.type === "hero") {
      const tagline = (brand.tagline ?? "").trim();
      return {
        ...block,
        props: {
          ...block.props,
          title: brandName || pageName,
          subtitle: tagline || block.props.subtitle,
        },
      };
    }
    if (block.type !== "offers") return block;
    return {
      ...block,
      props: {
        ...block.props,
        items: block.props.items.flatMap(item => {
          if (item.id === "link-instagram") {
            return instagram ? [{ ...item, description: `@${handle}`, ctaHref: instagram }] : [];
          }
          if (item.id === "link-whatsapp") return hasWhatsApp ? [item] : [];
          return [item];
        }),
      },
    };
  });
}

/** A new page from a template, with nothing shared with the catalogue. */
export function buildSiteTemplateDocument(
  template: SiteTemplate,
  page: {
    slug: string;
    name: string;
    updatedAt?: string;
    startMode?: SitePilotStartMode;
    /** Só "Links da bio" usa: preenche a página com a marca do espaço. */
    brand?: SiteTemplateBrand | null;
  },
): SiteDocumentV2 {
  const effectiveStartMode: SitePilotStartMode | undefined = template.pilotFlow
    ? page.startMode === "blank"
      ? "blank"
      : "sample"
    : undefined;
  const sourceBlocks =
    effectiveStartMode === "blank" && template.blankBlocks ? template.blankBlocks : template.blocks;
  const docUpdatedAt = page.updatedAt ?? new Date().toISOString();
  return normalizeSiteDocumentV2(
    structuredClone({
      slug: page.slug,
      name: page.name,
      niche: template.niche,
      templateId: template.id,
      templateRevision: 3,
      ...(template.pilotFlow && effectiveStartMode
        ? {
            pilot: {
              flow: template.pilotFlow,
              originTemplateId: template.id,
              startMode: effectiveStartMode,
              createdAt: docUpdatedAt,
            },
          }
        : {}),
      legacyTemplate: template.legacyTemplate,
      layoutMode: template.layoutMode,
      theme: template.theme,
      ...(template.projects ? { projects: [...template.projects] } : {}),
      seo: { title: page.name, description: "" },
      blocks:
        template.id === "links_bio" && page.brand
          ? personalizeBioBlocks(sourceBlocks, page.brand, page.name)
          : [...sourceBlocks],
      updatedAt: docUpdatedAt,
    }),
    page.slug,
  );
}

/** Visible blocks that still show the template's example text or picture, to warn before publishing. */
export function blocksWithSampleContent(doc: SiteDocumentV2): SiteBlock[] {
  const template = findSiteTemplate(doc.templateId);
  if (!template) return [];
  const sampleDoc = buildSiteTemplateDocument(template, { slug: doc.slug, name: doc.name });
  const sampleById = new Map(sampleDoc.blocks.map(block => [block.id, block]));
  const brandSlot = new RegExp(`^(?:${DEMO_BRAND_PATTERN.source})$`, "i");
  const fingerprint = (block: SiteBlock) => {
    const sampleProps = (sampleById.get(block.id)?.props ?? {}) as Record<string, unknown>;
    const props: Record<string, unknown> = { ...block.props };
    for (const [key, value] of Object.entries(sampleProps)) {
      if (typeof value === "string" && brandSlot.test(value)) delete props[key];
    }
    return block.type === "gallery" && block.variant === "showcase_rail"
      ? JSON.stringify({ ...props, items: [], syncedProjectsCount: undefined })
      : JSON.stringify(props);
  };
  const samples = new Map(sampleDoc.blocks.map(block => [block.id, fingerprint(block)]));
  const flagged = doc.blocks.filter(block => {
    if (block.hidden || block.type === "studio_feed") return false;
    const content = fingerprint(block);
    return content.includes(SAMPLE_IMAGES) || content.includes("(exemplo)") || samples.get(block.id) === content;
  });

  if (doc.projects?.length) {
    const projectContent = JSON.stringify(doc.projects);
    const matchesTemplateProjects =
      sampleDoc.projects?.length && JSON.stringify(sampleDoc.projects) === projectContent;
    if (projectContent.includes(SAMPLE_IMAGES) || projectContent.includes("(exemplo)") || matchesTemplateProjects) {
      const targetBlock =
        doc.blocks.find(b => !b.hidden && b.type === "gallery" && b.variant === "showcase_rail") ??
        doc.blocks.find(b => !b.hidden && b.type === "hero");
      if (targetBlock && !flagged.includes(targetBlock)) {
        flagged.unshift(targetBlock);
      }
    }
  }

  return flagged;
}

export {
  applySiteTemplateToDocument,
  applyTemplateToDocument,
  groupSitePagesByTemplate,
  withPreviewBrand,
  type ApplySiteTemplateOptions,
  type ApplySiteTemplateResult,
  type SitePageListItem,
  type SitePageTemplateGroup,
} from "./switchTemplate";
