import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import SitePageView from "@/components/site/SitePageView";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import { applyAiText, blockTextForAi } from "./aiText";
import { resolveBlockEffects } from "./effects";
import { projectV2ToV1Page } from "./migrate";
import { compileArchetypeRecipe, SITE_ARCHETYPE_TEMPLATES, type ArchetypeRecipe } from "./recipes";
import {
  BLOCK_REGISTRY,
  setBlockAnchorId,
  splitBlockFields,
  variantsForDocument,
} from "./registry";
import {
  extractSiteDocumentImageUrls,
  normalizeSiteDocumentV2,
  parseFocalPoint,
  SITE_THEME_PRESETS,
  stableDocumentFingerprint,
  type SiteBlock,
  type SiteBlockType,
  type SiteDocumentV2,
} from "./schema";
import { buildSiteTemplateDocument, findSiteTemplate } from "./templates";
import { applyThemePresetToConfig, contrastRatio, resolveSiteThemeTokens } from "./theme";
import { applyWhatsAppToDocument, auditSiteDocumentWhatsApp } from "./whatsapp";

function render(doc: SiteDocumentV2, whatsappNumber = "5511999998888"): string {
  return renderToStaticMarkup(
    createElement(SitePageView, {
      page: projectV2ToV1Page(doc, true),
      doc,
      theme: { ...DEFAULT_SOCIAL_THEME, whatsappNumber },
      recentPosts: [{ id: "p1", title: "Post do Estúdio", caption: "Legenda", instagramPermalink: "" }],
    }),
  );
}

test("temas.json exposes all 10 presets (including azul_tinta and prova_de_cor) with WCAG >= 4.5:1 across text, muted, accent and bands", () => {
  assert.equal(SITE_THEME_PRESETS.length, 10);
  assert.ok(SITE_THEME_PRESETS.some(preset => preset.id === "azul_tinta"));
  assert.ok(SITE_THEME_PRESETS.some(preset => preset.id === "prova_de_cor"));

  for (const preset of SITE_THEME_PRESETS) {
    const resolved = resolveSiteThemeTokens({
      presetId: preset.id,
      useBrandPalette: false,
      palette: preset.palette,
      fontPairId: preset.recommendedFontPairId,
      radiusScale: preset.radiusScale,
      decorativeEffectsEnabled: true,
      finish: "refined",
    });
    const { background, surface, primary, accentSoft, muted } = resolved.palette;
    for (const bg of [background, surface, accentSoft]) {
      assert.ok(contrastRatio(primary, bg) >= 4.5, `${preset.id} primary on ${bg}`);
      assert.ok(contrastRatio(muted, bg) >= 4.5, `${preset.id} muted on ${bg}`);
    }
    assert.ok(resolved.contrastAccentMinimum >= 4.5, `${preset.id} accent min ${resolved.contrastAccentMinimum}`);
    assert.ok(
      contrastRatio(resolved.cssVars["--sp-band"]!, resolved.cssVars["--sp-on-band"]!) >= 4.5,
      `${preset.id} band contrast`,
    );
    assert.ok(
      contrastRatio(resolved.cssVars["--sp-stage-on-dark"]!, resolved.cssVars["--sp-stage-dark"]!) >= 4.5,
      `${preset.id} dark stage contrast`,
    );
    assert.ok(
      contrastRatio(resolved.cssVars["--sp-highlight-dark"]!, resolved.cssVars["--sp-stage-dark"]!) >= 4.5,
      `${preset.id} dark highlight contrast`,
    );
    assert.ok(
      contrastRatio(resolved.cssVars["--sp-on-poster-cta"]!, resolved.cssVars["--sp-poster-cta"]!) >= 4.5,
      `${preset.id} poster CTA contrast`,
    );
  }
});

