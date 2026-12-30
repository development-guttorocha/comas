import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import SitePageView from "@/components/site/SitePageView";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import { buildSiteTextPrompt } from "./ai";
import { applyAiText, blockTextForAi } from "./aiText";
import { resolveBlockEffects } from "./effects";
import { migrateV1PageToV2, projectV2ToV1Page } from "./migrate";
import { createStarterSitePage } from "./model";
import { BLOCK_REGISTRY, cycleBlockVariant, fieldsForDocument } from "./registry";
import {
  extractSiteDocumentImageUrls,
  normalizeSiteDocumentV2,
  stableDocumentFingerprint,
  type SiteBlock,
  type SiteBlockType,
  type SiteDocumentV2,
} from "./schema";
import { createSitePageRecord, discardSitePageDraft, saveSitePageDraft } from "./store";
import { blocksWithSampleContent, buildSiteTemplateDocument, findSiteTemplate, SITE_TEMPLATES } from "./templates";
import { contrastRatio } from "./theme";

function pageFrom(templateId: string): SiteDocumentV2 {
  return buildSiteTemplateDocument(findSiteTemplate(templateId)!, { slug: "pagina", name: "Página", updatedAt: "2026-01-01T00:00:00.000Z" });
}

function blockOf<T extends SiteBlockType>(doc: SiteDocumentV2, type: T): Extract<SiteBlock, { type: T }> {
  return doc.blocks.find((block): block is Extract<SiteBlock, { type: T }> => block.type === type)!;
}

function render(
  doc: SiteDocumentV2,
  whatsappNumber = "5511999998888",
  recentPosts = [{ id: "p1", title: "Post do Estúdio", caption: "Legenda", instagramPermalink: "" }],
): string {
  return renderToStaticMarkup(
    createElement(SitePageView, {
      page: projectV2ToV1Page(doc, true),
      doc,
      theme: { ...DEFAULT_SOCIAL_THEME, whatsappNumber },
      recentPosts,
    }),
  );
}

test("the catalogue offers the three pilots and the bio links, each in its planned order", () => {
  const order = Object.fromEntries(SITE_TEMPLATES.map(({ id, blocks }) => [id, blocks.map(block => block.type)]));
  assert.deepEqual(order, {
    educacao_mentorias: ["hero", "content", "offers", "proof", "faq", "studio_feed", "contact"],
    saude_terapia: ["hero", "offers", "content", "faq", "contact"],
    estetica_portfolio: ["hero", "gallery", "offers", "proof", "contact"],
    links_bio: ["hero", "offers", "studio_feed"],
  });
});

for (const template of SITE_TEMPLATES) {
  test(`template ${template.id}: survives normalization, uses real pictures and never shows an invented testimonial or price`, () => {
    const doc = pageFrom(template.id);
    assert.equal(stableDocumentFingerprint(normalizeSiteDocumentV2(doc, doc.slug)), stableDocumentFingerprint(doc));
    assert.deepEqual(doc.blocks.map(block => block.id), template.blocks.map(block => block.id));
    for (const url of extractSiteDocumentImageUrls(doc)) assert.ok(existsSync(path.join("public", url)), url);
    for (const block of doc.blocks) {
      if (block.type === "proof") assert.equal(block.hidden, true);
      if (block.type === "offers") for (const item of block.props.items) assert.equal(item.price, undefined);
    }
    assert.doesNotMatch(JSON.stringify(doc), /Renata|Texto em Ciclo|textoemciclo|ENEM/);
    const html = render(doc);
    for (const [, anchor] of html.matchAll(/href="#([^"]+)"/g)) assert.match(html, new RegExp(`id="${anchor}"`));
  });

  test(`template ${template.id}: text colours are readable`, () => {
    const { background, surface, primary, accent, accentSoft, muted } = pageFrom(template.id).theme.palette;
    for (const base of [background, surface, accentSoft]) {
      assert.ok(contrastRatio(primary, base!) >= 4.5, `${primary} on ${base}`);
      assert.ok(contrastRatio(muted!, base!) >= 4.5, `${muted} on ${base}`);
    }
    if (template.theme.finish) assert.ok(contrastRatio(accent, background) >= 4.5);
  });
}

