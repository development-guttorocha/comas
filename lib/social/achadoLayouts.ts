import {
  imageEl, shapeEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasPathEl, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { sceneSrc, scenesFor } from "./cutouts";
import { doodle, freeLine, type DoodleId } from "./doodles";
import { rowsOf, under } from "./ensaioLayouts";
import { closing, page, prop, read, setOf, sheet, TALL } from "./entreLayouts";
import { measuredWidth } from "./fontMetrics";
import { hugBoxes } from "./hug";
import { ACHADO_IDEAS, ADDRESSES } from "./ideiasAchado";
import { balance, headOf, headRole } from "./mesaLayouts";
import { isCta, isStory } from "./recorte";

/**
 * Achados: posts de indicação. Por fora, um objeto fora de lugar no meio do campo, com o céu em retícula.
 * Por dentro, página escura com o achado em uma janela e um risco só de pincel em volta das fotos. A letra é
 * larga e vai de ponta a ponta. Céu, campo e relva são peças soltas; os riscos têm pontos para arrastar.
 */

/** No quadrado a página é montada numa folha de 1350 de lado e reduzida: a letra sobe para compensar. */
const isSquare = (ctx: LayoutCtx) => ctx.H <= ctx.W * 1.05;
const EDGE = 72;
const topY = (ctx: LayoutCtx) => (isStory(ctx) ? 280 : isSquare(ctx) ? 132 : 146);
const lowY = (ctx: LayoutCtx) => ctx.H - (isStory(ctx) ? 300 : isSquare(ctx) ? 80 : 90);

/* ------------------------------------------------------------------ letra */

const poster = (c: SlideContent) => setOf(c).fonts.display ?? { family: "Unbounded", styles: "800", scale: 1 };
const heavy = (styles: string) => Math.max(...styles.split(",").map(v => Number.parseInt(v, 10) || 400));
const clean = (text: string) => text.replace(/\*/g, "");
const ideaOf = (c: SlideContent) => ACHADO_IDEAS.find(i => i.typeSet === setOf(c).id);
const wordOf = (c: SlideContent) => ideaOf(c)?.word ?? "achados";

type WideOpts = Partial<CanvasTextEl> & { max?: number; rows?: number; up?: boolean };
/** Título largo em maiúsculas, na quebra que deixa a letra maior e com as palavras abertas até as beiras. */
function wide(c: SlideContent, box: Frame, o: WideOpts = {}): { el: CanvasTextEl; top: number; end: number } {
  const { max = 132, rows = 4, up = false, ...rest } = o;
  const f = poster(c), weight = heavy(f.styles), text = clean(rest.text ?? headOf(c)), lead = 1.08, track = -0.045;
  const em = (l: string) => measuredWidth(f.family, weight, false, l.toUpperCase(), track) ?? l.length * 0.86;
  let best = { size: 0, lines: [text] };
  for (let n = 1; n <= Math.min(rows, text.split(/\s+/).length); n++) {
    const lines = balance(text, n), size = Math.min(max, (box.w - 6) / Math.max(...lines.map(em)), box.h / (n * lead));
    if (size > best.size * 1.04) best = { size, lines };
  }
  const size = Math.floor(best.size), h = Math.ceil(best.lines.length * size * lead) + 8, y = Math.round(up ? box.y + box.h - h : box.y);
  // Linha de uma palavra só não abre: nesse caso o título fica alinhado de um lado, sem buraco.
  const open = best.lines.every(l => em(l) * size > box.w * (l.includes(" ") ? 0.82 : 0.97));
  const el: CanvasTextEl = {
    ...textEl(rest.role ?? headRole(c), best.lines.join("\n"), { x: Math.round(box.x), y, w: Math.round(box.w), h }, { font: "display", size, weight, upper: true, lineHeight: lead, letterSpacing: track, color: "contrast" }),
    webFont: f.family, webFontStyles: f.styles, measured: "lines", ...(open ? { justify: "spread" as const } : {}), ...rest, text: best.lines.join("\n"),
  };
  return { el, top: y, end: y + h };
}
/** Linha de apoio aberta de uma beira à outra. */
function split(c: SlideContent, role: CanvasTextEl["role"], text: string, box: { x: number; y: number; w: number }, size: number, o: Partial<CanvasTextEl> = {}): CanvasTextEl {
  const sans = setOf(c).fonts.sans, em = measuredWidth(sans?.family ?? "Figtree", 700, false, clean(text)) ?? text.length * 0.56;
  const s = Math.floor(Math.min(size, (box.w * 0.94) / (em * (sans?.scale ?? 1))));
  return textEl(role, clean(text), { ...box, h: Math.ceil(s * 1.3) }, { size: s, weight: 600, lineHeight: 1.2, letterSpacing: -0.01, color: "contrast", measured: true, ...(em * s * (sans?.scale ?? 1) > box.w * 0.5 ? { justify: "spread" as const } : {}), ...o });
}
/** Texto corrido com as palavras fortes na cor viva. */
const body = (c: SlideContent, role: CanvasTextEl["role"], text: string, box: { x: number; y: number; w: number; h?: number }, o: Partial<CanvasTextEl> = {}) =>
  read(c, role, text, box, { size: 46, weight: 400, lineHeight: 1.3, letterSpacing: -0.012, color: "primary", markColor: "accent", ...o });

/* ------------------------------------------------------------------ riscos */

const BRUSH = { tip: "pincel" as const, strokeWidth: 13 };
/** Volta e meia de pincel, um pouco aberta, em torno de uma caixa. */
function loop(box: Frame, color: CanvasColor = "accent", o: Partial<CanvasPathEl> = {}): CanvasPathEl {
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2, pts = Array.from({ length: 19 }, (_, i) => {
    const a = -2.5 + (i / 18) * Math.PI * 2.36, k = 1 + i * 0.0065;
    return [cx + (box.w / 2) * k * Math.cos(a), cy + (box.h / 2) * k * Math.sin(a)] as const;
  });
  return { ...freeLine([pts], color, { ...BRUSH }), ...o };
}
/** Rabisco grande que entra pela beira da página. */
const corner = (id: DoodleId, x: number, y: number, w: number, rotation: number, o: Partial<CanvasPathEl> = {}): CanvasElement => ({ ...doodle(id, { x, y, w }, "accent", { ...BRUSH, strokeWidth: 12, rotation }), ...o });
const pickMark = (c: SlideContent): DoodleId => (["raios", "asterisco", "espiral", "estrela", "xis"] as const)[(Math.max(1, Number.parseInt(c.step ?? "1", 10) || 1) - 1) % 5]!;
/** Largura da etiqueta com a volta de pincel. */
const badgeWidth = (c: SlideContent, size: number) => Math.round((measuredWidth(poster(c).family, heavy(poster(c).styles), false, wordOf(c), -0.02) ?? wordOf(c).length * 0.7) * size + size * 1.9) + 90;
/** Palavra da história em uma etiqueta oval preta, com a volta de pincel. */
function badge(c: SlideContent, cx: number, cy: number, size: number, rotation = -4): CanvasElement[] {
  const f = poster(c), weight = heavy(f.styles), word = wordOf(c), em = measuredWidth(f.family, weight, false, word, -0.02) ?? word.length * 0.7;
  const w = Math.round(em * size + size * 1.9), h = Math.round(size * 2.1), box = { x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w, h };
  return [
    { ...textEl("decor", word, box, { font: "display", size, weight, align: "center", lineHeight: 1.1, letterSpacing: -0.02, variant: "card", fill: "#15131A", color: "#FFFFFF" }), webFont: f.family, webFontStyles: f.styles, measured: true, oval: true, boxPad: 0, rotation },
    { ...loop({ x: box.x - 26, y: box.y - 20, w: w + 52, h: h + 40 }), rotation },
  ];
}

/* ------------------------------------------------------------------ peças */

type Piece = { src: string; tall: number; left: number; right: number; size: number };
const PIECES: Record<string, Piece> = {
  sites: { src: "cenarios/escritorio", tall: 0.936, left: 0, right: 0.852, size: 1 },
  salvos: { src: "cenarios/estante", tall: 1.342, left: 0, right: 0.741, size: 1 },
  indico: { src: "cenarios/orelhao", tall: 1.692, left: 0.002, right: 0.714, size: 1 },
  menos: { src: "cenarios/sofa", tall: 0.441, left: 0.001, right: 0.863, size: 1 },
  ferramenta: { src: "metaforas/maquina", tall: 1.0235, left: 0, right: 0.9, size: 0.94 },
  antes: { src: "cenarios/portal", tall: 1.164, left: 0.001, right: 0.481, size: 1 },
  degraca: { src: "cenarios/abajur", tall: 0.983, left: 0, right: 0.7, size: 1 },
  costume: { src: "metaforas/regador", tall: 0.591, left: 0.001, right: 0.888, size: 0.86 },
};
const pieceOf = (c: SlideContent) => PIECES[ideaOf(c)?.id ?? "sites"]!;
/** O objeto da história em pé em `foot`, centrado pela parte sólida (a sombra corre para a direita). */
function thing(c: SlideContent, cx: number, foot: number, maxW: number, maxH: number): { el: CanvasImageEl; solid: Frame } {
  const p = pieceOf(c), share = p.right - p.left, w = Math.min((maxW * p.size) / share, (maxH * p.size) / p.tall), h = w * p.tall;
  const x = Math.round(cx - w * (p.left + share / 2)), y = Math.round(foot - h);
  return {
    el: imageEl("decor", `/studio-resources/${p.src}.webp`, { x, y, w: Math.round(w), h: Math.round(h) }, { fit: "contain" }),
    solid: { x: Math.round(x + w * p.left), y, w: Math.round(w * share), h: Math.round(h) },
  };
}

/** Céu na cor da página, com nuvens soltas e pontos de retícula que somem para baixo. */
const sky = (box: Frame, radius = 0): CanvasElement[] => [
  // Na página inteira a cor do céu é a do fundo: as nuvens ficam no lugar da foto de fundo.
  ...(radius ? [shapeEl("decor", "rect", box, "accentSoft", { radius })] : []),
  imageEl("decor", "/studio-resources/cenarios/nuvens.webp", box, { radius }),
  shapeEl("decor", "dot-fade", { x: box.x, y: box.y, w: box.w, h: Math.round(box.h * 0.42) }, "#14202E", { opacity: 0.16, glyph: "cima", radius }),
];

/** Céu em retícula, morro e relva. O objeto entra entre o morro e a relva. */
function field(c: SlideContent, ctx: LayoutCtx, ground: number, inside: CanvasElement[], feet: number): CanvasElement[] {
  const h = ctx.W * TALL.campo;
  return [
    ...sky({ x: 0, y: 0, w: ctx.W, h: ctx.H }), sheet({ x: 0, y: ground + 130, w: ctx.W, h: ctx.H - ground - 130 }, "#14240F"), prop("campo", 0, ground - h * 0.527, ctx.W),
    shapeEl("decor", "fade", { x: 0, y: Math.round(feet - 30), w: ctx.W, h: ctx.H - Math.round(feet - 30) }, "#14240F"), ...inside, prop("relva", -20, feet - (isSquare(ctx) ? 34 : 26), ctx.W + 40, { focusY: 0 }),
  ];
}
const night = (ctx: LayoutCtx, elements: CanvasElement[]) => ({ ...page("background", [
  shapeEl("decor", "rect", { x: 0, y: 0, w: ctx.W, h: ctx.H }, "surface", { opacity: 0.32, radius: 0 }), ...elements,
]), texture: "grain" as const });

/** Assinatura nos cantos de cima, com fio fino na página escura. */
function chrome(ctx: LayoutCtx, color: CanvasColor = "primary"): CanvasElement[] {
  const y = isStory(ctx) ? 190 : isSquare(ctx) ? 56 : 66, o = { size: isSquare(ctx) ? 29 : 25, weight: 600, lineHeight: 1.3, letterSpacing: 0, color } as const;
  return [textEl("chrome", "{{handle}}", { x: EDGE, y, w: 560, h: 40 }, o), textEl("chrome", "{{counter}}", { x: ctx.W - EDGE - 260, y, w: 260, h: 40 }, { ...o, align: "right" })];
}
const go = (c: SlideContent, ctx: LayoutCtx, y: number): CanvasElement[] => (isCta(c) ? closing({ ...c, subtitle: "", body: "" }, { x: EDGE, y, w: ctx.W - 2 * EDGE, h: 92 }, { up: true, align: "center", pill: "accent" }).els : []);

/** O achado em uma janela de navegador. A barra traz o endereço da indicação. */
const browser = (c: SlideContent, src: string, box: Frame, o: Partial<CanvasImageEl> = {}): CanvasImageEl =>
  imageEl("image", src, box, { mask: "browser", borderColor: "#FFFFFF", address: ADDRESSES[clean(headOf(c))] ?? `busca: ${wordOf(c)}`, focusY: 38, ...o });
const other = (c: SlideContent, n: number) => { const all = scenesFor(c); return all[n % Math.max(1, all.length)] ?? sceneSrc(c); };

/* ------------------------------------------------------------------ páginas */

/** Objeto fora de lugar no campo, título aberto de ponta a ponta e etiqueta com a volta de pincel. */
function meadow(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), story = isStory(ctx), top = topY(ctx), sec = under(c), cta = isCta(c);
  const t = wide(c, { x: EDGE, y: top, w: W - 2 * EDGE, h: square ? 270 : story ? 420 : 330 }, { rows: 4 });
  const long = Boolean(sec && sec.text.length > 44), sub = sec && !long ? split(c, sec.role, sec.text, { x: EDGE, y: t.end + 16, w: W - 2 * EDGE }, square ? 58 : 46) : null;
  const note = sec && long ? read(c, sec.role, sec.text, { x: EDGE, y: t.end + 18, w: W - 2 * EDGE, h: 190 }, { size: square ? 52 : 44, weight: 600, lineHeight: 1.24, letterSpacing: -0.015, color: "contrast" }) : null;
  const end = sub ? sub.y + sub.h : note ? note.y + note.h : t.end;
  const feet = ctx.H - (story ? 420 : square ? 150 : 170) - (cta && !story ? 40 : 0), room = feet - end - 34, ground = Math.max(end + room * 0.42, feet - room * 0.62);
  const o = thing(c, W * 0.47, feet, W * 0.86, room), s = o.solid;
  const side = s.x + s.w > W * 0.76, size = square ? 46 : 42;
  return page("accentSoft", [
    ...field(c, ctx, ground, [o.el], feet),
    corner("raios", W - 210, end + 26, 150, 38), ...(s.x > 150 ? [corner("asterisco", 44, Math.max(end + 40, feet - room * 0.5), 96, -8)] : []),
    ...(cta ? [] : badge(c, Math.min(W - 40 - badgeWidth(c, size) / 2, side ? W * 0.72 : s.x + s.w + 150), feet - (side ? Math.min(44, room * 0.08) : room * 0.3), size)),
    t.el, ...(sub ? [sub] : []), ...(note ? [note] : []), ...go(c, ctx, lowY(ctx) + (story ? 0 : 20)), ...chrome(ctx, "contrast"),
  ]);
}

