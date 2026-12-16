import { validateWhatsAppNumber } from "./whatsapp";

export type SitePageTemplate = "landing" | "links" | "course";

export type SiteOfferItem = {
  id: string;
  title: string;
  badge?: string;
  description: string;
  price?: string;
  ctaLabel: string;
  ctaHref: string;
  whatsappMessage?: string;
  featured?: boolean;
};

export type SiteTestimonialItem = {
  id: string;
  quote: string;
  author: string;
  credential?: string;
};

export type SiteFaqItem = {
  id: string;
  question: string;
  answer: string;
};

export type SitePage = {
  slug: string;
  name: string;
  template: SitePageTemplate;
  published: boolean;
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    imageUrl?: string;
    ctaLabel: string;
    ctaHref: string;
    ctaWhatsappMessage?: string;
    secondaryLabel?: string;
    secondaryHref?: string;
    secondaryWhatsappMessage?: string;
  };
  manifesto: {
    enabled: boolean;
    eyebrow: string;
    title: string;
    body: string;
    badges: string[];
  };
  offers: {
    enabled: boolean;
    eyebrow: string;
    title: string;
    items: SiteOfferItem[];
  };
  testimonials: {
    enabled: boolean;
    eyebrow: string;
    title: string;
    items: SiteTestimonialItem[];
  };
  faq: {
    enabled: boolean;
    eyebrow: string;
    title: string;
    items: SiteFaqItem[];
  };
  recentPosts: {
    enabled: boolean;
    eyebrow: string;
    title: string;
    limit: number;
  };
  contact: {
    instagramHandle: string;
    whatsappNumber?: string;
    whatsappUrl: string;
    email: string;
    footerNote: string;
  };
  seo: {
    title: string;
    description: string;
    ogImageUrl?: string;
  };
  updatedAt: string;
};

/** Titles may mark words as `_itálico_`; this returns the text without the marks (SEO, lists). */
export function plainSiteText(text: string): string {
  return text.replace(/_([^_]+)_/g, "$1");
}

export function sanitizeSiteSlug(raw: string): string {
  const cleaned = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/^-+|-+$/g, "");
  return cleaned || `pagina-${Date.now().toString(36)}`;
}

/** Public path of a page; with a workspace base ("/teste-gutto") it is the path under the platform domain. */
export function publicPathForPage(slug: string, base = ""): string {
  if (base) return slug === "home" ? base : `${base}/${slug}`;
  return slug === "home" ? "/" : `/p/${slug}`;
}

