import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import SitePageView from "@/components/site/SitePageView";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import { applyAiText, blockTextForAi } from "./aiText";
import { projectV2ToV1Page } from "./migrate";
import { setBlockVariant } from "./registry";
import {
  extractSiteDocumentImageUrls,
  normalizeSiteDocumentV2,
  SITE_MAX_PROJECTS,
  SITE_THEME_PRESETS,
  stableDocumentFingerprint,
  type SiteDocumentV2,
  type SiteProjectItem,
} from "./schema";
import {
  createSitePageRecord,
  getSitePageRecord,
  publishSitePage,
  saveSitePageDraft,
  SitePageValidationError,
} from "./store";
import { applySiteTemplateToDocument } from "./switchTemplate";
import { blocksWithSampleContent, buildSiteTemplateDocument, findSiteTemplate } from "./templates";
import { applyThemePresetToConfig } from "./theme";

function render(
  doc: SiteDocumentV2,
  options?: { whatsappNumber?: string; isEditorPreview?: boolean; thumbnail?: boolean },
): string {
  return renderToStaticMarkup(
    createElement(SitePageView, {
      page: projectV2ToV1Page(doc, true),
      doc,
      theme: {
        ...DEFAULT_SOCIAL_THEME,
        whatsappNumber: options?.whatsappNumber ?? "5511999998888",
      },
      isEditorPreview: options?.isEditorPreview,
      thumbnail: options?.thumbnail,
    }),
  );
}

function buildProvaDoc(projects?: SiteProjectItem[]): SiteDocumentV2 {
  const template = findSiteTemplate("prova-de-cor-02")!;
  const base = buildSiteTemplateDocument(template, {
    slug: "meu-portfolio",
    name: "Estúdio Forma",
    updatedAt: "2026-12-16T00:00:00.000Z",
  });
  return projects !== undefined ? normalizeSiteDocumentV2({ ...base, projects }, base.slug) : base;
}

test("prova-de-cor-02 compiles cleanly without Nina Vaz or sample email leaks and preserves all assets", () => {
  const doc = buildProvaDoc();
  assert.equal(doc.templateId, "prova-de-cor-02");
  assert.equal(doc.theme.presetId, "prova_de_cor");
  assert.equal(doc.theme.motionLevel, "expressive");
  assert.equal(doc.projects?.length, 3);
  assert.equal(doc.blocks.length, 6);
  assert.equal(stableDocumentFingerprint(normalizeSiteDocumentV2(doc, doc.slug)), stableDocumentFingerprint(doc));

  const serialized = JSON.stringify(doc);
  assert.doesNotMatch(serialized, /Nina Vaz|nina@example\.com|Pulso|Miolo|Vão/i);

  for (const url of extractSiteDocumentImageUrls(doc)) {
    assert.ok(existsSync(path.join("public", url)), `missing asset ${url}`);
  }
  assert.ok(extractSiteDocumentImageUrls(doc).includes("/site-modelos/processo-escuta.svg"));
  assert.ok(extractSiteDocumentImageUrls(doc).includes("/site-modelos/portfolio-som.svg"));
});

test("shared project collection drives both hero fan and exhibition rail, including reorder and counts 0, 1, 2, 3, 8", () => {
  // 0 projects: typographic cover, no arrows, exhibition omitted publicly, editor prompt shown only in preview
  const doc0 = buildProvaDoc([]);
  const html0Public = render(doc0);
  const html0Editor = render(doc0, { isEditorPreview: true });
  assert.doesNotMatch(html0Public, /pdc-arrow-btn|pdc-exhibition|Adicione seus projetos/);
  assert.match(html0Public, /pdc-cover-title/);
  assert.match(html0Editor, /Adicione seus projetos/);

  // 1 project: no arrows, no 2nd/3rd posters
  const p1: SiteProjectItem = {
    id: "p1",
    title: "Único",
    category: "Identidade",
    year: "2026",
    presentation: "disc",
    image: { url: "/site-modelos/portfolio-som.svg", alt: "Projeto único" },
  };
  const doc1 = buildProvaDoc([p1]);
  const html1 = render(doc1);
  assert.doesNotMatch(html1, /pdc-arrow-btn/);
  assert.equal((html1.match(/class="pdc-paper"/g) ?? []).length, 1);
  assert.equal((html1.match(/class="pdc-scene"/g) ?? []).length, 1);

  // 2 projects: 2 cards in fan, 2 scenes in exhibition
  const p2: SiteProjectItem = {
    id: "p2",
    title: "Segundo",
    category: "Editorial",
    year: "2025",
    presentation: "book",
    image: { url: "/site-modelos/portfolio-editorial.svg", alt: "Segundo" },
  };
  const doc2 = buildProvaDoc([p1, p2]);
  const html2 = render(doc2);
  assert.equal((html2.match(/class="pdc-paper"/g) ?? []).length, 2);
  assert.equal((html2.match(/class="pdc-scene"/g) ?? []).length, 2);

  // Reordering projects updates cover active item and exhibition order together
  const doc2Swapped = buildProvaDoc([p2, p1]);
  const html2Swapped = render(doc2Swapped);
  assert.match(html2Swapped, /aria-label="Abrir Segundo"/);
  assert.ok(html2Swapped.indexOf("Ver Segundo") < html2Swapped.indexOf("Ver Único"));

  // 8 projects: cap fan to at most 3 active posters and render direct index in both cover and exhibition
  const many: SiteProjectItem[] = Array.from({ length: 8 }, (_, idx) => ({
    id: `m-${idx + 1}`,
    title: `Obra ${idx + 1}`,
    category: "Design",
    year: "2026",
    presentation: "posters",
  }));
  const doc8 = buildProvaDoc(many);
  const html8 = render(doc8);
  assert.equal((html8.match(/class="pdc-paper"/g) ?? []).length, 3);
  assert.equal((html8.match(/class="pdc-scene"/g) ?? []).length, 8);
  assert.match(html8, /aria-label="Índice de projetos"/);
  assert.match(html8, /aria-label="Ir para projeto na exposição"/);
  assert.match(html8, /08 · Obra 8/);
});

test("missing images never render broken img tags and contact poster hides empty CTA publicly", () => {
  const doc = buildProvaDoc([
    { id: "no-img", title: "Sem Foto", category: "Editorial", year: "2026", presentation: "image" },
  ]);
  doc.blocks = doc.blocks.map(block => {
    if (block.type === "content" && block.variant === "manifesto") {
      const nextProps = { ...block.props };
      delete nextProps.image;
      return { ...block, props: nextProps };
    }
    if (block.type === "content" && block.variant === "process_stack") {
      return {
        ...block,
        props: {
          ...block.props,
          projectId: "no-img",
          steps: block.props.steps?.map(s => {
            const nextStep = { ...s };
            delete nextStep.image;
            return nextStep;
          }),
        },
      };
    }
    if (block.type === "offers" && block.variant === "accordion_list") {
      return {
        ...block,
        props: {
          ...block.props,
          items: block.props.items.map(it => {
            const nextIt = { ...it };
            delete nextIt.image;
            return nextIt;
          }),
        },
      };
    }
    return block;
  });

  const html = render(doc, { whatsappNumber: "" });
  assert.doesNotMatch(html, /<img\b/);
  assert.doesNotMatch(html, /pdc-magnet-pill/);
  assert.match(html, /Bastidores de Sem Foto/);
});

