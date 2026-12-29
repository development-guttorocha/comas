import {
  shapeEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasTextEl, type Frame, type LayoutDef, type SlideContent,
} from "./canvas";
import { isPair, rowsOf } from "./ensaioLayouts";
import { PAPER, copy, cut, field, headLines, inRow, inkLeft, inkSpan, inkWidth, invite, isCta, isStory, mark, noteOf, rect, scene, sign, support, type HeadOpts } from "./recorte";

/**
 * Letra à Mão: título desenhado em linhas curvas e paralelas, cor chapada, gente em preto e branco com
 * contorno vivo e riscos de caneta. A curva é o mesmo arco para todas as linhas (`bend` é o raio), então
 * linha comprida curva mais e o espaço entre elas não muda.
 */

type Lettering = HeadOpts & { /** Raio do arco em px; 0 = linhas retas. */ bend?: number; tilt?: number };

/** Manchete desenhada. Devolve as linhas, o fim da tinta e os limites para os riscos. */
function lettering(c: SlideContent, box: Frame, o: Lettering = {}) {
  const { bend = 1500, tilt = 0, ...head } = o;
  const sag = bend ? (box.w * box.w) / (8 * Math.abs(bend)) : 0;
  const { lines, end } = headLines(c, { ...box, y: box.y + sag / 2, h: box.h - sag }, { max: 210, ratio: 1.6, leading: 0.19, lines: 5, ...head });
  const els = lines.map((l): CanvasTextEl => {
    const degrees = bend ? (inkWidth(l) / bend) * (180 / Math.PI) : 0;
    return { ...l, rotation: tilt, ...(degrees ? { arc: Math.round(degrees * 10) / 10 } : {}) };
  });
  const left = Math.min(...els.map(inkLeft));
  const right = Math.max(...els.map(l => inkLeft(l) + inkWidth(l)));
  return { els, end: Math.round(end + sag / 2), left, right, top: inkSpan(els[0]!).top };
}
const hand = (role: CanvasTextEl["role"], text: string, box: Frame, o: Partial<CanvasTextEl> = {}) =>
  textEl(role, text, box, { font: "hand", size: 48, weight: 400, lineHeight: 1.1, letterSpacing: 0, ...o });
const kicker = (c: SlideContent, box: Frame, o: Partial<CanvasTextEl> = {}): CanvasElement[] =>
  c.eyebrow ? [textEl("eyebrow", c.eyebrow, { ...box, h: 40 }, { size: 27, weight: 600, lineHeight: 1.25, ...o })] : [];
