import assert from "node:assert/strict";
import test from "node:test";
import { resolveRequestSiteOrigin } from "@/lib/seo";
import {
  createStarterSitePage,
  normalizeSitePage,
  publicPathForPage,
  sanitizeSiteSlug,
} from "./model";
import { buildSitemapEntries, metadataForSitePage, resolveAppleWebAppTitle } from "./renderData";
import {
  applyWhatsAppToPage,
  auditSitePageWhatsApp,
  buildWhatsAppUrl,
  extractWhatsAppPhone,
  isBrokenWhatsAppHref,
  resolveSiteCtaHref,
  validateWhatsAppNumber,
} from "./whatsapp";

test("sanitizeSiteSlug normalizes accents, spaces, and special characters", () => {
  assert.equal(sanitizeSiteSlug("Turma ENEM & Redação 2026!"), "turma-enem-redacao-2026");
  assert.equal(sanitizeSiteSlug("  ---Links Bio---  "), "links-bio");
});

test("publicPathForPage maps home to / and custom slugs to /p/[slug]", () => {
  assert.equal(publicPathForPage("home"), "/");
  assert.equal(publicPathForPage("turma-enem"), "/p/turma-enem");
  assert.equal(publicPathForPage("links"), "/p/links");
});

test("createStarterSitePage builds complete defaults without bare wa.me/ links", () => {
  const landing = createStarterSitePage("landing", "home");
  assert.equal(landing.slug, "home");
  assert.equal(landing.published, false);
  assert.ok(landing.hero.title.length > 0);
  assert.ok(landing.offers.items.length >= 2);
  assert.equal(landing.hero.secondaryHref, "");
  assert.equal(landing.contact.whatsappUrl, "");
  assert.ok(landing.offers.items.every(item => item.ctaHref === ""));

  const links = createStarterSitePage("links", "links", undefined, "(11) 98765-4321");
  assert.equal(links.template, "links");
  assert.equal(links.manifesto.enabled, false);
  assert.ok(links.hero.ctaHref.startsWith("https://wa.me/5511987654321?text="));
  assert.ok(links.offers.items[0]!.ctaHref.startsWith("https://wa.me/5511987654321?text="));
  assert.equal(links.offers.items[2]!.ctaHref, "/");

  const course = createStarterSitePage("course", "turma-enem");
  assert.equal(course.template, "course");
  assert.equal(course.faq.enabled, true);
  assert.equal(course.hero.ctaHref, "");
});

test("normalizeSitePage preserves fields and clamps recentPosts limit", () => {
  const normalized = normalizeSitePage(
    {
      slug: "Mentoria 2026",
      template: "course",
      published: true,
      contact: {
        instagramHandle: "@textoemciclo",
        whatsappUrl: "https://wa.me/5511999998888",
        email: "",
        footerNote: "",
      },
      recentPosts: { enabled: true, eyebrow: "IG", title: "Posts", limit: 99 },
    },
    "fallback",
  );
  assert.equal(normalized.slug, "mentoria-2026");
  assert.equal(normalized.published, true);
  assert.equal(normalized.recentPosts.limit, 8);
  assert.equal(normalized.contact.whatsappNumber, "5511999998888");
});

test("WhatsApp phone extraction, validation, and URL generation handle BR, intl, and broken links", () => {
  assert.equal(extractWhatsAppPhone("(11) 99999-8888"), "5511999998888");
  assert.equal(extractWhatsAppPhone("+55 11 99999-8888"), "5511999998888");
  assert.equal(extractWhatsAppPhone("005511999998888"), "5511999998888");
  assert.equal(extractWhatsAppPhone("+1 (415) 555-2671"), "14155552671");
  assert.equal(extractWhatsAppPhone("https://api.whatsapp.com/send?phone=5511999998888&text=Oi"), "5511999998888");
  assert.equal(extractWhatsAppPhone("https://example.com/12345678901"), "");

  assert.equal(validateWhatsAppNumber("").empty, true);
  assert.equal(validateWhatsAppNumber("12345").valid, false);
  assert.equal(validateWhatsAppNumber("https://wa.me/").valid, false);
  assert.equal(validateWhatsAppNumber("(11) 99999-8888").digits, "5511999998888");

  assert.equal(isBrokenWhatsAppHref("https://wa.me/"), true);
  assert.equal(isBrokenWhatsAppHref("https://wa.me/?text=oi"), true);
  assert.equal(isBrokenWhatsAppHref("https://api.whatsapp.com/send"), true);
  assert.equal(isBrokenWhatsAppHref("https://wa.me/5511999998888"), false);
  assert.equal(isBrokenWhatsAppHref("#ofertas"), false);

  assert.equal(buildWhatsAppUrl("https://wa.me/", "Oi"), "");
  assert.equal(
    buildWhatsAppUrl("(11) 99999-8888", "Quero entrar na turma"),
    "https://wa.me/5511999998888?text=Quero%20entrar%20na%20turma",
  );
});

