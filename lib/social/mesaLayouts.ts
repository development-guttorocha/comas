import {
  first, imageEl, listLines, measureTextHeight, shapeEl, splitChunks, textEl,
  type CanvasColor, type CanvasElement, type CanvasFont, type CanvasImageEl, type CanvasRole, type CanvasTextEl,
  type ContentKey, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { objectsFor } from "./nicheObjects";

/**
 * Mesa Criativa: composições com objetos de mesa (crachá, bloco de notas, pasta, envelope, selo…)
 * e objetos do nicho em adesivo. Nenhuma fala de um assunto específico: textos, objetos (`content.art`),
 * fontes (`content.typeSet`) e paleta vêm de fora, então a mesma página serve a qualquer nicho.
 */

/* ---------------------------------------------------------------- texto */

export const headOf = (c: SlideContent) => first(c.title, c.quote, c.body, c.items?.split("\n")[0]) || "Uma ideia de cada vez";
export const headRole = (c: SlideContent): ContentKey => (c.title ? "title" : c.quote ? "quote" : c.body ? "body" : "title");

/** Texto de apoio que ainda não apareceu na manchete. */
export function supportOf(c: SlideContent): { role: ContentKey; text: string } | null {
  const head = headOf(c);
  for (const role of ["subtitle", "body", "author", "note", "cta"] as const) {
    const text = c[role]?.trim();
    if (text && text !== head) return { role, text };
  }
  return null;
}

/** Itens da página, com qualquer tipo de conteúdo: lista, par antes/depois ou frases do corpo. */
export function itemsOf(c: SlideContent): string[] {
  if (c.items) return listLines(c.items);
  const body = first(c.body, c.subtitle, c.note);
  return body ? body.split(/(?<=[.!?])\s+/).filter(Boolean) : [];
}

/** Largura média da letra que o editor usa para encolher texto (não pode ser menor que a dele). */
export const FIT: Record<CanvasFont, number> = { display: 0.68, hand: 0.48, serif: 0.56, condensed: 0.44, mono: 0.64, sans: 0.55, script: 0.55 };

type Voice = { font: CanvasFont; weight: number; boost: number; italic?: boolean; color?: CanvasColor };
/** Vozes da manchete misturada: a cada linha, uma letra diferente. */
const VOICES: Record<"pop" | "revista" | "bloco" | "bordado" | "setenta", Voice[]> = {
  pop: [{ font: "sans", weight: 300, boost: 0.82 }, { font: "sans", weight: 800, boost: 1 }, { font: "script", weight: 400, boost: 1.3, color: "pop" }, { font: "serif", weight: 500, boost: 0.95 }],
  revista: [{ font: "serif", weight: 400, boost: 1 }, { font: "script", weight: 400, boost: 1.32, color: "pop" }, { font: "serif", weight: 400, boost: 1, italic: true }, { font: "sans", weight: 300, boost: 0.8 }],
  bloco: [{ font: "sans", weight: 800, boost: 1 }, { font: "script", weight: 400, boost: 1.3, color: "pop" }, { font: "sans", weight: 800, boost: 1 }, { font: "serif", weight: 500, boost: 0.95 }],
  bordado: [{ font: "script", weight: 400, boost: 1.2, color: "pop" }, { font: "sans", weight: 600, boost: 0.9 }, { font: "sans", weight: 600, boost: 0.9 }],
  setenta: [{ font: "display", weight: 400, boost: 1 }, { font: "display", weight: 400, boost: 1, color: "pop" }],
};

/** Divide a frase em `n` linhas de comprimento parecido, sem deixar artigo ou preposição pendurado. */
export function balance(text: string, n: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= n) return n >= 3 && words.length > 1 ? words : [text];
  const target = text.length / n;
  let best: string[] = [];
  let bestCost = Infinity;
  for (let max = Math.ceil(target); max <= Math.ceil(target * 1.8); max++) {
    const lines = splitChunks(text, max, n);
    if (lines.length > n) continue;
    const cost = Math.max(...lines.map(l => l.length)) + (n - lines.length) * 3;
    if (cost < bestCost) { bestCost = cost; best = lines; }
  }
  return best.length ? best : splitChunks(text, Math.ceil(target * 1.3), n);
}

type HeadOpts = { voice?: keyof typeof VOICES; align?: "left" | "center" | "right"; max?: number; color?: CanvasColor; valign?: "top" | "center" | "bottom"; /** Contorno de adesivo nas linhas cursivas (ou em todas, se não houver cursiva). */ contour?: CanvasColor };

/**
 * Manchete em camadas: cada linha com uma letra, a cursiva maior e montada sobre as vizinhas.
 * Devolve o fim (y) do bloco. As linhas usam a caixa inteira, então texto maior só encolhe a letra.
 */
export function mixHeadline(els: CanvasElement[], c: SlideContent, box: Frame, o: HeadOpts = {}): number {
  const text = headOf(c).replace(/\s+/g, " ");
  const role = headRole(c);
  const voices = VOICES[o.voice ?? "pop"];
  const words = text.split(" ").length;
  let best: { lines: string[]; sizes: number[]; total: number; area: number } | null = null;
  for (let n = words === 1 ? 1 : 2; n <= Math.min(5, Math.max(1, words)); n++) {
    const lines = balance(text, n);
    const raw = lines.map((ln, i) => {
      const v = voices[i % voices.length]!;
      return Math.min((o.max ?? 170) * v.boost, (box.w - 12) / ((ln.length + 0.4) * FIT[v.font]));
    });
    // Linhas curtas não disparam: no máximo 1,5x a menor.
    const cap = Math.min(...raw) * 1.5;
    const sizes = raw.map((s, i) => Math.min(s, cap * voices[i % voices.length]!.boost));
    const total = sizes.reduce((acc, s, i) => acc + s * advance(voices[i % voices.length]!), 0);
    const k = Math.min(1, box.h / total);
    // Uma preposição sozinha numa linha lê mal: só vence se não houver outra quebra.
    const weak = n > 1 && lines.some(ln => ln.length <= 3 && /^(a|o|e|é|as|os|um|de|da|do|em|no|na|com|por|que|uma|sem)$/i.test(ln));
    const area = sizes.reduce((acc, s, i) => acc + (s * k) ** 2 * lines[i]!.length, 0) * (weak ? 0.35 : 1);
    if (!best || area > best.area) best = { lines, sizes: sizes.map(s => s * k), total: total * k, area };
  }
  const { lines, sizes, total } = best!;
  let y = box.y + (o.valign === "center" ? (box.h - total) / 2 : o.valign === "bottom" ? box.h - total : 0);
  const made: CanvasTextEl[] = [];
  lines.forEach((ln, i) => {
    const v = voices[i % voices.length]!;
    const size = Math.max(26, Math.floor(sizes[i]!));
    const step = size * advance(v);
    // Caixa mais alta que a linha: acentos e laços da cursiva não são cortados.
    const h = Math.ceil(size * 1.62);
    made.push({
      ...textEl(role, ln, { x: box.x, y: y + step / 2 - h / 2, w: box.w, h }, {
        part: i, font: v.font, size, weight: v.weight, italic: v.italic, align: o.align ?? "center", lineHeight: 1.55,
        color: v.color && !o.color ? v.color : (o.color ?? "contrast"), letterSpacing: v.font === "sans" ? -0.045 : v.font === "serif" ? -0.02 : 0,
      } as Partial<CanvasTextEl>),
      ...(v.font === "script" ? { rotation: -4 } : {}),
      ...(o.contour && (v.font === "script" || !voices.some(x => x.font === "script")) ? { variant: "contour" as const, fill: o.contour } : {}),
    });
    y += step;
  });
  // A cursiva fica por cima das linhas vizinhas.
  els.push(...made.filter(e => e.font !== "script"), ...made.filter(e => e.font === "script"));
  return Math.round(y);
}
const advance = (v: Voice) => (v.font === "script" ? 0.74 : v.font === "serif" ? 0.96 : 0.92);

