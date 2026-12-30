import {
  imageEl, shapeEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasPathEl, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { doodle, freeLine, type DoodleId, type DoodleLook } from "./doodles";
import { closing, foot, head, nth, page, read, sheet } from "./entreLayouts";
import { rowsOf, under } from "./ensaioLayouts";
import { title } from "./ideiaLayouts";
import { strokesD } from "./pathPoints";
import { inkSpan, inkWidth, isStory, M, rect, sign } from "./recorte";

/**
 * Metáfora: um objeto em preto e branco sobre cor forte faz o papel do problema, e muda de estado até
 * resolver. O painel, a folha e a tela vêm vazios: a frase é texto por cima. Etiquetas, rabiscos e pastas
 * também são peças editáveis; só o objeto é imagem.
 */

/* ------------------------------------------------------------------ peças */

/** `tall`: altura dividida pela largura. `right`: onde o objeto acaba, sem a sombra. `face`: área livre para texto. */
type Prop = { tall: number; right: number; face?: readonly [number, number, number, number] };
export const PROPS = {
  outdoor: { tall: 1.245, right: 1, face: [0.048, 0.1, 0.952, 0.452] },
  cartola: { tall: 0.614, right: 0.843 },
  "cartola-frente": { tall: 0.614, right: 0.843 },
  varinha: { tall: 0.081, right: 1 },
  maquina: { tall: 1.024, right: 0.877, face: [0.222, 0, 0.7, 0.56] },
  monitor: { tall: 0.718, right: 0.753, face: [0.098, 0.108, 0.668, 0.69] },
  balde: { tall: 1.048, right: 0.869 },
  "balde-cheio": { tall: 1.032, right: 0.752 },
  latas: { tall: 0.283, right: 1 },
  "latas-firme": { tall: 0.17, right: 1 },
  anzol: { tall: 3.584, right: 1 },
  pedra: { tall: 0.841, right: 0.877 },
  pedras: { tall: 0.33, right: 0.97 },
  domino: { tall: 0.4, right: 0.82 },
  regador: { tall: 0.6, right: 0.87 },
} as const satisfies Record<string, Prop>;
export type PropId = keyof typeof PROPS;
export const propSrc = (id: PropId) => `/studio-resources/metaforas/${id}.webp`;
const piece = (id: PropId, x: number, y: number, w: number, o: Partial<CanvasImageEl> = {}): CanvasImageEl =>
  imageEl("decor", propSrc(id), { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(w * PROPS[id].tall) }, { fit: "contain", ...o });
/** Peça pelo pé e pelo centro do objeto, sem contar a sombra. */
const stand = (id: PropId, cx: number, bottom: number, w: number, o: Partial<CanvasImageEl> = {}) => {
  const full = w / PROPS[id].right;
  return piece(id, cx - w / 2, bottom - full * PROPS[id].tall, full, o);
};
/** Área livre da peça, em px da página, com respiro. */
export const faceOf = (id: "outdoor" | "maquina" | "monitor", el: Frame, pad = 0): Frame => {
  const [l, t, r, b] = PROPS[id].face;
  return { x: Math.round(el.x + el.w * l + pad), y: Math.round(el.y + el.h * t + pad), w: Math.round(el.w * (r - l) - 2 * pad), h: Math.round(el.h * (b - t) - 2 * pad) };
};
const object = (id: string, cx: number, bottom: number, size: number, rotation = 0): CanvasElement =>
  shapeEl("decor", "object-photo", { x: Math.round(cx - size / 2), y: Math.round(bottom - size), w: Math.round(size), h: Math.round(size) }, "accent", { glyph: id, rotation });
const scrawl = (id: DoodleId, x: number, y: number, w: number, color: CanvasColor, o: DoodleLook = {}) => doodle(id, { x, y, w }, color, { tip: "pincel", strokeWidth: 12, ...o });
/** Forma cheia com quinas: a pessoa arrasta cada ponto. */
const form = (pts: ReadonlyArray<readonly [number, number]>, fill: CanvasColor): CanvasPathEl => {
  const el = freeLine([pts], fill, { strokeWidth: 0, tip: undefined });
  const join = { closed: true, sharp: true };
  return { ...el, ...join, d: strokesD([pts.map(([x, y]) => ({ x: ((x - el.x) / el.w) * 1000, y: ((y - el.y) / el.h) * 1000 }))], join), fill };
};

/* ------------------------------------------------------------------ frase */

type Shout = { max?: number; lines?: number; color?: CanvasColor; tag?: CanvasColor; every?: boolean; align?: CanvasTextEl["align"] };
/** Linha dentro de uma etiqueta inclinada, na mesma altura em que estava. */
function tagged(l: CanvasTextEl, box: Frame, fill: CanvasColor, i: number, push: number): CanvasTextEl {
  const em = inkWidth(l) / l.size;
  const size = Math.floor(Math.min(l.size, box.w / (em + 0.5)));
  const { top, base } = inkSpan(l);
  const mid = (top + base) / 2 + push, h = Math.round(size * 1.24), w = Math.ceil(size * (em + 0.5));
  const free = box.w - w;
  const x = l.align === "center" ? box.x + free / 2 : box.x + (i % 2 ? Math.min(free, size * 0.3) : 0);
  return { ...l, x: Math.round(x), y: Math.round(mid - h / 2), w, h, size, variant: "tags", fill, color: "contrast", rotation: i % 2 ? 1.5 : -1.2, align: "left" };
}
/** Título com a última linha (ou todas) em etiqueta. */
function shout(c: SlideContent, box: Frame, o: Shout = {}): { lines: CanvasTextEl[]; end: number } {
  const { tag, every, color = "contrast", ...rest } = o;
  // A etiqueta ocupa mais que a letra: a frase é medida numa caixa um pouco menor.
  const t = title(c, { ...box, h: box.h * (every ? 0.7 : 0.84), w: every ? box.w * 0.92 : box.w }, { max: 150, lines: 4, color, accent: color, align: "left", ...rest });
  if (!tag) return t;
  const n = t.lines.length, gap = every ? 0.36 : 0.32;
  const lines = t.lines.map((l, i) => {
    const push = every ? (i + 0.5) * gap * l.size : gap * l.size;
    return every || (i === n - 1 && n > 1) ? tagged(l, box, every && i % 2 ? "surface" : tag, every ? i : 0, push) : l;
  });
  const last = lines.at(-1)!;
  return { lines, end: last.variant === "tags" ? last.y + last.h : t.end };
}
/** Recado escrito à mão, com a altura que ele ocupa. */
function scribble(c: SlideContent, role: CanvasTextEl["role"], text: string, box: { x: number; y: number; w: number; h?: number }, o: Partial<CanvasTextEl> = {}): CanvasTextEl {
  const lineHeight = o.lineHeight ?? 1.14;
  const tall = (size: number) => {
    const per = Math.max(6, Math.floor(box.w / (size * 0.5)));
    let rows = 1, cur = 0;
    for (const word of text.split(/\s+/)) { if (cur && cur + 1 + word.length > per) { rows++; cur = word.length; } else cur += (cur ? 1 : 0) + word.length; }
    return Math.ceil(rows * size * lineHeight + 14);
  };
  let size = o.size ?? 56;
  while (box.h && size > 24 && tall(size) > box.h) size -= 2;
  return { ...read(c, role, text, box, { size, lineHeight, ...o }), font: "hand", size, h: tall(size), w: box.w };
}

/* ------------------------------------------------------------------ as histórias */

type Tale = {
  id: string; label: string; hint: string;
  /** Peça do começo e do fim da história. */ from: PropId; to: PropId;
  /** Largura do objeto na capa. */ w: number;
};
const TALES: readonly Tale[] = [
  { id: "outdoor", label: "Outdoor", hint: "A frase escrita no painel de um outdoor", from: "outdoor", to: "outdoor", w: 1000 },
  { id: "cartola", label: "Cartola", hint: "Uma cartola vazia e, no fim, o objeto do nicho saindo dela", from: "cartola", to: "cartola", w: 800 },
  { id: "maquina", label: "Máquina de escrever", hint: "A frase na folha de uma máquina de escrever", from: "maquina", to: "maquina", w: 900 },
  { id: "monitor", label: "Tela antiga", hint: "A frase na tela de um monitor de tubo, com barra de busca", from: "monitor", to: "monitor", w: 980 },
  { id: "balde", label: "Balde furado", hint: "Um balde que vaza e, no fim, cheio até a boca", from: "balde", to: "balde-cheio", w: 620 },
  { id: "latas", label: "Latas com barbante", hint: "Telefone de lata com o fio frouxo e depois esticado", from: "latas", to: "latas-firme", w: 940 },
  { id: "anzol", label: "Anzol", hint: "Um anzol vazio e, no fim, com o objeto do nicho preso", from: "anzol", to: "anzol", w: 260 },
  { id: "pedra", label: "Pedra", hint: "Uma pedra enorme que vira pedaços", from: "pedra", to: "pedras", w: 720 },
];
const SURFACE = new Set(["outdoor", "maquina", "monitor"]);

/** Cartola com o objeto do nicho saindo: ele fica entre as duas metades do chapéu. */
function hat(c: SlideContent, cx: number, bottom: number, w: number, full: boolean): CanvasElement[] {
  const back = stand("cartola", cx, bottom, w);
  const ox = back.x + back.w * 0.424, oy = back.y + back.h * 0.2;
  if (!full) return [back, piece("varinha", ox - 60, back.y - w * 0.2, w * 0.86, { rotation: -38 })];
  const size = w * 0.5;
  return [back, object(nth(c), ox, oy + size * 0.2, size, -6), stand("cartola-frente", cx, bottom, w)];
}
/** Anzol pendurado no alto da página. */
function hook(c: SlideContent, cx: number, bottom: number, w: number, full: boolean): CanvasElement[] {
  const el = stand("anzol", cx, bottom, w);
  const size = w * 1.36;
  const line = rect({ x: el.x + el.w * 0.115, y: -10, w: Math.max(3, Math.round(el.w * 0.014)), h: Math.ceil(el.y + 14) }, "#DDDDDD", { radius: 0 });
  return [line, ...(full ? [object(nth(c), el.x + el.w * 0.72, el.y + el.h + size * 0.55, size, 8)] : []), el];
}
/** O objeto da história apoiado no pé da caixa. */
function hero(c: SlideContent, tale: Tale, cx: number, bottom: number, w: number, end: boolean): CanvasElement[] {
  if (tale.id === "cartola") return hat(c, cx, bottom, w, end);
  if (tale.id === "anzol") return hook(c, cx, bottom, w, end);
  return [stand(end ? tale.to : tale.from, cx, bottom, w)];
}

/* ------------------------------------------------------------------ páginas */

const ASIDE: Partial<Record<string, DoodleId>> = { cartola: "raios", balde: "nuvem", latas: "raiosLado", anzol: "espiral", pedra: "xis" };

/** Título no alto e o objeto grande embaixo, saindo um pouco da página. */
function poster(c: SlideContent, ctx: LayoutCtx, tale: Tale) {
  const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05, cta = c.kind === "cta";
  const bg: CanvasColor = cta ? "accentSoft" : "accent", tag: CanvasColor = cta ? "accent" : "accentSoft";
  const w = ctx.W - 2 * M, top = head(ctx), bottom = foot(ctx);
  if (tale.id === "anzol") {
    // O anzol desce do alto, à direita; a frase fica à esquerda dele.
    const tw = 600, size = square ? 200 : story ? 330 : 270, low = story ? ctx.H * 0.72 : ctx.H * (square ? 0.74 : 0.7);
    const t = shout(c, { x: M, y: top, w: tw, h: (bottom - top) * (cta ? 0.5 : 0.62) }, { tag, lines: 5, max: 138 });
    const s = closing(c, { x: M, y: t.end + 46, w: 520, h: bottom - t.end - 46 }, { size: 42, pill: "primary" });
    return page(bg, [...hook(c, ctx.W - M - (cta ? 150 : 110), low, size, cta), ...t.lines, ...s.els, ...sign(ctx)]);
  }
  const t = shout(c, { x: M, y: top, w, h: (bottom - top) * (cta ? 0.3 : square ? 0.36 : 0.4) }, { tag, lines: story ? 4 : 3, max: story ? 168 : 158 });
  const s = cta ? closing(c, { x: M, y: t.end + 34, w: w - 40, h: 260 }, { size: 41, pill: "primary" }) : null;
  const from = s ? s.end + 30 : t.end + 30, low = ctx.H - (story ? 330 : 150);
  const prop = PROPS[cta ? tale.to : tale.from];
  const wide = Math.min(tale.w * (story ? 1.08 : 1), ((low - from) / prop.tall) * prop.right * (tale.id === "cartola" ? (cta ? 0.8 : 0.84) : 0.98));
  const flat = prop.tall < 0.4;
  const cx = tale.id === "latas" ? ctx.W / 2 : cta || flat ? ctx.W / 2 : ctx.W * 0.58;
  const art = hero(c, tale, cx, flat ? from + (low - from) * (cta ? 0.6 : 0.46) + (wide * prop.tall) / 2 : low, wide, cta);
  const u = !cta ? under(c) : null;
  const note = u ? scribble(c, u.role, u.text, { x: M, y: 0, w: flat ? 620 : 330, h: flat ? 150 : bottom - from - 50 }, { size: 58, color: "contrast" }) : null;
  const ny = flat ? Math.min(low + 20, bottom + 20) - (note?.h ?? 0) : from + (square ? 6 : 34);
  const mark = ASIDE[tale.id];
  return page(bg, [
    ...(mark && !cta && !flat ? [scrawl(mark, M + 10, ny + (note?.h ?? 0) + 30, 150, tag, { strokeWidth: 15 })] : []),
    ...art, ...t.lines, ...(s?.els ?? []), ...(note ? [{ ...note, y: Math.round(ny) }] : []), ...sign(ctx),
  ]);
}

/** A frase escrita na própria peça: painel, folha ou tela. */
function written(c: SlideContent, ctx: LayoutCtx, tale: Tale) {
  const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05, cta = c.kind === "cta";
  const bg: CanvasColor = cta ? "accentSoft" : "accent", tag: CanvasColor = cta ? "accent" : "accentSoft";
  const top = head(ctx), bottom = foot(ctx), w = ctx.W - 2 * M;
  const id = tale.id as "outdoor" | "maquina" | "monitor";
  if (id === "outdoor") {
    const el = piece("outdoor", 24, story ? 300 : square ? 64 : 120, ctx.W - 48);
    const f = faceOf(id, el, 44), y = el.y + el.h * 0.51 + (square ? 34 : 52);
    const t = shout(c, f, { lines: 3, tag, max: 168, color: "#141214" });
    const s = closing(c, { x: 0, y, w: 420, h: bottom - y }, { size: square ? 38 : 42, pill: "primary" });
    // O texto de apoio fica dos lados do poste: a coluna da direita é dele.
    return page(bg, [
      ...(el.y + el.h < ctx.H ? [rect({ x: Math.round(el.x + el.w * 0.4635), y: Math.round(el.y + el.h * 0.9), w: Math.round(el.w * 0.071), h: Math.ceil(ctx.H - el.y - el.h * 0.9) }, "#141214", { radius: 0 })] : []), el, sheet(faceOf(id, el, 6), "#F1F1EE"), ...t.lines,
      ...s.els.map(e => ({ ...e, x: ctx.W / 2 + 74 })), scrawl("setaCurva", M + 40, y + 60, 230, tag, { flipX: false, strokeWidth: 15, rotation: -160 }), ...sign(ctx),
    ]);
  }
  if (id === "maquina") {
    // Só a folha sobe: a máquina é cortada pelo pé da página.
    const mw = story ? 1240 : square ? 1000 : 1160, el = piece("maquina", ctx.W / 2 - mw * 0.46, story ? 430 : square ? 70 : 100, mw);
    const f = faceOf(id, el, 34);
    const u = under(c), low = f.y + f.h - 26;
    const t = shout(c, { ...f, y: f.y + 24, h: f.h * (cta ? 0.42 : u ? 0.56 : 0.8) }, { lines: 5, max: 112, color: "#141214", tag });
    const s = u && !cta ? read(c, u.role, u.text, { x: f.x, y: t.end + 30, w: f.w, h: low - t.end - 30 }, { size: 38, color: "#141214" }) : null;
    // No fim, texto e botão também ficam na folha.
    const go = cta ? closing(c, { x: f.x, y: t.end + 26, w: f.w, h: low - t.end - 26 }, { size: 35, color: "#141214", pill: "primary" }).els : [];
    return page(bg, [
      scrawl("espiral", 40, el.y + mw * 0.2, 170, tag, { strokeWidth: 15 }), scrawl("raiosLado", ctx.W - 190, el.y + mw * 0.12, 130, tag, { strokeWidth: 15 }),
      el, sheet({ x: f.x - 20, y: f.y - 20, w: f.w + 40, h: f.h + 20 }, "#F3F3F1"), ...t.lines, ...(s ? [s] : []),
      ...go,
    ]);
  }
  const mw = (story ? 940 : cta ? 780 : 900) / PROPS.monitor.right, el = piece("monitor", ctx.W / 2 - (mw * PROPS.monitor.right) / 2, story ? 560 : square || cta ? 110 : 158, mw);
  const f = faceOf(id, el, 40);
  const bar = { x: f.x, y: f.y, w: f.w, h: 64 };
  const t = shout(c, { x: f.x, y: bar.y + 104, w: f.w, h: f.h - 110 }, { lines: 3, max: 140, color: "#FFFFFF", tag });
  const y = el.y + el.h + (square ? 10 : 34);
  const s = cta || square ? closing(c, { x: M, y, w: w - 60, h: bottom - y }, { size: 41, pill: "primary" }) : null;
  const u = !s ? under(c) : null;
  return page(bg, [
    ...(square || cta ? [] : [scrawl("sublinhadoDuplo", M, el.y - 98, 260, tag, { strokeWidth: 15 })]),
    el, sheet(faceOf(id, el, 16), "#1B1B1E"), shapeEl("decor", "search-pill", bar, "surface", { glyph: "digite a sua dúvida" }), ...t.lines,
    ...(s ? s.els : u ? [scribble(c, u.role, u.text, { x: M, y, w: w - 160, h: bottom - y + 30 }, { size: 62 })] : []), ...sign(ctx),
  ]);
}

/** O objeto cortado pela borda e o passo ao lado. */
function step(c: SlideContent, ctx: LayoutCtx, id: PropId) {
  const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05, top = head(ctx), bottom = foot(ctx), w = ctx.W - 2 * M;
  const hung = PROPS[id].tall > 2;
  const t = shout(c, { x: M, y: top, w: hung ? 600 : w, h: (bottom - top) * (hung ? 0.4 : 0.3) }, { lines: hung ? 4 : 3, tag: "accent", max: 136 });
  const s = closing(c, { x: M, y: t.end + 40, w: hung ? 560 : w - 40, h: 280 }, { size: 43, pill: "accentSoft" });
  const p = PROPS[id], from = s.end + 40, band = ctx.H - from;
  if (hung) {
    const y = Math.round(ctx.H * 0.68);
    return page("background", [rect({ x: 0, y, w: ctx.W, h: ctx.H - y }, "accent", { radius: 0 }), ...hook(c, ctx.W - M - 120, ctx.H * (story ? 0.78 : 0.86), square ? 250 : 320, false), ...t.lines, ...s.els, ...sign(ctx).slice(0, 1)]);
  }
  const flat = p.tall < 0.4;
  const full = Math.max(flat ? 1180 : 760, Math.min(1240, band / p.tall / 0.86));
  // Peça baixa atravessa a página; peça alta sai pelo canto de baixo.
  const x = flat ? (ctx.W - full) / 2 : ctx.W - full * p.right * (square ? 0.98 : 0.94);
  const y = flat ? from + (band - full * p.tall) * 0.42 : Math.max(from, ctx.H - full * p.tall * (story ? 1.12 : 0.94));
  const el = piece(id, x, y, full);
  // Painel, folha e tela nunca ficam vazios: levam uma frase curta, que a pessoa troca.
  const face = id === "outdoor" || id === "maquina" || id === "monitor" ? faceOf(id, el, 36) : null;
  const note = (text: string, at: Partial<CanvasTextEl>, box = face!): CanvasTextEl => ({ ...t.lines[0]!, id: `${t.lines[0]!.id}-peca`, role: "decor", part: undefined, text, variant: "plain", rotation: 0, color: "#141214", ...box, ...at });
  const written: CanvasElement[] = !face ? []
    : id === "outdoor" ? [note("Sua frase\naqui", { size: 124, h: 260, lineHeight: 1.05 })]
    : id === "maquina" ? [note("Comece\npor aqui", { size: 74, y: face.y + 40, h: 170, lineHeight: 1.1 })]
    : [shapeEl("decor", "search-pill", { ...face, h: 78 }, "surface", { glyph: "o seu nome aqui" }),
        ...[0.62, 0.86, 0.44].flatMap((k, i) => [rect({ x: face.x, y: face.y + 124 + i * 104, w: Math.round(face.w * k), h: 26 }, i ? "accentSoft" : "accent", { radius: 13 }), rect({ x: face.x, y: face.y + 164 + i * 104, w: Math.round(face.w * (k - 0.16)), h: 16 }, "#6A6A72", { radius: 8 })])];
  return page("background", [rect({ x: 0, y: Math.round(from + band * (flat ? 0.34 : 0.4)), w: ctx.W, h: Math.ceil(ctx.H - from - band * (flat ? 0.34 : 0.4)) }, "accent", { radius: 0 }), el, ...written, ...t.lines, ...s.els, ...sign(ctx).slice(0, 1)]);
}

/** Pasta com aba: cor cheia, com pontos que se arrastam. */
const folder = (y: number, h: number, tabX: number, fill: CanvasColor, W: number): CanvasPathEl =>
  form([[-20, y + 74], [tabX - 40, y + 74], [tabX, y], [tabX + 330, y], [tabX + 370, y + 74], [W + 20, y + 74], [W + 20, y + h], [-20, y + h]], fill);

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function metaforaLayouts(): LayoutDef[] {
  return [
    ...TALES.map((t): LayoutDef => ({ id: `mtf-${t.id}`, family: "metafora", label: t.label, hint: t.hint, kinds: ["cover", "cta", "quote", "free"], build: (c, ctx) => (SURFACE.has(t.id) ? written(c, ctx, t) : poster(c, ctx, t)) })),
    ...([...TALES.map(t => t.from), "domino", "regador", "balde-cheio", "latas-firme", "pedras"] as PropId[]).map((id): LayoutDef => ({
      id: `mtf-passo-${id}`, family: "metafora", label: `Passo: ${id.replace("-", " ")}`, hint: "Título com etiqueta, texto e o objeto cortado pela borda da página", kinds: ["step", "image", "free"], build: (c, ctx) => step(c, ctx, id),
    })),
    {
      id: "mtf-fala", family: "metafora", label: "Só etiquetas", hint: "Frase inteira em etiquetas inclinadas sobre preto, com um rabisco", kinds: ["step", "quote", "cover", "free"],
      build: (c, ctx) => {
        const top = head(ctx), bottom = foot(ctx), w = ctx.W - 2 * M;
        const last = closing(c, { x: M, y: bottom + 6, w: w - 60, h: 300 }, { up: true, size: 46, color: "contrast", pill: "accentSoft" });
        const t = shout(c, { x: M, y: top + 10, w, h: last.top - top - 210 }, { every: true, tag: "accent", lines: 4, max: 178 });
        const gap = last.top - t.end;
        // O rabisco muda com a frase, para as páginas não repetirem o mesmo.
        const [id, dw, h] = ([["nuvem", 560, 110], ["espiral", 190, 180], ["raios", 210, 170], ["sublinhadoDuplo", 520, 90]] as const)[t.lines.reduce((n, l) => n + l.text.length, 0) % 4]!;
        return page("primary", [...t.lines, ...(gap > 150 ? [scrawl(id, M + 20, t.end + gap / 2 - h / 2, dw, "accentSoft", { strokeWidth: 18, h })] : []), ...last.els, ...sign(ctx)]);
      },
    },
    {
      id: "mtf-pastas", family: "metafora", label: "Pastas", hint: "Um item em cada pasta com aba; as pastas são formas editáveis", kinds: ["checklist", "free"],
      build: (c, ctx) => {
        const top = head(ctx), w = ctx.W - 2 * M;
        const rows = rowsOf(c, 5), n = Math.max(1, rows.length);
        const t = shout(c, { x: M, y: top, w, h: (ctx.H - top) * 0.2 }, { lines: 2, max: 128, color: "contrast" });
        const from = t.end + 56, end = ctx.H, stepY = (end - from - (isStory(ctx) ? 250 : 40)) / n;
        const fills: CanvasColor[] = ["accent", "surface", "accentSoft", "primary", "accent"];
        return page("background", [
          ...t.lines,
          ...rows.flatMap((r, i): CanvasElement[] => {
            const y = from + i * stepY, tab = [M - 30, 372, 610, 240, 480][i % 5]!;
            const fill = i && i === n - 1 ? "primary" : fills[i % 5]!;
            const text = r.label ? `${r.label.text}: ${r.text}` : r.text;
            const el = read(c, r.role, text, { x: M, y: 0, w: w - 20, h: stepY - 100 }, { size: 44, weight: 600, part: r.part, lineHeight: 1.2 });
            const num = scribble(c, "decor", String(i + 1), { x: tab + 24, y: Math.round(y + 8), w: 280 }, { size: 58 });
            return [folder(Math.round(y), Math.round(end - y + 30), tab, fill, ctx.W), num, { ...el, y: Math.round(y + 74 + Math.max(14, (Math.min(stepY, 210) - 74 - el.h) / 2 + 6)) }];
          }),
        ]);
      },
    },
    ...TALES.map((t): LayoutDef => ({
      id: `mtf-${t.id}-dois`, family: "metafora", label: `${t.label}: antes e depois`, hint: "O mesmo objeto nos dois estados, um em cima do outro", kinds: ["before_after"],
      build: (c, ctx) => {
        const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05, top = head(ctx);
        const h1 = shout(c, { x: M, y: top - (square ? 30 : 0), w: ctx.W - 2 * M, h: square ? 130 : 220 }, { lines: 2, max: 112 });
        const from = h1.end + 48, half = (ctx.H - from) / 2, rows = rowsOf(c, 2), els: CanvasElement[] = [];
        rows.forEach((r, i) => {
          const y = Math.round(from + i * half), fill: CanvasColor = i ? "accentSoft" : "accent", id = i ? t.to : t.from, p = PROPS[id];
          els.push(rect({ x: 0, y, w: ctx.W, h: Math.ceil(half) }, fill, { radius: 0 }));
          const textW = p.tall < 0.4 ? 390 : 480, low = y + half - (i ? (story ? 300 : 130) : 50);
          const label = r.label ? { ...read(c, r.label.role, r.label.text, { x: M, y: 0, w: textW, h: 80 }, { size: 52, weight: 800 }), variant: "tags" as const, fill: "primary" as const, color: "contrast" as const, w: textW, h: 80, rotation: -1.5 } : null;
          const body = read(c, r.role, r.text, { x: M, y: 0, w: textW, h: half - 160 }, { size: 41, part: r.part });
          const y0 = y + Math.max(40, (low - y - body.h - (label ? 104 : 0)) / 2);
          const room = low - y - 40, w = Math.min(p.tall < 0.4 ? 430 : 400, (room / p.tall) * p.right * (t.id === "cartola" ? 0.7 : 1));
          els.push(...hero(c, t, ctx.W - 70 - w / 2 - (p.tall < 0.4 ? 0 : 40), p.tall < 0.4 ? y + (low - y) / 2 + (w * p.tall) / 2 + 20 : low + 16, w, i === 1));
          if (t.id === "outdoor") {
            // O mesmo painel, cheio de recados e depois com um só.
            const board = els.at(-1)! as CanvasImageEl, f = faceOf("outdoor", board, 10);
            const words = i ? "Pão quente\nàs 17h" : "Tudo, sempre, para todo mundo! Promoção, novidade, horário, endereço, telefone, site, dicas, parceria, sorteio, frete, vaga, agenda e muito mais";
            els.push(i
              ? { ...h1.lines[0]!, id: `${h1.lines[0]!.id}-painel`, role: "decor", part: undefined, text: words, variant: "plain", rotation: 0, color: "#141214", ...f, size: 54, lineHeight: 1.05 }
              : { ...read(c, "decor", words, f, { size: 21, weight: 600, lineHeight: 1.18, color: "#141214" }), ...f });
          }
          if (label) els.push({ ...label, y: Math.round(y0) });
          els.push({ ...body, y: Math.round(y0 + (label ? 104 : 0)) });
        });
        return page("background", [...els, ...h1.lines, ...sign(ctx)]);
      },
    })),
  ];
}

/* ------------------------------------------------------------------ peças prontas do editor */

/** Peça com texto por cima, num grupo só: move junto e cada parte continua editável. */
export type PropSet = "outdoor" | "monitor" | "maquina" | "pastas";
export function propSet(id: PropSet, W: number, H: number): CanvasElement[] {
  const groupId = `g-${id}-${Math.random().toString(36).slice(2, 9)}`;
  const say = (text: string, box: Frame, o: Partial<CanvasTextEl> = {}) =>
    textEl("free", text, box, { font: "display", weight: 400, size: 96, lineHeight: 1.08, color: "#141214", ...o });
  const free = (els: CanvasElement[]) => els.map(e => ({ ...e, role: "free" as const, groupId }) as CanvasElement);
  if (id === "pastas") {
    const w = 820, h = 150, x = (W - w) / 2, y = (H - h * 3 - 74) / 2;
    const tab = [40, 280, 520];
    return free((["accent", "surface", "accentSoft"] as const).flatMap((fill, i) => {
      const t = y + i * h, a = x + tab[i]!;
      return [
        form([[x, t + 60], [a - 30, t + 60], [a, t], [a + 200, t], [a + 230, t + 60], [x + w, t + 60], [x + w, t + h + 74], [x, t + h + 74]], fill),
        say(["Primeira pasta", "Segunda pasta", "Terceira pasta"][i]!, { x: x + 40, y: t + 82, w: w - 80, h: 60 }, { font: "sans", weight: 700, size: 42, color: "contrast" }),
      ];
    }));
  }
  const w = id === "outdoor" ? 700 : id === "monitor" ? 860 : 760;
  const el = piece(id, (W - w * (id === "outdoor" ? 1 : PROPS[id].right)) / 2, (H - w * PROPS[id].tall) / 2, w), f = faceOf(id, el, 28);
  if (id === "outdoor") return free([el, say("Sua frase\naqui", f, { size: 104 })]);
  if (id === "maquina") return free([el, say("Era uma vez\num bom texto", { ...f, y: f.y + 40, h: 160 }, { size: 52, font: "mono", weight: 700, lineHeight: 1.2 })]);
  return free([el, shapeEl("free", "search-pill", { ...f, h: 64 }, "surface", { glyph: "o que seu cliente digita" }), say("Sua resposta\naqui", { ...f, y: f.y + 100, h: 200 }, { size: 76, color: "#FFFFFF" })]);
}