test("editing a page built from a template leaves the catalogue alone", () => {
  const doc = pageFrom("saude_terapia");
  blockOf(doc, "hero").props.title = "Outro título";
  doc.theme.palette.accent = "#000000";
  assert.notEqual(blockOf(pageFrom("saude_terapia"), "hero").props.title, "Outro título");
  assert.notEqual(pageFrom("saude_terapia").theme.palette.accent, "#000000");
});

test("both variants of the eight refined blocks render on every surface", () => {
  const education = pageFrom("educacao_mentorias");
  const gallery = blockOf(pageFrom("estetica_portfolio"), "gallery");
  const blocks = [...education.blocks, gallery].map(block => ({ ...block, hidden: false }) as SiteBlock);
  assert.equal(new Set(blocks.map(block => block.type)).size, Object.keys(BLOCK_REGISTRY).length);
  for (const surface of ["default", "soft", "contrast"] as const) {
    let doc: SiteDocumentV2 = { ...education, blocks: blocks.map(block => ({ ...block, surface }) as SiteBlock) };
    const first = render(doc);
    for (const block of doc.blocks) doc = cycleBlockVariant(doc, block.id);
    const second = render(doc);
    assert.notEqual(first, second);
    for (const html of [first, second]) {
      for (const block of blocks) assert.match(html, new RegExp(`data-site-block-id="${block.id}"`));
    }
  }
});

test("one moving surface per page, none on health, none when ornaments are off", () => {
  const doc = pageFrom("educacao_mentorias");
  blockOf(doc, "contact").props.decorativeEffect = "motion";
  assert.deepEqual([...resolveBlockEffects(doc, doc.blocks)], [["capa", "motion"], ["contato", "static"]]);
  assert.equal(resolveBlockEffects({ ...doc, niche: "health" }, doc.blocks).size, 0);
  assert.equal(resolveBlockEffects({ ...doc, theme: { ...doc.theme, decorativeEffectsEnabled: false } }, doc.blocks).size, 0);
  assert.equal(resolveBlockEffects({ ...doc, theme: { ...doc.theme, finish: undefined } }, doc.blocks).size, 0);
});

test("the panel hides the fields that the page's look ignores", () => {
  const paths = (type: SiteBlockType, doc: SiteDocumentV2) => fieldsForDocument(type, doc).map(field => field.path);
  const education = pageFrom("educacao_mentorias");
  const classic = { ...education, theme: { ...education.theme, finish: undefined } };
  assert.ok(paths("hero", education).includes("decorativeEffect"));
  assert.ok(paths("gallery", education).includes("imageFit"));
  assert.ok(!paths("hero", classic).includes("decorativeEffect"));
  assert.ok(!paths("gallery", classic).includes("imageFit"));
  assert.ok(!paths("hero", pageFrom("saude_terapia")).includes("decorativeEffect"));
  assert.ok(!paths("offers", pageFrom("links_bio")).includes("title"));
  const tags = (doc: SiteDocumentV2) =>
    fieldsForDocument("offers", doc).some(field => field.itemFields?.some(item => item.path === "tags"));
  assert.equal(tags(education), true);
  assert.equal(tags(classic), false);
});

test("publishing can tell which visible blocks still show the example", () => {
  const doc = pageFrom("saude_terapia");
  assert.deepEqual(blocksWithSampleContent(doc).map(block => block.id), ["capa", "servicos", "como-funciona", "duvidas", "contato"]);
  const questions = blockOf(doc, "faq");
  questions.props.items = [{ id: "q", question: "Atende convênio?", answer: "Não." }];
  assert.ok(!blocksWithSampleContent(doc).includes(questions));
  const hero = blockOf(doc, "hero");
  hero.props.title = "Meu consultório";
  assert.ok(blocksWithSampleContent(doc).includes(hero), "the example credential and picture still count");
  hero.props.credential = "";
  hero.props.image = undefined;
  assert.ok(!blocksWithSampleContent(doc).includes(hero));
  assert.deepEqual(blocksWithSampleContent(migrateV1PageToV2(createStarterSitePage("course", "x"))), []);
});

