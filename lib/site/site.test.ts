import { migrateLegacyV1ToRecord } from "./records";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { resolveRequestSiteOrigin } from "@/lib/seo";
import type { SocialPost } from "@/lib/social/types";
import { sameOrigin } from "@/lib/translations/auth";
import {
  mergeV1IntoV2Document,
  migrateV1PageToV2,
  projectV2ToV1Page,
} from "./migrate";
import {
  createStarterSitePage,
  normalizeSitePage,
  publicPathForPage,
  sanitizeSiteSlug,
} from "./model";
import {
  buildSitemapEntries,
  extractRecentSitePosts,
  metadataForSitePage,
  resolveAppleWebAppTitle,
} from "./renderData";
import {
  extractSiteDocumentImageUrls,
  isSafeGoogleMapsUrl,
  normalizeSiteThemeConfig,
  sanitizeSiteHref,
  sanitizeSiteImageUrl,
  type SiteDocumentV2,
} from "./schema";
import {
  createSitePageRecord,
  discardSitePageDraft,
  getSitePageRecord,
  listPublishedSitePageRecords,
  listSitePageRecords,
  publishSitePage,
  rollbackSitePagePublication,
  saveSitePageDraft,
  SitePageConflictError,
  SitePageValidationError,
  unpublishSitePage,
} from "./store";
import {
  applyWhatsAppToDocument,
  applyWhatsAppToPage,
  auditSiteDocumentWhatsApp,
  auditSitePageWhatsApp,
  buildWhatsAppUrl,
  extractWhatsAppPhone,
  isBrokenWhatsAppHref,
  isDynamicWhatsAppCta,
  isWhatsAppCta,
  linkCtaToWhatsApp,
  resolveSiteCtaHref,
  unlinkCtaFromWhatsApp,
  updateCtaHrefValue,
  updateCtaWhatsAppMessage,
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

test("createStarterSitePage builds complete defaults without bare wa.me/ links and keeps WhatsApp CTAs dynamic", () => {
  const landing = createStarterSitePage("landing", "home");
  assert.equal(landing.slug, "home");
  assert.equal(landing.published, false);
  assert.ok(landing.hero.title.length > 0);
  assert.ok(landing.offers.items.length >= 2);
  assert.equal(landing.hero.secondaryHref, "");
  assert.ok(landing.hero.secondaryWhatsappMessage);
  assert.equal(landing.contact.whatsappUrl, "");
  assert.ok(landing.offers.items.every(item => item.ctaHref === ""));

  const links = createStarterSitePage("links", "links", undefined, "(11) 98765-4321");
  assert.equal(links.template, "links");
  assert.equal(links.manifesto.enabled, false);
  assert.equal(links.hero.ctaHref, "");
  assert.ok(links.hero.ctaWhatsappMessage);
  assert.ok(
    resolveSiteCtaHref({
      href: links.hero.ctaHref,
      whatsappMessage: links.hero.ctaWhatsappMessage,
      effectiveWhatsApp: "(11) 98765-4321",
    })?.startsWith("https://wa.me/5511987654321?text="),
  );
  assert.equal(links.offers.items[0]!.ctaHref, "");
  assert.ok(
    resolveSiteCtaHref({
      href: links.offers.items[0]!.ctaHref,
      whatsappMessage: links.offers.items[0]!.whatsappMessage,
      effectiveWhatsApp: "(11) 98765-4321",
    })?.startsWith("https://wa.me/5511987654321?text="),
  );
  assert.equal(links.offers.items[2]!.ctaHref, "/");

  const course = createStarterSitePage("course", "turma-enem");
  assert.equal(course.template, "course");
  assert.equal(course.faq.enabled, true);
  assert.equal(course.hero.ctaHref, "");
  assert.ok(course.hero.ctaWhatsappMessage);
});

test("normalizeSitePage preserves fields, clamps recentPosts limit, and respects unlinked hero CTAs", () => {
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

  const baseLanding = createStarterSitePage("landing", "home");
  const unlinked = normalizeSitePage(
    {
      ...baseLanding,
      hero: {
        eyebrow: baseLanding.hero.eyebrow,
        title: baseLanding.hero.title,
        subtitle: baseLanding.hero.subtitle,
        ctaLabel: baseLanding.hero.ctaLabel,
        ctaHref: baseLanding.hero.ctaHref,
        secondaryLabel: "Falar depois",
        secondaryHref: "",
      },
    },
    "home",
  );
  assert.equal(unlinked.hero.secondaryWhatsappMessage, undefined);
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

test("resolveSiteCtaHref, auditSitePageWhatsApp, applyWhatsAppToPage, and CTA helpers handle dynamic WhatsApp cleanly", () => {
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
  assert.equal(
    resolveSiteCtaHref({
      href: "https://wa.me/5511999998888?text=Antigo",
      whatsappMessage: "Novo texto",
      defaultMessage: "Padrão",
      effectiveWhatsApp: "5511977776666",
    }),
    "https://wa.me/5511999998888?text=Novo%20texto",
  );
  assert.equal(
    resolveSiteCtaHref({
      href: "https://wa.me/5511999998888?text=Antigo",
      whatsappMessage: "",
      defaultMessage: "Padrão",
    }),
    "https://wa.me/5511999998888?text=Padr%C3%A3o",
  );
  assert.equal(
    resolveSiteCtaHref({
      href: "",
      whatsappMessage: "Oi",
      effectiveWhatsApp: "5511988887777",
    }),
    "https://wa.me/5511988887777?text=Oi",
  );
  assert.equal(
    resolveSiteCtaHref({
      href: "",
      whatsappMessage: "Oi",
      effectiveWhatsApp: "5511977776666",
    }),
    "https://wa.me/5511977776666?text=Oi",
  );
  assert.equal(
    resolveSiteCtaHref({
      href: "",
      whatsappMessage: "Oi",
      effectiveWhatsApp: "",
    }),
    null,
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

  const dynamicWithBrand = applyWhatsAppToPage(cleanedUnconfigured, "(11) 98888-7777");
  assert.equal(dynamicWithBrand.hero.secondaryHref, "");
  assert.ok(dynamicWithBrand.hero.secondaryWhatsappMessage);
  assert.equal(dynamicWithBrand.offers.items[0]!.ctaHref, "");
  assert.ok(dynamicWithBrand.offers.items[0]!.whatsappMessage);

  const editedExplicitPage = createStarterSitePage("landing", "home");
  editedExplicitPage.hero.ctaHref = "https://wa.me/5511911112222?text=Antigo";
  editedExplicitPage.hero.ctaWhatsappMessage = "Editado pelo usuário";
  editedExplicitPage.offers.items[0]!.ctaHref = "#ofertas";
  editedExplicitPage.offers.items[0]!.whatsappMessage = "Sobra antiga";

  const overwritten = applyWhatsAppToPage(editedExplicitPage, "(11) 98888-7777", {
    overwriteExistingWhatsApp: true,
  });
  assert.equal(overwritten.hero.ctaHref, "");
  assert.equal(overwritten.hero.ctaWhatsappMessage, "Editado pelo usuário");
  assert.equal(overwritten.offers.items[0]!.ctaHref, "#ofertas");
  assert.equal(overwritten.offers.items[0]!.whatsappMessage, undefined);

  // Editor CTA helper flows: clearing message keeps input mounted; editing explicit wa.me syncs href.
  const linked = linkCtaToWhatsApp("Olá!");
  assert.deepEqual(linked, { href: "", whatsappMessage: "Olá!" });
  const clearedMsg = updateCtaWhatsAppMessage(linked, "");
  assert.deepEqual(clearedMsg, { href: "", whatsappMessage: "" });
  assert.equal(isDynamicWhatsAppCta(clearedMsg.href, clearedMsg.whatsappMessage), true);
  assert.equal(isWhatsAppCta(clearedMsg.href, clearedMsg.whatsappMessage), true);

  const syncedExplicit = updateCtaWhatsAppMessage(
    { href: "https://wa.me/5511999998888?text=Antigo", whatsappMessage: "Antigo" },
    "Nova mensagem",
  );
  assert.equal(syncedExplicit.href, "https://wa.me/5511999998888?text=Nova%20mensagem");
  assert.equal(syncedExplicit.whatsappMessage, "Nova mensagem");

  const switchedToAnchor = updateCtaHrefValue(syncedExplicit, "#ofertas");
  assert.deepEqual(switchedToAnchor, { href: "#ofertas", whatsappMessage: undefined });
  assert.equal(isWhatsAppCta(switchedToAnchor.href, switchedToAnchor.whatsappMessage), false);

  const clearedExplicitToDynamic = updateCtaHrefValue(
    { href: "https://wa.me/5511999998888?text=Oi", whatsappMessage: undefined },
    "",
  );
  assert.deepEqual(clearedExplicitToDynamic, { href: "", whatsappMessage: "Oi" });
  assert.deepEqual(unlinkCtaFromWhatsApp(syncedExplicit.href), { href: "", whatsappMessage: undefined });
  assert.deepEqual(unlinkCtaFromWhatsApp("/cursos"), { href: "/cursos", whatsappMessage: undefined });
});

test("SEO helpers resolve current request origin, build sitemap for published pages, and compute dynamic appleWebApp title", () => {
  const vercelHeaders = new Headers({
    "x-forwarded-host": "comas-sepia.vercel.app",
    "x-forwarded-proto": "https",
  });
  assert.equal(resolveRequestSiteOrigin(vercelHeaders), "https://comas-sepia.vercel.app");

  const localHeaders = new Headers({ host: "localhost:3000" });
  assert.equal(resolveRequestSiteOrigin(localHeaders), "http://localhost:3000");

  const emptyForwardedHeaders = new Headers({ "x-forwarded-host": "   ", host: "comas.example" });
  assert.equal(resolveRequestSiteOrigin(emptyForwardedHeaders), "https://comas.example");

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

test("sanitizeSiteSlug, strict allowlist URL sanitizers, theme hex validation, and Google Maps validation", () => {
  const sqlSlugRegex = /^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/;
  // Truncates right before a space -> hyphen at position 48 must be stripped
  const edgeSlug = sanitizeSiteSlug("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa bbb");
  assert.equal(edgeSlug.length, 47);
  assert.ok(sqlSlugRegex.test(edgeSlug));
  assert.ok(sqlSlugRegex.test(sanitizeSiteSlug("a")));

  // Rejects dangerous schemes, control-char/backslash path bypasses, blob/ftp
  for (const dangerous of [
    "javascript:alert(1)",
    "  java\tscript:alert(1)",
    "vbscript:msgbox(1)",
    "data:text/html,<script>alert(1)</script>",
    "//evil.example/phish",
    "/\t/evil.example",
    "/\n/evil.example",
    "/\\evil.example",
    "\\\\evil.example",
    "blob:https://evil.example/123",
    "ftp://evil.example/file",
  ]) {
    assert.equal(sanitizeSiteHref(dangerous), "", `expected sanitizeSiteHref to reject ${JSON.stringify(dangerous)}`);
    assert.equal(resolveSiteCtaHref({ href: dangerous }), null, `expected resolveSiteCtaHref to reject ${JSON.stringify(dangerous)}`);
  }

  // Allows expected safe links and bare domain shorthands
  assert.equal(sanitizeSiteHref("#ofertas"), "#ofertas");
  assert.equal(resolveSiteCtaHref({ href: "#ofertas" }), "#ofertas");
  assert.equal(sanitizeSiteHref("/texto-em-ciclo/links"), "/texto-em-ciclo/links");
  assert.equal(resolveSiteCtaHref({ href: "/texto-em-ciclo/links" }), "/texto-em-ciclo/links");
  assert.equal(sanitizeSiteHref("https://izibizi.app/p/turma"), "https://izibizi.app/p/turma");
  assert.equal(resolveSiteCtaHref({ href: "https://izibizi.app/p/turma" }), "https://izibizi.app/p/turma");
  assert.equal(resolveSiteCtaHref({ href: "mailto:oi@izibizi.app" }), "mailto:oi@izibizi.app");
  assert.equal(resolveSiteCtaHref({ href: "tel:+5511999998888" }), "tel:+5511999998888");
  assert.equal(resolveSiteCtaHref({ href: "instagram.com/textoemciclo" }), "https://instagram.com/textoemciclo");

  // Image URL allowlist
  assert.equal(sanitizeSiteImageUrl("data:image/svg+xml,<svg/>"), "");
  assert.equal(sanitizeSiteImageUrl("javascript:alert(1)"), "");
  assert.equal(sanitizeSiteImageUrl("//cdn.evil.example/x.png"), "");
  assert.equal(sanitizeSiteImageUrl("/\\evil.example/x.png"), "");
  assert.equal(sanitizeSiteImageUrl("blob:https://evil.example/abc"), "");
  assert.equal(sanitizeSiteImageUrl("ftp://evil.example/x.png"), "");
  assert.equal(sanitizeSiteImageUrl("data:image/png;base64,iVBORw0KGgo="), "data:image/png;base64,iVBORw0KGgo=");
  assert.equal(sanitizeSiteImageUrl("/social-media/foto.webp"), "/social-media/foto.webp");
  assert.equal(sanitizeSiteImageUrl("https://izibizi.app/media/foto.webp"), "https://izibizi.app/media/foto.webp");

  // Hex palette sanitization rejects CSS injection strings
  const normalizedTheme = normalizeSiteThemeConfig({
    presetId: "izibizi_marca",
    palette: {
      background: "red; background-image: url(https://evil.example)",
      surface: "#ffffff",
      primary: "rgb(1,2,3)",
      accent: "#B4532A",
      accentSoft: "expression(alert(1))",
      muted: "#665e57",
    },
  });
  assert.equal(normalizedTheme.palette.background, "#F7F5F3");
  assert.equal(normalizedTheme.palette.surface, "#ffffff");
  assert.equal(normalizedTheme.palette.primary, "#190701");
  assert.equal(normalizedTheme.palette.accent, "#B4532A");
  assert.equal(normalizedTheme.palette.accentSoft, "#F3E5DE");
  assert.equal(normalizedTheme.palette.muted, "#665e57");

  assert.equal(isSafeGoogleMapsUrl("https://www.google.com/maps/place/Sao+Paulo"), true);
  assert.equal(isSafeGoogleMapsUrl("https://maps.google.com/?q=Av+Paulista"), true);
  assert.equal(isSafeGoogleMapsUrl("https://maps.app.goo.gl/abc123"), true);
  assert.equal(isSafeGoogleMapsUrl("http://maps.google.com/?q=x"), false);
  assert.equal(isSafeGoogleMapsUrl('<iframe src="https://evil.example"></iframe>'), false);
  assert.equal(isSafeGoogleMapsUrl("https://evil.example/maps"), false);
  assert.equal(isSafeGoogleMapsUrl("https://goo.gl/maps/abc"), true);
  assert.equal(isSafeGoogleMapsUrl("https://goo.gl/mapsX"), false);
  assert.equal(isSafeGoogleMapsUrl("https://maps.google.com:443/?q=x"), false);
  assert.equal(isSafeGoogleMapsUrl("https://maps.google.com:8443/?q=x"), false);
  assert.equal(isSafeGoogleMapsUrl("https://usuario@maps.google.com/?q=x"), false);
  assert.equal(isSafeGoogleMapsUrl("https://maps.google.com/search"), false);
});

test("v1 <-> v2 migration preserves extra v2 fields, unlinks offer CTA/badge/price/featured, and preserves hero image metadata", () => {
  for (const template of ["landing", "course", "links"] as const) {
    const slug = template === "landing" ? "home" : template === "links" ? "links" : "turma-enem";
    const v1 = normalizeSitePage(createStarterSitePage(template, slug), slug);
    v1.published = true;
    v1.hero.imageUrl = "https://izibizi.app/media/capa.webp";
    v1.seo.ogImageUrl = "https://izibizi.app/media/og.webp";
    if (template === "landing") {
      v1.hero.secondaryLabel = "Falar depois";
      v1.hero.secondaryHref = "#ofertas";
      v1.hero.secondaryWhatsappMessage = undefined;
    }

    const v2 = migrateV1PageToV2(v1);
    const roundtrip = projectV2ToV1Page(v2, true);
    assert.deepEqual(roundtrip, v1);
  }

  const baseLanding = migrateV1PageToV2(createStarterSitePage("landing", "home"));
  const withV2Fields: SiteDocumentV2 = {
    ...baseLanding,
    niche: "aesthetics",
    templateId: "estetica_piloto",
    theme: {
      ...baseLanding.theme,
      presetId: "estetica_areia",
      useBrandPalette: false,
      decorativeEffectsEnabled: false,
    },
    floatingWhatsApp: { enabled: true, message: "Quero agendar" },
    blocks: baseLanding.blocks
      .map(block => {
        if (block.type === "hero") {
          return {
            ...block,
            props: {
              ...block.props,
              image: {
                url: "/social-media/capa.webp",
                alt: "Foto da professora em sala",
                decorative: false,
                focalPoint: { x: 40, y: 25 },
              },
            },
          };
        }
        if (block.type === "offers") {
          return {
            ...block,
            props: {
              ...block.props,
              items: block.props.items.map((item, idx) =>
                idx === 0
                  ? {
                      ...item,
                      badge: "Mais procurada",
                      price: "R$ 490",
                      featured: true,
                      whatsappMessage: "Oi oferta",
                      image: { url: "/social-media/oferta1.webp", alt: "Capa oferta" },
                      tags: ["Ao vivo"],
                    }
                  : item,
              ),
            },
          };
        }
        return block;
      })
      .concat({
        id: "gallery-1",
        type: "gallery",
        variant: "grid",
        surface: "default",
        props: {
          eyebrow: "PORTFÓLIO",
          title: "Antes e depois",
          items: [
            {
              id: "g-1",
              image: { url: "/social-media/antes.webp", alt: "Antes" },
              pairAfterImage: { url: "/social-media/depois.webp", alt: "Depois" },
            },
          ],
        },
      }),
  };

  // Keep same hero image URL -> metadata (alt, decorative, focalPoint) survives;
  // Clear offer badge, price, featured, and unlink WhatsApp -> previous values must NOT resurrect
  const editedV1 = projectV2ToV1Page(withV2Fields, false);
  editedV1.hero.title = "Novo título editado no painel";
  const firstOffer = editedV1.offers.items[0]!;
  firstOffer.badge = "";
  firstOffer.price = "";
  firstOffer.featured = false;
  firstOffer.ctaHref = "https://izibizi.app/inscricao";
  delete firstOffer.whatsappMessage;

  const merged = mergeV1IntoV2Document(withV2Fields, editedV1);
  assert.equal(merged.niche, "aesthetics");
  assert.equal(merged.templateId, "estetica_piloto");
  assert.equal(merged.theme.presetId, "estetica_areia");
  assert.equal(merged.floatingWhatsApp.enabled, true);
  assert.ok(merged.blocks.some(b => b.type === "gallery"));

  const heroBlock = merged.blocks.find(b => b.type === "hero");
  assert.equal(heroBlock?.props.title, "Novo título editado no painel");
  assert.equal(heroBlock?.props.image?.alt, "Foto da professora em sala");
  assert.deepEqual(heroBlock?.props.image?.focalPoint, { x: 40, y: 25 });

  const offersBlock = merged.blocks.find(b => b.type === "offers");
  const mergedOffer0 = offersBlock?.props.items[0];
  assert.ok(mergedOffer0);
  assert.equal(mergedOffer0.badge, undefined);
  assert.equal(mergedOffer0.price, undefined);
  assert.equal(mergedOffer0.featured, undefined);
  assert.equal(mergedOffer0.whatsappMessage, undefined);
  assert.equal(mergedOffer0.ctaHref, "https://izibizi.app/inscricao");
  // V2-only offer fields remain preserved
  assert.equal(mergedOffer0.image?.url, "/social-media/oferta1.webp");
  assert.deepEqual(mergedOffer0.tags, ["Ao vivo"]);

  // Changing hero image URL replaces metadata; removing clears image
  editedV1.hero.imageUrl = "/social-media/nova-capa.webp";
  const changedHeroImg = mergeV1IntoV2Document(merged, editedV1);
  assert.equal(changedHeroImg.blocks.find(b => b.type === "hero")?.props.image?.alt, "");

  editedV1.hero.imageUrl = "";
  const clearedHeroImg = mergeV1IntoV2Document(changedHeroImg, editedV1);
  assert.equal(clearedHeroImg.blocks.find(b => b.type === "hero")?.props.image, undefined);

  const imageUrls = extractSiteDocumentImageUrls(merged);
  assert.ok(imageUrls.includes("/social-media/antes.webp"));
  assert.ok(imageUrls.includes("/social-media/depois.webp"));
  assert.ok(imageUrls.includes("/social-media/oferta1.webp"));
});

test("modular WhatsApp audit & cleanup covers visible blocks, floating button, and header CTA/navAnchors", () => {
  const base = migrateV1PageToV2(createStarterSitePage("landing", "home"));
  const docWithBrokenAndFloating: SiteDocumentV2 = {
    ...base,
    header: {
      navAnchors: [{ label: "WhatsApp", href: "https://wa.me/" }],
      ctaLabel: "Agendar",
      ctaHref: "https://wa.me/",
    },
    floatingWhatsApp: { enabled: true, message: "Olá!" },
    blocks: [
      ...base.blocks.filter(b => b.type !== "contact"),
      {
        id: "contact-1",
        type: "contact",
        variant: "banner",
        surface: "contrast",
        props: {
          title: "Fale conosco",
          cta: { label: "Chamar agora", href: "https://wa.me/", whatsappMessage: "Oi" },
        },
      },
    ],
  };

  const auditMissing = auditSitePageWhatsApp(docWithBrokenAndFloating, "");
  assert.equal(auditMissing.hasIssues, true);
  assert.ok(auditMissing.unconfiguredLocations.includes("Botão do cabeçalho"));
  assert.ok(auditMissing.unconfiguredLocations.includes("Menu do cabeçalho"));
  assert.ok(auditMissing.unconfiguredLocations.includes("Botão de contato"));
  assert.ok(auditMissing.unconfiguredLocations.includes("Botão flutuante de WhatsApp"));

  // Without any WhatsApp number, cleanup drops broken header wa.me links
  const cleanedWithoutNumber = applyWhatsAppToDocument(docWithBrokenAndFloating, "");
  assert.equal(cleanedWithoutNumber.header.ctaHref, undefined);
  assert.deepEqual(cleanedWithoutNumber.header.navAnchors, []);

  // Hidden blocks do not trigger unconfigured warnings on publish
  const hiddenOffersAndContact: SiteDocumentV2 = {
    ...cleanedWithoutNumber,
    floatingWhatsApp: { enabled: false },
    blocks: cleanedWithoutNumber.blocks.map(b =>
      b.type === "hero"
        ? {
            ...b,
            props: {
              ...b.props,
              secondaryCta: { label: "Ver cursos", href: "#ofertas" },
            },
          }
        : b.type === "offers" || b.type === "contact"
          ? { ...b, hidden: true }
          : b,
    ),
  };
  assert.equal(auditSiteDocumentWhatsApp(hiddenOffersAndContact, "").hasIssues, false);

  // With brand WhatsApp, cleanup repairs broken header links and resolves dynamic block CTAs
  const cleaned = applyWhatsAppToDocument(docWithBrokenAndFloating, "(11) 98888-7777");
  assert.ok(cleaned.header.ctaHref?.startsWith("https://wa.me/5511988887777"));
  assert.ok(cleaned.header.navAnchors?.[0]?.href.startsWith("https://wa.me/5511988887777"));
  const contactBlock = cleaned.blocks.find(b => b.type === "contact");
  assert.equal(contactBlock?.type, "contact");
  if (contactBlock?.type === "contact") {
    assert.equal(contactBlock.props.cta?.href, "");
    assert.equal(contactBlock.props.cta?.whatsappMessage, "Oi");
  }
  assert.equal(auditSiteDocumentWhatsApp(cleaned, "(11) 98888-7777").hasIssues, false);
});

test("multi-tenant store lifecycle: isolation, draft/published, 409, rollback, home collision, and listPublishedSitePageRecords", async () => {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "izibizi-site-store-"));
  const storePath = path.join(tmpDir, "site-pages.json");
  const prevEnv = process.env.COMAS_SITE_STORE_PATH;
  const prevSbUrl = process.env.SUPABASE_URL;
  const prevSbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.COMAS_SITE_STORE_PATH = storePath;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;

  try {
    const legacyPublishedHome = createStarterSitePage("landing", "home");
    legacyPublishedHome.published = true;
    legacyPublishedHome.hero.title = "Versão publicada v1";
    legacyPublishedHome.contact.whatsappNumber = "5511999998888";

    const legacyDraftCourse = createStarterSitePage("course", "turma-izibizi");
    legacyDraftCourse.published = false;
    legacyDraftCourse.hero.title = "Rascunho inicial curso";

    await writeFile(storePath, JSON.stringify([legacyPublishedHome, legacyDraftCourse], null, 2));

    const records = await listSitePageRecords("default");
    assert.equal(records.length, 2);
    const homeInitial = await getSitePageRecord("default", "home");
    assert.ok(homeInitial);
    assert.equal(homeInitial.publishedDoc?.blocks.find(b => b.type === "hero")?.props.title, "Versão publicada v1");
    assert.equal(homeInitial.hasUnpublishedChanges, false);

    const courseInitial = await getSitePageRecord("default", "turma-izibizi");
    assert.ok(courseInitial);
    assert.equal(courseInitial.publishedDoc, null);
    assert.equal(courseInitial.hasUnpublishedChanges, true);

    // Sitemap with SitePageRecord[] must expose ONLY published records using Izibizi origin
    const sitemapEntries = buildSitemapEntries(records, "https://izibizi.app/");
    assert.deepEqual(
      sitemapEntries.map(e => e.url),
      ["https://izibizi.app/"],
    );

    // 1. saveSitePageDraft without WhatsApp must NOT block and must NOT touch publishedDoc
    const rev1 = randomUUID();
    const draftUpdatedPage = { ...projectV2ToV1Page(courseInitial.draftDoc, false) };
    draftUpdatedPage.hero.title = "Rascunho sem WhatsApp";
    const savedCourseDraft = await saveSitePageDraft("default", {
      slug: "turma-izibizi",
      page: draftUpdatedPage,
      baseRevision: courseInitial.draftRevision,
      nextRevision: rev1,
      brandWhatsApp: "",
    });
    assert.equal(savedCourseDraft.publishedDoc, null);
    assert.equal(savedCourseDraft.draftRevision, rev1);
    assert.equal(
      savedCourseDraft.draftDoc.blocks.find(b => b.type === "hero")?.props.title,
      "Rascunho sem WhatsApp",
    );

    // 2. Idempotent retry with same baseRevision + nextRevision succeeds
    const retried = await saveSitePageDraft("default", {
      slug: "turma-izibizi",
      page: draftUpdatedPage,
      baseRevision: courseInitial.draftRevision,
      nextRevision: rev1,
    });
    assert.equal(retried.draftRevision, rev1);

    // 3. Conflict 409 when another tab sends stale baseRevision and different nextRevision
    await assert.rejects(
      () =>
        saveSitePageDraft("default", {
          slug: "turma-izibizi",
          page: draftUpdatedPage,
          baseRevision: courseInitial.draftRevision,
          nextRevision: randomUUID(),
        }),
      err => err instanceof SitePageConflictError && err.current.draftRevision === rev1,
    );

    // 4. publishSitePage must block without WhatsApp on dynamic CTA
    await assert.rejects(
      () =>
        publishSitePage("default", {
          slug: "turma-izibizi",
          baseRevision: rev1,
          nextRevision: randomUUID(),
          brandWhatsApp: "",
        }),
      err => err instanceof SitePageValidationError,
    );

    // 5. Draft edit on published `home` leaves live `publishedDoc` untouched until explicit publish
    const homeRev2 = randomUUID();
    const homeEdited = projectV2ToV1Page(homeInitial.draftDoc, true);
    homeEdited.hero.title = "Título novo em rascunho";
    const homeAfterDraft = await saveSitePageDraft("default", {
      slug: "home",
      page: homeEdited,
      baseRevision: homeInitial.draftRevision,
      nextRevision: homeRev2,
    });
    assert.equal(homeAfterDraft.hasUnpublishedChanges, true);
    assert.equal(
      homeAfterDraft.publishedDoc?.blocks.find(b => b.type === "hero")?.props.title,
      "Versão publicada v1",
    );

    // 6. Unlinking offer badge/price/featured/WhatsApp persists cleanly on save_draft & publish
    const offer0 = homeEdited.offers.items[0]!;
    offer0.badge = "";
    offer0.price = "";
    offer0.featured = false;
    offer0.ctaHref = "https://izibizi.app/oferta";
    delete offer0.whatsappMessage;
    const homeRevOffer = randomUUID();
    const afterOfferDraft = await saveSitePageDraft("default", {
      slug: "home",
      page: homeEdited,
      baseRevision: homeRev2,
      nextRevision: homeRevOffer,
    });
    const draftedOffer0 = afterOfferDraft.draftDoc.blocks.find(b => b.type === "offers")?.props.items[0];
    assert.equal(draftedOffer0?.badge, undefined);
    assert.equal(draftedOffer0?.whatsappMessage, undefined);
    assert.equal(draftedOffer0?.ctaHref, "https://izibizi.app/oferta");

    // 7. discardSitePageDraft reverts draftDoc back to publishedDoc
    const homeRev3 = randomUUID();
    const homeDiscarded = await discardSitePageDraft("default", {
      slug: "home",
      baseRevision: homeRevOffer,
      nextRevision: homeRev3,
    });
    assert.equal(homeDiscarded.hasUnpublishedChanges, false);
    assert.equal(
      homeDiscarded.draftDoc.blocks.find(b => b.type === "hero")?.props.title,
      "Versão publicada v1",
    );

    // 8. Publish new revision with changed niche/templateId, keeping `previousPublishedDoc`, then rollback & verify niche/templateId
    const homeRev4 = randomUUID();
    const healthV2 = {
      ...homeDiscarded.draftDoc,
      niche: "health" as const,
      templateId: "saude_piloto",
      blocks: homeDiscarded.draftDoc.blocks.map(b =>
        b.type === "hero" ? { ...b, props: { ...b.props, title: "Versão publicada v2" } } : b,
      ),
    };
    const homeRepublished = await publishSitePage("default", {
      slug: "home",
      doc: healthV2,
      baseRevision: homeRev3,
      nextRevision: homeRev4,
      brandWhatsApp: "5511999998888",
    });
    assert.equal(homeRepublished.niche, "health");
    assert.equal(homeRepublished.templateId, "saude_piloto");
    assert.equal(
      homeRepublished.publishedDoc?.blocks.find(b => b.type === "hero")?.props.title,
      "Versão publicada v2",
    );

    const homeRev5 = randomUUID();
    const rolledBack = await rollbackSitePagePublication("default", {
      slug: "home",
      baseRevision: homeRev4,
      nextRevision: homeRev5,
    });
    assert.equal(rolledBack.niche, "education");
    assert.equal(rolledBack.templateId, "landing");
    assert.equal(
      rolledBack.publishedDoc?.blocks.find(b => b.type === "hero")?.props.title,
      "Versão publicada v1",
    );

    const homeRev6 = randomUUID();
    const unpublished = await unpublishSitePage("default", {
      slug: "home",
      baseRevision: homeRev5,
      nextRevision: homeRev6,
    });
    assert.equal(unpublished.publishedDoc, null);
    assert.ok(unpublished.previousPublishedDoc);

    // 9. listPublishedSitePageRecords must NOT synthesize an unpublished `home` when only another page is published
    const linksBefore = await getSitePageRecord("default", "links");
    assert.equal(linksBefore, null);
    await createSitePageRecord("default", { name: "Links", slug: "links", template: "links" });
    await publishSitePage("default", {
      slug: "links",
      brandWhatsApp: "5511999998888",
    });
    const publishedOnly = await listPublishedSitePageRecords("default");
    assert.deepEqual(
      publishedOnly.map(r => r.slug),
      ["links"],
    );

    // 10. "home" slug collisions must become "nova-pagina" -> "nova-pagina-2" (never "home-2")
    const firstHomeCollision = await createSitePageRecord("default", {
      name: "Home",
      slug: "home",
      template: "landing",
    });
    assert.equal(firstHomeCollision.slug, "nova-pagina");
    const secondHomeCollision = await createSitePageRecord("default", {
      name: "Home",
      slug: "home",
      template: "landing",
    });
    assert.equal(secondHomeCollision.slug, "nova-pagina-2");

    // 11. Workspace isolation between `cliente-a` and `cliente-b`
    const createdHealth = await createSitePageRecord("cliente-a", {
      name: "Clínica Ser",
      template: "landing",
      niche: "health",
      templateId: "saude_piloto",
    });
    assert.equal(createdHealth.publishedDoc, null);
    assert.equal(createdHealth.niche, "health");
    assert.equal(createdHealth.templateId, "saude_piloto");
    assert.equal((await getSitePageRecord("cliente-b", "clinica-ser")), null);
    assert.equal((await getSitePageRecord("default", "clinica-ser")), null);
  } finally {
    if (prevEnv === undefined) delete process.env.COMAS_SITE_STORE_PATH;
    else process.env.COMAS_SITE_STORE_PATH = prevEnv;
    if (prevSbUrl !== undefined) process.env.SUPABASE_URL = prevSbUrl;
    if (prevSbKey !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = prevSbKey;
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test("new space starts empty and an explicitly created page keeps its revision between reads", async () => {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "izibizi-site-starter-"));
  const prevEnv = process.env.COMAS_SITE_STORE_PATH;
  const prevSbUrl = process.env.SUPABASE_URL;
  process.env.COMAS_SITE_STORE_PATH = path.join(tmpDir, "site-pages.json");
  delete process.env.SUPABASE_URL;
  try {
    // IZI-18: espaço novo não tem seed nem home sintética.
    assert.deepEqual(await listSitePageRecords("default"), []);
    assert.equal(await getSitePageRecord("default", "home"), null);
    const created = await createSitePageRecord("default", { name: "Minha página", slug: "minha-pagina", template: "landing" });
    const opened = await getSitePageRecord("default", created.slug);
    assert.ok(opened);
    assert.equal(opened.draftRevision, created.draftRevision);
    await new Promise(resolve => setTimeout(resolve, 5));
    const saved = await saveSitePageDraft("default", {
      slug: created.slug,
      doc: { ...opened.draftDoc, name: "Primeira edição" },
      baseRevision: opened.draftRevision,
    });
    assert.equal(saved.draftDoc.name, "Primeira edição");
    assert.notEqual(saved.draftRevision, opened.draftRevision);
  } finally {
    if (prevEnv === undefined) delete process.env.COMAS_SITE_STORE_PATH;
    else process.env.COMAS_SITE_STORE_PATH = prevEnv;
    if (prevSbUrl !== undefined) process.env.SUPABASE_URL = prevSbUrl;
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test("Supabase multi-tenant queries, missing-column fallback, published list without synthetic home, rollback PATCH, and sameOrigin", async () => {
  const prevFetch = globalThis.fetch;
  const prevSbUrl = process.env.SUPABASE_URL;
  const prevSbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_URL = "https://supabase.izibizi.test";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "sb_secret_test_key";

  try {
    const requestUrl = (input: RequestInfo | URL) =>
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;

    // 1. When comas_site_pages returns 404 PGRST205 or 42703 missing workspace_id, falls back to workspace social_settings
    const fallbackHome = createStarterSitePage("landing", "home");
    fallbackHome.hero.title = "Fallback cliente-a";
    const seenUrls: string[] = [];
    globalThis.fetch = (async input => {
      const url = requestUrl(input);
      seenUrls.push(url);
      if (url.includes("/rest/v1/comas_site_pages")) {
        return new Response(
          JSON.stringify({ code: "42703", message: 'column comas_site_pages.workspace_id does not exist' }),
          { status: 400 },
        );
      }
      if (url.includes("/rest/v1/social_settings?id=eq.cliente-a%3Asite_pages")) {
        return new Response(JSON.stringify([{ theme: { pages: [fallbackHome] } }]), { status: 200 });
      }
      return new Response("[]", { status: 200 });
    }) as typeof fetch;

    const fallbackRecord = await getSitePageRecord("cliente-a", "home");
    assert.ok(fallbackRecord);
    assert.equal(
      fallbackRecord.draftDoc.blocks.find(b => b.type === "hero")?.props.title,
      "Fallback cliente-a",
    );
    assert.ok(seenUrls.some(u => u.includes("workspace_id=eq.cliente-a")));

    // 2. listPublishedSitePageRecords on dedicated table with only `links` published must NOT synthesize `home`
    const linksRecord = migrateLegacyV1ToRecord(createStarterSitePage("links", "links"));
    const linksPublishedDoc: SiteDocumentV2 = {
      ...linksRecord.draftDoc,
      niche: "aesthetics",
      templateId: "estetica_links",
    };
    const prevLinksDoc: SiteDocumentV2 = {
      ...linksRecord.draftDoc,
      niche: "education",
      templateId: "links",
    };
    globalThis.fetch = (async input => {
      const url = requestUrl(input);
      if (url.includes("/rest/v1/comas_site_pages") && url.includes("published_doc=not.is.null")) {
        return new Response(
          JSON.stringify([
            {
              workspace_id: "cliente-a",
              slug: "links",
              schema_version: 2,
              niche: "aesthetics",
              template_id: "estetica_links",
              draft_doc: linksPublishedDoc,
              published_doc: linksPublishedDoc,
              previous_published_doc: prevLinksDoc,
              draft_revision: linksRecord.draftRevision,
              has_unpublished_changes: false,
              published_at: "2026-12-16T10:00:00Z",
              created_at: linksRecord.createdAt,
              updated_at: linksRecord.updatedAt,
            },
          ]),
          { status: 200 },
        );
      }
      return new Response("[]", { status: 200 });
    }) as typeof fetch;

    const publishedClienteA = await listPublishedSitePageRecords("cliente-a");
    assert.deepEqual(
      publishedOnlySlugs(publishedClienteA),
      ["links"],
    );

    // 3. Conditional PATCH conflict 409 + rollback PATCH carries workspace_id, niche, template_id
    const newerRevision = randomUUID();
    const patchCalls: Array<{ url: string; body: Record<string, unknown> }> = [];
    let getCount = 0;
    globalThis.fetch = (async (input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? "GET";
      if (url.includes("/rest/v1/comas_site_pages") && method === "GET") {
        getCount += 1;
        return new Response(
          JSON.stringify([
            {
              workspace_id: "cliente-a",
              slug: "links",
              schema_version: 2,
              niche: "aesthetics",
              template_id: "estetica_links",
              draft_doc: linksPublishedDoc,
              published_doc: linksPublishedDoc,
              previous_published_doc: prevLinksDoc,
              draft_revision: getCount === 1 ? linksRecord.draftRevision : newerRevision,
              has_unpublished_changes: false,
              published_at: "2026-12-16T10:00:00Z",
              created_at: linksRecord.createdAt,
              updated_at: linksRecord.updatedAt,
            },
          ]),
          { status: 200 },
        );
      }
      if (url.includes("/rest/v1/comas_site_pages") && method === "PATCH") {
        patchCalls.push({
          url,
          body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
        });
        return new Response(
          patchCalls.length === 1
            ? "[]"
            : JSON.stringify([
                {
                  workspace_id: "cliente-a",
                  slug: "links",
                  schema_version: 2,
                  niche: "education",
                  template_id: "links",
                  draft_doc: prevLinksDoc,
                  published_doc: prevLinksDoc,
                  previous_published_doc: linksPublishedDoc,
                  draft_revision: linksRecord.draftRevision,
                  has_unpublished_changes: false,
                  published_at: "2026-12-16T11:00:00Z",
                  created_at: linksRecord.createdAt,
                  updated_at: "2026-12-16T11:00:00Z",
                },
              ]),
          { status: 200 },
        );
      }
      return new Response("[]", { status: 200 });
    }) as typeof fetch;

    await assert.rejects(
      () =>
        saveSitePageDraft("cliente-a", {
          slug: "links",
          doc: linksPublishedDoc,
          baseRevision: linksRecord.draftRevision,
          nextRevision: randomUUID(),
        }),
      err => err instanceof SitePageConflictError && err.current.draftRevision === newerRevision,
    );
    assert.ok(patchCalls[0]?.url.includes("workspace_id=eq.cliente-a"));
    assert.ok(patchCalls[0]?.url.includes(`draft_revision=eq.${linksRecord.draftRevision}`));

    const rollbackRes = await rollbackSitePagePublication("cliente-a", {
      slug: "links",
      baseRevision: newerRevision,
      nextRevision: randomUUID(),
    });
    assert.equal(rollbackRes.niche, "education");
    assert.equal(rollbackRes.templateId, "links");
    assert.equal(patchCalls[1]?.body.niche, "education");
    assert.equal(patchCalls[1]?.body.template_id, "links");

    // 4. IZI-18: novo espaço vazio — sem linhas em comas_site_pages nem em
    // social_settings, nenhum seed é gravado e a lista volta vazia.
    const postCalls: Array<{ url: string; body: unknown }> = [];
    globalThis.fetch = (async (input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? "GET";
      if (url.includes("/rest/v1/comas_site_pages") && method === "GET") {
        return new Response("[]", { status: 200 });
      }
      if (url.includes("/rest/v1/comas_site_pages") && method === "POST") {
        postCalls.push({ url, body: JSON.parse(String(init?.body ?? "[]")) });
        return new Response("", { status: 201 });
      }
      return new Response("[]", { status: 200 });
    }) as typeof fetch;

    assert.deepEqual(await listSitePageRecords("cliente-b"), []);
    assert.equal(postCalls.length, 0);

    // 4b. Espaço legado com páginas em social_settings: migra para a tabela
    // dedicada com on_conflict=workspace_id,slug, preservando slugs e conteúdo.
    const legacyLinks = createStarterSitePage("links", "links");
    legacyLinks.hero.title = "Links preservados";
    globalThis.fetch = (async (input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? "GET";
      if (url.includes("/rest/v1/comas_site_pages") && method === "GET") {
        return new Response("[]", { status: 200 });
      }
      if (url.includes("/rest/v1/comas_site_pages") && method === "POST") {
        postCalls.push({ url, body: JSON.parse(String(init?.body ?? "[]")) });
        return new Response("", { status: 201 });
      }
      if (url.includes("/rest/v1/social_settings?id=eq.cliente-c%3Asite_pages")) {
        return new Response(JSON.stringify([{ theme: { pages: [legacyLinks] } }]), { status: 200 });
      }
      return new Response("[]", { status: 200 });
    }) as typeof fetch;

    const migrated = await listSitePageRecords("cliente-c");
    assert.equal(migrated.length, 1);
    assert.equal(migrated[0]?.slug, "links");
    const lastPost = postCalls[postCalls.length - 1];
    assert.ok(lastPost?.url.includes("on_conflict=workspace_id,slug"));
    assert.equal((lastPost?.body as Array<{ workspace_id: string }>)[0]?.workspace_id, "cliente-c");

    // 4c. HTTP 500 on comas_site_pages must surface as an error, never as an empty list.
    globalThis.fetch = (async input => {
      const url = requestUrl(input);
      if (url.includes("/rest/v1/comas_site_pages")) {
        return new Response("{\"message\":\"internal error\"}", { status: 500 });
      }
      return new Response("[]", { status: 200 });
    }) as typeof fetch;
    await assert.rejects(
      () => listSitePageRecords("cliente-d"),
      /Erro ao carregar páginas do Supabase \(500\)/,
    );

    // 4d. Empty dedicated table + failing legacy settings read must error, not bootstrap to empty.
    globalThis.fetch = (async input => {
      const url = requestUrl(input);
      if (url.includes("/rest/v1/comas_site_pages")) {
        return new Response("[]", { status: 200 });
      }
      if (url.includes("/rest/v1/social_settings")) {
        return new Response("{\"message\":\"boom\"}", { status: 503 });
      }
      return new Response("[]", { status: 200 });
    }) as typeof fetch;
    await assert.rejects(
      () => listSitePageRecords("cliente-e"),
      /Erro ao carregar páginas do Supabase \(503\)/,
    );

    // 4e. Legacy settings table absent (404) means no legacy pages — a real empty space.
    globalThis.fetch = (async input => {
      const url = requestUrl(input);
      if (url.includes("/rest/v1/comas_site_pages")) {
        return new Response("[]", { status: 200 });
      }
      if (url.includes("/rest/v1/social_settings")) {
        return new Response("{\"code\":\"PGRST205\",\"message\":\"table not found\"}", { status: 404 });
      }
      return new Response("[]", { status: 200 });
    }) as typeof fetch;
    assert.deepEqual(await listSitePageRecords("cliente-f"), []);
  } finally {
    globalThis.fetch = prevFetch;
    if (prevSbUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = prevSbUrl;
    if (prevSbKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = prevSbKey;
  }

  // 5. Manual studio_feed ordering ignores missing/draft/reel posts
  const posts: SocialPost[] = [
    {
      id: "p1",
      title: "Post 1",
      format: "carousel",
      status: "exported",
      slides: [{ id: "s1", kind: "cover", title: "1", body: "", imageUrl: "https://izibizi.app/1.webp" }],
      caption: "",
      createdAt: "2026-12-01T00:00:00Z",
      updatedAt: "2026-12-01T00:00:00Z",
    },
    {
      id: "p2",
      title: "Post 2",
      format: "carousel",
      status: "in_review",
      slides: [],
      caption: "",
      createdAt: "2026-12-02T00:00:00Z",
      updatedAt: "2026-12-02T00:00:00Z",
    },
    {
      id: "p3",
      title: "Post 3",
      format: "single_card",
      status: "exported",
      slides: [{ id: "s3", kind: "cover", title: "3", body: "", imageUrl: "https://izibizi.app/3.webp" }],
      caption: "",
      createdAt: "2026-12-03T00:00:00Z",
      updatedAt: "2026-12-03T00:00:00Z",
    },
  ];
  const picked = extractRecentSitePosts(posts, 4, {
    mode: "manual",
    pinnedPostIds: ["p3", "missing-id", "p2", "p1"],
  });
  assert.deepEqual(
    picked.map(p => p.id),
    ["p3", "p1"],
  );

  // 6. sameOrigin CSRF checks for Izibizi origin vs foreign origin
  const izibiziReq = new Request("https://izibizi.app/api/social/site", {
    method: "POST",
    headers: { host: "izibizi.app", origin: "https://izibizi.app" },
  });
  const foreignReq = new Request("https://izibizi.app/api/social/site", {
    method: "POST",
    headers: { host: "izibizi.app", origin: "https://evil.example" },
  });
  assert.equal(sameOrigin(izibiziReq), true);
  assert.equal(sameOrigin(foreignReq), false);
});

function publishedOnlySlugs(records: Array<{ slug: string }>): string[] {
  return records.map(r => r.slug);
}
