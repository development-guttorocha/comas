import {
  imageEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { cutSrc, isCutAtSide } from "./cutouts";
import { rowsOf, under } from "./ensaioLayouts";
import { closing, nth, page, read, setOf } from "./entreLayouts";
import { measuredWidth } from "./fontMetrics";
import { illo, type IlloId } from "./illustrations";
import { NO_PRICE_MARK } from "./ideiasPreco";
import { headOf, headRole } from "./mesaLayouts";
import { traceFor } from "./photoTrace";
import { priceEm, splitPrice } from "./price";
import { hasOutline } from "./warp";
import { isCta, isStory, M, rect } from "./recorte";

/**
 * Preço Bom: varejo com cara de campanha. A manchete corre em fuga dentro de uma placa que acompanha a forma,
 * o produto passa por cima dela, e preço, prazo e condição vêm em etiquetas grossas. Uma cor cheia por página.
 */

const INK: CanvasColor = "primary";
const footY = (ctx: LayoutCtx) => ctx.H - (isStory(ctx) ? 270 : 64);
const topY = (ctx: LayoutCtx) => (isStory(ctx) ? 270 : 84);
const isSquare = (ctx: LayoutCtx) => ctx.H <= ctx.W * 1.05;

/* ------------------------------------------------------------------ letra e etiquetas */

const plain = (c: SlideContent) => setOf(c).fonts.sans ?? { family: "Inter", styles: "400,600,700,800", scale: 1 };
/** Letra da placa: precisa de contorno para deformar; sem ele (fonte da marca, por exemplo) fica a letra de feira. */
const face = (c: SlideContent) => {
  const own = setOf(c).fonts.display;
  return own && hasOutline(own.family) ? own : { family: "Londrina Solid", styles: "900", scale: 1 };
};
/** Manchete deformada numa placa. A folga da placa já está descontada da caixa. */
function plate(c: SlideContent, box: Frame, o: { amount?: number; fill?: CanvasColor; color?: CanvasColor; pad?: number; kind?: "fuga" | "reto" | "bandeira"; text?: string; role?: CanvasTextEl["role"]; part?: number } = {}): CanvasTextEl {
  const f = face(c), pad = o.pad ?? 40, text = o.text ?? headOf(c);
  return {
    ...textEl(o.role ?? headRole(c), text, { x: Math.round(box.x + pad), y: Math.round(box.y + pad), w: Math.round(box.w - 2 * pad), h: Math.round(box.h - 2 * pad) }, { font: "display", size: 150, weight: 400, upper: true, align: "center", lineHeight: 1, color: o.color ?? "paper" }),
    webFont: f.family, webFontStyles: f.styles, warp: o.kind ?? "fuga", warpAmount: o.amount ?? 52, warpEdge: 0, plate: o.fill ?? INK, platePad: pad, ...(o.part !== undefined ? { part: o.part } : {}),
  };
}

type TagOpts = { size?: number; fill?: CanvasColor; color?: CanvasColor; rotation?: number; part?: number; role?: CanvasTextEl["role"]; line?: boolean; align?: "left" | "right" };
/** Etiqueta grossa com o texto numa linha; encolhe até caber em `w`. */
function tag(c: SlideContent, text: string, x: number, y: number, w: number, o: TagOpts = {}): CanvasTextEl {
  const f = plain(c), em = (measuredWidth(f.family, 700, false, text) ?? text.length * 0.55) * (f.scale ?? 1);
  const size = Math.round(Math.min(o.size ?? 48, (w - 76) / (em * 1.05))), wide = Math.ceil(em * size * 1.05 + 76), h = Math.round(size * 1.75);
  return {
    ...textEl(o.role ?? "decor", text, { x: Math.round(o.align === "right" ? x + w - wide : x), y: Math.round(y), w: wide, h }, { size, weight: 700, align: "center", variant: "pill", fill: o.fill ?? INK, color: o.color ?? "contrast", lineHeight: 1, letterSpacing: -0.02 }),
    rotation: o.rotation ?? 0, borderColor: INK, ...(o.line ? { borderWidth: 6 } : {}), slab: o.line ? 12 : undefined, ...(o.part !== undefined ? { part: o.part } : {}),
  };
}

/** Quebra o apoio em até duas linhas parecidas, de preferência depois de vírgula ou ponto. */
function halves(text: string): string[] {
  if (text.length <= 22) return [text];
  const words = text.split(" ");
  let best = 1, score = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" "), b = words.slice(i).join(" ");
    const cost = Math.max(a.length, b.length) - (/[,.]$/.test(a) ? 9 : 0) + (/(^| )(de|da|do|a|o|e|em|na|no|para|com|sem|que)$/i.test(a) ? 5 : 0);
    if (cost < score) { score = cost; best = i; }
  }
  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}