/** Página escura: nome do achado, janela com a foto, foto menor encostada e um risco só em volta das duas. */
function screen(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), story = isStory(ctx), top = topY(ctx), low = lowY(ctx) - (isCta(c) ? 126 : 0), sec = under(c);
  const t = wide(c, { x: EDGE, y: top, w: W - 2 * EDGE, h: square ? 190 : 250 }, { rows: 3, max: 124, color: "primary" });
  const b = sec ? body(c, sec.role, sec.text, { x: EDGE, y: 0, w: W - 2 * EDGE, h: square ? 230 : 300 }, { size: square ? 54 : 47 }) : null;
  const from = t.end + 62, to = low - (b ? b.h + 66 : 40), room = Math.min(to - from, story ? 900 : 760), y0 = from + (to - from - room) / 2, x = EDGE + 44, w = W - 2 * x;
  const win = { x, y: Math.round(y0), w: Math.round(w * 0.88), h: Math.round(room * 0.76) }, sw = Math.round(w * (square ? 0.3 : 0.36)), sh = Math.round(Math.min(sw * 1.16, room * 0.6));
  const pic = { x: Math.round(x + w - sw), y: Math.round(y0 + room - sh), w: sw, h: sh };
  return night(ctx, [
    corner(pickMark(c), W - 250, isStory(ctx) ? 40 : -70, 330, 14, { opacity: 0.22 }), corner("espiral", -130, ctx.H - 330, 360, -20, { opacity: 0.16 }),
    browser(c, sceneSrc(c), win), imageEl("image", other(c, 1), pic, { radius: 26, borderWidth: 9, borderColor: "#FFFFFF" }),
    hugBoxes([win, pic], "accent", { pad: 27, radius: 54, strokeWidth: 14 }),
    t.el, ...(b ? [{ ...b, y: Math.round(low - b.h) }] : []), ...go(c, ctx, lowY(ctx)), ...chrome(ctx),
  ]);
}

