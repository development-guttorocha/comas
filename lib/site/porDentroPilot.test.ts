import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import SitePageView from "@/components/site/SitePageView";
import { DEFAULT_SOCIAL_THEME, NEUTRAL_SOCIAL_THEME } from "@/lib/social/presets";
import type { SocialTheme } from "@/lib/social/types";
import { projectV2ToV1Page } from "./migrate";
import type { SitePostPreview } from "./renderData";
import { metadataForSitePage } from "./renderData";
import {
  auditSitePublishReadiness,
  isPorDentroPilotDocument,
  resolvePilotContact,
  validateSiteEmail,
} from "./publishReadiness";
import {
  normalizeSiteDocumentV2,
  stableDocumentFingerprint,
  type SiteDocumentV2,
} from "./schema";
import {
  createSitePageRecord,
  discardSitePageDraft,
  getSitePageRecord,
  publishSitePage,
  saveSitePageDraft,
  SitePageValidationError,
} from "./store";
import { applySiteTemplateToDocument } from "./switchTemplate";
import { buildSiteTemplateDocument, findSiteTemplate } from "./templates";

const HORIZONTE_THEME: SocialTheme = {
  ...DEFAULT_SOCIAL_THEME,
  brandName: "Estúdio Horizonte",
  handle: "@estudiohorizonte",
  whatsappNumber: "+55 11 90000-0000",
};

function renderPage(
  doc: SiteDocumentV2,
  theme: SocialTheme | null = HORIZONTE_THEME,
  options: { previewBanner?: boolean; isEditorPreview?: boolean; recentPosts?: SitePostPreview[] } = {},
): string {
  return renderToStaticMarkup(
    createElement(SitePageView, {
      page: projectV2ToV1Page(doc, true),
      doc,
      theme,
      recentPosts: options.recentPosts ?? [],
      ...(options.previewBanner ? { previewBanner: true } : {}),
      ...(options.isEditorPreview ? { isEditorPreview: true } : {}),
    }),
  );
}

