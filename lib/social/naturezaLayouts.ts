import {
  imageEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { doodle, freeLine, type DoodleId, type DoodleLook } from "./doodles";
import { rowsOf, under } from "./ensaioLayouts";
import { backdrop, closing, nth, page, read, setOf } from "./entreLayouts";
import { lineMetrics, measuredWidth } from "./fontMetrics";
import { staggerEm } from "./looseLines";
import { balance, headOf, headRole } from "./mesaLayouts";
import { isCta, isStory, M, rect } from "./recorte";
import { hasOutline } from "./warp";

/**
 * Natureza-morta: um objeto numa mesa de estúdio faz o papel do problema e volta em cada página com outro
 * tratamento: cena, de perto no escuro, entre folhas empilhadas e em uma cor só. Parede, mesa e objeto são
 * imagens neutras ou soltas; título, folhas, fios e balão são texto e traço editáveis.
 */

const PAPER: CanvasColor = "#F3EFE6";
const NIGHT: CanvasColor = "#0B0A12";
const isSquare = (ctx: LayoutCtx) => ctx.H <= ctx.W * 1.05;
const topY = (ctx: LayoutCtx) => (isStory(ctx) ? 260 : isSquare(ctx) ? 84 : 104);
const footY = (ctx: LayoutCtx) => ctx.H - (isStory(ctx) ? 290 : 84);

/* ------------------------------------------------------------------ objetos */

/** Altura dividida pela largura do arquivo, já aparado, e onde o objeto acaba na direita, sem a sombra. */
export const STILLS = {
  vela: [1.603, 0.838], "vela-fim": [1.605, 0.944], ratoeira: [0.451, 0.981], "ratoeira-fim": [0.445, 0.981], cartas: [1.147, 0.712], "cartas-fim": [0.646, 0.981], gelo: [0.869, 0.964], "gelo-fim": [0.265, 0.999],
  doce: [1.805, 0.996], "doce-fim": [0.26, 0.988], lapis: [0.321, 0.995], "lapis-fim": [0.378, 0.979], ovo: [1.305, 0.631], "ovo-fim": [0.588, 0.954], telefone: [0.835, 0.99], "telefone-fim": [0.527, 0.98], "mesa-veludo": [0.78, 0.999],
} as const satisfies Record<string, readonly [number, number]>;
type StillId = keyof typeof STILLS;
const STORY: Record<string, StillId> = { pavio: "vela", ratoeira: "ratoeira", castelo: "cartas", gelo: "gelo", pirulito: "doce", toco: "lapis", ovo: "ovo", telefone: "telefone" };

type Piece = { src: string; tall: number; right: number };
/** O objeto da página sai da combinação de fontes; com outra combinação, entra o objeto do nicho. */
function star(c: SlideContent, end = false): Piece {
  const id = STORY[(c.typeSet ?? "").replace("nat_", "")];
  if (!id) return { src: `/studio-resources/objetos/${nth(c)}.webp`, tall: 1, right: 1 };
  const key = (end ? `${id}-fim` : id) as StillId;
  return { src: `/studio-resources/naturezas/${key}.webp`, tall: STILLS[key][0] / STILLS[key][1], right: STILLS[key][1] };
}
/** Maior largura do objeto, sem a sombra, que cabe em `w` por `h`. */
const fitW = (p: Piece, w: number, h: number) => Math.min(w, h / p.tall);
const place = (p: Piece, x: number, y: number, w: number, o: Partial<CanvasImageEl> = {}): CanvasImageEl =>
  imageEl("decor", p.src, { x: Math.round(x), y: Math.round(y), w: Math.round(w / p.right), h: Math.round(w * p.tall) }, { fit: "contain", ...o });
const around = (p: Piece, cx: number, cy: number, w: number, o: Partial<CanvasImageEl> = {}) => place(p, cx - w / 2, cy - (w * p.tall) / 2, w, o);

/** Parede e mesa tingidas com a paleta. `at`: onde o objeto pisa. */
function studio(ctx: LayoutCtx, at: number, wide = 1.16): CanvasElement[] {
  const w = ctx.W * wide, h = w * STILLS["mesa-veludo"][0];
  return [
    backdrop("parede-estudio", ctx, ["background", NIGHT]),
    imageEl("decor", "/studio-resources/naturezas/mesa-veludo.webp", { x: Math.round((ctx.W - w) / 2), y: Math.round(at - w * 0.13), w: Math.round(w), h: Math.round(h) }, { fit: "contain", tone: "duo", duoLight: "surface", duoDark: NIGHT }),
  ];
}

/* ------------------------------------------------------------------ letra */

const poster = (c: SlideContent) => {
  const own = setOf(c).fonts.display;
  return own && hasOutline(own.family) ? own : { family: "Caprasimo", styles: "400", scale: 1 };
};
const clean = (text: string) => text.replace(/\*/g, "");
/** Título em massinha: a letra enche a caixa e ganha luz e sombra. */
function clay(c: SlideContent, box: Frame, o: Partial<CanvasTextEl> = {}): CanvasTextEl {
  const f = poster(c);
  return {
    ...textEl(headRole(c), headOf(c), { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.w), h: Math.round(box.h) }, { font: "display", size: 150, weight: 400, upper: true, align: "center", lineHeight: 1, color: "pop" }),
    webFont: f.family, webFontStyles: f.styles, warp: "reto", warpAmount: 0, warpEdge: 0, clay: 62, ...o,
  };
}