/** Página escura com o objeto da história em um cartão de céu, abraçado junto com a etiqueta. */
function showcase(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), top = topY(ctx), low = lowY(ctx) - (isCta(c) ? 126 : 0), sec = under(c);
  const t = wide(c, { x: EDGE, y: 0, w: W - 2 * EDGE, h: square ? 170 : 250 }, { rows: 3, max: 112, color: "primary" });
  const b = sec ? body(c, sec.role, sec.text, { x: EDGE, y: 0, w: W - 2 * EDGE, h: square ? 230 : 290 }, { size: square ? 54 : 46 }) : null;
  const text = (t.end - t.top) + (b ? b.h + 22 : 0), ty = low - text, room = Math.min(ty - 62 - top - 24, isStory(ctx) ? 900 : 700), y = Math.round(top + 24 + Math.max(0, (ty - 62 - top - 24 - room) / 2));
  const card = { x: EDGE + 40, y, w: Math.round((W - 2 * EDGE - 80) * 0.8), h: Math.round(room) }, tab = { x: Math.round(W - EDGE - 40 - 330), y: Math.round(y + room * 0.16), w: 330, h: square ? 150 : 170 };
  const o = thing(c, card.x + card.w * 0.44, card.y + card.h - 34, card.w * 0.78, card.h * 0.84);
  const f = poster(c), n = /^0*[1-9]\d*$/.test(c.step ?? "") ? `nº ${Number(c.step)}` : wordOf(c), em = measuredWidth(f.family, heavy(f.styles), false, n, -0.03) ?? n.length * 0.7;
  return night(ctx, [
    corner(pickMark(c), -110, isStory(ctx) ? 60 : -60, 320, -14, { opacity: 0.2 }),
    ...sky(card, 30), o.el,
    { ...textEl("decor", n, tab, { font: "display", size: Math.floor(Math.min(84, (tab.w - 60) / em)), weight: heavy(f.styles), align: "center", lineHeight: 1.1, letterSpacing: -0.03, variant: "card", fill: "accent", color: "contrast" }), webFont: f.family, webFontStyles: f.styles, measured: true, corner: 30, boxPad: 0 },
    hugBoxes([card, tab], "accent", { pad: 25, radius: 54, strokeWidth: 14 }),
    { ...t.el, y: Math.round(ty) }, ...(b ? [{ ...b, y: Math.round(low - b.h) }] : []), ...go(c, ctx, lowY(ctx)), ...chrome(ctx),
  ]);
}