/** O apoio em etiquetas grossas. Texto comprido demais para etiqueta vira parágrafo. */
function tags(c: SlideContent, x: number, y: number, w: number, center = false): CanvasTextEl[] {
  const s = under(c);
  if (!s) return [];
  if (s.text.length > Math.min(58, w / 14)) return [read(c, s.role, s.text, { x: x + 20, y: y + 8, w: w - 40, h: 170 }, { size: 42, weight: 600, lineHeight: 1.26, letterSpacing: -0.02, color: "contrast", ...(center ? { align: "center" } : {}) })];
  const rows = halves(s.text), one = tag(c, rows[0]!, x, y, w - (rows.length > 1 ? 46 : 0), { role: s.role, part: rows.length > 1 ? 0 : undefined, size: 50 });
  if (rows.length < 2) return [one];
  return [one, tag(c, rows[1]!, x + 46, y + one.h - 4, w - 46, { role: s.role, part: 1, size: 50, fill: "accentSoft", line: true, rotation: -3 })];
}

type Priced = { old?: string; now: string; rest: string };
/** "De R$ 89,90 por R$ 59,90. Resto do texto." */
export function priced(text: string): Priced | null {
  const m = /^(?:(De R\$\s?\d+(?:[.,]\d+)*) )?(por R\$\s?\d+(?:[.,]\d+)*)\.?\s*([\s\S]*)$/i.exec(text.trim());
  return m ? { old: m[1], now: m[2]!, rest: m[3]! } : null;
}
/** Preço com o número enchendo `w` até a altura `cap`. */
function price(c: SlideContent, text: string, box: { x: number; y: number; w: number; h: number }, o: Partial<CanvasTextEl> = {}): CanvasTextEl {
  const f = plain(c), parts = splitPrice(text), em = parts ? priceEm(parts, f.family, 800, -0.05) : text.length * 0.5;
  const size = Math.round(Math.min(box.w / em, box.h / 0.86));
  return { ...textEl("body", text, box, { size, weight: 800, align: "center", lineHeight: 1, letterSpacing: -0.05, color: INK }), webFont: f.family, webFontStyles: f.styles, price: true, measured: true, ...o };
}

/* ------------------------------------------------------------------ desenho */

const art = (id: IlloId, x: number, y: number, w: number, rotation = 0, colors: { main?: CanvasColor; soft?: CanvasColor; light?: CanvasColor } = {}, flipX = false): CanvasElement[] =>
  illo(id, { x, y, w }, { rotation, flipX, groupId: `pre-${id}-${Math.round(x)}-${Math.round(y)}`, colors: { ink: INK, light: "background", main: "accentSoft", soft: "accent", ...colors } });