export function createStarterSitePage(
  template: SitePageTemplate,
  slug: string,
  name?: string,
  _brandWhatsApp?: string | null,
): SitePage {
  const now = new Date().toISOString();
  void _brandWhatsApp;

  if (template === "links") {
    const heroMsg = "Olá! Vim pelos links da bio e gostaria de falar no WhatsApp.";
    const offer1Msg = "Olá! Quero entrar na lista de espera da Turma de Redação.";
    const offer2Msg = "Olá! Gostaria de saber mais sobre a Mentoria Individual de Correção.";
    return {
      slug,
      name: name || "Links da Bio (@textoemciclo)",
      template: "links",
      published: false,
      hero: {
        eyebrow: "@TEXTOEMCICLO",
        title: "Professora Renata Romero",
        subtitle: "Redação para ENEM, Fuvest, Unicamp, Vunesp e UERJ. Escrita é processo, não modelo pronto.",
        ctaLabel: "Falar no WhatsApp",
        ctaHref: "",
        ctaWhatsappMessage: heroMsg,
      },
      manifesto: {
        enabled: false,
        eyebrow: "",
        title: "",
        body: "",
        badges: ["ENEM", "Fuvest", "Unicamp", "Vunesp", "UERJ"],
      },
      offers: {
        enabled: true,
        eyebrow: "ACESSO RÁPIDO",
        title: "Por onde começar",
        items: [
          {
            id: "link-1",
            title: "Lista de espera — Turma de Redação",
            badge: "Principal",
            description: "Receba prioridade e condições de abertura da próxima turma.",
            ctaLabel: "Entrar na lista",
            ctaHref: "",
            whatsappMessage: offer1Msg,
            featured: true,
          },
          {
            id: "link-2",
            title: "Mentoria Individual de Correção",
            description: "Acompanhamento semanal com devolutiva detalhada por competência.",
            ctaLabel: "Saber mais",
            ctaHref: "",
            whatsappMessage: offer2Msg,
          },
          {
            id: "link-3",
            title: "Página completa do Texto em Ciclo",
            description: "Conheça o método, depoimentos e perguntas frequentes.",
            ctaLabel: "Abrir site",
            ctaHref: "/",
          },
        ],
      },
      testimonials: { enabled: false, eyebrow: "", title: "", items: [] },
      faq: { enabled: false, eyebrow: "", title: "", items: [] },
      recentPosts: {
        enabled: true,
        eyebrow: "DO ESTÚDIO",
        title: "Conteúdos recentes",
        limit: 3,
      },
      contact: {
        instagramHandle: "@textoemciclo",
        whatsappNumber: "",
        whatsappUrl: "",
        email: "",
        footerNote: "Texto em Ciclo · Professora Renata Romero",
      },
      seo: {
        title: "Links · Texto em Ciclo (@textoemciclo)",
        description: "Cursos, mentorias e conteúdos de redação com a professora Renata Romero.",
      },
      updatedAt: now,
    };
  }

  if (template === "course") {
    const heroMsg = "Olá! Quero garantir minha vaga na Turma de Redação.";
    const offer1Msg = "Olá! Quero saber mais sobre as aulas ao vivo e gravadas da Turma de Redação.";
    const offer2Msg = "Olá! Quero saber mais sobre as correções comentadas.";
    return {
      slug,
      name: name || "Turma de Redação",
      template: "course",
      published: false,
      hero: {
        eyebrow: "MATRÍCULAS ABERTAS",
        title: "Domine a redação sem decorar _modelos engessados_",
        subtitle:
          "Aprenda a ler a coletânea, estruturar seu projeto de texto e articular repertório produtivo para qualquer banca.",
        ctaLabel: "Quero garantir minha vaga",
        ctaHref: "",
        ctaWhatsappMessage: heroMsg,
        secondaryLabel: "Ver grade do curso",
        secondaryHref: "#ofertas",
      },
      manifesto: {
        enabled: true,
        eyebrow: "PARA QUEM É",
        title: "Escrita é processo — e você pode dominá-lo com método",
        body: "Em vez de frases prontas que travam na hora da prova, você constrói autonomia real: leitura crítica dos textos motivadores, tese clara, argumentação consistente e revisão estratégica.",
        badges: ["ENEM", "Fuvest", "Unicamp", "Vunesp", "UERJ"],
      },
      offers: {
        enabled: true,
        eyebrow: "O QUE ESTÁ INCLUÍDO",
        title: "Como funciona o acompanhamento",
        items: [
          {
            id: "course-1",
            title: "Aulas ao vivo + gravadas",
            badge: "Semanal",
            description: "Encontros práticos focados em repertório, eixos temáticos e leitura de banca.",
            ctaLabel: "Falar com a equipe",
            ctaHref: "",
            whatsappMessage: offer1Msg,
            featured: true,
          },
          {
            id: "course-2",
            title: "Correções comentadas",
            badge: "Detalhadas",
            description: "Devolutiva linha a linha apontando exatamente o que ajustar para subir sua nota.",
            ctaLabel: "Falar com a equipe",
            ctaHref: "",
            whatsappMessage: offer2Msg,
          },
        ],
      },
      testimonials: {
        enabled: true,
        eyebrow: "RESULTADOS",
        title: "Quem escreveu em ciclo",
        items: [
          {
            id: "test-1",
            quote: "Parei de depender de modelo pronto e finalmente entendi como construir minha argumentação do zero.",
            author: "Aluna aprovada",
            credential: "960 no ENEM",
          },
        ],
      },
      faq: {
        enabled: true,
        eyebrow: "DÚVIDAS",
        title: "Perguntas frequentes",
        items: [
          {
            id: "faq-1",
            question: "Serve para quem tem dificuldade em começar o texto?",
            answer: "Sim. Trabalhamos desde a leitura da coletânea até o projeto de texto antes mesmo da primeira linha.",
          },
          {
            id: "faq-2",
            question: "As aulas ficam gravadas?",
            answer: "Sim, você pode assistir no seu ritmo e revisar sempre que precisar até a data da prova.",
          },
        ],
      },
      recentPosts: {
        enabled: false,
        eyebrow: "CONTEÚDOS",
        title: "Últimos posts do Estúdio",
        limit: 3,
      },
      contact: {
        instagramHandle: "@textoemciclo",
        whatsappNumber: "",
        whatsappUrl: "",
        email: "",
        footerNote: "Texto em Ciclo · Professora Renata Romero",
      },
      seo: {
        title: "Turma de Redação · Texto em Ciclo",
        description: "Aprenda a escrever com autonomia para ENEM, Fuvest, Unicamp, Vunesp e UERJ.",
      },
      updatedAt: now,
    };
  }

  // Default: Landing principal do Texto em Ciclo
  const heroSecondaryMsg = "Olá! Gostaria de falar no WhatsApp sobre o Texto em Ciclo.";
  const offer1Msg = "Olá! Quero entrar na lista de espera da Turma Texto em Ciclo.";
  const offer2Msg = "Olá! Gostaria de consultar disponibilidade para a Mentoria Individual.";
  const offer3Msg = "Olá! Gostaria de saber mais sobre o Pacote de Correções Comentadas.";
  return {
    slug,
    name: name || "Página Principal — Texto em Ciclo",
    template: "landing",
    published: false,
    hero: {
      eyebrow: "TEXTO EM CICLO · PROFESSORA RENATA ROMERO",
      title: "Escrita é _processo_, não modelo engessado.",
      subtitle:
        "Aulas, correções e mentorias de redação para vestibulandos que querem autonomia real no ENEM, Fuvest, Unicamp, Vunesp e UERJ.",
      ctaLabel: "Conhecer turmas e mentorias",
      ctaHref: "#ofertas",
      secondaryLabel: "Falar no WhatsApp",
      secondaryHref: "",
      secondaryWhatsappMessage: heroSecondaryMsg,
    },
    manifesto: {
      enabled: true,
      eyebrow: "O MÉTODO",
      title: "Tanto faz o tema quando você domina os eixos temáticos e o projeto de texto.",
      body: "No Texto em Ciclo, a redação deixa de ser um quebra-cabeça de frases decoradas. Você aprende a ler a coletânea com olhar de banca, escolher repertório produtivo e revisar seu texto com segurança — semana após semana.",
      badges: ["ENEM", "Fuvest", "Unicamp", "Vunesp", "UERJ"],
    },
    offers: {
      enabled: true,
      eyebrow: "COMO ESTUDAR COMIGO",
      title: "Cursos e mentorias",
      items: [
        {
          id: "offer-1",
          title: "Turma Texto em Ciclo",
          badge: "Mais procurada",
          description:
            "Aulas semanais, repertório comentado, oficinas de projeto de texto e correções detalhadas para chegar seguro na prova.",
          ctaLabel: "Entrar na lista de espera",
          ctaHref: "",
          whatsappMessage: offer1Msg,
          featured: true,
        },
        {
          id: "offer-2",
          title: "Mentoria Individual",
          badge: "Vagas limitadas",
          description:
            "Plano sob medida para a sua banca prioritária, diagnóstico de texto e encontros individuais de evolução.",
          ctaLabel: "Consultar disponibilidade",
          ctaHref: "",
          whatsappMessage: offer2Msg,
        },
        {
          id: "offer-3",
          title: "Pacote de Correções Comentadas",
          description:
            "Envie suas redações e receba análise criteriosa por competência com orientações práticas de reescrita.",
          ctaLabel: "Quero saber mais",
          ctaHref: "",
          whatsappMessage: offer3Msg,
        },
      ],
    },
    testimonials: {
      enabled: true,
      eyebrow: "HISTÓRIAS REAIS",
      title: "O que dizem os alunos",
      items: [
        {
          id: "t-1",
          quote:
            "As aulas da Prô Renata mudaram completamente a forma como eu enxergava a redação. Saí do bloqueio para 960 no ENEM.",
          author: "Estudante Texto em Ciclo",
          credential: "960 no ENEM",
        },
        {
          id: "t-2",
          quote:
            "Pela primeira vez entendi como adaptar meu texto para a Fuvest e para a Unicamp sem perder minha própria voz.",
          author: "Estudante Texto em Ciclo",
          credential: "Aprovação USP & Unicamp",
        },
      ],
    },
    faq: {
      enabled: true,
      eyebrow: "PERGUNTAS FREQUENTES",
      title: "Tire suas dúvidas",
      items: [
        {
          id: "f-1",
          question: "O método funciona só para o ENEM ou também para vestibulares paulistas?",
          answer:
            "Trabalhamos os fundamentos da escrita argumentativa e as particularidades de cada banca: ENEM, Fuvest, Unicamp, Vunesp e UERJ.",
        },
        {
          id: "f-2",
          question: "Preciso já escrever bem para entrar?",
          answer:
            "Não! O ciclo foi pensado justamente para acompanhar sua evolução desde a leitura da proposta até o polimento final.",
        },
      ],
    },
    recentPosts: {
      enabled: true,
      eyebrow: "DO INSTAGRAM @TEXTOEMCICLO",
      title: "Materiais e posts recentes",
      limit: 4,
    },
    contact: {
      instagramHandle: "@textoemciclo",
      whatsappNumber: "",
      whatsappUrl: "",
      email: "",
      footerNote: "Texto em Ciclo · Feito no izibizi",
    },
    seo: {
      title: "Texto em Ciclo · Redação com a Professora Renata Romero",
      description:
        "Aulas, correções e mentorias de redação para ENEM, Fuvest, Unicamp, Vunesp e UERJ. Escrita é processo, não modelo pronto.",
    },
    updatedAt: now,
  };
}