type LooseOpts = Partial<CanvasTextEl> & { max?: number; rows?: number; at?: "top" | "middle" };
/** Frase pesada em linhas soltas, na quebra que deixa a letra maior. */
function loose(c: SlideContent, box: Frame, o: LooseOpts = {}): { el: CanvasTextEl; end: number } {
  const { max = 170, rows = 6, at = "top", stagger, lineRule, upper = true, ...rest } = o;
  const f = setOf(c).fonts.condensed ?? { family: "Anton", styles: "400", scale: 1 }, weight = Number.parseInt(f.styles, 10) || 400;
  const text = clean(rest.text ?? headOf(c)), lead = lineRule ? 1.24 : 1.06, words = text.split(/\s+/).length;
  let best = { size: 0, lines: [text] };
  for (let n = 1; n <= Math.min(rows, words); n++) {
    const lines = balance(text, n);
    const em = Math.max(...lines.map((l, i) => (measuredWidth(f.family, weight, false, upper ? l.toUpperCase() : l, -0.01) ?? l.length * 0.6) + staggerEm(stagger, i)));
    const size = Math.min(max, (box.w - 12) / em, box.h / (lines.length * lead));
    if (size > best.size * 1.04) best = { size, lines };
  }
  const size = Math.floor(best.size), h = Math.ceil(best.lines.length * size * lead) + 8, y = at === "middle" ? box.y + (box.h - h) / 2 : box.y;
  const el: CanvasTextEl = {
    ...textEl(headRole(c), best.lines.join("\n"), { x: Math.round(box.x), y: Math.round(y), w: Math.round(box.w), h }, { font: "condensed", size, weight, upper, lineHeight: lead, letterSpacing: -0.01, color: "contrast" }),
    webFont: f.family, webFontStyles: f.styles, measured: "lines", ...(stagger ? { stagger } : {}), ...(lineRule ? { lineRule } : {}), ...rest, text: best.lines.join("\n"),
  };
  return { el, end: Math.round(y + h) };
}