/** Os três desenhos soltos de cada história, pela combinação de fontes e pela paleta dela. */
const SET: Record<string, readonly [IlloId, IlloId, IlloId]> = {
  liquida: ["porcento", "sacola", "reacao"], chegada: ["presente", "bandeirola", "reacao"], combo: ["carrinho", "presente", "reacao"], entrega: ["caminhao", "reacao", "presente"],
  ultimas: ["despertador", "sacola", "reacao"], cupom: ["vale", "reacao", "moeda"], valor: ["moeda", "carrinho", "etiqueta"], volte: ["presente", "reacao", "moeda"],
};
/** Para quem não anuncia preço: nada de cifrão, porcentagem, cupom ou carrinho. */
const CALM: Record<string, readonly [IlloId, IlloId, IlloId]> = {
  liquida: ["despertador", "salvar", "reacao"], chegada: ["bandeirola", "salvar", "reacao"], combo: ["curtir", "comentar", "reacao"], entrega: ["caminhao", "reacao", "salvar"],
  ultimas: ["despertador", "comentar", "reacao"], cupom: ["salvar", "reacao", "comentar"], valor: ["comentar", "salvar", "reacao"], volte: ["curtir", "reacao", "salvar"],
};
/** A história sai da combinação de fontes; em página solta com outra combinação vale a primeira. */
const pieces = (c: SlideContent) => {
  const set = (c.photos ?? "").includes(NO_PRICE_MARK) ? CALM : SET;
  return set[(c.typeSet ?? "").replace("preco_", "")] ?? set.liquida!;
};

const sparks = (x: number, y: number, w: number, turn = 0) => art("faisca", x, y, w, turn);
const thing = (c: SlideContent, cx: number, cy: number, size: number, rotation = -8): CanvasImageEl =>
  imageEl("decor", `/studio-resources/objetos/${nth(c)}.webp`, { x: Math.round(cx - size / 2), y: Math.round(cy - size / 2), w: Math.round(size), h: Math.round(size) }, { fit: "contain", rotation });
const handle = (ctx: LayoutCtx, color: CanvasColor = "contrast"): CanvasTextEl =>
  textEl("chrome", "{{handle}}", { x: M, y: footY(ctx) - 4, w: ctx.W - 2 * M, h: 36 }, { size: 27, weight: 600, align: "center", lineHeight: 1.3, letterSpacing: -0.01, color });

/** Recortes inteiros, que ficam de pé; os outros são cortados no busto e saem pelo pé da página. */
const WHOLE = /(skate|cadeira|poltrona|framboesa|bolo-|pote|pug|akita|melancia|mensagem)/;
/** Fotos com um corte reto também na esquerda: onde ele começa, em fração da altura. Dali para baixo sai da página. */
const LEFT_CUT: Record<string, number> = { adesivos: 0.74, bico: 0.82, duvida: 0.69, encarada: 0.67, gargalhada: 0.74, lingua: 0.73, melancia: 0.75, mordida: 0.77 };
/** Pessoa recortada na linha `floor`, encostada na direita. */
function person(c: SlideContent, ctx: LayoutCtx, floor: number, top: number, maxW: number, edge = 24): CanvasImageEl {
  const src = cutSrc(c), r = traceFor(src)?.r ?? 0.75, side = isCutAtSide(src);
  const h = Math.min(floor - top, (maxW * (side ? 1.1 : 1)) / r), w = h * r;
  const x = side ? ctx.W - w : Math.min(ctx.W - w - edge, ctx.W - maxW / 2 - w / 2 - 10);
  return imageEl("image", src, { x: Math.round(x), y: Math.round(floor - h), w: Math.round(w), h: Math.round(h) }, { fit: "contain", focusY: 100, radius: 0 });
}

/* ------------------------------------------------------------------ páginas */