/** Texto corrido que encolhe até caber na altura dada. */
export function para(role: CanvasRole, text: string, box: Frame, o: Partial<CanvasTextEl> & { size: number }): CanvasTextEl {
  let size = o.size;
  const lh = o.lineHeight ?? 1.32;
  const hOf = (s: number) => measureTextHeight(text, { w: box.w, size: s * 1.06, font: o.font, lineHeight: lh, variant: o.variant, upper: o.upper });
  while (size > 24 && hOf(size) > box.h) size -= 2;
  const h = Math.min(box.h, hOf(size) + 12);
  return textEl(role, text, { ...box, h }, { ...o, size, lineHeight: lh });
}

/** Gira um grupo de elementos em torno de um centro comum. */
export function tilt(els: CanvasElement[], deg: number, cx: number, cy: number): CanvasElement[] {
  const t = (deg * Math.PI) / 180;
  return els.map(el => {
    const dx = el.x + el.w / 2 - cx;
    const dy = el.y + el.h / 2 - cy;
    const nx = cx + dx * Math.cos(t) - dy * Math.sin(t);
    const ny = cy + dx * Math.sin(t) + dy * Math.cos(t);
    return { ...el, x: Math.round(nx - el.w / 2), y: Math.round(ny - el.h / 2), rotation: Math.round((el.rotation + deg) * 10) / 10 };
  });
}

/* ---------------------------------------------------------------- peças */

export const arts = (c: SlideContent, n = 3) => objectsFor(c.art, `${headOf(c)} ${c.eyebrow ?? ""} ${c.subtitle ?? ""} ${c.body ?? ""}`, n);

export function sticker(id: string, x: number, y: number, size: number, rotation = 0, fill: CanvasColor = "accent", soft: CanvasColor = "accentSoft"): CanvasElement {
  return shapeEl("decor", "sticker", { x: x - size / 2, y: y - size / 2, w: size, h: size }, fill, { glyph: id, borderColor: soft, rotation });
}
export const star = (x: number, y: number, size: number, fill: CanvasColor, rotation = 0) =>
  shapeEl("decor", "star-puffy", { x: x - size / 2, y: y - size / 2, w: size, h: size }, fill, { rotation });

/** Foto da página ou, sem foto, os objetos do nicho posados. */
export function photo(c: SlideContent, box: Frame, o: Partial<CanvasImageEl> = {}): CanvasImageEl {
  return imageEl("image", c.image ?? "", box, { art: arts(c).join(","), ...o });
}

export function ghost(c: SlideContent, box: Frame, color: CanvasColor = "contrast", opacity = 0.13): CanvasElement {
  return shapeEl("decor", "ghost-text", box, color, { glyph: headOf(c).toLowerCase().replace(/[{}|*=_]/g, "").slice(0, 60), opacity });
}

export function mesaChrome(ctx: LayoutCtx): CanvasElement[] {
  const y = ctx.H - (ctx.aspect === "story" ? 200 : 74);
  return [
    textEl("chrome", "{{handle}}", { x: 72, y, w: 460, h: 36 }, { size: 23, weight: 600, lineHeight: 1.2 }),
    textEl("chrome", "{{counter}}", { x: ctx.W - 72 - 240, y, w: 240, h: 36 }, { size: 23, weight: 600, align: "right", lineHeight: 1.2 }),
  ];
}

export function eyebrow(c: SlideContent, box: Frame, o: Partial<CanvasTextEl> = {}): CanvasElement[] {
  if (!c.eyebrow) return [];
  return [textEl("eyebrow", c.eyebrow, box, { size: 26, weight: 700, variant: "pill", hug: true, fill: "surface", align: "center", lineHeight: 1.1, ...o })];
}

/** Área livre: respeita topo e rodapé do Instagram nos stories. */
export function area(ctx: LayoutCtx): Frame {
  const top = ctx.aspect === "story" ? 220 : 72;
  const bottom = ctx.aspect === "story" ? 240 : 104;
  return { x: 72, y: top, w: ctx.W - 144, h: ctx.H - top - bottom };
}

