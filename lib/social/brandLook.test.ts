import assert from "node:assert/strict";
import { test } from "node:test";
import { brandStyle, cleanBrandFields, colorsFromPixels, logoTone, normalizeHex, paletteFromColors, rankColors, signatureOf, templateForBrand } from "./brandLook";
import { buildSlide, canvasFromCompiled, contrastRatio, LAYOUTS, photoIsDarkAt, resolveColor } from "./canvas";
import { compileDocToSlides } from "./compileDoc";
import { NEUTRAL_SOCIAL_THEME } from "./presets";
import { STARTER_TEMPLATES } from "./starterTemplates";
import { hasOutline } from "./warp";
import { brandTypeSetId, readBrandFont, typeSetById, type BrandFonts } from "./typeSets";
import type { SocialTheme } from "./types";

const measure = { em: 0.52, asc: 1.05, desc: 0.35, cap: 0.7, x: 0.52, drop: 0.22 };
const fonts: BrandFonts = { title: { family: "Poppins", styles: "400,700", measure }, body: { family: "Lora", styles: "400,600", measure } };
const theme: SocialTheme = { ...NEUTRAL_SOCIAL_THEME, brandName: "Ana", handle: "@ana", fonts, useInPosts: true, palette: paletteFromColors("#FFD400", "#00B2A9") };
const COLORS = ["#FFD400", "#00B2A9", "#FF3B7F", "#101010", "#FFFFFF", "#7FFF00", "#2B59FF", "#8A8A8A", "#6B1E2E"];

test("normalizeHex lê hex curto, longo e rgb, e recusa transparência", () => {
  assert.equal(normalizeHex("#abc"), "#AABBCC");
  assert.equal(normalizeHex("rgb(255, 0, 16)"), "#FF0010");
  assert.equal(normalizeHex("rgba(0,0,0,0.4)"), null);
  assert.equal(normalizeHex("var(--x)"), null);
});

test("cores vivas vêm antes das neutras e tons próximos se juntam", () => {
  assert.equal(rankColors([{ hex: "#FFFFFF", weight: 50 }, { hex: "#E4002B", weight: 6 }, { hex: "#E3052E", weight: 5 }])[0], "#E4002B");
  const px = [...Array(60)].flatMap(() => [228, 0, 43, 255]).concat([...Array(40)].flatMap(() => [0, 0, 0, 0]));
  const r = colorsFromPixels(px);
  assert.deepEqual([r.colors, r.ink, r.transparent], [["#E4002B"], "#E4002B", true]);
});

test("a paleta da marca mantém todos os textos legíveis em todos os layouts, com qualquer cor", () => {
  for (const main of COLORS) for (const second of [undefined, "#FFD400", "#101010"]) {
    const pal = paletteFromColors(main, second);
    for (const layout of LAYOUTS) {
      const slide = buildSlide({ kind: layout.kinds[0] ?? "free", eyebrow: "TEMA", step: "01", title: "Um título de teste claro", subtitle: "Apoio", body: "Corpo do texto.", wrongLabel: "Antes", wrong: "Errado", rightLabel: "Depois", right: "Certo", note: "Nota", items: "Um\nDois\nTrês", quote: "Frase de teste", author: "Ana", cta: "Salve", image: "/social-media/x.webp" }, layout.id, "carousel");
      const slideBg = resolveColor(slide.background, pal);
      slide.elements.forEach((el, idx) => {
        if (el.type !== "text" || el.role === "decor") return;
        const cx = el.x + el.w / 2, cy = el.y + el.h / 2;
        let bg = slideBg;
        for (const under of slide.elements.slice(0, idx)) {
          if (cx < under.x || cx > under.x + under.w || cy < under.y || cy > under.y + under.h) continue;
          if (under.type === "shape" && (under.shape === "rect" || under.shape === "circle") && (under.opacity ?? 1) >= 0.85) {
            const hex = resolveColor(under.fill, pal, bg);
            if (hex !== "transparent") bg = hex;
          } else if (under.type === "image" && photoIsDarkAt(under, cx, cy)) bg = "#16121F";
        }
        const fill = el.fill ? resolveColor(el.fill, pal, bg) : "transparent";
        const behind = fill !== "transparent" ? fill : bg;
        const ratio = contrastRatio(resolveColor(el.color, pal, behind), behind);
        assert.ok(ratio >= 4.5, `${layout.id} ${main}/${second} ${el.role}: ${ratio.toFixed(2)}`);
      });
    }
  }
});

test("as fontes da marca vão e voltam pelo id e valem em todos os pacotes", () => {
  const id = brandTypeSetId(fonts);
  assert.equal(typeSetById(id)?.fonts.serif?.family, "Poppins");
  assert.equal(typeSetById("marca:Pop<script>~400~52|x"), undefined);
  assert.equal(readBrandFont({ family: "Poppins", styles: "400", measure: { ...measure, em: 9 } }), null);
  const allowed = new Set(["Poppins", "Lora"]);
  for (const base of STARTER_TEMPLATES.filter(t => t.family)) {
    const t = templateForBrand(base, theme);
    const canvas = canvasFromCompiled(compileDocToSlides(t.blocks), t.aspect || "carousel", t.paletteId, 0, t.family, t.layouts, t.look);
    assert.equal(canvas.paletteId, "brand");
    for (const slide of canvas.slides) for (const el of slide.elements) {
      if (el.type !== "text" || el.font === "hand" || el.sketch) continue;
      // Letra deformada só existe nas fontes com contorno: com outra fonte da marca, fica a letra de cartaz do modelo.
      assert.ok(el.webFont && (el.warp ? hasOutline(el.webFont) : allowed.has(el.webFont)), `${base.id} ${slide.layoutId} ${el.role}: ${el.webFont ?? el.font}`);
      assert.ok(Number.isFinite(el.size) && Number.isFinite(el.y), `${base.id} ${slide.layoutId}`);
    }
  }
});

test("sem a marca ligada, o modelo não muda", () => {
  const base = STARTER_TEMPLATES[0]!;
  assert.equal(templateForBrand(base, { ...theme, useInPosts: false }), base);
  assert.equal(brandStyle(null), null);
});

test("assinatura e tom do logo", () => {
  const logo = { src: "/social-media/logo.png", ratio: 2, ink: "#101010" };
  assert.deepEqual(signatureOf({ logo: null, signature: "logo" }), { logo: null, handle: true });
  assert.equal(signatureOf({ logo, signature: "logo" }).handle, false);
  assert.equal(logoTone("#101010", "#120E1A"), "white");
  assert.equal(logoTone("#101010", "#FFFFFF"), "own");
  assert.equal(cleanBrandFields({ ...theme, logo: { src: "javascript:alert(1)", ratio: 1 } }).logo, null);
});