/** Capa de campanha: pessoa em cima, placa em fuga embaixo e o produto por cima da placa. */
function campaign(c: SlideContent, ctx: LayoutCtx) {
  const top = topY(ctx), low = footY(ctx) - 34, h = Math.round((low - top) * (isStory(ctx) ? 0.42 : 0.47)), y = low - h;
  const p = person(c, ctx, y + h * 0.62, top + 6, 660, 68), t = tags(c, 64, top + 14, 520), end = Math.max(top + 120, ...t.map(e => e.y + e.h));
  const [a, , d] = pieces(c), size = isSquare(ctx) ? 280 : 350;
  // Foto cortada na lateral encosta na borda da página: a placa vai até lá para esconder o corte de baixo.
  const wing = isCutAtSide(cutSrc(c)) ? [rect({ x: ctx.W - 110, y: Math.round(y + (h - 80) * 0.47 + 6), w: 110, h: Math.round(h - (h - 80) * 0.47 - 6) }, INK, { radius: 0 })] : [];
  return page("accent", [
    ...sparks(ctx.W - 190, top - 6, 120, 12), p, ...wing, plate(c, { x: 56, y, w: ctx.W - 112, h }),
    ...(isSquare(ctx) ? [] : art(a, 78, Math.min(end + 46, y - 210), 176, -10)), ...t,
    thing(c, ctx.W - 210, y + h * 0.33 - size * 0.42, size, 14), ...art(d, Math.max(300, p.x - 120), y - 150, 190, -8), handle(ctx),
  ]);
}

/** Produto no meio de um estouro, com a etiqueta de preço por cima. */
function product(c: SlideContent, ctx: LayoutCtx) {
  const top = topY(ctx), low = footY(ctx) - 30, square = isSquare(ctx), sec = under(c), p = sec ? priced(sec.text) : null;
  const hh = square ? 190 : 260, title = plate(c, { x: 56, y: top - 14, w: ctx.W - 112, h: hh }, { amount: -34, pad: 34 });
  const rest = p ? p.rest : sec?.text ?? "", part = p ? (p.old ? 2 : 1) : undefined;
  const s = isCta(c) ? closing(c, { x: M, y: low - 26, w: ctx.W - 2 * M, h: 270 }, { up: true, size: 42, weight: 600, align: "center", color: "contrast", pill: INK })
    : rest && sec ? (() => { const el = read(c, sec.role, rest, { x: M, y: 0, w: ctx.W - 2 * M, h: 170 }, { size: 44, weight: 600, align: "center", lineHeight: 1.26, letterSpacing: -0.02, color: "contrast", part }); return { els: [{ ...el, y: low - 26 - el.h }], top: low - 26 - el.h }; })() : { els: [], top: low - 20 };
  const from = top + hh + 10, room = s.top - from, size = Math.min(room * (p ? 0.92 : 1), 660), cx = p ? ctx.W * 0.36 : ctx.W / 2, cy = from + room / 2;
  const [a, b] = pieces(c), els: CanvasElement[] = [];
  if (p && sec) {
    const w = 500, tx = ctx.W - w - 44, ty = Math.round(cy - 60);
    els.push(...art("etiqueta", tx, ty, w, -6, { main: "background" }), { ...price(c, p.now, { x: tx + 138, y: ty + 74, w: 320, h: 170 }, { role: sec.role, part: p.old ? 1 : 0 }), rotation: -6 });
    if (p.old) els.push({ ...tag(c, p.old, tx + 90, ty - 92, 330, { role: sec.role, part: 0, size: 42, fill: INK, rotation: -6 }), struck: true });
  } else els.push(...art(a, ctx.W - 260, cy - 60, 190, 10));
  return page("accent", [
    ...art("porcento", cx - size * 0.56, cy - size * 0.56, size * 1.12, 0, { main: "accentSoft" }).slice(0, 1).map(e => ({ ...e, groupId: undefined })), title, thing(c, cx, cy, size * 0.88, -9), ...els,
    ...(p ? [] : art(b, 70, s.top - 190, 150, -8)), ...s.els, handle(ctx),
  ]);
}