test("declarative JSON archetype recipes compile to 4 distinct pilots and support adding a 5th recipe without React code", () => {
  assert.deepEqual(
    SITE_ARCHETYPE_TEMPLATES.map(t => t.id),
    ["atelier-full-bleed", "clinica-serena", "academia-moderna", "prova-de-cor-02"],
  );

  for (const template of SITE_ARCHETYPE_TEMPLATES) {
    assert.equal(findSiteTemplate(template.id)?.id, template.id);
    const doc = buildSiteTemplateDocument(template, {
      slug: template.id,
      name: template.label,
      updatedAt: "2026-12-16T00:00:00.000Z",
    });
    assert.equal(stableDocumentFingerprint(normalizeSiteDocumentV2(doc, doc.slug)), stableDocumentFingerprint(doc));
    for (const url of extractSiteDocumentImageUrls(doc)) {
      assert.ok(existsSync(path.join("public", url)), `missing sample asset ${url}`);
    }
  }

  const syntheticRecipe: ArchetypeRecipe = {
    id: "estudio-arquitetura",
    name: "Estúdio Arquitetura",
    niche: "aesthetics",
    tagline: "Receita 100% JSON sem componente React novo.",
    recommendedTheme: "azul_tinta",
    goodFor: ["Arquitetura", "Design"],
    blocks: [
      {
        type: "hero",
        variant: "cinema",
        surface: "photo",
        data: {
          brand: "TRAÇO",
          megaWord: "TRAÇO",
          title: "Projetos pensados _para durar_",
          subtitle: "Residências e espaços comerciais.",
          image: { url: "/site-modelos/atelier-capa.svg", alt: "Espaço iluminado" },
          primaryCta: "Solicitar conversa",
        },
      },
      {
        type: "content",
        variant: "bento",
        surface: "soft",
        data: {
          title: "Etapas _do projeto_",
          subtitle: "Do estudo preliminar à obra.",
          cards: [
            { tag: "01", title: "Estudo", body: "Entendimento do terreno e rotina.", span: "wide" },
            { tag: "02", title: "Projeto", body: "Detalhamento executivo claro." },
            { tag: "03", title: "Acompanhamento", body: "Visitas combinadas em obra." },
          ],
        },
      },
    ],
  };

  const compiled = compileArchetypeRecipe(syntheticRecipe);
  const doc = buildSiteTemplateDocument(compiled, { slug: "traco", name: "Traço" });
  const html = render(doc);
  assert.match(html, /<span>Projetos pensados <\/span><em[^>]*>para durar<\/em>/);
  assert.match(html, /Estudo/);
  assert.doesNotMatch(html, /<iframe|webgl/i);
});

test("all 3 opposite archetypes render cleanly across all 9 themes with safe anchors, dual-voice italic and Health static", () => {
  for (const template of SITE_ARCHETYPE_TEMPLATES) {
    const baseDoc = buildSiteTemplateDocument(template, { slug: template.id, name: template.label });
    for (const preset of SITE_THEME_PRESETS) {
      const themedDoc: SiteDocumentV2 = {
        ...baseDoc,
        theme: applyThemePresetToConfig(baseDoc.theme, preset.id, DEFAULT_SOCIAL_THEME, { applyRecommendedFont: true }),
      };
      const html = render(themedDoc);
      assert.doesNotMatch(html, /<iframe|webgl/i, `${template.id} / ${preset.id}`);
      assert.match(html, /<em[^>]*>/, `${template.id} / ${preset.id} dual voice italic`);
      for (const [, anchor] of html.matchAll(/href="#([^"]+)"/g)) {
        assert.match(html, new RegExp(`id="${anchor}"`), `${template.id} missing #${anchor}`);
      }
      if (template.id === "clinica-serena") {
        assert.equal(resolveBlockEffects(themedDoc, themedDoc.blocks).size, 0);
        assert.doesNotMatch(html, /<canvas/);
        assert.match(html, /whitespace-nowrap">CRP 06\/000000/);
      }
    }
  }
});