test("resolveSiteCtaHref, auditSitePageWhatsApp, and applyWhatsAppToPage prevent bare wa.me/ links", () => {
  assert.equal(
    resolveSiteCtaHref({
      href: "https://wa.me/",
      defaultMessage: "Olá! Quero saber mais.",
      effectiveWhatsApp: "",
    }),
    null,
  );
  assert.equal(
    resolveSiteCtaHref({
      href: "https://wa.me/",
      defaultMessage: "Olá! Quero saber mais.",
      effectiveWhatsApp: "5511999998888",
    }),
    "https://wa.me/5511999998888?text=Ol%C3%A1!%20Quero%20saber%20mais.",
  );
  assert.equal(resolveSiteCtaHref({ href: "#ofertas", effectiveWhatsApp: "" }), "#ofertas");
  assert.equal(resolveSiteCtaHref({ href: "/", effectiveWhatsApp: "" }), "/");

  const legacyPage = createStarterSitePage("landing", "home");
  legacyPage.hero.secondaryHref = "https://wa.me/";
  legacyPage.offers.items[0]!.ctaHref = "https://wa.me/";
  legacyPage.contact.whatsappUrl = "https://wa.me/";

  const withoutNumber = auditSitePageWhatsApp(legacyPage, "");
  assert.equal(withoutNumber.hasIssues, true);
  assert.equal(withoutNumber.source, "none");
  assert.ok(withoutNumber.unconfiguredLocations.includes("Botão secundário da capa"));
  assert.ok(withoutNumber.unconfiguredLocations.includes("Rodapé (WhatsApp)"));

  const withBrandNumber = auditSitePageWhatsApp(legacyPage, "11988887777");
  assert.equal(withBrandNumber.hasIssues, false);
  assert.equal(withBrandNumber.source, "brand");
  assert.equal(withBrandNumber.effectiveNumber, "5511988887777");

  const cleanedUnconfigured = applyWhatsAppToPage(legacyPage, "");
  assert.equal(cleanedUnconfigured.hero.secondaryHref, "");
  assert.equal(cleanedUnconfigured.offers.items[0]!.ctaHref, "");
  assert.equal(cleanedUnconfigured.contact.whatsappUrl, "");
  assert.ok(Boolean(cleanedUnconfigured.offers.items[0]!.whatsappMessage));

  const populatedFromBrand = applyWhatsAppToPage(cleanedUnconfigured, "(11) 98888-7777");
  assert.ok(populatedFromBrand.hero.secondaryHref?.startsWith("https://wa.me/5511988887777?text="));
  assert.ok(populatedFromBrand.offers.items[0]!.ctaHref.startsWith("https://wa.me/5511988887777?text="));
});

test("SEO helpers resolve current request origin, build sitemap for published pages, and compute dynamic appleWebApp title", () => {
  const vercelHeaders = new Headers({
    "x-forwarded-host": "comas-sepia.vercel.app",
    "x-forwarded-proto": "https",
  });
  assert.equal(resolveRequestSiteOrigin(vercelHeaders), "https://comas-sepia.vercel.app");

  const localHeaders = new Headers({ host: "localhost:3000" });
  assert.equal(resolveRequestSiteOrigin(localHeaders), "http://localhost:3000");

  const home = createStarterSitePage("landing", "home");
  home.published = true;
  const links = createStarterSitePage("links", "links");
  links.published = true;
  const draft = createStarterSitePage("course", "rascunho");
  draft.published = false;

  const entries = buildSitemapEntries([home, links, draft], "https://comas-sepia.vercel.app/");
  assert.deepEqual(
    entries.map(e => e.url),
    ["https://comas-sepia.vercel.app/", "https://comas-sepia.vercel.app/p/links"],
  );

  const meta = metadataForSitePage(links, {
    brandName: "Texto em Ciclo",
    handle: "@textoemciclo",
    tagline: "Escrita é processo",
    palette: {
      background: "#fff",
      surface: "#fff",
      primary: "#000",
      accent: "#000",
      accentSoft: "#eee",
      muted: "#666",
      wrong: "#c00",
      right: "#080",
    },
    displayFont: "serif",
    showSlideNumbers: true,
    showFooterHandle: true,
  });
  assert.equal(resolveAppleWebAppTitle(links), "Links · Texto em Ciclo (@textoemciclo)");
  assert.deepEqual(meta.appleWebApp, {
    capable: true,
    title: "Links · Texto em Ciclo (@textoemciclo)",
    statusBarStyle: "default",
  });
});