/* ---------------------------------------------------------------- layouts */

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function mesaLayouts(): LayoutDef[] {
  return [
    {
      id: "mesa-cracha", family: "mesa", label: "Crachá", hint: "Crachá pendurado no cordão, com foto ou objeto e manchete misturada", kinds: ["cover", "cta", "image"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const w = 720;
        const top = ctx.aspect === "story" ? 420 : 250;
        const h = Math.min(H - top - (ctx.aspect === "story" ? 330 : 130), 1060);
        const x = (W - w) / 2;
        const picH = Math.round(h * 0.42);
        const sup = supportOf(c);
        const card: CanvasElement[] = [
          shapeEl("decor", "rect", { x, y: top, w, h }, "surface", { radius: 44, shadow: "note" }),
          shapeEl("decor", "rect", { x: W / 2 - 62, y: top + 28, w: 124, h: 26 }, "background", { radius: 13 }),
          photo(c, { x: x + 36, y: top + 82, w: w - 72, h: picH }, { radius: 26 }),
        ];
        const textTop = top + 82 + picH + 26;
        const supH = sup ? 104 : 0;
        mixHeadline(card, c, { x: x + 40, y: textTop, w: w - 80, h: top + h - textTop - supH - 34 }, { max: 118, valign: "center" });
        if (sup) {
          card.push(shapeEl("decor", "rect", { x, y: top + h - supH, w, h: supH - 44 }, "accent"));
          card.push(shapeEl("decor", "rect", { x, y: top + h - 100, w, h: 100 }, "accent", { radius: 44 }));
          card.push(para(sup.role, sup.text, { x: x + 44, y: top + h - supH + 14, w: w - 88, h: supH - 26 }, { size: 30, weight: 600, align: "center", lineHeight: 1.22 }));
        }
        const els: CanvasElement[] = [
          ghost(c, { x: 0, y: 0, w: W, h: H - (ctx.aspect === "story" ? 220 : 92) }),
          ...tilt(card, 3, W / 2, top),
          shapeEl("decor", "lanyard", { x: W / 2 - 170, y: -60, w: 340, h: top + 116 }, "accent", { borderColor: "surface" }),
          star(118, top + 130, 150, "accentSoft", -14),
          star(W - 104, top + h - 190, 190, "accent", 12),
          star(W - 120, top + 60, 84, "surface", 20),
          sticker(ids[1]!, 140, top + h - 120, 230, -12, "accent", "accentSoft"),
        ];
        els.push(...eyebrow(c, { x: a.x, y: a.y, w: 420, h: 54 }, { align: "left" }));
        return { background: "background", texture: "grain", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "mesa-notas", family: "mesa", label: "Bloco de notas", hint: "Tela do app de notas com a ideia escrita e um objeto saindo do canto", kinds: ["step", "cover", "checklist", "quote", "free"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const h = a.h - (ctx.aspect === "story" ? 200 : 60);
        const y = a.y + (ctx.aspect === "story" ? 90 : 20);
        const x = 92;
        const w = W - 184;
        const card: CanvasElement[] = [
          shapeEl("decor", "rect", { x, y, w, h }, "surface", { radius: 48, shadow: "note" }),
          textEl("decor", "‹  Notas", { x: x + 44, y: y + 40, w: 300, h: 44 }, { size: 31, weight: 600, color: "pop", lineHeight: 1.2 }),
          textEl("decor", "OK", { x: x + w - 244, y: y + 40, w: 200, h: 44 }, { size: 31, weight: 700, color: "pop", align: "right", lineHeight: 1.2 }),
        ];
        let ty = y + 122;
        if (c.eyebrow || c.step) {
          card.push(textEl(c.step ? "step" : "eyebrow", c.step ?? c.eyebrow!, { x: x + 52, y: ty, w: w - 104, h: 46 }, { size: 28, weight: 500, color: "contrast", lineHeight: 1.2 }));
          ty += 56;
        }
        const items = c.items ? listLines(c.items) : [];
        const body = first(c.subtitle, c.body !== headOf(c) ? c.body : undefined);
        const long = items.length > 0 || Boolean(body);
        const headH = Math.round((y + h - ty) * (long ? 0.42 : 0.62));
        const head = para(headRole(c), headOf(c), { x: x + 52, y: ty, w: w - 104, h: headH }, { size: long ? 104 : 124, weight: 800, lineHeight: 1.04, letterSpacing: -0.035 });
        card.push(head);
        ty += head.h + 26;
        const left = y + h - ty - 60;
        if (items.length) {
          const row = Math.min(132, Math.floor(left / items.length));
          items.forEach((it, i) => {
            card.push(shapeEl("decor", "circle", { x: x + 54, y: ty + i * row + 10, w: 38, h: 38 }, i < items.length - 1 ? "accent" : "accentSoft"));
            if (i < items.length - 1) card.push(textEl("decor", "✓", { x: x + 54, y: ty + i * row + 11, w: 38, h: 38 }, { size: 25, weight: 800, align: "center", lineHeight: 1.4 }));
            card.push(para("items", it, { x: x + 112, y: ty + i * row + 4, w: w - 200, h: row - 6 }, { part: i, size: 44, weight: 500, lineHeight: 1.18 }));
          });
        } else if (body) {
          card.push(para(c.subtitle ? "subtitle" : "body", body, { x: x + 52, y: ty, w: w - 104, h: Math.max(80, left - 300) }, { size: 50, weight: 400, lineHeight: 1.36 }));
        }
        const els: CanvasElement[] = [
          ...tilt(card, -2, W / 2, y + h / 2),
          sticker(ids[0]!, W - (items.length ? 150 : 280), y + h - (items.length ? 50 : 170), items.length ? 270 : 500, 9),
          star(84, y + h - 40, 150, "accentSoft", -12),
          star(W - 96, y + 150, 90, "surface", 14),
        ];
        void H;
        return { background: "accent", texture: "grain", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "mesa-pasta", family: "mesa", label: "Pasta de papéis", hint: "Pasta aberta com foto e objetos saindo, manchete na frente", kinds: ["cover", "step", "image"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const fy = Math.round(H * (ctx.aspect === "story" ? 0.47 : 0.45));
        const fh = H - fy - (ctx.aspect === "story" ? 270 : 120);
        const x = 64;
        const w = W - 128;
        const sup = supportOf(c);
        const els: CanvasElement[] = [
          shapeEl("decor", "folder", { x: x + 18, y: fy - 90, w: w - 36, h: fh }, "primary", { flipX: true }),
          { ...shapeEl("decor", "rect", { x: 500, y: a.y + 40, w: 440, h: 560 }, "surface", { shadow: "soft", radius: 6 }), rotation: 9 },
          shapeEl("decor", "ghost-text", { x: 540, y: a.y + 90, w: 350, h: 300 }, "contrast", { glyph: headOf(c).toLowerCase().slice(0, 40), opacity: 0.3, rotation: 9 }),
          { ...photo(c, { x: 150, y: a.y + 30, w: 480, h: 560 }, { borderWidth: 22, borderColor: "white", shadow: "note" }), rotation: -7 },
          sticker(ids[1]!, W - 210, a.y + 330, 300, 12, "accent", "accentSoft"),
          shapeEl("decor", "folder", { x, y: fy, w, h: fh }, "accent"),
          shapeEl("decor", "rect", { x: x + 20, y: fy + 96, w: w - 40, h: fh - 130 }, "accent"),
        ];
        const label = c.step ?? c.eyebrow;
        if (label) {
          els.push(shapeEl("decor", "rect", { x: x + 26, y: fy + 14, w: w * 0.3, h: 46 }, "accent"));
          els.push(textEl(c.step ? "step" : "eyebrow", label, { x: x + 34, y: fy + 16, w: w * 0.3, h: 42 }, { size: 27, weight: 700, lineHeight: 1.3 }));
        }
        const supH = sup ? 120 : 0;
        mixHeadline(els, c, { x: x + 40, y: fy + 104, w: w - 80, h: fh - 140 - supH }, { max: 150, valign: "center" });
        if (sup) els.push(para(sup.role, sup.text, { x: x + 90, y: fy + fh - supH - 16, w: w - 180, h: supH }, { size: 34, weight: 500, align: "center", lineHeight: 1.26 }));
        els.push(star(W - 84, fy + 30, 130, "accentSoft", 14));
        return { background: "background", texture: "dots", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "mesa-capa-foto", family: "mesa", label: "Capa de revista", hint: "Foto ou objeto gigante na página inteira com manchete sobreposta", kinds: ["cover", "image"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const sup = supportOf(c);
        const els: CanvasElement[] = [];
        if (c.image) {
          els.push(imageEl("image", c.image, { x: 0, y: 0, w: W, h: H }, { overlay: 0.42 }));
        } else {
          const s = Math.min(660, H * 0.47);
          els.push(
            ghost(c, { x: 0, y: 0, w: W, h: H - (ctx.aspect === "story" ? 220 : 92) }, "contrast", 0.2),
            shapeEl("decor", "circle", { x: W / 2 - s * 0.54, y: H * 0.64 - s * 0.54, w: s * 1.08, h: s * 1.08 }, "accent"),
            { ...imageEl("image", "", { x: W / 2 - s / 2, y: H * 0.64 - s / 2, w: s, h: s }, { fit: "contain", art: ids[0] }), rotation: -5 },
            sticker(ids[1]!, 150, H * 0.76, 250, -14, "accentSoft", "surface"),
            sticker(ids[2]!, W - 136, H * 0.55, 230, 12, "accentSoft", "surface"),
          );
        }
        els.push(...eyebrow(c, { x: a.x, y: a.y, w: a.w, h: 54 }));
        mixHeadline(els, c, { x: 48, y: a.y + 76, w: W - 96, h: H * 0.64 - Math.min(660, H * 0.47) * 0.54 - a.y - 90 }, { voice: "revista", max: 210, valign: "center" });
        if (sup) els.push(textEl(sup.role, sup.text, { x: 110, y: a.y + a.h - 100, w: W - 220, h: 100 }, { size: 34, weight: 600, variant: "label", hug: true, fill: "surface", align: "center", lineHeight: 1.24 }));
        els.push(star(W - 110, a.y + H * 0.33 + 90, 120, "surface", 16));
        return { background: "background", texture: "grain", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "mesa-playlist", family: "mesa", label: "Player de música", hint: "A ideia como faixa tocando, com capa do disco e controles", kinds: ["cover", "step", "quote"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const w = 760;
        const x = (W - w) / 2;
        const h = Math.min(a.h - 20, 1160);
        const y = a.y + (a.h - h) / 2;
        const cover = Math.round(Math.min(w - 96, h * 0.44));
        const sup = supportOf(c);
        const card: CanvasElement[] = [
          shapeEl("decor", "rect", { x, y, w, h }, "surface", { radius: 56, shadow: "note" }),
          { ...photo(c, { x: x + (w - cover) / 2, y: y + 92, w: cover, h: cover }, { radius: 30 }) },
          textEl(c.eyebrow ? "eyebrow" : "decor", c.eyebrow ?? "Tocando agora", { x: x + 60, y: y + 34, w: w - 120, h: 40 }, { size: 26, weight: 700, align: "center", lineHeight: 1.25 }),
        ];
        const ty = y + 92 + cover + 26;
        const py = y + h - 206;
        const supH = sup ? 112 : 0;
        const head = para(headRole(c), headOf(c), { x: x + 52, y: ty, w: w - 104, h: py - ty - supH - 16 }, { size: 74, weight: 800, lineHeight: 1.04, letterSpacing: -0.035, align: "left" });
        card.push(head);
        if (sup) card.push(para(sup.role, sup.text, { x: x + 52, y: ty + head.h + 6, w: w - 104, h: py - ty - head.h - 18 }, { size: 36, weight: 400, lineHeight: 1.28 }));
        card.push(shapeEl("decor", "player", { x: x + 52, y: py, w: w - 104, h: 178 }, "accent"));
        const els: CanvasElement[] = [
          ghost(c, { x: 0, y: 0, w: W, h: ctx.H - (ctx.aspect === "story" ? 220 : 92) }, "contrast", 0.16),
          ...tilt(card, -3, W / 2, y + h / 2),
          sticker(ids[1]!, W - 128, y + 170, 270, 14, "accent", "accentSoft"),
          star(110, y + h - 210, 170, "accent", -12),
          star(196, y + h - 90, 80, "surface", 16),
        ];
        if (c.step) els.push(textEl("step", c.step, { x: 64, y: y + 90, w: 150, h: 130 }, { size: 74, font: "display", weight: 400, variant: "label", hug: true, fill: "accentSoft", align: "center", lineHeight: 1.1 }));
        return { background: "background", texture: "none", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "mesa-envelope", family: "mesa", label: "Carta no envelope", hint: "Carta saindo do envelope com lacre", kinds: ["quote", "cta", "cover"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const ew = 900;
        const ex = (W - ew) / 2;
        const eh = 430;
        const ey = H - eh - (ctx.aspect === "story" ? 300 : 124);
        const ly = a.y + 10;
        const lw = 740;
        const lx = (W - lw) / 2;
        const lh = ey + 300 - ly;
        const sup = supportOf(c);
        const visible = ey + 44 - ly;
        const letter: CanvasElement[] = [
          shapeEl("decor", "rect", { x: lx, y: ly, w: lw, h: lh }, "surface", { shadow: "soft", radius: 8 }),
          shapeEl("decor", "ornament", { x: lx + 26, y: ly + 26, w: 104, h: 104 }, "accent", { borderColor: "accentSoft" }),
          shapeEl("decor", "ornament", { x: lx + lw - 130, y: ly + 26, w: 104, h: 104 }, "accent", { borderColor: "accentSoft" }),
        ];
        if (c.eyebrow) letter.push(textEl("eyebrow", c.eyebrow, { x: lx + 140, y: ly + 54, w: lw - 280, h: 44 }, { size: 27, weight: 600, align: "center", lineHeight: 1.3 }));
        const supH = sup ? 120 : 0;
        mixHeadline(letter, c, { x: lx + 44, y: ly + 146, w: lw - 88, h: visible - 160 - supH }, { voice: "revista", max: 150, valign: "center" });
        if (sup) letter.push(para(sup.role, sup.text, { x: lx + 80, y: ly + visible - supH, w: lw - 160, h: supH - 6 }, { size: 32, weight: 400, align: "center", lineHeight: 1.3 }));
        const els: CanvasElement[] = [
          shapeEl("decor", "envelope-back", { x: ex, y: ey - 292, w: ew, h: eh + 292 }, "accent"),
          ...tilt(letter, -1.5, W / 2, ey),
          shapeEl("decor", "envelope-front", { x: ex, y: ey, w: ew, h: eh }, "accent", { borderColor: "accentSoft" }),
          shapeEl("decor", "burst", { x: W / 2 - 92, y: ey + 186, w: 184, h: 184 }, "accentSoft", { rotation: 10 }),
          sticker(ids[0]!, W / 2, ey + 278, 128, -6, "accent", "surface"),
          sticker(ids[1]!, W - 116, ey - 60, 220, 14, "accent", "accentSoft"),
          star(96, ey - 90, 130, "accentSoft", -12),
        ];
        return { background: "background", texture: "gingham", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "mesa-selo", family: "mesa", label: "Selo postal", hint: "Selo picotado grande com objeto, manchete e carimbo", kinds: ["quote", "cover", "cta"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const w = 820;
        const h = Math.min(a.h - 30, 1150);
        const x = (W - w) / 2;
        const y = a.y + (a.h - h) / 2;
        const sup = supportOf(c);
        const inner: Frame = { x: x + 50, y: y + 50, w: w - 100, h: h - 100 };
        const artH = Math.round(inner.h * 0.4);
        const stamp: CanvasElement[] = [
          shapeEl("decor", "postage", { x, y, w, h }, "surface"),
          shapeEl("decor", "rect", inner, "accent", { radius: 4 }),
          c.image ? photo(c, { x: inner.x + 24, y: inner.y + 24, w: inner.w - 48, h: artH }, { radius: 4 }) : sticker(ids[0]!, W / 2, inner.y + 24 + artH / 2, artH * 0.98, -6, "accentSoft", "surface"),
        ];
        const supH = sup ? 118 : 24;
        const ty = inner.y + artH + 44;
        mixHeadline(stamp, c, { x: inner.x + 30, y: ty, w: inner.w - 60, h: inner.y + inner.h - ty - supH - 16 }, { voice: "revista", max: 140, valign: "center" });
        if (sup) stamp.push(para(sup.role, sup.text, { x: inner.x + 60, y: inner.y + inner.h - supH, w: inner.w - 120, h: supH - 12 }, { size: 30, weight: 500, align: "center", lineHeight: 1.26 }));
        const els: CanvasElement[] = [
          ghost(c, { x: 0, y: 0, w: W, h: ctx.H - (ctx.aspect === "story" ? 220 : 92) }, "contrast", 0.14),
          ...tilt(stamp, 3, W / 2, y + h / 2),
          shapeEl("decor", "ripples", { x: W - 330, y: y - 20, w: 280, h: 280 }, "contrast", { opacity: 0.34, borderWidth: 7, rotation: -14 }),
          star(112, y + h - 120, 170, "accentSoft", -10),
        ];
        els.push(...eyebrow(c, { x: 60, y: y + 26, w: 460, h: 56 }, { align: "left", fill: "accentSoft" }));
        return { background: "background", texture: "paper", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "mesa-agenda", family: "mesa", label: "Página de agenda", hint: "Planner com argolas: cada item numa linha da agenda", kinds: ["checklist", "step", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const x = 100;
        const w = W - 200;
        const y = a.y + 56;
        const h = a.h - 76;
        const items = itemsOf(c).slice(0, 7);
        const sheet: CanvasElement[] = [
          shapeEl("decor", "rect", { x: x + 16, y: y + 18, w, h }, "accentSoft", { radius: 26 }),
          shapeEl("decor", "rect", { x, y, w, h }, "surface", { radius: 26, shadow: "soft" }),
          shapeEl("decor", "rect", { x, y, w, h: 250 }, "accent", { radius: 26 }),
          shapeEl("decor", "rect", { x, y: y + 224, w, h: 40 }, "surface"),
        ];
        mixHeadline(sheet, c, { x: x + 40, y: y + 44, w: w - 80, h: 172 }, { voice: "bloco", max: 112, valign: "center" });
        let top = y + 256;
        if (c.eyebrow || c.step) {
          sheet.push(textEl(c.step ? "step" : "eyebrow", c.step ?? c.eyebrow!, { x: x + 48, y: top, w: w - 96, h: 48 }, { size: 28, weight: 700, color: "pop", lineHeight: 1.3 }));
          top += 58;
        }
        const noteH = c.note && c.items ? 120 : 24;
        const row = Math.min(150, Math.floor((y + h - top - noteH - 12) / Math.max(1, items.length)));
        const days = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];
        items.forEach((it, i) => {
          const ry = top + i * row;
          sheet.push(shapeEl("decor", "line", { x: x + 40, y: ry, w: w - 80, h: 3 }, "accentSoft"));
          sheet.push(textEl("decor", days[i]!, { x: x + 48, y: ry + row / 2 - 26, w: 116, h: 52 }, { size: 34, weight: 800, color: "pop", lineHeight: 1.4, letterSpacing: -0.03 }));
          const t = para(c.items ? "items" : c.body ? "body" : "subtitle", it, { x: x + 150, y: ry + 6, w: w - 250, h: row - 10 }, { part: i, size: 43, weight: 500, lineHeight: 1.18, variant: "label" });
          sheet.push({ ...t, h: row - 10 });
          sheet.push(shapeEl("decor", "rect", { x: x + w - 88, y: ry + row / 2 - 20, w: 40, h: 40 }, i % 3 === 2 ? "accentSoft" : "accent", { radius: 9 }));
          if (i % 3 !== 2) sheet.push(textEl("decor", "✓", { x: x + w - 88, y: ry + row / 2 - 19, w: 40, h: 40 }, { size: 27, weight: 800, align: "center", lineHeight: 1.4 }));
        });
        const els: CanvasElement[] = [
          ...sheet,
          ...[0.14, 0.32, 0.5, 0.68, 0.86].map(k => shapeEl("decor", "rect", { x: x + w * k - 11, y: y - 40, w: 22, h: 84 }, "muted", { radius: 11 })),
          sticker(ids[0]!, W - 118, y + h - 60, 250, 11),
          star(92, y + 270, 124, "accentSoft", -14),
        ];
        if (c.note && c.items) els.push({ ...textEl("note", c.note, { x: x + 30, y: y + h - 118, w: w - 240, h: 96 }, { font: "hand", size: 54, weight: 600, variant: "highlight", fill: "accentSoft", lineHeight: 1.16 }), rotation: -1.5 });
        return { background: "background", texture: "grid", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "mesa-polaroides", family: "mesa", label: "Polaroides no mural", hint: "Três polaroides com tachinha: foto do post e objetos do nicho", kinds: ["image", "cover", "step"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const sup = supportOf(c);
        const els: CanvasElement[] = [];
        els.push(...eyebrow(c, { x: a.x, y: a.y, w: a.w, h: 54 }, { fill: "accentSoft" }));
        const headY = a.y + (c.eyebrow ? 74 : 10);
        const headEnd = mixHeadline(els, c, { x: 60, y: headY, w: W - 120, h: H * 0.27 }, { max: 160 });
        const top = Math.max(headEnd + 50, a.y + H * 0.33);
        const bottom = a.y + a.h;
        const ph = Math.min(640, bottom - top - 20);
        const pw = Math.round(ph * 0.82);
        const side = Math.round(pw * 0.72);
        const frame = (x: number, y: number, w: number, art: string, rot: number, main: boolean): CanvasElement[] => {
          const hh = Math.round(w * (main ? 1.27 : 1.22));
          const parts: CanvasElement[] = [
            shapeEl("decor", "rect", { x, y, w, h: hh }, "white", { shadow: "note", radius: 6 }),
            main ? photo(c, { x: x + 24, y: y + 24, w: w - 48, h: w - 48 }) : shapeEl("decor", "rect", { x: x + 18, y: y + 18, w: w - 36, h: w - 36 }, "accent"),
          ];
          if (!main) parts.push(sticker(art, x + w / 2, y + w / 2, w * 0.66, -4, "accentSoft", "surface"));
          if (main && sup) parts.push(para(sup.role, sup.text, { x: x + 28, y: y + w - 14, w: w - 56, h: hh - w + 8 }, { font: "hand", size: 50, weight: 600, align: "center", lineHeight: 1.06, color: "black" }));
          return tilt(parts, rot, x + w / 2, y);
        };
        els.push(...frame(24, top + 70, side, ids[1]!, -9, false));
        els.push(...frame(W - side - 24, top + 40, side, ids[2]!, 8, false));
        els.push(...frame((W - pw) / 2, top, pw, ids[0]!, -1.5, true));
        els.push(shapeEl("decor", "pushpin", { x: 24 + side / 2 - 34, y: top + 26, w: 74, h: 92 }, "primary"));
        els.push(shapeEl("decor", "pushpin", { x: W - side / 2 - 60, y: top - 2, w: 74, h: 92 }, "primary"));
        els.push(shapeEl("decor", "pushpin", { x: W / 2 - 40, y: top - 44, w: 84, h: 104 }, "accent"));
        if (c.step) els.push(textEl("step", c.step, { x: 60, y: bottom - 130, w: 170, h: 120 }, { font: "display", size: 76, weight: 400, variant: "label", hug: true, fill: "accent", lineHeight: 1.1 }));
        return { background: "background", texture: "dots", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "mesa-comanda", family: "mesa", label: "Comanda", hint: "Comanda de balcão com itens, total e código de barras", kinds: ["checklist", "before_after", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const w = 740;
        const x = (W - w) / 2;
        const h = Math.min(a.h - 10, 1220);
        const y = a.y + (a.h - h) / 2;
        const isPair = !c.items && Boolean(c.wrong || c.right);
        const rows: Array<{ role: ContentKey; part?: number; text: string; tag: string }> = isPair
          ? [{ role: "wrong", text: c.wrong ?? "", tag: "✕" }, { role: "right", text: c.right ?? "", tag: "✓" }].filter((r): r is { role: ContentKey; text: string; tag: string } => Boolean(r.text))
          : itemsOf(c).slice(0, 7).map((text, i) => ({ role: c.items ? ("items" as const) : c.body ? ("body" as const) : ("subtitle" as const), part: i, text, tag: `${i + 1}x` }));
        const slip: CanvasElement[] = [
          shapeEl("decor", "receipt", { x, y, w, h }, "surface"),
          shapeEl("decor", "rect", { x: x + 40, y: y + 48, w: w - 80, h: 232 }, "accent", { radius: 18 }),
        ];
        mixHeadline(slip, c, { x: x + 62, y: y + 64, w: w - 124, h: 200 }, { voice: "bloco", max: 104, valign: "center" });
        let top = y + 304;
        slip.push(textEl(c.eyebrow ? "eyebrow" : "decor", c.eyebrow ?? "Pedido do dia", { x: x + 50, y: top, w: w * 0.6, h: 42 }, { size: 25, weight: 700, lineHeight: 1.3 }));
        slip.push(textEl("decor", "nº 027", { x: x + w - 250, y: top, w: 200, h: 42 }, { font: "mono", size: 25, weight: 700, align: "right", lineHeight: 1.3 }));
        top += 54;
        const foot = 190;
        const row = Math.min(isPair ? 250 : 136, Math.floor((y + h - top - foot) / Math.max(1, rows.length)));
        rows.forEach((r, i) => {
          const ry = top + i * row;
          slip.push(shapeEl("decor", "dashed", { x: x + 46, y: ry, w: w - 92, h: 4 }, "contrast", { opacity: 0.4 }));
          slip.push(textEl("decor", r.tag, { x: x + 48, y: isPair ? ry + 14 : ry + row / 2 - 28, w: 84, h: 56 }, { font: isPair ? "sans" : "mono", size: 34, weight: 700, color: "pop", lineHeight: 1.5 }));
          const label = isPair ? first(r.role === "wrong" ? c.wrongLabel : c.rightLabel) : "";
          if (label) slip.push(textEl(r.role === "wrong" ? "wrongLabel" : "rightLabel", label, { x: x + 140, y: ry + 20, w: w - 190, h: 46 }, { size: 32, weight: 800, color: "pop", lineHeight: 1.3 }));
          const t = para(r.role, r.text, { x: x + (label ? 140 : 120), y: ry + (label ? 70 : 6), w: w - 170, h: row - (label ? 74 : 10) }, { part: r.part, size: isPair ? 52 : 42, weight: 500, lineHeight: 1.2, ...(label ? {} : { variant: "label" as const }) });
          slip.push(label ? t : { ...t, h: row - 10 });
        });
        const by = y + h - foot + 6;
        slip.push(shapeEl("decor", "line", { x: x + 46, y: by, w: w - 92, h: 5 }, "contrast"));
        if (c.note) slip.push(para("note", c.note, { x: x + 50, y: by + 18, w: w - 340, h: 104 }, { size: 34, weight: 700, lineHeight: 1.2 }));
        slip.push(shapeEl("decor", "barcode", { x: x + w - 276, y: by + 28, w: 226, h: 86 }, "contrast"));
        const els: CanvasElement[] = [
          ...tilt(slip, 1.5, W / 2, y + h / 2),
          sticker(ids[0]!, 88, y + h * 0.79, 210, -12, "accent", "accentSoft"),
          sticker(ids[1]!, W - 104, y + 336, 214, 13, "accent", "accentSoft"),
          star(W - 110, y + h - 110, 134, "surface", 12),
        ];
        return { background: "accentSoft", texture: "gingham", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "mesa-fichario", family: "mesa", label: "Fichário aberto", hint: "Duas páginas presas por argolas: um lado e o outro", kinds: ["before_after", "step"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const isPair = Boolean(c.wrong || c.right);
        const els: CanvasElement[] = [];
        const headH = isPair ? 250 : 0;
        if (isPair) {
          els.push(...eyebrow(c, { x: a.x, y: a.y, w: a.w, h: 54 }, { fill: "accentSoft" }));
          mixHeadline(els, c, { x: 60, y: a.y + (c.eyebrow ? 62 : 0), w: W - 120, h: headH - (c.eyebrow ? 74 : 20) }, { max: 118, valign: "center" });
        }
        const y = a.y + headH + 10;
        const h = a.h - headH - 30 - (ctx.aspect === "story" ? 120 : 0);
        const x = 44;
        const w = W - 88;
        const half = w / 2;
        els.push(
          shapeEl("decor", "rect", { x, y, w, h }, "primary", { radius: 34, shadow: "note" }),
          shapeEl("decor", "rect", { x: x + 20, y: y + 20, w: half - 26, h: h - 40 }, "surface", { radius: 18 }),
          shapeEl("decor", "rect", { x: x + half + 6, y: y + 20, w: half - 26, h: h - 40 }, "accentSoft", { radius: 18 }),
          shapeEl("decor", "binder-rings", { x: W / 2 - 62, y: y + 60, w: 124, h: h - 120 }, "muted"),
        );
        const lx = x + 50;
        const rx = x + half + 76;
        const pw = half - 126;
        if (isPair) {
          const side = (px: number, labelRole: "wrongLabel" | "rightLabel", label: string, role: "wrong" | "right", text: string, art: string, fill: CanvasColor) => {
            els.push(textEl(labelRole, label, { x: px, y: y + 58, w: pw, h: 58 }, { size: 29, weight: 800, variant: "pill", hug: true, fill, align: "left", lineHeight: 1.1 }));
            els.push(para(role, text, { x: px, y: y + 144, w: pw, h: h - 460 }, { size: 58, weight: 700, lineHeight: 1.24, letterSpacing: -0.02 }));
            els.push(sticker(art, px + pw / 2, y + h - 190, 300, role === "wrong" ? -10 : 8, role === "wrong" ? "muted" : "accent", role === "wrong" ? "accentSoft" : "surface"));
          };
          side(lx, "wrongLabel", c.wrongLabel || "Antes", "wrong", c.wrong ?? "", ids[1]!, "accentSoft");
          side(rx, "rightLabel", c.rightLabel || "Depois", "right", c.right ?? "", ids[0]!, "accent");
          if (c.note) els.push({ ...textEl("note", c.note, { x: 170, y: y + h - 62, w: W - 340, h: 80 }, { size: 28, weight: 700, variant: "label", hug: true, fill: "surface", align: "center", lineHeight: 1.2, shadow: "soft" }), rotation: -1.5 });
        } else {
          let ty = y + 60;
          if (c.step) {
            els.push(textEl("step", c.step, { x: lx, y: ty, w: pw, h: 210 }, { font: "display", size: 170, weight: 400, color: "pop", lineHeight: 1.1 }));
            ty += 220;
          } else if (c.eyebrow) {
            els.push(textEl("eyebrow", c.eyebrow, { x: lx, y: ty, w: pw, h: 80 }, { size: 28, weight: 700, lineHeight: 1.25 }));
            ty += 100;
          }
          const head = para(headRole(c), headOf(c), { x: lx, y: ty, w: pw, h: y + h - ty - 330 }, { size: 84, weight: 800, lineHeight: 1.03, letterSpacing: -0.04 });
          els.push(head);
          els.push(sticker(ids[0]!, lx + pw / 2, y + h - 200, 350, -7));
          const sup = supportOf(c);
          if (sup) els.push(para(sup.role, sup.text, { x: rx, y: y + 70, w: pw, h: h - 400 }, { size: 56, weight: 500, lineHeight: 1.36 }));
          if (c.note && sup?.role !== "note") els.push({ ...para("note", c.note, { x: rx - 10, y: y + h - 300, w: pw + 20, h: 230 }, { font: "hand", size: 50, weight: 600, variant: "note", fill: "note", color: "black", lineHeight: 1.14 }), rotation: 3 });
          else els.push(star(rx + pw / 2, y + h - 170, 200, "accent", 12));
        }
        return { background: "background", texture: "paper", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "mesa-bolso", family: "mesa", label: "Bolso costurado", hint: "Objetos do nicho saindo de um bolso, palavras em etiquetas", kinds: ["cover", "cta", "quote"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const sup = supportOf(c);
        const pw = 700;
        const ph = Math.round(H * (ctx.aspect === "story" ? 0.34 : 0.4));
        const px = (W - pw) / 2;
        const py = H - ph - (ctx.aspect === "story" ? 290 : 116);
        const text = headOf(c);
        const els: CanvasElement[] = [...eyebrow(c, { x: a.x, y: a.y, w: a.w, h: 54 }, { fill: "accentSoft" })];
        const ty = a.y + (c.eyebrow ? 78 : 16);
        const th = py - ty - 250;
        let size = 136;
        const hOf = (s: number) => measureTextHeight(text, { w: W - 130, size: s, font: "sans", variant: "words", lineHeight: 1.42 });
        while (size > 46 && hOf(size) > th) size -= 4;
        els.push(textEl(headRole(c), text, { x: 60, y: ty, w: W - 120, h: Math.max(th, 200) }, { size, weight: 800, variant: "words", fill: "surface", align: "center", lineHeight: 1.36, letterSpacing: -0.03 }));
        els.push(
          sticker(ids[1]!, px + 130, py - 40, 330, -13, "accentSoft", "surface"),
          sticker(ids[2]!, px + pw - 130, py - 50, 330, 12, "accentSoft", "surface"),
          sticker(ids[0]!, W / 2, py - 72, 380, -3, "accent", "accentSoft"),
          shapeEl("decor", "pocket", { x: px, y: py, w: pw, h: ph }, "accent", { borderColor: "accentSoft" }),
        );
        if (sup) {
          els.push(shapeEl("decor", "rect", { x: px + 80, y: py + 136, w: pw - 160, h: ph * 0.42 }, "surface", { radius: 10, shadow: "soft" }));
          els.push(para(sup.role, sup.text, { x: px + 108, y: py + 160, w: pw - 216, h: ph * 0.42 - 44 }, { size: 44, weight: 600, align: "center", lineHeight: 1.22 }));
        }
        els.push(star(100, py + 60, 130, "accentSoft", -12), star(W - 96, py + ph - 130, 160, "surface", 14));
        return { background: "background", texture: "gingham", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "mesa-topicos", family: "mesa", label: "Quatro caixas", hint: "Manchete e até quatro tópicos em caixas com objeto", kinds: ["checklist", "before_after"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c, 4);
        const pair = !c.items && Boolean(c.wrong || c.right);
        const items = pair ? [c.wrong ?? "", c.right ?? ""].filter(Boolean) : itemsOf(c).slice(0, 4);
        const els: CanvasElement[] = [...eyebrow(c, { x: a.x, y: a.y, w: a.w, h: 54 }, { fill: "accentSoft" })];
        const ty = a.y + (c.eyebrow ? 70 : 10);
        const gridY = a.y + Math.round(H * 0.27);
        mixHeadline(els, c, { x: 60, y: ty, w: W - 120, h: gridY - ty - 24 }, { max: 150, valign: "center" });
        const noteH = c.note ? 90 : 0;
        const gap = 22;
        const cols = items.length <= 2 ? 1 : 2;
        const rows = Math.max(1, Math.ceil(items.length / cols));
        const bw = (a.w - gap * (cols - 1)) / cols;
        const bh = (a.y + a.h - gridY - noteH - gap * (rows - 1)) / rows;
        const fills: CanvasColor[] = ["surface", "accent", "accentSoft", "surface"];
        items.forEach((it, i) => {
          const wide = cols === 2 && i === items.length - 1 && items.length % 2 === 1;
          const x = a.x + (i % cols) * (bw + gap);
          const y = gridY + Math.floor(i / cols) * (bh + gap);
          const w = wide ? a.w : bw;
          const fill = fills[cols === 2 ? [0, 1, 2, 3][i]! : i]!;
          const s = Math.min(bh * 0.5, 210);
          const flat = cols === 1 || wide;
          els.push(shapeEl("decor", "rect", { x, y, w, h: bh }, fill, { radius: 34, shadow: "soft" }));
          els.push(sticker(ids[i % ids.length]!, flat ? x + w - s * 0.7 : x + w - s * 0.56, flat ? y + bh / 2 : y + s * 0.56, s, i % 2 ? 9 : -8, fill === "accent" ? "accentSoft" : "accent", fill === "accentSoft" ? "surface" : fill === "accent" ? "surface" : "accentSoft"));
          const role: ContentKey = pair ? (i === 0 && c.wrong ? "wrong" : "right") : c.items ? "items" : c.body ? "body" : "subtitle";
          const label = pair ? (role === "wrong" ? c.wrongLabel || "Antes" : c.rightLabel || "Depois") : String(i + 1);
          els.push(textEl(pair ? (role === "wrong" ? "wrongLabel" : "rightLabel") : "decor", label, { x: x + 34, y: y + 26, w: pair ? w * 0.5 : 110, h: pair ? 50 : 92 }, pair ? { size: 30, weight: 800, lineHeight: 1.3 } : { font: "script", size: 78, weight: 400, lineHeight: 1.15, color: "pop" }));
          const tw = flat ? w - s * 1.3 - 60 : w - 64;
          const maxH = flat ? bh - (pair ? 96 : 130) : bh - s * 0.95 - 20;
          const t = para(role, it, { x: x + 34, y, w: tw, h: maxH }, { part: pair ? undefined : i, size: 46, weight: 700, lineHeight: 1.18, letterSpacing: -0.02 });
          els.push({ ...t, y: Math.round(y + bh - t.h - 24) });
        });
        if (c.note) els.push(textEl("note", c.note, { x: a.x, y: a.y + a.h - 70, w: a.w, h: 74 }, { size: 29, weight: 600, align: "center", lineHeight: 1.24 }));
        return { background: "background", texture: "grain", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "mesa-circulo", family: "mesa", label: "Círculo gigante", hint: "Manchete dentro de um círculo que ocupa a página", kinds: ["quote", "step", "cover"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const d = 980;
        const cy = ctx.aspect === "story" ? H * 0.47 : H * 0.48;
        const sup = supportOf(c);
        const els: CanvasElement[] = [
          ghost(c, { x: 0, y: 0, w: W, h: H - (ctx.aspect === "story" ? 220 : 92) }, "contrast", 0.2),
          shapeEl("decor", "circle", { x: (W - d) / 2, y: cy - d / 2, w: d, h: d }, "accent"),
        ];
        const label = c.step ?? c.eyebrow;
        if (label) els.push(textEl(c.step ? "step" : "eyebrow", label, { x: W / 2 - 230, y: cy - d / 2 + 92, w: 460, h: 60 }, { size: c.step ? 34 : 27, weight: 700, variant: "pill", hug: true, fill: "surface", align: "center", lineHeight: 1.1 }));
        mixHeadline(els, c, { x: W / 2 - 390, y: cy - 290, w: 780, h: sup ? 420 : 560 }, { voice: "bloco", max: 170, valign: "center" });
        if (sup) els.push(para(sup.role, sup.text, { x: W / 2 - 300, y: cy + 158, w: 600, h: 190 }, { size: 42, weight: 500, align: "center", lineHeight: 1.28 }));
        els.push(
          sticker(ids[0]!, 156, cy + d / 2 - 90, 300, -12, "accentSoft", "surface"),
          sticker(ids[1]!, W - 140, cy - d / 2 + 90, 250, 12, "accentSoft", "surface"),
          star(W - 130, cy + d / 2 - 30, 180, "surface", 12),
          star(108, cy - d / 2 + 60, 110, "accentSoft", -10),
        );
        void a;
        return { background: "background", texture: "none", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "mesa-caderneta", family: "mesa", label: "Folha de caderno", hint: "Folha furada e pautada com clipe, texto e objeto", kinds: ["step", "quote", "image", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const x = 86;
        const w = W - 172;
        const y = a.y + 24;
        const h = a.h - 40;
        const ix = x + 124;
        const iw = w - 172;
        const sup = supportOf(c);
        const sheet: CanvasElement[] = [
          shapeEl("decor", "punched", { x, y, w, h }, "surface", { borderColor: "accentSoft" }),
          // Mesma cor da folha, para a leitura do contraste contar com o papel e não com o fundo.
          shapeEl("decor", "rect", { x: ix - 4, y: y + 40, w: iw, h: 60 }, "surface"),
        ];
        let ty = y + 52;
        const label = first(c.step, c.eyebrow);
        if (label) sheet.push(textEl(c.step ? "step" : "eyebrow", label, { x: ix, y: ty, w: iw, h: 58 }, { size: c.step ? 34 : 28, weight: 700, variant: "pill", hug: true, fill: "accent", lineHeight: 1.1, align: "left" }));
        ty += 84;
        const headH = Math.round(h * (sup ? 0.36 : 0.5));
        sheet.push(shapeEl("decor", "rect", { x: ix - 4, y: ty - 6, w: iw + 8, h: headH + 12 }, "surface"));
        mixHeadline(sheet, c, { x: ix, y: ty, w: iw, h: headH }, { max: 138, align: "left", valign: "center" });
        ty += headH + 26;
        const objS = 400;
        if (sup) {
          const t = para(sup.role, sup.text, { x: ix, y: ty, w: iw, h: y + h - ty - 250 }, { size: 50, weight: 500, lineHeight: 1.28 });
          sheet.push(shapeEl("decor", "rect", { x: ix - 4, y: ty - 6, w: iw + 8, h: t.h + 12 }, "surface"), t);
        }
        if (c.image) sheet.push({ ...photo(c, { x: x + w - 400, y: y + h - 360, w: 330, h: 330 }, { borderWidth: 16, borderColor: "white", shadow: "note" }), rotation: 6 });
        else sheet.push(sticker(ids[0]!, x + w - 190, y + h - 160, objS, 8));
        if (c.note && sup?.role !== "note") sheet.push({ ...textEl("note", c.note, { x: ix - 10, y: y + h - 220, w: iw - 330, h: 180 }, { font: "hand", size: 46, weight: 600, variant: "note", fill: "note", color: "black", lineHeight: 1.12 }), rotation: -3 });
        else sheet.push(star(ix + 90, y + h - 110, 140, "accentSoft", -10));
        const els = [
          ...tilt(sheet, 1.5, W / 2, y + h / 2),
          { ...shapeEl("decor", "paper-clip", { x: W - 220, y: y - 62, w: 84, h: 200 }, "muted"), rotation: 8 },
        ];
        return { background: "accentSoft", texture: "dots", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "mesa-letras", family: "mesa", label: "Letras coladas", hint: "Letras recortadas, miçangas e cursiva na mesma manchete", kinds: ["cover", "cta"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const role = headRole(c);
        const lines = balance(headOf(c).replace(/\s+/g, " "), Math.min(4, Math.max(2, Math.round(headOf(c).length / 8))));
        const sup = supportOf(c);
        const els: CanvasElement[] = [
          shapeEl("decor", "ornament", { x: 34, y: a.y - 30, w: 210, h: 210 }, "accent", { borderColor: "primary" }),
          shapeEl("decor", "ornament", { x: W - 244, y: a.y - 30, w: 210, h: 210 }, "accent", { borderColor: "primary" }),
          ...eyebrow(c, { x: a.x, y: a.y + 10, w: a.w, h: 54 }),
        ];
        const kinds = ["tiles", "script", "beads", "plain"] as const;
        const specs = lines.map((ln, i) => {
          const k = kinds[i % 4]!;
          const f = k === "tiles" ? 1.14 : k === "beads" ? 1.2 : k === "script" ? FIT.script : FIT.sans + 0.02;
          const cap = k === "tiles" ? 200 : k === "beads" ? 130 : k === "script" ? 240 : 170;
          const size = Math.max(34, Math.min(cap, Math.floor((W - 130) / ((ln.length + 0.4) * f))));
          return { ln, k, size, h: Math.round(size * (k === "script" ? 1.2 : k === "plain" ? 1.2 : 1.5)) };
        });
        const zoneTop = a.y + 130;
        const zoneH = a.h * 0.55;
        const total = specs.reduce((acc, s) => acc + s.h, 0);
        const scale = Math.min(1, zoneH / total);
        let y = zoneTop + Math.max(0, (zoneH - total * scale) / 2);
        const top: CanvasElement[] = [];
        specs.forEach(({ ln, k, size, h }, i) => {
          const s = Math.floor(size * scale);
          const box = { x: 40, y, w: W - 80, h: Math.ceil(s * 1.62) };
          if (k === "tiles") els.push({ ...textEl(role, ln, box, { part: i, font: "display", size: s, weight: 400, variant: "tiles", fill: "accent", upper: true, align: "center", lineHeight: 1.36 }), rotation: -2 });
          else if (k === "beads") els.push({ ...textEl(role, ln, box, { part: i, font: "sans", size: s, weight: 800, variant: "beads", fill: "accentSoft", upper: true, align: "center", lineHeight: 1.4 }), rotation: 2 });
          else top.push({ ...textEl(role, ln, box, { part: i, font: k === "script" ? "script" : "sans", size: s, weight: k === "script" ? 400 : 800, align: "center", lineHeight: 1.5, color: k === "script" ? "pop" : "contrast", letterSpacing: k === "script" ? 0 : -0.04 }), rotation: k === "script" ? -4 : 0 });
          y += h * scale;
        });
        els.push(...top);
        const oy = zoneTop + zoneH + (a.y + a.h - zoneTop - zoneH) * (sup ? 0.36 : 0.5);
        const s = Math.min(400, (a.y + a.h - zoneTop - zoneH) * 0.95);
        els.push(sticker(ids[1]!, W / 2 - s * 0.88, oy + 16, s * 0.84, -12), sticker(ids[2]!, W / 2 + s * 0.88, oy + 16, s * 0.84, 12), sticker(ids[0]!, W / 2, oy, s, -2));
        if (sup) els.push(textEl(sup.role, sup.text, { x: 110, y: a.y + a.h - 104, w: W - 220, h: 100 }, { size: 33, weight: 600, variant: "label", hug: true, fill: "surface", align: "center", lineHeight: 1.24 }));
        els.push(star(106, zoneTop + zoneH - 20, 120, "surface", -12));
        return { background: "background", texture: "gingham", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "mesa-pedestal", family: "mesa", label: "Objeto no pedestal", hint: "Objeto ou foto recortada em destaque sobre um pedestal", kinds: ["cta", "cover", "image"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const sup = supportOf(c);
        const baseY = H - (ctx.aspect === "story" ? 400 : 250);
        const s = Math.round(H * (ctx.aspect === "story" ? 0.29 : 0.37));
        const els: CanvasElement[] = [
          shapeEl("decor", "rect", { x: 0, y: baseY + 60, w: W, h: H - baseY - 60 }, "accentSoft"),
          shapeEl("decor", "circle", { x: W / 2 - s * 0.72, y: baseY - s * 1.24, w: s * 1.44, h: s * 1.44 }, "accentSoft"),
        ];
        els.push(...eyebrow(c, { x: a.x, y: a.y, w: a.w, h: 54 }));
        const ty = a.y + (c.eyebrow ? 70 : 10);
        mixHeadline(els, c, { x: 54, y: ty, w: W - 108, h: baseY - s * 0.98 - ty }, { voice: "revista", max: 180, valign: "center" });
        els.push(
          shapeEl("decor", "rect", { x: W / 2 - 250, y: baseY - 6, w: 500, h: 58 }, "accent", { radius: 10 }),
          shapeEl("decor", "rect", { x: W / 2 - 330, y: baseY + 46, w: 660, h: 110 }, "accent", { radius: 10, shadow: "soft" }),
          c.image
            ? imageEl("image", c.image, { x: W / 2 - s / 2, y: baseY - s, w: s, h: s }, { fit: "contain", art: ids[0] })
            : { ...imageEl("image", "", { x: W / 2 - s / 2, y: baseY - s + 14, w: s, h: s }, { fit: "contain", art: ids[0] }), rotation: 0 },
          sticker(ids[1]!, 150, baseY - 20, 250, -10, "accent", "surface"),
          sticker(ids[2]!, W - 150, baseY - 20, 250, 10, "accent", "surface"),
          star(W - 190, baseY - s * 0.9, 120, "accent", 14),
          star(190, baseY - s * 0.72, 90, "surface", -12),
        );
        if (sup) els.push(para(sup.role, sup.text, { x: W / 2 - 306, y: baseY + 58, w: 612, h: 90 }, { size: 38, weight: 700, align: "center", lineHeight: 1.16 }));
        return { background: "background", texture: "grain", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
  ];
}
