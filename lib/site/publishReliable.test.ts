import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import SitePageView from "@/components/site/SitePageView";
import { NEUTRAL_SOCIAL_THEME } from "@/lib/social/presets";
import type { SocialTheme } from "@/lib/social/types";
import { projectV2ToV1Page } from "./migrate";
import { buildSitePublishChecklist } from "./publishReadiness";
import type { SiteDocumentV2, SiteHeroBlock } from "./schema";
import { createSitePageRecord, publishSitePage, SitePageValidationError } from "./store";
import { applySiteTemplateToDocument } from "./switchTemplate";
import { buildSiteTemplateDocument, findSiteTemplate, POR_DENTRO_TEMPLATE, SITE_TEMPLATES } from "./templates";

const EMPTY_CONTACT_THEME: SocialTheme = {
  ...NEUTRAL_SOCIAL_THEME,
  brandName: "Minha Marca",
  whatsappNumber: "",
};

function renderPage(
  doc: SiteDocumentV2,
  options: {
    previewBanner?: boolean;
    isEditorPreview?: boolean;
    recentPosts?: ComponentProps<typeof SitePageView>["recentPosts"];
  } = {},
): string {
  return renderToStaticMarkup(
    createElement(SitePageView, {
      page: projectV2ToV1Page(doc, true),
      doc,
      theme: EMPTY_CONTACT_THEME,
      recentPosts: options.recentPosts ?? [],
      ...(options.previewBanner ? { previewBanner: true } : {}),
      ...(options.isEditorPreview ? { isEditorPreview: true } : {}),
    }),
  );
}

async function withTempStore(fn: () => Promise<void>) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "izibizi-publish-reliable-"));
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

function classicDoc(templateId = "estetica_portfolio"): SiteDocumentV2 {
  const template = findSiteTemplate(templateId);
  assert.ok(template);
  return buildSiteTemplateDocument(template, { slug: "minha-pagina", name: "Minha página" });
}

function withEmptyContact(doc: SiteDocumentV2): SiteDocumentV2 {
  return {
    ...doc,
    contact: {
      ...doc.contact,
      whatsappNumber: "",
      whatsappUrl: "",
      email: "",
    },
  };
}

test("checklist classifica título como bloqueante, exemplos como aviso e contato como escolha explícita", () => {
  const base = classicDoc();
  const noTitle = {
    ...base,
    brandDisplayName: "Minha Marca",
    blocks: base.blocks.map(block =>
      block.type === "hero" ? ({ ...block, props: { ...block.props, title: "" } } as SiteHeroBlock) : block,
    ),
  };
  const noContact = withEmptyContact(noTitle);
  const checklist = buildSitePublishChecklist(noContact, { brandName: "Minha Marca", brandWhatsApp: "" });
  assert.equal(checklist.blocking.some(item => item.id === "title"), true);
  assert.equal(checklist.ready, false);
  assert.equal(checklist.needsContactChoice, true);
  assert.equal(checklist.sampleCount > 0, true);

  const withEmail = buildSitePublishChecklist(
    { ...noTitle, contact: { ...noTitle.contact, email: "oi@marealta.test" } },
    { brandName: "Minha Marca", brandWhatsApp: "" },
  );
  assert.equal(withEmail.needsContactChoice, false);
  assert.equal(withEmail.validEmail, "oi@marealta.test");
  assert.equal(withEmail.blocking.some(item => item.id === "contact"), false);

  const optedOut = buildSitePublishChecklist(
    { ...noTitle, publishWithoutContact: true },
    { brandName: "Minha Marca", brandWhatsApp: "" },
  );
  assert.equal(optedOut.needsContactChoice, false);
  assert.equal(optedOut.publishWithoutContact, true);
});