/** Foto inteira escurecida, frase em letra larga e a palavra forte riscada. */
function photo(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), low = lowY(ctx) - (isCta(c) ? 126 : 0), sec = under(c);
  const s = sec ? body(c, sec.role, sec.text, { x: EDGE, y: 0, w: W - 2 * EDGE, h: 280 }, { size: square ? 56 : 48, color: "#FFFFFF" }) : null;
  const t = wide(c, { x: EDGE, y: 0, w: W - 2 * EDGE, h: square ? 330 : isStory(ctx) ? 560 : 430 }, { rows: 5, max: 126, color: "#FFFFFF" }), high = t.end - t.top;
  const y = low - high - (s ? s.h + 28 : 0);
  return page("#121016", [
    imageEl("image", sceneSrc(c), { x: 0, y: 0, w: W, h: ctx.H }, { overlay: 0.3, texture: "halftone", textureFade: "bottom", focusY: 30 }),
    shapeEl("decor", "fade", { x: 0, y: Math.max(0, y - 260), w: W, h: ctx.H - Math.max(0, y - 260) }, "#121016"), sheet({ x: 0, y: low - 40, w: W, h: ctx.H - low + 40 }, "#121016"),
    corner("raios", W - 230, y - 190, 150, 30), ...badge(c, square ? 250 : 240, y - 92, square ? 46 : 42),
    { ...t.el, y: Math.round(y) }, ...(s ? [{ ...s, y: Math.round(low - s.h) }] : []), ...go(c, ctx, lowY(ctx)), ...chrome(ctx, "#FFFFFF"),
  ]);
}