/** Recado escrito à mão, com a altura que ele ocupa. */
function hand(c: SlideContent, role: CanvasTextEl["role"], text: string, box: { x: number; y: number; w: number }, o: Partial<CanvasTextEl> = {}): CanvasTextEl {
  const f = setOf(c).fonts.hand ?? { family: "Gochi Hand", styles: "400", scale: 1 }, small = lineMetrics(f.family, 400, false).x, size = Math.round((o.size ?? 44) * Math.max(1, Math.min(1.5, 0.42 / (small || 0.42))));
  const wide = (t: string) => (measuredWidth(f.family, 400, false, t) ?? t.length * 0.46) * size;
  const lines = [""];
  for (const w of clean(text).split(/\s+/)) { const cur = lines.at(-1)!, next = cur ? `${cur} ${w}` : w; if (cur && wide(next) > box.w - 14) lines.push(w); else lines[lines.length - 1] = next; }
  const n = lines.length, even = n > 1 ? balance(clean(text), n) : lines;
  if (Math.max(...even.map(wide)) <= box.w - 8 && even.length === n) lines.splice(0, n, ...even);
  const m = lineMetrics(f.family, 400, false), lineHeight = Math.max(1.12, m.asc + m.desc > 1.5 ? 1.3 : 1.12);
  return { ...textEl(role, lines.join("\n"), { ...box, h: Math.ceil(n * size * lineHeight) + 24 }, { font: "hand", weight: 400, lineHeight, align: "center", color: "contrast", ...o, size }), webFont: f.family, webFontStyles: f.styles, measured: "lines" };
}

const sketch = (id: DoodleId, x: number, y: number, w: number, o: DoodleLook = {}, color: CanvasColor = "contrast") => doodle(id, { x, y, w }, color, { tip: "caneta", strokeWidth: 5, ...o });
/** Recado num balão riscado, com a seta que volta para o título. */
function remark(c: SlideContent, x: number, y: number, w: number): CanvasElement[] {
  const s = under(c);
  if (!s) return [];
  const t = hand(c, s.role, s.text, { x: x + 34, y: y + 26, w: w - 68 }, { size: s.text.length > 34 ? 44 : 52 });
  return [
    rect({ x, y, w, h: t.h + 52 }, "transparent", { radius: 99, borderWidth: 4, borderColor: "contrast" }), t,
    freeLine([[[x + w * 0.76, y - 92], [x + w * 0.83, y - 66], [x + w * 0.84, y - 14]], [[x + w * 0.79, y - 36], [x + w * 0.84, y - 12], [x + w * 0.9, y - 38]]], "contrast", { tip: "caneta", strokeWidth: 5 }),
  ];
}
const handle = (ctx: LayoutCtx, o: Partial<CanvasTextEl> = {}): CanvasTextEl =>
  textEl("chrome", "{{handle}}", { x: M, y: ctx.H - (isStory(ctx) ? 250 : 74), w: ctx.W - 2 * M, h: 36 }, { size: 26, weight: 600, align: "center", lineHeight: 1.3, letterSpacing: -0.01, color: "contrast", ...o });

/* ------------------------------------------------------------------ páginas */

/** A cena: parede, mesa de veludo, objeto e título em massinha. */
function table(c: SlideContent, ctx: LayoutCtx) {
  const top = topY(ctx), square = isSquare(ctx), go = isCta(c), at = Math.round(ctx.H * (isStory(ctx) ? 0.7 : 0.82)), s = go ? closing({ ...c, subtitle: "", body: "" }, { x: M, y: footY(ctx), w: ctx.W - 2 * M, h: 92 }, { up: true, align: "center", pill: "accent" }).els : [];
  const th = square ? 300 : isStory(ctx) ? 520 : 440, p = star(c), room = at - (top + th) + 40, narrow = p.tall > 0.7;
  const w = fitW(p, narrow ? (under(c) ? 540 : 700) : under(c) ? 780 : 860, !narrow && under(c) ? room - 290 : room), cx = narrow && under(c) ? ctx.W * 0.33 : ctx.W * 0.5, by = top + th + 118, bw = narrow ? 440 : 580;
  return page("background", [
    ...studio(ctx, at), clay(c, { x: 100, y: top, w: ctx.W - 200, h: th }), place(p, cx - w / 2, at + (narrow ? 0 : 34) - w * p.tall, w),
    ...remark(c, ctx.W - bw - 76, narrow ? by : top + th + 76, bw),
    sketch("raiosLado", 34, top + 30, 64), sketch("xis", ctx.W - 92, top + th * 0.36, 48), ...(square ? [] : [sketch("xis", 62, top + th + 70, 46)]), sketch("asterisco", ctx.W - 150, at + 70, 58),
    ...s, handle(ctx),
  ]);
}

