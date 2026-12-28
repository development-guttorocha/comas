import {
  first, shapeEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasTextEl, type ContentKey, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { lineMetrics, measuredWidth } from "./fontMetrics";
import { FIT, area, arts, balance, headOf, headRole, itemsOf, para, photo, supportOf, tilt } from "./mesaLayouts";
import { isBrandTypeSet, typeSetById, type LineVoice, type LineVoices } from "./typeSets";

/**
 * Ensaio: a versão adulta da Mesa Criativa. Os mesmos objetos de mesa e de nicho, agora com cara de
 * foto de estúdio (`object-photo`), luz de janela, papel e uma manchete em que cada linha enche a
 * largura e encaixa na vizinha pela altura real da letra (`fontMetrics.ts`).
 */

/** Papel e tinta fixos: o papel continua claro nas paletas escuras. */
const PAPER: CanvasColor = "#F8F3E8";
const PAPER_DARK: CanvasColor = "#EBE2D0";

/* ---------------------------------------------------------------- manchete */

const DEFAULT_VOICES: LineVoices = { main: { font: "sans", weight: 800 }, alt: { font: "serif", weight: 400 }, accent: { font: "script", weight: 400, boost: 1.1 } };
/** Quem fala em cada linha, conforme o número de linhas: o destaque nunca abre nem fica sozinho. */
const CAST: ReadonlyArray<ReadonlyArray<keyof LineVoices>> = [["main"], ["main", "accent"], ["main", "accent", "alt"], ["main", "alt", "accent", "main"], ["alt", "main", "accent", "main", "alt"]];
const LINE_HEIGHT = 1.1;
/** Uma linha não passa de 1,9x a menor: o contraste é de propósito, o grito não. */
const MAX_RATIO = 1.9;

type HeadOpts = { max?: number; align?: "left" | "center" | "right"; valign?: "top" | "center" | "bottom"; color?: CanvasColor; accent?: CanvasColor; lines?: number; /** Quanto a maior linha passa da menor; 1 deixa todas do mesmo tamanho. */ ratio?: number; /** Respiro a mais entre as linhas, em corpos. */ leading?: number; /** Letra de cartaz: abre espaço para acento de maiúscula, cedilha, pingo e descida do f não encostarem na linha vizinha. */ clear?: boolean };
type Line = { text: string; voice: LineVoice; accent: boolean; family?: string; styles?: string; italic: boolean; em: number; up: number; down: number; asc: number; desc: number };

function setLine(text: string, voice: LineVoice, accent: boolean, set: ReturnType<typeof typeSetById>): Line {
  const font = set?.fonts[voice.font];
  const italic = Boolean(font?.italic);
  const shown = voice.upper ? text.toUpperCase() : text;
  const tracking = trackingOf(voice);
  const m = lineMetrics(font?.family, voice.weight, italic);
  const em = measuredWidth(font?.family, voice.weight, italic, shown, tracking) ?? (shown.length * (FIT[voice.font] + (voice.upper ? 0.06 : 0))) / (font?.scale ?? 1);
  return {
    text, voice, accent, family: font?.family, styles: font?.styles, italic, em, asc: m.asc, desc: m.desc,
    up: voice.upper || /[A-ZÀ-Ýbdfhklt0-9?!áéíóúâêôãõ]/.test(shown) ? m.cap : accent ? Math.max(m.x, m.cap * 0.75) : m.x,
    down: voice.upper ? 0 : /[gjpqyç]/.test(shown) ? m.drop : 0,
  };
}
const trackingOf = (v: LineVoice) => (v.font === "sans" ? (v.weight >= 700 ? -0.045 : -0.05) : v.font === "serif" ? -0.02 : 0);

/** Conta como tinta também o que sai pouco da linha: pingo do i, f itálico e cedilha maiúscula. */
function withMarks(l: Line): Line {
  const m = lineMetrics(l.family, l.voice.weight, l.italic);
  if (l.voice.upper) return /ç/i.test(l.text) ? { ...l, down: m.drop * 0.9 } : l;
  return { ...l, up: /[ij]/.test(l.text) ? Math.max(l.up, m.cap) : l.up, down: (l.italic || l.voice.font === "script") && /f/.test(l.text) ? m.drop : l.down };
}

/** Distância entre a base de uma linha e o topo da próxima; negativa quando a cursiva monta na vizinha. */
function gapBetween(a: Line, sa: number, b: Line, sb: number, brand: boolean): number {
  const small = Math.min(sa, sb);
  // Com as fontes da marca o destaque é a mesma letra das outras linhas: montar uma na outra vira borrão.
  if (brand) return a.down * sa + small * 0.13;
  // Letra com contorno ocupa mais: a linha de baixo desce um pouco para continuar legível.
  if (a.accent) return a.down * sa * 0.85 + small * (a.voice.sticker ? 0.14 : 0.03);
  if (b.accent) return a.down * sa * 0.6 + small * 0.03;
  return a.down * sa * 0.72 + small * 0.1;
}

/**
 * Manchete justificada: cada linha cresce até a largura da caixa e a seguinte encosta nela.
 * Devolve o fim (y) da tinta. `part` numera as linhas, então editar o texto refaz a quebra.
 */
export function tightHeadline(els: CanvasElement[], c: SlideContent, box: Frame, o: HeadOpts = {}): number {
  const set = typeSetById(c.typeSet) ?? typeSetById("gestao");
  const voices = set?.voices ?? DEFAULT_VOICES;
  const brand = isBrandTypeSet(c.typeSet);
  const text = headOf(c).replace(/\s+/g, " ").trim();
  const words = text.split(" ").length;
  const max = o.max ?? 330;
  let best: { lines: Line[]; sizes: number[]; tops: number[]; total: number; score: number } | null = null;
  for (let n = words === 1 ? 1 : 2; n <= Math.min(o.lines ?? 5, Math.max(1, words)); n++) {
    const parts = n === words ? text.split(" ") : balance(text, n);
    const cast = CAST[parts.length - 1]!;
    const lines = parts.map((t, i) => setLine(t, voices[cast[i]!], cast[i] === "accent", set)).map(l => (o.clear ? withMarks(l) : l));
    const raw = lines.map(l => Math.min(max * (l.voice.boost ?? 1), (box.w - 6) / l.em));
    const cap = Math.min(...raw) * (o.ratio ?? MAX_RATIO);
    let sizes = raw.map(s => Math.min(s, cap));
    const roof = (l: Line, size: number) => (o.clear && l.voice.upper && /[áàâãéêíóôõú]/i.test(l.text) ? size * 0.15 : 0);
    const stack = (sz: number[]) => {
      let y = roof(lines[0]!, sz[0]!);
      const tops = lines.map((l, i) => {
        if (i) y += gapBetween(lines[i - 1]!, sz[i - 1]!, l, sz[i]!, brand) + roof(l, sz[i]!) + (o.leading ?? 0) * Math.min(sz[i - 1]!, sz[i]!);
        const top = y;
        y += l.up * sz[i]!;
        return top;
      });
      return { tops, total: y + lines.at(-1)!.down * sz.at(-1)! };
    };
    const k = Math.min(1, box.h / stack(sizes).total);
    sizes = sizes.map(s => Math.max(24, Math.floor(s * k)));
    const { tops, total } = stack(sizes);
    // Preposição sozinha numa linha lê mal: só vence se não houver outra quebra.
    const weak = parts.length > 1 && parts.some(p => /^(a|o|e|é|as|os|um|de|da|do|em|no|na|com|por|que|uma|sem)$/i.test(p));
    const score = lines.reduce((acc, l, i) => acc + sizes[i]! * l.em * l.up * sizes[i]!, 0) * (weak ? 0.35 : 1);
    if (!best || score > best.score) best = { lines, sizes, tops, total, score };
  }
  const { lines, sizes, tops, total } = best!;
  const y0 = box.y + (o.valign === "center" ? (box.h - total) / 2 : o.valign === "bottom" ? box.h - total : 0);
  const made = lines.map((l, i): CanvasTextEl => {
    const size = sizes[i]!;
    const h = Math.ceil(size * LINE_HEIGHT);
    const baseline = y0 + tops[i]! + l.up * size;
    const sticker = Boolean(l.voice.sticker);
    return {
      ...textEl(headRole(c), l.text, { x: box.x, y: baseline - h / 2 - ((l.asc - l.desc) / 2) * size, w: box.w, h }, {
        part: i, font: l.voice.font, size, weight: l.voice.weight, italic: l.italic || undefined, upper: l.voice.upper, align: o.align ?? "center", lineHeight: LINE_HEIGHT,
        color: l.accent ? (o.accent ?? o.color ?? "pop") : (o.color ?? "contrast"), letterSpacing: trackingOf(l.voice),
      } as Partial<CanvasTextEl>),
      ...(l.family ? { webFont: l.family, webFontStyles: l.styles, measured: true } : {}),
      ...(l.voice.font === "script" && !l.italic ? { rotation: -3 } : {}),
      ...(sticker ? { variant: "contour" as const, fill: "surface" as const } : {}),
    };
  });
  els.push(...made.filter((_, i) => !lines[i]!.accent), ...made.filter((_, i) => lines[i]!.accent));
  return Math.round(y0 + total);
}

/* ---------------------------------------------------------------- peças */

export const thing = (id: string, x: number, y: number, size: number, rotation = 0): CanvasElement =>
  shapeEl("decor", "object-photo", { x: x - size / 2, y: y - size / 2, w: size, h: size }, "accent", { glyph: id, rotation });
const light = (ctx: LayoutCtx, kind: "janela" | "folhas" = "janela", opacity = 0.5): CanvasElement =>
  shapeEl("decor", "window-light", { x: 0, y: 0, w: ctx.W, h: ctx.H }, "black", { glyph: kind, opacity });
export const wall = (ctx: LayoutCtx, color: CanvasColor, floor = 0.7): CanvasElement =>
  shapeEl("decor", "backdrop", { x: 0, y: 0, w: ctx.W, h: ctx.H }, color, { glyph: String(floor) });
const sheet = (box: Frame, color: CanvasColor = PAPER, radius = 4): CanvasElement => shapeEl("decor", "rect", box, color, { radius, shadow: "note" });
const hair = (x: number, y: number, w: number, opacity = 0.45): CanvasElement => shapeEl("decor", "line", { x, y, w, h: 2 }, "contrast", { opacity });
/** Foto da página ou, sem foto, o objeto do nicho posado no estúdio. */
export const shot = (c: SlideContent, box: Frame, o: Partial<CanvasImageEl> = {}): CanvasImageEl => photo(c, box, { artPhoto: true, ...o });

/** Rótulo miúdo com fio: o lugar do adesivo de "categoria" dos outros pacotes. */
export function tag(c: SlideContent, x: number, y: number, w: number, o: Partial<CanvasTextEl> = {}): CanvasElement[] {
  return c.eyebrow ? [textEl("eyebrow", c.eyebrow, { x, y, w, h: 38 }, { size: 25, weight: 600, lineHeight: 1.25, letterSpacing: -0.01, ...o })] : [];
}
export function footer(ctx: LayoutCtx): CanvasElement[] {
  const y = ctx.H - (ctx.aspect === "story" ? 200 : 70);
  return [
    textEl("chrome", "{{handle}}", { x: 64, y, w: 460, h: 32 }, { size: 21, weight: 500, lineHeight: 1.2 }),
    textEl("chrome", "{{counter}}", { x: ctx.W - 304, y, w: 240, h: 32 }, { size: 21, weight: 500, align: "right", lineHeight: 1.2 }),
  ];
}
/** Recado à mão numa linha só, medido na fonte de destaque para nunca ficar miúdo. `base` é onde ele termina. */
function scrawl(c: SlideContent, text: string, x: number, base: number, w: number): CanvasElement {
  const set = typeSetById(c.typeSet) ?? typeSetById("gestao");
  const l = setLine(text, { ...(set?.voices ?? DEFAULT_VOICES).accent, sticker: false }, true, set);
  // Todas as cursivas com a mesma altura de minúscula, seja qual for a fonte.
  const size = Math.floor(Math.min(29 / Math.max(0.3, lineMetrics(l.family, 400, l.italic).x), w / l.em));
  const h = Math.ceil(size * 1.3);
  return {
    ...textEl("note", text, { x, y: base - h, w, h }, { font: l.voice.font, size, weight: 400, italic: l.italic || undefined, color: "pop", lineHeight: 1.3, letterSpacing: trackingOf(l.voice) }),
    ...(l.family ? { webFont: l.family, webFontStyles: l.styles, measured: true } : {}),
  };
}
/** Convite em pílula de tinta cheia. */
export const button = (text: string, box: Frame, o: Partial<CanvasTextEl> = {}): CanvasElement =>
  textEl("cta", text, box, { size: 34, weight: 600, variant: "pill", hug: true, fill: "accent", align: "center", lineHeight: 1.2, ...o });
/** O que vem depois da manchete, sem repetir o botão. */
export function under(c: SlideContent) {
  const s = supportOf(c);
  return s?.role === "cta" ? null : s;
}
export const isPair = (c: SlideContent) => !c.items && Boolean(c.wrong || c.right);
type Row = { role: ContentKey; part?: number; text: string; label?: { role: ContentKey; text: string } };
/** Linhas da página: itens da lista ou os dois lados da comparação. */
export function rowsOf(c: SlideContent, max: number): Row[] {
  if (isPair(c)) {
    return ([["wrong", "wrongLabel", "Antes"], ["right", "rightLabel", "Depois"]] as const)
      .filter(([role]) => c[role])
      .map(([role, labelRole, fallback]) => ({ role, text: c[role]!, label: { role: labelRole, text: c[labelRole] || fallback } }));
  }
  const role: ContentKey = c.items ? "items" : c.body ? "body" : "subtitle";
  return itemsOf(c).slice(0, max).map((text, part) => ({ role, part, text }));
}

/* ---------------------------------------------------------------- layouts */

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function ensaioLayouts(): LayoutDef[] {
  return [
    {
      id: "ens-pedestal", family: "ensaio", label: "Pedestal", hint: "Objeto do nicho num pedestal, com luz de janela e manchete no alto", kinds: ["cover", "cta", "step", "free"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const sup = under(c);
        const base = ctx.aspect === "story" ? H - 330 : H - 96;
        const top = base - 210;
        const size = ctx.aspect === "story" ? 700 : 540;
        const supH = sup ? 116 : 0;
        const els: CanvasElement[] = [
          wall(ctx, "background", 0.78),
          light(ctx, "janela"),
          ...tag(c, a.x, a.y - 8, a.w, { align: "center" }),
          thing(ids[1]!, 172, top + 74, 290, -4),
          shapeEl("decor", "plinth", { x: W / 2 - 250, y: top - 40, w: 500, h: base - top + 40 }, "accentSoft"),
        ];
        const headTop = a.y + (c.eyebrow ? 54 : 0);
        const end = tightHeadline(els, c, { x: 64, y: headTop, w: W - 128, h: top - headTop - size * 0.8 - supH });
        els.push(thing(ids[0]!, W / 2, top - size * 0.4, size, 0));
        if (sup) els.push(para(sup.role, sup.text, { x: 190, y: end + 26, w: W - 380, h: supH - 20 }, { size: 34, weight: 500, align: "center", lineHeight: 1.24 }));
        if (c.cta && c.kind === "cta") els.push(button(c.cta, { x: W / 2 - 300, y: base - 112, w: 600, h: 76 }));
        return { background: "background", texture: "grain", elements: [...els, ...footer(ctx)] };
      },
    },
    {
      id: "ens-cracha", family: "ensaio", label: "Crachá", hint: "Credencial com foto pendurada no cordão", kinds: ["cover", "cta", "image"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const ids = arts(c);
        const w = 744;
        const top = ctx.aspect === "story" ? 400 : 214;
        const h = Math.min(H - top - (ctx.aspect === "story" ? 330 : 118), 1130);
        const x = (W - w) / 2;
        const sup = under(c);
        const picH = Math.round(h * 0.43);
        const supH = sup ? 96 : 20;
        const card: CanvasElement[] = [
          sheet({ x, y: top, w, h }, PAPER, 26),
          shapeEl("decor", "rect", { x: W / 2 - 58, y: top + 26, w: 116, h: 20 }, "#3A342F", { radius: 10 }),
          ...tag(c, x + 40, top + 62, w * 0.6),
          textEl("decor", "Nº 0127", { x: x + w - 240, y: top + 62, w: 200, h: 38 }, { size: 25, weight: 500, align: "right", lineHeight: 1.25 }),
          shot(c, { x: x + 40, y: top + 108, w: w - 80, h: picH }, { radius: 6 }),
        ];
        const y = top + 108 + picH + 26;
        tightHeadline(card, c, { x: x + 40, y, w: w - 80, h: top + h - y - supH - 28 }, { valign: "center" });
        if (sup) {
          card.push(hair(x + 40, top + h - supH - 6, w - 80));
          card.push(para(sup.role, sup.text, { x: x + 40, y: top + h - supH + 12, w: w - 290, h: supH - 26 }, { size: 27, weight: 500, lineHeight: 1.22 }));
          card.push(shapeEl("decor", "barcode", { x: x + w - 220, y: top + h - supH + 14, w: 180, h: 54 }, "#2B2622"));
        }
        const els: CanvasElement[] = [
          wall(ctx, "background", 1.2),
          light(ctx, "folhas", 0.5),
          ...tilt(card, -2.2, W / 2, top),
          shapeEl("decor", "lanyard", { x: W / 2 - 150, y: -60, w: 300, h: top + 108 }, "accent", { borderColor: "accentSoft" }),
          thing(ids[2]!, 118, top + 40 + picH, 290, -8),
        ];
        return { background: "background", texture: "grain", elements: [...els, ...footer(ctx)] };
      },
    },
    {
      id: "ens-capa", family: "ensaio", label: "Capa de revista", hint: "Foto na página inteira com a manchete passando por cima", kinds: ["cover", "image", "cta"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const sup = under(c);
        const els: CanvasElement[] = [shot(c, { x: 0, y: 0, w: W, h: H }, { overlay: 0.35, focusY: 40 })];
        els.push(...tag(c, 64, a.y - 14, 520), textEl("decor", "edição da semana", { x: W - 464, y: a.y - 14, w: 400, h: 38 }, { size: 25, weight: 500, align: "right", lineHeight: 1.25 }));
        els.push(hair(64, a.y + 34, W - 128));
        tightHeadline(els, c, { x: 56, y: a.y + 62, w: W - 112, h: H * (ctx.aspect === "story" ? 0.32 : 0.35) });
        if (sup) els.push(para(sup.role, sup.text, { x: 64, y: a.y + a.h - 96, w: 560, h: 72 }, { size: 31, weight: 500, lineHeight: 1.24, variant: "label", hug: true, fill: PAPER }));
        if (c.cta && c.kind === "cta") els.push(button(c.cta, { x: W - 504, y: a.y + a.h - (sup ? 190 : 96), w: 440, h: 76 }, { align: "right" }));
        return { background: "background", texture: "grain", elements: [...els, ...footer(ctx)] };
      },
    },
    {
      id: "ens-notas", family: "ensaio", label: "Folha com clipe", hint: "Folha de papel presa por um clipe, com a ideia e a lista", kinds: ["step", "checklist", "quote", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const x = 118;
        const w = W - 2 * x;
        const y = a.y + 34;
        const h = a.h - 70;
        const rows = c.items ? rowsOf(c, 5) : [];
        const sup = under(c);
        const pad = 60;
        const page: CanvasElement[] = [
          sheet({ x: x + 18, y: y + 14, w, h }, PAPER_DARK),
          sheet({ x, y, w, h }),
          ...tag(c, x + pad, y + 58, w - 2 * pad - 180),
          ...(c.step ? [textEl("step", c.step, { x: x + w - pad - 160, y: y + 58, w: 160, h: 38 }, { size: 25, weight: 600, align: "right", lineHeight: 1.25 })] : []),
          hair(x + pad, y + 106, w - 2 * pad),
        ];
        const end = tightHeadline(page, c, { x: x + pad - 6, y: y + 142, w: w - 2 * pad + 12, h: rows.length ? h * 0.36 : h * 0.5 }, { align: "left" });
        const ty = end + 50;
        const foot = y + h - 60;
        if (rows.length) {
          const row = Math.min(126, (foot - ty - (c.note ? 70 : 0)) / rows.length);
          rows.forEach((r, i) => {
            page.push(hair(x + pad, ty + i * row, w - 2 * pad, 0.25));
            page.push({ ...para(r.role, r.text, { x: x + pad, y: ty + i * row + 14, w: w - 2 * pad, h: row - 20 }, { part: r.part, size: 42, weight: 500, lineHeight: 1.2 }) });
          });
          if (c.note) page.push(scrawl(c, c.note, x + pad, foot + 4, 440));
        } else {
          if (sup) page.push(para(sup.role, sup.text, { x: x + pad, y: ty, w: w - 2 * pad - 20, h: 280 }, { size: 47, weight: 400, lineHeight: 1.3 }));
          if (c.note && sup?.role !== "note") page.push(scrawl(c, c.note, x + pad, foot, 430));
        }
        const els: CanvasElement[] = [
          wall(ctx, "background", 1.2),
          light(ctx, "folhas", 0.55),
          ...tilt(page, 1.4, W / 2, y + h / 2),
          thing("clipe", W / 2 + 40, y + 6, 170, 6),
          thing(ids[0]!, W - 190, y + h - 130, rows.length ? 340 : 460, 6),
        ];
        return { background: "background", texture: "grain", elements: [...els, ...footer(ctx)] };
      },
    },
    {
      id: "ens-paragrafo", family: "ensaio", label: "Página de livro", hint: "Número grande, manchete à esquerda e texto em coluna, com objeto ao lado", kinds: ["step", "free", "quote"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const sup = under(c);
        const els: CanvasElement[] = [wall(ctx, "background", 0.8), light(ctx, "janela", 0.45)];
        els.push(...tag(c, 64, a.y - 14, 600), hair(64, a.y + 34, W - 128));
        if (c.step) els.push(textEl("step", c.step, { x: W - 364, y: a.y - 14, w: 300, h: 38 }, { size: 25, weight: 600, align: "right", lineHeight: 1.25 }));
        const end = tightHeadline(els, c, { x: 58, y: a.y + 72, w: W - 116, h: a.h * 0.5 }, { align: "left" });
        const size = ctx.aspect === "story" ? 700 : 600;
        const by = Math.max(end + 60, a.y + a.h - 470);
        els.push(thing(ids[0]!, W - size * 0.42, a.y + a.h - size * 0.42, size, 5));
        if (sup) els.push(para(sup.role, sup.text, { x: 64, y: by, w: 470, h: a.y + a.h - by - 120 }, { size: 45, weight: 500, lineHeight: 1.28 }));
        if (c.note && sup?.role !== "note") els.push(scrawl(c, c.note, 64, a.y + a.h, 450));
        return { background: "background", texture: "grain", elements: [...els, ...footer(ctx)] };
      },
    },
    {
      id: "ens-circulo", family: "ensaio", label: "Disco", hint: "Frase maior que o disco de cor, com o objeto apoiado nele", kinds: ["quote", "step", "cta", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const sup = under(c);
        const d = 900;
        const cy = a.y + a.h * 0.44;
        const els: CanvasElement[] = [
          wall(ctx, "background", 1.2),
          shapeEl("decor", "circle", { x: W / 2 - d / 2, y: cy - d / 2, w: d, h: d }, "accentSoft"),
          light(ctx, "folhas", 0.5),
          ...tag(c, a.x, a.y - 14, a.w, { align: "center" }),
        ];
        tightHeadline(els, c, { x: 84, y: cy - 380, w: W - 168, h: 660 }, { valign: "center" });
        els.push(thing(ids[0]!, W * 0.7, a.y + a.h - 190, 440, 7));
        if (sup) els.push(para(sup.role, sup.text, { x: 72, y: a.y + a.h - 170, w: 440, h: 160 }, { size: 38, weight: 500, lineHeight: 1.28 }));
        if (c.cta && c.kind === "cta") els.push(button(c.cta, { x: 72, y: a.y + a.h - 262, w: 460, h: 76 }, { align: "left" }));
        return { background: "background", texture: "grain", elements: [...els, ...footer(ctx)] };
      },
    },
    {
      id: "ens-comanda", family: "ensaio", label: "Recibo", hint: "Recibo comprido com itens, total e código de barras", kinds: ["checklist", "before_after", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const w = 690;
        const h = Math.min(a.h - 8, 1240);
        const x = 96;
        const y = a.y + (a.h - h) / 2;
        const pad = 50;
        const pair = isPair(c);
        const rows = rowsOf(c, 6);
        const slip: CanvasElement[] = [
          shapeEl("decor", "receipt", { x, y, w, h }, PAPER),
          shapeEl("decor", "rect", { x: x + 6, y: y + 34, w: w - 12, h: h - 68 }, PAPER),
          ...tag(c, x + pad, y + 54, w * 0.55),
          textEl("decor", "nº 027", { x: x + w - pad - 200, y: y + 54, w: 200, h: 38 }, { size: 25, weight: 500, align: "right", lineHeight: 1.25 }),
          shapeEl("decor", "dashed", { x: x + pad, y: y + 104, w: w - 2 * pad, h: 3 }, "contrast", { opacity: 0.5 }),
        ];
        const end = tightHeadline(slip, c, { x: x + pad - 4, y: y + 138, w: w - 2 * pad + 8, h: h * 0.27 }, {});
        const top = end + 44;
        const foot = 176;
        const row = Math.min(pair ? 280 : 124, (y + h - top - foot) / Math.max(1, rows.length));
        rows.forEach((r, i) => {
          const ry = top + i * row;
          slip.push(shapeEl("decor", "dashed", { x: x + pad, y: ry, w: w - 2 * pad, h: 3 }, "contrast", { opacity: 0.35 }));
          if (r.label) slip.push(textEl(r.label.role, r.label.text, { x: x + pad, y: ry + 20, w: w - 2 * pad, h: 80 }, { font: "script", size: 66, weight: 400, color: "pop", lineHeight: 1.15 }));
          else slip.push(textEl("decor", String(i + 1).padStart(2, "0"), { x: x + pad, y: ry + 16, w: 70, h: 50 }, { size: 32, weight: 500, color: "pop", lineHeight: 1.45 }));
          slip.push(para(r.role, r.text, { x: x + pad + (r.label ? 0 : 80), y: ry + (r.label ? 98 : 14), w: w - 2 * pad - (r.label ? 30 : 100), h: row - (r.label ? 106 : 18) }, { part: r.part, size: r.label ? 43 : 38, weight: 500, lineHeight: 1.26 }));
        });
        const by = y + h - foot + 10;
        slip.push(hair(x + pad, by, w - 2 * pad, 0.9));
        if (c.note) slip.push(para("note", c.note, { x: x + pad, y: by + 22, w: w - 2 * pad - 220, h: 80 }, { size: 30, weight: 600, lineHeight: 1.22 }));
        slip.push(shapeEl("decor", "barcode", { x: x + w - pad - 190, y: by + 24, w: 190, h: 70 }, "#2B2622"));
        const els: CanvasElement[] = [
          wall(ctx, "background", 1.2),
          light(ctx, "janela", 0.55),
          ...tilt(slip, -2, x + w / 2, y + h / 2),
          thing(ids[0]!, W - 160, y + h * 0.72, 410, 9),
          thing(ids[1]!, W - 140, y + 210, 270, -8),
        ];
        return { background: "background", texture: "grain", elements: [...els, ...footer(ctx)] };
      },
    },
    {
      id: "ens-selo", family: "ensaio", label: "Selo postal", hint: "Foto num selo picotado, com a manchete embaixo", kinds: ["cover", "quote", "image", "cta"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const sup = under(c);
        const w = 730;
        const h = Math.round(a.h * 0.55);
        const x = W - w - 70;
        const y = a.y + 6;
        const stamp: CanvasElement[] = [
          shapeEl("decor", "postage", { x, y, w, h }, PAPER),
          shot(c, { x: x + 42, y: y + 42, w: w - 84, h: h - 84 }),
        ];
        const els: CanvasElement[] = [wall(ctx, "background", 1.2), light(ctx, "folhas", 0.5), ...tilt(stamp, 2.4, x + w / 2, y + h / 2)];
        els.push(thing(arts(c)[2]!, 176, y + h - 130, 320, -8));
        const supH = sup || c.cta ? 108 : 0;
        const headTop = y + h + 16;
        tightHeadline(els, c, { x: 72, y: headTop + 26, w: W - 144, h: a.y + a.h - headTop - 58 - supH }, { valign: "center" });
        if (sup) els.push(para(sup.role, sup.text, { x: 72, y: a.y + a.h - supH + 10, w: c.kind === "cta" && c.cta ? 430 : 620, h: supH - 16 }, { size: 31, weight: 500, lineHeight: 1.26 }));
        if (c.cta && c.kind === "cta") els.push(button(c.cta, { x: W - 532, y: a.y + a.h - 92, w: 460, h: 76 }, { align: "right" }));
        els.push(...tag(c, 72, a.y - 14, 260));
        return { background: "background", texture: "grain", elements: [...els, ...footer(ctx)] };
      },
    },
    {
      id: "ens-folha", family: "ensaio", label: "Fichário", hint: "Folha furada com número, manchete, texto e foto pequena", kinds: ["step", "before_after", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const x = 128;
        const y = a.y - 20;
        const h = a.h + 10;
        const w = W - x - 56;
        const pad = 58;
        const els: CanvasElement[] = [
          wall(ctx, "accentSoft", 1.2),
          light(ctx, "janela", 0.4),
          sheet({ x: x + 16, y: y + 10, w, h }, PAPER_DARK, 8),
          sheet({ x, y, w, h }, PAPER, 8),
          shapeEl("decor", "binder-rings", { x: x - 78, y: y + 70, w: 140, h: h - 140 }, "muted"),
          ...tag(c, x + pad + 26, y + 46, 500),
        ];
        const ix = x + pad + 26;
        const iw = w - pad * 2 - 26;
        if (c.step) els.push(textEl("step", c.step, { x: ix + iw - 200, y: y + 46, w: 200, h: 38 }, { size: 25, weight: 600, align: "right", lineHeight: 1.25 }));
        els.push(hair(ix, y + 94, iw));
        const pair = isPair(c);
        const end = tightHeadline(els, c, { x: ix - 4, y: y + 130, w: iw + 8, h: h * (pair ? 0.28 : 0.42) }, { align: "left" });
        if (pair) {
          const top = end + 44;
          const rows = rowsOf(c, 2);
          const row = (y + h - top - (c.note ? 100 : 40)) / rows.length;
          rows.forEach((r, i) => {
            const ry = top + i * row;
            els.push(hair(ix, ry, iw, 0.3));
            els.push(textEl(r.label!.role, r.label!.text, { x: ix, y: ry + 22, w: iw * 0.6, h: 84 }, { font: "script", size: 72, weight: 400, color: "pop", lineHeight: 1.15 }));
            els.push(para(r.role, r.text, { x: ix, y: ry + 108, w: iw - 260, h: row - 124 }, { size: 43, weight: 500, lineHeight: 1.28 }));
            els.push(thing(ids[i]!, ix + iw - 100, ry + row / 2 + 16, 250, i ? 6 : -6));
          });
          if (c.note) els.push(para("note", c.note, { x: ix, y: y + h - 88, w: iw, h: 52 }, { size: 30, weight: 600, lineHeight: 1.22 }));
        } else {
          const sup = under(c);
          const top = end + 44;
          const picH = Math.min(420, y + h - top - 60);
          els.push(shot(c, { x: ix + iw - 350, y: y + h - picH - 56, w: 350, h: picH }, { radius: 4 }));
          if (sup) els.push(para(sup.role, sup.text, { x: ix, y: y + h - picH - 60, w: iw - 380, h: picH - 110 }, { size: 42, weight: 500, lineHeight: 1.28 }));
          if (c.note && sup?.role !== "note") els.push(scrawl(c, c.note, ix, y + h - 54, iw - 380));
          els.push(thing("clipe", ix + iw - 80, y + h - picH - 60, 130, 8));
        }
        return { background: "accentSoft", texture: "grain", elements: [...els, ...footer(ctx)] };
      },
    },
    {
      id: "ens-envelope", family: "ensaio", label: "Envelope", hint: "Cartão saindo do envelope, com a frase escrita", kinds: ["quote", "cta", "cover", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const sup = under(c);
        const w = 860;
        const x = (W - w) / 2;
        const eh = 470;
        const ey = a.y + a.h - eh - 10;
        const cardY = a.y + 20;
        const cardH = ey - cardY + 170;
        const els: CanvasElement[] = [
          wall(ctx, "background", 1.2),
          light(ctx, "folhas", 0.55),
          shapeEl("decor", "envelope-back", { x, y: ey - eh * (280 / 480), w, h: eh * (760 / 480) }, "accent", { borderColor: "accentSoft" }),
          sheet({ x: x + 60, y: cardY, w: w - 120, h: cardH }),
          ...tag(c, x + 110, cardY + 44, w - 220, { align: "center" }),
        ];
        const hy = cardY + (c.eyebrow ? 108 : 56);
        const supH = sup ? 104 : 0;
        const end = tightHeadline(els, c, { x: x + 104, y: hy, w: w - 208, h: ey + 40 - hy - supH }, { valign: "center" });
        if (sup) els.push(para(sup.role, sup.text, { x: x + 150, y: Math.min(end + 34, ey + 44 - supH), w: w - 300, h: supH - 10 }, { size: 33, weight: 500, align: "center", lineHeight: 1.26 }));
        els.push(shapeEl("decor", "envelope-front", { x, y: ey, w, h: eh }, "accent", { borderColor: "accentSoft" }));
        els.push(thing(ids[0]!, W - 190, ey + eh - 150, 380, 8));
        if (c.cta && c.kind === "cta") els.push(button(c.cta, { x: x + 30, y: ey + eh - 124, w: 470, h: 76 }, { align: "left", fill: PAPER }));
        return { background: "background", texture: "grain", elements: [...els, ...footer(ctx)] };
      },
    },
    {
      id: "ens-metades", family: "ensaio", label: "Duas metades", hint: "Página partida em duas cores: um lado e o outro", kinds: ["before_after", "checklist"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const rows = isPair(c) ? rowsOf(c, 2) : rowsOf(c, 2).map((r, i) => ({ ...r, label: { role: "decor" as ContentKey, text: String(i + 1).padStart(2, "0") } }));
        const headH = a.h * 0.3;
        const els: CanvasElement[] = [wall(ctx, "background", 1.2), ...tag(c, 64, a.y - 14, 600)];
        tightHeadline(els, c, { x: 58, y: a.y + (c.eyebrow ? 44 : 0), w: W - 116, h: headH - 60 }, { valign: "center" });
        const top = a.y + headH + 16;
        const half = W / 2;
        const bottom = H;
        els.push(shapeEl("decor", "rect", { x: 0, y: top, w: half, h: bottom - top }, "surface", { radius: 0 }), shapeEl("decor", "rect", { x: half, y: top, w: half, h: bottom - top }, "accentSoft", { radius: 0 }));
        rows.forEach((r, i) => {
          const px = i * half + 58;
          const pw = half - 108;
          els.push(textEl(r.label!.role, r.label!.text, { x: px, y: top + 42, w: pw, h: 104 }, { font: "script", size: 84, weight: 400, color: "pop", lineHeight: 1.15 }));
          els.push(para(r.role, r.text, { x: px, y: top + 156, w: pw, h: a.y + a.h - top - 156 - 350 }, { part: r.part, size: 46, weight: 500, lineHeight: 1.28 }));
          els.push(thing(ids[1 - i]!, i * half + half / 2, a.y + a.h - 178, 380, i ? 5 : -5));
        });
        els.push(light(ctx, "janela", 0.35));
        if (c.note) els.push({ ...textEl("note", c.note, { x: 190, y: top - 36, w: W - 380, h: 70 }, { size: 29, weight: 600, variant: "pill", hug: true, fill: "accent", align: "center", lineHeight: 1.2 }) });
        return { background: "background", texture: "grain", elements: [...els, ...footer(ctx)] };
      },
    },
    {
      id: "ens-lista", family: "ensaio", label: "Índice", hint: "Lista como índice de revista, com fio entre as linhas e objeto grande", kinds: ["checklist", "step", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const rows = rowsOf(c, 5);
        const els: CanvasElement[] = [wall(ctx, "background", 1.2), light(ctx, "janela", 0.45), ...tag(c, 64, a.y - 14, 600)];
        const size = ctx.aspect === "story" ? 520 : 400;
        tightHeadline(els, c, { x: 58, y: a.y + 50, w: W - 116, h: a.h * 0.36 }, { align: "left" });
        const listTop = a.y + a.h * 0.36 + 96;
        const row = Math.min(150, (a.y + a.h - listTop - 20) / Math.max(1, rows.length));
        rows.forEach((r, i) => {
          const y = listTop + i * row;
          els.push(hair(64, y, W - 128, 0.55));
          els.push(textEl(r.label ? r.label.role : "decor", r.label ? r.label.text : String(i + 1), { x: 64, y: y + 8, w: r.label ? 260 : 100, h: row - 14 }, { font: r.label ? "script" : "serif", size: r.label ? 54 : Math.min(76, row * 0.6), weight: 400, color: "pop", lineHeight: 1.15 }));
          const tx = r.label ? 340 : 176;
          els.push({ ...para(r.role, r.text, { x: tx, y: y + 22, w: W - tx - (r.label ? 72 : size * 0.72), h: row - 30 }, { part: r.part, size: 44, weight: 500, lineHeight: 1.18 }) });
        });
        if (!isPair(c)) els.push(thing(ids[0]!, W - size * 0.42, a.y + a.h - size * 0.55, size, 6));
        return { background: "background", texture: "grain", elements: [...els, ...footer(ctx)] };
      },
    },
    {
      id: "ens-recortes", family: "ensaio", label: "Tiras de papel", hint: "Cada linha da frase numa tira de papel recortada", kinds: ["quote", "cover", "cta", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const sup = under(c);
        const draft: CanvasElement[] = [];
        tightHeadline(draft, c, { x: 150, y: 0, w: W - 300, h: a.h * 0.44 }, { max: 230, color: "contrast", accent: "pop" });
        const texts = (draft as CanvasTextEl[]).sort((p, q) => (p.part ?? 0) - (q.part ?? 0));
        const strips = texts.map(t => Math.round(t.size * 1.16));
        const total = strips.reduce((s, h) => s + h - 10, 0);
        let y = a.y + a.h * 0.4 - total / 2;
        const fills: CanvasColor[] = [PAPER, "accent", PAPER_DARK, PAPER];
        const els: CanvasElement[] = [wall(ctx, "background", 1.2), light(ctx, "folhas", 0.5), ...tag(c, a.x, a.y - 14, a.w, { align: "center" })];
        els.push(thing(ids[1]!, 190, a.y + 160, 300, -10));
        texts.forEach((t, i) => {
          const h = strips[i]!;
          const em = measuredWidth(t.webFont, t.weight, Boolean(t.italic), t.upper ? t.text.toUpperCase() : t.text, t.letterSpacing ?? 0);
          const w = Math.min(W - 96, Math.round((em ? em * t.size : t.w) + 84));
          const x = (W - w) / 2 + (i % 2 ? 26 : -22);
          els.push(...tilt([
            shapeEl("decor", "rect", { x, y, w, h }, fills[i % fills.length]!, { shadow: "soft", radius: 2 }),
            { ...t, variant: "plain" as const, fill: undefined, x: Math.round(x + (w - t.w) / 2), y: Math.round(y + h / 2 - t.h / 2), rotation: 0 },
          ], [-1.6, 1.4, -0.8, 1.8, -1.2][i % 5]!, W / 2, y + h / 2));
          y += h - 10;
        });
        els.push(thing(ids[0]!, W - 230, a.y + a.h - 190, 400, 6));
        if (sup) els.push(para(sup.role, sup.text, { x: 72, y: a.y + a.h - 200, w: 500, h: 170 }, { size: 40, weight: 500, lineHeight: 1.28 }));
        if (c.cta && c.kind === "cta") els.push(button(c.cta, { x: 72, y: a.y + a.h - 296, w: 460, h: 76 }, { align: "left" }));
        return { background: "background", texture: "grain", elements: [...els, ...footer(ctx)] };
      },
    },
    {
      id: "ens-agenda", family: "ensaio", label: "Agenda", hint: "Página de agenda com horários e compromissos", kinds: ["checklist", "step", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const rows = rowsOf(c, 5);
        const x = 64;
        const w = W - 128;
        const els: CanvasElement[] = [wall(ctx, "background", 1.2), light(ctx, "folhas", 0.5)];
        const headH = a.h * 0.32;
        els.push(...tag(c, 64, a.y - 14, 600));
        tightHeadline(els, c, { x: 58, y: a.y + (c.eyebrow ? 46 : 0), w: W - 116, h: headH - 40 }, { valign: "center" });
        const y = a.y + headH + 40;
        const h = a.y + a.h - y;
        els.push(sheet({ x, y, w, h }, PAPER, 18));
        const days = ["seg", "ter", "qua", "qui", "sex"];
        days.forEach((d, i) => {
          const dx = x + 40 + i * 96;
          if (i === 1) els.push(shapeEl("decor", "rect", { x: dx - 4, y: y + 28, w: 84, h: 50 }, "accent", { radius: 25 }));
          els.push(textEl("decor", d, { x: dx, y: y + 34, w: 76, h: 38 }, { size: 25, weight: 600, align: "center", lineHeight: 1.45 }));
        });
        const top = y + 104;
        const row = (h - 124) / Math.max(1, rows.length);
        rows.forEach((r, i) => {
          const ry = top + i * row;
          els.push(hair(x + 40, ry, w - 80, 0.25));
          els.push(textEl("decor", `${9 + i * 2}h`, { x: x + 40, y: ry + 14, w: 100, h: 50 }, { size: 33, weight: 500, lineHeight: 1.4 }));
          els.push(shapeEl("decor", "rect", { x: x + 150, y: ry + 12, w: 6, h: Math.min(row - 24, 80) }, i % 2 ? "accentSoft" : "accent", { radius: 3 }));
          els.push(para(r.role, r.text, { x: x + 180, y: ry + 14, w: w - 180 - 250, h: row - 20 }, { part: r.part, size: 43, weight: 500, lineHeight: 1.22 }));
        });
        els.push(thing(ids[0]!, W - 190, y + h - 150, 370, 7));
        return { background: "background", texture: "grain", elements: [...els, ...footer(ctx)] };
      },
    },
    {
      id: "ens-cartaz", family: "ensaio", label: "Cartaz", hint: "Fundo na cor de destaque, manchete enorme e objetos no rodapé", kinds: ["cta", "quote", "cover"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const sup = under(c);
        const bottom = a.y + a.h;
        const els: CanvasElement[] = [
          shapeEl("decor", "rect", { x: 0, y: 0, w: W, h: ctx.H }, "accent"),
          light(ctx, "janela", 0.4),
          ...tag(c, a.x, a.y - 14, a.w, { align: "center" }),
        ];
        const end = tightHeadline(els, c, { x: 56, y: a.y + (c.eyebrow ? 50 : 10), w: W - 112, h: a.h * (c.cta ? 0.48 : 0.56) }, { max: 360 });
        els.push(thing(ids[1]!, 200, bottom - 180, 370, -7), thing(ids[2]!, W - 190, bottom - 180, 350, 8), thing(ids[0]!, W / 2, bottom - 215, 500, 0));
        if (sup) els.push(para(sup.role, sup.text, { x: 180, y: end + 36, w: W - 360, h: c.cta ? 60 : 110 }, { size: 38, weight: 500, align: "center", lineHeight: 1.28 }));
        if (first(c.cta)) els.push(button(c.cta!, { x: 180, y: end + (sup ? 112 : 44), w: W - 360, h: 76 }, { fill: "background" }));
        return { background: "accent", texture: "grain", elements: [...els, ...footer(ctx)] };
      },
    },
  ];
}