test("manifesto, services, process stack and motion modes render accessible markup across all 10 themes", () => {
  const base = buildProvaDoc();
  for (const preset of SITE_THEME_PRESETS) {
    const themed = normalizeSiteDocumentV2(
      {
        ...base,
        theme: applyThemePresetToConfig(base.theme, preset.id, DEFAULT_SOCIAL_THEME, { applyRecommendedFont: true }),
      },
      base.slug,
    );
    const html = render(themed);
    assert.match(html, /aria-expanded="false" aria-controls="pdc-srv-/);
    assert.match(html, /<em class="pdc-manifesto-word">/);
    assert.match(html, /Bastidores de Projeto 01 · Som/);
    assert.match(html, /data-motion-level="expressive"/);
  }

  const subtle = normalizeSiteDocumentV2(
    { ...base, theme: { ...base.theme, motionLevel: "subtle" } },
    base.slug,
  );
  assert.match(render(subtle), /data-motion-level="subtle"/);
  assert.match(render(subtle), /data-sticky="false"/);

  const off = normalizeSiteDocumentV2(
    { ...base, theme: { ...base.theme, motionLevel: "off" } },
    base.slug,
  );
  assert.match(render(off), /data-motion-level="off"/);

  const thumb = render(base, { thumbnail: true });
  assert.match(thumb, /data-site-thumbnail="true"/);
  assert.match(thumb, /data-motion-level="off"/);
  assert.doesNotMatch(thumb, /<dialog/);
  assert.doesNotMatch(thumb, /<footer/);
});

test("template switching, sample warning detection, and AI rewrite keep shared projects and stage images safe", () => {
  const doc = buildProvaDoc();
  assert.ok(blocksWithSampleContent(doc).length > 0);

  // Switch from educacao_mentorias -> prova-de-cor-02 preserves blocks and seeds projects
  const eduDoc = buildSiteTemplateDocument(findSiteTemplate("educacao_mentorias")!, {
    slug: "site-edu",
    name: "Estúdio Lúmen",
  });
  const switched = applySiteTemplateToDocument(eduDoc, findSiteTemplate("prova-de-cor-02")!, {
    preserveContent: true,
    keepCurrentTheme: false,
  });
  assert.equal(switched.doc.templateId, "prova-de-cor-02");
  assert.equal(switched.doc.projects?.length, 3);
  assert.equal(switched.doc.blocks[0]?.variant, "editorial_fan");

  // AI text rewrite never sees or drops projects or process stage images
  const sentToAi = JSON.stringify(doc.blocks.map(blockTextForAi));
  assert.doesNotMatch(sentToAi, /processo-escuta\.svg|portfolio-som\.svg/);

  const processBlock = doc.blocks.find(b => b.type === "content" && b.variant === "process_stack")!;
  const afterAi = applyAiText(doc, {
    blocks: [
      {
        id: processBlock.id,
        title: "Etapas reais",
        steps: [{ id: "etapa-1", title: "Imersão", description: "Texto novo." }],
      },
    ],
  });
  assert.equal(afterAi.projects?.length, 3);
  const updatedProcess = afterAi.blocks.find(b => b.id === processBlock.id);
  assert.equal(updatedProcess?.type === "content" && updatedProcess.props.projectId, "proj-1");
  assert.equal(
    updatedProcess?.type === "content" && updatedProcess.props.steps?.[0]?.image?.url,
    "/site-modelos/processo-escuta.svg",
  );
});

test("store persists 24 projects and rejects saving or publishing more than SITE_MAX_PROJECTS", async () => {
  const prevOverride = process.env.COMAS_SITE_STORE_PATH;
  const dir = mkdtempSync(path.join(os.tmpdir(), "comas-pdc-limit-"));
  process.env.COMAS_SITE_STORE_PATH = path.join(dir, "site-pages.json");
  try {
    const created = await createSitePageRecord("default", {
      name: "Portfólio Limite",
      slug: "portfolio-limite",
      template: "landing",
      templateId: "prova-de-cor-02",
    });

    const projects24: SiteProjectItem[] = Array.from({ length: SITE_MAX_PROJECTS }, (_, idx) => ({
      id: `proj-${idx + 1}`,
      title: `Projeto ${idx + 1}`,
      category: "Identidade",
      year: "2026",
      presentation: "image",
      image: { url: "/site-modelos/portfolio-som.svg", alt: `Alt ${idx + 1}` },
    }));

    const rev24 = randomUUID();
    const saved24 = await saveSitePageDraft("default", {
      slug: created.slug,
      doc: { ...created.draftDoc, projects: projects24 },
      baseRevision: created.draftRevision,
      nextRevision: rev24,
    });
    assert.equal(saved24.draftDoc.projects?.length, SITE_MAX_PROJECTS);
    assert.equal(saved24.draftDoc.projects?.[SITE_MAX_PROJECTS - 1]?.title, `Projeto ${SITE_MAX_PROJECTS}`);

    const projects25: SiteProjectItem[] = [
      ...projects24,
      {
        id: "proj-25",
        title: "Projeto 25",
        category: "Extra",
        year: "2026",
        presentation: "image",
      },
    ];

    await assert.rejects(
      () =>
        saveSitePageDraft("default", {
          slug: created.slug,
          doc: { ...saved24.draftDoc, projects: projects25 },
          baseRevision: saved24.draftRevision,
          nextRevision: randomUUID(),
        }),
      err => err instanceof SitePageValidationError,
    );

    await assert.rejects(
      () =>
        publishSitePage("default", {
          slug: created.slug,
          doc: { ...saved24.draftDoc, projects: projects25 },
          baseRevision: saved24.draftRevision,
          nextRevision: randomUUID(),
          brandWhatsApp: "5511999998888",
        }),
      err => err instanceof SitePageValidationError,
    );
  } finally {
    if (prevOverride === undefined) delete process.env.COMAS_SITE_STORE_PATH;
    else process.env.COMAS_SITE_STORE_PATH = prevOverride;
    rmSync(dir, { recursive: true, force: true });
  }
});

test("switching estetica_portfolio -> prova-de-cor-02 preserves user gallery items and converts cleanly", () => {
  const esteticaTemplate = findSiteTemplate("estetica_portfolio")!;
  const provaTemplate = findSiteTemplate("prova-de-cor-02")!;
  const source = buildSiteTemplateDocument(esteticaTemplate, {
    slug: "beleza-real",
    name: "Ateliê Serena",
  });
  const galleryBlock = source.blocks.find(b => b.type === "gallery")!;
  assert.equal(galleryBlock.type, "gallery");
  galleryBlock.props.items[0]!.caption = "Minha foto real";

  const switched = applySiteTemplateToDocument(source, provaTemplate, {
    preserveContent: true,
    keepCurrentTheme: false,
  });
  assert.equal(switched.truncatedProjectsCount, 0);
  assert.equal(switched.doc.projects?.length, 6);
  assert.equal(switched.doc.projects?.[0]?.title, "Minha foto real");

  const processBlock = switched.doc.blocks.find(b => b.type === "content" && b.variant === "process_stack");
  assert.ok(processBlock && processBlock.type === "content");
  if (processBlock.props.projectId) {
    assert.ok(switched.doc.projects?.some(p => p.id === processBlock.props.projectId));
  }

  const html = render(switched.doc);
  assert.match(html, /Minha foto real/);
  assert.doesNotMatch(html, /Projeto 01 · Som/);

  // Reversing prova-de-cor-02 -> estetica_beleza brings converted projects back to standard gallery
  const reversed = applySiteTemplateToDocument(switched.doc, esteticaTemplate, {
    preserveContent: true,
    keepCurrentTheme: false,
  });
  const reversedGallery = reversed.doc.blocks.find(b => b.type === "gallery");
  assert.ok(reversedGallery && reversedGallery.type === "gallery");
  assert.equal(reversedGallery.props.items[0]?.caption, "Minha foto real");

  // Large gallery (>24 items) truncates projects cleanly and reports truncatedProjectsCount
  const manyGallerySource = structuredClone(source);
  const bigGallery = manyGallerySource.blocks.find(b => b.type === "gallery")!;
  if (bigGallery.type === "gallery") {
    bigGallery.props.items = Array.from({ length: 26 }, (_, i) => ({
      id: `foto-${i + 1}`,
      image: { url: "/site-modelos/portfolio-som.svg", alt: `Foto ${i + 1}` },
      caption: `Foto real ${i + 1}`,
    }));
  }
  const switchedMany = applySiteTemplateToDocument(manyGallerySource, provaTemplate, { preserveContent: true });
  assert.equal(switchedMany.doc.projects?.length, SITE_MAX_PROJECTS);
  assert.equal(switchedMany.truncatedProjectsCount, 2);

  // Manual variant change from featured gallery -> showcase_rail populates projects when missing
  const variantSwitched = setBlockVariant(source, galleryBlock.id, "showcase_rail");
  assert.equal(variantSwitched.projects?.length, 6);
  assert.equal(variantSwitched.projects?.[0]?.title, "Minha foto real");
});

test("services accordion omits image container when item has no image, even if projects have images", () => {
  const doc = buildProvaDoc();
  const offers = doc.blocks.find(b => b.type === "offers")!;
  assert.equal(offers.type, "offers");
  delete offers.props.items[0]!.image;

  const html = render(doc);
  const match = html.match(/<div id="pdc-srv-[^"]+"[^>]*class="pdc-detail">[\s\S]*?<div class="grid gap-3">/);
  assert.ok(match, "expected first service detail panel in rendered HTML");
  assert.doesNotMatch(match[0], /pdc-detail-img|<img\b/);
});

test("site-surface.css keeps lateral fan poster transforms intact in off and reduced-motion hover rules", () => {
  const css = readFileSync(path.join("app", "site-surface.css"), "utf8");
  assert.doesNotMatch(css, /\.pdc-paper:hover[^{]*\{[^}]*transform:\s*none/);
  assert.match(css, /\[data-motion-level="off"\]\s+\.pdc-paper:hover\s*\{\s*translate:\s*none;\s*\}/);
});

test("round-trip estetica_portfolio -> prova-de-cor-02 -> estetica_portfolio preserves all 26 photos and before/after pairs across store persistence", async () => {
  const prevOverride = process.env.COMAS_SITE_STORE_PATH;
  const dir = mkdtempSync(path.join(os.tmpdir(), "comas-pdc-roundtrip-"));
  process.env.COMAS_SITE_STORE_PATH = path.join(dir, "site-pages.json");
  try {
    const esteticaTemplate = findSiteTemplate("estetica_portfolio")!;
    const provaTemplate = findSiteTemplate("prova-de-cor-02")!;
    const created = await createSitePageRecord("default", {
      name: "Ateliê Ida e Volta",
      slug: "atelie-ida-volta",
      template: "landing",
      templateId: esteticaTemplate.id,
    });

    const items26 = Array.from({ length: 26 }, (_, i) => ({
      id: `foto-${i + 1}`,
      image: { url: "/site-modelos/comparar-antes.svg", alt: `Foto ${i + 1}` },
      caption: `Foto real ${i + 1}`,
      ...(i === 0
        ? {
            beforeLabel: "Dia 1",
            pairAfterImage: { url: "/site-modelos/comparar-depois.svg", alt: "Depois 1" },
            afterLabel: "Semana 8",
            pairLabel: "Antes e depois · 8 semanas",
          }
        : {}),
      ...(i === 24
        ? {
            pairAfterImage: { url: "/site-modelos/comparar-depois.svg", alt: "Depois 25" },
          }
        : {}),
    }));

    const docWith26: SiteDocumentV2 = {
      ...created.draftDoc,
      blocks: created.draftDoc.blocks.map(b =>
        b.type === "gallery" ? { ...b, props: { ...b.props, items: items26 } } : b,
      ),
    };

    const rev1 = randomUUID();
    const savedInitial = await saveSitePageDraft("default", {
      slug: created.slug,
      doc: docWith26,
      baseRevision: created.draftRevision,
      nextRevision: rev1,
    });

    const toProva = applySiteTemplateToDocument(savedInitial.draftDoc, provaTemplate, {
      preserveContent: true,
      keepCurrentTheme: false,
    });
    assert.equal(toProva.doc.projects?.length, SITE_MAX_PROJECTS);
    assert.equal(toProva.truncatedProjectsCount, 2);

    const rev2 = randomUUID();
    await saveSitePageDraft("default", {
      slug: created.slug,
      doc: toProva.doc,
      baseRevision: savedInitial.draftRevision,
      nextRevision: rev2,
    });

    const reopenedInProva = await getSitePageRecord("default", created.slug);
    assert.ok(reopenedInProva);
    assert.equal(reopenedInProva.draftDoc.projects?.length, SITE_MAX_PROJECTS);

    const backToEstetica = applySiteTemplateToDocument(reopenedInProva.draftDoc, esteticaTemplate, {
      preserveContent: true,
      keepCurrentTheme: false,
    });
    assert.equal(backToEstetica.truncatedProjectsCount, 0);

    const rev3 = randomUUID();
    await saveSitePageDraft("default", {
      slug: created.slug,
      doc: backToEstetica.doc,
      baseRevision: reopenedInProva.draftRevision,
      nextRevision: rev3,
    });

    const reopenedInEstetica = await getSitePageRecord("default", created.slug);
    assert.ok(reopenedInEstetica);
    const finalGallery = reopenedInEstetica.draftDoc.blocks.find(b => b.type === "gallery");
    assert.ok(finalGallery && finalGallery.type === "gallery");
    assert.equal(finalGallery.props.items.length, 26);
    assert.equal(finalGallery.props.items[0]?.caption, "Foto real 1");
    assert.equal(finalGallery.props.items[0]?.pairLabel, "Antes e depois · 8 semanas");
    assert.equal(finalGallery.props.items[0]?.beforeLabel, "Dia 1");
    assert.equal(finalGallery.props.items[0]?.afterLabel, "Semana 8");
    assert.equal(finalGallery.props.items[0]?.pairAfterImage?.url, "/site-modelos/comparar-depois.svg");
    assert.equal(finalGallery.props.items[24]?.id, "foto-25");
    assert.equal(finalGallery.props.items[24]?.pairAfterImage?.url, "/site-modelos/comparar-depois.svg");
    assert.equal(finalGallery.props.items[25]?.id, "foto-26");
    assert.equal(finalGallery.props.items[25]?.caption, "Foto real 26");

    // Independentemente do limite de 24: 6 fotos com par antes/depois também preservam a segunda imagem
    const createdSix = await createSitePageRecord("default", {
      name: "Ateliê Seis Fotos",
      slug: "atelie-seis-fotos",
      template: "landing",
      templateId: esteticaTemplate.id,
    });
    const docWith6: SiteDocumentV2 = {
      ...createdSix.draftDoc,
      blocks: createdSix.draftDoc.blocks.map((b, blockIdx) =>
        blockIdx >= 0 && b.type === "gallery"
          ? {
              ...b,
              props: {
                ...b.props,
                items: b.props.items.map((it, idx) =>
                  idx === 0
                    ? {
                        ...it,
                        caption: "Antes e depois real",
                        beforeLabel: "Antes",
                        pairAfterImage: { url: "/site-modelos/comparar-depois.svg", alt: "Depois seis" },
                        afterLabel: "Depois",
                      }
                    : it,
                ),
              },
            }
          : b,
      ),
    };
    const savedSix = await saveSitePageDraft("default", {
      slug: createdSix.slug,
      doc: docWith6,
      baseRevision: createdSix.draftRevision,
      nextRevision: randomUUID(),
    });
    const sixToProva = applySiteTemplateToDocument(savedSix.draftDoc, provaTemplate, { preserveContent: true });
    const savedSixProva = await saveSitePageDraft("default", {
      slug: createdSix.slug,
      doc: sixToProva.doc,
      baseRevision: savedSix.draftRevision,
      nextRevision: randomUUID(),
    });
    const reopenedSixProva = await getSitePageRecord("default", createdSix.slug);
    assert.ok(reopenedSixProva);
    const sixBack = applySiteTemplateToDocument(reopenedSixProva.draftDoc, esteticaTemplate, { preserveContent: true });
    await saveSitePageDraft("default", {
      slug: createdSix.slug,
      doc: sixBack.doc,
      baseRevision: savedSixProva.draftRevision,
      nextRevision: randomUUID(),
    });
    const reopenedSixEstetica = await getSitePageRecord("default", createdSix.slug);
    assert.ok(reopenedSixEstetica);
    const finalSixGallery = reopenedSixEstetica.draftDoc.blocks.find(b => b.type === "gallery");
    assert.ok(finalSixGallery && finalSixGallery.type === "gallery");
    assert.equal(finalSixGallery.props.items.length, 6);
    assert.equal(finalSixGallery.props.items[0]?.pairAfterImage?.url, "/site-modelos/comparar-depois.svg");
    assert.equal(finalSixGallery.props.items[0]?.beforeLabel, "Antes");
    assert.equal(finalSixGallery.props.items[0]?.afterLabel, "Depois");
  } finally {
    if (prevOverride === undefined) delete process.env.COMAS_SITE_STORE_PATH;
    else process.env.COMAS_SITE_STORE_PATH = prevOverride;
    rmSync(dir, { recursive: true, force: true });
  }
});

test("reconciles project edits/additions/removals back to gallery and preserves metadata across Prova de Cor and Atelier round-trips", () => {
  const esteticaTemplate = findSiteTemplate("estetica_portfolio")!;
  const provaTemplate = findSiteTemplate("prova-de-cor-02")!;
  const atelierTemplate = findSiteTemplate("atelier-full-bleed")!;

  // 1. Edits in Prova de Cor 02 apply to returning gallery while keeping before/after and overflow items
  const source26 = buildSiteTemplateDocument(esteticaTemplate, { slug: "edicao", name: "Estúdio Edição" });
  const bigGallery = source26.blocks.find(b => b.type === "gallery")!;
  assert.equal(bigGallery.type, "gallery");
  bigGallery.props.items = Array.from({ length: 26 }, (_, i) => ({
    id: `foto-${i + 1}`,
    image: { url: "/site-modelos/comparar-antes.svg", alt: `Alt ${i + 1}` },
    caption: `Foto ${i + 1}`,
    ...(i === 0
      ? {
          beforeLabel: "Antes",
          pairAfterImage: { url: "/site-modelos/comparar-depois.svg", alt: "Depois 1" },
          afterLabel: "Depois",
        }
      : {}),
  }));

  const inProva = applySiteTemplateToDocument(source26, provaTemplate, { preserveContent: true }).doc;
  const editedProjects = (inProva.projects ?? [])
    .filter(p => p.id !== "foto-2")
    .map(p =>
      p.id === "foto-1"
        ? {
            ...p,
            title: "Foto 1 editada no portfólio",
            image: p.image ? { ...p.image, alt: "Alt editado" } : undefined,
          }
        : p,
    );
  editedProjects.push({
    id: "proj-novo",
    title: "Projeto novo",
    category: "Editorial",
    image: { url: "/site-modelos/portfolio-som.svg", alt: "Projeto novo" },
    presentation: "image",
  });

  const returned = applySiteTemplateToDocument({ ...inProva, projects: editedProjects }, esteticaTemplate, {
    preserveContent: true,
  }).doc;
  const returnedGallery = returned.blocks.find(b => b.type === "gallery");
  assert.ok(returnedGallery && returnedGallery.type === "gallery");
  assert.equal(returnedGallery.props.items.length, 26); // 24 - 1 removed + 1 added + 2 overflow
  assert.equal(returnedGallery.props.items[0]?.caption, "Foto 1 editada no portfólio");
  assert.equal(returnedGallery.props.items[0]?.image.alt, "Alt editado");
  assert.equal(returnedGallery.props.items[0]?.pairAfterImage?.url, "/site-modelos/comparar-depois.svg");
  assert.equal(returnedGallery.props.items[0]?.beforeLabel, "Antes");
  assert.equal(returnedGallery.props.items[0]?.afterLabel, "Depois");
  assert.ok(!returnedGallery.props.items.some(it => it.id === "foto-2"));
  assert.ok(returnedGallery.props.items.some(it => it.id === "proj-novo" && it.pairLabel === "Editorial"));
  assert.equal(returnedGallery.props.items[24]?.id, "foto-25");
  assert.equal(returnedGallery.props.items[25]?.id, "foto-26");

  // 2. Round-trip Prova de Cor 02 -> Estética -> Prova de Cor 02 preserves project metadata and imageless projects
  const provaBase = buildProvaDoc([
    {
      id: "p-som",
      title: "Identidade Sonora",
      category: "Áudio",
      year: "2025",
      description: "Descrição rica do projeto.",
      presentation: "disc",
      accentBg: "#112233",
      sceneBg: "#223344",
      sceneText: "#FFEECC",
      imageFit: "cover",
      image: { url: "/site-modelos/portfolio-som.svg", alt: "Capa disco" },
    },
    {
      id: "p-sem-foto",
      title: "Projeto só texto",
      category: "Consultoria",
      year: "2024",
      description: "Sem imagem de capa.",
      presentation: "book",
    },
  ]);
  const provaToEstetica = applySiteTemplateToDocument(provaBase, esteticaTemplate, { preserveContent: true }).doc;
  const esteticaBackToProva = applySiteTemplateToDocument(provaToEstetica, provaTemplate, {
    preserveContent: true,
  }).doc;
  assert.equal(esteticaBackToProva.projects?.length, 2);
  const restoredSom = esteticaBackToProva.projects?.find(p => p.id === "p-som");
  assert.ok(restoredSom);
  assert.equal(restoredSom.year, "2025");
  assert.equal(restoredSom.description, "Descrição rica do projeto.");
  assert.equal(restoredSom.presentation, "disc");
  assert.equal(restoredSom.accentBg, "#112233");
  assert.equal(restoredSom.sceneBg, "#223344");
  assert.equal(restoredSom.sceneText, "#FFEECC");
  assert.equal(restoredSom.imageFit, "cover");
  const restoredImageless = esteticaBackToProva.projects?.find(p => p.id === "p-sem-foto");
  assert.ok(restoredImageless);
  assert.equal(restoredImageless.title, "Projeto só texto");
  assert.equal(restoredImageless.presentation, "book");

  // 3. Round-trip Atelier Full-Bleed (gallery.compare) -> Prova de Cor -> Atelier Full-Bleed preserves compare pairs
  const atelierBase = buildSiteTemplateDocument(atelierTemplate, { slug: "atelier-rt", name: "Atelier RT" });
  const atelierGallery = atelierBase.blocks.find(b => b.type === "gallery")!;
  assert.equal(atelierGallery.type, "gallery");
  atelierGallery.props.items[0]!.image = { url: "/site-modelos/portfolio-som.svg", alt: "Antes real" };
  atelierGallery.props.items[0]!.pairAfterImage = {
    url: "/site-modelos/portfolio-cartaz.svg",
    alt: "Depois real",
  };
  atelierGallery.props.items[0]!.beforeLabel = "Antes real";
  atelierGallery.props.items[0]!.afterLabel = "Depois real";

  const atelierToProva = applySiteTemplateToDocument(atelierBase, provaTemplate, { preserveContent: true }).doc;
  const atelierBack = applySiteTemplateToDocument(atelierToProva, atelierTemplate, { preserveContent: true }).doc;
  const finalAtelierGallery = atelierBack.blocks.find(b => b.type === "gallery");
  assert.ok(finalAtelierGallery && finalAtelierGallery.type === "gallery");
  assert.equal(finalAtelierGallery.props.items[0]?.pairAfterImage?.url, "/site-modelos/portfolio-cartaz.svg");
  assert.equal(finalAtelierGallery.props.items[0]?.beforeLabel, "Antes real");
  assert.equal(finalAtelierGallery.props.items[0]?.afterLabel, "Depois real");
});

test("manual setBlockVariant round-trip and blocksWithSampleContent ignore hidden gallery sample items", () => {
  const esteticaTemplate = findSiteTemplate("estetica_portfolio")!;
  const provaTemplate = findSiteTemplate("prova-de-cor-02")!;
  const source26 = buildSiteTemplateDocument(esteticaTemplate, { slug: "variante-rt", name: "Variante RT" });
  const gBlock = source26.blocks.find(b => b.type === "gallery")!;
  assert.equal(gBlock.type, "gallery");
  gBlock.props.items = Array.from({ length: 26 }, (_, i) => ({
    id: `foto-${i + 1}`,
    image: { url: "/site-modelos/comparar-antes.svg", alt: `Alt ${i + 1}` },
    caption: `Foto ${i + 1}`,
    ...(i === 0
      ? {
          beforeLabel: "Antes",
          pairAfterImage: { url: "/site-modelos/comparar-depois.svg", alt: "Depois" },
          afterLabel: "Depois",
        }
      : {}),
  }));

  const toRail = setBlockVariant(source26, gBlock.id, "showcase_rail");
  assert.equal(toRail.projects?.length, SITE_MAX_PROJECTS);
  const editedRail: SiteDocumentV2 = {
    ...toRail,
    projects: toRail.projects?.map((p, idx) => (idx === 0 ? { ...p, title: "Título atualizado no trilho" } : p)),
  };
  const backFeatured = setBlockVariant(editedRail, gBlock.id, "featured");
  const featuredGallery = backFeatured.blocks.find(b => b.id === gBlock.id);
  assert.ok(featuredGallery && featuredGallery.type === "gallery");
  assert.equal(featuredGallery.props.items.length, 26);
  assert.equal(featuredGallery.props.items[0]?.caption, "Título atualizado no trilho");
  assert.equal(featuredGallery.props.items[0]?.pairAfterImage?.url, "/site-modelos/comparar-depois.svg");
  assert.equal(featuredGallery.props.items[25]?.id, "foto-26");

  // Switched estetica -> prova-de-cor-02 with user-replaced projects must not falsely flag hidden sample gallery items
  const esteticaSample = buildSiteTemplateDocument(esteticaTemplate, { slug: "sem-falso-positivo", name: "Limpo" });
  const switched = applySiteTemplateToDocument(esteticaSample, provaTemplate, { preserveContent: true }).doc;
  const customizedProjectsDoc: SiteDocumentV2 = {
    ...switched,
    projects: [
      {
        id: "real-1",
        title: "Projeto real",
        category: "Marca",
        year: "2026",
        presentation: "image",
        image: { url: "https://cdn.example.com/projeto-real.jpg", alt: "Projeto real" },
      },
    ],
  };
  const flagged = blocksWithSampleContent(customizedProjectsDoc);
  assert.ok(!flagged.some(b => b.type === "gallery"));
});

test("clearing all projects respects deletion on round-trip back to gallery and distinguishes [] from undefined", async () => {
  const prevOverride = process.env.COMAS_SITE_STORE_PATH;
  const dir = mkdtempSync(path.join(os.tmpdir(), "comas-pdc-clear-"));
  process.env.COMAS_SITE_STORE_PATH = path.join(dir, "site-pages.json");
  try {
    const esteticaTemplate = findSiteTemplate("estetica_portfolio")!;
    const provaTemplate = findSiteTemplate("prova-de-cor-02")!;

    // 1. Exact QA Caio flow: Estética 6 fotos -> Prova de Cor -> remover todos os 6 -> Estética -> voltar para Prova
    const created = await createSitePageRecord("default", {
      name: "Ateliê Zero Projetos",
      slug: "atelie-zero-projetos",
      template: "landing",
      templateId: esteticaTemplate.id,
    });
    const doc6: SiteDocumentV2 = {
      ...created.draftDoc,
      blocks: created.draftDoc.blocks.map(b =>
        b.type === "gallery"
          ? {
              ...b,
              props: {
                ...b.props,
                items: b.props.items.map((it, idx) =>
                  idx === 0
                    ? {
                        ...it,
                        beforeLabel: "Antes",
                        pairAfterImage: { url: "/site-modelos/comparar-depois.svg", alt: "Depois" },
                        afterLabel: "Depois",
                      }
                    : it,
                ),
              },
            }
          : b,
      ),
    };
    const savedInitial = await saveSitePageDraft("default", {
      slug: created.slug,
      doc: doc6,
      baseRevision: created.draftRevision,
      nextRevision: randomUUID(),
    });

    const toProva = applySiteTemplateToDocument(savedInitial.draftDoc, provaTemplate, { preserveContent: true }).doc;
    const savedProva = await saveSitePageDraft("default", {
      slug: created.slug,
      doc: toProva,
      baseRevision: savedInitial.draftRevision,
      nextRevision: randomUUID(),
    });

    const clearedDoc: SiteDocumentV2 = { ...savedProva.draftDoc, projects: [] };
    const savedCleared = await saveSitePageDraft("default", {
      slug: created.slug,
      doc: clearedDoc,
      baseRevision: savedProva.draftRevision,
      nextRevision: randomUUID(),
    });
    const reopenedCleared = await getSitePageRecord("default", created.slug);
    assert.ok(reopenedCleared);
    assert.deepEqual(reopenedCleared.draftDoc.projects, []);

    const backToEstetica = applySiteTemplateToDocument(reopenedCleared.draftDoc, esteticaTemplate, {
      preserveContent: true,
    }).doc;
    await saveSitePageDraft("default", {
      slug: created.slug,
      doc: backToEstetica,
      baseRevision: savedCleared.draftRevision,
      nextRevision: randomUUID(),
    });
    const reopenedEstetica = await getSitePageRecord("default", created.slug);
    assert.ok(reopenedEstetica);
    const esteticaGallery = reopenedEstetica.draftDoc.blocks.find(b => b.type === "gallery");
    assert.ok(esteticaGallery && esteticaGallery.type === "gallery");
    assert.equal(esteticaGallery.props.items.length, 0);
    assert.deepEqual(reopenedEstetica.draftDoc.projects, []);

    // Going back to Prova de Cor 02 after emptying does not resurrect example projects
    const backToProvaAgain = applySiteTemplateToDocument(reopenedEstetica.draftDoc, provaTemplate, {
      preserveContent: true,
    }).doc;
    assert.deepEqual(backToProvaAgain.projects, []);

    // 2. Clearing all 24 editable projects when there are 26 original items preserves ONLY overflow items (25 & 26)
    const source26 = buildSiteTemplateDocument(esteticaTemplate, { slug: "clear-26", name: "Clear 26" });
    const g26 = source26.blocks.find(b => b.type === "gallery")!;
    assert.equal(g26.type, "gallery");
    g26.props.items = Array.from({ length: 26 }, (_, i) => ({
      id: `foto-${i + 1}`,
      image: { url: "/site-modelos/comparar-antes.svg", alt: `Foto ${i + 1}` },
      caption: `Foto ${i + 1}`,
      ...(i === 0 || i === 24
        ? { pairAfterImage: { url: "/site-modelos/comparar-depois.svg", alt: `Depois ${i + 1}` } }
        : {}),
    }));
    const inProva26 = applySiteTemplateToDocument(source26, provaTemplate, { preserveContent: true }).doc;
    const backFromCleared26 = applySiteTemplateToDocument({ ...inProva26, projects: [] }, esteticaTemplate, {
      preserveContent: true,
    }).doc;
    const galleryAfterClear26 = backFromCleared26.blocks.find(b => b.type === "gallery");
    assert.ok(galleryAfterClear26 && galleryAfterClear26.type === "gallery");
    assert.equal(galleryAfterClear26.props.items.length, 2);
    assert.equal(galleryAfterClear26.props.items[0]?.id, "foto-25");
    assert.equal(galleryAfterClear26.props.items[0]?.pairAfterImage?.url, "/site-modelos/comparar-depois.svg");
    assert.equal(galleryAfterClear26.props.items[1]?.id, "foto-26");

    // 3. Missing collection (projects === undefined) leaves gallery items intact vs empty ([])
    const withUndefinedProjects: SiteDocumentV2 = {
      ...inProva26,
      projects: undefined,
    };
    const backUndefined = applySiteTemplateToDocument(withUndefinedProjects, esteticaTemplate, {
      preserveContent: true,
    }).doc;
    const galleryUndefined = backUndefined.blocks.find(b => b.type === "gallery");
    assert.ok(galleryUndefined && galleryUndefined.type === "gallery");
    assert.equal(galleryUndefined.props.items.length, 26);

    const railWithUndefinedProjects = setBlockVariant(withUndefinedProjects, g26.id, "showcase_rail");
    assert.equal(railWithUndefinedProjects.projects, undefined);
    const backVariantUndefined = setBlockVariant(railWithUndefinedProjects, g26.id, "featured");
    const featuredUndefined = backVariantUndefined.blocks.find(b => b.id === g26.id);
    assert.ok(featuredUndefined && featuredUndefined.type === "gallery");
    assert.equal(featuredUndefined.props.items.length, 26);

    // No-op setBlockVariant to showcase_rail when already showcase_rail with [] does not restore deleted projects
    const clearedRail: SiteDocumentV2 = { ...inProva26, projects: [] };
    const noopRail = setBlockVariant(clearedRail, g26.id, "showcase_rail");
    assert.deepEqual(noopRail.projects, []);
    const clearedToFeatured = setBlockVariant(noopRail, g26.id, "featured");
    const featuredAfterCleared = clearedToFeatured.blocks.find(b => b.id === g26.id);
    assert.ok(featuredAfterCleared && featuredAfterCleared.type === "gallery");
    assert.equal(featuredAfterCleared.props.items.length, 2);
    assert.equal(featuredAfterCleared.props.items[0]?.id, "foto-25");

    // 4. Reverse direction: Prova de Cor -> Estética -> delete all gallery items -> Prova de Cor keeps only imageless projects
    const provaMixed = buildProvaDoc([
      {
        id: "com-foto",
        title: "Projeto com foto",
        presentation: "image",
        image: { url: "/site-modelos/portfolio-som.svg", alt: "Com foto" },
      },
      {
        id: "sem-foto",
        title: "Projeto sem foto",
        presentation: "book",
      },
    ]);
    const inEsteticaMixed = applySiteTemplateToDocument(provaMixed, esteticaTemplate, { preserveContent: true }).doc;
    const emptiedEsteticaMixed: SiteDocumentV2 = {
      ...inEsteticaMixed,
      blocks: inEsteticaMixed.blocks.map(b =>
        b.type === "gallery" ? { ...b, props: { ...b.props, items: [] } } : b,
      ),
    };
    const backProvaMixed = applySiteTemplateToDocument(emptiedEsteticaMixed, provaTemplate, {
      preserveContent: true,
    }).doc;
    assert.equal(backProvaMixed.projects?.length, 1);
    assert.equal(backProvaMixed.projects?.[0]?.id, "sem-foto");
  } finally {
    if (prevOverride === undefined) delete process.env.COMAS_SITE_STORE_PATH;
    else process.env.COMAS_SITE_STORE_PATH = prevOverride;
    rmSync(dir, { recursive: true, force: true });
  }
});

test("preserves imageless projects and relative order when adding gallery photos up to SITE_MAX_PROJECTS", async () => {
  const prevOverride = process.env.COMAS_SITE_STORE_PATH;
  const dir = mkdtempSync(path.join(os.tmpdir(), "comas-pdc-imageless-"));
  process.env.COMAS_SITE_STORE_PATH = path.join(dir, "site-pages.json");
  try {
    const esteticaTemplate = findSiteTemplate("estetica_portfolio")!;
    const provaTemplate = findSiteTemplate("prova-de-cor-02")!;

    // 1. Exact QA Caio flow: 24 projects (1st imageless with description, 23 imaged) -> Estética -> add 1 photo -> Prova de Cor
    const initialProjects: SiteProjectItem[] = [
      {
        id: "proj-1",
        title: "Identidade Sem Foto",
        category: "Direção criativa",
        year: "2026",
        description: "Descrição exclusiva do primeiro projeto sem imagem.",
        presentation: "book",
      },
      ...Array.from({ length: 23 }, (_, idx) => ({
        id: `proj-${idx + 2}`,
        title: `Projeto ${idx + 2}`,
        category: "Design",
        year: "2026",
        presentation: "image" as const,
        image: { url: "/site-modelos/portfolio-som.svg", alt: `Projeto ${idx + 2}` },
      })),
    ];

    const created = await createSitePageRecord("default", {
      name: "Portfólio Sem Foto Primeiro",
      slug: "portfolio-sem-foto-primeiro",
      template: "landing",
      templateId: provaTemplate.id,
    });
    const savedInitial = await saveSitePageDraft("default", {
      slug: created.slug,
      doc: { ...created.draftDoc, projects: initialProjects },
      baseRevision: created.draftRevision,
      nextRevision: randomUUID(),
    });

    const toEstetica = applySiteTemplateToDocument(savedInitial.draftDoc, esteticaTemplate, {
      preserveContent: true,
    }).doc;
    const savedEstetica = await saveSitePageDraft("default", {
      slug: created.slug,
      doc: toEstetica,
      baseRevision: savedInitial.draftRevision,
      nextRevision: randomUUID(),
    });
    const reopenedEstetica = await getSitePageRecord("default", created.slug);
    assert.ok(reopenedEstetica);
    const esteticaGallery = reopenedEstetica.draftDoc.blocks.find(b => b.type === "gallery");
    assert.ok(esteticaGallery && esteticaGallery.type === "gallery");
    assert.equal(esteticaGallery.props.items.length, 23);

    // Control without adding photo: imageless project stays at index 0 with original description
    const controlBack = applySiteTemplateToDocument(reopenedEstetica.draftDoc, provaTemplate, {
      preserveContent: true,
    });
    assert.equal(controlBack.truncatedProjectsCount, 0);
    assert.equal(controlBack.doc.projects?.length, 24);
    assert.equal(controlBack.doc.projects?.[0]?.id, "proj-1");
    assert.equal(
      controlBack.doc.projects?.[0]?.description,
      "Descrição exclusiva do primeiro projeto sem imagem.",
    );

    // Now add a 24th photo in Estética, save, and switch back to Prova de Cor
    const esteticaWithNewPhoto: SiteDocumentV2 = {
      ...reopenedEstetica.draftDoc,
      blocks: reopenedEstetica.draftDoc.blocks.map(b =>
        b.type === "gallery"
          ? {
              ...b,
              props: {
                ...b.props,
                items: [
                  ...b.props.items,
                  {
                    id: "foto-nova",
                    image: { url: "/site-modelos/portfolio-cartaz.svg", alt: "Foto nova" },
                    caption: "Foto adicionada na galeria",
                  },
                ],
              },
            }
          : b,
      ),
    };
    const savedEsteticaAdded = await saveSitePageDraft("default", {
      slug: created.slug,
      doc: esteticaWithNewPhoto,
      baseRevision: savedEstetica.draftRevision,
      nextRevision: randomUUID(),
    });

    const backToProvaWith24Photos = applySiteTemplateToDocument(savedEsteticaAdded.draftDoc, provaTemplate, {
      preserveContent: true,
    });
    assert.equal(backToProvaWith24Photos.truncatedProjectsCount, 1);
    assert.equal(backToProvaWith24Photos.doc.projects?.length, SITE_MAX_PROJECTS);
    assert.equal(backToProvaWith24Photos.doc.projects?.[0]?.id, "proj-1");
    assert.equal(
      backToProvaWith24Photos.doc.projects?.[0]?.description,
      "Descrição exclusiva do primeiro projeto sem imagem.",
    );

    const savedBackProva = await saveSitePageDraft("default", {
      slug: created.slug,
      doc: backToProvaWith24Photos.doc,
      baseRevision: savedEsteticaAdded.draftRevision,
      nextRevision: randomUUID(),
    });
    const reopenedBackProva = await getSitePageRecord("default", created.slug);
    assert.ok(reopenedBackProva);
    assert.equal(reopenedBackProva.draftDoc.projects?.length, SITE_MAX_PROJECTS);
    assert.equal(reopenedBackProva.draftDoc.projects?.[0]?.id, "proj-1");
    assert.equal(
      reopenedBackProva.draftDoc.projects?.[0]?.description,
      "Descrição exclusiva do primeiro projeto sem imagem.",
    );
    const provaGallery = reopenedBackProva.draftDoc.blocks.find(b => b.type === "gallery");
    assert.ok(provaGallery && provaGallery.type === "gallery");
    assert.equal(provaGallery.props.syncedProjectsCount, 23);
    assert.equal(provaGallery.props.items.length, 24);
    assert.equal(provaGallery.props.items[23]?.id, "foto-nova");

    // Returning to Estética preserves all 24 photos (including foto-nova) and clears syncedProjectsCount
    const backEsteticaAgain = applySiteTemplateToDocument(reopenedBackProva.draftDoc, esteticaTemplate, {
      preserveContent: true,
    }).doc;
    const esteticaAgainGallery = backEsteticaAgain.blocks.find(b => b.type === "gallery");
    assert.ok(esteticaAgainGallery && esteticaAgainGallery.type === "gallery");
    assert.equal(esteticaAgainGallery.props.syncedProjectsCount, undefined);
    assert.equal(esteticaAgainGallery.props.items.length, 24);
    assert.equal(esteticaAgainGallery.props.items[23]?.id, "foto-nova");

    // Branch: deleting proj-1 in Prova de Cor still preserves foto-nova when returning to Estética
    const withoutImageless = {
      ...reopenedBackProva.draftDoc,
      projects: reopenedBackProva.draftDoc.projects?.filter(p => p.id !== "proj-1"),
    };
    const backEsteticaAfterDelete = applySiteTemplateToDocument(withoutImageless, esteticaTemplate, {
      preserveContent: true,
    }).doc;
    const esteticaAfterDeleteGallery = backEsteticaAfterDelete.blocks.find(b => b.type === "gallery");
    assert.ok(esteticaAfterDeleteGallery && esteticaAfterDeleteGallery.type === "gallery");
    assert.equal(esteticaAfterDeleteGallery.props.items.length, 24);
    assert.equal(esteticaAfterDeleteGallery.props.items[23]?.id, "foto-nova");

    // Save/reopen symmetry check on the draft revision
    assert.ok(savedBackProva.draftRevision);

    // 2. Imageless project at the end survives when a new photo is prepended in Estética
    const tailImagelessProjects: SiteProjectItem[] = [
      ...Array.from({ length: 23 }, (_, idx) => ({
        id: `imaged-${idx + 1}`,
        title: `Com foto ${idx + 1}`,
        presentation: "image" as const,
        image: { url: "/site-modelos/portfolio-som.svg", alt: `Com foto ${idx + 1}` },
      })),
      {
        id: "tail-sem-foto",
        title: "Último Sem Foto",
        description: "Texto do último projeto.",
        presentation: "book",
      },
    ];
    const tailDoc = buildProvaDoc(tailImagelessProjects);
    const tailInEstetica = applySiteTemplateToDocument(tailDoc, esteticaTemplate, { preserveContent: true }).doc;
    const tailWithPrepended: SiteDocumentV2 = {
      ...tailInEstetica,
      blocks: tailInEstetica.blocks.map(b =>
        b.type === "gallery"
          ? {
              ...b,
              props: {
                ...b.props,
                items: [
                  {
                    id: "foto-inicio",
                    image: { url: "/site-modelos/portfolio-cartaz.svg", alt: "No início" },
                    caption: "Nova no início",
                  },
                  ...b.props.items,
                ],
              },
            }
          : b,
      ),
    };
    const tailBack = applySiteTemplateToDocument(tailWithPrepended, provaTemplate, { preserveContent: true });
    assert.equal(tailBack.truncatedProjectsCount, 1);
    assert.equal(tailBack.doc.projects?.length, SITE_MAX_PROJECTS);
    assert.ok(
      tailBack.doc.projects?.some(
        p => p.id === "tail-sem-foto" && p.description === "Texto do último projeto.",
      ),
    );
    const tailGallery = tailBack.doc.blocks.find(b => b.type === "gallery");
    assert.ok(tailGallery && tailGallery.type === "gallery");
    assert.equal(tailGallery.props.syncedProjectsCount, 23);

    // 3. Relative order preserved for mixed [imageless, imaged, imageless]
    const mixedOrderDoc = buildProvaDoc([
      { id: "sem-1", title: "Sem 1", presentation: "book" },
      {
        id: "com-2",
        title: "Com 2",
        presentation: "image",
        image: { url: "/site-modelos/portfolio-som.svg", alt: "Com 2" },
      },
      { id: "sem-3", title: "Sem 3", presentation: "book" },
    ]);
    const mixedEstetica = applySiteTemplateToDocument(mixedOrderDoc, esteticaTemplate, { preserveContent: true }).doc;
    const mixedBack = applySiteTemplateToDocument(mixedEstetica, provaTemplate, { preserveContent: true }).doc;
    assert.deepEqual(
      mixedBack.projects?.map(p => p.id),
      ["sem-1", "com-2", "sem-3"],
    );
  } finally {
    if (prevOverride === undefined) delete process.env.COMAS_SITE_STORE_PATH;
    else process.env.COMAS_SITE_STORE_PATH = prevOverride;
    rmSync(dir, { recursive: true, force: true });
  }
});

test("editing imageless projects or clearing galleries never resurrects or duplicates photos on template or variant round-trips", async () => {
  const prevOverride = process.env.COMAS_SITE_STORE_PATH;
  const dir = mkdtempSync(path.join(os.tmpdir(), "comas-pdc-sync-boundary-"));
  process.env.COMAS_SITE_STORE_PATH = path.join(dir, "site-pages.json");
  try {
    const esteticaTemplate = findSiteTemplate("estetica_portfolio")!;
    const provaTemplate = findSiteTemplate("prova-de-cor-02")!;
    const linksTemplate = findSiteTemplate("links_bio")!;

    const makeDistinctItems = (count: number) =>
      Array.from({ length: count }, (_, idx) => ({
        id: `foto-${idx + 1}`,
        image: { url: `https://cdn.example.com/foto-${idx + 1}.jpg`, alt: `Alt ${idx + 1}` },
        caption: `Foto distinta ${idx + 1}`,
      }));

    // 1. Exact QA Caio blocker & control: 24 distinct photos -> Prova de Cor -> drop image 1 (+ delete 24) -> Estética
    const created24 = await createSitePageRecord("default", {
      name: "Ateliê 24 Fotos",
      slug: "atelie-24-fotos",
      template: "landing",
      templateId: esteticaTemplate.id,
    });
    const doc24: SiteDocumentV2 = {
      ...created24.draftDoc,
      blocks: created24.draftDoc.blocks.map(b =>
        b.type === "gallery" ? { ...b, props: { ...b.props, items: makeDistinctItems(24) } } : b,
      ),
    };
    const saved24 = await saveSitePageDraft("default", {
      slug: created24.slug,
      doc: doc24,
      baseRevision: created24.draftRevision,
      nextRevision: randomUUID(),
    });

    const toProva24 = applySiteTemplateToDocument(saved24.draftDoc, provaTemplate, { preserveContent: true });
    assert.equal(toProva24.truncatedProjectsCount, 0);
    assert.equal(toProva24.doc.projects?.length, 24);
    const savedProva24 = await saveSitePageDraft("default", {
      slug: created24.slug,
      doc: toProva24.doc,
      baseRevision: saved24.draftRevision,
      nextRevision: randomUUID(),
    });
    const reopenedProva24 = await getSitePageRecord("default", created24.slug);
    assert.ok(reopenedProva24);
    const provaGallery24 = reopenedProva24.draftDoc.blocks.find(b => b.type === "gallery");
    assert.ok(provaGallery24 && provaGallery24.type === "gallery");
    assert.equal(provaGallery24.props.syncedProjectsCount, 24);

    // 1a. Remove only image from project 1 (keeping title/description) and remove project 24 -> expect 22 photos
    const edited22Projects: SiteProjectItem[] = (reopenedProva24.draftDoc.projects ?? [])
      .filter(p => p.id !== "foto-24")
      .map(p => {
        if (p.id !== "foto-1") return p;
        const withoutImage = { ...p, description: "Descrição preservada sem imagem." };
        delete withoutImage.image;
        return withoutImage;
      });
    const savedEdited22 = await saveSitePageDraft("default", {
      slug: created24.slug,
      doc: { ...reopenedProva24.draftDoc, projects: edited22Projects },
      baseRevision: savedProva24.draftRevision,
      nextRevision: randomUUID(),
    });
    const reopenedEdited22 = await getSitePageRecord("default", created24.slug);
    assert.ok(reopenedEdited22);
    const backEstetica22 = applySiteTemplateToDocument(reopenedEdited22.draftDoc, esteticaTemplate, {
      preserveContent: true,
    }).doc;
    const savedBackEstetica22 = await saveSitePageDraft("default", {
      slug: created24.slug,
      doc: backEstetica22,
      baseRevision: savedEdited22.draftRevision,
      nextRevision: randomUUID(),
    });
    const reopenedEstetica22 = await getSitePageRecord("default", created24.slug);
    assert.ok(reopenedEstetica22);
    const gallery22 = reopenedEstetica22.draftDoc.blocks.find(b => b.type === "gallery");
    assert.ok(gallery22 && gallery22.type === "gallery");
    assert.equal(gallery22.props.syncedProjectsCount, undefined);
    assert.deepEqual(
      gallery22.props.items.map(it => it.id),
      Array.from({ length: 22 }, (_, i) => `foto-${i + 2}`),
    );
    assert.ok(!gallery22.props.items.some(it => it.id === "foto-24"));

    // 2. Control: keep project 24, remove only image from project 1 -> expect 23 photos without duplicate foto-24
    const control23Projects: SiteProjectItem[] = (reopenedProva24.draftDoc.projects ?? []).map(p => {
      if (p.id !== "foto-1") return p;
      const withoutImage = { ...p, description: "Sem foto no controle." };
      delete withoutImage.image;
      return withoutImage;
    });
    const controlSlug = "atelie-24-controle";
    const createdControl = await createSitePageRecord("default", {
      name: "Ateliê 24 Controle",
      slug: controlSlug,
      template: "landing",
      templateId: esteticaTemplate.id,
    });
    const savedControlInit = await saveSitePageDraft("default", {
      slug: controlSlug,
      doc: { ...reopenedProva24.draftDoc, slug: controlSlug, name: "Ateliê 24 Controle", projects: control23Projects },
      baseRevision: createdControl.draftRevision,
      nextRevision: randomUUID(),
    });
    const reopenedControl = await getSitePageRecord("default", controlSlug);
    assert.ok(reopenedControl);
    const backControlEstetica = applySiteTemplateToDocument(reopenedControl.draftDoc, esteticaTemplate, {
      preserveContent: true,
    }).doc;
    await saveSitePageDraft("default", {
      slug: controlSlug,
      doc: backControlEstetica,
      baseRevision: savedControlInit.draftRevision,
      nextRevision: randomUUID(),
    });
    const reopenedControlEstetica = await getSitePageRecord("default", controlSlug);
    assert.ok(reopenedControlEstetica);
    const gallery23 = reopenedControlEstetica.draftDoc.blocks.find(b => b.type === "gallery");
    assert.ok(gallery23 && gallery23.type === "gallery");
    assert.deepEqual(
      gallery23.props.items.map(it => it.id),
      Array.from({ length: 23 }, (_, i) => `foto-${i + 2}`),
    );
    assert.equal(new Set(gallery23.props.items.map(it => it.image.url)).size, 23);

    // 3. Legacy draft fallback (syncedProjectsCount === undefined) does not infer limit from imageless count
    const stripSyncedCount = (doc: SiteDocumentV2): SiteDocumentV2 => ({
      ...doc,
      blocks: doc.blocks.map(b => {
        if (b.type !== "gallery") return b;
        const props = { ...b.props };
        delete props.syncedProjectsCount;
        return { ...b, props };
      }),
    });
    const legacy22 = applySiteTemplateToDocument(
      stripSyncedCount({ ...reopenedProva24.draftDoc, projects: edited22Projects }),
      esteticaTemplate,
      { preserveContent: true },
    ).doc;
    const legacyGallery22 = legacy22.blocks.find(b => b.type === "gallery");
    assert.ok(legacyGallery22 && legacyGallery22.type === "gallery");
    assert.deepEqual(
      legacyGallery22.props.items.map(it => it.id),
      Array.from({ length: 22 }, (_, i) => `foto-${i + 2}`),
    );
    const legacy23 = applySiteTemplateToDocument(
      stripSyncedCount({ ...reopenedProva24.draftDoc, projects: control23Projects }),
      esteticaTemplate,
      { preserveContent: true },
    ).doc;
    const legacyGallery23 = legacy23.blocks.find(b => b.type === "gallery");
    assert.ok(legacyGallery23 && legacyGallery23.type === "gallery");
    assert.deepEqual(
      legacyGallery23.props.items.map(it => it.id),
      Array.from({ length: 23 }, (_, i) => `foto-${i + 2}`),
    );
    assert.equal(new Set(legacyGallery23.props.items.map(it => it.image.url)).size, 23);

    // 4. 26-photo overflow + imageless edit preserves foto-25 and foto-26 once without resurrecting foto-24
    const base26 = buildSiteTemplateDocument(esteticaTemplate, { slug: "overflow-26", name: "Overflow 26" });
    const doc26: SiteDocumentV2 = {
      ...base26,
      blocks: base26.blocks.map(b =>
        b.type === "gallery" ? { ...b, props: { ...b.props, items: makeDistinctItems(26) } } : b,
      ),
    };
    const prova26 = applySiteTemplateToDocument(doc26, provaTemplate, { preserveContent: true });
    assert.equal(prova26.truncatedProjectsCount, 2);
    const prova26Gallery = prova26.doc.blocks.find(b => b.type === "gallery");
    assert.ok(prova26Gallery && prova26Gallery.type === "gallery");
    assert.equal(prova26Gallery.props.syncedProjectsCount, 24);

    const edited26Without24: SiteProjectItem[] = (prova26.doc.projects ?? [])
      .filter(p => p.id !== "foto-24")
      .map(p => {
        if (p.id !== "foto-1") return p;
        const copy = { ...p };
        delete copy.image;
        return copy;
      });
    const back26Without24 = applySiteTemplateToDocument(
      { ...prova26.doc, projects: edited26Without24 },
      esteticaTemplate,
      { preserveContent: true },
    ).doc;
    const back26Without24Gallery = back26Without24.blocks.find(b => b.type === "gallery");
    assert.ok(back26Without24Gallery && back26Without24Gallery.type === "gallery");
    assert.deepEqual(
      back26Without24Gallery.props.items.map(it => it.id),
      [...Array.from({ length: 22 }, (_, i) => `foto-${i + 2}`), "foto-25", "foto-26"],
    );

    const edited26Keeping24: SiteProjectItem[] = (prova26.doc.projects ?? []).map(p => {
      if (p.id !== "foto-1") return p;
      const copy = { ...p };
      delete copy.image;
      return copy;
    });
    const back26Keeping24 = applySiteTemplateToDocument(
      { ...prova26.doc, projects: edited26Keeping24 },
      esteticaTemplate,
      { preserveContent: true },
    ).doc;
    const back26Keeping24Gallery = back26Keeping24.blocks.find(b => b.type === "gallery");
    assert.ok(back26Keeping24Gallery && back26Keeping24Gallery.type === "gallery");
    assert.deepEqual(
      back26Keeping24Gallery.props.items.map(it => it.id),
      [...Array.from({ length: 23 }, (_, i) => `foto-${i + 2}`), "foto-25", "foto-26"],
    );
    assert.equal(new Set(back26Keeping24Gallery.props.items.map(it => it.image.url)).size, 25);

    // 5a. Follow-up round-trip from step 1's returned Estética (22 photos + hidden imageless foto-1)
    const backToProvaAgain = applySiteTemplateToDocument(reopenedEstetica22.draftDoc, provaTemplate, {
      preserveContent: true,
    });
    assert.equal(backToProvaAgain.truncatedProjectsCount, 0);
    assert.equal(backToProvaAgain.doc.projects?.length, 23);
    assert.equal(backToProvaAgain.doc.projects?.[0]?.id, "foto-1");
    assert.equal(backToProvaAgain.doc.projects?.[0]?.image, undefined);
    assert.equal(backToProvaAgain.doc.projects?.[0]?.description, "Descrição preservada sem imagem.");
    const backToProvaAgainGallery = backToProvaAgain.doc.blocks.find(b => b.type === "gallery");
    assert.ok(backToProvaAgainGallery && backToProvaAgainGallery.type === "gallery");
    assert.equal(backToProvaAgainGallery.props.syncedProjectsCount, 22);

    const edited20Projects: SiteProjectItem[] = (backToProvaAgain.doc.projects ?? [])
      .filter(p => p.id !== "foto-23")
      .map(p => {
        if (p.id !== "foto-2") return p;
        const copy = { ...p };
        delete copy.image;
        return copy;
      });
    const backEstetica20 = applySiteTemplateToDocument(
      { ...backToProvaAgain.doc, projects: edited20Projects },
      esteticaTemplate,
      { preserveContent: true },
    ).doc;
    const gallery20 = backEstetica20.blocks.find(b => b.type === "gallery");
    assert.ok(gallery20 && gallery20.type === "gallery");
    assert.deepEqual(
      gallery20.props.items.map(it => it.id),
      Array.from({ length: 20 }, (_, i) => `foto-${i + 3}`),
    );
    assert.ok(savedBackEstetica22.draftRevision);

    // 5b. Estética (6 photos) -> Prova de Cor -> delete 2 imaged and add 20 imageless (24 total) -> Estética yields 4
    const base6 = buildSiteTemplateDocument(esteticaTemplate, { slug: "six-plus-20", name: "Seis + Vinte" });
    const doc6: SiteDocumentV2 = {
      ...base6,
      blocks: base6.blocks.map(b =>
        b.type === "gallery" ? { ...b, props: { ...b.props, items: makeDistinctItems(6) } } : b,
      ),
    };
    const prova6 = applySiteTemplateToDocument(doc6, provaTemplate, { preserveContent: true }).doc;
    const mixed24: SiteProjectItem[] = [
      ...(prova6.projects ?? []).slice(0, 4),
      ...Array.from({ length: 20 }, (_, idx) => ({
        id: `sem-foto-extra-${idx + 1}`,
        title: `Extra sem foto ${idx + 1}`,
        presentation: "book" as const,
      })),
    ];
    assert.equal(mixed24.length, SITE_MAX_PROJECTS);
    const estetica4 = applySiteTemplateToDocument({ ...prova6, projects: mixed24 }, esteticaTemplate, {
      preserveContent: true,
    }).doc;
    const gallery4 = estetica4.blocks.find(b => b.type === "gallery");
    assert.ok(gallery4 && gallery4.type === "gallery");
    assert.deepEqual(
      gallery4.props.items.map(it => it.id),
      ["foto-1", "foto-2", "foto-3", "foto-4"],
    );

    // 6. setBlockVariant parity: 24-photo round-trip + empty gallery -> showcase_rail
    const g24Block = doc24.blocks.find(b => b.type === "gallery")!;
    const variantRail24 = setBlockVariant(doc24, g24Block.id, "showcase_rail");
    const variantRailGallery = variantRail24.blocks.find(b => b.id === g24Block.id);
    assert.ok(variantRailGallery && variantRailGallery.type === "gallery");
    assert.equal(variantRailGallery.props.syncedProjectsCount, 24);

    const variantEdited22: SiteProjectItem[] = (variantRail24.projects ?? [])
      .filter(p => p.id !== "foto-24")
      .map(p => {
        if (p.id !== "foto-1") return p;
        const copy = { ...p };
        delete copy.image;
        return copy;
      });
    const variantBack22 = setBlockVariant({ ...variantRail24, projects: variantEdited22 }, g24Block.id, "featured");
    const variantBack22Gallery = variantBack22.blocks.find(b => b.id === g24Block.id);
    assert.ok(variantBack22Gallery && variantBack22Gallery.type === "gallery");
    assert.deepEqual(
      variantBack22Gallery.props.items.map(it => it.id),
      Array.from({ length: 22 }, (_, i) => `foto-${i + 2}`),
    );

    const variantControl23Projects: SiteProjectItem[] = (variantRail24.projects ?? []).map(p => {
      if (p.id !== "foto-1") return p;
      const copy = { ...p };
      delete copy.image;
      return copy;
    });
    const variantBack23 = setBlockVariant(
      { ...variantRail24, projects: variantControl23Projects },
      g24Block.id,
      "featured",
    );
    const variantBack23Gallery = variantBack23.blocks.find(b => b.id === g24Block.id);
    assert.ok(variantBack23Gallery && variantBack23Gallery.type === "gallery");
    assert.deepEqual(
      variantBack23Gallery.props.items.map(it => it.id),
      Array.from({ length: 23 }, (_, i) => `foto-${i + 2}`),
    );

    // Clearing gallery items to [] when doc.projects has [com-foto, sem-foto] and toggling to showcase_rail
    const docMixedWithClearedGallery: SiteDocumentV2 = {
      ...doc6,
      projects: [
        {
          id: "com-foto",
          title: "Com foto",
          presentation: "image",
          image: { url: "https://cdn.example.com/com-foto.jpg", alt: "Com foto" },
        },
        {
          id: "sem-foto",
          title: "Sem foto",
          presentation: "book",
        },
      ],
      blocks: doc6.blocks.map(b =>
        b.type === "gallery" ? { ...b, variant: "featured", props: { ...b.props, items: [] } } : b,
      ),
    };
    const clearedGBlock = docMixedWithClearedGallery.blocks.find(b => b.type === "gallery")!;
    const backRailCleared = setBlockVariant(docMixedWithClearedGallery, clearedGBlock.id, "showcase_rail");
    assert.deepEqual(
      backRailCleared.projects?.map(p => p.id),
      ["sem-foto"],
    );
    const backRailClearedBlock = backRailCleared.blocks.find(b => b.id === clearedGBlock.id);
    assert.ok(backRailClearedBlock && backRailClearedBlock.type === "gallery");
    assert.equal(backRailClearedBlock.props.syncedProjectsCount, 0);

    // 7. Estética (6 user photos) -> Links da Bio -> Prova de Cor -> Estética preserves user photos
    const inLinks = applySiteTemplateToDocument(doc6, linksTemplate, { preserveContent: true }).doc;
    const linksToProva = applySiteTemplateToDocument(inLinks, provaTemplate, { preserveContent: true }).doc;
    assert.deepEqual(
      linksToProva.projects?.map(p => p.id),
      ["foto-1", "foto-2", "foto-3", "foto-4", "foto-5", "foto-6"],
    );
    const linksProvaGallery = linksToProva.blocks.find(b => b.type === "gallery");
    assert.ok(linksProvaGallery && linksProvaGallery.type === "gallery");
    assert.equal(linksProvaGallery.props.syncedProjectsCount, 6);
    const backFromLinksProva = applySiteTemplateToDocument(linksToProva, esteticaTemplate, {
      preserveContent: true,
    }).doc;
    const backFromLinksGallery = backFromLinksProva.blocks.find(b => b.type === "gallery");
    assert.ok(backFromLinksGallery && backFromLinksGallery.type === "gallery");
    assert.deepEqual(
      backFromLinksGallery.props.items.map(it => it.id),
      ["foto-1", "foto-2", "foto-3", "foto-4", "foto-5", "foto-6"],
    );
  } finally {
    if (prevOverride === undefined) delete process.env.COMAS_SITE_STORE_PATH;
    else process.env.COMAS_SITE_STORE_PATH = prevOverride;
    rmSync(dir, { recursive: true, force: true });
  }
});
