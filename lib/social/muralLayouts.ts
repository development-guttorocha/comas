import {
  imageEl, shapeEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { scenesFor } from "./cutouts";
import { isPair, rowsOf, thing } from "./ensaioLayouts";
import { arts } from "./mesaLayouts";
import { PAPER, copy, field, headLines, inRow, inkSpan, inkWidth, invite, isCta, isStory, mark, noteOf, rect, scene, sign, support, type HeadOpts } from "./recorte";

/**
 * Mural: curadoria de fotos em fundo escuro, título grosso bem junto e uma cor de destaque. O mosaico
 * mistura as fotos do nicho com objetos em blocos de cor, e o degradê fecha o pé para o texto.
 */

const NIGHT: CanvasColor = "black";

function title(c: SlideContent, box: Frame, o: HeadOpts = {}) {
  return headLines(c, box, { align: "center", max: 150, ratio: 1.12, leading: 0.1, lines: 3, accent: "contrast", ...o });
}
const kicker = (c: SlideContent, box: Frame, o: Partial<CanvasTextEl> = {}): CanvasElement[] =>
  c.eyebrow ? [textEl("eyebrow", c.eyebrow, { ...box, h: 42 }, { size: 28, weight: 600, lineHeight: 1.25, color: "pop", ...o })] : [];
const line = (x: number, y: number, w: number, opacity = 0.24): CanvasElement => shapeEl("decor", "line", { x, y, w, h: 2 }, "contrast", { opacity });

/** Colunas desencontradas de fotos; de tempos em tempos entra um objeto do nicho num bloco de cor. */
function wall(c: SlideContent, ctx: LayoutCtx, h: number): CanvasElement[] {
  const scenes = scenesFor(c);
  const objects = arts(c);
  const gap = 18;
  const cols = 4;
  const w = (ctx.W + 60 - gap * (cols - 1)) / cols;
  const tall = [[330, 250, 360, 330], [240, 360, 300, 330], [360, 270, 330, 330], [280, 330, 300, 330]];
  const start = [-70, -150, -30, -190];
  const blocks: CanvasColor[] = ["accent", "surface", "accentSoft"];
  const els: CanvasElement[] = [];
  let k = 0;
  let o = 0;
  let used = false;
  for (let col = 0; col < cols; col++) {
    let y = start[col]!;
    for (let r = 0; y < h; r++) {
      const box = { x: Math.round(-30 + col * (w + gap)), y, w: Math.round(w), h: tall[col]![r % 4]! };
      y += box.h + gap;
      if ((col * 2 + r) % 4 === 1 || !scenes.length) {
        els.push(rect(box, blocks[o % 3]!, { radius: 14 }), thing(objects[o % objects.length]!, box.x + box.w / 2, box.y + box.h / 2, Math.min(box.w, box.h) * 0.86, 0));
        o++;
        continue;
      }
      const src = scenes[k % scenes.length]!;
      const again = Math.floor(k / scenes.length);
      const look = { radius: 14, ...(again ? { zoom: 1.7, focusX: again % 2 ? 75 : 25, focusY: again % 2 ? 70 : 30 } : {}) };
      els.push(used ? imageEl("decor", src, box, look) : { ...scene(c, box, look), src });
      used = true;
      k++;
    }
  }
  return els;
}

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function muralLayouts(): LayoutDef[] {
  return [
    {
      id: "mur-mosaico", family: "mural", label: "Mosaico", hint: "Parede de fotos que some no escuro, com título e texto no pé", kinds: ["cover", "cta", "quote", "step"],
      build: (c, ctx) => {
        const f = field(ctx);
        const sup = support(c, { x: f.x + 50, y: 0, w: f.w - 100, h: 200 }, { align: "center", size: 38, weight: 400, lineHeight: 1.36 });
        const cta = isCta(c) ? 132 : 0;
        const foot = (sup ? sup.h + 40 : 0) + cta;
        const h = 330;
        const t = title(c, { x: f.x - 30, y: f.bottom - foot - h, w: f.w + 60, h }, { valign: "bottom", max: 164 });
        const top = inkSpan(t.lines[0]!).top;
        const from = Math.max(0, top - 340);
        const els: CanvasElement[] = [
          ...wall(c, ctx, top - 60),
          mark("fade", { x: 0, y: from, w: ctx.W, h: top - 90 - from }, NIGHT),
          rect({ x: 0, y: top - 92, w: ctx.W, h: ctx.H - top + 92 }, NIGHT, { radius: 0 }),
          ...kicker(c, { x: f.x, y: top - 78, w: f.w, h: 42 }, { align: "center" }),
          ...t.lines,
        ];
        if (sup) els.push({ ...sup, y: f.bottom - cta - sup.h });
        els.push(...invite(c, { x: f.x + 100, y: f.bottom - 88, w: f.w - 200, h: 84 }, { fill: "accent" }));
        return { background: NIGHT, texture: "none", elements: [...els, ...sign(ctx)] };
      },
    },
    {
      id: "mur-rotulo", family: "mural", label: "Título em rótulos", hint: "Foto na página inteira com o título em caixas de cor encaixadas", kinds: ["image", "cover", "quote", "cta"],
      build: (c, ctx) => {
        const f = field(ctx);
        const sup = support(c, { x: f.x, y: 0, w: f.w * 0.8, h: 110 }, { size: 36, weight: 500 });
        const cta = isCta(c) ? 124 : 0;
        const foot = (sup ? sup.h + 56 : 0) + cta;
        const h = f.h * 0.42;
        const { lines } = title(c, { x: f.x + 22, y: f.bottom - foot - h, w: f.w - 44, h: h - 20 }, { align: "left", max: 158, ratio: 1.5, leading: 0.34, valign: "bottom", lines: 4 });
        const els: CanvasElement[] = [scene(c, { x: 0, y: 0, w: ctx.W, h: ctx.H }, { shade: "bottom", focusY: 35 })];
        lines.forEach((l, i) => {
          const { top, base } = inkSpan(l);
          const drop = /[gjpqyç]/.test(l.text) ? l.size * 0.16 : 0;
          const pad = l.size * 0.17;
          if (i % 2 === 0) els.push(rect({ x: l.x - 22, y: top - pad, w: inkWidth(l) + 44, h: base - top + 2 * pad + drop }, i % 4 ? PAPER : "accent"));
          // A caixa do texto acompanha a tinta: o contraste é lido no centro dela.
          els.push({ ...l, w: Math.ceil(inkWidth(l)) + 6, color: "contrast" });
        });
        els.push(...kicker(c, { x: f.x, y: inkSpan(lines[0]!).top - lines[0]!.size * 0.17 - 74, w: f.w, h: 42 }, { color: "contrast" }));
        if (sup) els.push({ ...sup, y: f.bottom - cta - sup.h });
        els.push(...invite(c, { x: f.x, y: f.bottom - 88, w: f.w, h: 84 }, { align: "left", fill: "accent" }));
        return { background: NIGHT, texture: "none", elements: [...els, ...sign(ctx)] };
      },
    },
    {
      id: "mur-caderno", family: "mural", label: "Folha de fichário", hint: "Folha pautada com furos sobre fundo de cor e texto grosso", kinds: ["step", "quote", "free", "cta"],
      build: (c, ctx) => {
        const f = field(ctx);
        const x = 116;
        const y = f.y - 10;
        const w = ctx.W - 2 * x;
        const h = f.h + 10;
        const left = x + 150;
        const inner = w - 220;
        const els: CanvasElement[] = [
          rect({ x, y, w, h }, PAPER, { radius: 10, shadow: "note", rotation: 1.6 }),
          rect({ x: x - 10, y, w, h }, "#FFFFFF", { radius: 10, shadow: "note" }),
        ];
        for (let k = 1; k < h / 62; k++) els.push(shapeEl("decor", "line", { x: x - 10, y: y + 62 * k, w, h: 2 }, "#B9CBE4", { opacity: 0.55 }));
        for (const p of [0.16, 0.5, 0.84]) els.push(shapeEl("decor", "circle", { x: x + 28, y: y + h * p - 20, w: 40, h: 40 }, "accent"));
        let top = y + 92;
        if (c.step) {
          els.push(textEl("step", c.step, { x: left, y: top - 6, w: 200, h: 62 }, { size: 46, weight: 800, color: "pop", lineHeight: 1.25 }));
          top += 96;
        } else if (c.eyebrow) {
          els.push(...kicker(c, { x: left, y: top - 6, w: inner, h: 42 }));
          top += 78;
        }
        const t = title(c, { x: left - 4, y: top, w: inner, h: h * 0.4 }, { align: "left", max: 136, lines: 4, leading: 0.1 });
        els.push(...t.lines);
        const sup = support(c, { x: left, y: t.end + 54, w: inner, h: 320 }, { size: 47, weight: 500, lineHeight: 1.32 });
        if (sup) els.push(sup);
        els.push(...invite(c, { x: left, y: y + h - 150, w: inner, h: 84 }, { align: "left", fill: "accent" }));
        const note = noteOf(c);
        if (note) els.push(copy(c, "note", note, { x: left, y: y + h - 128, w: inner - 170, h: 100 }, { size: 34, weight: 700, color: "pop", lineHeight: 1.28 }));
        els.push(thing(arts(c)[0]!, x + w - 96, y + h - 150, isStory(ctx) ? 330 : 270, 8));
        return { background: "accent", texture: "grain", elements: [...els, ...sign(ctx)] };
      },
    },
    {
      id: "mur-pagina", family: "mural", label: "Página de site", hint: "Janela de site com foto e, embaixo, título e texto na página clara", kinds: ["step", "image", "cover", "free"],
      build: (c, ctx) => {
        const f = field(ctx);
        const sup = support(c, { x: f.x, y: 0, w: f.w - 40, h: 220 }, { size: 40, weight: 400, lineHeight: 1.38 });
        const note = noteOf(c);
        const n = note ? copy(c, "note", note, { x: f.x, y: 0, w: f.w - 120, h: 110 }, { size: 34, weight: 700, color: "pop" }) : null;
        const foot = (sup ? sup.h + 40 : 0) + (n ? n.h + 34 : 0);
        const hh = 270;
        const t = title(c, { x: f.x - 4, y: f.bottom - foot - hh, w: f.w, h: hh }, { align: "left", max: 128, valign: "bottom" });
        const top = inkSpan(t.lines[0]!).top;
        const bar = 74;
        const win = { x: f.x - 28, y: f.y - 24, w: f.w + 56, h: top - 64 - (f.y - 24) };
        const els: CanvasElement[] = [
          rect(win, PAPER, { radius: 26 }),
          ...["accent", "accentSoft", "muted"].map((color, i) => shapeEl("decor", "circle", { x: win.x + 30 + i * 32, y: win.y + bar / 2 - 9, w: 18, h: 18 }, color as CanvasColor)),
          rect({ x: win.x + 146, y: win.y + 15, w: win.w - 176, h: bar - 30 }, "#E6E0D2", { radius: 22 }),
          ...(c.step ? [textEl("step", c.step, { x: win.x + 172, y: win.y + 20, w: 90, h: 34 }, { size: 25, weight: 700, lineHeight: 1.3 })] : kicker(c, { x: win.x + 172, y: win.y + 19, w: win.w - 230, h: 36 }, { size: 25, color: "contrast" })),
          scene(c, { x: win.x + 14, y: win.y + bar, w: win.w - 28, h: win.h - bar - 14 }, { radius: 16, focusY: 40 }),
          ...t.lines,
        ];
        let y = f.bottom;
        if (n) {
          y -= n.h;
          els.push({ ...n, y });
          y -= 34;
        }
        if (sup) els.push({ ...sup, y: y - sup.h });
        return { background: NIGHT, texture: "none", elements: [...els, ...sign(ctx)] };
      },
    },
    {
      id: "mur-lista", family: "mural", label: "Lista com miniaturas", hint: "Título grande e cada item com uma foto pequena ao lado", kinds: ["checklist", "free"],
      build: (c, ctx) => {
        const f = field(ctx);
        const rows = rowsOf(c, 5);
        const scenes = scenesFor(c);
        const els: CanvasElement[] = [...kicker(c, { x: f.x, y: f.y, w: f.w, h: 42 })];
        const t = title(c, { x: f.x - 4, y: f.y + (c.eyebrow ? 74 : 0), w: f.w, h: f.h * 0.26 }, { align: "left", max: 122 });
        els.push(...t.lines);
        const note = c.note && !isPair(c) ? c.note : "";
        const top = t.end + 58;
        const row = Math.min(isStory(ctx) ? 220 : 172, (f.bottom - (note ? 82 : 0) - top) / Math.max(1, rows.length));
        const thumb = row - 28;
        rows.forEach((r, i) => {
          const y = top + i * row;
          const box = { x: f.x, y: y + 14, w: thumb * 1.12, h: thumb };
          els.push(line(f.x, y, f.w));
          const src = scenes[i % Math.max(1, scenes.length)] ?? "";
          els.push(i === 0 ? { ...scene(c, box, { radius: 12 }), src } : imageEl("decor", src, box, { radius: 12, art: arts(c).join(","), artPhoto: true, ...(i >= scenes.length ? { zoom: 1.7, focusX: 80 } : {}) }));
          const x = f.x + box.w + 38;
          els.push(inRow(copy(c, r.role, r.text, { x, y: 0, w: f.x + f.w - x, h: thumb }, { part: r.part, size: 41, weight: 600, lineHeight: 1.22 }), y, row));
        });
        if (note) els.push(copy(c, "note", note, { x: f.x, y: f.bottom - 50, w: f.w, h: 100 }, { size: 34, weight: 700, color: "pop" }));
        return { background: NIGHT, texture: "none", elements: [...els, ...sign(ctx)] };
      },
    },
    {
      id: "mur-lados", family: "mural", label: "Duas janelas", hint: "Comparação em dois cartões, o de baixo na cor de destaque", kinds: ["before_after", "checklist"],
      build: (c, ctx) => {
        const f = field(ctx);
        const rows = rowsOf(c, 2);
        const els: CanvasElement[] = [...kicker(c, { x: f.x, y: f.y, w: f.w, h: 42 }, { align: "center" })];
        const t = title(c, { x: f.x, y: f.y + (c.eyebrow ? 74 : 0), w: f.w, h: f.h * 0.26 }, { max: 126 });
        els.push(...t.lines);
        const top = t.end + 64;
        const gap = 22;
        const h = Math.min(isStory(ctx) ? 430 : 350, (f.bottom - top - gap) / 2);
        rows.forEach((r, i) => {
          const y = top + i * (h + gap);
          els.push(rect({ x: f.x - 28, y, w: f.w + 56, h }, i ? "accent" : "#2A272F", { radius: 30 }));
          if (r.label) els.push(textEl(r.label.role, r.label.text, { x: f.x + 28, y: y + 44, w: f.w - 56, h: 44 }, { size: 32, weight: 700, lineHeight: 1.3 }));
          els.push(inRow(copy(c, r.role, r.text, { x: f.x + 28, y: 0, w: f.w - 56, h: h - 150 }, { part: r.part, size: 52, weight: 600, lineHeight: 1.2 }), y + 80, h - 100));
        });
        return { background: NIGHT, texture: "none", elements: [...els, ...sign(ctx)] };
      },
    },
    {
      id: "mur-frase", family: "mural", label: "Frase preta", hint: "Frase enorme e bem junta, com uma tira de fotos embaixo", kinds: ["quote", "cover", "cta", "step"],
      build: (c, ctx) => {
        const f = field(ctx);
        const scenes = scenesFor(c);
        const strip = isStory(ctx) ? 400 : 300;
        const sup = support(c, { x: f.x, y: 0, w: f.w * 0.8, h: 110 }, { size: 38, weight: 500 });
        const cta = isCta(c) ? 124 : 0;
        const y = f.bottom - strip + 20;
        const foot = (sup ? sup.h + 44 : 0) + cta + strip + 24;
        const t = title(c, { x: f.x - 6, y: f.y + (c.eyebrow ? 80 : 0), w: f.w + 20, h: f.h - foot - (c.eyebrow ? 80 : 0) }, { align: "left", max: 190, lines: 4, ratio: 1.25, leading: 0.12 });
        const els: CanvasElement[] = [...kicker(c, { x: f.x, y: f.y, w: f.w, h: 42 }, { color: "contrast" }), ...t.lines];
        const gap = 18;
        const w = (ctx.W + 120 - 3 * gap) / 4;
        for (let i = 0; i < 4; i++) {
          const box = { x: -60 + i * (w + gap), y, w, h: strip - 60 };
          const src = scenes[i % Math.max(1, scenes.length)] ?? "";
          els.push(i === 1 ? { ...scene(c, box, { radius: 16 }), src } : imageEl("decor", src, box, { radius: 16, art: arts(c).join(","), artPhoto: true }));
        }
        if (sup) els.push({ ...sup, y: t.end + 44 });
        els.push(...invite(c, { x: f.x, y: y - 128, w: f.w, h: 84 }, { align: "left", fill: "surface" }));
        return { background: "accent", texture: "none", elements: [...els, ...sign(ctx)] };
      },
    },
  ];
}