test("the store builds and restores a page from its template; old templates keep their starter", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "izibizi-site-templates-"));
  const previous = { path: process.env.COMAS_SITE_STORE_PATH, url: process.env.SUPABASE_URL };
  process.env.COMAS_SITE_STORE_PATH = path.join(dir, "site-pages.json");
  delete process.env.SUPABASE_URL;
  try {
    const created = await createSitePageRecord("default", { name: "Consultório", template: "landing", templateId: "saude_terapia" });
    assert.equal(created.draftDoc.niche, "health");
    assert.equal(created.templateId, "saude_terapia");
    assert.equal(created.publishedDoc, null);
    assert.equal(created.draftDoc.theme.finish, "refined");

    const edited = await saveSitePageDraft("default", {
      slug: created.slug,
      doc: { ...created.draftDoc, blocks: created.draftDoc.blocks.slice(0, 1) },
      baseRevision: created.draftRevision,
    });
    const restored = await discardSitePageDraft("default", { slug: created.slug, baseRevision: edited.draftRevision });
    assert.deepEqual(restored.draftDoc.blocks, created.draftDoc.blocks);

    const old = await createSitePageRecord("default", { name: "Turma", template: "course" });
    assert.equal(old.draftDoc.theme.finish, undefined);
  } finally {
    if (previous.path === undefined) delete process.env.COMAS_SITE_STORE_PATH;
    else process.env.COMAS_SITE_STORE_PATH = previous.path;
    if (previous.url !== undefined) process.env.SUPABASE_URL = previous.url;
    await rm(dir, { recursive: true, force: true });
  }
});

test("the AI never receives nor changes facts: credentials, testimonials, prices, links, address and hours", () => {
  const doc = pageFrom("saude_terapia");
  const offers = blockOf(doc, "offers");
  offers.props.items[0]!.price = "R$ 200";
  const proof: SiteBlock = {
    id: "prova", type: "proof", variant: "grid", surface: "default",
    props: { eyebrow: "", title: "Relatos", items: [{ id: "r1", quote: "Relato real", author: "Ana", credential: "2025" }] },
  };
  doc.blocks.push(proof);
  const sent = JSON.stringify(doc.blocks.map(blockTextForAi));
  for (const fact of ["CRP", "R$ 200", "Relato real", "das 9h", "/site-modelos/"]) assert.ok(!sent.includes(fact), fact);

  const hostile = {
    title: "Título novo", credential: "CRP 1", address: "Rua X", hours: "24h", hidden: true, mapUrl: "https://mal.test", image: { url: "https://mal.test/x.png" },
    primaryCta: { href: "https://mal.test" }, decorativeEffect: "motion",
    items: [{ id: "servico-1", title: "Sessão individual", price: "R$ 1", ctaHref: "https://mal.test", quote: "Fui curada" }, { title: "Novo serviço", description: "Texto" }],
  };
  const next = applyAiText(doc, { blocks: doc.blocks.map(block => ({ id: block.id, ...hostile })) });
  const result = JSON.stringify(next);
  assert.doesNotMatch(result, /mal\.test|CRP 1"|Rua X|24h|Fui curada|R\$ 1"/);
  const items = blockOf(next, "offers").props.items;
  assert.equal(items[0]!.title, "Sessão individual");
  assert.equal(items[0]!.price, "R$ 200");
  assert.equal(items[1]!.title, "Novo serviço");
  assert.equal(items[1]!.ctaHref, "");
  assert.deepEqual(blockOf(next, "proof").props.items, proof.props.items);
  assert.equal(new Set(items.map(item => item.id)).size, items.length);
});

test("rewriting one block leaves the rest of the page alone, and a useless reply changes nothing", () => {
  const doc = pageFrom("educacao_mentorias");
  const reply = { seo: { title: "Outro" }, blocks: doc.blocks.map(block => ({ id: block.id, title: "Novo" })) };
  const next = applyAiText(doc, reply, "metodo");
  assert.equal(blockOf(next, "content").props.title, "Novo");
  assert.equal(next.seo.title, doc.seo.title);
  assert.deepEqual(next.blocks.filter(block => block.id !== "metodo"), doc.blocks.filter(block => block.id !== "metodo"));
  for (const bad of [{}, { blocks: "x" }, { blocks: [null, { id: "metodo", title: 3, steps: [null, {}] }] }]) {
    assert.deepEqual(applyAiText(doc, bad), doc);
  }
});

test("a renamed offer no longer asks about the old one on WhatsApp", () => {
  const doc = pageFrom("educacao_mentorias");
  const next = applyAiText(doc, { blocks: [{ id: "turmas", items: [{ id: "turma-1", title: "Leitura crítica" }] }] });
  assert.match(blockOf(next, "offers").props.items[0]!.whatsappMessage!, /Leitura crítica/);
});