/** Lista na página escura: cada número com a sua volta de pincel. */
function listing(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), top = topY(ctx), low = lowY(ctx), f = poster(c), weight = heavy(f.styles), rows = rowsOf(c, 5);
  const t = wide(c, { x: EDGE, y: top, w: W - 2 * EDGE, h: square ? 170 : 250 }, { rows: 3, max: 104, color: "primary" }), from = t.end + (square ? 44 : 60), each = Math.min(isStory(ctx) ? 236 : 204, (low - from) / Math.max(1, rows.length)), side = Math.min(104, each - 36);
  return night(ctx, [
    corner("asterisco", W - 190, ctx.H - 330, 300, 10, { opacity: 0.18 }), t.el,
    ...rows.flatMap((r, i): CanvasElement[] => {
      const y = from + i * each, mid = y + each / 2;
      const el = body(c, r.role, r.label ? `*${clean(r.label.text)}:* ${r.text}` : r.text, { x: 260, y: 0, w: W - 260 - EDGE, h: each - 24 }, { size: square ? 52 : 47, lineHeight: 1.2, part: r.part });
      return [
        { ...textEl("decor", String(i + 1), { x: 96, y: Math.round(mid - 32), w: side, h: 64 }, { font: "display", size: 46, weight, align: "center", lineHeight: 1.36, color: "accent" }), webFont: f.family, webFontStyles: f.styles },
        loop({ x: 96, y: Math.round(mid - side / 2), w: side, h: side }, "accent", { strokeWidth: 9, rotation: i * 47 }),
        ...(i ? [shapeEl("decor", "rect", { x: 260, y: Math.round(y - 1), w: W - 260 - EDGE, h: 2 }, "primary", { opacity: 0.24, radius: 0 })] : []), { ...el, y: Math.round(mid - el.h / 2) },
      ];
    }), ...chrome(ctx),
  ]);
}