async function withTempStore(fn: () => Promise<void>) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "izibizi-por-dentro-"));
  const previous = {
    path: process.env.COMAS_SITE_STORE_PATH,
    url: process.env.SUPABASE_URL,
    pubUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    svcKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    secKey: process.env.SUPABASE_SECRET_KEY,
  };
  process.env.COMAS_SITE_STORE_PATH = path.join(dir, "site-pages.json");
  delete process.env.SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.SUPABASE_SECRET_KEY;
  try {
    await fn();
  } finally {
    if (previous.path === undefined) delete process.env.COMAS_SITE_STORE_PATH;
    else process.env.COMAS_SITE_STORE_PATH = previous.path;
    if (previous.url !== undefined) process.env.SUPABASE_URL = previous.url;
    if (previous.pubUrl !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = previous.pubUrl;
    if (previous.svcKey !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = previous.svcKey;
    if (previous.secKey !== undefined) process.env.SUPABASE_SECRET_KEY = previous.secKey;
    await rm(dir, { recursive: true, force: true });
  }
}

test("PD-01: clean pilot creation, persistence across reload, publication and full mobile media without orphan controls", async () => {
  await withTempStore(async () => {
    const created = await createSitePageRecord("default", {
      name: "Mapa de leitura",
      slug: "mapa-de-leitura",
      template: "landing",
      templateId: "por-dentro-caso",
      startMode: "blank",
    });

    assert.equal(isPorDentroPilotDocument(created.draftDoc), true);
    assert.equal(created.draftDoc.pilot?.startMode, "blank");
    assert.ok(created.draftDoc.pilot?.createdAt);
    assert.equal(created.draftDoc.brandDisplayName, undefined);

    const initialAudit = auditSitePublishReadiness(created.draftDoc, {
      brandName: HORIZONTE_THEME.brandName,
      brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
    });
    assert.equal(initialAudit.ready, false);
    assert.equal(initialAudit.hasSampleContent, false);
    assert.deepEqual(
      initialAudit.issues.map(i => i.blockId),
      ["capa", "contexto", "contribuicao", "galeria"],
    );

    await assert.rejects(
      () =>
        publishSitePage("default", {
          slug: created.slug,
          baseRevision: created.draftRevision,
          brandName: HORIZONTE_THEME.brandName,
          brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
        }),
      (err: unknown) =>
        err instanceof SitePageValidationError && err.code === "publish_blocked",
    );

    const editedDoc: SiteDocumentV2 = {
      ...created.draftDoc,
      blocks: created.draftDoc.blocks.map(block => {
        if (block.id === "capa" && block.type === "hero") {
          return {
            ...block,
            props: { ...block.props, title: "Mapa de leitura", subtitle: "" },
          };
        }
        if (block.id === "contexto" && block.type === "content") {
          return {
            ...block,
            props: {
              ...block.props,
              body: "Leitores tinham dificuldade para localizar eventos.",
            },
          };
        }
        if (block.id === "contribuicao" && block.type === "content") {
          return {
            ...block,
            props: {
              ...block.props,
              body: "Redesenhei a navegação e a listagem de eventos.",
            },
          };
        }
        if (block.id === "galeria" && block.type === "gallery") {
          return {
            ...block,
            props: {
              ...block.props,
              items: [
                {
                  id: "tela-1",
                  image: { url: "/social-media/mapa-leitura.webp", alt: "Tela final do mapa" },
                },
              ],
            },
          };
        }
        return block;
      }),
    };

    const saved = await saveSitePageDraft("default", {
      slug: created.slug,
      doc: editedDoc,
      baseRevision: created.draftRevision,
      brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
    });
    const reloaded = await getSitePageRecord("default", created.slug);
    assert.ok(reloaded);
    assert.equal(reloaded.draftDoc.blocks.find(b => b.id === "capa")?.type, "hero");

    const published = await publishSitePage("default", {
      slug: created.slug,
      baseRevision: saved.draftRevision,
      brandName: HORIZONTE_THEME.brandName,
      brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
    });
    assert.ok(published.publishedDoc);
    assert.equal(published.hasUnpublishedChanges, false);

    const html = renderPage(published.publishedDoc);
    assert.match(html, /Mapa de leitura/);
    assert.match(html, /Leitores tinham dificuldade para localizar eventos\./);
    assert.match(html, /Redesenhei a navegação e a listagem de eventos\./);
    assert.match(html, /src="\/social-media\/mapa-leitura\.webp"/);
    assert.match(html, /object-contain/);
    assert.match(html, /h-auto w-full/);
    assert.doesNotMatch(html, /aspect-\[4\/5\][^"]*mapa-leitura/);
    assert.doesNotMatch(html, /Texto em Ciclo|SOLARA|@estudiohorizonte|Horários|Onde/);

    // Clearing contribuicao.body while leaving a step filled must still block publication (PD-01).
    const emptyBodyWithStep: SiteDocumentV2 = {
      ...published.draftDoc,
      blocks: published.draftDoc.blocks.map(block =>
        block.id === "contribuicao" && block.type === "content"
          ? {
              ...block,
              props: {
                ...block.props,
                body: "",
                steps: [{ id: "etapa-propria", title: "Pesquisa", description: "Entrevistas com 6 clientes." }],
              },
            }
          : block,
      ),
    };
    const emptyBodyAudit = auditSitePublishReadiness(emptyBodyWithStep, {
      brandName: HORIZONTE_THEME.brandName,
      brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
    });
    assert.equal(emptyBodyAudit.ready, false);
    assert.ok(
      emptyBodyAudit.issues.some(
        i => i.blockId === "contribuicao" && i.fieldPath === "body" && i.reason === "missing_required",
      ),
    );
    await assert.rejects(
      () =>
        publishSitePage("default", {
          slug: created.slug,
          doc: emptyBodyWithStep,
          baseRevision: published.draftRevision,
          brandName: HORIZONTE_THEME.brandName,
          brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
        }),
      (err: unknown) =>
        err instanceof SitePageValidationError &&
        err.code === "publish_blocked" &&
        Boolean(err.issues?.some(i => i.blockId === "contribuicao" && i.fieldPath === "body")),
    );
  });
});

test("PD-02: blank pilot allows legitimate short terms like Identidade visual while catching sample phrases with altered punctuation or numerals", async () => {
  await withTempStore(async () => {
    const created = await createSitePageRecord("default", {
      name: "Identidade visual",
      slug: "identidade-visual",
      template: "landing",
      templateId: "por-dentro-caso",
      startMode: "blank",
    });

    const ownIdentityCase: SiteDocumentV2 = {
      ...created.draftDoc,
      blocks: created.draftDoc.blocks.map(block => {
        if (block.id === "capa" && block.type === "hero") {
          return { ...block, props: { ...block.props, title: "Identidade visual", subtitle: "Marca própria do estúdio" } };
        }
        if (block.id === "contexto" && block.type === "content") {
          return { ...block, props: { ...block.props, body: "Cliente precisava organizar sua identidade visual." } };
        }
        if (block.id === "contribuicao" && block.type === "content") {
          return {
            ...block,
            props: {
              ...block.props,
              body: "Desenhei sistema gráfico completo.",
              steps: [
                { id: "p-1", title: "Pesquisa", description: "Entrevistas com a equipe comercial." },
                { id: "p-2", title: "Entrega", description: "Manual tipográfico e peças impressas." },
              ],
            },
          };
        }
        if (block.id === "galeria" && block.type === "gallery") {
          return {
            ...block,
            props: { ...block.props, items: [{ id: "g-1", image: { url: "/social-media/id.webp", alt: "Manual pronto" } }] },
          };
        }
        return block;
      }),
    };

    const ownAudit = auditSitePublishReadiness(ownIdentityCase, {
      brandName: HORIZONTE_THEME.brandName,
      brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
    });
    assert.equal(ownAudit.ready, true);
    assert.equal(ownAudit.issues.length, 0);

    const published = await publishSitePage("default", {
      slug: created.slug,
      doc: ownIdentityCase,
      baseRevision: created.draftRevision,
      brandName: HORIZONTE_THEME.brandName,
      brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
    });
    assert.ok(published.publishedDoc);
  });
});

test("PD-02: sample pilot blocks partially edited items and only publishes after replacing every visible sample", async () => {
  await withTempStore(async () => {
    const created = await createSitePageRecord("default", {
      name: "Caso Exemplo",
      slug: "caso-exemplo",
      template: "landing",
      templateId: "por-dentro-caso",
      startMode: "sample",
    });

    const initial = auditSitePublishReadiness(created.draftDoc, {
      brandName: HORIZONTE_THEME.brandName,
      brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
    });
    assert.equal(initial.ready, false);
    assert.equal(initial.hasSampleContent, true);
    assert.ok(initial.issues.some(i => i.fieldPath === "title" && i.blockId === "capa"));
    assert.ok(initial.issues.some(i => i.fieldPath === "steps.etapa-2.title" && i.blockId === "contribuicao"));
    assert.ok(initial.issues.some(i => i.fieldPath === "items.tela-exemplo-1.image" && i.blockId === "galeria"));

    // Replace all top-level required fields + first item of steps, leaving etapa-2 and etapa-3 intact.
    const partialDoc: SiteDocumentV2 = {
      ...created.draftDoc,
      blocks: created.draftDoc.blocks.map(block => {
        if (block.id === "capa" && block.type === "hero") {
          return {
            ...block,
            props: {
              ...block.props,
              title: "Mapa de leitura",
              subtitle: "Caso real no celular",
            },
          };
        }
        if (block.id === "contexto" && block.type === "content") {
          return {
            ...block,
            props: {
              ...block.props,
              body: "Leitores tinham dificuldade para localizar eventos.",
            },
          };
        }
        if (block.id === "contribuicao" && block.type === "content") {
          return {
            ...block,
            props: {
              ...block.props,
              body: "Redesenhei a navegação e a listagem de eventos.",
              steps: (block.props.steps ?? []).map((step, idx) =>
                idx === 0
                  ? { ...step, title: "Entrevistas iniciais", description: "Ouvi seis leitores reais." }
                  : step,
              ),
            },
          };
        }
        if (block.id === "galeria" && block.type === "gallery") {
          return {
            ...block,
            props: {
              ...block.props,
              items: [
                {
                  id: "tela-exemplo-1",
                  image: { url: "/social-media/mapa-real.webp", alt: "Tela real do mapa" },
                },
              ],
            },
          };
        }
        return block;
      }),
    };

    const savedPartial = await saveSitePageDraft("default", {
      slug: created.slug,
      doc: partialDoc,
      baseRevision: created.draftRevision,
    });

    const partialReadiness = auditSitePublishReadiness(savedPartial.draftDoc, {
      brandName: HORIZONTE_THEME.brandName,
      brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
    });
    assert.equal(partialReadiness.ready, false);
    assert.ok(!partialReadiness.issues.some(i => i.fieldPath === "steps.etapa-1.title"));
    assert.ok(partialReadiness.issues.some(i => i.fieldPath === "steps.etapa-2.title"));
    assert.ok(partialReadiness.issues.some(i => i.fieldPath === "steps.etapa-3.description"));

    // Punctuation or numeral tweaks on sample phrase must still be blocked (PD-02).
    for (const alteredStepTitle of [
      "Validação com cinco testes no celular.",
      "Validação com 5 testes no celular",
      "3. Validação com cinco testes no celular!",
    ]) {
      const alteredDoc: SiteDocumentV2 = {
        ...partialDoc,
        blocks: partialDoc.blocks.map(block => {
          if (block.id === "contribuicao" && block.type === "content") {
            return {
              ...block,
              props: {
                ...block.props,
                steps: [
                  { id: "etapa-1", title: "Entrevistas iniciais", description: "Ouvi seis leitores reais." },
                  { id: "etapa-3", title: alteredStepTitle, description: "Descrição própria desta etapa." },
                ],
              },
            };
          }
          return block;
        }),
      };
      const alteredAudit = auditSitePublishReadiness(alteredDoc, {
        brandName: HORIZONTE_THEME.brandName,
        brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
      });
      assert.equal(alteredAudit.ready, false, `expected ${alteredStepTitle} to be blocked`);
      assert.ok(
        alteredAudit.issues.some(i => i.fieldPath === "steps.etapa-3.title" && i.reason === "sample"),
        `expected steps.etapa-3.title sample issue for ${alteredStepTitle}`,
      );
    }

    // Also test a multi-item offers block with only the 1st item replaced.
    const aestheticsTemplate = findSiteTemplate("estetica_portfolio")!;
    const offersBlock = structuredClone(aestheticsTemplate.blocks.find(b => b.type === "offers")!);
    if (offersBlock.type === "offers") {
      offersBlock.props.items[0]!.title = "Consultoria de navegação";
      offersBlock.props.items[0]!.description = "Escopo próprio.";
      offersBlock.props.items[0]!.tags = ["Remoto"];
    }
    const withPartialOffers: SiteDocumentV2 = {
      ...savedPartial.draftDoc,
      blocks: [
        ...savedPartial.draftDoc.blocks.slice(0, -1),
        offersBlock,
        savedPartial.draftDoc.blocks.at(-1)!,
      ],
    };
    const offersReadiness = auditSitePublishReadiness(withPartialOffers, {
      brandName: HORIZONTE_THEME.brandName,
      brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
    });
    assert.ok(offersReadiness.issues.some(i => i.fieldPath === "items.servico-2.title"));
    assert.ok(offersReadiness.issues.some(i => i.fieldPath === "items.servico-3.description"));
    assert.ok(!offersReadiness.issues.some(i => i.fieldPath === "items.servico-1.title"));

    await assert.rejects(
      () =>
        publishSitePage("default", {
          slug: created.slug,
          doc: partialDoc,
          baseRevision: savedPartial.draftRevision,
          brandName: HORIZONTE_THEME.brandName,
          brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
        }),
      (err: unknown) =>
        err instanceof SitePageValidationError &&
        err.code === "publish_blocked" &&
        Boolean(err.issues?.some(i => i.fieldPath === "steps.etapa-2.title")),
    );

    const afterRejected = await getSitePageRecord("default", created.slug);
    assert.equal(afterRejected?.publishedDoc, null);

    // Replace remaining sample steps and publish.
    const cleanDoc: SiteDocumentV2 = {
      ...partialDoc,
      blocks: partialDoc.blocks.map(block => {
        if (block.id === "contribuicao" && block.type === "content") {
          return {
            ...block,
            props: {
              ...block.props,
              steps: [
                { id: "etapa-1", title: "Entrevistas iniciais", description: "Ouvi seis leitores reais." },
              ],
            },
          };
        }
        return block;
      }),
    };
    const published = await publishSitePage("default", {
      slug: created.slug,
      doc: cleanDoc,
      baseRevision: afterRejected!.draftRevision,
      brandName: HORIZONTE_THEME.brandName,
      brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
    });
    assert.ok(published.publishedDoc);
    const html = renderPage(published.publishedDoc);
    assert.doesNotMatch(html, /Via · Agenda|exemplo/i);
    assert.match(html, /Mapa de leitura/);
  });
});

test("PD-03: template swap persists pilot identity and hidden required blocks across reload, blocks partial restores, and supports discard/undo", async () => {
  await withTempStore(async () => {
    const created = await createSitePageRecord("default", {
      name: "Caso PD03",
      slug: "caso-pd03",
      template: "landing",
      templateId: "por-dentro-caso",
      startMode: "blank",
    });

    const filledDoc: SiteDocumentV2 = {
      ...created.draftDoc,
      blocks: created.draftDoc.blocks.map(block => {
        if (block.id === "capa" && block.type === "hero") {
          return { ...block, props: { ...block.props, title: "Mapa de leitura" } };
        }
        if (block.id === "contexto" && block.type === "content") {
          return { ...block, props: { ...block.props, body: "Contexto real." } };
        }
        if (block.id === "contribuicao" && block.type === "content") {
          return { ...block, props: { ...block.props, body: "Contribuição real." } };
        }
        if (block.id === "galeria" && block.type === "gallery") {
          return {
            ...block,
            props: {
              ...block.props,
              items: [{ id: "tela-1", image: { url: "/social-media/tela-pd03.webp", alt: "Tela PD03" } }],
            },
          };
        }
        return block;
      }),
    };

    const initialPublished = await publishSitePage("default", {
      slug: created.slug,
      doc: filledDoc,
      baseRevision: created.draftRevision,
      brandName: HORIZONTE_THEME.brandName,
      brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
    });

    const clinicaTemplate = findSiteTemplate("clinica-serena")!;
    const swapped = applySiteTemplateToDocument(initialPublished.draftDoc, clinicaTemplate, {
      preserveContent: true,
    });

    assert.equal(swapped.doc.templateId, "clinica-serena");
    assert.equal(swapped.doc.pilot?.flow, "por_dentro_v1");
    assert.equal(swapped.doc.pilot?.originTemplateId, "por-dentro-caso");
    assert.deepEqual(swapped.hiddenExtraBlockIds, ["contribuicao", "galeria"]);
    assert.deepEqual(swapped.doc.pilot?.lastSwitchHiddenBlockIds, ["contribuicao", "galeria"]);
    // Should not inject fictional clinic offers blocks into a pilot swap.
    assert.equal(swapped.doc.blocks.some(b => b.type === "offers"), false);

    // Try tampering payload: strip `doc.pilot` before saving!
    const tamperedPayload = { ...swapped.doc };
    delete tamperedPayload.pilot;
    const savedTampered = await saveSitePageDraft("default", {
      slug: created.slug,
      doc: tamperedPayload,
      baseRevision: initialPublished.draftRevision,
    });
    const reloadedAfterSwap = await getSitePageRecord("default", created.slug);
    assert.equal(reloadedAfterSwap?.draftDoc.pilot?.flow, "por_dentro_v1");
    assert.equal(reloadedAfterSwap?.draftDoc.templateId, "clinica-serena");
    assert.equal(reloadedAfterSwap?.draftDoc.pilot?.createdAt, created.draftDoc.pilot?.createdAt);

    // Swapping to Atelier Full-Bleed (gallery variant compare) + restoring contribuicao keeps full uncropped image (PD-03).
    const atelierTemplate = findSiteTemplate("atelier-full-bleed")!;
    const swappedAtelier = applySiteTemplateToDocument(initialPublished.draftDoc, atelierTemplate, {
      preserveContent: true,
    });
    const atelierRestoredDoc: SiteDocumentV2 = {
      ...swappedAtelier.doc,
      blocks: swappedAtelier.doc.blocks.map(b => (b.id === "contribuicao" ? { ...b, hidden: false } : b)),
    };
    const atelierHtml = renderPage(atelierRestoredDoc);
    assert.match(atelierHtml, /h-auto w-full object-contain/);
    assert.doesNotMatch(atelierHtml, /aspect-\[16\/10\]/);

    // Helper to attempt publish and confirm failure + preserved publishedDoc.
    const expectPublishBlocked = async (doc: SiteDocumentV2, baseRevision: string, expectedHiddenIds: string[]) => {
      await assert.rejects(
        () =>
          publishSitePage("default", {
            slug: created.slug,
            doc,
            baseRevision,
            brandName: HORIZONTE_THEME.brandName,
            brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
          }),
        (err: unknown) =>
          err instanceof SitePageValidationError &&
          err.code === "publish_blocked" &&
          expectedHiddenIds.every(id => err.issues?.some(i => i.reason === "hidden_required" && i.blockId === id)),
      );
      const current = await getSitePageRecord("default", created.slug);
      assert.equal(
        stableDocumentFingerprint(current!.publishedDoc!),
        stableDocumentFingerprint(initialPublished.publishedDoc!),
      );
    };

    // 1) Both hidden.
    await expectPublishBlocked(savedTampered.draftDoc, savedTampered.draftRevision, ["contribuicao", "galeria"]);

    // 2) Only contribuicao visible, galeria still hidden.
    const onlyContribVisible: SiteDocumentV2 = {
      ...savedTampered.draftDoc,
      blocks: savedTampered.draftDoc.blocks.map(b =>
        b.id === "contribuicao" ? { ...b, hidden: false } : b,
      ),
    };
    await expectPublishBlocked(onlyContribVisible, savedTampered.draftRevision, ["galeria"]);

    // 3) Only galeria visible, contribuicao hidden.
    const onlyGalleryVisible: SiteDocumentV2 = {
      ...savedTampered.draftDoc,
      blocks: savedTampered.draftDoc.blocks.map(b =>
        b.id === "galeria" ? { ...b, hidden: false } : b,
      ),
    };
    await expectPublishBlocked(onlyGalleryVisible, savedTampered.draftRevision, ["contribuicao"]);

    // 4) Restore both -> publish succeeds and clears lastSwitchHiddenBlockIds.
    const bothVisible: SiteDocumentV2 = {
      ...savedTampered.draftDoc,
      blocks: savedTampered.draftDoc.blocks.map(b =>
        b.id === "contribuicao" || b.id === "galeria" ? { ...b, hidden: false } : b,
      ),
    };
    const republished = await publishSitePage("default", {
      slug: created.slug,
      doc: bothVisible,
      baseRevision: savedTampered.draftRevision,
      brandName: HORIZONTE_THEME.brandName,
      brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
    });
    assert.equal(republished.publishedDoc?.pilot?.lastSwitchHiddenBlockIds, undefined);
    const html = renderPage(republished.publishedDoc!);
    assert.match(html, /Contribuição real\./);
    assert.match(html, /\/social-media\/tela-pd03\.webp/);

    // 5) Unpublished pilot draft swapped to clinica-serena + discardSitePageDraft restores por-dentro-caso with pilot intact.
    const unpublishedPilot = await createSitePageRecord("default", {
      name: "Rascunho Swap",
      slug: "rascunho-swap",
      template: "landing",
      templateId: "por-dentro-caso",
      startMode: "blank",
    });
    const swappedUnpublished = applySiteTemplateToDocument(unpublishedPilot.draftDoc, clinicaTemplate, {
      preserveContent: true,
    });
    const savedSwap = await saveSitePageDraft("default", {
      slug: unpublishedPilot.slug,
      doc: swappedUnpublished.doc,
      baseRevision: unpublishedPilot.draftRevision,
    });
    const discarded = await discardSitePageDraft("default", {
      slug: unpublishedPilot.slug,
      baseRevision: savedSwap.draftRevision,
    });
    assert.equal(discarded.draftDoc.templateId, "por-dentro-caso");
    assert.equal(discarded.draftDoc.pilot?.flow, "por_dentro_v1");
  });
});

test("PD-04: classic templateRevision 3 pages preserve byte-identical fingerprint and publish with samples after contact-only edit", async () => {
  await withTempStore(async () => {
    const estetica = findSiteTemplate("estetica_portfolio")!;
    const classicBaseline = buildSiteTemplateDocument(estetica, {
      slug: "estetica-controle",
      name: "Estética Controle",
      updatedAt: "2026-12-17T00:00:00.000Z",
    });
    assert.equal(classicBaseline.templateRevision, 3);
    assert.equal("pilot" in classicBaseline, false);
    assert.equal("brandDisplayName" in classicBaseline, false);

    const normalizedClassic = normalizeSiteDocumentV2(classicBaseline, classicBaseline.slug);
    assert.equal(stableDocumentFingerprint(normalizedClassic), stableDocumentFingerprint(classicBaseline));

    const created = await createSitePageRecord("default", {
      name: "Estética Controle",
      slug: "estetica-controle",
      template: "landing",
      templateId: "estetica_portfolio",
    });
    assert.equal(created.draftDoc.templateRevision, 3);
    assert.equal(created.draftDoc.pilot, undefined);

    const firstPublish = await publishSitePage("default", {
      slug: created.slug,
      baseRevision: created.draftRevision,
      brandName: HORIZONTE_THEME.brandName,
      brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
      confirmSamples: true,
    });
    assert.ok(firstPublish.publishedDoc);

    // Edit only contact WhatsApp while all sample content remains visible -> still publishes cleanly.
    const contactOnlyEdit: SiteDocumentV2 = {
      ...firstPublish.draftDoc,
      contact: {
        ...firstPublish.draftDoc.contact,
        whatsappNumber: "(11) 97777-6666",
      },
    };
    const secondPublish = await publishSitePage("default", {
      slug: created.slug,
      doc: contactOnlyEdit,
      baseRevision: firstPublish.draftRevision,
      brandName: HORIZONTE_THEME.brandName,
      brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
      confirmSamples: true,
    });
    assert.ok(secondPublish.publishedDoc);
    const html = renderPage(secondPublish.publishedDoc);
    assert.match(html, /https:\/\/wa\.me\/5511977776666/);
    assert.match(html, /Beleza para os seus dias de festa\./);

    // Classic Estética/Portfólio with 1 photo in grid gallery + imageFit "full" keeps 4:5 frame and max-w-[34rem] (PD-04).
    const classicGridSingle: SiteDocumentV2 = {
      ...secondPublish.publishedDoc!,
      blocks: secondPublish.publishedDoc!.blocks.map(block => {
        if (block.type === "gallery") {
          return {
            ...block,
            variant: "grid",
            props: {
              ...block.props,
              imageFit: "full",
              items: [block.props.items[0]!],
            },
          };
        }
        return block;
      }),
    };
    const classicGridHtml = renderPage(classicGridSingle);
    assert.match(classicGridHtml, /max-w-\[34rem\]/);
    assert.match(classicGridHtml, /aspect-\[4\/5\]/);
    assert.doesNotMatch(classicGridHtml, /max-w-\[56rem\]|h-auto w-full/);
  });
});

test("PD-05: inherited vs page-specific brand identity and contact stay synchronized without leaking SOLARA or altering space", async () => {
  await withTempStore(async () => {
    const first = await createSitePageRecord("default", {
      name: "Caso Um",
      slug: "caso-um",
      template: "landing",
      templateId: "por-dentro-caso",
      startMode: "blank",
    });
    const second = await createSitePageRecord("default", {
      name: "Caso Dois",
      slug: "caso-dois",
      template: "landing",
      templateId: "por-dentro-caso",
      startMode: "blank",
    });

    const complete = (doc: SiteDocumentV2): SiteDocumentV2 => ({
      ...doc,
      blocks: doc.blocks.map(block => {
        if (block.id === "capa" && block.type === "hero") {
          return { ...block, props: { ...block.props, title: "Caso Real" } };
        }
        if (block.id === "contexto" && block.type === "content") {
          return { ...block, props: { ...block.props, body: "Contexto." } };
        }
        if (block.id === "contribuicao" && block.type === "content") {
          return { ...block, props: { ...block.props, body: "Contribuição." } };
        }
        if (block.id === "galeria" && block.type === "gallery") {
          return {
            ...block,
            props: { ...block.props, items: [{ id: "img-1", image: { url: "/social-media/ok.webp", alt: "Ok" } }] },
          };
        }
        return block;
      }),
    });

    const pubInherited = await publishSitePage("default", {
      slug: first.slug,
      doc: complete(first.draftDoc),
      baseRevision: first.draftRevision,
      brandName: HORIZONTE_THEME.brandName,
      brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
    });
    const htmlInherited = renderPage(pubInherited.publishedDoc!);
    // Header and footer both show Estúdio Horizonte; no SOLARA/Texto em Ciclo/@estudiohorizonte.
    assert.equal(htmlInherited.match(/Estúdio Horizonte/g)?.length, 2);
    assert.doesNotMatch(htmlInherited, /SOLARA|Texto em Ciclo|@estudiohorizonte/);
    assert.match(htmlInherited, /https:\/\/wa\.me\/5511900000000/);

    // Page-specific brand + WhatsApp override + swap to atelier cinema must keep header === footer and no SOLARA.
    const atelier = findSiteTemplate("atelier-full-bleed")!;
    const swappedAtelier = applySiteTemplateToDocument(pubInherited.draftDoc, atelier, { preserveContent: true }).doc;
    const overriddenDoc: SiteDocumentV2 = {
      ...swappedAtelier,
      brandDisplayName: "Ateliê Próprio",
      contact: {
        ...swappedAtelier.contact,
        whatsappNumber: "+55 11 98888-7777",
      },
      // Restore contribuicao that Atelier (which has only 1 content slot) kept hidden in draft.
      blocks: swappedAtelier.blocks.map(b => (b.id === "contribuicao" ? { ...b, hidden: false } : b)),
    };
    const pubOverridden = await publishSitePage("default", {
      slug: first.slug,
      doc: overriddenDoc,
      baseRevision: pubInherited.draftRevision,
      brandName: HORIZONTE_THEME.brandName,
      brandWhatsApp: HORIZONTE_THEME.whatsappNumber,
    });
    const htmlOverridden = renderPage(pubOverridden.publishedDoc!);
    assert.equal(htmlOverridden.match(/Ateliê Próprio/g)?.length, 2);
    assert.doesNotMatch(htmlOverridden, /Estúdio Horizonte|SOLARA|Texto em Ciclo/);
    assert.match(htmlOverridden, /https:\/\/wa\.me\/5511988887777/);

    // Second page still inherits the untouched workspace theme.
    const htmlSecond = renderPage(complete(second.draftDoc));
    assert.equal(htmlSecond.match(/Estúdio Horizonte/g)?.length, 2);
    assert.match(htmlSecond, /https:\/\/wa\.me\/5511900000000/);

    // Metadata for overridden brand uses brandDisplayName in openGraph.siteName (PD-05).
    const metaOverridden = metadataForSitePage(
      projectV2ToV1Page(pubOverridden.publishedDoc!, true),
      HORIZONTE_THEME,
      pubOverridden.publishedDoc!,
    );
    assert.equal(metaOverridden.openGraph?.siteName, "Ateliê Próprio");

    // Neutral space theme ("Sua marca") and null theme must block publication and never render Texto em Ciclo / Sua marca (PD-05).
    const neutralAudit = auditSitePublishReadiness(complete(second.draftDoc), {
      brandName: NEUTRAL_SOCIAL_THEME.brandName,
      brandWhatsApp: "+55 11 90000-0000",
    });
    assert.equal(neutralAudit.ready, false);
    assert.ok(neutralAudit.issues.some(i => i.reason === "missing_identity" && i.fieldPath === "brandDisplayName"));

    const htmlNeutral = renderPage(complete(second.draftDoc), NEUTRAL_SOCIAL_THEME);
    assert.doesNotMatch(htmlNeutral, /Sua marca|Texto em Ciclo/);

    const htmlNullTheme = renderPage(complete(second.draftDoc), null);
    assert.doesNotMatch(htmlNullTheme, /Texto em Ciclo|Sua marca/);
  });
});

test("PD-06: email as sole channel syncs mailto across cover, contact and footer, and blocks missing/invalid contact while keeping last published page", async () => {
  assert.equal(validateSiteEmail("oi@horizonte.test").valid, true);
  assert.equal(validateSiteEmail("invalido").valid, false);
  assert.equal(validateSiteEmail("oi@").valid, false);

  await withTempStore(async () => {
    const emailOnlyTheme: SocialTheme = {
      ...DEFAULT_SOCIAL_THEME,
      brandName: "Estúdio Horizonte",
      handle: "",
      whatsappNumber: "",
    };

    const created = await createSitePageRecord("default", {
      name: "Caso Email",
      slug: "caso-email",
      template: "landing",
      templateId: "por-dentro-caso",
      startMode: "blank",
    });

    const withValidEmail: SiteDocumentV2 = {
      ...created.draftDoc,
      contact: { ...created.draftDoc.contact, email: "oi@horizonte.test", whatsappNumber: "" },
      blocks: created.draftDoc.blocks.map(block => {
        if (block.id === "capa" && block.type === "hero") {
          return { ...block, props: { ...block.props, title: "Mapa de leitura" } };
        }
        if (block.id === "contexto" && block.type === "content") {
          return { ...block, props: { ...block.props, body: "Contexto real." } };
        }
        if (block.id === "contribuicao" && block.type === "content") {
          return { ...block, props: { ...block.props, body: "Contribuição real." } };
        }
        if (block.id === "galeria" && block.type === "gallery") {
          return {
            ...block,
            props: {
              ...block.props,
              items: [{ id: "img-1", image: { url: "/social-media/tela.webp", alt: "Tela" } }],
            },
          };
        }
        return block;
      }),
    };

    const contactResolved = resolvePilotContact(withValidEmail, emailOnlyTheme.whatsappNumber);
    assert.equal(contactResolved.channel, "email");
    assert.equal(contactResolved.href, "mailto:oi@horizonte.test");

    const published = await publishSitePage("default", {
      slug: created.slug,
      doc: withValidEmail,
      baseRevision: created.draftRevision,
      brandName: emailOnlyTheme.brandName,
      brandWhatsApp: emailOnlyTheme.whatsappNumber,
    });
    assert.ok(published.publishedDoc);

    const html = renderPage(published.publishedDoc, emailOnlyTheme);
    const mailtoMatches = html.match(/href="mailto:oi@horizonte\.test"/g) ?? [];
    // Header CTA + cover CTA + contact CTA + footer email link = 4 mailto links.
    assert.ok(mailtoMatches.length >= 3, `expected mailto in cover, contact and footer, got ${mailtoMatches.length}`);
    assert.doesNotMatch(html, /wa\.me|WhatsApp/);

    // Remove contact -> publish blocked, publishedDoc preserved.
    const noContactDoc: SiteDocumentV2 = {
      ...published.draftDoc,
      contact: { ...published.draftDoc.contact, email: "", whatsappNumber: "", whatsappUrl: "" },
    };
    await assert.rejects(
      () =>
        publishSitePage("default", {
          slug: created.slug,
          doc: noContactDoc,
          baseRevision: published.draftRevision,
          brandName: emailOnlyTheme.brandName,
          brandWhatsApp: emailOnlyTheme.whatsappNumber,
        }),
      (err: unknown) =>
        err instanceof SitePageValidationError &&
        err.code === "publish_blocked" &&
        Boolean(err.issues?.some(i => i.reason === "missing_contact")),
    );

    // Invalid email -> publish blocked, preview has no active mailto link, publishedDoc still intact.
    const invalidEmailDoc: SiteDocumentV2 = {
      ...published.draftDoc,
      contact: { ...published.draftDoc.contact, email: "oi@invalido", whatsappNumber: "", whatsappUrl: "" },
    };
    await assert.rejects(
      () =>
        publishSitePage("default", {
          slug: created.slug,
          doc: invalidEmailDoc,
          baseRevision: published.draftRevision,
          brandName: emailOnlyTheme.brandName,
          brandWhatsApp: emailOnlyTheme.whatsappNumber,
        }),
      (err: unknown) =>
        err instanceof SitePageValidationError &&
        err.code === "publish_blocked" &&
        Boolean(err.issues?.some(i => i.reason === "invalid_contact" && i.fieldPath === "contact.email")),
    );

    const previewInvalidHtml = renderPage(invalidEmailDoc, emailOnlyTheme, {
      previewBanner: true,
      isEditorPreview: true,
    });
    assert.doesNotMatch(previewInvalidHtml, /mailto:oi@invalido/);
    assert.match(previewInvalidHtml, /Contato pendente/);

    // Toggle contactChannel from explicit "email" back to "auto" (undefined) and verify persistence.
    const forcedEmail = await saveSitePageDraft("default", {
      slug: created.slug,
      doc: {
        ...published.draftDoc,
        pilot: { ...published.draftDoc.pilot!, contactChannel: "email" },
      },
      baseRevision: published.draftRevision,
    });
    assert.equal(forcedEmail.draftDoc.pilot?.contactChannel, "email");

    const backToAuto = await saveSitePageDraft("default", {
      slug: created.slug,
      doc: {
        ...forcedEmail.draftDoc,
        pilot: {
          flow: forcedEmail.draftDoc.pilot!.flow,
          originTemplateId: forcedEmail.draftDoc.pilot!.originTemplateId,
          startMode: forcedEmail.draftDoc.pilot!.startMode,
        },
      },
      baseRevision: forcedEmail.draftRevision,
    });
    const reloadedAuto = await getSitePageRecord("default", created.slug);
    assert.equal(backToAuto.draftDoc.pilot?.contactChannel, undefined);
    assert.equal(reloadedAuto?.draftDoc.pilot?.contactChannel, undefined);

    const afterFailures = await getSitePageRecord("default", created.slug);
    assert.equal(afterFailures?.publishedDoc?.contact.email, "oi@horizonte.test");

    // Direct wa.me URL in cover or header CTA while active channel is email must block publication and never render wa.me (PD-06).
    const directWaInHeroDoc: SiteDocumentV2 = {
      ...published.draftDoc,
      pilot: { ...published.draftDoc.pilot!, contactChannel: "email" },
      blocks: published.draftDoc.blocks.map(block =>
        block.id === "capa" && block.type === "hero"
          ? {
              ...block,
              props: {
                ...block.props,
                primaryCta: { label: "Falar no WhatsApp", href: "https://wa.me/5511988889999" },
              },
            }
          : block,
      ),
    };
    const directWaAudit = auditSitePublishReadiness(directWaInHeroDoc, {
      brandName: emailOnlyTheme.brandName,
      brandWhatsApp: emailOnlyTheme.whatsappNumber,
    });
    assert.equal(directWaAudit.ready, false);
    assert.ok(
      directWaAudit.issues.some(
        i => i.blockId === "capa" && i.fieldPath === "primaryCta.href" && i.reason === "invalid_contact",
      ),
    );
    await assert.rejects(
      () =>
        publishSitePage("default", {
          slug: created.slug,
          doc: directWaInHeroDoc,
          baseRevision: backToAuto.draftRevision,
          brandName: emailOnlyTheme.brandName,
          brandWhatsApp: emailOnlyTheme.whatsappNumber,
        }),
      (err: unknown) =>
        err instanceof SitePageValidationError &&
        err.code === "publish_blocked" &&
        Boolean(err.issues?.some(i => i.fieldPath === "primaryCta.href" && i.reason === "invalid_contact")),
    );
    const previewDirectWaHtml = renderPage(directWaInHeroDoc, emailOnlyTheme, {
      previewBanner: true,
      isEditorPreview: true,
    });
    assert.doesNotMatch(previewDirectWaHtml, /wa\.me\/5511988889999/);
    assert.ok((previewDirectWaHtml.match(/href="mailto:oi@horizonte\.test"/g) ?? []).length >= 3);
  });
});

test("QA rodada 2: PD-02 numeral swap, PD-03 Prova de Cor contribuicao, PD-05 metadata Solara, PD-06 navAnchors and studio_feed preview", async () => {
  await withTempStore(async () => {
    // 1. PD-02: changing only "cinco" -> "seis" in sample step title must still be blocked.
    const sampleDoc = buildSiteTemplateDocument(findSiteTemplate("por-dentro-caso")!, {
      slug: "caso-numeral",
      name: "Caso numeral",
      startMode: "sample",
    });
    const editedNumeralDoc: SiteDocumentV2 = {
      ...sampleDoc,
      brandDisplayName: "Atelier Mapa",
      contact: { ...sampleDoc.contact, whatsappNumber: "+55 11 98888-7777" },
      blocks: sampleDoc.blocks.map(block => {
        if (block.id === "capa" && block.type === "hero") {
          return {
            ...block,
            props: {
              ...block.props,
              eyebrow: "Caso 2026",
              title: "Reorganização do fluxo de matrícula",
              subtitle: "Simplifiquei o cadastro em três passos no celular.",
            },
          };
        }
        if (block.id === "contexto" && block.type === "content") {
          return {
            ...block,
            props: {
              ...block.props,
              body: "O formulário antigo pedia dados repetidos e gerava abandono antes do pagamento.",
            },
          };
        }
        if (block.id === "contribuicao" && block.type === "content") {
          return {
            ...block,
            props: {
              ...block.props,
              body: "Redesenhei o fluxo de inscrição e escrevi os textos de ajuda em cada campo.",
              steps: (block.props.steps ?? []).map((step, idx) =>
                idx === 2
                  ? {
                      ...step,
                      title: "Validação com seis testes no celular",
                      description: "Ajustei os rótulos depois de observar onde os alunos hesitavam.",
                    }
                  : {
                      ...step,
                      title: `Etapa própria ${idx + 1}`,
                      description: `Descrição autoral da etapa ${idx + 1}.`,
                    },
              ),
            },
          };
        }
        if (block.id === "tela_final" && block.type === "gallery") {
          return {
            ...block,
            props: {
              ...block.props,
              caption: "Tela final de matrícula no celular",
              items: [
                {
                  id: "img-1",
                  image: {
                    url: "/uploads/site/matricula-final.png",
                    alt: "Tela final de matrícula",
                    width: 1200,
                    height: 675,
                  },
                  caption: "Tela final de matrícula",
                },
              ],
            },
          };
        }
        return block;
      }),
    };
    const numeralAudit = auditSitePublishReadiness(editedNumeralDoc, {
      brandName: "Atelier Mapa",
      brandWhatsApp: "+55 11 98888-7777",
    });
    assert.equal(numeralAudit.ready, false);
    assert.ok(
      numeralAudit.issues.some(
        i => i.blockId === "contribuicao" && i.fieldPath === "steps.etapa-3.title" && i.reason === "sample",
      ),
    );

    // 2. PD-03: switching blank Por Dentro to Prova de Cor must render saved contribuicao.props.body and not inject sample projects.
    const blankCase = buildSiteTemplateDocument(findSiteTemplate("por-dentro-caso")!, {
      slug: "caso-prova-de-cor",
      name: "Fluxo de consulta",
      startMode: "blank",
    });
    const filledBlank: SiteDocumentV2 = {
      ...blankCase,
      brandDisplayName: "Atelier Mapa",
      contact: { ...blankCase.contact, whatsappNumber: "+55 11 98888-7777" },
      blocks: blankCase.blocks.map(block => {
        if (block.id === "capa" && block.type === "hero") {
          return {
            ...block,
            props: { ...block.props, title: "Fluxo de consulta", subtitle: "Menos toques no agendamento." },
          };
        }
        if (block.id === "contexto" && block.type === "content") {
          return {
            ...block,
            props: { ...block.props, body: "Pacientes precisavam confirmar o horário em duas telas separadas." },
          };
        }
        if (block.id === "contribuicao" && block.type === "content") {
          return {
            ...block,
            props: {
              ...block.props,
              body: "Criei a arquitetura de informação e prototipei o seletor de horários em uma única tela.",
            },
          };
        }
        if (block.id === "tela_final" && block.type === "gallery") {
          return {
            ...block,
            props: {
              ...block.props,
              items: [
                {
                  id: "img-1",
                  image: {
                    url: "/uploads/site/consulta-final.png",
                    alt: "Tela final do seletor de horários",
                    width: 1200,
                    height: 675,
                  },
                  caption: "Seletor de horários",
                },
              ],
            },
          };
        }
        return block;
      }),
    };
    const provaDeCorTemplate = findSiteTemplate("prova-de-cor-02")!;
    const switchedToProvaDeCor = applySiteTemplateToDocument(filledBlank, provaDeCorTemplate, {
      preserveContent: true,
    }).doc;
    const provaHtml = renderPage(switchedToProvaDeCor, {
      ...HORIZONTE_THEME,
      brandName: "Atelier Mapa",
    });
    assert.match(provaHtml, /Criei a arquitetura de informação e prototipei o seletor de horários em uma única tela\./);
    assert.doesNotMatch(provaHtml, /Pulso|Lume|Kora/);

    // 3. PD-05: metadataForSitePage must omit sample theme brand ("Solara") when pilot page has no own brand.
    const noBrandDoc: SiteDocumentV2 = { ...filledBlank, brandDisplayName: "" };
    const solaraTheme: SocialTheme = { ...HORIZONTE_THEME, brandName: "Solara" };
    const meta = metadataForSitePage(projectV2ToV1Page(noBrandDoc, true), solaraTheme, noBrandDoc);
    assert.notEqual(meta.openGraph?.siteName, "Solara");
    assert.notEqual(
      typeof meta.appleWebApp === "object" && meta.appleWebApp ? meta.appleWebApp.title : "",
      "Solara",
    );

    // 4. PD-06: preview must never render direct wa.me links in header navAnchors or studio_feed when channel is email.
    const emailTheme: SocialTheme = { ...HORIZONTE_THEME, brandName: "Atelier Mapa", whatsappNumber: "" };
    const directWaNavAndFeedDoc: SiteDocumentV2 = {
      ...filledBlank,
      pilot: { ...filledBlank.pilot!, contactChannel: "email" },
      contact: { ...filledBlank.contact, whatsappNumber: "", whatsappUrl: "", email: "oi@horizonte.test" },
      header: {
        ...filledBlank.header,
        navAnchors: [
          { label: "Contexto", href: "#contexto" },
          { label: "Conversar", href: "https://wa.me/5511988889999" },
        ],
      },
      blocks: [
        ...filledBlank.blocks,
        {
          id: "posts-teste",
          type: "studio_feed",
          variant: "cards",
          surface: "default",
          props: {
            eyebrow: "Publicações",
            title: "Posts recentes",
            mode: "auto",
            limit: 3,
            pinnedPostIds: [],
            linkLabel: "Falar no WhatsApp",
            linkHref: "https://wa.me/5511988889999",
          },
        },
      ],
    };
    const navFeedAudit = auditSitePublishReadiness(directWaNavAndFeedDoc, {
      brandName: emailTheme.brandName,
      brandWhatsApp: emailTheme.whatsappNumber,
    });
    assert.equal(navFeedAudit.ready, false);
    const previewNavFeedHtml = renderPage(directWaNavAndFeedDoc, emailTheme, {
      previewBanner: true,
      isEditorPreview: true,
      recentPosts: [
        {
          id: "post-1",
          title: "Estudo de tipografia",
          caption: "Notas do processo",
          updatedAt: "2026-12-17T10:00:00.000Z",
        },
      ],
    });
    assert.doesNotMatch(previewNavFeedHtml, /wa\.me\/5511988889999/);
    assert.match(previewNavFeedHtml, /href="mailto:oi@horizonte\.test"/);
  });
});
