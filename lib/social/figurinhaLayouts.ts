import {
  imageEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { cutSrc } from "./cutouts";
import { doodle, type DoodleId } from "./doodles";
import { rowsOf, under } from "./ensaioLayouts";
import { closing, foot, head, nth, page, read, setOf, tight as measured } from "./entreLayouts";
import { title } from "./ideiaLayouts";
import { illo, illoElements, ILLOS, type IlloId, type IlloLook } from "./illustrations";
import { inkSpan, inkWidth, isCta, isStory, M, rect, sign } from "./recorte";

/**
 * Figurinha: cor chapada, pessoa recortada com contorno e a frase colada por cima como adesivo, uma linha
 * em etiqueta. O contorno da letra e o da foto têm cor e espessura ajustáveis; estouros, ícones e objetos
 * são ilustrações com pontos e cores editáveis.
 */

const INK = "#141214";
const objectSrc = (id: string) => `/studio-resources/objetos/${id}.webp`;

/* ------------------------------------------------------------------ a pessoa */

/** `r`: largura dividida pela altura. `side`: lado da página em que a foto encosta, por ter a borda reta ali. `head`: centro e largura do rosto. */
type Figure = { r: number; side: "l" | "r"; head: readonly [x: number, y: number, w: number]; /** Corpo inteiro: não é cortada no pé. */ whole?: true; /** Parte de baixo da foto que fica fora da página. */ skip?: number; /** Largura máxima, para sobrar coluna de texto. */ wide?: number };
const FIGURES: Record<string, Figure> = {
  "livro-rosa": { r: 822 / 1250, side: "r", head: [0.47, 0.22, 0.6] },
  oculos: { r: 763 / 1250, side: "r", head: [0.47, 0.17, 0.42], skip: 0.37 },
  melancia: { r: 990 / 1250, side: "l", head: [0.52, 0.32, 0.6], wide: 610 },
  piscada: { r: 732 / 1250, side: "r", head: [0.44, 0.27, 0.62] },
  careta: { r: 841 / 1250, side: "r", head: [0.38, 0.32, 0.7] },
  jornal: { r: 1000 / 1243, side: "r", head: [0.34, 0.24, 0.5], wide: 610 },
  "poltrona-festa": { r: 623 / 1250, side: "r", head: [0.27, 0.11, 0.34], whole: true },
  noiva: { r: 938 / 1250, side: "r", head: [0.4, 0.26, 0.62] },
};
const ANY: Figure = { r: 0.75, side: "r", head: [0.5, 0.25, 0.6] };
const figureOf = (src: string) => FIGURES[/recortes\/([\w-]+)\.webp$/.exec(src)?.[1] ?? ""] ?? ANY;
const BLEED = 26;

/** A pessoa do pé da página até `top`, encostada no lado dela, com contorno de adesivo. */
function person(c: SlideContent, ctx: LayoutCtx, top: number, rim: CanvasColor, o: { max?: number; bottom?: number } = {}): { img: CanvasImageEl; f: Figure; hx: number; hy: number; hw: number; inner: number } {
  const src = cutSrc(c), f = figureOf(src);
  const low = f.whole ? (o.bottom ?? ctx.H - 60) : (o.bottom ?? ctx.H) + BLEED;
  const seen = 1 - (f.skip ?? 0), w = Math.round(Math.min(o.max ?? 760, isStory(ctx) ? 9999 : f.wide ?? 9999, ((low - top) * f.r) / seen)), h = Math.round(w / f.r);
  const x = f.whole ? ctx.W - w - 56 : f.side === "r" ? ctx.W - w + BLEED : -BLEED;
  const img = imageEl("image", src, { x, y: Math.round(low - h * seen), w, h }, { fit: "contain", focusY: 100, cutline: 13, borderColor: rim });
  return { img, f, hx: x + f.head[0] * w, hy: img.y + f.head[1] * h, hw: f.head[2] * w, inner: f.side === "r" ? x : x + w };
}

/* ------------------------------------------------------------------ a frase colada */

type Stick = { max?: number; lines?: number; tag?: CanvasColor; align?: "left" | "center" | "right"; flat?: boolean; ratio?: number };
const STEP = [0, 0.62, 0.2, 0.8, 0.1];
/** Título em adesivos, um por linha: cada linha tem o seu lugar e a última pode ir numa etiqueta inclinada. */
function stick(c: SlideContent, box: Frame, o: Stick = {}): { lines: CanvasTextEl[]; end: number } {
  const { max = 150, lines: most = 4, tag, align = "left", ratio = 1.35 } = o;
  const t = title(c, { x: 0, y: box.y + 8, w: box.w * 0.94, h: box.h * 0.8 }, { max, lines: most, ratio, color: "primary", accent: "primary", align: "left" });
  const n = t.lines.length;
  let push = 0;
  const lines = t.lines.map((l, i): CanvasTextEl => {
    const { top, base } = inkSpan(l);
    // Linha de cima com perna (p, g, ç) pede mais espaço.
    if (i) push += l.size * (/[gjpqyç,;]/.test(t.lines[i - 1]!.text) ? 0.21 : 0.13);
    const labeled = Boolean(tag) && n > 1 && i === n - 1;
    const ink = inkWidth(l);
    if (!labeled) {
      const free = Math.max(0, box.w - ink - 12);
      const x = align === "center" ? box.x + free / 2 : align === "right" ? box.x + free - Math.min(free, STEP[i]! * l.size * 0.8) : box.x + Math.min(free, STEP[i]! * l.size * 0.8);
      return { ...l, x: Math.round(x), y: Math.round(l.y + push), w: Math.ceil(ink + 14), variant: "contour", fill: "surface", rim: 7.5, rimFlat: true, align: "left" };
    }
    push += l.size * 0.16;
    const size = Math.floor(Math.min(l.size * 0.92, box.w / (ink / l.size + 0.5)));
    const w = Math.ceil(size * (ink / l.size + 0.5)), h = Math.round(size * 1.26), free = Math.max(0, box.w - w);
    const x = align === "center" ? box.x + free / 2 : align === "right" ? box.x + free : box.x + Math.min(free, size * 0.5);
    return { ...l, x: Math.round(x), y: Math.round((top + base) / 2 + push - h / 2), w, h, size, variant: "tags", fill: tag, color: "contrast", rotation: i % 2 ? -2.5 : 2, align: "left" };
  });
  const last = lines.at(-1)!;
  return { lines, end: last.variant === "tags" ? last.y + last.h + 8 : Math.round(t.end + push + last.size * 0.08) };
}

/* ------------------------------------------------------------------ peças coladas */

/** O desenho de cada história, repetido nas páginas de dentro. */
const PIECES: Record<string, readonly [IlloId, IlloId]> = {
  "livro-rosa": ["olho", "sorriso"], oculos: ["escuros", "boca"], melancia: ["cereja", "sorriso"], piscada: ["celular", "boca"],
  careta: ["megafone", "raio"], jornal: ["barras", "megafone"], "poltrona-festa": ["copo", "escuros"], noiva: ["lacinho", "cereja"],
};
const pieces = (c: SlideContent) => PIECES[/recortes\/([\w-]+)\.webp$/.exec(cutSrc(c))?.[1] ?? ""] ?? ["sorriso", "cereja"];
/** Ilustração pelo centro, cabendo numa caixa quadrada. */
const at = (id: IlloId, cx: number, cy: number, size: number, o: IlloLook & { main?: CanvasColor; soft?: CanvasColor } = {}) => {
  const { main = "accent", soft = "surface", ...look } = o, w = Math.min(size, size / ILLOS[id].tall);
  return illoElements(id, { x: cx - w / 2, y: cy - (w * ILLOS[id].tall) / 2, w }, { colors: { main, soft, ink: INK, light: "#FFFFFF" }, bold: Math.max(0.8, Math.min(1.6, 360 / w)), ...look });
};
const line = (id: DoodleId, x: number, y: number, w: number, color: CanvasColor = "contrast", rotation = 0) => doodle(id, { x, y, w }, color, { tip: "caneta", strokeWidth: 6, rotation });
/** Objeto do nicho como figurinha, com contorno na cor pedida. */
const thing = (id: string, cx: number, cy: number, size: number, rim: CanvasColor, rotation = 0): CanvasImageEl =>
  imageEl("decor", objectSrc(id), { x: Math.round(cx - size / 2), y: Math.round(cy - size / 2), w: Math.round(size), h: Math.round(size) }, { fit: "contain", cutline: Math.round(Math.max(8, size * 0.028)), borderColor: rim, rotation });
/** Fontes de texto do pacote sem tabela de medidas: largura média da letra. */
const PLAIN: Record<string, number> = { Figtree: 0.47, Jost: 0.465 };
/** Altura real do texto, para ficar no meio do papel. */
function tight(c: SlideContent, el: CanvasTextEl): number {
  const sans = setOf(c).fonts.sans, em = PLAIN[sans?.family ?? ""];
  if (!em) return measured(c, el);
  const size = el.size * (sans!.scale ?? 1);
  return Math.ceil(Math.ceil((el.text.length * em * size) / (el.w * 0.96)) * size * (el.lineHeight ?? 1.36));
}
/** Papel inclinado com texto: os dois giram juntos pelo mesmo centro. */
function slip(c: SlideContent | null, raw: CanvasTextEl, box: { x: number; y: number }, fill: CanvasColor, rotation: number, pad = 34): { els: CanvasElement[]; w: number; h: number } {
  const text = c ? { ...raw, h: Math.min(raw.h, tight(c, raw) + 6) } : raw;
  const w = text.w + pad * 2, h = text.h + pad * 1.7;
  const groupId = "g-recado";
  return {
    els: [
      { ...rect({ x: Math.round(box.x), y: Math.round(box.y), w: Math.round(w), h: Math.round(h) }, fill, { radius: 6 }), rotation, groupId },
      { ...text, x: Math.round(box.x + pad), y: Math.round(box.y + (h - text.h) / 2), rotation, groupId },
    ], w, h,
  };
}
/** Carinha com o @ girando em volta. */
function spin(cx: number, cy: number, d: number, color: CanvasColor, face: IlloId = "sorriso"): CanvasElement[] {
  return [
    ...at(face, cx, cy, d * 0.5, { main: "surface" }),
    textEl("decor", "salve · mande · comente · volte · ", { x: Math.round(cx - d / 2), y: Math.round(cy - d / 2), w: Math.round(d), h: Math.round(d) }, { size: Math.round(d * 0.105), weight: 600, lineHeight: 1, arc: 345, align: "center", color, letterSpacing: 0.04 }),
  ];
}

/* ------------------------------------------------------------------ páginas */

/** Capa: a frase no alto, a pessoa grande no pé e o apoio na coluna livre. */
function cover(c: SlideContent, ctx: LayoutCtx) {
  const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05, cta = isCta(c);
  const bg: CanvasColor = cta ? "accentSoft" : "accent", other: CanvasColor = cta ? "accent" : "accentSoft";
  const top = head(ctx) - (story ? 0 : 16), bottom = foot(ctx), w = ctx.W - 2 * M;
  const t = stick(c, { x: M, y: top, w, h: (bottom - top) * (story ? 0.36 : square ? 0.42 : 0.4) }, { tag: other, max: story ? 176 : 164, lines: story ? 4 : 3 });
  const p = person(c, ctx, t.end - (square ? 40 : 34), other, { max: story ? 860 : square ? 540 : 700, bottom: story ? ctx.H - 230 : undefined });
  if (story) p.img.y += 230, p.hy += 230;
  const right = p.f.side === "r";
  const col = right ? { x: M, w: Math.max(290, p.inner - M - 8) } : { x: Math.min(p.inner + 16, ctx.W - M - 300), w: 0 };
  if (!right) col.w = ctx.W - M - col.x;
  const y = Math.max(t.end + (square ? 40 : 76), square ? 0 : p.img.y + 40);
  const s = closing(c, { x: col.x, y, w: Math.min(col.w, 400), h: (cta ? 330 : 380) }, { size: square ? 35 : 39, color: "contrast", pill: "primary" });
  const free = bottom - s.end;
  // As pontas do estouro param antes da coluna de texto.
  const edge = right ? col.x + Math.min(col.w, 330) : col.x, burst = Math.min(1000, p.hw * 2.5, Math.max(p.hw * 1.5, Math.abs(p.hx - edge) * 2 + 20));
  return page(bg, [
    ...at("estouro", p.hx, p.hy, burst, { main: other, rotation: 8 }),
    ...(free > 190 ? [line(cta ? "raios" : "espiral", col.x + 6, s.end + 44, 118)] : []),
    ...at("brilho", right ? ctx.W - 90 : 92, t.end + 30, 84, { main: "surface" }),
    p.img, ...t.lines, ...s.els, ...sign(ctx).slice(right ? 0 : 1, right ? 1 : 2),
  ]);
}

/** De perto: o rosto toma a página e os recados ficam colados em volta. */
function close(c: SlideContent, ctx: LayoutCtx) {
  const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05, src = cutSrc(c), f = figureOf(src);
  const top = head(ctx) - 10, bottom = foot(ctx), w = ctx.W - 2 * M;
  const t = stick(c, { x: M, y: top, w, h: (bottom - top) * 0.27 }, { tag: "accent", max: 142, lines: 3, align: "center" });
  const face = square ? 400 : story ? 680 : 540, iw = Math.round(face / f.head[2]), ih = Math.round(iw / f.r);
  // O rosto fica no meio; a borda reta da foto nunca aparece dentro da página.
  let x = ctx.W / 2 - f.head[0] * iw;
  if (!f.whole) x = f.side === "r" ? Math.max(x, ctx.W + BLEED - iw) : Math.min(x, -BLEED);
  const y = Math.max(t.end - 20, ctx.H * (square ? 0.6 : story ? 0.55 : 0.56) - f.head[1] * ih);
  const img = imageEl("image", src, { x: Math.round(x), y: Math.round(y), w: iw, h: ih }, { fit: "contain", focusY: 100, cutline: 13, borderColor: "accent" });
  const u = under(c);
  const text = u ? read(c, u.role, u.text, { x: 0, y: 0, w: 560, h: 190 }, { size: 38, weight: 500, lineHeight: 1.3, color: "contrast" }) : null;
  const note = text ? slip(c, text, { x: 0, y: 0 }, "accent", -3) : null;
  const low = story ? bottom + 10 : ctx.H - 64;
  const place = note ? slip(c, text!, { x: f.side === "r" ? 60 : ctx.W - 60 - note.w, y: low - note.h }, "accent", -3) : null;
  const [a] = pieces(c);
  return page("accentSoft", [
    img, ...t.lines, ...(place?.els ?? []),
    ...at(a, f.side === "r" ? ctx.W - 150 : 150, low - (note?.h ?? 0) - 40, 210, { rotation: 10, main: "accent" }),
  ]);
}

/** Como um post no feed: ícones no alto, o objeto do nicho em figurinha e o recado num papel inclinado. */
function feed(c: SlideContent, ctx: LayoutCtx) {
  const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05, top = head(ctx) - 14, bottom = foot(ctx), w = ctx.W - 2 * M;
  const icon = 62, y0 = top + icon / 2;
  const icons = [...at("curtir", M + 32, y0, icon, { main: "accentSoft", bold: 1 }), ...at("comentar", M + 128, y0, icon, { main: "surface", bold: 1 }), ...at("enviar", M + 224, y0 + 2, icon, { main: "surface", bold: 1 }), ...at("salvar", ctx.W - M - 26, y0, icon, { main: "surface", bold: 1 })];
  const t = stick(c, { x: M, y: top + icon + 44, w, h: (bottom - top) * 0.3 }, { tag: "accentSoft", max: 146, lines: 3 });
  const u = under(c);
  const text = u ? read(c, u.role, u.text, { x: 0, y: 0, w: 640, h: 220 }, { size: 39, weight: 500, lineHeight: 1.3, color: "contrast" }) : null;
  const size = text ? slip(c, text, { x: 0, y: 0 }, "surface", 0) : null;
  const note = text ? slip(c, text, { x: M - 10, y: bottom - size!.h + 6 }, "surface", -2) : null;
  const from = t.end + 10, to = note ? bottom - note.h : bottom, room = to - from;
  const d = Math.min(story ? 640 : 560, room * 1.12), cx = ctx.W - M - d * 0.44, cy = from + room / 2 + (square ? 10 : 20);
  return page("accent", [
    ...at("estouro", cx, cy, d * 1.5, { main: "accentSoft", rotation: -6 }), thing(nth(c), cx, cy, d, "surface", 7),
    line("setaCurva", M + 30, cy - 60, 150), ...icons, ...t.lines, ...(note?.els ?? []),
    ...(note ? at("sorriso", M - 10 + note.w - 6, bottom - note.h + 10, 116, { main: "accentSoft", rotation: 12 }) : []), ...sign(ctx),
  ]);
}

/** Cartela: a folha de adesivos com os objetos do nicho e os desenhos da história. */
function sheetPage(c: SlideContent, ctx: LayoutCtx) {
  const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05, top = head(ctx) - 14, bottom = foot(ctx), w = ctx.W - 2 * M;
  const t = stick(c, { x: M, y: top, w, h: (bottom - top) * 0.28 }, { tag: "accent", max: 142, lines: 3 });
  const s = closing(c, { x: M, y: bottom + 8, w: w - 60, h: 170 }, { up: true, size: 40, color: "contrast", pill: "primary" });
  const y = t.end + 40, h = s.top - 44 - y, x = M - 32, W = w + 64;
  const [a, b] = pieces(c), rows = h > 800 ? 3 : h > 430 ? 2 : 1, cell = W / 3, high = h / rows;
  const spots: Array<(cx: number, cy: number, d: number) => CanvasElement[]> = [
    (cx, cy, d) => [thing(nth(c), cx, cy, d * 0.98, "accentSoft", -6)],
    (cx, cy, d) => at(a, cx, cy, d * 0.8, { main: "accent", soft: "accentSoft", rotation: 6 }),
    (cx, cy, d) => [thing(nth(c, 1), cx, cy, d * 0.98, "accent", 8)],
    (cx, cy, d) => at("sorriso", cx, cy, d * 0.74, { main: "accentSoft", rotation: -10 }),
    (cx, cy, d) => [thing(nth(c, 2), cx, cy, d * 0.98, "accentSoft", 5)],
    (cx, cy, d) => at(b === "sorriso" ? "curtir" : b, cx, cy, d * 0.76, { main: "accent", soft: "accentSoft", rotation: 8 }),
    (cx, cy, d) => at("lacinho", cx, cy, d * 0.74, { main: "accentSoft", rotation: -6 }),
    (cx, cy, d) => [thing(nth(c, 3), cx, cy, d * 0.98, "accent", -5)],
    (cx, cy, d) => at("estouro", cx, cy, d * 0.8, { main: "accentSoft", rotation: 10 }),
  ];
  return page("accentSoft", [
    rect({ x: x + 14, y: y + 14, w: W, h }, INK, { radius: 34, opacity: 0.16 }), rect({ x, y, w: W, h }, "surface", { radius: 34 }),
    ...spots.slice(0, rows * 3).flatMap((draw, i) => draw(x + cell * (i % 3 + 0.5), y + high * (Math.floor(i / 3) + 0.5), Math.min(cell, high) * (story || square ? 0.86 : 0.88))),
    ...t.lines, ...s.els, ...sign(ctx),
  ]);
}

/** Recado: o desenho da história enorme, a frase e o texto num papel. */
function memo(c: SlideContent, ctx: LayoutCtx) {
  const story = isStory(ctx), top = head(ctx) - 14, bottom = foot(ctx), w = ctx.W - 2 * M;
  const [a] = pieces(c);
  const u = under(c);
  const text = u ? read(c, u.role, u.text, { x: 0, y: 0, w: 700, h: 230 }, { size: 40, weight: 500, lineHeight: 1.3, color: "contrast" }) : null;
  const size = text ? slip(c, text, { x: 0, y: 0 }, "accentSoft", 0) : null;
  const t = stick(c, { x: M, y: top, w, h: (bottom - top) * 0.34 }, { tag: "accentSoft", max: 158, lines: 3, align: "right" });
  const note = text ? slip(c, text, { x: ctx.W - M - size!.w + 12, y: bottom - size!.h }, "accentSoft", 2) : null;
  const to = bottom - (note?.h ?? 0), room = to - t.end - 40;
  const d = Math.min(story ? 700 : 600, room);
  return page("accent", [
    ...at("serrilha", ctx.W - 190, t.end + 170, 250, { main: "surface" }), line("coracao", ctx.W - 250, t.end + 130, 118, "surface", -6),
    ...at(a, M + d * 0.46, t.end + 26 + room / 2, d, { main: "accentSoft", soft: "surface", rotation: -8 }),
    ...t.lines, ...(note?.els ?? []), ...sign(ctx),
  ]);
}

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function figurinhaLayouts(): LayoutDef[] {
  return [
    { id: "fig-capa", family: "figura", label: "Pessoa e adesivos", hint: "Título colado em adesivos, pessoa recortada com contorno e um estouro atrás", kinds: ["cover", "cta", "quote", "image"], build: cover },
    { id: "fig-perto", family: "figura", label: "De perto", hint: "O rosto toma a página e o recado fica colado por cima", kinds: ["quote", "step", "image", "cover"], build: close },
    { id: "fig-feed", family: "figura", label: "Post no feed", hint: "Ícones de curtir, comentar e salvar, objeto do nicho em figurinha e recado inclinado", kinds: ["step", "quote", "free"], build: feed },
    { id: "fig-cartela", family: "figura", label: "Cartela de adesivos", hint: "Folha com os objetos do nicho e os desenhos da história em figurinhas", kinds: ["step", "quote", "cta", "free"], build: sheetPage },
    { id: "fig-recado", family: "figura", label: "Desenho e recado", hint: "Um desenho enorme, a frase em adesivos e o texto num papel inclinado", kinds: ["step", "quote", "free"], build: memo },
    {
      id: "fig-lista", family: "figura", label: "Lista em etiquetas", hint: "Cada item numa etiqueta inclinada com um selo de certo", kinds: ["checklist", "free"],
      build: (c, ctx) => {
        const top = head(ctx) - 14, bottom = foot(ctx), w = ctx.W - 2 * M, rows = rowsOf(c, 5);
        const t = stick(c, { x: M, y: top, w, h: (bottom - top) * 0.24 }, { max: 132, lines: 2 });
        const from = t.end + 50, high = Math.min(210, (bottom + 10 - from) / Math.max(1, rows.length));
        return page("accent", [
          ...t.lines,
          ...rows.flatMap((r, i): CanvasElement[] => {
            const y = from + i * high, h = high - 26, tilt = i % 2 ? 1 : -1.2, x = M + (i % 2 ? 26 : 0), full = w - 26;
            const text = r.label ? `${r.label.text}: ${r.text}` : r.text;
            const el = read(c, r.role, text, { x: 0, y: 0, w: full - 190, h: h - 26 }, { size: 42, weight: 600, part: r.part, lineHeight: 1.2, color: "contrast" });
            const groupId = `g-item-${i}`, fill: CanvasColor = i % 2 ? "surface" : "accentSoft";
            // O texto gira pelo centro da etiqueta: a altura muda um pouco com a distância do meio.
            const drift = Math.tan((tilt * Math.PI) / 180) * (x + 150 + el.w / 2 - (x + full / 2));
            return [
              { ...rect({ x, y: Math.round(y), w: full, h: Math.round(h) }, fill, { radius: 8 }), rotation: tilt, groupId },
              ...illo("selo", { x: x + 24, y: y + h / 2 - 48, w: 96 }, { groupId, colors: { main: i % 2 ? "accentSoft" : "surface", soft: "surface", ink: INK, light: "#FFFFFF" } }),
              { ...doodle("check", { x: x + 46, y: y + h / 2 - 24, w: 52 }, INK, { tip: "caneta", strokeWidth: 9 }), groupId } as CanvasElement,
              { ...el, x: x + 150, y: Math.round(y + (h - el.h) / 2 + drift), rotation: tilt, groupId },
            ];
          }),
          ...sign(ctx),
        ]);
      },
    },
    {
      id: "fig-dois", family: "figura", label: "Certo e errado", hint: "Dois papéis inclinados, um com xis e outro com certo", kinds: ["before_after"],
      build: (c, ctx) => {
        const top = head(ctx) - 14, bottom = foot(ctx), w = ctx.W - 2 * M, rows = rowsOf(c, 2);
        const t = stick(c, { x: M, y: top, w, h: (bottom - top) * 0.25 }, { max: 130, lines: 3 });
        const from = t.end + 60, high = Math.min(430, (bottom + 14 - from) / 2);
        return page("accentSoft", [
          ...t.lines,
          ...rows.flatMap((r, i): CanvasElement[] => {
            const cw = 720, h = high - 46, x = i ? ctx.W - M - cw + 12 : M - 12, y = Math.round(from + i * high), tilt = i ? 1.6 : -2;
            const label = r.label ? read(c, r.label.role, r.label.text, { x: 0, y: 0, w: cw - 230, h: 66 }, { size: 46, weight: 800, lineHeight: 1.1, color: "contrast" }) : null;
            const body = read(c, r.role, r.text, { x: 0, y: 0, w: cw - 90, h: h - 60 - (label ? 84 : 0) }, { size: 40, part: r.part, lineHeight: 1.28, color: "contrast" });
            const total = tight(c, body) + (label ? 80 : 0), y0 = y + (h - total) / 2, fill: CanvasColor = i ? "accent" : "surface";
            return [
              { ...rect({ x, y, w: cw, h: Math.round(h) }, fill, { radius: 8 }), rotation: tilt },
              ...(label ? [{ ...label, x: x + 45, y: Math.round(y0), rotation: tilt }] : []), { ...body, x: x + 45, y: Math.round(y0 + (label ? 80 : 0)), rotation: tilt },
              ...at("selo", x + cw - 8, y + 26, 150, { main: i ? "surface" : "accent" }),
              doodle(i ? "check" : "xis", { x: x + cw - 46, y: y - 10, w: 76 }, INK, { tip: "pincel", strokeWidth: 13 }),
            ];
          }),
          ...sign(ctx),
        ]);
      },
    },
  ];
}

/* ------------------------------------------------------------------ peças prontas do editor */

export type StickerSet = "giro" | "icones" | "papel" | "certo";
/** Peças do pacote num grupo só, cada parte editável. */
export function stickerSet(id: StickerSet, W: number, H: number): CanvasElement[] {
  const groupId = `g-${id}-${Math.random().toString(36).slice(2, 9)}`, cx = W / 2, cy = H / 2;
  const free = (els: CanvasElement[]) => els.map(e => ({ ...e, role: "free" as const, groupId }) as CanvasElement);
  if (id === "giro") return free(spin(cx, cy, 460, "contrast"));
  if (id === "icones") return free([...at("curtir", cx - 210, cy, 110), ...at("comentar", cx - 70, cy, 110, { main: "surface" }), ...at("enviar", cx + 70, cy, 110, { main: "surface" }), ...at("salvar", cx + 210, cy, 110, { main: "surface" })]);
  if (id === "certo") return free([...at("selo", cx, cy, 260, { main: "accent" }), doodle("check", { x: cx - 66, y: cy - 60, w: 132 }, INK, { tip: "pincel", strokeWidth: 20 })]);
  const text = textEl("free", "Escreva aqui o recado que fica colado no post.", { x: 0, y: 0, w: 560, h: 116 }, { size: 40, weight: 500, lineHeight: 1.3, color: "contrast" });
  const note = slip(null, text, { x: cx - 314, y: cy - 90 }, "accentSoft", -3);
  return free([...note.els, ...at("sorriso", cx + 300, cy - 84, 130, { rotation: 12 })]);
}
