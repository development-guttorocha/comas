import { isEffectEligible, isRefinedPage } from "./effects";
import {
  mergeGalleryItemsIntoProjects,
  mergeProjectsIntoGalleryItems,
  type SiteBlock,
  type SiteBlockType,
  type SiteContactBlock,
  type SiteContentBlock,
  type SiteCtaLink,
  type SiteDocumentV2,
  type SiteFaqBlock,
  type SiteGalleryBlock,
  type SiteHeroBlock,
  type SiteLayoutMode,
  type SiteNiche,
  type SiteOffersBlock,
  type SiteProofBlock,
  type SiteStudioFeedBlock,
  type SiteSurface,
} from "./schema";

export type BlockCategory = "abertura" | "conteudo" | "conversao" | "prova";

export const BLOCK_CATEGORY_LABELS: Record<BlockCategory, string> = {
  abertura: "Abertura",
  conteudo: "Conteúdo",
  conversao: "Ofertas e contato",
  prova: "Prova e galeria",
};

export type BlockVariantDef = {
  id: string;
  label: string;
  shortLabel?: string;
  description: string;
  refinedOnly?: boolean;
};

export type BlockFieldKind =
  | "text"
  | "textarea"
  | "media"
  | "cta"
  | "tags"
  | "select"
  | "checkbox"
  | "map_url"
  | "studio_posts"
  | "block_toggles"
  | "doc_projects"
  | "motion_level"
  | "project_select"
  | "list";

export type BlockFieldDef = {
  path: string;
  label: string;
  kind: BlockFieldKind;
  placeholder?: string;
  hint?: string;
  defaultMessage?: string;
  options?: ReadonlyArray<{ value: string; label: string }>;
  itemLabel?: string;
  itemTitlePath?: string;
  addLabel?: string;
  itemFields?: ReadonlyArray<BlockFieldDef>;
  visibleWhen?: { path: string; equals: string | boolean };
  /** Variants that expose this field in the simplified inspector. Omit to apply to all variants. */
  variants?: ReadonlyArray<string>;
  /** Per-variant copy overrides so one shared field matches the visual context. */
  variantOverrides?: Record<string, { label?: string; placeholder?: string; hint?: string }>;
  /** Placed inside "Mais opções" in the simplified editor (Rule 3-0). */
  advanced?: boolean;
  /** Media that the item cannot exist without: picked when the item is created and only replaceable. */
  required?: boolean;
  /** The link is stored as ctaLabel/ctaHref/whatsappMessage next to the other values, not as one object at `path`. */
  flatCta?: boolean;
  /** Shown only for the refined finish, the one that draws it. */
  refinedOnly?: boolean;
  /** Starting values of a new list item; the editor adds the id. */
  newItem?: Readonly<Record<string, unknown>>;
};

const EFFECT_FIELD: BlockFieldDef = {
  path: "decorativeEffect",
  label: "Detalhe decorativo / shader",
  kind: "select",
  refinedOnly: true,
  hint: "A entrada ou shader acontece uma vez, só em telas grandes. No celular o fundo fica parado.",
  options: [
    { value: "none", label: "Sem detalhe" },
    { value: "static", label: "Parado" },
    { value: "motion", label: "Com entrada suave" },
    { value: "shader", label: "Shader suave (desktop)" },
  ],
};

/** Fields that make a difference on this page: the panel hides what the current look would ignore. */
export function fieldsForDocument(
  type: SiteBlockType,
  doc: Pick<SiteDocumentV2, "theme" | "layoutMode" | "niche">,
): ReadonlyArray<BlockFieldDef> {
  const refined = isRefinedPage(doc);
  const isLinksList = doc.layoutMode === "links" && (type === "offers" || type === "proof" || type === "gallery");
  const applies = (field: BlockFieldDef) => refined || !field.refinedOnly;
  return BLOCK_REGISTRY[type].fields
    .filter(field => applies(field))
    .filter(field => field.path !== "decorativeEffect" || (doc.theme.decorativeEffectsEnabled && isEffectEligible(doc, type)))
    .filter(field => !isLinksList || (field.path !== "eyebrow" && field.path !== "title"))
    .map(field => (field.itemFields ? { ...field, itemFields: field.itemFields.filter(applies) } : field));
}

export function variantsForDocument(
  type: SiteBlockType,
  doc: Pick<SiteDocumentV2, "theme" | "layoutMode">,
): ReadonlyArray<BlockVariantDef> {
  const refined = isRefinedPage(doc);
  return BLOCK_REGISTRY[type].variants.filter(variant => refined || !variant.refinedOnly);
}

/**
 * Splits a block's fields into Simple Mode (max 5 visible controls) and "Mais opções" (`advanced: true`).
 * Follows Rule 3-0 so non-technical authors see only essential choices by default.
 */
export function splitBlockFields(
  block: SiteBlock,
  doc: Pick<SiteDocumentV2, "theme" | "layoutMode" | "niche">,
): { main: ReadonlyArray<BlockFieldDef>; advanced: ReadonlyArray<BlockFieldDef> } {
  const all = fieldsForDocument(block.type, doc);
  const main: BlockFieldDef[] = [];
  const advanced: BlockFieldDef[] = [];

  for (const field of all) {
    if (field.variants && !field.variants.includes(block.variant)) {
      continue;
    }
    const isAdv = Boolean(field.advanced);
    const filteredField = field.itemFields
      ? {
          ...field,
          itemFields: field.itemFields.filter(
            sub => !sub.variants || sub.variants.includes(block.variant),
          ),
        }
      : field;
    if (isAdv) advanced.push(filteredField);
    else main.push(filteredField);
  }

  return { main, advanced };
}

export type BlockFieldValues = Record<string, unknown>;

export function readCtaField(field: BlockFieldDef, values: BlockFieldValues): SiteCtaLink {
  const source = (field.flatCta
    ? { label: values.ctaLabel, href: values.ctaHref, whatsappMessage: values.whatsappMessage }
    : values[field.path] ?? {}) as Partial<SiteCtaLink>;
  return {
    label: source.label ?? "",
    href: source.href ?? "",
    ...(source.whatsappMessage !== undefined ? { whatsappMessage: source.whatsappMessage } : {}),
  };
}