/** De perto: o objeto enorme no escuro e a frase em linhas soltas. */
function near(c: SlideContent, ctx: LayoutCtx) {
  const top = topY(ctx), low = footY(ctx) - 30, p = star(c), q = star(c, true), W = ctx.W;
  const s = closing(c, { x: M, y: low, w: W - 2 * M - 60, h: 260 }, { up: true, size: 42, weight: 500, lineHeight: 1.3, color: "contrast", pill: "accent" });
  const t = loose(c, { x: M - 22, y: top + 20, w: W - 2 * M + 44, h: s.top - top - 90 }, { stagger: 62, max: 158 });
  const dim = { opacity: 0.42 };
  return page("surface", [
    around(p, W * 0.72, ctx.H * 0.3, 1050 / Math.max(1, p.tall * 0.9), { ...dim, rotation: 24 }), around(q, W * 0.24, ctx.H * 0.72, 1000 / Math.max(1, q.tall * 0.9), { opacity: 0.28, rotation: -18 }),
    t.el, ...s.els, handle(ctx),
  ]);
}

/** Folhas empilhadas com o mesmo texto e o objeto entrando pelos lados. */
function pile(c: SlideContent, ctx: LayoutCtx) {
  const top = topY(ctx), square = isSquare(ctx), W = ctx.W, sec = under(c), at = Math.round(ctx.H * (isStory(ctx) ? 0.76 : 0.84)), go = isCta(c);
  const th = sec ? (square ? 170 : 220) : 0, room = footY(ctx) - (go ? 130 : 40) - top - th - (square ? 50 : 110), w = square ? 620 : 660, pad = 52;
  const text = sec?.text ?? headOf(c), t = read(c, sec?.role ?? headRole(c), text, { x: 0, y: 0, w: w - 2 * pad, h: room - 2 * pad }, { size: square ? 42 : 53, weight: 400, lineHeight: 1.28, letterSpacing: -0.02 });
  const h = t.h + 2 * pad, y = Math.round(top + th + (square ? 50 : 104) + Math.max(0, (room - h) * 0.45)), x = Math.round((W - w) / 2 - 10);
  const card: CanvasTextEl = { ...t, x, y, w, h, variant: "card", fill: PAPER, color: "contrast", corner: 0, shadow: "soft", boxPad: pad, rotation: -3, echo: { n: 2, dx: 26, dy: -40, turn: 7 } };
  const p = star(c), q = star(c, true), pw = fitW(p, 420, 460), qw = fitW(q, 430, 380);
  return page("background", [
    ...studio(ctx, at), ...(sec ? [clay(c, { x: M, y: top - 8, w: W - 2 * M, h: th }, { clay: 40 })] : []),
    card, around(p, W - 70, Math.max(y - 10, sec ? top + th + pw * (p.tall * 0.85 + 0.53) * 0.5 - 34 : 0), pw, { rotation: 32 }), around(q, W - 150, Math.min(y + h + 10, footY(ctx) - 120), qw), around(p, 40, y + h * 0.72, pw * 0.92, { rotation: -38 }),
    ...(go ? closing({ ...c, subtitle: "", body: "" }, { x: M, y: footY(ctx) - 10, w: W - 2 * M, h: 92 }, { up: true, align: "center", pill: "accent" }).els : []), handle(ctx),
  ]);
}