/** Pessoa e fala: a manchete sai num balão grande. */
function talk(c: SlideContent, ctx: LayoutCtx) {
  const top = topY(ctx), low = footY(ctx) - 26, square = isSquare(ctx), h = square ? 330 : 440, sec = under(c);
  const src = cutSrc(c), whole = WHOLE.test(src), keep = LEFT_CUT[src.replace(/^.*\/|\.webp$/g, "")];
  const head = top + h * 0.97, p = keep ? person(c, ctx, Math.min(ctx.H + (ctx.H - head) * (1 / keep - 1), ctx.H * 1.4), head, 700) : person(c, ctx, whole ? low : ctx.H, head, 640), box = { x: 56, y: top, w: ctx.W - 112, h };
  if (keep) p.y = Math.round(Math.max(head, ctx.H - p.h * keep));
  const free = Math.max(330, Math.min(500, Math.round(p.x - M + 40)));
  const card = sec ? read(c, sec.role, sec.text, { x: M, y: 0, w: free, h: low - top - h - (isCta(c) ? 220 : 120) }, { size: 52, weight: 600, lineHeight: 1.2, letterSpacing: -0.025, color: "contrast" }) : null;
  const cy = top + h + (square ? 76 : 110), go = isCta(c) ? closing({ ...c, subtitle: "", body: "" }, { x: M, y: low - 40, w: 470, h: 92 }, { up: true, pill: INK }).els : [];
  const [a, b] = pieces(c);
  return page("accentSoft", [
    p, plate(c, box, { amount: 40, fill: INK, pad: 42 }), ...(card ? [{ ...card, y: cy }] : []), ...go,
    ...(isCta(c) || square ? [] : art(a, M, low - 230, 190, -8, { main: "accent", soft: "background" })), ...art(b, ctx.W - 230, top + h - 34, 160, 10, { main: "accent" }), { ...handle(ctx), align: "left" as const },
  ]);
}

/** Só letra: a placa enche a página. */
function wall(c: SlideContent, ctx: LayoutCtx) {
  const top = topY(ctx), low = footY(ctx) - 40, square = isSquare(ctx), t = isCta(c) ? [] : tags(c, 72, 0, ctx.W - 144).map((e, i) => (i ? { ...e, fill: "accent" as const } : e)), high = t.reduce((a, e) => a + e.h, 0);
  const s = isCta(c) ? closing(c, { x: M, y: low, w: ctx.W - 2 * M, h: 250 }, { up: true, size: 42, weight: 600, align: "center", color: "contrast", pill: INK }) : null;
  const end = s ? s.top - 40 : low - (high ? high + 30 : 0), h = end - top, [a, b] = pieces(c), dy = end + 26;
  return page("accentSoft", [
    plate(c, { x: 56, y: top, w: ctx.W - 112, h }, { amount: 58, color: "pop" }),
    ...art(b, ctx.W - (square ? 260 : 330), top + 4, square ? 180 : 240, 9, { main: "background" }), ...(square || t.some(e => e.x + e.w > ctx.W - 320) || s ? [] : art(a, ctx.W - 300, end - 40, 230, -8, { main: "background" })),
    ...t.map(e => ({ ...e, y: dy + e.y })), ...(s?.els ?? []), handle(ctx),
  ]);
}

/** Cupom grande com picote: a frase no corpo e o apoio no canhoto. */
function coupon(c: SlideContent, ctx: LayoutCtx) {
  const top = topY(ctx), low = footY(ctx) - 34, square = isSquare(ctx), h = Math.round((low - top) * (isCta(c) ? 0.72 : square ? 0.8 : 0.78)), y = Math.round(top + (low - top - h) * (isCta(c) ? 0.3 : 0.5)), x = 56, w = ctx.W - 112, cut = Math.round(y + h * 0.66);
  const sec = under(c), body = sec ? read(c, sec.role, sec.text, { x: x + 60, y: 0, w: w - 120, h: y + h - cut - 70 }, { size: 54, weight: 600, align: "center", lineHeight: 1.22, letterSpacing: -0.02, color: "contrast" }) : null;
  const go = isCta(c) ? closing({ ...c, subtitle: "", body: "" }, { x: M, y: low - 44, w: ctx.W - 2 * M, h: 92 }, { up: true, align: "center", pill: INK }).els : [];
  const hole = (hx: number) => rect({ x: hx - 38, y: cut - 38, w: 76, h: 76 }, "accent", { radius: 99 });
  const [a, b] = pieces(c);
  return page("accent", [
    rect({ x, y: y + 18, w, h }, INK, { radius: 44 }), rect({ x, y, w, h }, "background", { radius: 44, borderWidth: 8, borderColor: INK }), hole(x), hole(x + w),
    { ...rect({ x: x + 60, y: cut - 4, w: w - 120, h: 8 }, INK, { radius: 0 }), shape: "dashed", borderWidth: 6, borderColor: INK } as CanvasElement,
    plate(c, { x: x + 34, y: y + 34, w: w - 68, h: cut - y - 78 }, { amount: 36, pad: 30, fill: "accentSoft", color: "contrast" }), ...(body ? [{ ...body, y: Math.round(cut + (y + h - cut - body.h) / 2) }] : []),
    ...(isCta(c) ? [] : art(a, ctx.W - 330, y + h - 40, 210, 9)), ...art(b, 70, y - (square ? 50 : 100), 180, -9, { main: "background" }), ...go, handle(ctx),
  ]);
}

