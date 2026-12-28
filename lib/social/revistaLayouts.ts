import {
  shapeEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { button, footer, isPair, rowsOf, shot, tag, thing, tightHeadline, under, wall } from "./ensaioLayouts";
import { lineMetrics, measuredWidth } from "./fontMetrics";
import { area, arts, para } from "./mesaLayouts";
import { typeSetById } from "./typeSets";

/**
 * Revista: capa de banca e páginas internas. O nome da revista sai da categoria do post (`mastWord`),
 * o objeto do nicho fica por cima dele, e as páginas de dentro têm matéria com letra capitular,
 * sumário, coluna, citação e contracapa.
 */

const M = 64;
const WHITE: CanvasColor = "#FFFFFF";

/* ---------------------------------------------------------------- nome da revista */

const SMALL_WORDS = new Set(["para", "como", "sobre", "mais", "você", "voce", "seus", "suas", "nosso", "nossa", "minha", "direto", "quem", "esta", "este"]);
/** A palavra que vira nome da revista: a primeira de peso na categoria ("Estilo na prática" → Estilo). */
export function mastWord(c: SlideContent): string {
  const words = (c.eyebrow ?? "").split(/[^\p{L}\p{N}]+/u).filter(w => w.length >= 4 && w.length <= 13 && !SMALL_WORDS.has(w.toLowerCase()));
  const word = words[0] ?? "Revista";
  return word[0]!.toUpperCase() + word.slice(1).toLowerCase();
}

const setOf = (c: SlideContent) => typeSetById(c.typeSet)?.mast ? typeSetById(c.typeSet)! : typeSetById("capa")!;

/** Nome da revista na largura da caixa, com o topo da maiúscula em `y`. Devolve a base da letra. */
function masthead(els: CanvasElement[], c: SlideContent, box: { x: number; y: number; w: number; cap: number }, color: CanvasColor = "contrast"): number {
  const set = setOf(c);
  const voice = set.mast!;
  const font = set.fonts[voice.font]!;
  const word = mastWord(c);
  const m = lineMetrics(font.family, voice.weight, false);
  const em = (t: string) => measuredWidth(font.family, voice.weight, false, t, -0.02) ?? t.length * 0.7;
  // Palavra comprida em maiúsculas ficaria baixa demais: aí ela vai em caixa baixa.
  const upper = em(word.toUpperCase()) < 6.2;
  const text = upper ? word.toUpperCase() : word;
  const size = Math.floor(Math.min((box.w - 4) / em(text), box.cap / m.cap));
  const roof = upper && /[ÁÀÂÃÉÊÍÓÔÕÚ]/.test(text) ? size * 0.17 : 0;
  const base = box.y + roof + m.cap * size;
  const h = Math.ceil(size * 1.1);
  els.push({
    ...textEl("decor", text, { x: box.x, y: Math.round(base - h / 2 - ((m.asc - m.desc) / 2) * size), w: box.w, h }, { font: voice.font, size, weight: voice.weight, align: "center", color, lineHeight: 1.1, letterSpacing: -0.02 }),
    webFont: font.family, webFontStyles: font.styles, measured: true,
  });
  return Math.round(base + (upper && /Ç/.test(text) ? size * 0.2 : 0));
}

/* ---------------------------------------------------------------- peças */

const rect = (box: Frame, fill: CanvasColor): CanvasElement => shapeEl("decor", "rect", box, fill, { radius: 0 });
const hair = (x: number, y: number, w: number, h = 2, opacity = 1): CanvasElement => shapeEl("decor", "line", { x, y, w, h }, "contrast", { opacity });
const small = { size: 25, weight: 600, lineHeight: 1.25 } as const;

/** Linha miúda do alto da capa. Devolve onde o nome da revista começa. */
function coverTop(els: CanvasElement[], c: SlideContent, ctx: LayoutCtx): number {
  const y = ctx.aspect === "story" ? 210 : 56;
  els.push(textEl("decor", "Edição especial", { x: M, y, w: 360, h: 38 }, small), ...tag(c, ctx.W - M - 520, y, 520, { align: "right" }));
  return y + 60;
}
/** Cabeçalho das páginas internas: nome da revista, categoria e fio. Devolve onde a página começa. */
function pageTop(els: CanvasElement[], c: SlideContent, ctx: LayoutCtx, x = M, w = ctx.W - 2 * M): number {
  const y = ctx.aspect === "story" ? 210 : 60;
  if (c.step) els.push(textEl("step", c.step, { x: x + w - 120, y, w: 120, h: 38 }, { ...small, align: "right" }));
  els.push(...tag(c, x, y, w - 140), hair(x, y + 48, w, 3));
  return y + 92;
}
function barcode(x: number, y: number, w = 220): CanvasElement[] {
  return [rect({ x, y, w, h: 96 }, WHITE), shapeEl("decor", "barcode", { x: x + 16, y: y + 14, w: w - 32, h: 68 }, "#1A1614")];
}
/** Texto de matéria, com letra capitular na fonte do título. */
function story(c: SlideContent, role: CanvasTextEl["role"], text: string, box: Frame, size = 40): CanvasElement {
  const set = setOf(c);
  // As três primeiras linhas perdem a largura da capitular: conta como mais texto na hora de medir.
  const el = para(role, `${text} ${"mmmm ".repeat(4).trim()}`, box, { size, weight: 400, lineHeight: 1.34 });
  return { ...el, text, dropCap: { family: set.fonts.serif!.family, weight: set.mast!.weight } } as CanvasElement;
}
/** Frase puxada: fio de cor e itálico. */
function pull(role: CanvasTextEl["role"], text: string, box: Frame, size = 44): CanvasElement[] {
  return [
    shapeEl("decor", "line", { x: box.x, y: box.y, w: box.w, h: 3 }, "accent"),
    para(role, text, { ...box, y: box.y + 22, h: box.h - 22 }, { font: "script", size, weight: 500, lineHeight: 1.16, color: "pop" }),
  ];
}
/** Manchete de página: todas as linhas do mesmo tamanho, reta e itálica. */
const headline = (els: CanvasElement[], c: SlideContent, box: Frame, o: Parameters<typeof tightHeadline>[3] = {}) =>
  tightHeadline(els, { ...c, typeSet: setOf(c).id }, box, { align: "left", ratio: 1.12, max: 190, lines: 4, clear: true, leading: 0.16, ...o });

/** Objetos na ordem do passo, para páginas seguidas não repetirem a mesma foto. */
function turn(c: SlideContent): string[] {
  const ids = arts(c);
  const k = Math.max(0, (Number.parseInt(c.step ?? "1", 10) || 1) - 1) % ids.length;
  return [...ids.slice(k), ...ids.slice(0, k)];
}
const page = (background: CanvasColor, els: CanvasElement[], ctx: LayoutCtx) => ({ background, texture: "grain" as const, elements: [...els, ...footer(ctx)] });

/* ---------------------------------------------------------------- layouts */

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function revistaLayouts(): LayoutDef[] {
  return [
    {
      id: "rev-banca", family: "revista", label: "Capa de banca", hint: "Nome da revista no alto, objeto do nicho por cima, manchete e código de barras", kinds: ["cover", "cta", "image"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const sup = under(c);
        const bottom = a.y + a.h;
        const els: CanvasElement[] = [wall(ctx, "accent", 1.2)];
        const top = coverTop(els, c, ctx);
        const base = masthead(els, c, { x: M - 6, y: top, w: W - 2 * M + 12, cap: 300 });
        const headH = a.h * 0.25;
        const heads: CanvasElement[] = [];
        headline(heads, c, { x: M, y: bottom - headH, w: W - 2 * M - 340, h: headH - 8 }, { valign: "bottom", color: "contrast", accent: "contrast" });
        const headTop = bottom - headH;
        const size = Math.min(740, headTop - base + 170);
        const cy = headTop + 10 - size / 2;
        els.push(thing(arts(c)[0]!, W / 2, cy, size));
        const x = W - M - 300;
        const cta = Boolean(c.cta && c.kind === "cta");
        if (sup) {
          const note = para(sup.role, sup.text, { x, y: 0, w: 300, h: headH - 136 }, { size: 35, weight: 600, lineHeight: 1.22, align: "right" });
          els.push({ ...note, y: bottom - 128 - note.h });
        }
        if (cta) els.push(button(c.cta!, { x: x - 40, y: bottom - 96, w: 340, h: 80 }, { align: "right", fill: "contrast", size: 32 }));
        return page("accent", [...els, ...heads, ...(cta ? [] : barcode(W - M - 220, bottom - 104))], ctx);
      },
    },
    {
      id: "rev-moldura", family: "revista", label: "Capa branca", hint: "Nome da revista na cor de destaque, foto em quadro e chamadas ao lado", kinds: ["cover", "image", "quote"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const sup = under(c);
        const bottom = a.y + a.h;
        const els: CanvasElement[] = [];
        const top = coverTop(els, c, ctx);
        const base = masthead(els, c, { x: M - 6, y: top, w: W - 2 * M + 12, cap: 230 }, "pop");
        const headH = a.h * 0.25;
        const y = base + 44;
        const h = bottom - headH - 36 - y;
        const w = 640;
        els.push(shot(c, { x: M, y, w, h }, { radius: 0 }));
        const x = M + w + 32;
        const cw = W - M - x;
        els.push(hair(x, y, cw, 3));
        if (sup) els.push(para(sup.role, sup.text, { x, y: y + 24, w: cw, h: h * 0.5 - 40 }, { size: 42, weight: 600, lineHeight: 1.2 }));
        if (!c.cta) els.push(thing(arts(c)[1]!, x + cw / 2, y + h * 0.61, 250, 5));
        else els.push(para("cta", c.cta, { x, y: y + h * 0.5, w: cw, h: h * 0.5 - 130 }, { font: "script", size: 52, weight: 500, lineHeight: 1.14, color: "pop" }));
        els.push(...barcode(x, y + h - 96, cw));
        headline(els, c, { x: M - 2, y: bottom - headH, w: W - 2 * M, h: headH - 8 }, { valign: "center", max: 170 });
        return page("background", els, ctx);
      },
    },
    {
      id: "rev-titulo", family: "revista", label: "Capa de letra", hint: "A manchete enche a capa inteira, com um objeto encostado nela", kinds: ["cover", "quote", "cta"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const sup = under(c);
        const bottom = a.y + a.h;
        const els: CanvasElement[] = [];
        const y = pageTop(els, c, ctx);
        const end = headline(els, c, { x: M - 4, y: y + 6, w: W - 2 * M + 8, h: a.h * 0.56 }, { ratio: 1.9, max: 400, lines: 5, color: "contrast", accent: "contrast" });
        const size = Math.min(620, (bottom - end) * 1.24);
        els.push(thing(arts(c)[0]!, W - M - size * 0.42, bottom + 26 - size / 2, size, 5));
        const w = W - 2 * M - size * 0.88;
        const cta = Boolean(c.cta && c.kind === "cta");
        if (sup) els.push(para(sup.role, sup.text, { x: M, y: end + 48, w, h: bottom - end - 60 - (cta ? 110 : 0) }, { size: 48, weight: 500, lineHeight: 1.24 }));
        if (cta) els.push(button(c.cta!, { x: M, y: bottom - 84, w: Math.max(w, 380), h: 76 }, { align: "left", fill: "contrast", size: 31 }));
        return page("accentSoft", els, ctx);
      },
    },
    {
      id: "rev-materia", family: "revista", label: "Matéria", hint: "Página de matéria com foto, letra capitular e frase puxada", kinds: ["step", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = turn(c);
        const sup = under(c);
        const bottom = a.y + a.h;
        const els: CanvasElement[] = [];
        const y = pageTop(els, c, ctx);
        const end = headline(els, c, { x: M - 2, y, w: W - 2 * M, h: a.h * 0.27 });
        const top = end + 56;
        const w = 430;
        els.push(shot({ ...c, art: ids[0] }, { x: M, y: top, w, h: bottom - top - 16 }, { radius: 0 }));
        const x = M + w + 40;
        const cw = W - M - x;
        const noteH = c.note && sup?.role !== "note" ? Math.min(230, (bottom - top) * 0.32) : 0;
        if (sup) els.push(story(c, sup.role, sup.text, { x, y: top - 8, w: cw, h: bottom - top - noteH - 30 }, 56));
        if (noteH) els.push(...pull("note", c.note!, { x, y: bottom - 16 - noteH, w: cw, h: noteH }, 58));
        return page("background", els, ctx);
      },
    },
    {
      id: "rev-abertura", family: "revista", label: "Abertura", hint: "Meia página de cor com número grande e objeto, texto embaixo", kinds: ["step", "image", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = turn(c);
        const sup = under(c);
        const bottom = a.y + a.h;
        const top = ctx.aspect === "story" ? 190 : 0;
        const h = Math.round(a.h * 0.47) + a.y - top;
        const set = setOf(c);
        const n = (c.step ?? "").replace(/^0+(?=\d)/, "");
        const els: CanvasElement[] = [rect({ x: 0, y: top, w: W, h }, "accent"), ...tag(c, M, top + 56, 560)];
        if (n) {
          const m = lineMetrics(set.fonts.serif!.family, set.mast!.weight, false);
          const size = Math.round((h * 0.62) / m.cap);
          const nh = Math.round(size * 1.1);
          els.push({ ...textEl("step", n, { x: M - 10, y: Math.round(top + h - 48 - nh / 2 - ((m.asc - m.desc) / 2) * size), w: 520, h: nh }, { font: "serif", size, weight: set.mast!.weight, lineHeight: 1.1, letterSpacing: -0.02 }), webFont: set.fonts.serif!.family, webFontStyles: set.fonts.serif!.styles, measured: true } as CanvasElement);
        }
        els.push(c.image ? shot(c, { x: W - 500, y: top, w: 500, h }, { radius: 0 }) : thing(ids[0]!, W * 0.68, top + h * 0.56, h * 1.02, 4));
        const y = top + h + 52;
        const end = headline(els, c, { x: M - 2, y, w: W - 2 * M, h: a.h * 0.23 }, { lines: 3, max: 150 });
        els.push(hair(M, end + 36, W - 2 * M));
        const ty = end + 60;
        const note = c.note && sup?.role !== "note" ? c.note : "";
        if (sup) els.push(para(sup.role, sup.text, { x: M, y: ty, w: note ? 560 : W - 2 * M, h: bottom - ty - 6 }, { size: 52, weight: 400, lineHeight: 1.28 }));
        if (note) els.push(para("note", note, { x: W - M - 330, y: ty, w: 330, h: bottom - ty - 6 }, { font: "script", size: 52, weight: 500, lineHeight: 1.14, color: "pop" }));
        return page("background", els, ctx);
      },
    },
    {
      id: "rev-sumario", family: "revista", label: "Sumário", hint: "Página escura com números grandes e fios entre os itens", kinds: ["checklist", "free", "before_after"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const rows = rowsOf(c, 5);
        const bottom = a.y + a.h;
        const els: CanvasElement[] = [];
        const y = pageTop(els, c, ctx);
        const headH = a.h * 0.25;
        headline(els, c, { x: M - 2, y, w: W - 2 * M - 320, h: headH }, { valign: "center", color: "contrast", accent: "pop", lines: 3, max: 150 });
        els.push(thing(arts(c)[0]!, W - M - 130, y + headH / 2, 310, 4));
        const note = c.note && !isPair(c) ? 92 : 0;
        const top = y + headH + 40;
        const row = (bottom - top - note) / Math.max(1, rows.length);
        const set = setOf(c);
        const m = lineMetrics(set.fonts.serif!.family, set.mast!.weight, false);
        rows.forEach((r, i) => {
          const ry = top + i * row;
          els.push(hair(M, ry, W - 2 * M, 2, 0.45));
          const x = r.label ? M + 300 : M + 190;
          if (r.label) els.push(para(r.label.role, r.label.text, { x: M, y: ry + 28, w: 270, h: row - 50 }, { font: "script", size: 52, weight: 500, lineHeight: 1.12 }));
          else {
            const size = Math.min(150, (row * 0.56) / m.cap);
            const nh = Math.round(size * 1.1);
            els.push({ ...textEl("decor", String(i + 1), { x: M, y: Math.round(ry + row / 2 + (m.cap * size) / 2 - nh / 2 - ((m.asc - m.desc) / 2) * size), w: 160, h: nh }, { font: "serif", size, weight: set.mast!.weight, color: "pop", lineHeight: 1.1 }), webFont: set.fonts.serif!.family, webFontStyles: set.fonts.serif!.styles, measured: true } as CanvasElement);
          }
          const line = para(r.role, r.text, { x, y: ry + 14, w: W - M - x, h: row - 24 }, { part: r.part, size: 46, weight: 500, lineHeight: 1.22 });
          els.push({ ...line, y: Math.round(ry + (row - oneLine(c, line)) / 2), h: oneLine(c, line) });
        });
        if (note) els.push(hair(M, bottom - note, W - 2 * M, 2, 0.45), para("note", c.note!, { x: M, y: bottom - note + 18, w: W - 2 * M, h: note - 20 }, { font: "script", size: 42, weight: 500, lineHeight: 1.2 }));
        return page("primary", els, ctx);
      },
    },
    {
      id: "rev-citacao", family: "revista", label: "Citação", hint: "Frase de página inteira entre aspas grandes", kinds: ["quote", "cover", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const sup = under(c);
        const set = setOf(c);
        const bottom = a.y + a.h;
        const els: CanvasElement[] = [];
        const y = pageTop(els, c, ctx);
        const size = Math.min(380, a.h * 0.3);
        const m = lineMetrics(set.fonts.serif!.family, set.mast!.weight, false);
        // O alto das aspas fica no mesmo lugar em qualquer fonte.
        els.push({ ...textEl("decor", "“", { x: W / 2 - 200, y: Math.round(y + 24 + m.cap * 380 - 209 - ((m.asc - m.desc) / 2) * 380), w: 400, h: 418 }, { font: "serif", size: 380, weight: set.mast!.weight, align: "center", color: "accent", lineHeight: 1.1 }), webFont: set.fonts.serif!.family, webFontStyles: set.fonts.serif!.styles, measured: true } as CanvasElement);
        const foot = bottom - size + 20;
        const headTop = y + 190;
        const end = headline(els, c, { x: M + 20, y: headTop, w: W - 2 * M - 40, h: foot - headTop - (sup ? 150 : 30) }, { align: "center", valign: "center", ratio: 1.25, max: 230, lines: 5 });
        if (sup) els.push(para(sup.role, sup.text, { x: 190, y: Math.min(end + 52, foot - 96), w: W - 380, h: 92 }, { size: 34, weight: 600, align: "center", lineHeight: 1.24 }));
        els.push(thing(arts(c)[0]!, W / 2, bottom - size / 2 + 20, size));
        return page("background", els, ctx);
      },
    },
    {
      id: "rev-confronto", family: "revista", label: "Página dupla", hint: "Dois lados da comparação em páginas de cores diferentes", kinds: ["before_after", "checklist"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const rows = rowsOf(c, 2);
        const half = W / 2;
        const bottom = a.y + a.h;
        const els: CanvasElement[] = [];
        const y = pageTop(els, c, ctx);
        const end = headline(els, c, { x: M - 2, y, w: W - 2 * M, h: a.h * 0.22 }, { lines: 3, max: 160 });
        const top = end + 50;
        els.push(rect({ x: 0, y: top, w: half, h: H - top }, "accentSoft"), rect({ x: half, y: top, w: half, h: H - top }, "accent"));
        const pic = Math.min(400, (bottom - top) * 0.46);
        rows.forEach((r, i) => {
          const x = i * half + (i ? 44 : M);
          const w = half - M - 44;
          els.push(thing(ids[i] ?? ids[0]!, i * half + half / 2, top + 20 + pic / 2, pic, i ? 5 : -5));
          const ly = top + pic + 34;
          if (r.label) els.push(para(r.label.role, r.label.text, { x, y: ly, w, h: 116 }, { font: "script", size: 62, weight: 500, lineHeight: 1.1 }));
          const ty = ly + (r.label ? 128 : 10);
          els.push(hair(x, ty - 12, w, 2), para(r.role, r.text, { x, y: ty + 10, w, h: bottom - ty - 22 }, { part: r.part, size: 47, weight: 500, lineHeight: 1.24 }));
        });
        return page("background", els, ctx);
      },
    },
    {
      id: "rev-servico", family: "revista", label: "Serviço", hint: "Coluna de cor com o objeto e lista ao lado", kinds: ["checklist", "step", "before_after"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const rows = rowsOf(c, 5);
        const bottom = a.y + a.h;
        const side = 372;
        const x = side + 52;
        const w = W - M - x;
        const els: CanvasElement[] = [rect({ x: 0, y: 0, w: side, h: H }, "accentSoft")];
        const y = pageTop(els, c, ctx, x, w);
        const end = headline(els, c, { x: x - 2, y, w, h: a.h * 0.28 }, { max: 130 });
        els.push(thing(ids[0]!, side / 2, a.y + a.h * 0.22, 420, -6), thing(ids[1]!, side / 2, a.y + a.h * 0.53, 330, 6), thing(ids[2] ?? ids[0]!, side / 2, a.y + a.h * 0.81, 340, -4));
        const note = c.note && !isPair(c) ? 96 : 0;
        const top = end + 48;
        const row = (bottom - top - note) / Math.max(1, rows.length);
        rows.forEach((r, i) => {
          const ry = top + i * row;
          els.push(hair(x, ry, w));
          if (r.label) els.push(para(r.label.role, r.label.text, { x, y: ry + 18, w, h: 62 }, { font: "script", size: 46, weight: 500, lineHeight: 1.12, color: "pop" }));
          const ty = ry + (r.label ? 84 : 14);
          const line = para(r.role, r.text, { x, y: ty, w, h: ry + row - ty - 12 }, { part: r.part, size: 42, weight: 500, lineHeight: 1.22 });
          const h = oneLine(c, line);
          els.push(r.label ? line : { ...line, y: Math.round(ry + (row - h) / 2), h });
        });
        if (note) els.push(...pull("note", c.note!, { x, y: bottom - note, w, h: note }, 40));
        const [handle, counter] = footer(ctx);
        return { background: "background", texture: "grain", elements: [...els, { ...handle!, w: side - M - 10 }, counter!] };
      },
    },
    {
      id: "rev-contracapa", family: "revista", label: "Contracapa", hint: "Última página, com o objeto no centro, convite e código de barras", kinds: ["cta", "cover", "quote"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const sup = under(c);
        const bottom = a.y + a.h;
        const els: CanvasElement[] = [wall(ctx, "primary", 1.2)];
        const y = pageTop(els, c, ctx);
        const cta = Boolean(c.cta && c.kind === "cta");
        const headTop = y + a.h * 0.42;
        const size = a.h * 0.5;
        els.push(thing(arts(c)[0]!, W / 2, y - 24 + size * 0.45, size, -4));
        const low = bottom - 104;
        const supH = sup ? 118 : 0;
        const end = headline(els, c, { x: M, y: headTop, w: W - 2 * M, h: low - headTop - supH - 50 }, { align: "center", valign: "center", color: "contrast", accent: "pop", max: 180 });
        if (sup) els.push(para(sup.role, sup.text, { x: 120, y: Math.min(end + 36, low - supH - 10), w: W - 240, h: supH }, { size: 37, weight: 400, align: "center", lineHeight: 1.28 }));
        if (cta) els.push(button(c.cta!, { x: M, y: low + 14, w: 560, h: 80 }, { align: "left", fill: "accentSoft" }));
        els.push(...barcode(W - M - 220, low + 6));
        return page("primary", els, ctx);
      },
    },
    {
      id: "rev-foto", family: "revista", label: "Foto de capa", hint: "Foto na página inteira com o nome da revista e quadro de legenda", kinds: ["image", "cover", "cta", "quote"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const sup = under(c);
        const bottom = a.y + a.h;
        const cta = Boolean(c.cta && c.kind === "cta");
        const els: CanvasElement[] = c.image ? [shot(c, { x: 0, y: 0, w: W, h: H }, { radius: 0, overlay: 0.25 })] : [wall(ctx, "accent", 1.2)];
        const top = ctx.aspect === "story" ? 220 : 64;
        const base = masthead(els, c, { x: M - 6, y: top, w: W - 2 * M + 12, cap: 270 }, c.image ? "white" : "contrast");
        const boxH = Math.round(a.h * (cta ? 0.44 : 0.36));
        const y = bottom - boxH;
        if (!c.image) {
          const size = Math.min(800, y - base + 250);
          els.push(thing(arts(c)[0]!, W * 0.6, y + 70 - size / 2, size, 6));
        }
        const w = 720;
        const pad = 40;
        els.push(rect({ x: M, y, w, h: boxH - 20 }, "surface"), ...tag(c, M + pad, y + 32, w - 2 * pad, { color: "pop" }));
        const supH = sup ? 128 : 0;
        const ctaH = cta ? 96 : 0;
        const inner = y + boxH - 20 - 28;
        headline(els, c, { x: M + pad, y: y + 90, w: w - 2 * pad, h: inner - y - 90 - supH - ctaH - 14 }, { valign: "center", max: 170, lines: 3 });
        if (sup) els.push(para(sup.role, sup.text, { x: M + pad, y: inner - supH - ctaH + 4, w: w - 2 * pad, h: supH - 6 }, { size: 38, weight: 500, lineHeight: 1.26 }));
        if (cta) els.push(button(c.cta!, { x: M + pad, y: inner - 76, w: w - 2 * pad, h: 72 }, { align: "left", size: 31 }));
        return page(c.image ? "primary" : "accent", els, ctx);
      },
    },
    {
      id: "rev-coluna", family: "revista", label: "Coluna", hint: "Coluna assinada: retrato pequeno, título grande e texto com capitular", kinds: ["step", "quote", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = turn(c);
        const sup = under(c);
        const bottom = a.y + a.h;
        const els: CanvasElement[] = [];
        const y = pageTop(els, c, ctx);
        const pic = 250;
        if (c.image) els.push(shot(c, { x: W - M - pic, y: y + 6, w: pic, h: pic }, { radius: pic / 2 }));
        else els.push(shapeEl("decor", "circle", { x: W - M - pic, y: y + 6, w: pic, h: pic }, "accentSoft"), thing(ids[0]!, W - M - pic / 2, y + 6 + pic / 2, pic * 1.08, 4));
        const end = headline(els, c, { x: M - 2, y: y + 6, w: W - 2 * M - pic - 40, h: a.h * 0.38 }, { max: 180 });
        const top = Math.max(end, y + pic) + 60;
        const note = c.note && sup?.role !== "note" ? c.note : "";
        const x = M + 210;
        els.push(hair(M, top - 26, W - 2 * M));
        if (sup) els.push(story(c, sup.role, sup.text, { x, y: top + 6, w: W - M - x, h: bottom - top - (note ? 180 : 20) }, 82));
        els.push(shapeEl("decor", "rect", { x: M, y: top + 14, w: 170, h: 12 }, "accent", { radius: 0 }));
        if (note) els.push(...pull("note", note, { x, y: bottom - 150, w: W - M - x, h: 146 }, 56));
        return page("surface", els, ctx);
      },
    },
  ];
}

/** Altura do item: uma linha só quando o texto cabe nela pela largura real da fonte. */
function oneLine(c: SlideContent, line: CanvasTextEl): number {
  const { family, scale } = setOf(c).fonts.sans!;
  // Sem o peso médio medido, vale o negrito, que é um pouco mais largo.
  const em = measuredWidth(family, 500, false, line.text) ?? measuredWidth(family, 700, false, line.text) ?? line.text.length * 0.55;
  return em * line.size * scale * 1.02 < line.w ? Math.ceil(line.size * 1.22) + 8 : line.h;
}
