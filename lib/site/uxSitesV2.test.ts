import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import SitePageView from "@/components/site/SitePageView";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import { createHistory, pushHistory, undoHistory } from "./history";
import { projectV2ToV1Page } from "./migrate";
import { createStarterSitePage } from "./model";
import {
  normalizeSiteDocumentV2,
  stableDocumentFingerprint,
  type SiteDocumentV2,
} from "./schema";
import {
  applySiteTemplateToDocument,
  applyTemplateToDocument,
  groupSitePagesByTemplate,
  withPreviewBrand,
} from "./switchTemplate";
import {
  buildSiteTemplateDocument,
  findSiteTemplate,
  SITE_ARCHETYPE_TEMPLATES,
  SITE_GALLERY_TEMPLATES,
  SITE_TEMPLATES,
} from "./templates";

function renderView(doc: SiteDocumentV2, options?: { thumbnail?: boolean; maxBlocks?: number }) {
  return renderToStaticMarkup(
    createElement(SitePageView, {
      page: projectV2ToV1Page(doc, true),
      doc,
      theme: { ...DEFAULT_SOCIAL_THEME, whatsappNumber: "5511999998888" },
      recentPosts: [
        { id: "p1", title: "Post do Estúdio", caption: "Legenda", instagramPermalink: "" },
      ],
      ...(options?.thumbnail ? { thumbnail: true } : {}),
      ...(options?.maxBlocks !== undefined ? { maxBlocks: options.maxBlocks } : {}),
    }),
  );
}