test("all 7 new variants render across default, soft and contrast surfaces with interactive compare and responsive picture", () => {
  const blocks: SiteBlock[] = [
    {
      id: "h-cinema",
      type: "hero",
      variant: "cinema",
      surface: "default",
      props: {
        eyebrow: "",
        brandLabel: "SOLARA",
        megaWord: "SOLARA",
        title: "Capa _cinema_",
        subtitle: "Subtítulo cinema",
        image: { url: "/site-modelos/atelier-capa.svg", mobileUrl: "/site-modelos/estetica-capa.svg", alt: "Capa", focalPoint: { x: 68, y: 24 } },
        primaryCta: { label: "Agendar", href: "#contato" },
        secondaryCta: { label: "Ver mais", href: "#ofertas" },
        floatingCard: { enabled: true, eyebrow: "Etapa", title: "Destaque" },
        steps: ["Um", "Dois", "Três", "Quatro"],
        showStepBar: true,
        trustBadge: { enabled: true, metric: "20k+", label: "clientes" },
      },
    },
    {
      id: "h-warm",
      type: "hero",
      variant: "split_warm",
      surface: "default",
      props: {
        eyebrow: "Psicologia",
        credential: "Clara · CRP 06/123456",
        title: "Espaço _sereno_",
        subtitle: "Subtítulo acolhedor",
        image: { url: "/site-modelos/saude-sala.svg", alt: "Sala" },
        primaryCta: { label: "Conversar", href: "#contato" },
        staticOnly: true,
        trustBadge: { enabled: true, metric: "4,9", label: "avaliação" },
      },
    },
    {
      id: "h-card",
      type: "hero",
      variant: "split_card",
      surface: "default",
      props: {
        eyebrow: "Turma 14",
        title: "Projeto _prático_",
        subtitle: "Subtítulo turma",
        image: { url: "/site-modelos/academia-turma.svg", alt: "Caderno" },
        primaryCta: { label: "Inscrever", href: "#contato" },
        floatingCard: { enabled: true, eyebrow: "Turma", title: "12 vagas" },
      },
    },
    {
      id: "c-collage",
      type: "content",
      variant: "collage",
      surface: "default",
      props: {
        eyebrow: "",
        title: "",
        body: "Manifesto da clínica.",
        watermark: "SOLARA",
        showWatermark: true,
        collageImages: [
          { id: "m1", image: { url: "/site-modelos/estetica-flores.svg", alt: "Flores" }, caption: "Sala" },
          { id: "m2", image: { url: "/site-modelos/estetica-pinceis.svg", alt: "Pincéis" }, caption: "Equipe" },
        ],
        cta: { label: "Conhecer", href: "#ofertas" },
        trustBadge: { enabled: true, metric: "+300", label: "atendimentos" },
        badges: [],
      },
    },
    {
      id: "c-bento",
      type: "content",
      variant: "bento",
      surface: "soft",
      props: {
        eyebrow: "",
        title: "Como _funciona_",
        subtitle: "Subtítulo bento",
        body: "",
        badges: [],
        steps: [
          { id: "s1", tag: "01", title: "Passo 1", description: "Detalhe 1", span: "wide" },
          { id: "s2", tag: "02", title: "Passo 2", description: "Detalhe 2" },
        ],
      },
    },
    {
      id: "o-show",
      type: "offers",
      variant: "showcase",
      surface: "default",
      props: {
        eyebrow: "",
        title: "Vitrine _limpa_",
        subtitle: "Subtítulo vitrine",
        frameless: true,
        footerCta: { label: "Ver tudo", href: "#contato" },
        items: [
          { id: "i1", title: "Item _1_", description: "Linha curta", image: { url: "/site-modelos/estetica-flores.svg", alt: "Item 1" }, ctaLabel: "", ctaHref: "" },
          { id: "i2", title: "Item 2", description: "Linha curta 2", ctaLabel: "", ctaHref: "" },
        ],
      },
    },
    {
      id: "g-comp",
      type: "gallery",
      variant: "compare",
      surface: "soft",
      props: {
        eyebrow: "",
        title: "Antes e _depois_",
        subtitle: "Arraste para comparar",
        items: [
          {
            id: "g1",
            image: { url: "/site-modelos/comparar-antes.svg", alt: "Antes" },
            beforeLabel: "Dia 1",
            pairAfterImage: { url: "/site-modelos/comparar-depois.svg", alt: "Depois" },
            afterLabel: "Semana 8",
            caption: "Ambiente iluminado",
          },
        ],
      },
    },
  ];

  const baseDoc = buildSiteTemplateDocument(SITE_ARCHETYPE_TEMPLATES[0]!, { slug: "teste", name: "Teste" });
  for (const surface of ["default", "soft", "contrast"] as const) {
    const doc: SiteDocumentV2 = {
      ...baseDoc,
      blocks: blocks.map(block => ({ ...block, surface }) as SiteBlock),
    };
    const html = render(doc);
    assert.match(html, /source media="\(max-width: 767px\)" srcSet="\/site-modelos\/estetica-capa\.svg"/);
    assert.match(html, /object-position:68% 24%/);
    assert.match(html, /role="slider"/);
    assert.match(html, /aria-valuenow="50"/);
    assert.match(html, /touch-pan-y/);
    assert.match(html, /Dia 1/);
    assert.match(html, /Semana 8/);
  }
});