/** Uma cor só: página lisa com grão, objeto em duas tintas e frase com fio embaixo de cada linha. */
function ink(c: SlideContent, ctx: LayoutCtx) {
  const top = topY(ctx), low = footY(ctx) - 34, W = ctx.W, sec = under(c), go = isCta(c), square = isSquare(ctx);
  const t = loose(c, { x: 96, y: top, w: W - 192, h: (low - top) * (square ? 0.36 : 0.36) }, { lineRule: 5, align: "center", max: 132, rows: 4 });
  t.el.rotation = -2;
  const s = sec || go ? closing(c, { x: M, y: low, w: W - 2 * M, h: 240 }, { up: true, size: 42, weight: 500, align: "center", lineHeight: 1.3, color: "contrast", pill: "surface" }) : { els: [], top: low };
  const from = t.end + 24, room = s.top - from - 24, p = star(c, go), w = fitW(p, 900, room * 1.08);
  return { background: "accent" as const, texture: "grain" as const, elements: [
    around(p, W / 2, from + room / 2 + 6, w, { tone: "duo", duoLight: "accentSoft", duoDark: "surface", texture: "grain", rotation: -7 }), t.el, ...s.els, handle(ctx),
  ] };
}

/** O que sobrou na mesa: frase em cima, apoio e botão no meio, restos embaixo. */
function after(c: SlideContent, ctx: LayoutCtx) {
  const top = topY(ctx), square = isSquare(ctx), W = ctx.W, at = Math.round(ctx.H * (isStory(ctx) ? 0.74 : 0.87)), th = square ? 230 : 330;
  const s = closing(c, { x: M + 30, y: top + th + 34, w: W - 2 * M - 60, h: 240 }, { size: 42, weight: 500, align: "center", lineHeight: 1.3, color: "contrast", pill: "accent" });
  const q = star(c, true), w = fitW(q, 820, at - s.end + 10);
  return page("background", [
    ...studio(ctx, at), clay(c, { x: 100, y: top, w: W - 200, h: th }), ...s.els, place(q, (W - w) / 2, at + (q.tall < 0.5 ? 74 : 34) - w * q.tall, w),
    ...(square ? [] : [sketch("raiosLado", 36, top + 20, 58), sketch("xis", W - 92, top + th * 0.4, 46)]), handle(ctx),
  ]);
}

/** Lista na folha de cima da pilha, com certo riscado em cada linha. */
function listing(c: SlideContent, ctx: LayoutCtx) {
  const top = topY(ctx) - (isStory(ctx) ? 0 : 10), low = footY(ctx) - 40, W = ctx.W, square = isSquare(ctx), at = Math.round(ctx.H * (isStory(ctx) ? 0.76 : 0.84)), box = { x: 108, y: top, w: W - 216, h: low - top };
  const rows = rowsOf(c, 5), t = loose(c, { x: box.x + 60, y: top + 58, w: box.w - 120, h: square ? 150 : 230 }, { max: 96, rows: 3, lineRule: 5 });
  const from = t.end + (square ? 20 : 40), each = (low - 40 - from) / Math.max(1, rows.length), p = star(c), w = fitW(p, 420, 380);
  return page("background", [
    ...studio(ctx, at), { ...rect(box, PAPER, { radius: 0 }), rotation: 5 }, { ...rect(box, PAPER, { radius: 0, borderWidth: 2, borderColor: NIGHT }), rotation: -3 }, rect(box, PAPER, { radius: 0, borderWidth: 2, borderColor: NIGHT }), t.el,
    ...rows.flatMap((r, i): CanvasElement[] => {
      const el = read(c, r.role, r.label ? `${r.label.text}: ${r.text}` : r.text, { x: box.x + 146, y: 0, w: box.w - 206 - (i === rows.length - 1 ? 110 : 0), h: each - 16 }, { size: 52, weight: 500, lineHeight: 1.2, letterSpacing: -0.02, part: r.part, color: "contrast" });
      const y = Math.round(from + i * each + (each - el.h) / 2);
      return [sketch("check", box.x + 62, y + el.h / 2 - 28, 58, { strokeWidth: 8 }, "surface"), { ...el, y }];
    }),
    around(p, W - 150, low - 60, w, { rotation: 10 }), handle(ctx),
  ]);
}

