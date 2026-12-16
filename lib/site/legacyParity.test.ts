import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import SitePageView from "@/components/site/SitePageView";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import type { SocialTheme } from "@/lib/social/types";
import { migrateV1PageToV2, projectV2ToV1Page, upgradeFirstV2Document } from "./migrate";
import { createStarterSitePage, normalizeSitePage, type SitePage, type SitePageTemplate } from "./model";
import type { SiteBlock, SiteDocumentV2 } from "./schema";

const POSTS = [1, 2, 3, 4].map(n => ({ id: `p${n}`, title: `Post ${n}`, caption: `Legenda ${n}` }));
const INTERNAL_NAME = "Nome interno da página";

function legacyPage(template: SitePageTemplate, change?: (page: SitePage) => void): SitePage {
  const page = normalizeSitePage(createStarterSitePage(template, "pagina"), "pagina");
  page.name = INTERNAL_NAME;
  page.hero.title = "Título da capa";
  page.hero.eyebrow = "Selo da capa";
  page.hero.ctaLabel = "Botão principal";
  page.hero.ctaWhatsappMessage = "Quero saber mais";
  if (template !== "links") {
    page.hero.secondaryLabel = "Botão secundário";
    page.hero.secondaryHref = "#duvidas";
    delete page.hero.secondaryWhatsappMessage;
  }
  page.recentPosts.enabled = true;
  page.contact.footerNote = "Nota do rodapé";
  change?.(page);
  return page;
}

/** The shape written by the first V2 release, while the legacy view still drew the public page. */
function firstV2Document(page: SitePage): SiteDocumentV2 {
  const doc = migrateV1PageToV2(page);
  const find = (id: string) => structuredClone(doc.blocks.find(block => block.id === id)!);
  const content = find("content-manifesto");
  if (content.type === "content") content.props.badges = [...page.manifesto.badges];
  const proof = { ...find("proof-1"), surface: "soft" };
  const faq = { ...find("faq-1"), variant: "single" };
  const contact = {
    id: "contact-1",
    type: "contact",
    variant: "banner",
    surface: "contrast",
    props: { title: page.contact.footerNote || page.name },
  };
  return {
    ...doc,
    blocks: [find("hero-1"), content, find("offers-1"), proof, faq, find("studio-feed-1"), contact] as SiteBlock[],
  };
}

function render(doc: SiteDocumentV2, whatsappNumber = "5511999998888") {
  const theme = { ...DEFAULT_SOCIAL_THEME, whatsappNumber } as SocialTheme;
  const html = renderToStaticMarkup(
    createElement(SitePageView, { page: projectV2ToV1Page(doc, true), doc, theme, recentPosts: POSTS }),
  );
  return {
    html,
    sections: [...html.matchAll(/data-site-section="(\w+)"/g)].map(match => match[1]),
    count: (text: string) => html.split(`>${text}<`).length - 1,
  };
}

for (const [source, build] of [
  ["legacy record", migrateV1PageToV2],
  ["first V2 document", (page: SitePage) => upgradeFirstV2Document(firstV2Document(page))],
] as const) {
  for (const template of ["landing", "course"] as const) {
    test(`${source}: a published ${template} page keeps order, menu and closing call`, () => {
      const view = render(build(legacyPage(template)));
      assert.deepEqual(
        view.sections.filter((name, i, all) => name !== all[i - 1]),
        ["hero", "manifesto", "offers", "posts", "testimonials", "faq", "contact"],
      );
      assert.equal(view.count(template === "course" ? "Turma" : "Cursos"), 1);
      assert.equal(view.count("Ofertas"), 0);
      assert.equal(view.count("Título da capa"), 2);
      assert.equal(view.html.split("Botão principal").length - 1, 3, "header, cover and closing call");
      assert.equal(view.count("Botão secundário"), 2);
      assert.equal(view.count("Nota do rodapé"), 1);
      assert.ok(!view.html.includes(INTERNAL_NAME));
    });
  }

  test(`${source}: a published links page keeps the list first and no closing call`, () => {
    const view = render(build(legacyPage("links")));
    assert.deepEqual(view.sections, ["hero", "offers", "hero", "posts", "contact"]);
    assert.equal(view.count("Título da capa"), 1);
    assert.equal(view.count("Por onde começar"), 0);
    assert.equal(view.html.split("Botão principal").length - 1, 1);
    assert.ok(view.html.indexOf("Botão principal") > view.html.indexOf("data-site-section=\"offers\""));
    assert.ok(!view.html.includes("Legenda 1"));
    assert.equal(view.count("Nota do rodapé"), 1);
  });

  test(`${source}: the internal page name never becomes public text`, () => {
    for (const template of ["landing", "course", "links"] as const) {
      const view = render(build(legacyPage(template, page => { page.contact.footerNote = ""; })));
      assert.ok(!view.html.includes(INTERNAL_NAME), template);
    }
  });

  test(`${source}: the badge strip stays when the text section is off`, () => {
    const page = legacyPage("landing", draft => {
      draft.manifesto.enabled = false;
      draft.manifesto.badges = ["Selo um", "Selo dois"];
    });
    const doc = build(page);
    const view = render(doc);
    assert.equal(view.count("Selo um"), 1);
    assert.equal(view.count("Método"), 0);
    assert.ok(!view.html.includes(page.manifesto.title.slice(0, 12)));
    assert.deepEqual(projectV2ToV1Page(doc, true).manifesto, page.manifesto);
  });

  test(`${source}: empty sections leave no header, number or menu item`, () => {
    const view = render(build(legacyPage("landing", page => {
      page.offers.items = [];
      page.faq.items = [];
    })));
    assert.ok(!view.sections.includes("offers") && !view.sections.includes("faq"));
    assert.equal(view.count("Cursos"), 0);
  });
}

test("the closing call disappears when its buttons lead nowhere", () => {
  const page = legacyPage("landing", draft => {
    draft.hero.secondaryLabel = "";
    draft.hero.secondaryHref = "";
    draft.hero.ctaHref = "";
  });
  assert.equal(render(migrateV1PageToV2(page), "").count("Título da capa"), 1);
});

test("upgrade leaves documents edited in the modular editor untouched", () => {
  const first = firstV2Document(legacyPage("landing"));
  const upgraded = upgradeFirstV2Document(first);
  assert.equal(upgradeFirstV2Document(upgraded), upgraded);

  const edited = structuredClone(first);
  const contact = edited.blocks.at(-1)!;
  if (contact.type === "contact") contact.props.description = "Escrito no editor";
  assert.equal(upgradeFirstV2Document(edited), edited);
});

test("decorative details follow the theme switch", () => {
  const doc = migrateV1PageToV2(legacyPage("landing", page => {
    page.hero.imageUrl = "https://izibizi.app/media/capa.webp";
    page.manifesto.badges = [];
  }));
  assert.ok(render(doc).html.includes("✱"));
  assert.ok(!render({ ...doc, theme: { ...doc.theme, decorativeEffectsEnabled: false } }).html.includes("✱"));
});
