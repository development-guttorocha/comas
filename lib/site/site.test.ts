import assert from "node:assert/strict";
import test from "node:test";
import {
  createStarterSitePage,
  normalizeSitePage,
  publicPathForPage,
  sanitizeSiteSlug,
} from "./model";

test("sanitizeSiteSlug normalizes accents, spaces, and special characters", () => {
  assert.equal(sanitizeSiteSlug("Turma ENEM & Redação 2026!"), "turma-enem-redacao-2026");
  assert.equal(sanitizeSiteSlug("  ---Links Bio---  "), "links-bio");
});

test("publicPathForPage maps home to / and custom slugs to /p/[slug]", () => {
  assert.equal(publicPathForPage("home"), "/");
  assert.equal(publicPathForPage("turma-enem"), "/p/turma-enem");
  assert.equal(publicPathForPage("links"), "/p/links");
});

test("createStarterSitePage builds complete defaults for landing, course, and links templates", () => {
  const landing = createStarterSitePage("landing", "home");
  assert.equal(landing.slug, "home");
  assert.equal(landing.published, false);
  assert.ok(landing.hero.title.length > 0);
  assert.ok(landing.offers.items.length >= 2);

  const links = createStarterSitePage("links", "links");
  assert.equal(links.template, "links");
  assert.equal(links.manifesto.enabled, false);
  assert.ok(links.offers.items.length >= 2);

  const course = createStarterSitePage("course", "turma-enem");
  assert.equal(course.template, "course");
  assert.equal(course.faq.enabled, true);
});

test("normalizeSitePage preserves fields and clamps recentPosts limit", () => {
  const normalized = normalizeSitePage(
    {
      slug: "Mentoria 2026",
      template: "course",
      published: true,
      recentPosts: { enabled: true, eyebrow: "IG", title: "Posts", limit: 99 },
    },
    "fallback",
  );
  assert.equal(normalized.slug, "mentoria-2026");
  assert.equal(normalized.published, true);
  assert.equal(normalized.recentPosts.limit, 8);
});