export function ctaFieldPatch(field: BlockFieldDef, cta: SiteCtaLink): BlockFieldValues {
  return field.flatCta
    ? { ctaLabel: cta.label, ctaHref: cta.href, whatsappMessage: cta.whatsappMessage }
    : { [field.path]: cta };
}

export type BlockCreateContext = {
  pageName?: string;
  layoutMode?: SiteLayoutMode;
  niche?: SiteNiche;
};

export type BlockDefinition<T extends SiteBlock = SiteBlock> = {
  type: T["type"];
  label: string;
  shortLabel: string;
  description: string;
  category: BlockCategory;
  maxInstances?: number;
  defaultVariant: T["variant"];
  defaultSurface: SiteSurface;
  variants: ReadonlyArray<BlockVariantDef>;
  fields: ReadonlyArray<BlockFieldDef>;
  createDefault: (ctx?: BlockCreateContext) => T;
  summarize: (block: T) => string;
};

let localIdSeq = 0;

function makeId(prefix: string): string {
  localIdSeq += 1;
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${localIdSeq.toString(36)}`;
}

export const BLOCK_CATALOG_ORDER: ReadonlyArray<SiteBlockType> = [
  "hero",
  "content",
  "offers",
  "gallery",
  "proof",
  "faq",
  "studio_feed",
  "contact",
];

export const BLOCK_REGISTRY: { [K in SiteBlockType]: BlockDefinition<Extract<SiteBlock, { type: K }>> } = {
  hero: {
    type: "hero",
    label: "Capa",
    shortLabel: "Capa",
    description: "Abertura principal da página com título, resumo, foto e botão de ação.",
    category: "abertura",
    maxInstances: 1,
    defaultVariant: "split",
    defaultSurface: "default",
    variants: [
      {
        id: "split",
        label: "Texto + foto ao lado",
        shortLabel: "Split clássico",
        description: "Apresentação em duas colunas no computador e texto primeiro no celular.",
      },
      {
        id: "editorial",
        label: "Editorial centralizada",
        shortLabel: "Centralizada",
        description: "Chamada centralizada com imagem em destaque abaixo dos botões.",
      },
      {
        id: "cinema",
        label: "Capa Cinema (tela cheia)",
        shortLabel: "Cinema",
        description: "Foto cheia com barra superior integrada, título monumental e barra de passos.",
        refinedOnly: true,
      },
      {
        id: "split_warm",
        label: "Split acolhedor (arco)",
        shortLabel: "Split arco",
        description: "Texto acolhedor à esquerda com credencial e retrato em arco à direita.",
        refinedOnly: true,
      },
      {
        id: "split_card",
        label: "Split com cartão na foto",
        shortLabel: "Split cartão",
        description: "Chamada editorial à esquerda e foto com cartão de destaque ancorado na base.",
        refinedOnly: true,
      },
      {
        id: "editorial_fan",
        label: "Capa editorial com leque",
        shortLabel: "Leque editorial",
        description: "Nome monumental no topo com leque interativo dos projetos da coleção.",
        refinedOnly: true,
      },
    ],
    fields: [
      {
        path: "eyebrow",
        label: "Selo acima do título",
        kind: "text",
        placeholder: "Ex.: Mentoria & cursos",
        variantOverrides: {
          editorial_fan: { label: "Profissão ou área", placeholder: "Ex.: Design gráfico" },
        },
      },
      { path: "brandLabel", label: "Nome no topo", kind: "text", placeholder: "Ex.: SOLARA", variants: ["cinema"], refinedOnly: true },
      { path: "megaWord", label: "Palavra monumental na base", kind: "text", placeholder: "Ex.: SOLARA", variants: ["cinema"], refinedOnly: true },
      {
        path: "credential",
        label: "Registro ou credencial (opcional)",
        kind: "text",
        placeholder: "Ex.: CRP 06/123456 · Psicóloga Clínica",
      },
      {
        path: "title",
        label: "Título principal",
        kind: "textarea",
        hint: "Use _palavra_ para destacar em itálico editorial.",
        placeholder: "Título direto para quem chega à página",
        variantOverrides: {
          editorial_fan: { label: "Nome em destaque", hint: "Aparece em tamanho grande acima do leque de projetos.", placeholder: "Ex.: Estúdio Forma" },
        },
      },
      {
        path: "subtitle",
        label: "Texto de apoio",
        kind: "textarea",
        placeholder: "Explique em uma ou duas frases o que você resolve.",
        variantOverrides: {
          editorial_fan: { label: "Localização (opcional)", hint: "Mostrada ao lado da profissão no cabeçalho.", placeholder: "Ex.: São Paulo, BR" },
        },
      },
      { path: "image", label: "Imagem da capa", kind: "media", variants: ["split", "editorial", "cinema", "split_warm", "split_card"] },
      {
        path: "primaryCta",
        label: "Botão principal",
        kind: "cta",
        defaultMessage: "Olá! Vim pelo site e gostaria de mais informações.",
        variantOverrides: {
          editorial_fan: { label: "Botão de contato no topo" },
        },
      },
      {
        path: "__heroToggles",
        label: "Ligar ou desligar peças",
        kind: "block_toggles",
        variants: ["split", "editorial", "cinema", "split_warm", "split_card"],
        refinedOnly: true,
      },
      {
        path: "secondaryCta",
        label: "Botão secundário (opcional)",
        kind: "cta",
        defaultMessage: "Olá! Vim pelo site e gostaria de falar no WhatsApp.",
      },
      {
        path: "__projects",
        label: "Projetos do portfólio (capa e exposição)",
        kind: "doc_projects",
        variants: ["editorial_fan"],
        refinedOnly: true,
      },
      {
        path: "__motionLevel",
        label: "Movimento da página",
        kind: "motion_level",
        variants: ["editorial_fan"],
        refinedOnly: true,
      },
      {
        ...EFFECT_FIELD,
        variants: ["split", "editorial", "cinema", "split_warm", "split_card"],
      },
    ],
    createDefault: (ctx): SiteHeroBlock => ({
      id: makeId("hero"),
      type: "hero",
      variant: ctx?.layoutMode === "links" ? "editorial" : "split",
      surface: "default",
      props: {
        eyebrow: "Apresentação",
        title: ctx?.pageName ? `${ctx.pageName}` : "Uma apresentação clara _do seu trabalho_",
        subtitle: "Conte em poucas linhas quem você atende e o primeiro passo para conversar.",
        primaryCta: {
          label: "Falar no WhatsApp",
          href: "",
          whatsappMessage: "Olá! Vim pelo site e gostaria de mais informações.",
        },
        secondaryCta: {
          label: "Ver serviços",
          href: "#ofertas",
        },
      },
    }),
    summarize: block => block.props.title || block.props.eyebrow || "Capa da página",
  },

  content: {
    type: "content",
    label: "Conteúdo e método",
    shortLabel: "Conteúdo",
    description: "Texto editorial, passos numerados de atendimento e selos de destaque.",
    category: "conteudo",
    defaultVariant: "reading",
    defaultSurface: "default",
    variants: [
      {
        id: "reading",
        label: "Coluna de leitura",
        shortLabel: "Leitura",
        description: "Foco total no texto, passos e selos em coluna confortável.",
      },
      {
        id: "split",
        label: "Texto e imagem lado a lado",
        shortLabel: "Lado a lado",
        description: "Combina explicação e retrato ou foto de ambiente em duas colunas.",
      },
      {
        id: "collage",
        label: "Colagem editorial",
        shortLabel: "Colagem",
        description: "Texto centralizado com marca d'água sutil e minifotos ao redor.",
        refinedOnly: true,
      },
      {
        id: "bento",
        label: "Mosaico Bento",
        shortLabel: "Mosaico Bento",
        description: "Grade assimétrica de 3 a 4 cartões para método ou passos.",
        refinedOnly: true,
      },
      {
        id: "manifesto",
        label: "Manifesto com foto em linha",
        shortLabel: "Manifesto",
        description: "Texto em destaque que revela com a rolagem, palavras em itálico e retrato no meio da frase.",
        refinedOnly: true,
      },
      {
        id: "process_stack",
        label: "Pilha de processo",
        shortLabel: "Pilha processo",
        description: "Etapas em folhas empilhadas vinculadas a um projeto do portfólio.",
        refinedOnly: true,
      },
    ],
    fields: [
      { path: "eyebrow", label: "Selo da seção", kind: "text", placeholder: "Ex.: Como funciona" },
      {
        path: "projectId",
        label: "Projeto relacionado (opcional)",
        kind: "project_select",
        variants: ["process_stack"],
        refinedOnly: true,
        hint: "Se o título ficar vazio, exibe automaticamente \"Bastidores de <Projeto>\".",
      },
      {
        path: "title",
        label: "Título",
        kind: "textarea",
        hint: "Use _palavra_ para itálico.",
        placeholder: "Como o trabalho acontece na prática",
        variants: ["reading", "split", "bento", "process_stack"],
        variantOverrides: {
          process_stack: { label: "Título da seção (opcional)", placeholder: "Automático pelo projeto escolhido" },
        },
      },
      {
        path: "subtitle",
        label: "Subtítulo da seção",
        kind: "textarea",
        placeholder: "Resumo curto alinhado ao lado do título",
        variants: ["bento"],
        refinedOnly: true,
      },
      {
        path: "body",
        label: "Texto principal",
        kind: "textarea",
        placeholder: "Conte a abordagem, o método ou sua história.",
        variants: ["reading", "split", "collage", "bento", "manifesto", "process_stack"],
        variantOverrides: {
          bento: {
            label: "Texto principal (opcional)",
          },
          process_stack: {
            label: "Texto principal (opcional)",
          },
          manifesto: {
            hint: "Use _palavra_ para destacar em rosa/itálico. Opcional: digite [foto] onde o retrato deve aparecer.",
          },
        },
      },
      {
        path: "image",
        label: "Imagem de apoio (opcional)",
        kind: "media",
        hint: "Aparece na variante Texto e imagem lado a lado.",
        variants: ["split", "manifesto"],
        variantOverrides: {
          manifesto: {
            label: "Retrato em linha (opcional)",
            hint: "Aparece no meio da frase do manifesto.",
          },
        },
      },
      {
        path: "collageImages",
        label: "Minifotos ao redor",
        kind: "list",
        itemLabel: "Minifoto",
        itemTitlePath: "caption",
        addLabel: "Adicionar minifoto",
        variants: ["collage"],
        refinedOnly: true,
        itemFields: [
          { path: "image", label: "Imagem", kind: "media", required: true },
          { path: "caption", label: "Legenda curta", kind: "text", placeholder: "Ex.: Sala de atendimento" },
        ],
      },
      {
        path: "cta",
        label: "Botão da seção (opcional)",
        kind: "cta",
        variants: ["collage"],
        refinedOnly: true,
        defaultMessage: "Olá! Vim pelo site e gostaria de saber mais.",
      },
      {
        path: "__contentToggles",
        label: "Ligar ou desligar peças",
        kind: "block_toggles",
        variants: ["collage"],
        refinedOnly: true,
      },
      {
        path: "badges",
        label: "Selos e destaques",
        kind: "tags",
        hint: "Um por linha. Ex.: Atendimento presencial.",
        variants: ["reading", "split", "manifesto"],
      },
      {
        path: "steps",
        label: "Etapas ou cartões",
        kind: "list",
        itemLabel: "Cartão",
        itemTitlePath: "title",
        addLabel: "Adicionar item",
        variants: ["reading", "split", "bento", "process_stack"],
        newItem: { tag: "", title: "", description: "" },
        itemFields: [
          { path: "tag", label: "Etiqueta (opcional)", kind: "text", placeholder: "Ex.: 01 · Primeira conversa", variants: ["bento"], refinedOnly: true },
          { path: "title", label: "Título", kind: "text", placeholder: "Ex.: Acolhimento inicial" },
          { path: "description", label: "Explicação curta", kind: "textarea", placeholder: "O que acontece nesta etapa" },
          { path: "image", label: "Imagem da etapa (opcional)", kind: "media", variants: ["process_stack"], refinedOnly: true },
          {
            path: "span",
            label: "Tamanho no mosaico",
            kind: "select",
            variants: ["bento"],
            refinedOnly: true,
            options: [
              { value: "normal", label: "Padrão (1 coluna)" },
              { value: "wide", label: "Destaque largo (2 colunas)" },
            ],
          },
        ],
      },
      {
        path: "frameless",
        label: "Cartões sem borda nem caixa",
        kind: "checkbox",
        variants: ["bento"],
        refinedOnly: true,
      },
    ],
    createDefault: (): SiteContentBlock => ({
      id: makeId("content"),
      type: "content",
      variant: "reading",
      surface: "default",
      props: {
        eyebrow: "Como funciona",
        title: "Um caminho claro _do primeiro contato à prática_",
        body: "Explique sua forma de trabalhar em linguagem simples, sem termos complicados.",
        badges: ["Atendimento personalizado", "Acompanhamento próximo"],
        steps: [
          { id: makeId("step"), title: "Conversa inicial", description: "Alinhamento do objetivo e formato ideal." },
          { id: makeId("step"), title: "Plano sob medida", description: "Cronograma claro para cada etapa." },
        ],
      },
    }),
    summarize: block => block.props.title || block.props.eyebrow || "Texto e método",
  },

  offers: {
    type: "offers",
    label: "Ofertas e serviços",
    shortLabel: "Ofertas",
    description: "Lista ou cartões de cursos, serviços, atendimentos e links com botão direto.",
    category: "conversao",
    defaultVariant: "cards",
    defaultSurface: "default",
    variants: [
      {
        id: "cards",
        label: "Cartões em grade",
        shortLabel: "Cartões",
        description: "Destaca nome, imagem opcional, preço e botão em cartões visuais.",
      },
      {
        id: "list",
        label: "Lista comparativa",
        shortLabel: "Lista",
        description: "Linhas organizadas para comparar serviços, horários ou links.",
      },
      {
        id: "showcase",
        label: "Vitrine limpa",
        shortLabel: "Vitrine limpa",
        description: "Grade fotográfica sem caixote nem botões repetidos, com 1 chamada única.",
        refinedOnly: true,
      },
      {
        id: "accordion_list",
        label: "Lista expansível com prévia",
        shortLabel: "Lista expansível",
        description: "Linhas numeradas que abrem descrição e imagem no clique, com prévia no computador.",
        refinedOnly: true,
      },
    ],
    fields: [
      { path: "eyebrow", label: "Selo da seção", kind: "text", placeholder: "Ex.: Serviços e turmas" },
      { path: "title", label: "Título da seção", kind: "text", placeholder: "Como podemos trabalhar juntos" },
      { path: "subtitle", label: "Subtítulo da seção", kind: "textarea", placeholder: "Texto curto de apoio", variants: ["showcase", "accordion_list"], refinedOnly: true },
      {
        path: "items",
        label: "Itens da lista",
        kind: "list",
        itemLabel: "Oferta",
        itemTitlePath: "title",
        addLabel: "Adicionar oferta ou serviço",
        newItem: { title: "", description: "", ctaLabel: "Saber mais", ctaHref: "", whatsappMessage: "" },
        itemFields: [
          { path: "title", label: "Nome", kind: "text", placeholder: "Nome do serviço, curso ou link" },
          { path: "description", label: "Descrição curta", kind: "textarea", placeholder: "Para quem é e o que inclui" },
          {
            path: "tags",
            label: "Formato, data e duração (opcional)",
            kind: "tags",
            hint: "Um por linha. Ex.: Online.",
            refinedOnly: true,
            variants: ["cards", "list", "accordion_list"],
          },
          { path: "badge", label: "Selo (opcional)", kind: "text", placeholder: "Ex.: Mais procurado" },
          { path: "price", label: "Valor (opcional)", kind: "text", placeholder: "Ex.: R$ 280 / mês", variants: ["cards", "list", "accordion_list"] },
          { path: "image", label: "Imagem (opcional)", kind: "media", hint: "Aparece em Cartões em grade, Vitrine limpa e Lista expansível.", variants: ["cards", "showcase", "accordion_list"] },
          {
            path: "cta",
            label: "Botão da oferta",
            kind: "cta",
            flatCta: true,
            variants: ["cards", "list", "accordion_list"],
            defaultMessage: "Olá! Gostaria de saber mais sobre este atendimento.",
          },
          { path: "featured", label: "Destacar este item", kind: "checkbox", variants: ["cards", "list"] },
        ],
      },
      {
        path: "footerCta",
        label: "Botão único da vitrine (opcional)",
        kind: "cta",
        variants: ["showcase"],
        refinedOnly: true,
        defaultMessage: "Olá! Vim pelo site e gostaria de mais informações.",
      },
      {
        path: "frameless",
        label: "Vitrine limpa (sem borda nos itens)",
        kind: "checkbox",
        variants: ["cards", "showcase"],
        refinedOnly: true,
      },
    ],
    createDefault: (ctx): SiteOffersBlock => ({
      id: makeId("offers"),
      type: "offers",
      variant: ctx?.layoutMode === "links" ? "list" : "cards",
      surface: "default",
      props: {
        eyebrow: "Ofertas",
        title: "Opções para começar agora",
        items: [
          {
            id: makeId("offer"),
            title: "Atendimento ou turma principal",
            badge: "Destaque",
            description: "Apresente o que está incluído e como funciona a inscrição ou agenda.",
            ctaLabel: "Saber mais",
            ctaHref: "",
            whatsappMessage: "Olá! Gostaria de saber mais sobre Atendimento ou turma principal.",
            featured: true,
          },
        ],
      },
    }),
    summarize: block => `${block.props.items.length} ${block.props.items.length === 1 ? "item" : "itens"}`,
  },

  proof: {
    type: "proof",
    label: "Depoimentos e provas",
    shortLabel: "Prova",
    description: "Citações autorizadas de alunos, clientes ou pacientes com nome e contexto.",
    category: "prova",
    defaultVariant: "grid",
    defaultSurface: "soft",
    variants: [
      {
        id: "grid",
        label: "Grade de depoimentos",
        shortLabel: "Grade",
        description: "Exibe os relatos em colunas equilibradas.",
      },
      {
        id: "featured",
        label: "Destaque + lista",
        shortLabel: "Destaque",
        description: "Primeiro relato em tamanho editorial maior seguido dos demais.",
      },
    ],
    fields: [
      { path: "eyebrow", label: "Selo da seção", kind: "text", placeholder: "Ex.: Histórias reais" },
      { path: "title", label: "Título da seção", kind: "text", placeholder: "Quem já passou por aqui" },
      {
        path: "items",
        label: "Depoimentos",
        kind: "list",
        itemLabel: "Depoimento",
        itemTitlePath: "author",
        addLabel: "Adicionar depoimento",
        newItem: { quote: "", author: "" },
        itemFields: [
          { path: "quote", label: "Relato", kind: "textarea", placeholder: "O que a pessoa contou com autorização" },
          { path: "author", label: "Nome", kind: "text", placeholder: "Nome ou iniciais" },
          { path: "credential", label: "Contexto ou resultado", kind: "text", placeholder: "Ex.: Aluna da turma 2026" },
        ],
      },
      { path: "frameless", label: "Visual limpo (sem divisórias)", kind: "checkbox", refinedOnly: true },
    ],
    createDefault: (): SiteProofBlock => ({
      id: makeId("proof"),
      type: "proof",
      variant: "grid",
      surface: "soft",
      props: {
        eyebrow: "Depoimentos",
        title: "Experiências reais",
        items: [
          {
            id: makeId("proof-item"),
            quote: "Escreva aqui um relato real, com a autorização de quem o deu.",
            author: "Nome de quem deu o relato",
            credential: "Serviço ou período",
          },
        ],
      },
    }),
    summarize: block => `${block.props.items.length} ${block.props.items.length === 1 ? "relato" : "relatos"}`,
  },

  gallery: {
    type: "gallery",
    label: "Galeria visual",
    shortLabel: "Galeria",
    description: "Mostra resultados, trabalhos autorizados, espaço físico ou pares Antes e Depois.",
    category: "prova",
    defaultVariant: "grid",
    defaultSurface: "default",
    variants: [
      {
        id: "grid",
        label: "Grade uniforme",
        shortLabel: "Grade",
        description: "Fotos alinhadas com legendas curtas e leitura limpa.",
      },
      {
        id: "featured",
        label: "Foto principal + grade",
        shortLabel: "Destaque",
        description: "Abre com uma imagem grande de destaque seguida das demais.",
      },
      {
        id: "compare",
        label: "Antes e Depois (arrastável)",
        shortLabel: "Antes/Depois",
        description: "Comparador interativo com divisor arrastável por toque, mouse e teclado.",
        refinedOnly: true,
      },
      {
        id: "showcase_rail",
        label: "Exposição em trilho",
        shortLabel: "Exposição",
        description: "Mostra os projetos da coleção com disco, livro, tríptico ou imagem e ficha completa.",
        refinedOnly: true,
      },
    ],
    fields: [
      { path: "eyebrow", label: "Selo da seção", kind: "text", placeholder: "Ex.: Portfólio" },
      { path: "title", label: "Título da galeria", kind: "text", placeholder: "Resultados e ambiente" },
      { path: "subtitle", label: "Subtítulo da galeria", kind: "textarea", placeholder: "Explique como comparar as imagens", variants: ["compare"], refinedOnly: true },
      {
        path: "__projects",
        label: "Projetos do portfólio (capa e exposição)",
        kind: "doc_projects",
        variants: ["showcase_rail"],
        refinedOnly: true,
      },
      {
        path: "imageFit",
        label: "Enquadramento das fotos",
        kind: "select",
        refinedOnly: true,
        variants: ["grid", "featured"],
        options: [
          { value: "crop", label: "Preencher o quadro (pode cortar as bordas)" },
          { value: "full", label: "Mostrar a foto inteira" },
        ],
      },
      {
        path: "items",
        label: "Imagens da galeria",
        kind: "list",
        itemLabel: "Imagem",
        itemTitlePath: "caption",
        addLabel: "Adicionar imagem da Biblioteca",
        variants: ["grid", "featured", "compare"],
        itemFields: [
          { path: "image", label: "Imagem principal (ou Antes)", kind: "media", required: true },
          { path: "beforeLabel", label: "Etiqueta Antes", kind: "text", placeholder: "Ex.: Antes", variants: ["compare"], refinedOnly: true },
          { path: "pairAfterImage", label: "Imagem de comparação (Depois)", kind: "media" },
          { path: "afterLabel", label: "Etiqueta Depois", kind: "text", placeholder: "Ex.: Depois", variants: ["compare"], refinedOnly: true },
          { path: "caption", label: "Legenda curta (opcional)", kind: "text", placeholder: "Contexto da imagem" },
          { path: "pairLabel", label: "Rótulo do par (opcional)", kind: "text", placeholder: "Ex.: Antes e depois · 30 dias", variants: ["grid", "featured"] },
        ],
      },
      { path: "frameless", label: "Moldura limpa (sem borda)", kind: "checkbox", variants: ["grid", "featured", "compare"], refinedOnly: true },
    ],
    createDefault: (): SiteGalleryBlock => ({
      id: makeId("gallery"),
      type: "gallery",
      variant: "grid",
      surface: "default",
      props: {
        eyebrow: "Galeria",
        title: "Trabalhos e espaço",
        items: [],
      },
    }),
    summarize: block =>
      block.props.items.length
        ? `${block.props.items.length} ${block.props.items.length === 1 ? "foto" : "fotos"}`
        : "Sem imagens ainda",
  },

  faq: {
    type: "faq",
    label: "Perguntas frequentes",
    shortLabel: "Dúvidas",
    description: "Lista expansível com as dúvidas mais comuns antes do contato.",
    category: "conteudo",
    defaultVariant: "single",
    defaultSurface: "default",
    variants: [
      {
        id: "single",
        label: "Uma coluna",
        shortLabel: "1 coluna",
        description: "Título e perguntas empilhadas em fluxo contínuo.",
      },
      {
        id: "split",
        label: "Introdução ao lado",
        shortLabel: "2 colunas",
        description: "Título e resumo à esquerda com perguntas à direita no computador.",
      },
    ],
    fields: [
      { path: "eyebrow", label: "Selo da seção", kind: "text", placeholder: "Ex.: Dúvidas" },
      { path: "title", label: "Título", kind: "text", placeholder: "Perguntas frequentes" },
      {
        path: "intro",
        label: "Texto introdutório (opcional)",
        kind: "textarea",
        placeholder: "Resumo rápido antes das perguntas.",
      },
      {
        path: "items",
        label: "Perguntas e respostas",
        kind: "list",
        itemLabel: "Pergunta",
        itemTitlePath: "question",
        addLabel: "Adicionar pergunta",
        newItem: { question: "", answer: "" },
        itemFields: [
          { path: "question", label: "Pergunta", kind: "text", placeholder: "Como funciona o atendimento?" },
          { path: "answer", label: "Resposta", kind: "textarea", placeholder: "Resposta direta e clara." },
        ],
      },
    ],
    createDefault: (): SiteFaqBlock => ({
      id: makeId("faq"),
      type: "faq",
      variant: "single",
      surface: "default",
      props: {
        eyebrow: "Dúvidas",
        title: "Perguntas frequentes",
        items: [
          {
            id: makeId("faq-item"),
            question: "Como agendar ou tirar uma dúvida antes de começar?",
            answer: "Basta clicar no botão de WhatsApp desta página para conversar diretamente com a equipe.",
          },
        ],
      },
    }),
    summarize: block => `${block.props.items.length} ${block.props.items.length === 1 ? "pergunta" : "perguntas"}`,
  },

  studio_feed: {
    type: "studio_feed",
    label: "Posts do Estúdio",
    shortLabel: "Posts",
    description: "Exibe publicações exportadas do Estúdio automaticamente ou por escolha manual.",
    category: "prova",
    defaultVariant: "cards",
    defaultSurface: "default",
    variants: [
      {
        id: "cards",
        label: "Grade com capas",
        shortLabel: "Grade",
        description: "Cartões verticais com capa e título de cada post.",
      },
      {
        id: "list",
        label: "Lista compacta",
        shortLabel: "Lista",
        description: "Miniatura ao lado do título e legenda resumida.",
      },
    ],
    fields: [
      { path: "eyebrow", label: "Selo da seção", kind: "text", placeholder: "Ex.: Do estúdio" },
      { path: "title", label: "Título", kind: "text", placeholder: "Conteúdos recentes" },
      {
        path: "mode",
        label: "Como escolher os posts",
        kind: "select",
        options: [
          { value: "auto", label: "Automático (últimos exportados)" },
          { value: "manual", label: "Seleção manual (escolher e ordenar)" },
        ],
      },
      {
        path: "pinnedPostIds",
        label: "Posts selecionados",
        kind: "studio_posts",
        visibleWhen: { path: "mode", equals: "manual" },
      },
      {
        path: "limit",
        label: "Quantidade máxima exibida",
        kind: "select",
        options: [1, 2, 3, 4, 5, 6, 7, 8].map(count => ({
          value: String(count),
          label: count === 1 ? "1 post" : `${count} posts`,
        })),
      },
      { path: "linkLabel", label: "Texto do link externo (opcional)", kind: "text", placeholder: "Ver no Instagram" },
      { path: "linkHref", label: "Endereço do link (opcional)", kind: "text", placeholder: "https://instagram.com/..." },
    ],
    createDefault: (ctx): SiteStudioFeedBlock => ({
      id: makeId("studio-feed"),
      type: "studio_feed",
      variant: ctx?.layoutMode === "links" ? "list" : "cards",
      surface: "default",
      props: {
        eyebrow: "Do Estúdio",
        title: "Publicações recentes",
        mode: "auto",
        pinnedPostIds: [],
        limit: 4,
      },
    }),
    summarize: block =>
      block.props.mode === "manual"
        ? `Manual (${block.props.pinnedPostIds.length})`
        : `Automático (${block.props.limit})`,
  },

  contact: {
    type: "contact",
    label: "Contato e localização",
    shortLabel: "Contato",
    description: "Chamada final para conversa com horários, endereço e link seguro do Google Maps.",
    category: "conversao",
    defaultVariant: "banner",
    defaultSurface: "contrast",
    variants: [
      {
        id: "banner",
        label: "Faixa de chamada",
        shortLabel: "Faixa",
        description: "Chamada ampla com título forte e botão em destaque.",
      },
      {
        id: "card",
        label: "Cartão com atendimento",
        shortLabel: "Cartão",
        description: "Reúne botão, endereço, horários e link de mapa em duas colunas.",
      },
      {
        id: "poster",
        label: "Cartaz tipográfico",
        shortLabel: "Cartaz",
        description: "Chamada grande em destaque com link magnético e acesso direto ao topo.",
        refinedOnly: true,
      },
    ],
    fields: [
      { path: "eyebrow", label: "Selo (opcional)", kind: "text", placeholder: "Ex.: Agendamento" },
      { path: "title", label: "Título da chamada", kind: "textarea", placeholder: "Vamos conversar sobre o próximo passo?" },
      { path: "description", label: "Texto de apoio (opcional)", kind: "textarea", placeholder: "Explique como funciona o atendimento presencial ou online." },
      {
        path: "cta",
        label: "Botão de contato",
        kind: "cta",
        defaultMessage: "Olá! Vim pelo site e gostaria de falar no WhatsApp.",
      },
      {
        path: "secondaryCta",
        label: "Segundo botão (opcional)",
        kind: "cta",
        defaultMessage: "Olá! Vim pelo site e gostaria de falar no WhatsApp.",
      },
      { path: "address", label: "Endereço (opcional)", kind: "text", placeholder: "Rua, bairro e cidade ou atendimento online" },
      { path: "hours", label: "Horários (opcional)", kind: "text", placeholder: "Seg a Sex · 9h às 18h" },
      {
        path: "mapUrl",
        label: "Link do Google Maps (opcional)",
        kind: "map_url",
        placeholder: "https://maps.app.goo.gl/...",
        hint: "Aceita apenas links oficiais do Google Maps (https://).",
      },
      {
        ...EFFECT_FIELD,
        variants: ["banner", "card"],
      },
    ],
    createDefault: (): SiteContactBlock => ({
      id: makeId("contact"),
      type: "contact",
      variant: "banner",
      surface: "contrast",
      props: {
        eyebrow: "Contato",
        title: "Pronto para conversar?",
        description: "Envie uma mensagem para tirar dúvidas ou combinar o melhor horário.",
        cta: {
          label: "Falar no WhatsApp",
          href: "",
          whatsappMessage: "Olá! Vim pelo site e gostaria de falar no WhatsApp.",
        },
      },
    }),
    summarize: block => block.props.title || block.props.address || "Contato final",
  },
};

export function createBlockByType(type: SiteBlockType, ctx?: BlockCreateContext): SiteBlock {
  return BLOCK_REGISTRY[type].createDefault(ctx);
}

export function canAddBlockType(doc: SiteDocumentV2, type: SiteBlockType): boolean {
  const max = BLOCK_REGISTRY[type].maxInstances;
  if (!max) return true;
  const count = doc.blocks.filter(block => block.type === type).length;
  return count < max;
}

export function canDuplicateBlock(doc: SiteDocumentV2, blockId: string): boolean {
  const found = doc.blocks.find(b => b.id === blockId);
  if (!found) return false;
  return canAddBlockType(doc, found.type);
}

export function canRemoveBlock(doc: SiteDocumentV2, blockId: string): boolean {
  if (doc.blocks.length <= 1) return false;
  const target = doc.blocks.find(b => b.id === blockId);
  if (!target) return false;
  if (target.type === "hero") {
    const heroCount = doc.blocks.filter(b => b.type === "hero").length;
    if (heroCount <= 1) return false;
  }
  return true;
}

function cloneWithFreshIds(block: SiteBlock): SiteBlock {
  const base = JSON.parse(JSON.stringify(block)) as SiteBlock;
  base.id = makeId(base.type);
  if (base.type === "content" && Array.isArray(base.props.steps)) {
    base.props.steps = base.props.steps.map(s => ({ ...s, id: makeId("step") }));
  } else if (base.type === "offers") {
    base.props.items = base.props.items.map(item => ({ ...item, id: makeId("offer") }));
  } else if (base.type === "proof") {
    base.props.items = base.props.items.map(item => ({ ...item, id: makeId("proof-item") }));
  } else if (base.type === "gallery") {
    if (base.variant === "showcase_rail") {
      base.props.items = [];
      delete base.props.syncedProjectsCount;
    } else {
      base.props.items = base.props.items.map(item => ({ ...item, id: makeId("gallery-item") }));
    }
  } else if (base.type === "faq") {
    base.props.items = base.props.items.map(item => ({ ...item, id: makeId("faq-item") }));
  }
  return base;
}

export function insertBlock(
  doc: SiteDocumentV2,
  type: SiteBlockType,
  options?: { afterBlockId?: string | null; ctx?: BlockCreateContext },
): { doc: SiteDocumentV2; block: SiteBlock; inserted: boolean } {
  if (!canAddBlockType(doc, type)) {
    const existing = doc.blocks.find(b => b.type === type) ?? doc.blocks[0]!;
    return { doc, block: existing, inserted: false };
  }

  const block = createBlockByType(type, {
    pageName: doc.name,
    layoutMode: doc.layoutMode,
    niche: doc.niche,
    ...options?.ctx,
  });

  const nextBlocks = [...doc.blocks];
  const afterId = options?.afterBlockId;
  if (afterId) {
    const idx = nextBlocks.findIndex(b => b.id === afterId);
    if (idx >= 0) {
      nextBlocks.splice(idx + 1, 0, block);
    } else {
      nextBlocks.push(block);
    }
  } else if (type === "contact") {
    nextBlocks.push(block);
  } else {
    const lastIdx = nextBlocks.length - 1;
    if (lastIdx >= 0 && nextBlocks[lastIdx]!.type === "contact") {
      nextBlocks.splice(lastIdx, 0, block);
    } else {
      nextBlocks.push(block);
    }
  }

  return { doc: { ...doc, blocks: nextBlocks }, block, inserted: true };
}

/** The cover opens the page: once it is first, no other block goes above it. */
export function canMoveBlock(doc: SiteDocumentV2, fromIndex: number, toIndex: number): boolean {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return false;
  if (fromIndex >= doc.blocks.length || toIndex >= doc.blocks.length) return false;
  return !(doc.blocks[0]?.type === "hero" && (fromIndex === 0 || toIndex === 0));
}

export function moveBlock(doc: SiteDocumentV2, fromIndex: number, toIndex: number): SiteDocumentV2 {
  if (!canMoveBlock(doc, fromIndex, toIndex)) return doc;
  const nextBlocks = [...doc.blocks];
  const [moved] = nextBlocks.splice(fromIndex, 1);
  if (!moved) return doc;
  nextBlocks.splice(toIndex, 0, moved);
  return { ...doc, blocks: nextBlocks };
}

export function moveBlockById(
  doc: SiteDocumentV2,
  blockId: string,
  direction: "up" | "down",
): SiteDocumentV2 {
  const idx = doc.blocks.findIndex(b => b.id === blockId);
  if (idx < 0) return doc;
  const target = direction === "up" ? idx - 1 : idx + 1;
  return moveBlock(doc, idx, target);
}

export function reorderBlockById(
  doc: SiteDocumentV2,
  draggedId: string,
  targetId: string,
  position: "before" | "after" = "before",
): SiteDocumentV2 {
  if (draggedId === targetId) return doc;
  const fromIndex = doc.blocks.findIndex(b => b.id === draggedId);
  const targetIndex = doc.blocks.findIndex(b => b.id === targetId);
  if (fromIndex < 0 || targetIndex < 0) return doc;
  const adjusted = targetIndex - (fromIndex < targetIndex ? 1 : 0);
  return moveBlock(doc, fromIndex, position === "after" ? adjusted + 1 : adjusted);
}

export function duplicateBlock(
  doc: SiteDocumentV2,
  blockId: string,
): { doc: SiteDocumentV2; block: SiteBlock | null } {
  const idx = doc.blocks.findIndex(b => b.id === blockId);
  if (idx < 0) return { doc, block: null };
  const source = doc.blocks[idx]!;
  if (!canAddBlockType(doc, source.type)) {
    return { doc, block: null };
  }
  const clone = cloneWithFreshIds(source);
  const nextBlocks = [...doc.blocks];
  nextBlocks.splice(idx + 1, 0, clone);
  return { doc: { ...doc, blocks: nextBlocks }, block: clone };
}

export function removeBlock(
  doc: SiteDocumentV2,
  blockId: string,
): { doc: SiteDocumentV2; removed: boolean; nextSelectedId: string | null } {
  const idx = doc.blocks.findIndex(b => b.id === blockId);
  if (idx < 0 || !canRemoveBlock(doc, blockId)) {
    return { doc, removed: false, nextSelectedId: blockId };
  }
  const nextBlocks = doc.blocks.filter(b => b.id !== blockId);
  const nextSelectedId = nextBlocks[Math.min(idx, nextBlocks.length - 1)]?.id ?? null;
  return {
    doc: { ...doc, blocks: nextBlocks },
    removed: true,
    nextSelectedId,
  };
}

export function toggleBlockHidden(doc: SiteDocumentV2, blockId: string): SiteDocumentV2 {
  return {
    ...doc,
    blocks: doc.blocks.map(block => {
      if (block.id !== blockId) return block;
      const nextHidden = !block.hidden;
      if (nextHidden) return { ...block, hidden: true };
      const rest = { ...block };
      delete rest.hidden;
      return rest;
    }),
  };
}

export function setBlockVariant(
  doc: SiteDocumentV2,
  blockId: string,
  variant: string,
): SiteDocumentV2 {
  let nextProjects = doc.projects;
  const nextBlocks = doc.blocks.map(block => {
    if (block.id !== blockId) return block;
    const def = BLOCK_REGISTRY[block.type];
    if (!def.variants.some(v => v.id === variant)) return block;
    if (block.variant === variant) return block;

    if (block.type === "gallery") {
      if (variant === "showcase_rail" && (block.props.items.length > 0 || Array.isArray(doc.projects))) {
        const converted = mergeGalleryItemsIntoProjects(
          block.props.items,
          doc.projects,
          block.props.imageFit,
        );
        nextProjects = converted.projects;
        const nextProps = {
          ...block.props,
          syncedProjectsCount: converted.syncedGalleryCount,
        };
        return {
          ...block,
          variant,
          props: nextProps,
        } as SiteBlock;
      } else if (
        block.variant === "showcase_rail" &&
        variant !== "showcase_rail"
      ) {
        const nextProps = { ...block.props };
        delete nextProps.syncedProjectsCount;
        if (Array.isArray(doc.projects)) {
          nextProps.items = mergeProjectsIntoGalleryItems(
            doc.projects,
            block.props.items,
            block.props.imageFit,
            block.props.syncedProjectsCount,
          );
        }
        return {
          ...block,
          variant,
          props: nextProps,
        } as SiteBlock;
      }
    }

    return { ...block, variant } as SiteBlock;
  });

  return {
    ...doc,
    ...(nextProjects !== undefined ? { projects: nextProjects } : {}),
    blocks: nextBlocks,
  };
}

export function cycleBlockVariant(doc: SiteDocumentV2, blockId: string): SiteDocumentV2 {
  const block = doc.blocks.find(b => b.id === blockId);
  if (!block) return doc;
  const variants = variantsForDocument(block.type, doc);
  if (variants.length <= 1) return doc;
  const currentIdx = variants.findIndex(v => v.id === block.variant);
  const nextVariant = variants[(currentIdx + 1) % variants.length]!.id;
  return setBlockVariant(doc, blockId, nextVariant);
}

export function setBlockSurface(
  doc: SiteDocumentV2,
  blockId: string,
  surface: SiteSurface,
): SiteDocumentV2 {
  return {
    ...doc,
    blocks: doc.blocks.map(block => (block.id === blockId ? { ...block, surface } : block)),
  };
}

export function setBlockAnchorId(
  doc: SiteDocumentV2,
  blockId: string,
  anchorId: string,
): SiteDocumentV2 {
  const cleaned = anchorId.trim().replace(/^#+/, "");
  return {
    ...doc,
    blocks: doc.blocks.map(block => {
      if (block.id !== blockId) return block;
      if (!cleaned) {
        const rest = { ...block };
        delete rest.anchorId;
        return rest;
      }
      return { ...block, anchorId: cleaned };
    }),
  };
}

export function summarizeBlock(block: SiteBlock): string {
  const def = BLOCK_REGISTRY[block.type] as BlockDefinition<SiteBlock>;
  return def.summarize(block);
}