/** Duas janelas: a de sempre em preto e branco, com um xis, e a que vale, abraçada pelo pincel. */
function versus(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), top = topY(ctx), low = lowY(ctx), rows = rowsOf(c, 2);
  const t = wide(c, { x: EDGE, y: top, w: W - 2 * EDGE, h: square ? 150 : 190 }, { rows: 2, max: 88, color: "primary" }), from = t.end + 62, half = Math.min(460, (low - from - 74) / 2), y0 = from + (low - from - 2 * half - 74) / 2, ww = Math.round(W * 0.42);
  const side = (r: (typeof rows)[number] | undefined, i: number): CanvasElement[] => {
    if (!r) return [];
    const y = Math.round(y0 + i * (half + 74)), box = { x: i ? W - EDGE - 30 - ww : EDGE + 30, y, w: ww, h: Math.round(half) }, tx = i ? EDGE : EDGE + ww + 96, tw = W - 2 * EDGE - ww - 96;
    const l = r.label ? textEl(r.label.role, clean(r.label.text), { x: tx, y: 0, w: tw, h: 60 }, { size: square ? 50 : 42, weight: 700, lineHeight: 1.15, letterSpacing: -0.015, color: i ? "accent" : "muted" }) : null;
    const lh = l ? Math.ceil((measuredWidth("Figtree", 700, false, l.text) ?? 8) * l.size * 1.1 / tw) * l.size * 1.15 + 6 : 0;
    const el = body(c, r.role, r.text, { x: tx, y: 0, w: tw, h: half - lh - 20 }, { size: square ? 52 : 45, lineHeight: 1.22, part: r.part, ...(i ? {} : { markColor: "primary" as const }) }), ty = y + (half - lh - 14 - el.h) / 2;
    return [
      browser(c, other(c, i), box, { address: clean(r.label?.text ?? wordOf(c)).toLowerCase(), ...(i ? {} : { tone: "bw" as const, borderColor: "#B9B5C0", overlay: 0.15 }) }),
      i ? hugBoxes([box], "accent", { pad: 25, radius: 48, strokeWidth: 13 }) : doodle("xis", { x: box.x + ww * 0.3, y: Math.round(y + half * 0.56 - ww * 0.2), w: ww * 0.4 }, "accent", { ...BRUSH, strokeWidth: 16 }),
      ...(l ? [{ ...l, y: Math.round(ty), h: Math.round(lh) }] : []), { ...el, y: Math.round(ty + lh + 14) },
    ];
  };
  return night(ctx, [t.el, ...side(rows[0], 0), ...side(rows[1], 1), ...chrome(ctx)]);
}