/** Dois tempos do mesmo objeto, um em cada metade. */
function twice(c: SlideContent, ctx: LayoutCtx) {
  const W = ctx.W, square = isSquare(ctx), top = topY(ctx), rows = rowsOf(c, 2), t = loose(c, { x: 84, y: top - 14, w: W - 168, h: square ? 120 : 170 }, { max: 92, rows: 2, align: "center" });
  const from = t.end + (square ? 24 : 44), end = isStory(ctx) ? ctx.H - 280 : ctx.H - 96, half = (end - from) / 2;
  const side = (r: (typeof rows)[number] | undefined, i: number): CanvasElement[] => {
    if (!r) return [];
    const y = Math.round(from + i * half), p = star(c, !i), w = fitW(p, 460, half - 16), cx = i ? 250 : W - 250, x = i ? 500 : 84;
    const tag = r.label ? hand(c, r.label.role, r.label.text, { x, y: 0, w: 500 }, { size: 62, align: "left", color: i ? "contrast" : "pop" }) : null;
    const el = read(c, r.role, r.text, { x, y: 0, w: 496, h: half - (tag?.h ?? 0) - 60 }, { size: 52, weight: i ? 600 : 400, part: r.part, lineHeight: 1.24, letterSpacing: -0.02, color: "contrast" });
    const high = (tag?.h ?? 0) + el.h + 8, y0 = Math.round(y + (half - high) / 2);
    return [...(tag ? [{ ...tag, y: y0 }] : []), { ...el, y: y0 + (tag?.h ?? 0) + 8 }, around(p, cx, y + half / 2, w, i ? {} : { rotation: 5 })];
  };
  return page("background", [
    backdrop("parede-estudio", ctx, ["background", NIGHT]), rect({ x: 0, y: Math.round(from + half), w: W, h: Math.ceil(ctx.H - from - half) }, "surface", { radius: 0 }),
    t.el, ...side(rows[0], 0), ...side(rows[1], 1), handle(ctx),
  ]);
}

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function naturezaLayouts(): LayoutDef[] {
  return [
    { id: "nat-mesa", family: "natureza", label: "Objeto na mesa", hint: "Mesa de veludo, objeto e título em massinha", kinds: ["cover", "quote", "image", "cta"], build: table },
    { id: "nat-perto", family: "natureza", label: "De perto", hint: "Objeto enorme no escuro e frase em linhas desalinhadas", kinds: ["step", "quote", "cover", "free", "cta"], build: near },
    { id: "nat-folhas", family: "natureza", label: "Folhas empilhadas", hint: "O texto em uma folha repetida em pilha, com o objeto em volta", kinds: ["step", "free", "quote", "cta"], build: pile },
    { id: "nat-tinta", family: "natureza", label: "Uma cor só", hint: "Página lisa com grão, objeto em duas tintas e fio embaixo de cada linha", kinds: ["quote", "step", "cover", "cta"], build: ink },
    { id: "nat-restos", family: "natureza", label: "O que sobrou", hint: "O objeto no fim da história, com apoio e botão", kinds: ["cta", "step", "quote", "cover"], build: after },
    { id: "nat-lista", family: "natureza", label: "Lista na folha", hint: "Folha de cima da pilha com itens marcados à mão", kinds: ["checklist", "free"], build: listing },
    { id: "nat-dois", family: "natureza", label: "Dois tempos", hint: "O objeto gasto e o objeto inteiro, um em cada metade", kinds: ["before_after"], build: twice },
  ];
}
