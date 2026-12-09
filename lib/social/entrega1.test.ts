import assert from "node:assert/strict";
import test from "node:test";
import { BRAND_PALETTE_ID, canvasFromCompiled, iconEl, paletteById } from "./canvas";
import { compileDocToSlides } from "./compileDoc";
import { scaleSelectedElements } from "./multiSelection";
import { DEFAULT_SOCIAL_THEME, SOCIAL_PALETTE_PRESETS } from "./presets";
import { STARTER_TEMPLATES } from "./starterTemplates";
import { isAllowedStockImageUrl } from "./stockPhotos";
import { VECTOR_GRAPHICS, VECTOR_ICONS, VECTOR_ILLUSTRATIONS } from "./vectorCatalog";

test("starterTemplates provides 32 valid templates across carousel, single and story", () => {
  assert.ok(STARTER_TEMPLATES.length >= 32, `Expected >= 32 templates, got ${STARTER_TEMPLATES.length}`);
  const carousels = STARTER_TEMPLATES.filter(t => t.format === "carousel");
  const singles = STARTER_TEMPLATES.filter(t => t.format === "single");
  const stories = STARTER_TEMPLATES.filter(t => t.format === "story");
  assert.ok(carousels.length >= 16);
  assert.ok(singles.length >= 8);
  assert.ok(stories.length >= 8);

  const ids = new Set<string>();
  for (const tpl of STARTER_TEMPLATES) {
    assert.ok(!ids.has(tpl.id), `Duplicate template id: ${tpl.id}`);
    ids.add(tpl.id);
    const compiled = compileDocToSlides(tpl.blocks);
    assert.ok(compiled.length >= 1, `Template ${tpl.id} compiled to 0 slides`);
    const canvas = canvasFromCompiled(compiled, tpl.aspect, tpl.paletteId, 0, tpl.family, tpl.layouts);
    assert.equal(canvas.slides.length, compiled.length);
    if (tpl.layouts) {
      assert.equal(tpl.layouts.length, compiled.length, `Template ${tpl.id} must pin one layout per page`);
      tpl.layouts.forEach((id, i) => assert.equal(canvas.slides[i]!.layoutId, id, `Template ${tpl.id} page ${i + 1} should use ${id}`));
    }
  }
});

test("vectorCatalog supplies >=150 icons, >=40 graphics and >=48 illustrations", () => {
  assert.ok(VECTOR_ICONS.length >= 150, `Expected >= 150 icons, got ${VECTOR_ICONS.length}`);
  assert.ok(VECTOR_GRAPHICS.length >= 40, `Expected >= 40 graphics, got ${VECTOR_GRAPHICS.length}`);
  assert.ok(VECTOR_ILLUSTRATIONS.length >= 48, `Expected >= 48 illustrations, got ${VECTOR_ILLUSTRATIONS.length}`);
  const all = [...VECTOR_ICONS, ...VECTOR_GRAPHICS, ...VECTOR_ILLUSTRATIONS];
  const ids = new Set(all.map(a => a.id));
  assert.equal(ids.size, all.length, "Vector asset IDs must be unique");
});

test("presets & brand palette resolve cleanly", () => {
  assert.ok(SOCIAL_PALETTE_PRESETS.length >= 10, `Expected >= 10 palettes, got ${SOCIAL_PALETTE_PRESETS.length}`);
  const customTheme = {
    ...DEFAULT_SOCIAL_THEME,
    palette: {
      ...DEFAULT_SOCIAL_THEME.palette,
      background: "#FFFDF7",
      primary: "#1A120B",
      accent: "#B45309",
    },
  };
  const resolved = paletteById(BRAND_PALETTE_ID, customTheme);
  assert.equal(resolved.background, "#FFFDF7");
  assert.equal(resolved.primary, "#1A120B");
  assert.equal(resolved.accent, "#B45309");
});

test("stockPhotos SSRF URL guard allows only trusted public https photo hosts", () => {
  assert.equal(isAllowedStockImageUrl("https://images.unsplash.com/photo-123"), true);
  assert.equal(isAllowedStockImageUrl("https://images.pexels.com/photos/1/pexels-photo-1.jpeg"), true);
  assert.equal(isAllowedStockImageUrl("https://upload.wikimedia.org/wikipedia/commons/a/a9/Example.jpg"), true);
  assert.equal(isAllowedStockImageUrl("http://images.unsplash.com/photo-123"), false);
  assert.equal(isAllowedStockImageUrl("https://127.0.0.1/secret.png"), false);
  assert.equal(isAllowedStockImageUrl("https://localhost:3000/internal.png"), false);
  assert.equal(isAllowedStockImageUrl("https://169.254.169.254/latest/meta-data/"), false);
  assert.equal(isAllowedStockImageUrl("https://10.0.0.1/file.jpg"), false);
  assert.equal(isAllowedStockImageUrl("https://192.168.1.1/file.jpg"), false);
  assert.equal(isAllowedStockImageUrl("javascript:alert(1)"), false);
});

test("multiSelection scales icon elements uniformly without breaking shape fields", () => {
  const iconA = iconEl("free", "icon_book", ["M4 4h16v16H4z"], { x: 100, y: 100, w: 120, h: 120 }, { label: "Livro", color: "#190701" });
  const iconB = iconEl("free", "icon_pen", ["M4 20l16-16"], { x: 260, y: 100, w: 120, h: 120 }, { label: "Caneta", color: "#190701" });
  const scaled = scaleSelectedElements([iconA, iconB], [iconA.id, iconB.id], 1.5, "carousel");
  assert.equal(scaled[0]?.w, 180);
  assert.equal(scaled[1]?.w, 180);
});