/** Fecho no campo: marcador de página a pincel, convite e botão. */
function bookmark(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), story = isStory(ctx), top = topY(ctx), sec = under(c), mark = square ? 132 : 140;
  const t = wide(c, { x: EDGE, y: top + mark * 1.24 + 34, w: W - 2 * EDGE, h: square ? 200 : 290 }, { rows: 3, max: 120 });
  const s = sec ? read(c, sec.role, sec.text, { x: EDGE, y: t.end + 18, w: W - 2 * EDGE, h: 220 }, { size: square ? 54 : 46, weight: 600, lineHeight: 1.24, letterSpacing: -0.015, color: "contrast" }) : null;
  const end = s ? s.y + s.h : t.end, feet = ctx.H - (story ? 430 : square ? 190 : 214), room = feet - end - 30, o = thing(c, W * 0.5, feet, W * 0.76, room);
  return page("accentSoft", [
    ...field(c, ctx, Math.max(end + room * 0.4, feet - room * 0.6), [o.el], feet),
    { ...doodle("marcador", { x: EDGE + 6, y: top, w: mark }, "contrast", { ...BRUSH, strokeWidth: 16 }) }, corner("raios", EDGE + mark + 26, top - 14, 110, 24),
    t.el, ...(s ? [s] : []), ...go(c, ctx, lowY(ctx) + (story ? 0 : 20)), ...chrome(ctx, "contrast"),
  ]);
}

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function achadoLayouts(): LayoutDef[] {
  return [
    { id: "ach-campo", family: "achado", label: "No meio do campo", hint: "Objeto fora de lugar, céu em retícula e título de ponta a ponta", kinds: ["cover", "quote", "step", "cta"], build: meadow },
    { id: "ach-janela", family: "achado", label: "Janela abraçada", hint: "Nome do achado, janela de navegador e um risco em volta das fotos", kinds: ["step", "image", "free", "quote"], build: screen },
    { id: "ach-vitrine", family: "achado", label: "Objeto no céu", hint: "O objeto da história em um cartão, com número ou palavra", kinds: ["step", "quote", "free"], build: showcase },
    { id: "ach-foto", family: "achado", label: "Foto com retícula", hint: "Foto na página inteira que se desfaz em pontos no pé", kinds: ["quote", "cover", "image", "step", "cta"], build: photo },
    { id: "ach-lista", family: "achado", label: "Lista riscada", hint: "Números com volta de pincel", kinds: ["checklist", "free"], build: listing },
    { id: "ach-duas", family: "achado", label: "Duas janelas", hint: "Uma com xis e a outra abraçada", kinds: ["before_after"], build: versus },
    { id: "ach-salve", family: "achado", label: "Salve este", hint: "Marcador de página a pincel e convite", kinds: ["cta", "quote", "cover"], build: bookmark },
  ];
}
