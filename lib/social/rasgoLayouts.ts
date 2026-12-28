import {
  textEl,
  type CanvasColor, type CanvasElement, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { isPair, rowsOf } from "./ensaioLayouts";
import { PAPER, copy, cut, field, headLines, inRow, inkLeft, inkSpan, inkWidth, isCta, isStory, mark, noteOf, scene, support, type HeadOpts } from "./recorte";

/**
 * Papel Rasgado: cada linha da manchete vive na sua tira de papel, uma cor manda na página e a pessoa
 * recortada, nessa mesma cor, conduz o carrossel.
 */

const TILTS = [-2.4, 1.2, -1.4, 2, -1];

/** Manchete em tiras. A última linha e a de destaque levam a cor do pacote. */
function strips(c: SlideContent, box: Frame, o: HeadOpts = {}, turn = -2.4) {
  const { lines, end } = headLines(c, box, { max: 210, ratio: 1.5, leading: 0.36, lines: 4, align: "left", ...o });
  const pads = lines.map(l => l.size * 0.2);
  const papers: CanvasElement[] = [];
  const words: CanvasElement[] = [];
  lines.forEach((l, i) => {
    const { top, base } = inkSpan(l);
    const roof = /[ÁÀÂÃÉÊÍÓÔÕÚ]/i.test(l.text) ? l.size * 0.16 : 0;
    const pad = pads[i]!;
    const strip = { x: inkLeft(l) - pad * 1.5, y: top - pad - roof, w: inkWidth(l) + pad * 3, h: base - top + pad * 2 + roof };
    const colored = lines.length === 1 || i % 2 === 1;
    papers.push(mark("scrap", strip, PAPER, { rotation: turn, glyph: `tira${i}` }));
    // A letra gira em volta do centro da tira, e não do centro da própria caixa.
    const cx = strip.x + strip.w / 2;
    const cy = strip.y + strip.h / 2;
    const a = (turn * Math.PI) / 180;
    const dx = l.x + l.w / 2 - cx;
    const dy = l.y + l.h / 2 - cy;
    words.push({ ...l, x: Math.round(cx + dx * Math.cos(a) - dy * Math.sin(a) - l.w / 2), y: Math.round(cy + dx * Math.sin(a) + dy * Math.cos(a) - l.h / 2), rotation: turn, color: colored ? "pop" : "contrast" });
  });
  return { els: [...papers, ...words], end: Math.round(end + pads.at(-1)! + 10), right: Math.max(...lines.map(l => inkLeft(l) + inkWidth(l))) };
}

/** Bilhete na fita, no alto. */
function kicker(c: SlideContent, x: number, y: number): CanvasElement[] {
  if (!c.eyebrow) return [];
  const w = Math.min(600, c.eyebrow.length * 20 + 110);
  return [
    mark("scrap", { x, y, w, h: 68 }, PAPER, { rotation: -2, glyph: "bilhete" }),
    mark("tape", { x: x - 34, y: y - 14, w: 96, h: 38 }, "#CFC4AC", { rotation: -24 }),
    textEl("eyebrow", c.eyebrow, { x: x + 44, y: y + 9, w: w - 70, h: 50 }, { font: "hand", size: 40, weight: 400, lineHeight: 1.2, letterSpacing: 0, rotation: -2 } as Partial<CanvasTextEl>),
  ];
}
/** Número do passo num pedaço de papel; nas outras páginas, só a numeração do carrossel. */
function badge(ctx: LayoutCtx, c: SlideContent): CanvasElement[] {
  const s = 136;
  const y = field(ctx).y - 34;
  const x = ctx.W - 92 - s;
  if (!c.step) return [textEl("chrome", "{{counter}}", { x: ctx.W - 112 - 220, y: y + 30, w: 220, h: 50 }, { font: "condensed", size: 38, weight: 900, align: "right", lineHeight: 1.2 })];
  return [
    mark("ticks", { x: x - 62, y: y - 22, w: 60, h: 58 }, "accent", { borderWidth: 7, rotation: -30 }),
    mark("scrap", { x, y, w: s, h: s }, PAPER, { glyph: "disco", rotation: 4 }),
    textEl("step", c.step, { x, y: y + 36, w: s, h: 66 }, { font: "condensed", size: 54, weight: 900, align: "center", lineHeight: 1.2 }),
  ];
}
/** Fundo: pontos de retícula, estouro de cor e papel rasgado no pé. */
function stage(ctx: LayoutCtx, side: "esquerda" | "direita" = "esquerda"): CanvasElement[] {
  const { W, H } = ctx;
  return [
    mark("dot-fade", { x: 0, y: H * 0.42, w: W, h: H * 0.58 }, "accentSoft", { glyph: "baixo", opacity: 0.6 }),
    mark("rip", side === "esquerda" ? { x: 0, y: H - 300, w: 430, h: 300 } : { x: W - 430, y: H - 300, w: 430, h: 300 }, "#17151A", { glyph: side }),
  ];
}
const handle = (ctx: LayoutCtx): CanvasElement[] => {
  const y = ctx.H - (isStory(ctx) ? 280 : 108);
  return [mark("scrap", { x: ctx.W / 2 - 150, y, w: 300, h: 54 }, PAPER, { glyph: "arroba", rotation: -1.5 }), textEl("chrome", "{{handle}}", { x: ctx.W / 2 - 140, y: y + 10, w: 280, h: 34 }, { size: 23, weight: 600, align: "center", lineHeight: 1.3 })];
};
const print = { tone: "duo", duoLight: "#FFFFFF", duoDark: "accent", cutline: 18, borderColor: PAPER, shadow: "note" } as const;
const PAPERS: CanvasColor = PAPER;
const slip = (c: SlideContent, box: Frame, tilt: number, seed: string, text: CanvasTextEl): CanvasElement[] => [mark("scrap", box, PAPERS, { rotation: tilt, glyph: seed }), { ...inRow(text, box.y, box.h), rotation: tilt }];
const ctaSlip = (c: SlideContent, x: number, y: number, w: number, fill: CanvasColor = "accent"): CanvasElement[] =>
  isCta(c) ? [mark("scrap", { x, y, w, h: 104 }, fill, { rotation: -2, glyph: "botao" }), textEl("cta", c.cta!, { x: x + 20, y: y + 22, w: w - 40, h: 60 }, { font: "condensed", size: 46, weight: 900, upper: true, align: "center", lineHeight: 1.25, rotation: -2 } as Partial<CanvasTextEl>)] : [];

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function rasgoLayouts(): LayoutDef[] {
  return [
    {
      id: "ras-capa", family: "rasgo", label: "Tiras e pessoa", hint: "Manchete em tiras de papel rasgado e pessoa recortada saindo da página", kinds: ["cover", "quote", "image", "cta"],
      build: (c, ctx) => {
        const f = field(ctx);
        const top = f.y + (c.eyebrow ? 150 : 20);
        const t = strips(c, { x: f.x + 10, y: top, w: f.w - 20, h: isStory(ctx) ? 660 : 500 }, { max: 230 });
        const sup = support(c, { x: f.x, y: t.end + 58, w: 310, h: 280 }, { size: 40, weight: 600, lineHeight: 1.3 });
        const y = t.end - 30;
        const els: CanvasElement[] = [
          ...stage(ctx),
          mark("burst", { x: ctx.W - 330, y: t.end - 40, w: 420, h: 420 }, "accent", { rotation: 12 }),
          cut(c, { x: 370, y, w: ctx.W - 390, h: ctx.H - y }, print),
          ...kicker(c, f.x + 20, f.y - 14),
          ...badge(ctx, c),
          ...t.els,
        ];
        if (sup) els.push(sup, mark("swash", { x: sup.x, y: sup.y + sup.h + 12, w: 220, h: 24 }, "accent", { borderWidth: 7 }));
        els.push(...ctaSlip(c, f.x - 10, f.bottom - 130, 420));
        return { background: "background", texture: "grain", elements: [...els, ...handle(ctx)] };
      },
    },
    {
      id: "ras-passo", family: "rasgo", label: "Passo no papel", hint: "Título em tiras, explicação numa folha rasgada e recado à mão", kinds: ["step", "free", "quote"],
      build: (c, ctx) => {
        const f = field(ctx);
        const t = strips(c, { x: f.x + 10, y: f.y + 40, w: f.w - 200, h: f.h * 0.36 }, { max: 200 });
        const els: CanvasElement[] = [...stage(ctx, "direita"), ...badge(ctx, c), ...t.els];
        const sup = support(c, { x: f.x + 64, y: 0, w: f.w - 190, h: 300 }, { size: 52, weight: 500, lineHeight: 1.28 });
        const top = t.end + 50;
        if (sup) {
          const h = sup.h + 116;
          els.push(...slip(c, { x: f.x, y: top, w: f.w - 60, h }, 1, "folha", sup), mark("tape", { x: f.x + f.w - 210, y: top - 20, w: 130, h: 44 }, "#CFC4AC", { rotation: 14 }));
        }
        const note = noteOf(c);
        const free = f.bottom - (sup ? top + sup.h + 116 : top);
        if (note && free > 150) {
          els.push(textEl("note", note, { x: f.x + 6, y: f.bottom - Math.min(150, free - 40), w: 600, h: 76 }, { font: "hand", size: 58, weight: 400, lineHeight: 1.15, letterSpacing: 0, rotation: -2 } as Partial<CanvasTextEl>));
          els.push(mark("swash", { x: f.x + 6, y: f.bottom - Math.min(150, free - 40) + 78, w: Math.min(560, note.length * 23), h: 24 }, "accent", { borderWidth: 7, rotation: -2 }));
        }
        return { background: "background", texture: "grain", elements: [...els, ...handle(ctx)] };
      },
    },
    {
      id: "ras-meio", family: "rasgo", label: "Passo com pessoa", hint: "Título em tiras no alto, texto de um lado e pessoa do outro", kinds: ["step", "cta", "cover", "free"],
      build: (c, ctx) => {
        const f = field(ctx);
        const cta = isCta(c);
        const t = strips(c, { x: f.x + 10, y: f.y + 40, w: f.w - 200, h: f.h * 0.4 }, { max: 200 });
        const sup = support(c, { x: f.x + f.w - 390, y: t.end + 66, w: 390, h: 330 }, { size: 44, weight: 500, lineHeight: 1.34 });
        const y = t.end - 10;
        const els: CanvasElement[] = [
          ...stage(ctx),
          mark("burst", { x: -110, y: ctx.H - 560, w: 420, h: 420 }, "accentSoft", { rotation: -10 }),
          cut(c, { x: -40, y, w: 590, h: ctx.H - y }, print),
          ...badge(ctx, c),
          ...t.els,
        ];
        if (sup) els.push(sup);
        const note = noteOf(c);
        if (note && sup) els.push(textEl("note", note, { x: sup.x, y: sup.y + sup.h + 34, w: 390, h: 118 }, { font: "hand", size: 48, weight: 400, lineHeight: 1.1, letterSpacing: 0, color: "pop" }));
        if (cta && sup) els.push(...ctaSlip(c, sup.x - 20, Math.min(f.bottom - 130, sup.y + sup.h + 54), 410));
        return { background: "background", texture: "grain", elements: [...els, ...handle(ctx)] };
      },
    },
    {
      id: "ras-lista", family: "rasgo", label: "Lista em tiras", hint: "Cada item na sua tira de papel, sobre a cor do pacote", kinds: ["checklist", "free"],
      build: (c, ctx) => {
        const f = field(ctx);
        const rows = rowsOf(c, 5);
        const t = strips(c, { x: f.x + 10, y: f.y + 36, w: f.w - 200, h: f.h * 0.3 }, { max: 170, lines: 3 });
        const els: CanvasElement[] = [...badge(ctx, c), ...t.els];
        const note = c.note && !isPair(c) ? c.note : "";
        const top = t.end + 54;
        const row = Math.min(isStory(ctx) ? 176 : 148, (f.bottom - 50 - (note ? 96 : 0) - top) / Math.max(1, rows.length));
        rows.forEach((r, i) => {
          const y = top + i * row;
          const box = { x: f.x + (i % 2 ? 34 : 0), y, w: f.w - 40, h: row - 18 };
          els.push(...slip(c, box, TILTS[i % TILTS.length]! * 0.45, `item${i}`, copy(c, r.role, r.text, { x: box.x + 104, y: 0, w: box.w - 140, h: row - 34 }, { part: r.part, size: 41, weight: 600, lineHeight: 1.2 })));
          els.push(textEl("decor", String(i + 1), { x: box.x + 30, y: y + (row - 18) / 2 - 32, w: 60, h: 64 }, { font: "condensed", size: 54, weight: 900, color: "pop", lineHeight: 1.2, align: "center" }));
        });
        if (note) els.push(textEl("note", note, { x: f.x, y: top + rows.length * row + 14, w: f.w, h: 70 }, { font: "hand", size: 52, weight: 400, lineHeight: 1.2, letterSpacing: 0, rotation: -1 } as Partial<CanvasTextEl>));
        return { background: "accent", texture: "grain", elements: [...els, ...handle(ctx)] };
      },
    },
    {
      id: "ras-lados", family: "rasgo", label: "Rasga e troca", hint: "O jeito antigo num papel escuro e o novo num papel claro por cima", kinds: ["before_after", "checklist"],
      build: (c, ctx) => {
        const f = field(ctx);
        const rows = rowsOf(c, 2);
        const t = strips(c, { x: f.x + 10, y: f.y + 36, w: f.w - 200, h: f.h * 0.29 }, { max: 170, lines: 3 });
        const els: CanvasElement[] = [...stage(ctx, "direita"), ...badge(ctx, c), ...t.els];
        const top = t.end + 50;
        const h = Math.min(isStory(ctx) ? 420 : 330, (f.bottom - 40 - top + 26) / 2);
        rows.forEach((r, i) => {
          const box = { x: i ? f.x + 60 : f.x - 10, y: top + i * (h - 14), w: f.w - 50, h };
          const tilt = i ? 1.2 : -1.4;
          els.push(mark("scrap", box, i ? PAPER : "#17151A", { rotation: tilt, glyph: `lado${i}` }));
          if (r.label) els.push(textEl(r.label.role, r.label.text, { x: box.x + 56, y: box.y + 40, w: box.w - 110, h: 68 }, { font: "condensed", size: 52, weight: 900, upper: true, lineHeight: 1.2, color: i ? "pop" : "contrast", rotation: tilt } as Partial<CanvasTextEl>));
          els.push({ ...inRow(copy(c, r.role, r.text, { x: box.x + 56, y: 0, w: box.w - 112, h: h - 150 }, { part: r.part, size: 47, weight: 500, lineHeight: 1.24 }), box.y + 100, h - 130), rotation: tilt });
        });
        return { background: "background", texture: "grain", elements: [...els, ...handle(ctx)] };
      },
    },
    {
      id: "ras-frase", family: "rasgo", label: "Frase em tiras", hint: "Frase grande em tiras no centro de uma página de cor", kinds: ["quote", "cover", "cta"],
      build: (c, ctx) => {
        const f = field(ctx);
        const sup = support(c, { x: f.x + 60, y: 0, w: f.w - 120, h: 120 }, { align: "center", size: 38, weight: 600 });
        const foot = (sup ? sup.h + 60 : 0) + (isCta(c) ? 150 : 0) + 40;
        const t = strips(c, { x: f.x, y: f.y + 150, w: f.w, h: f.h - foot - 160 }, { align: "center", max: 270, lines: 5, valign: "center" }, -3);
        const els: CanvasElement[] = [
          mark("burst", { x: ctx.W / 2 - 620, y: ctx.H / 2 - 640, w: 1240, h: 1240 }, "accentSoft", { opacity: 0.34, rotation: 8 }),
          ...kicker(c, f.x, f.y - 14),
          ...badge(ctx, c),
          ...t.els,
        ];
        if (sup) els.push({ ...sup, y: f.bottom - 40 - (isCta(c) ? 150 : 0) - sup.h });
        els.push(...ctaSlip(c, ctx.W / 2 - 240, f.bottom - 150, 480, "#17151A"));
        return { background: "accent", texture: "grain", elements: [...els, ...handle(ctx)] };
      },
    },
    {
      id: "ras-foto", family: "rasgo", label: "Foto colada", hint: "Foto numa cor só, presa com fita, com a manchete em tiras por cima", kinds: ["image", "cover", "quote", "step"],
      build: (c, ctx) => {
        const f = field(ctx);
        const h = f.h * (isStory(ctx) ? 0.56 : 0.51);
        const box = { x: f.x - 20, y: f.y + 66, w: f.w - 40, h };
        const top = box.y + h - 90;
        const sup = support(c, { x: f.x, y: 0, w: f.w * 0.8, h: 110 }, { size: 36, weight: 600 });
        const t = strips(c, { x: f.x + 24, y: top, w: f.w - 40, h: f.bottom - 30 - top - (sup ? sup.h + 50 : 0) }, { max: 180, lines: 3 });
        const els: CanvasElement[] = [
          ...stage(ctx, "direita"),
          { ...scene(c, box, { tone: "duo", duoLight: "#FFFFFF", duoDark: "accent", borderWidth: 18, borderColor: PAPER, shadow: "note" }), rotation: -2 },
          mark("tape", { x: box.x - 30, y: box.y - 10, w: 150, h: 48 }, "#CFC4AC", { rotation: -32 }),
          ...badge(ctx, c),
          ...t.els,
        ];
        if (sup) els.push({ ...sup, y: Math.min(f.bottom - 26 - sup.h, t.end + 34) });
        return { background: "background", texture: "grain", elements: [...els, ...handle(ctx)] };
      },
    },
  ];
}