/** Cor viva que aparece tanto na linha de destaque quanto no contorno da pessoa. */
const NEON: CanvasColor = "pop";

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function letraLayouts(): LayoutDef[] {
  return [
    {
      id: "let-titulo", family: "letra", label: "Só letra", hint: "Título desenhado à mão, em arco, enchendo a página de cor", kinds: ["cover", "quote", "cta", "step"],
      build: (c, ctx) => {
        const f = field(ctx);
        const sup = support(c, { x: f.x + 90, y: 0, w: f.w - 180, h: 150 }, { align: "center" });
        const cta = isCta(c) ? 128 : 0;
        const foot = (sup ? sup.h + 56 : 0) + cta;
        const top = f.y + (c.eyebrow ? 84 : 0);
        const room = f.bottom - top - foot;
        const t = lettering(c, { x: f.x, y: top, w: f.w, h: room }, { max: 300, bend: 1700, valign: "center" });
        const els: CanvasElement[] = [...kicker(c, { x: f.x, y: f.y, w: f.w, h: 40 }, { align: "center" }), ...t.els];
        const last = t.els.at(-1)!;
        const side = inkLeft(last) + inkWidth(last);
        if (side < ctx.W - 150) els.push(mark("ticks", { x: Math.min(side + 36, ctx.W - 140), y: last.y - 18, w: 96, h: 92 }, NEON, { rotation: 38 }));
        if (sup) els.push({ ...sup, y: f.bottom - cta - sup.h });
        els.push(...invite(c, { x: f.x + 100, y: f.bottom - 88, w: f.w - 200, h: 84 }));
        return { background: "background", texture: "grain", elements: [...els, ...sign(ctx)] };
      },
    },
    {
      id: "let-recorte", family: "letra", label: "Pessoa contornada", hint: "Título em arco e pessoa em preto e branco com contorno de cor", kinds: ["cover", "cta", "quote", "image"],
      build: (c, ctx) => {
        const f = field(ctx);
        const story = isStory(ctx);
        const top = f.y + (c.eyebrow ? 64 : 0);
        const t = lettering(c, { x: f.x - 10, y: top, w: f.w + 20, h: story ? 640 : 470 }, { max: 190, bend: 1150, lines: 4, leading: 0.32 });
        const sup = support(c, { x: f.x, y: 0, w: 330, h: 300 }, { size: 36 });
        const cta = isCta(c);
        const y = t.end + 34;
        const h = ctx.H - y;
        // Com texto de apoio, a pessoa começa depois dele: livro aberto e paletó largo não cobrem a frase.
        const left = sup ? sup.x + sup.w + 24 : ctx.W - 690;
        const box = { x: left, y, w: ctx.W - 30 - left, h };
        const els: CanvasElement[] = [
          ...kicker(c, { x: f.x, y: f.y - 6, w: f.w, h: 40 }, { align: "center" }),
          cut(c, box, { tone: "bw", cutline: 12, borderColor: "accentSoft" }),
          mark("ticks", { x: box.x - 34, y: y + 30, w: 120, h: 116 }, "accentSoft", { rotation: -14 }),
          ...t.els,
        ];
        const base = f.bottom - (cta ? 130 : 0);
        if (sup) els.push({ ...sup, y: base - sup.h });
        els.push(...invite(c, { x: f.x, y: f.bottom - 88, w: 420, h: 84 }, { align: "left", size: 31 }));
        const [handle] = sign(ctx);
        return { background: "background", texture: "grain", elements: [...els, handle!] };
      },
    },
    {
      id: "let-foto", family: "letra", label: "Letra sobre foto", hint: "Foto em preto e branco na página inteira com título desenhado embaixo", kinds: ["image", "cover", "quote", "cta"],
      build: (c, ctx) => {
        const f = field(ctx);
        const sup = support(c, { x: f.x + 80, y: 0, w: f.w - 160, h: 110 }, { align: "center" });
        const cta = isCta(c) ? 124 : 0;
        const foot = (sup ? sup.h + 40 : 0) + cta;
        const h = f.h * 0.42;
        const t = lettering(c, { x: f.x, y: f.bottom - foot - h, w: f.w, h }, { max: 200, bend: -1700, lines: 3, valign: "bottom" });
        const els: CanvasElement[] = [
          scene(c, { x: 0, y: 0, w: ctx.W, h: ctx.H }, { tone: "bw", shade: "bottom", overlay: 0.42 }),
          ...kicker(c, { x: f.x, y: f.y - 6, w: f.w, h: 40 }, { align: "center" }),
          ...t.els,
        ];
        if (sup) els.push({ ...sup, y: f.bottom - cta - sup.h });
        els.push(...invite(c, { x: f.x + 100, y: f.bottom - 88, w: f.w - 200, h: 84 }));
        return { background: "primary", texture: "none", elements: [...els, ...sign(ctx)] };
      },
    },
    {
      id: "let-passo", family: "letra", label: "Passo", hint: "Número desenhado e circulado, título à mão e texto curto", kinds: ["step", "free", "quote"],
      build: (c, ctx) => {
        const f = field(ctx);
        const els: CanvasElement[] = [];
        let y = f.y;
        if (c.step) {
          els.push(
            hand("step", c.step, { x: f.x, y: y + 14, w: 168, h: 116 }, { size: 104, align: "center", color: "pop" }),
            mark("loop", { x: f.x, y, w: 168, h: 144 }, "accentSoft", { borderWidth: 8, rotation: -6 }),
          );
          y += 204;
        } else if (c.eyebrow) {
          els.push(...kicker(c, { x: f.x, y, w: f.w, h: 40 }));
          y += 88;
        }
        const t = lettering(c, { x: f.x - 4, y, w: f.w, h: f.h * 0.4 }, { align: "left", max: 176, bend: 0, tilt: -3, ratio: 1.5, lines: 4 });
        els.push(...t.els);
        const sup = support(c, { x: f.x, y: t.end + 84, w: f.w * 0.82, h: 290 }, { size: 47, weight: 400 });
        if (sup) els.push(sup);
        const note = noteOf(c);
        if (note) {
          const n = hand("note", note, { x: f.x, y: f.bottom - 78, w: f.w, h: 66 }, { size: 58, color: "pop" });
          els.push(n, mark("swash", { x: f.x, y: f.bottom - 6, w: Math.min(f.w, note.length * 25), h: 24 }, "accentSoft", { borderWidth: 7 }));
        }
        return { background: PAPER, texture: "grain", elements: [...els, ...sign(ctx)] };
      },
    },
    {
      id: "let-lista", family: "letra", label: "Lista riscada", hint: "Título à mão e itens com risco de caneta, em página de cor", kinds: ["checklist", "free", "before_after"],
      build: (c, ctx) => {
        const f = field(ctx);
        const rows = rowsOf(c, 5);
        const els: CanvasElement[] = [...kicker(c, { x: f.x, y: f.y, w: f.w, h: 40 })];
        const t = lettering(c, { x: f.x - 4, y: f.y + (c.eyebrow ? 76 : 0), w: f.w, h: f.h * 0.33 }, { align: "left", max: 160, bend: 0, tilt: -2, lines: 3 });
        els.push(...t.els);
        const note = c.note && !isPair(c) ? c.note : "";
        const top = t.end + 74;
        const row = Math.min(isStory(ctx) ? 190 : 130, (f.bottom - (note ? 116 : 0) - top) / Math.max(1, rows.length));
        rows.forEach((r, i) => {
          const y = top + i * row;
          const x = f.x + (r.label ? 210 : 92);
          if (r.label) els.push(textEl(r.label.role, r.label.text, { x: f.x, y: y + row / 2 - 26, w: 196, h: 52 }, { size: 32, weight: 700, color: "pop", lineHeight: 1.3 }));
          else els.push(mark("ticks", { x: f.x + 6, y: y + row / 2 - 24, w: 50, h: 48 }, "accentSoft", { borderWidth: 8, rotation: 96 }));
          els.push(inRow(copy(c, r.role, r.text, { x, y: 0, w: f.x + f.w - x, h: row - 16 }, { part: r.part, size: 45, lineHeight: 1.22 }), y, row));
        });
        if (note) els.push(hand("note", note, { x: f.x, y: f.bottom - 70, w: f.w, h: 62 }, { size: 54, color: "pop" }));
        return { background: "background", texture: "grain", elements: [...els, ...sign(ctx)] };
      },
    },
    {
      id: "let-lados", family: "letra", label: "Troque isto", hint: "O jeito antigo e o novo, um em cada metade de cor", kinds: ["before_after", "checklist"],
      build: (c, ctx) => {
        const f = field(ctx);
        const rows = rowsOf(c, 2);
        const split = Math.round(ctx.H * (isStory(ctx) ? 0.6 : 0.64));
        const t = lettering(c, { x: f.x - 4, y: f.y, w: f.w, h: f.h * 0.27 }, { align: "left", max: 140, bend: 0, tilt: -2, lines: 2 });
        const els: CanvasElement[] = [rect({ x: 0, y: split, w: ctx.W, h: ctx.H - split }, "background", { radius: 0 }), ...t.els];
        rows.forEach((r, i) => {
          const y = i ? split + 58 : t.end + 92;
          const end = i ? f.bottom - 10 : split - 36;
          if (r.label) els.push(hand(r.label.role, r.label.text, { x: f.x, y, w: f.w, h: 72 }, { size: 62, color: i ? "pop" : "contrast" }));
          els.push(copy(c, r.role, r.text, { x: f.x, y: y + 92, w: f.w * 0.92, h: Math.max(90, end - y - 92) }, { part: r.part, size: 54, lineHeight: 1.22 }));
        });
        return { background: PAPER, texture: "grain", elements: [...els, ...sign(ctx)] };
      },
    },
    {
      id: "let-livro", family: "letra", label: "Capa de livro", hint: "Um livro inventado com o seu título na capa", kinds: ["cover", "quote", "cta"],
      build: (c, ctx) => {
        const f = field(ctx);
        const w = 640;
        const sup = support(c, { x: f.x + 60, y: 0, w: f.w - 120, h: 104 }, { align: "center" });
        const cta = isCta(c) ? 118 : 0;
        const h = f.h - (sup ? sup.h + 56 : 0) - cta;
        const x = (ctx.W - w) / 2;
        const t = lettering(c, { x: x + 84, y: f.y + (c.eyebrow ? 120 : 70), w: w - 140, h: h - (c.eyebrow ? 200 : 140) }, { max: 170, bend: 900, valign: "center" });
        const els: CanvasElement[] = [
          rect({ x: x + 20, y: f.y + 18, w, h }, "#F2EEE2", { radius: 6, shadow: "note" }),
          rect({ x: x + 11, y: f.y + 9, w, h }, "#DDD7C6", { radius: 6 }),
          rect({ x, y: f.y, w, h }, "accent", { radius: 6 }),
          shapeEl("decor", "line", { x: x + 40, y: f.y, w: 3, h }, "black", { opacity: 0.22 }),
          ...kicker(c, { x: x + 74, y: f.y + 52, w: w - 120, h: 40 }, { align: "center", size: 25 }),
          ...t.els,
          mark("ticks", { x: x + w + 24, y: f.y - 6, w: 104, h: 100 }, NEON, { rotation: 30 }),
          mark("ticks", { x: x - 122, y: f.y + h - 96, w: 104, h: 100 }, NEON, { rotation: 208 }),
        ];
        if (sup) els.push({ ...sup, y: f.bottom - cta - sup.h });
        els.push(...invite(c, { x: f.x + 100, y: f.bottom - 88, w: f.w - 200, h: 84 }));
        return { background: "background", texture: "grain", elements: [...els, ...sign(ctx)] };
      },
    },
    {
      id: "let-celular", family: "letra", label: "Na tela do celular", hint: "Celular com o texto na tela e riscos de caneta em volta", kinds: ["cta", "checklist", "step", "free"],
      build: (c, ctx) => {
        const f = field(ctx);
        const w = 620;
        const x = (ctx.W - w) / 2;
        const y = f.y + 6;
        const h = ctx.H - y + 60;
        const pad = 62;
        const inner = w - 2 * pad;
        const rows = c.items ? rowsOf(c, 4) : [];
        const t = lettering(c, { x: x + pad, y: y + 148, w: inner, h: rows.length ? 250 : 400 }, { align: "left", max: 128, bend: 0, tilt: -2, lines: rows.length ? 3 : 4 });
        const els: CanvasElement[] = [
          rect({ x, y, w, h }, "#17151A", { radius: 78 }),
          rect({ x: x + 20, y: y + 20, w: w - 40, h: h - 20 }, "accentSoft", { radius: 60 }),
          rect({ x: ctx.W / 2 - 70, y: y + 46, w: 140, h: 38 }, "#17151A", { radius: 19 }),
          ...t.els,
        ];
        let end = t.end + 64;
        if (rows.length) {
          const row = Math.min(isStory(ctx) ? 128 : 136, (f.bottom - 20 - end) / rows.length);
          rows.forEach((r, i) => {
            const ry = end + i * row;
            els.push(shapeEl("decor", "line", { x: x + pad, y: ry, w: inner, h: 2 }, "black", { opacity: 0.22 }));
            els.push(inRow(copy(c, r.role, r.text, { x: x + pad, y: 0, w: inner, h: row - 14 }, { part: r.part, size: 38, lineHeight: 1.2 }), ry, row));
          });
          end += row * rows.length + 40;
        } else {
          const sup = support(c, { x: x + pad, y: end, w: inner, h: 250 }, { size: 38 });
          if (sup) {
            els.push(sup);
            end += sup.h + 44;
          }
          els.push(...invite(c, { x: x + pad, y: end, w: inner, h: 84 }, { fill: "background", align: "left", size: 32 }));
          if (isCta(c)) end += 110;
        }
        // Sobrou tela: a pessoa ocupa o pé do celular.
        const room = Math.min(ctx.H - end, 640);
        if (ctx.H - end > 440) els.push(cut(c, { x: x + 60, y: ctx.H - room, w: w - 80, h: room }, { tone: "bw" }));
        els.push(
          mark("ticks", { x: x + w + 26, y: y + 60, w: 116, h: 112 }, "accentSoft", { rotation: 40 }),
          mark("ticks", { x: x - 142, y: y + 420, w: 116, h: 112 }, "accentSoft", { rotation: -62 }),
        );
        return { background: "background", texture: "grain", elements: els };
      },
    },
  ];
}