/** Loja aberta: toldo no alto, frase na fachada e o produto no balcão. */
function shop(c: SlideContent, ctx: LayoutCtx) {
  const story = isStory(ctx), top = story ? 230 : 0, square = isSquare(ctx), low = footY(ctx) - 30, aw = Math.round(ctx.W * 0.36);
  const s = closing(c, { x: M, y: low - 30, w: isCta(c) ? ctx.W - 2 * M : 560, h: 260 }, { up: true, size: 44, weight: 600, lineHeight: 1.24, letterSpacing: -0.02, color: "contrast", pill: "accent" });
  const y = top + aw * 0.96 + 40, h = square ? 250 : story ? 420 : 330, counter = s.top - 46, size = Math.min(square ? 260 : 440, counter - y - h + 110), [a] = pieces(c);
  return page("background", [
    ...(story ? [rect({ x: 0, y: 0, w: ctx.W, h: top + 24 }, "accent", { radius: 0 })] : []), ...art("toldo", 0, top - 12, ctx.W, 0, { main: "accent", light: "background" }),
    plate(c, { x: 60, y, w: ctx.W - 120, h }, { amount: -40 }),
    rect({ x: 0, y: counter - 6, w: ctx.W, h: ctx.H - counter + 6 }, "accentSoft", { radius: 0 }), rect({ x: 0, y: counter - 6, w: ctx.W, h: 14 }, INK, { radius: 0 }),
    thing(c, ctx.W * 0.7, counter - size * 0.4, size, 4), ...art(a, M, counter - 190, 210, 0, { main: "accent", soft: "accentSoft" }), ...s.els, handle(ctx),
  ]);
}

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function precoLayouts(): LayoutDef[] {
  return [
    { id: "pre-campanha", family: "preco", label: "Campanha", hint: "Pessoa, placa em fuga e o produto por cima", kinds: ["cover", "quote", "image", "cta"], build: campaign },
    { id: "pre-produto", family: "preco", label: "Produto e preço", hint: "O produto num estouro, com etiqueta de preço e preço antigo riscado", kinds: ["step", "cover", "quote", "free", "cta"], build: product },
    { id: "pre-fala", family: "preco", label: "Pessoa e placa", hint: "Frase em fuga em cima da pessoa e texto ao lado", kinds: ["step", "cover", "quote", "cta"], build: talk },
    { id: "pre-parede", family: "preco", label: "Placa inteira", hint: "Só letra em fuga, enchendo a página", kinds: ["quote", "cover", "step", "free", "cta"], build: wall },
    { id: "pre-cupom", family: "preco", label: "Cupom", hint: "Cupom com picote, frase no corpo e condição no canhoto", kinds: ["step", "quote", "cover", "cta"], build: coupon },
    { id: "pre-loja", family: "preco", label: "Fachada da loja", hint: "Toldo, frase na fachada e produto no balcão", kinds: ["cta", "cover", "quote", "step"], build: shop },
    {
      id: "pre-lista", family: "preco", label: "Prateleira", hint: "Lista em etiquetas grossas, uma embaixo da outra", kinds: ["checklist", "free"],
      build: (c, ctx) => {
        const top = topY(ctx), low = footY(ctx) - 36, square = isSquare(ctx), h = square ? 190 : 270, rows = rowsOf(c, 5), from = top + h + 40, gap = 26, high = Math.min(isStory(ctx) ? 210 : 176, (low - from) / Math.max(1, rows.length) - gap);
        const [a] = pieces(c);
        return page("accent", [
          plate(c, { x: 56, y: top - 10, w: ctx.W - 112, h }, { amount: 44, pad: 34 }),
          ...rows.flatMap((r, i): CanvasElement[] => {
            const y = Math.round(from + i * (high + gap)), x = i % 2 ? 110 : 60, w = ctx.W - 170, el = read(c, r.role, r.label ? `${r.label.text}: ${r.text}` : r.text, { x: x + 130, y: 0, w: w - 180, h: high - 20 }, { size: 44, weight: 700, part: r.part, lineHeight: 1.16, letterSpacing: -0.02, color: "contrast" });
            return [
              rect({ x, y: y + 14, w, h: Math.round(high) }, INK, { radius: 40 }), rect({ x, y, w, h: Math.round(high) }, i % 2 ? "accentSoft" : "background", { radius: 40, borderWidth: 6, borderColor: INK }),
              textEl("decor", String(i + 1), { x: x + 30, y: Math.round(y + high / 2 - 38), w: 76, h: 76 }, { size: 38, weight: 800, align: "center", variant: "pill", fill: INK, color: "contrast", lineHeight: 1 }), { ...el, y: Math.round(y + (high - el.h) / 2) },
            ];
          }),
          ...art(a, ctx.W - 200, top + h - 6, 140, 10, { main: "background" }), handle(ctx),
        ]);
      },
    },
    {
      id: "pre-dois", family: "preco", label: "Dois avisos", hint: "O jeito fraco e o jeito forte, um em cada etiqueta", kinds: ["before_after"],
      build: (c, ctx) => {
        const top = topY(ctx), low = footY(ctx) - 40, square = isSquare(ctx), rows = rowsOf(c, 2), hh = square ? 170 : 230, from = top + hh + (square ? 56 : 96), gap = square ? 70 : 96, high = (low - from - gap) / 2, [a, b] = pieces(c);
        const card = (r: (typeof rows)[number] | undefined, i: number): CanvasElement[] => {
          if (!r) return [];
          const y = Math.round(from + i * (high + gap)), x = i ? 100 : 56, w = ctx.W - 156, el = read(c, r.role, r.text, { x: x + 52, y: 0, w: w - 104, h: high - 110 }, { size: i ? 70 : 58, weight: i ? 700 : 500, part: r.part, lineHeight: 1.18, letterSpacing: -0.025, color: "contrast" });
          return [
            rect({ x, y: y + 16, w, h: Math.round(high) }, INK, { radius: 48 }), rect({ x, y, w, h: Math.round(high) }, i ? "accentSoft" : "background", { radius: 48, borderWidth: 7, borderColor: INK }),
            { ...el, y: Math.round(y + 50 + (high - 60 - el.h) / 2) }, ...(r.label ? [tag(c, r.label.text, x + 44, y - 44, 520, { role: r.label.role, size: 46, rotation: -3 })] : []),
          ];
        };
        return page("accent", [
          plate(c, { x: 56, y: top - 10, w: ctx.W - 112, h: hh }, { amount: 30, pad: 32 }), ...card(rows[0], 0), ...card(rows[1], 1),
          ...art(b, ctx.W - 250, from - 70, 170, 9, { main: "background" }), ...(square ? [] : art(a, ctx.W - 280, low - 90, 190, -8, { main: "background" })), handle(ctx),
        ]);
      },
    },
  ];
}