test("the prompt follows the niche, and the teacher's knowledge base stays on teaching pages", () => {
  const neutral = { brandName: "Marca", handle: "@marca", persona: "" };
  const renataVoice = {
    brandName: "Texto em Ciclo",
    handle: "@textoemciclo",
    persona: "Você é a assistente editorial da professora Renata Romero.",
  };
  const prompt = (id: string, blockId?: string, voice = neutral) => {
    const { system, user } = buildSiteTextPrompt({ doc: pageFrom(id), brief: "Meu briefing", voice, blockId });
    return { system, user, all: system + user };
  };
  assert.match(prompt("saude_terapia").user, /Não prometa cura/);
  assert.doesNotMatch(prompt("saude_terapia").all, /Renata|textoemciclo|redação/i);
  assert.doesNotMatch(prompt("estetica_portfolio").all, /Renata|textoemciclo|redação/i);
  assert.doesNotMatch(prompt("educacao_mentorias").all, /Renata|textoemciclo|redação/i);
  assert.match(prompt("educacao_mentorias", undefined, renataVoice).system, /Renata/);
  assert.match(prompt("saude_terapia", "duvidas").user, /"id": "duvidas"/);
  assert.doesNotMatch(prompt("saude_terapia", "duvidas").user, /"id": "capa"|"seo"/);
  assert.doesNotMatch(prompt("educacao_mentorias").user, /"id": "depoimentos"/, "hidden blocks are not rewritten");
});

test("revised Bio announces WhatsApp and links only posts with individual Instagram URLs", () => {
  const doc = pageFrom("links_bio");
  doc.contact.instagramHandle = "@creadora";
  const posts = [
    { id: "one", title: "Publicação individual", caption: "", instagramPermalink: "https://instagram.com/p/Codigo/?igsh=tracking" },
    { id: "two", title: "Bastidores do trabalho", caption: "Resumo", instagramPermalink: "https://instagram.com/creadora/" },
  ];
  const html = render(doc, undefined, posts);
  assert.match(html, /href="https:\/\/wa\.me\/[^"]+"[^>]*>[\s\S]*?WhatsApp<\/strong>[\s\S]*?Falar no WhatsApp<\/span>/);
  assert.doesNotMatch(html, /Serviço ou curso principal/);
  assert.match(html, /href="https:\/\/www\.instagram\.com\/p\/Codigo\/"[^>]*aria-label="Publicação individual no Instagram"/);
  assert.match(html, /href="https:\/\/instagram\.com\/creadora\/?"[^>]*>Ver perfil no Instagram/);
  assert.doesNotMatch(html, /Bastidores d<\/span>|aria-label="Bastidores/);
  assert.equal(html.match(/Bastidores do trabalho/g)?.length, 1);

  const existing = render({ ...doc, templateRevision: undefined }, undefined, posts);
  assert.doesNotMatch(existing, /p\/Codigo|Ver perfil no Instagram/);
  assert.match(existing, /Bastidores d<\/span>/);
});

test("revised aesthetics offers a mobile shortcut only when Services is visible", () => {
  const doc = pageFrom("estetica_portfolio");
  const html = render(doc);
  assert.match(html, /href="#ofertas"[^>]*@4xl:hidden[^>]*>Ver serviços/);
  assert.match(html, /id="ofertas"[^>]*scroll-mt-24/);
  blockOf(doc, "offers").hidden = true;
  assert.doesNotMatch(render(doc), />Ver serviços</);
  assert.doesNotMatch(render({ ...pageFrom("estetica_portfolio"), templateRevision: undefined }), />Ver serviços</);
});

test("revised Health keeps the registration together after a long professional name", () => {
  const doc = pageFrom("saude_terapia");
  blockOf(doc, "hero").props.credential = "Clara Martins Albuquerque de Souza · CRP 06/123456 · Psicóloga";
  assert.match(render(doc), /Clara Martins Albuquerque de Souza · <span class="whitespace-nowrap">CRP 06\/123456<\/span> · Psicóloga/);
  assert.doesNotMatch(render({ ...doc, templateRevision: undefined }), /whitespace-nowrap">CRP/);
});
