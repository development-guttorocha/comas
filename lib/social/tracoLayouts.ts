import {
  imageEl, shapeEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasPathEl, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { cutUrls, isCutAtSide, isExampleCut, sceneSrc, scenesFor, wholeCutSrc } from "./cutouts";
import { doodle, freeLine } from "./doodles";
import { backdrop, breakLines, closing, foot, giantOf, head, nth, page, prop, read, sheet, TALL } from "./entreLayouts";
import { rowsOf } from "./ensaioLayouts";
import { measuredWidth } from "./fontMetrics";
import { arts, headOf, headRole } from "./mesaLayouts";
import { pathStrokes, refitPath } from "./pathPoints";
import { groupStrokes, traceFor, traceOver, type TraceLook } from "./photoTrace";
import { isCta, isStory, M, rect, sign } from "./recorte";
import { SKETCH_DEFAULT, sketchText, type SketchStyle } from "./sketch";

/**
 * Traço Vivo: a frase é desenhada à mão, letra por letra, e a caneta passa por cima da foto em preto e
 * branco. Nada é imagem pronta: letra, contorno, raio, seta e balão são traços com pontos editáveis.
 */

/** Margem da letra grande: a tinta é irregular e pede menos folga que o texto corrido. */
const S = 88;

/* ------------------------------------------------------------------ letra desenhada */

type Say = Partial<SketchStyle> & {
  color?: CanvasColor; /** Cor da palavra forte. */ hot?: CanvasColor; /** Palavra forte em cursiva. */ script?: boolean; grow?: number;
  align?: CanvasTextEl["align"]; upper?: boolean; text?: string; role?: CanvasTextEl["role"]; part?: number; rotation?: number; at?: "top" | "mid" | "bottom";
};
/** Frase desenhada que enche a caixa. A caixa final abraça a tinta, para o que vem depois encostar nela. */
function say(c: SlideContent, box: Frame, o: Say = {}): CanvasTextEl {
  const { color = "pop", hot, script, grow, align = "center", upper = true, text = headOf(c), role = headRole(c), part, rotation, at = "top", ...style } = o;
  const word = giantOf(text).lead.split(/\s+/).filter(Boolean).length;
  const many = text.split(/\s+/).length > 1;
  const sketch: SketchStyle = {
    ...SKETCH_DEFAULT, ...style,
    ...(many && (hot || script || grow) ? { words: { [word]: { ...(hot ? { color: hot } : {}), ...(script ? { voice: "corrida" as const } : {}), ...(grow ? { s: grow } : {}) } } } : {}),
  };
  const { ink } = sketchText(text, box.w, box.h, sketch, { upper, align });
  const h = Math.min(box.h, Math.ceil(ink.h) + 6);
  const y = box.y + (at === "mid" ? (box.h - h) / 2 : at === "bottom" ? box.h - h : 0);
  const size = Math.max(40, Math.min(190, Math.round(Math.sqrt((box.w * h) / Math.max(4, text.length)) * 0.95)));
  return { ...textEl(role, text, { x: box.x, y, w: box.w, h }, { font: "display", size, weight: 400, upper, align, color, lineHeight: 1 }), sketch, ...(part !== undefined ? { part } : {}), ...(rotation ? { rotation } : {}) };
}
const under = (el: CanvasTextEl) => el.y + el.h;

/* ------------------------------------------------------------------ foto riscada */

/** Fotos em que o contorno conta a história: a roupa ou o corpo (e objeto) inteiro. */
const CLOTHES = new Set(["advocacia-7", "advocacia-8", "contabilidade-4", "contabilidade-6", "fitness-1", "fitness-3", "fitness-6", "moda-3", "moda-7", "pet-5", "psicologia-8"]);
const WHOLE = new Set([
  "contabilidade-7", "creator-3", "creator-4", "creator-5", "creator-6", "creator-7", "creator-9", "estudo-2", "fitness-2", "fitness-5",
  "geral-2", "geral-6", "moda-1", "moda-8", "moda-9", "pet-1", "pet-2", "pet-4", "pet-6", "pet-7", "pet-8", "pet-9", "psicologia-1", "psicologia-2", "psicologia-5", "psicologia-6",
  "confeitaria-5", "confeitaria-7", "confeitaria-9", "nutricao-1", "nutricao-6", "nutricao-7", "nutricao-8", "arquitetura-1", "arquitetura-7", "arquitetura-10", "estetica-5", "estetica-6",
  "idiomas-5", "manifesto-1",
]);
const sceneName = (src: string) => /cena-([\w-]+)\.webp$/.exec(src)?.[1] ?? "";
const drawable = (src: string) => CLOTHES.has(sceneName(src)) || WHOLE.has(sceneName(src));
/** A foto da pessoa fica; entre as de exemplo, a primeira que tem um contorno bom. */
function pickScene(c: SlideContent): string {
  const own = sceneSrc(c);
  if (own && !sceneName(own)) return own;
  return scenesFor(c).find(drawable) ?? own;
}
function groupsFor(src: string) {
  const t = traceFor(src);
  if (!t) return null;
  const all = t.groups.map(groupStrokes);
  // Recortes e cenas de corpo inteiro usam só a volta de fora, que é o último grupo.
  const ys = all.at(-1)!.flat().map(p => p.y);
  return { r: t.r, top: Math.min(...ys) / 1000, groups: CLOTHES.has(sceneName(src)) && all.length > 1 ? all.slice(0, -1) : all.slice(-1) };
}
let seq = 0;
const traceId = (i: number) => `t_${Date.now().toString(36)}${(seq = (seq + 1) % 1e6).toString(36)}${i}${Math.random().toString(36).slice(2, 6)}`;
const PEN: TraceLook = { color: "pop", strokeWidth: 11, tip: "giz", shade: 40 };
function outline(img: CanvasImageEl, look: Partial<TraceLook> = {}): CanvasPathEl[] {
  const g = groupsFor(img.src);
  return g ? traceOver(img, g.r, g.groups, { ...PEN, ...look }, traceId) : [];
}
/** O traço para antes do texto de apoio, em vez de passar por cima dele. */
function until(lines: CanvasPathEl[], y: number): CanvasPathEl[] {
  return lines.flatMap(el => {
    const runs = pathStrokes(el.d).flatMap(stroke => {
      const pts = stroke.map(p => ({ x: el.x + (p.x / 1000) * el.w, y: el.y + (p.y / 1000) * el.h }));
      const out: { x: number; y: number }[][] = [[]];
      pts.forEach((p, i) => {
        const q = pts[i - 1];
        if (q && (q.y > y) !== (p.y > y)) {
          const k = (y - q.y) / (p.y - q.y), edge = { x: q.x + (p.x - q.x) * k, y };
          if (p.y > y) { out.at(-1)!.push(edge); out.push([]); } else out.at(-1)!.push(edge);
        }
        if (p.y <= y) out.at(-1)!.push(p);
      });
      return out.filter(r => r.length > 1);
    });
    return runs.length ? [{ ...el, ...refitPath({ ...el, x: 0, y: 0, w: 1000, h: 1000 }, runs) }] : [];
  });
}
const bounds = (els: readonly CanvasElement[]): Frame | null => {
  if (!els.length) return null;
  const x = Math.min(...els.map(e => e.x)), y = Math.min(...els.map(e => e.y));
  return { x, y, w: Math.max(...els.map(e => e.x + e.w)) - x, h: Math.max(...els.map(e => e.y + e.h)) - y };
};
const gray = (c: SlideContent, src: string, box: Frame, o: Partial<CanvasImageEl> = {}) =>
  imageEl("image", src, box, { tone: "bw", art: arts(c).join(","), artPhoto: true, artWall: "accent", ...o });

/** Foto na página inteira que desce o bastante para a cabeça ficar abaixo de `from`. */
function shot(c: SlideContent, ctx: LayoutCtx, from: number, end: number, look: Partial<TraceLook> = {}): { back: CanvasElement[]; lines: CanvasPathEl[]; subject: Frame | null } {
  const src = pickScene(c), g = groupsFor(src);
  const r = g?.r ?? 0.667;
  const top = g?.top ?? 0.12;
  let tall = Math.max(ctx.W / r, ctx.H * 0.72);
  // `y` é onde o alto da foto cai: abaixo do começo da página, um degradê emenda com o fundo.
  let y = Math.min(ctx.H * 0.42, from - 30 - top * tall);
  tall = Math.max(tall, ctx.H - y);
  y = Math.max(y, ctx.H - tall);
  const at = Math.max(0, Math.round(y));
  const spare = tall - (ctx.H - at);
  const img = gray(c, src, { x: 0, y: at, w: ctx.W, h: ctx.H - at }, { overlay: 0.2, focusY: spare > 4 ? Math.round((Math.max(0, -y) / spare) * 100) : 50 });
  const lines = until(outline(img, look), end);
  return {
    back: [img, // O alto da foto escurece atrás da frase, para a letra clara ler também sobre céu e parede branca.
      shapeEl("decor", "fade", { x: 0, y: Math.max(0, at - 2), w: ctx.W, h: Math.max(300, from + 120 - at) }, "primary", { flipY: true })],
    lines, subject: bounds(lines),
  };
}
const night = (ctx: LayoutCtx, h = isStory(ctx) ? 780 : 460) => shapeEl("decor", "fade", { x: 0, y: ctx.H - h, w: ctx.W, h }, "primary");
/** Três raios soltos perto do canto de cima do que foi riscado. */
function rays(ctx: LayoutCtx, s: Frame | null, min: number): CanvasElement[] {
  if (!s) return [];
  const w = 104, right = s.x + s.w + 18 + w < ctx.W - 30;
  if (!right && s.x - w - 18 < 30) return [];
  return [doodle("raios", { x: right ? s.x + s.w + 14 : s.x - w - 14, y: Math.max(min, s.y + 10), w }, "pop", { flipX: !right, strokeWidth: 10, shade: 40 })];
}
/** Pessoa recortada em preto e branco, com a volta riscada. `wide` é a caixa de quem está deitado ou de braços abertos. */
function person(c: SlideContent, box: Frame, look: Partial<TraceLook> = {}, wide?: Frame, center = false): { img: CanvasImageEl; lines: CanvasPathEl[] } {
  let src = wholeCutSrc(c);
  const ratio = (u: string) => traceFor(u)?.r ?? 0.7;
  // Sem caixa larga, vale procurar outra pessoa do nicho que caiba em pé.
  if (!wide && ratio(src) > 0.95) src = cutUrls(c.photos).find(u => ratio(u) <= 0.95) ?? src;
  // Recorte que a foto original corta pelo lado mostra a borda reta: troca por um inteiro.
  if (isCutAtSide(src) && isExampleCut(src)) src = cutUrls("corte-estudio,corte-leitura,corte-pensativa")[headOf(c).length % 3]!;
  const r = traceFor(src)?.r, room = wide && r && r > 0.85 ? wide : box;
  // Caixa do tamanho do recorte: contorno e foto usam a mesma régua.
  let b = room;
  if (r) { const w = Math.min(room.w, room.h * r), h = w / r; b = { x: center ? room.x + (room.w - w) / 2 : room.x + room.w - w, y: room.y + room.h - h, w, h }; }
  const img = gray(c, src, b, { fit: "contain", focusY: 100 });
  return { img, lines: outline(img, look) };
}
const object = (id: string, x: number, y: number, size: number, rotation = 0): CanvasElement =>
  shapeEl("decor", "object-photo", { x, y, w: size, h: size }, "accent", { glyph: id, rotation });


/* ------------------------------------------------------------------ layouts */

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function tracoLayouts(): LayoutDef[] {
  return [
    {
      id: "tra-foto", family: "traco", label: "Foto riscada", hint: "Foto em preto e branco com a roupa ou o corpo contornado a giz", kinds: ["cover", "image", "quote", "step", "cta"],
      build: (c, ctx) => {
        const t = say(c, { x: S, y: head(ctx) - 14, w: ctx.W - 2 * S, h: isStory(ctx) ? 560 : 410 }, { curve: "arco", bend: 34, script: true });
        const s = closing(c, { x: M, y: foot(ctx) - 6, w: 760, h: 170 }, { up: true, color: "paper", size: 39, pill: "accentSoft" });
        const p = shot(c, ctx, under(t), s.top - 34);
        return page("primary", [...p.back, night(ctx), ...p.lines, ...rays(ctx, p.subject, under(t) + 30), t, ...s.els, ...sign(ctx, { color: "paper" })]);
      },
    },
    {
      id: "tra-letra", family: "traco", label: "Só a letra", hint: "A frase desenhada a pincel seco toma a página", kinds: ["cover", "quote", "step", "cta"],
      build: (c, ctx) => {
        const s = closing(c, { x: M + 40, y: foot(ctx) - 6, w: ctx.W - 2 * M - 80, h: 170 }, { up: true, align: "center", color: "paper", size: 39, pill: "accentSoft" });
        const top = head(ctx) + 50, room = s.top - 120 - top;
        const t = say(c, { x: S, y: top, w: ctx.W - 2 * S, h: room }, { tip: "pincel", thick: 14, curve: "sobe", bend: 26, shade: 0, bounce: 60, hot: "paper", grow: 116, at: "mid" });
        return page("accent", [
          t, doodle("raios", { x: ctx.W - S - 96, y: Math.max(40, t.y - 96), w: 100 }, "pop", { tip: "pincel", strokeWidth: 16, rotation: 12 }),
          doodle("sublinhadoDuplo", { x: 300, y: under(t) + 16, w: 420 }, "paper", { tip: "pincel", strokeWidth: 14 }), ...s.els, ...sign(ctx, { color: "paper" }),
        ]);
      },
    },
    {
      id: "tra-meia", family: "traco", label: "Meia página", hint: "Letra na cor em cima, foto riscada embaixo e uma seta ligando as duas", kinds: ["cover", "step", "image", "quote", "cta"],
      build: (c, ctx) => {
        const cutAt = Math.round(ctx.H * (isStory(ctx) ? 0.5 : 0.52));
        const y = head(ctx) - 20;
        const s = closing(c, { x: M, y: cutAt - 46, w: 700, h: 150 }, { up: true, color: "paper", size: 36, pill: "accentSoft" });
        const t = say(c, { x: S, y, w: ctx.W - 2 * S, h: s.top - 40 - y }, { curve: "sorriso", bend: 26, align: "left", hot: "paper", tip: "giz", thick: 12, at: "mid" });
        const src = pickScene(c), g = groupsFor(src);
        // A cabeça entra na faixa com uma folga em cima, qualquer que seja o corte da foto.
        const tall = ctx.W / (g?.r ?? 0.667), spare = tall - (ctx.H - cutAt);
        const img = gray(c, src, { x: 0, y: cutAt, w: ctx.W, h: ctx.H - cutAt }, { overlay: 0.2, focusY: spare > 4 ? Math.max(0, Math.min(100, Math.round((((g?.top ?? 0.18) * tall - 84) / spare) * 100))) : 50 });
        const lines = until(outline(img), foot(ctx) + 6);
        return page("accent", [
          img, night(ctx, 260), ...lines, t, ...s.els,
          doodle("setaCurva", { x: ctx.W - M - 170, y: cutAt - 130, w: 170 }, "pop", { rotation: 34, shade: 40 }), ...sign(ctx, { color: "paper" }),
        ]);
      },
    },
    {
      id: "tra-objeto", family: "traco", label: "Seta e objeto", hint: "A palavra, a seta com laço e o objeto explicando", kinds: ["step", "cover", "image", "quote", "cta"],
      build: (c, ctx) => {
        const t = say(c, { x: S, y: head(ctx) - 6, w: ctx.W - 2 * S, h: isStory(ctx) ? 560 : 420 }, { color: "contrast", hot: "pop", curve: "arco", bend: 22, tip: "pincel", thick: 13, shade: 0 });
        const size = isStory(ctx) ? 640 : 520;
        const oy = Math.max(under(t) + 60, foot(ctx) - size + 20);
        const s = closing(c, { x: M, y: foot(ctx) - 30, w: 400, h: 330 }, { up: true, color: "contrast", size: 38, pill: "accent" });
        const ox = ctx.W - size - 40;
        return page("background", [
          shapeEl("decor", "circle", { x: ox + 20, y: oy + 40, w: size - 60, h: size - 60 }, "accentSoft"), object(nth(c), ox, oy, size, -5), t, ...s.els,
          doodle("setaVolta", { x: M + 60, y: Math.max(under(t) + 34, s.top - 240), w: 290 }, "pop", { h: 190, tip: "caneta", strokeWidth: 9 }),
          doodle("raios", { x: ctx.W - 150, y: oy - 20, w: 90 }, "pop", { tip: "caneta", strokeWidth: 9 }), ...sign(ctx),
        ]);
      },
    },
    {
      id: "tra-volta", family: "traco", label: "Frase em volta", hint: "A frase dá a volta na pessoa, como um pensamento", kinds: ["quote", "cover", "image", "cta"],
      build: (c, ctx) => {
        const y = head(ctx) - 10, bottom = foot(ctx);
        const s = closing(c, { x: M, y: bottom - 6, w: 780, h: 150 }, { up: true, color: "paper", size: 38, pill: "accentSoft" });
        const t = say(c, { x: 64, y, w: ctx.W - 128, h: isStory(ctx) ? 1000 : 780 }, { voice: "corrida", upper: false, curve: "volta", bend: 38, thick: 12, bounce: 20 });
        // A pessoa cabe por dentro da volta: o alto fica uma letra e meia abaixo da frase.
        const letter = sketchText(t.text, t.w, t.h, t.sketch!, { upper: false, align: "center" }).letters[0]?.unit ?? 90;
        const p = person(c, { x: 64 + letter * 1.5, y: y + letter * 1.75, w: ctx.W - 128 - letter * 3, h: ctx.H - y - letter * 1.75 + 10 }, {}, undefined, true);
        return page("accent", [p.img, night(ctx, 420), ...until(p.lines, s.top - 34), t, ...s.els, ...sign(ctx, { color: "paper" })]);
      },
    },
    {
      id: "tra-mista", family: "traco", label: "Reta e à mão", hint: "Frase limpa com uma palavra desenhada por cima da foto", kinds: ["quote", "cover", "image", "step", "cta"],
      build: (c, ctx) => {
        const role = headRole(c), { lead, giant, tail } = giantOf(headOf(c));
        const els: CanvasTextEl[] = [];
        let y = head(ctx) + 6, part = 0;
        const plain = (text: string) => {
          if (!text) return;
          const width = (t2: string) => (measuredWidth("Host Grotesk", 600, false, t2) ?? t2.length * 0.55) * 74;
          const rows = breakLines(text, width(text) > ctx.W - 2 * M ? 2 : 1), size = Math.floor(Math.min(74, 74 * Math.min(...rows.map(l => (ctx.W - 2 * M) / width(l)))));
          for (const l of rows) { els.push({ ...textEl(role, l, { x: M, y, w: ctx.W - 2 * M, h: Math.ceil(size * 1.18) }, { font: "sans", size, weight: 600, lineHeight: 1.1, letterSpacing: -0.025, color: "paper" }), part: part++ }); y += Math.ceil(size * 1.12); }
        };
        plain(lead);
        const big = say(c, { x: M - 8, y: y + 14, w: ctx.W - 2 * M + 16, h: isStory(ctx) ? 330 : 250 }, { text: giant, voice: "corrida", upper: false, curve: "sobe", bend: 14, align: "left", thick: 13, role, part: part++, bounce: 20 });
        els.push(big);
        y = under(big) + 26;
        plain(tail);
        const s = closing(c, { x: M, y: foot(ctx) - 6, w: 760, h: 170 }, { up: true, color: "paper", size: 38, pill: "accentSoft" });
        const p = shot(c, ctx, y, s.top - 34);
        return page("primary", [...p.back, night(ctx), ...p.lines, ...rays(ctx, p.subject, y + 20), ...els, ...s.els, ...sign(ctx, { color: "paper" })]);
      },
    },
    {
      id: "tra-balao", family: "traco", label: "Balão riscado", hint: "A fala num balão desenhado, saindo da foto", kinds: ["quote", "image", "cover", "step", "cta"],
      build: (c, ctx) => {
        const box = { x: 100, y: head(ctx) - 40, w: ctx.W - 200, h: isStory(ctx) ? 700 : 560 };
        const t = say(c, { x: box.x + box.w * 0.12, y: box.y + box.h * 0.13, w: box.w * 0.76, h: box.h * 0.56 }, { curve: "reto", tip: "giz", thick: 11, bounce: 40, at: "mid" });
        const s = closing(c, { x: M, y: foot(ctx) - 6, w: 760, h: 150 }, { up: true, color: "paper", size: 38, pill: "accentSoft" });
        const p = shot(c, ctx, box.y + box.h + 36, s.top - 34);
        return page("primary", [...p.back, night(ctx), ...p.lines, doodle("balao", box, "pop", { strokeWidth: 12, shade: 40, flipX: Boolean(p.subject && p.subject.x + p.subject.w / 2 > ctx.W * 0.52) }), t, ...s.els, ...sign(ctx, { color: "paper" })]);
      },
    },
    {
      id: "tra-passo", family: "traco", label: "Passo riscado", hint: "Número enorme a pincel e a pessoa contornada", kinds: ["step", "image", "quote", "cta"],
      build: (c, ctx) => {
        const y = head(ctx) - 10, num = (c.step ?? "").trim();
        const n = num ? say(c, { x: S, y, w: 210, h: 250 }, { text: num, role: "step", tip: "pincel", thick: 15, curve: "reto", bounce: 30, shade: 0, color: "contrast", align: "left" }) : null;
        const tx = n ? S + 240 : S;
        const t = say(c, { x: tx, y, w: ctx.W - S - tx, h: isStory(ctx) ? 440 : 340 }, { color: "contrast", hot: "pop", align: "left", curve: "sobe", bend: 14, thick: 12, tip: "pincel", shade: 0 });
        const s = closing(c, { x: M, y: Math.max(under(t), n ? under(n) : 0) + 50, w: 440, h: 330 }, { color: "contrast", size: 39, pill: "accent" });
        const from = Math.max(under(t), n ? under(n) : 0) + 40;
        const p = person(c, { x: 500, y: from, w: ctx.W - 500, h: ctx.H - from + 6 }, { color: "accent", strokeWidth: 12, shade: 30 }, { x: 150, y: s.end + 30, w: ctx.W - 180, h: ctx.H - s.end - 24 });
        return page("background", [
          shapeEl("decor", "circle", { x: 520, y: ctx.H - 560, w: 620, h: 620 }, "accentSoft"), p.img, ...p.lines, ...(n ? [n] : []), t, ...s.els, ...sign(ctx).slice(0, 1),
        ]);
      },
    },
    {
      id: "tra-lista", family: "traco", label: "Lista a giz", hint: "Título desenhado, certos riscados e linhas à mão", kinds: ["checklist", "step"],
      build: (c, ctx) => {
        const rows = rowsOf(c, 5), y = head(ctx) - 6;
        const t = say(c, { x: S, y, w: ctx.W - 2 * S, h: isStory(ctx) ? 380 : 300 }, { curve: "arco", bend: 20, hot: "paper", thick: 12 });
        const from = under(t) + 70, bottom = foot(ctx) - 6;
        const step = Math.min(210, (bottom - from) / Math.max(1, rows.length));
        const els: CanvasElement[] = [t];
        rows.forEach((r, i) => {
          const top = from + i * step;
          const text = read(c, r.role, r.text, { x: M + 116, y: top, w: ctx.W - 2 * M - 116, h: step - 34 }, { size: 41, weight: 500, lineHeight: 1.26, color: "paper", ...(r.part !== undefined ? { part: r.part } : {}) });
          const mid = top + (step - 24) / 2;
          els.push(doodle("check", { x: M, y: mid - 34, w: 76 }, "pop", { strokeWidth: 11, shade: 40, rotation: (i % 3) * 5 - 5 }), { ...text, y: Math.round(mid - text.h / 2) });
          if (i < rows.length - 1) els.push(freeLine([[[M, top + step - 12], [ctx.W * 0.4, top + step - 16 + (i % 2) * 7], [ctx.W - M, top + step - 11]]], "pop", { strokeWidth: 4, opacity: 0.6, tip: "caneta" }));
        });
        return page("accent", [...els, ...sign(ctx, { color: "paper" })]);
      },
    },
    {
      id: "tra-dupla", family: "traco", label: "Dois lados", hint: "Errado e certo, cada um com a sua cor e o seu rabisco", kinds: ["before_after", "checklist"],
      build: (c, ctx) => {
        const rows = rowsOf(c, 2), y0 = head(ctx) - 20, cutAt = Math.round(ctx.H * (isStory(ctx) ? 0.53 : 0.545));
        const title = c.title ? say(c, { x: S, y: y0, w: ctx.W - 2 * S, h: isStory(ctx) ? 260 : 190 }, { color: "contrast", hot: "pop", curve: "reto", tip: "pincel", thick: 13, shade: 0 }) : null;
        const els: CanvasElement[] = [rect({ x: 0, y: cutAt, w: ctx.W, h: ctx.H - cutAt }, "accent", { radius: 0 }), ...(title ? [title] : [])];
        rows.forEach((r, i) => {
          const top = i ? cutAt + 64 : (title ? under(title) : y0) + 60, end = i ? foot(ctx) - 4 : cutAt - 40;
          const ink: CanvasColor = i ? "paper" : "contrast";
          const label = r.label ? say(c, { x: M + 150, y: top, w: 640, h: 150 }, { text: r.label.text, role: r.label.role, voice: "corrida", upper: false, curve: "reto", align: "left", color: i ? "accentSoft" : "pop", thick: 12, bounce: 20, tip: i ? "giz" : "pincel", shade: i ? 40 : 0 }) : null;
          const ty = label ? under(label) + 26 : top;
          const text = read(c, r.role, r.text, { x: M + 150, y: ty, w: ctx.W - 2 * M - 150, h: end - ty }, { size: 50, weight: 500, lineHeight: 1.26, color: ink, ...(r.part !== undefined ? { part: r.part } : {}) });
          els.push(doodle(i ? "check" : "xis", { x: M - 6, y: top + 6, w: 112 }, i ? "accentSoft" : "pop", { strokeWidth: 14, tip: i ? "giz" : "pincel", shade: i ? 40 : 0 }), ...(label ? [label] : []), text);
        });
        return page("background", [...els, ...sign(ctx, { color: "paper" })]);
      },
    },
    {
      id: "tra-placa", family: "traco", label: "Recado na placa", hint: "A frase escrita à mão numa placa de porta", kinds: ["cover", "quote", "step", "cta"],
      build: (c, ctx) => {
        const w = isStory(ctx) ? 880 : 800, x = (ctx.W - w) / 2 + 24, y = isStory(ctx) ? 170 : -20, h = w * TALL.placa;
        const board: Frame = { x: x + w * 0.165, y: y + h * 0.275, w: w * 0.62, h: h * 0.6 };
        const t = say(c, { x: board.x + 20, y: board.y + 30, w: board.w - 40, h: board.h - 70 }, { color: "#2A1A12", curve: "arco", bend: 14, tip: "pincel", thick: 12, shade: 0, script: true, at: "mid", bounce: 35 });
        const s = closing(c, { x: M + 40, y: y + h + 34, w: ctx.W - 2 * M - 80, h: foot(ctx) - y - h - 50 }, { align: "center", color: "paper", pill: "background" });
        return page("primary", [
          backdrop("porta", ctx, ["accent", "primary"]), sheet(board, "#F3E8CB"), prop("placa", x, y, w), t, ...s.els,
          doodle("raios", { x: x + w - 60, y: y + h * 0.2, w: 110 }, "pop", { strokeWidth: 11, shade: 40 }), doodle("raios", { x: x - 40, y: y + h * 0.84, w: 100 }, "pop", { strokeWidth: 11, shade: 40, rotation: 180 }), ...sign(ctx, { color: "paper" }),
        ]);
      },
    },
    {
      id: "tra-capa", family: "traco", label: "Capa de livro", hint: "O título desenhado na capa de um livro, com o objeto saindo", kinds: ["cover", "quote", "image", "cta"],
      build: (c, ctx) => {
        const w = 720, h = isStory(ctx) ? 1000 : 880, x = (ctx.W - w) / 2, y = isStory(ctx) ? 320 : 120, tilt = -4;
        const book: Frame = { x, y, w, h };
        const t = say(c, { x: x + 90, y: y + 90, w: w - 140, h: h * 0.56 }, { color: "contrast", curve: "sobe", bend: 16, tip: "pincel", thick: 14, shade: 0, script: true, rotation: tilt, at: "mid" });
        const s = closing(c, { x: M, y: foot(ctx) - 6, w: 600, h: 150 }, { up: true, color: "paper", size: 37, pill: "background" });
        return page("accent", [
          rect({ x: x + 22, y: y + 26, w, h }, "primary", { rotation: tilt, radius: 14, opacity: 0.55 }), rect({ x: x + 10, y: y + 8, w: w + 8, h }, "background", { rotation: tilt, radius: 10 }),
          rect(book, "accentSoft", { rotation: tilt, radius: 12 }), { ...freeLine([[[x + 46, y + 14], [x + 42, y + h / 2], [x + 47, y + h - 14]]], "primary", { strokeWidth: 5, tip: "caneta", opacity: 0.45 }), rotation: tilt, x: x + 46 - h * 0.035 * 0 },
          t, object(nth(c), x + w - 330, y + h - 330, 400, 8), doodle("espiral", { x: x + 110, y: y + h - 230, w: 130 }, "primary", { tip: "pincel", strokeWidth: 11, rotation: tilt }), night(ctx, 380), ...s.els, ...sign(ctx, { color: "paper" }),
        ]);
      },
    },
    {
      id: "tra-convite", family: "traco", label: "Convite riscado", hint: "Chamada com seta até o botão e a pessoa ao lado", kinds: ["cta", "quote", "cover"],
      build: (c, ctx) => {
        const t = say(c, { x: S, y: head(ctx) - 10, w: ctx.W - 2 * S, h: isStory(ctx) ? 520 : 400 }, { curve: "arco", bend: 26, hot: "paper", grow: 112, tip: "giz", thick: 12 });
        const from = under(t) + 50;
        const s = closing(c, { x: M, y: from + (isStory(ctx) ? 120 : 40), w: 440, h: 280 }, { color: "paper", size: 39, pill: "accentSoft" });
        const p = person(c, { x: 480, y: from, w: ctx.W - 480, h: ctx.H - from + 6 });
        return page("primary", [
          shapeEl("decor", "circle", { x: 490, y: ctx.H - 620, w: 700, h: 700 }, "accent"), p.img, ...p.lines, t, ...s.els,
          ...(isCta(c) ? [doodle("setaVolta", { x: M + 20, y: s.end + 40, w: 250 }, "pop", { h: 170, flipY: true, shade: 40 })] : [doodle("nuvem", { x: M, y: s.end + 40, w: 300 }, "pop", { shade: 40 })]), ...sign(ctx, { color: "paper" }).slice(0, 1),
        ]);
      },
    },
  ];
}