test("Editor clarity: content fields stay visible in main while only the anchor id stays in 'Mais opções'", () => {
  const baseRefined = buildSiteTemplateDocument(SITE_ARCHETYPE_TEMPLATES[0]!, { slug: "p", name: "P" });
  const classicDoc: SiteDocumentV2 = {
    ...baseRefined,
    theme: { ...baseRefined.theme, finish: undefined },
  };
  const linksDoc: SiteDocumentV2 = {
    ...baseRefined,
    layoutMode: "links",
  };

  for (const doc of [baseRefined, classicDoc, linksDoc]) {
    for (const type of Object.keys(BLOCK_REGISTRY) as SiteBlockType[]) {
      const variants = variantsForDocument(type, doc);
      for (const variant of variants) {
        const block = {
          ...BLOCK_REGISTRY[type].createDefault({ pageName: doc.name, layoutMode: doc.layoutMode, niche: doc.niche }),
          variant: variant.id,
        } as SiteBlock;
        const { main, advanced } = splitBlockFields(block, doc);
        const mainPaths = new Set(main.map(f => f.path));

        if (!(doc.layoutMode === "links" && (type === "offers" || type === "proof" || type === "gallery"))) {
          assert.ok(mainPaths.has("eyebrow"), `${type}.${variant.id} should expose eyebrow in main`);
        }
        if (type === "hero") {
          assert.ok(mainPaths.has("credential"), `${type}.${variant.id} should expose credential in main`);
          assert.ok(mainPaths.has("secondaryCta"), `${type}.${variant.id} should expose secondaryCta in main`);
          if (variant.id === "cinema" && doc.theme.finish === "refined" && doc.layoutMode === "page") {
            assert.ok(mainPaths.has("brandLabel"), "hero.cinema should expose brandLabel in main");
            assert.ok(mainPaths.has("megaWord"), "hero.cinema should expose megaWord in main");
          }
        }
        if (type === "studio_feed") {
          assert.ok(mainPaths.has("linkLabel") && mainPaths.has("linkHref"), "studio_feed should expose feed links in main");
        }
        if (type === "contact") {
          assert.ok(mainPaths.has("secondaryCta") && mainPaths.has("mapUrl"), "contact should expose secondaryCta and mapUrl in main");
        }

        assert.deepEqual(
          advanced.map(f => f.path),
          [],
          `${type}.${variant.id} must not hide block fields; only anchorId lives in "Mais opções"`,
        );
      }
    }
  }
});