test("applySiteTemplateToDocument preserves content, photos, offers, FAQ, WhatsApp, SEO and hides extras without mutating published", () => {
  assert.equal(applyTemplateToDocument, applySiteTemplateToDocument);

  const eduTemplate = findSiteTemplate("educacao_mentorias")!;
  const atelierTemplate = findSiteTemplate("atelier-full-bleed")!;
  const clinicaTemplate = findSiteTemplate("clinica-serena")!;
  const linksTemplate = findSiteTemplate("links_bio")!;

  const source = buildSiteTemplateDocument(eduTemplate, {
    slug: "minha-pagina",
    name: "Estúdio Clara",
    updatedAt: "2026-12-16T10:00:00.000Z",
  });
  source.theme.finish = undefined; // Simula página antiga sem acabamento novo
  source.contact = {
    instagramHandle: "@estudioclara",
    whatsappNumber: "(11) 98888-7777",
    whatsappUrl: "https://wa.me/5511988887777",
    email: "clara@izibizi.app",
    footerNote: "Estúdio Clara · São Paulo",
  };
  source.seo = {
    title: "SEO Clara",
    description: "Descrição personalizada para o Google",
    ogImageUrl: "/site-modelos/atelier-capa.svg",
  };
  source.header = {
    ctaLabel: "Falar agora",
    ctaHref: "#contato",
  };
  source.floatingWhatsApp = {
    enabled: true,
    message: "Olá pelo botão flutuante!",
  };

  // Customizar hero (inclusive mobileUrl e focalPoint), ofertas, depoimento visível e FAQ
  source.blocks = source.blocks.map(block => {
    if (block.type === "hero") {
      return {
        ...block,
        anchorId: "inicio",
        props: {
          ...block.props,
          title: "Meu título _real_",
          subtitle: "Subtítulo editado",
          credential: "Clara · CRP 06/123456",
          image: {
            url: "/site-modelos/saude-sala.svg",
            mobileUrl: "/site-modelos/estetica-capa.svg",
            alt: "Foto da sala",
            focalPoint: { x: 42, y: 28 },
          },
        },
      };
    }
    if (block.type === "offers") {
      return {
        ...block,
        props: {
          ...block.props,
          items: [
            {
              id: "meu-servico-1",
              title: "Atendimento personalizado",
              description: "Sessão completa",
              price: "R$ 350",
              ctaLabel: "Agendar",
              ctaHref: "",
              whatsappMessage: "Quero atendimento personalizado",
              featured: true,
            },
          ],
        },
      };
    }
    if (block.type === "proof") {
      return {
        ...block,
        hidden: false,
        props: {
          ...block.props,
          items: [{ id: "relato-real", quote: "Excelente!", author: "Maria", credential: "2026" }],
        },
      };
    }
    if (block.type === "faq") {
      return {
        ...block,
        props: {
          ...block.props,
          items: [{ id: "faq-real", question: "Pergunta minha?", answer: "Resposta minha." }],
        },
      };
    }
    return block;
  });

  // 1. Trocar para Atelier Full-Bleed mantendo conteúdo e adotando tema do modelo
  const switched = applySiteTemplateToDocument(source, atelierTemplate, {
    preserveContent: true,
    keepCurrentTheme: false,
  });
  const nextDoc = switched.doc;

  assert.equal(nextDoc.slug, "minha-pagina");
  assert.equal(nextDoc.name, "Estúdio Clara");
  assert.equal(nextDoc.templateId, "atelier-full-bleed");
  assert.equal(nextDoc.niche, "aesthetics");
  assert.equal(nextDoc.layoutMode, "page");
  assert.equal(nextDoc.templateRevision, 3);
  assert.equal(nextDoc.theme.finish, "refined");
  assert.equal(nextDoc.theme.presetId, atelierTemplate.theme.presetId);
  assert.deepEqual(nextDoc.contact, source.contact);
  assert.deepEqual(nextDoc.seo, source.seo);
  assert.deepEqual(nextDoc.header, source.header);
  assert.deepEqual(nextDoc.floatingWhatsApp, source.floatingWhatsApp);

  // Hero preservado com variante cinema e marca automática
  const hero = nextDoc.blocks.find(b => b.type === "hero")!;
  assert.equal(hero.variant, "cinema");
  assert.equal(hero.anchorId, "inicio");
  if (hero.type === "hero") {
    assert.equal(hero.props.title, "Meu título _real_");
    assert.equal(hero.props.credential, "Clara · CRP 06/123456");
    assert.equal(hero.props.image?.url, "/site-modelos/saude-sala.svg");
    assert.equal(hero.props.image?.mobileUrl, "/site-modelos/estetica-capa.svg");
    assert.deepEqual(hero.props.image?.focalPoint, { x: 42, y: 28 });
    assert.equal(hero.props.brandLabel, "Estúdio Clara");
    assert.equal(hero.props.megaWord, "ESTÚDIO");
    assert.equal(hero.props.floatingCard, undefined);
    assert.equal(hero.props.steps, undefined);
  }

  // Ofertas preservadas com variant showcase + frameless do Atelier
  const offers = nextDoc.blocks.find(b => b.type === "offers")!;
  assert.equal(offers.variant, "showcase");
  if (offers.type === "offers") {
    assert.equal(offers.props.frameless, true);
    assert.equal(offers.props.items[0]?.title, "Atendimento personalizado");
    assert.equal(offers.props.items[0]?.price, "R$ 350");
  }

  // Galeria ausente na origem foi adicionada como exemplo
  assert.equal(switched.addedSampleCount, 1);
  const gallery = nextDoc.blocks.find(b => b.type === "gallery");
  assert.ok(gallery && !gallery.hidden);
  assert.equal(gallery.variant, "compare");

  // Blocos extras (proof, faq, studio_feed) NÃO foram apagados: ficaram ocultos no fim
  assert.equal(switched.hiddenExtraCount, 3);
  const extras = nextDoc.blocks.slice(-3);
  assert.deepEqual(
    extras.map(b => [b.type, b.hidden]),
    [
      ["proof", true],
      ["faq", true],
      ["studio_feed", true],
    ],
  );
  const preservedFaq = extras.find(b => b.type === "faq");
  assert.equal(preservedFaq?.type === "faq" && preservedFaq.props.items[0]?.question, "Pergunta minha?");

  // Normalização idempotente e reversão em 1 passo no histórico
  assert.equal(
    stableDocumentFingerprint(normalizeSiteDocumentV2(nextDoc, nextDoc.slug)),
    stableDocumentFingerprint(nextDoc),
  );
  const h0 = createHistory(source);
  const h1 = pushHistory(h0, nextDoc);
  const hBack = undoHistory(h1);
  assert.equal(stableDocumentFingerprint(hBack.present), stableDocumentFingerprint(source));

  // 2. Trocar para Clínica Serena mantendo paleta/fonte atuais: garante Saúde estática sem shader
  const withCurrentTheme = applySiteTemplateToDocument(nextDoc, clinicaTemplate, {
    preserveContent: true,
    keepCurrentTheme: true,
  });
  assert.equal(withCurrentTheme.doc.theme.presetId, nextDoc.theme.presetId);
  assert.equal(withCurrentTheme.doc.theme.fontPairId, nextDoc.theme.fontPairId);
  assert.equal(withCurrentTheme.doc.theme.decorativeEffectsEnabled, false);
  assert.equal(withCurrentTheme.doc.theme.finish, "refined");
  const clinicaHero = withCurrentTheme.doc.blocks.find(b => b.type === "hero");
  assert.equal(clinicaHero?.type === "hero" && clinicaHero.props.staticOnly, true);
  assert.equal(clinicaHero?.type === "hero" && clinicaHero.props.decorativeEffect, "none");

  // 3. Trocar para Links da Bio e modo preserveContent=false
  const toLinks = applySiteTemplateToDocument(source, linksTemplate, { preserveContent: true });
  assert.equal(toLinks.doc.layoutMode, "links");
  assert.equal(toLinks.doc.theme.finish, undefined);
  assert.equal(toLinks.doc.blocks.find(b => b.type === "hero")?.type === "hero" && toLinks.doc.blocks.find(b => b.type === "hero")?.props.title, "Meu título _real_");

  const sampleOnly = applySiteTemplateToDocument(source, atelierTemplate, { preserveContent: false });
  assert.equal(sampleOnly.preservedCount, 0);
  assert.equal(sampleOnly.hiddenExtraCount, 0);
  assert.equal(sampleOnly.doc.slug, source.slug);
  assert.equal(sampleOnly.doc.contact.whatsappNumber, source.contact.whatsappNumber);
  assert.equal(sampleOnly.doc.seo.description, source.seo.description);
  assert.notEqual(
    sampleOnly.doc.blocks.find(b => b.type === "hero")?.type === "hero" &&
      sampleOnly.doc.blocks.find(b => b.type === "hero")?.props.title,
    "Meu título _real_",
  );
});