export function normalizeSitePage(raw: Partial<SitePage> | null | undefined, fallbackSlug = "home"): SitePage {
  const template: SitePageTemplate =
    raw?.template === "links" || raw?.template === "course" ? raw.template : "landing";
  const slug = raw?.slug === "home" ? "home" : sanitizeSiteSlug(raw?.slug || fallbackSlug);
  const base = createStarterSitePage(template, slug, raw?.name);
  const contact = { ...base.contact, ...(raw?.contact ?? {}) };
  if (!contact.whatsappNumber && contact.whatsappUrl) {
    const check = validateWhatsAppNumber(contact.whatsappUrl);
    if (check.valid) {
      contact.whatsappNumber = check.digits;
    }
  }

  const rawHero = raw?.hero;
  const hero: SitePage["hero"] = rawHero
    ? {
        ...base.hero,
        ...rawHero,
        ctaWhatsappMessage: rawHero.ctaWhatsappMessage,
        secondaryWhatsappMessage: rawHero.secondaryWhatsappMessage,
      }
    : base.hero;

  return {
    ...base,
    ...raw,
    slug,
    template,
    published: Boolean(raw?.published),
    hero,
    manifesto: {
      ...base.manifesto,
      ...(raw?.manifesto ?? {}),
      badges: Array.isArray(raw?.manifesto?.badges) ? raw.manifesto.badges.filter(Boolean) : base.manifesto.badges,
    },
    offers: {
      ...base.offers,
      ...(raw?.offers ?? {}),
      items: Array.isArray(raw?.offers?.items) ? raw.offers.items : base.offers.items,
    },
    testimonials: {
      ...base.testimonials,
      ...(raw?.testimonials ?? {}),
      items: Array.isArray(raw?.testimonials?.items) ? raw.testimonials.items : base.testimonials.items,
    },
    faq: {
      ...base.faq,
      ...(raw?.faq ?? {}),
      items: Array.isArray(raw?.faq?.items) ? raw.faq.items : base.faq.items,
    },
    recentPosts: {
      ...base.recentPosts,
      ...(raw?.recentPosts ?? {}),
      limit: Math.min(8, Math.max(1, Number(raw?.recentPosts?.limit ?? base.recentPosts.limit) || 4)),
    },
    contact,
    seo: { ...base.seo, ...(raw?.seo ?? {}) },
    updatedAt: typeof raw?.updatedAt === "string" ? raw.updatedAt : base.updatedAt,
  };
}