test("publicação clássica: título bloqueia; e-mail válido ou opt-in liberam sem WhatsApp; exemplos exigem confirmação", async () => {
  await withTempStore(async () => {
    // Cria explicitamente a página no store local antes de publicar.
    const record = await createSitePageRecord("default", {
      name: "Minha página",
      slug: "minha-pagina",
      template: "landing",
      templateId: "estetica_portfolio",
    });

    // Título vazio bloqueia.
    const noTitle: SiteDocumentV2 = {
      ...record.draftDoc,
      brandDisplayName: "Minha Marca",
      blocks: record.draftDoc.blocks.map(block =>
        block.type === "hero" ? ({ ...block, props: { ...block.props, title: "" } } as SiteHeroBlock) : block,
      ),
    };
    await assert.rejects(
      () =>
        publishSitePage("default", {
          slug: record.slug,
          doc: noTitle,
          baseRevision: record.draftRevision,
          brandName: "Minha Marca",
          brandWhatsApp: "",
          confirmSamples: true,
        }),
      (err: unknown) => err instanceof SitePageValidationError && err.code === "publish_blocked",
    );

    // Sem WhatsApp, sem e-mail e sem opt-in: escolha explícita necessária.
    const noContact = withEmptyContact({ ...record.draftDoc, brandDisplayName: "Minha Marca" });
    await assert.rejects(
      () =>
        publishSitePage("default", {
          slug: record.slug,
          doc: noContact,
          baseRevision: record.draftRevision,
          brandName: "Minha Marca",
          brandWhatsApp: "",
          confirmSamples: true,
        }),
      (err: unknown) =>
        err instanceof SitePageValidationError &&
        err.code === "publish_blocked" &&
        Boolean(err.issues?.some(issue => issue.reason === "missing_contact")),
    );

    // Exemplos sem confirmação explícita bloqueiam; com confirmação publicam.
    const withEmailAndSamples: SiteDocumentV2 = {
      ...record.draftDoc,
      brandDisplayName: "Minha Marca",
      contact: { ...record.draftDoc.contact, email: "oi@marealta.test", whatsappNumber: "", whatsappUrl: "" },
    };
    await assert.rejects(
      () =>
        publishSitePage("default", {
          slug: record.slug,
          doc: withEmailAndSamples,
          baseRevision: record.draftRevision,
          brandName: "Minha Marca",
          brandWhatsApp: "",
        }),
      (err: unknown) =>
        err instanceof SitePageValidationError &&
        err.code === "publish_blocked" &&
        Boolean(err.issues?.some(issue => issue.reason === "sample")),
    );

    const published = await publishSitePage("default", {
      slug: record.slug,
      doc: withEmailAndSamples,
      baseRevision: record.draftRevision,
      brandName: "Minha Marca",
      brandWhatsApp: "",
      confirmSamples: true,
    });
    assert.ok(published.publishedDoc);
  });

  await withTempStore(async () => {
    const record = await createSitePageRecord("default", {
      name: "Minha página",
      slug: "minha-pagina",
      template: "landing",
      templateId: "estetica_portfolio",
    });

    // E-mail válido sem WhatsApp: publica e usa o e-mail como fallback, sem botões de WhatsApp.
    const withEmail: SiteDocumentV2 = {
      ...record.draftDoc,
      brandDisplayName: "Minha Marca",
      contact: { ...record.draftDoc.contact, whatsappNumber: "", whatsappUrl: "", email: "oi@marealta.test" },
    };
    const publishedEmail = await publishSitePage("default", {
      slug: record.slug,
      doc: withEmail,
      baseRevision: record.draftRevision,
      brandName: "Minha Marca",
      brandWhatsApp: "",
      confirmSamples: true,
    });
    const htmlEmail = renderPage(publishedEmail.publishedDoc!);
    assert.match(htmlEmail, /mailto:oi@marealta\.test/);
    assert.doesNotMatch(htmlEmail, /wa\.me/);

    // Oferta sem link próprio continua visível, levando ao e-mail (QA do #152).
    const offerWithoutLink: SiteDocumentV2 = {
      ...publishedEmail.publishedDoc!,
      blocks: publishedEmail.publishedDoc!.blocks.map(block =>
        block.type === "offers"
          ? {
              ...block,
              props: {
                ...block.props,
                title: "Meus atendimentos",
                items: [{ ...block.props.items[0]!, title: "Avaliação inicial", ctaLabel: "Falar no WhatsApp", ctaHref: "", whatsappMessage: undefined }],
              },
            }
          : block,
      ),
    };
    for (const variant of ["cards", "list"] as const) {
      for (const templateRevision of [3, undefined] as const) {
        const doc: SiteDocumentV2 = {
          ...offerWithoutLink,
          templateRevision,
          blocks: offerWithoutLink.blocks.map(block => (block.type === "offers" ? { ...block, variant } : block)),
        };
        const html = renderPage(doc);
        assert.match(html, /Meus atendimentos/);
        assert.match(html, /href="mailto:oi@marealta\.test"[^>]*>Enviar e-mail/);
        assert.doesNotMatch(renderPage({ ...doc, publishWithoutContact: true }), /mailto:/);
      }
    }

    // Opt-in "Publicar sem botões de contato" sem contato algum: publica sem botões.
    const optedOut: SiteDocumentV2 = {
      ...withEmptyContact(record.draftDoc),
      brandDisplayName: "Minha Marca",
      publishWithoutContact: true,
    };
    const publishedOptOut = await publishSitePage("default", {
      slug: record.slug,
      doc: optedOut,
      baseRevision: publishedEmail.draftRevision,
      brandName: "Minha Marca",
      brandWhatsApp: "",
      confirmSamples: true,
    });
    const htmlOptOut = renderPage(publishedOptOut.publishedDoc!);
    assert.doesNotMatch(htmlOptOut, /wa\.me|WhatsApp/);
    assert.equal(mentionedWhatsAppButtons(htmlOptOut), 0);
  });
});

