import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import SitePageView from "@/components/site/SitePageView";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import { applyAiText, blockTextForAi } from "./aiText";
import { projectV2ToV1Page } from "./migrate";
import {
  extractSiteDocumentImageUrls,
  normalizeSiteDocumentV2,
  SITE_THEME_PRESETS,
  stableDocumentFingerprint,
  type SiteDocumentV2,
  type SiteProjectItem,
} from "./schema";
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
