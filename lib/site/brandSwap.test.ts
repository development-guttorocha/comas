import assert from "node:assert/strict";
import test from "node:test";
import { NEUTRAL_SOCIAL_THEME } from "@/lib/social/presets";
import type { SocialTheme } from "@/lib/social/types";
import { planBrandSwap, removeSampleBlocks } from "./brandSwap";
import { buildSitePublishChecklist } from "./publishReadiness";
import type { SiteDocumentV2 } from "./schema";
import {
  buildSiteTemplateDocument,
  DEMO_BRAND_PATTERN,
  findSiteTemplate,
  type SiteTemplateBrand,
} from "./templates";

const BRAND: SocialTheme = {
  ...NEUTRAL_SOCIAL_THEME,
  brandName: "Maré Alta Studio",
  handle: "@marealtastudio",
  whatsappNumber: "11999998888",
};

function fromTemplate(templateId: string, brand?: SiteTemplateBrand): SiteDocumentV2 {
  const template = findSiteTemplate(templateId);
  assert.ok(template, templateId);
  return buildSiteTemplateDocument(template, { name: "Minha página", slug: "minha-pagina", ...(brand ? { brand } : {}) });
}

const demo = new RegExp(DEMO_BRAND_PATTERN.source, "i");

test("Links da bio nasce com a marca do espaço e sem exemplos", () => {
  const doc = fromTemplate("links_bio", BRAND);
  const json = JSON.stringify(doc.blocks);
  assert.match(json, /"title":"Maré Alta Studio"/);
  assert.match(json, /"title":"Links principais"/);
  assert.match(json, /https:\/\/instagram\.com\/marealtastudio/);
  assert.doesNotMatch(json, /Serviço ou curso principal|\(exemplo\)/);
  assert.doesNotMatch(json, demo);
  assert.deepEqual(
    buildSitePublishChecklist(doc, { brandName: BRAND.brandName, brandWhatsApp: BRAND.whatsappNumber }).sampleBlockIds,
    [],
  );
});

test("Links da bio sem Instagram nem WhatsApp não inventa link", () => {
  const doc = fromTemplate("links_bio", { brandName: "Maré Alta Studio", handle: "", whatsappNumber: "" });
  const offers = doc.blocks.find(block => block.type === "offers");
  assert.ok(offers && offers.type === "offers");
  assert.ok(offers.props.items.every(item => !item.ctaHref));
});

test("troca a marca de demonstração e preserva o que foi editado", () => {
  const doc = fromTemplate("atelier-full-bleed");
  const offers = doc.blocks.find(block => block.type === "offers");
  assert.ok(offers && offers.type === "offers");
  offers.props.title = "Minha coleção SOLARA autoral";
  const before = JSON.stringify(doc);

  const plan = planBrandSwap(doc, BRAND);
  assert.equal(JSON.stringify(doc), before, "não altera o documento original");
  assert.ok(plan.changes.some(change => change.before === "SOLARA" && /MAR[EÉ]/i.test(change.after)));
  assert.ok(plan.changedBlockCount > 0);
  assert.ok(plan.preserved.some(entry => entry.value === "Minha coleção SOLARA autoral"));
  assert.match(JSON.stringify(plan.nextDoc), /Minha coleção SOLARA autoral/);
  assert.ok(plan.examples.some(example => /\(exemplo\)/.test(example.snippet)));
  assert.equal(plan.nextDoc.blocks.length, doc.blocks.length);

  const again = planBrandSwap(plan.nextDoc, BRAND);
  assert.equal(again.changes.filter(change => change.key !== "theme").length, 0);
});

test("marca e perfil do criador que lembram a demonstração não são sobrescritos", () => {
  const doc = fromTemplate("atelier-full-bleed");
  doc.brandDisplayName = "Casa Ipê Arquitetura";
  doc.contact = { ...doc.contact, instagramHandle: "@solara.atelier" };

  const plan = planBrandSwap(doc, BRAND);
  assert.equal(plan.brandName, "Casa Ipê Arquitetura");
  assert.equal(plan.nextDoc.brandDisplayName, "Casa Ipê Arquitetura");
  assert.equal(plan.nextDoc.contact.instagramHandle, "@solara.atelier");
  assert.ok(plan.changes.some(change => change.before === "SOLARA" && /CASA IP[EÊ]/i.test(change.after)));

  const fromTheme = planBrandSwap(fromTemplate("atelier-full-bleed"), { ...BRAND, brandName: "Casa Ipê Arquitetura" });
  assert.equal(fromTheme.brandName, "Casa Ipê Arquitetura");
  assert.ok(fromTheme.changedBlockCount > 0);
});

test("nome de página de demonstração ou provisório vira a marca do espaço", () => {
  for (const pageBrand of ["SOLARA", "Sua marca"]) {
    const doc = fromTemplate("atelier-full-bleed");
    doc.brandDisplayName = pageBrand;
    assert.equal(planBrandSwap(doc, BRAND).nextDoc.brandDisplayName, "Maré Alta Studio");
  }
});

test("sem nome de marca configurado, nada é trocado", () => {
  const doc = fromTemplate("atelier-full-bleed");
  for (const brandName of ["", "Sua marca"]) {
    const plan = planBrandSwap(doc, { ...BRAND, brandName, handle: "" });
    assert.equal(plan.brandName, "");
    assert.deepEqual(plan.changes, []);
    assert.equal(plan.canSwapColors, false);
    assert.ok(plan.examples.length > 0);
  }
});

test("cores da marca são opcionais", () => {
  const doc = fromTemplate("atelier-full-bleed");
  const withColors = planBrandSwap(doc, BRAND);
  assert.equal(withColors.canSwapColors, true);
  assert.equal(withColors.nextDoc.theme.useBrandPalette, true);
  const without = planBrandSwap(doc, BRAND, { useBrandColors: false });
  assert.deepEqual(without.nextDoc.theme, doc.theme);
});

test("remover todos os exemplos mantém a capa e o contato", () => {
  const doc = fromTemplate("atelier-full-bleed");
  const plan = planBrandSwap(doc, BRAND);
  const bulk = plan.examples.filter(example => example.bulkRemovable).map(example => example.blockId);
  assert.ok(bulk.length > 0);
  const next = removeSampleBlocks(plan.nextDoc, bulk);
  assert.equal(next.blocks.length, plan.nextDoc.blocks.length - bulk.length);
  assert.ok(next.blocks.some(block => block.type === "hero"));
  assert.ok(next.blocks.some(block => block.type === "contact"));
  const hero = next.blocks.find(block => block.type === "hero")!;
  assert.deepEqual(removeSampleBlocks(next, [hero.id]).blocks, next.blocks);
});