function mentionedWhatsAppButtons(html: string): number {
  const matches = html.match(/href="https:\/\/wa\.me/g) ?? [];
  return matches.length;
}

test("paridade de prévia: copy de ajuda não renderiza, cards sem destino somem e faixa de ocultos só existe na prévia", () => {
  const links = classicDoc("links_bio");
  const offersBlock = links.blocks.find(block => block.type === "offers");
  assert.ok(offersBlock && offersBlock.type === "offers");
  const doc: SiteDocumentV2 = {
    ...links,
    brandDisplayName: "Minha Marca",
    publishWithoutContact: true,
    contact: { ...links.contact, whatsappNumber: "", whatsappUrl: "", email: "" },
    blocks: links.blocks.map(block =>
      block.type === "offers"
        ? {
            ...block,
            props: {
              ...block.props,
              items: block.props.items.map(item =>
                item.id === "link-instagram" ? { ...item, ctaHref: "https://instagram.com/minhamarca" } : item,
              ),
            },
          }
        : block,
    ),
  };

  const publicHtml = renderPage(doc);
  assert.doesNotMatch(publicHtml, /Leva para a página principal\./);
  assert.doesNotMatch(publicHtml, /Tire dúvidas sobre este serviço ou curso\./);
  assert.match(publicHtml, /href="https:\/\/instagram\.com\/minhamarca"/);
  assert.doesNotMatch(publicHtml, /Falar no WhatsApp/);
  assert.doesNotMatch(publicHtml, /Serviço ou curso principal/);
  assert.doesNotMatch(publicHtml, /Prévia fiel/);

  const previewHtml = renderPage(doc, { previewBanner: true });
  assert.match(previewHtml, /Prévia fiel:/);
  assert.match(previewHtml, /botões de WhatsApp ocultos|botão de WhatsApp oculto/);
  assert.match(previewHtml, /por sua escolha/);
  assert.match(previewHtml, /Alterar escolha/);
  assert.doesNotMatch(previewHtml, /Contato pendente/);
  assert.doesNotMatch(previewHtml, /Leva para a página principal\./);
  assert.doesNotMatch(previewHtml, /Tire dúvidas sobre este serviço ou curso\./);
  assert.doesNotMatch(previewHtml, /Serviço ou curso principal/);

  // No editor, o card pendente continua visível como chrome de edição.
  const editorHtml = renderPage(doc, { isEditorPreview: true });
  assert.match(editorHtml, /WhatsApp pendente/);
});

test("opt-in sem contato: página clássica não mostra e-mail, WhatsApp nem links de contato", () => {
  for (const { id: templateId } of SITE_TEMPLATES) {
    const base = classicDoc(templateId);
    const doc: SiteDocumentV2 = {
      ...base,
      publishWithoutContact: true,
      header: { ...base.header, ctaLabel: "Escreva", ctaHref: "mailto:oi@marealta.test" },
      contact: {
        ...base.contact,
        email: "oi@marealta.test",
        whatsappNumber: "11999998888",
        whatsappUrl: "https://wa.me/5511999998888",
      },
    };
    const html = renderPage(doc);
    assert.doesNotMatch(html, /mailto:/, templateId);
    assert.doesNotMatch(html, /wa\.me/, templateId);
    assert.doesNotMatch(html, /oi@marealta\.test/, templateId);
    // O rascunho preserva os dados: a escolha é reversível.
    assert.equal(doc.contact.email, "oi@marealta.test");
  }
});

test("opt-in sem contato sobrevive à troca de modelo", () => {
  const doc: SiteDocumentV2 = { ...classicDoc("links_bio"), publishWithoutContact: true };
  const target = findSiteTemplate("links_bio");
  assert.ok(target);
  const result = applySiteTemplateToDocument(doc, target, { preserveContent: true });
  assert.equal(result.doc.publishWithoutContact, true);
});

test("opt-in no piloto não é pendência e o aviso de e-mail não fala em botões ocultos", () => {
  const pilot = buildSiteTemplateDocument(POR_DENTRO_TEMPLATE, { slug: "piloto", name: "Piloto" });
  const optedOut: SiteDocumentV2 = { ...pilot, publishWithoutContact: true };
  assert.doesNotMatch(renderPage(optedOut, { previewBanner: true }), /Contato pendente/);

  const withEmail: SiteDocumentV2 = {
    ...pilot,
    contact: { ...pilot.contact, whatsappNumber: "", whatsappUrl: "", email: "oi@marealta.test" },
  };
  const checklist = buildSitePublishChecklist(withEmail, { brandName: "Minha Marca" });
  assert.equal(checklist.hiddenContactButtonCount, 0);
  assert.match(checklist.warnings.find(item => item.id === "contact")?.label ?? "", /vão para o seu e-mail/);
});

test("opt-in sem contato: link do feed de posts e botão flutuante da prévia também somem", () => {
  const base = classicDoc("estetica_portfolio");
  for (const linkHref of ["https://wa.me/5511999998888", "mailto:oi@marealta.test", "tel:+5511999998888"]) {
    const doc: SiteDocumentV2 = {
      ...base,
      publishWithoutContact: true,
      floatingWhatsApp: { enabled: true },
      contact: { ...base.contact, instagramHandle: "@marealta", whatsappNumber: "11999998888" },
      blocks: [
        ...base.blocks,
        {
          id: "feed",
          type: "studio_feed",
          variant: "cards",
          surface: "default",
          props: {
            eyebrow: "",
            title: "Posts",
            mode: "auto",
            pinnedPostIds: [],
            limit: 3,
            linkHref,
            linkLabel: "Falar no WhatsApp",
          },
        },
      ],
    };
    const posts = [{ id: "p1", title: "Post", caption: "", instagramPermalink: "" }] as unknown as ComponentProps<
      typeof SitePageView
    >["recentPosts"];
    for (const options of [{}, { previewBanner: true }, { isEditorPreview: true }]) {
      const html = renderPage(doc, { recentPosts: posts, ...options });
      assert.doesNotMatch(html, /wa\.me|mailto:|href="tel:/, linkHref);
      assert.doesNotMatch(html, /Falar no WhatsApp|WhatsApp pendente<|Botão flutuante/, linkHref);
    }
  }
});