test("withPreviewBrand updates template hero previews without mutating original docs", () => {
  for (const template of SITE_GALLERY_TEMPLATES) {
    const base = buildSiteTemplateDocument(template, {
      slug: `modelo-${template.id}`,
      name: template.label,
    });
    const beforeFingerprint = stableDocumentFingerprint(base);
    const updatedShort = withPreviewBrand(base, "Estúdio Amora");
    const updatedLong = withPreviewBrand(base, "Instituto Amora de Cuidados");

    assert.equal(stableDocumentFingerprint(base), beforeFingerprint);
    assert.equal(updatedShort.name, "Estúdio Amora");
    const heroShort = updatedShort.blocks.find(b => b.type === "hero")!;
    if (heroShort.type === "hero") {
      if (heroShort.variant === "cinema") {
        assert.equal(heroShort.props.brandLabel, "Estúdio Amora");
        assert.equal(heroShort.props.megaWord, "Estúdio Amora");
      } else {
        assert.equal(heroShort.props.title, "Estúdio Amora");
      }
    }

    const heroLong = updatedLong.blocks.find(b => b.type === "hero")!;
    if (heroLong.type === "hero" && heroLong.variant === "cinema") {
      assert.equal(heroLong.props.megaWord, "Instituto");
      assert.equal(heroLong.props.title, "Instituto Amora de Cuidados");
    }
  }
});

test("groupSitePagesByTemplate groups by template order, puts legacy templates last, and filters by status and search", () => {
  const mkPage = (slug: string, name: string, templateId: string, published: boolean, title = name) => {
    const page = createStarterSitePage(templateId === "links_bio" ? "links" : "landing", slug, name);
    page.published = published;
    page.hero.title = title;
    return {
      page,
      templateId,
      isPublished: published,
      hasPendingChanges: false,
    };
  };

  const items = [
    mkPage("antiga", "Página Antiga", "landing", true, "Bem-vindo"),
    mkPage("bio", "Bio Instagram", "links_bio", true, "Meus links"),
    mkPage("home", "Atelier Solara", "atelier-full-bleed", true, "Pele descansada"),
    mkPage("clinica-rascunho", "Clínica IPÊ", "clinica-serena", false, "Escuta clínica"),
  ];

  const grouped = groupSitePagesByTemplate(items);
  assert.deepEqual(
    grouped.map(g => g.id),
    ["atelier-full-bleed", "clinica-serena", "links_bio", "__legacy_classic__"],
  );
  assert.equal(grouped.at(-1)?.label, "Modelos clássicos");
  assert.equal(grouped.at(-1)?.isClassicLegacy, true);

  const onlyDrafts = groupSitePagesByTemplate(items, { status: "draft" });
  assert.deepEqual(
    onlyDrafts.map(g => g.items.map(i => i.page.slug)),
    [["clinica-rascunho"]],
  );

  // Busca sem acento ("ipe" encontra "Clínica IPÊ") e por caminho ("/p/bio")
  const accentSearch = groupSitePagesByTemplate(items, { query: "ipe" });
  assert.deepEqual(
    accentSearch.flatMap(g => g.items.map(i => i.page.slug)),
    ["clinica-rascunho"],
  );
  const pathSearch = groupSitePagesByTemplate(items, { query: "/p/bio" });
  assert.deepEqual(
    pathSearch.flatMap(g => g.items.map(i => i.page.slug)),
    ["bio"],
  );
});

test("SitePageView thumbnail mode keeps render lightweight (max 2 blocks, zero canvas/footer/sticky) without altering public HTML", () => {
  for (const template of [...SITE_ARCHETYPE_TEMPLATES, ...SITE_TEMPLATES]) {
    const doc = buildSiteTemplateDocument(template, {
      slug: template.id,
      name: template.label,
    });
    const thumbHtml = renderView(doc, { thumbnail: true, maxBlocks: 2 });
    const renderedBlockIds = new Set(
      [...thumbHtml.matchAll(/data-site-block-id="([^"]+)"/g)].map(match => match[1]),
    );

    assert.ok(
      renderedBlockIds.size <= 2,
      `${template.id} rendered ${renderedBlockIds.size} distinct blocks in thumbnail`,
    );
    assert.doesNotMatch(thumbHtml, /<canvas/i);
    assert.doesNotMatch(thumbHtml, /sp-shader-canvas/);
    assert.doesNotMatch(thumbHtml, /<footer/);
    assert.doesNotMatch(thumbHtml, /min-h-dvh/);
    assert.doesNotMatch(thumbHtml, /sticky top-0/);
    assert.doesNotMatch(thumbHtml, /fixed right-5 bottom-5/);
  }
});
