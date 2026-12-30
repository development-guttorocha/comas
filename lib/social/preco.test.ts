import assert from "node:assert/strict";
import { test } from "node:test";
import { canvasFromCompiled, ELEMENT_PRESETS, readLook, TEXT_STYLE_KEYS } from "./canvas";
import { compileDocToSlides } from "./compileDoc";
import { NO_PRICE, NO_PRICE_MARK } from "./ideiasPreco";
import { GENERAL_NICHE, NICHES, nicheLook, templateForNiche } from "./niches";
import { priced } from "./precoLayouts";
import { splitPrice } from "./price";
import { STARTER_TEMPLATES } from "./starterTemplates";
import { warpPlate } from "./warp";

const OWN = STARTER_TEMPLATES.filter(t => t.family === "preco");
const canvasOf = (t: (typeof STARTER_TEMPLATES)[number]) => canvasFromCompiled(compileDocToSlides(t.blocks), t.aspect, t.paletteId, 0, t.family, t.layouts, t.look);
const SELLING = /R\$|%|\bOFF\b|desconto|cupom|promoç|liquida|grátis|de graça/i;

test("preço separa o que vem antes, o inteiro e os centavos", () => {
  const p = splitPrice("por R$ 59,90")!;
  assert.ok(p);
  assert.equal(Object.values(p).filter(v => typeof v === "string").join("").replace(/\s/g, ""), "porR$59,90");
  assert.equal(splitPrice("sem número"), null);
});

test("placa acompanha a letra: a fuga abaixa a ponta de longe e o bloco reto é um retângulo", () => {
  const nums = (d: string) => [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])] as const);
  const topAt = (d: string, x: number) => Math.min(...nums(d).filter(p => Math.abs(p[0] - x) < 1).map(p => p[1]));
  const away = warpPlate(900, 400, "fuga", 52), near = warpPlate(900, 400, "fuga", -52);
  assert.ok(topAt(away, 0) < 1 && topAt(away, 900) > 120);
  assert.ok(topAt(near, 900) < 1 && topAt(near, 0) > 120);
  assert.deepEqual([topAt(warpPlate(900, 400, "reto", 0), 0), topAt(warpPlate(900, 400, "reto", 0), 900)], [0, 0]);
});

test("recursos novos do texto seguem ao copiar estilo e têm peça pronta", () => {
  for (const key of ["plate", "platePad", "price", "struck", "slab"]) assert.ok((TEXT_STYLE_KEYS as readonly string[]).includes(key), key);
  for (const id of ["letra-fachada", "preco", "preco-riscado", "etiqueta-grossa"]) assert.ok(ELEMENT_PRESETS.some(p => p.id === id), id);
});

test("Preço Bom: nichos regulados e manifesto não anunciam preço, desconto nem cupom", () => {
  assert.equal(OWN.length, 20);
  for (const kit of NICHES.filter(k => NO_PRICE.has(k.id) || k.id === "manifesto")) for (const t of OWN) {
    const slides = canvasOf(templateForNiche(t, kit)).slides;
    for (const s of slides) for (const el of s.elements) {
      if (el.type === "text") assert.ok(!(kit.id === "manifesto" ? /R\$|%|\bOFF\b|cupom/i : SELLING).test(el.text), `${kit.id} ${t.id}: ${el.text}`);
      assert.ok(!/^pre-(porcento|moeda|vale|carrinho|etiqueta)-/.test(el.groupId ?? ""), `${kit.id} ${t.id}: ${el.groupId}`);
    }
  }
});

test("Preço Bom: a letra da placa cabe na página em todos os nichos", () => {
  for (const kit of [GENERAL_NICHE, ...NICHES]) for (const t of OWN) {
    const canvas = canvasOf(templateForNiche(t, kit));
    for (const s of canvas.slides) for (const el of s.elements) if (el.type === "text" && el.role !== "decor") assert.ok(el.x >= 0 && el.x + el.w <= 1082, `${kit.id} ${t.id}: ${el.text}`);
  }
});

test("Preço Bom: post criado do zero para nicho regulado também recebe os desenhos neutros", () => {
  for (const kit of NICHES) {
    const calm = NO_PRICE.has(kit.id) || kit.id === "manifesto";
    assert.equal((readLook(nicheLook(kit, "preco")).photos ?? "").includes(NO_PRICE_MARK), calm, kit.id);
  }
});

test("oferta com preço inteiro de um dígito continua virando etiqueta", () => {
  assert.deepEqual(priced("Por R$ 9. Só hoje."), { old: undefined, now: "Por R$ 9", rest: "Só hoje." });
  assert.deepEqual(priced("De R$ 19 por R$ 9. Só hoje."), { old: "De R$ 19", now: "por R$ 9", rest: "Só hoje." });
  assert.deepEqual(priced("De R$ 1.299,90 por R$ 999,90. À vista."), { old: "De R$ 1.299,90", now: "por R$ 999,90", rest: "À vista." });
});