test("focalPoint string parsing, anchorId sanitization, WhatsApp audit on new CTAs and AI preservation", () => {
  assert.deepEqual(parseFocalPoint("68% 22%"), { x: 68, y: 22 });
  assert.deepEqual(parseFocalPoint({ x: 140, y: -10 }), { x: 100, y: 0 });
  assert.equal(parseFocalPoint("invalid"), undefined);

  let doc = buildSiteTemplateDocument(SITE_ARCHETYPE_TEMPLATES[0]!, { slug: "solara", name: "Solara" });
  const offersId = doc.blocks.find(b => b.type === "offers")!.id;
  doc = normalizeSiteDocumentV2(setBlockAnchorId(doc, offersId, "#Serviços Especiais!"), doc.slug);
  assert.equal(doc.blocks.find(b => b.id === offersId)?.anchorId, "servicos-especiais");
  const htmlWithCustomAnchor = render(doc);
  assert.match(htmlWithCustomAnchor, /id="servicos-especiais"/);
  assert.match(htmlWithCustomAnchor, /href="#servicos-especiais"/);

  // WhatsApp audit checks content.props.cta and offers.props.footerCta without false positives on showcase items.
  const withoutWa = auditSiteDocumentWhatsApp(doc, "");
  assert.ok(withoutWa.unconfiguredLocations.includes("Botão da seção de ofertas"));
  assert.ok(!withoutWa.unconfiguredLocations.some(loc => loc.startsWith("Oferta ")));
  const cleanedWa = applyWhatsAppToDocument(doc, "(11) 99999-8888");
  assert.equal(auditSiteDocumentWhatsApp(cleanedWa, "(11) 99999-8888").hasIssues, false);

  // AI never receives or mutates protected facts/toggles/labels/bento spans.
  const bentoDoc = buildSiteTemplateDocument(SITE_ARCHETYPE_TEMPLATES[1]!, { slug: "serena", name: "Serena" });
  const sentToAi = JSON.stringify(bentoDoc.blocks.map(blockTextForAi));
  assert.doesNotMatch(sentToAi, /CRP 06\/000000|4,9 ★|\/site-modelos\//);

  const afterAi = applyAiText(bentoDoc, {
    blocks: bentoDoc.blocks.map(block => ({
      id: block.id,
      title: "Novo título _editorial_",
      subtitle: "Novo subtítulo",
      credential: "CRP FALSO",
      trustBadge: { metric: "999" },
      steps: [{ id: "card-1", title: "Passo atualizado", description: "Descrição atualizada", span: "normal" }],
    })),
  });
  const heroAfter = afterAi.blocks.find(b => b.type === "hero");
  const contentAfter = afterAi.blocks.find(b => b.type === "content");
  assert.equal(heroAfter?.type === "hero" && heroAfter.props.credential, "Clara Martins · Psicóloga (exemplo) · CRP 06/000000");
  assert.equal(heroAfter?.type === "hero" && heroAfter.props.trustBadge?.metric, "4,9 ★ (exemplo)");
  assert.equal(contentAfter?.type === "content" && contentAfter.props.steps?.[0]?.span, "wide");
  assert.equal(contentAfter?.type === "content" && contentAfter.props.steps?.[0]?.tag, "01 · Primeira conversa");
});

test("shader ambient canvas renders only on blocks requesting shader and preserves existing estetica_portfolio HTML", () => {
  const esteticaTemplate = findSiteTemplate("estetica_portfolio");
  assert.ok(esteticaTemplate);
  const esteticaDoc = buildSiteTemplateDocument(esteticaTemplate, { slug: "estetica", name: "Estética" });
  const esteticaHtml = render(esteticaDoc);
  assert.doesNotMatch(esteticaHtml, /<canvas/i);
  assert.match(esteticaHtml, /sp-light/);

  const atelierDoc = buildSiteTemplateDocument(SITE_ARCHETYPE_TEMPLATES[0]!, { slug: "atelier", name: "Atelier" });
  const atelierHtml = render(atelierDoc);
  assert.match(atelierHtml, /<canvas[^>]*sp-shader-canvas/);

  const clinicaDoc = buildSiteTemplateDocument(SITE_ARCHETYPE_TEMPLATES[1]!, { slug: "clinica", name: "Clínica" });
  const clinicaHtml = render(clinicaDoc);
  assert.doesNotMatch(clinicaHtml, /<canvas/i);
});
