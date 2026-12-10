import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canvasFontFor,
  cleanFamily,
  FALLBACK_WEB_FONTS,
  googleFontsCssUrl,
  nearestWeight,
  normalizeCatalog,
  parseStyles,
  searchWebFonts,
  webFontStack,
  webFontWeights,
} from "./webFonts";
import { markEditedElements, TEXT_STYLE_KEYS, textEl, type CanvasSlide } from "./canvas";

test("cleanFamily aceita nomes de família e recusa o que poderia virar CSS ou URL", () => {
  assert.equal(cleanFamily("  Playfair   Display "), "Playfair Display");
  assert.equal(cleanFamily("M PLUS 1p"), "M PLUS 1p");
  assert.equal(cleanFamily("Roboto'); }"), null);
  assert.equal(cleanFamily("a&b"), null);
  assert.equal(cleanFamily(""), null);
  assert.equal(cleanFamily(42), null);
});

test("parseStyles separa pesos normais e itálicos e cai em 400 sem nada válido", () => {
  assert.deepEqual(parseStyles("700,400i,400,950,abc"), { normal: [400, 700], italic: [400] });
  assert.deepEqual(parseStyles(undefined), { normal: [400], italic: [] });
  assert.deepEqual(webFontWeights("300,700i"), [300, 700]);
});

test("nearestWeight escolhe o peso disponível mais próximo", () => {
  assert.equal(nearestWeight([400], 900), 400);
  assert.equal(nearestWeight([300, 700], 500), 700);
  assert.equal(nearestWeight([300, 500, 900], 600), 500);
});

test("googleFontsCssUrl monta a URL css2 com os estilos ordenados", () => {
  assert.equal(googleFontsCssUrl("Lobster", "400"), "https://fonts.googleapis.com/css2?family=Lobster&display=swap");
  assert.equal(
    googleFontsCssUrl("Playfair Display", "700,400i,400"),
    "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;1,400&display=swap",
  );
  assert.equal(googleFontsCssUrl("Inter", "400,700"), "https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap");
  assert.match(googleFontsCssUrl("Bebas Neue", undefined, "Bebas Neue"), /&text=Bebas%20Neue$/);
});

test("normalizeCatalog lê a API oficial e o metadata de fonts.google.com", () => {
  const api = normalizeCatalog({
    items: [
      { family: "Roboto", category: "sans-serif", variants: ["regular", "italic", "700", "700italic"] },
      { family: "Bad'); x", category: "serif", variants: ["regular"] },
      { family: "Caveat", category: "handwriting", variants: ["regular", "700"] },
    ],
  });
  assert.deepEqual(api, [
    { family: "Roboto", category: "sans-serif", styles: "400,400i,700,700i" },
    { family: "Caveat", category: "handwriting", styles: "400,700" },
  ]);
  const meta = normalizeCatalog({
    familyMetadataList: [
      { family: "Lobster", category: "Display", fonts: { "400": {} }, popularity: 30 },
      { family: "Lora", category: "Serif", fonts: { "400": {}, "400i": {}, "700": {} }, popularity: 2 },
      { family: "Space Mono", category: "Monospace", fonts: { "400": {}, "700": {} }, popularity: 9 },
    ],
  });
  assert.deepEqual(meta.map(f => f.family), ["Lora", "Space Mono", "Lobster"]);
  assert.equal(meta[0]!.category, "serif");
  assert.equal(meta[0]!.styles, "400,400i,700");
  assert.equal(meta[1]!.category, "monospace");
  assert.deepEqual(normalizeCatalog(null), []);
});

test("searchWebFonts põe primeiro quem começa com o termo e respeita a categoria", () => {
  const found = searchWebFonts(FALLBACK_WEB_FONTS, "garamond");
  assert.deepEqual(found.map(f => f.family), ["EB Garamond", "Cormorant Garamond"]);
  const pref = searchWebFonts(FALLBACK_WEB_FONTS, "mon");
  assert.equal(pref[0]!.family, "Montserrat");
  const hand = searchWebFonts(FALLBACK_WEB_FONTS, "", "handwriting", 5);
  assert.equal(hand.length, 5);
  assert.ok(hand.every(f => f.category === "handwriting"));
  assert.equal(searchWebFonts(FALLBACK_WEB_FONTS, "zzzz").length, 0);
});

test("a fonte do Google tem uma fonte da casa de reserva da mesma categoria", () => {
  assert.equal(canvasFontFor("serif"), "serif");
  assert.equal(canvasFontFor("handwriting"), "hand");
  assert.equal(canvasFontFor("monospace"), "mono");
  assert.equal(canvasFontFor("display"), "display");
  assert.equal(canvasFontFor("sans-serif"), "sans");
  assert.equal(webFontStack("Lobster", "Georgia, serif"), "'Lobster', Georgia, serif");
});

test("a lista de reserva só tem nomes válidos e sem repetição", () => {
  const names = FALLBACK_WEB_FONTS.map(f => f.family);
  assert.equal(new Set(names).size, names.length);
  for (const f of FALLBACK_WEB_FONTS) assert.equal(cleanFamily(f.family), f.family);
});

test("a fonte do Google conta como edição e acompanha o texto ao trocar de layout", () => {
  assert.ok((TEXT_STYLE_KEYS as readonly string[]).includes("webFont"));
  assert.ok((TEXT_STYLE_KEYS as readonly string[]).includes("webFontStyles"));
  const el = textEl("title", "Oi", { x: 0, y: 0, w: 100, h: 50 });
  const prev: CanvasSlide = { id: "s", layoutId: "x", background: "background", texture: "grain", content: { kind: "cover" }, elements: [el] };
  const next: CanvasSlide = { ...prev, elements: [{ ...el, webFont: "Lobster", webFontStyles: "400", fontPicked: true }] };
  const marked = markEditedElements(prev, next);
  assert.equal(marked.elements[0]!.edited, true);
});
