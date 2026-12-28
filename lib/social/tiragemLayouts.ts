import {
  first, shapeEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type ContentKey, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { button, isPair, rowsOf, tag, tightHeadline, under } from "./ensaioLayouts";
import { measuredWidth } from "./fontMetrics";
import { typeSetById } from "./typeSets";
import { area, arts, para, photo, tilt } from "./mesaLayouts";

/**
 * Tiragem: cartaz impresso em poucas tintas. O objeto do nicho entra em retícula, com a cor chapada
 * fora de registro (`ink-object`), sobre blocos lisos, e a letra de cartaz enche a largura da página.
 */

const rect = (box: Frame, fill: CanvasColor): CanvasElement => shapeEl("decor", "rect", box, fill, { radius: 0 });
const ink = (id: string, x: number, y: number, size: number, fill: CanvasColor = "accent", rotation = 0): CanvasElement =>
  shapeEl("decor", "ink-object", { x: x - size / 2, y: y - size / 2, w: size, h: size }, fill, { glyph: id, rotation });
const dots = (box: Frame, fill: CanvasColor, to: "baixo" | "cima" | "centro" = "baixo", opacity = 1): CanvasElement => shapeEl("decor", "dot-fade", box, fill, { glyph: to, opacity });
const marks = (ctx: LayoutCtx): CanvasElement => shapeEl("decor", "crop-marks", { x: 0, y: 0, w: ctx.W, h: ctx.H }, "contrast", { opacity: 0.7 });
const rule = (x: number, y: number, w: number, h = 4): CanvasElement => shapeEl("decor", "line", { x, y, w, h }, "contrast");
/** Foto em duas tintas com retícula; sem foto, o objeto do nicho impresso. */
const print = (c: SlideContent, box: Frame, o: Partial<CanvasImageEl> = {}): CanvasImageEl =>
  photo(c, box, { art: turn(c).join(","), artInk: true, tone: "duo", duoLight: "accentSoft", duoDark: "black", texture: "halftone", ...o });

const M = 64;
/** Cabeçalho de folha impressa: categoria, barra de tintas e fio grosso. Devolve onde o conteúdo começa. */
function head(els: CanvasElement[], c: SlideContent, ctx: LayoutCtx): number {
  const y = ctx.aspect === "story" ? 210 : 66;
  els.push(...tag(c, M, y, 560, { weight: 700 }));
  if (c.step) els.push(textEl("step", c.step, { x: ctx.W - M - 200, y, w: 200, h: 38 }, { size: 25, weight: 700, align: "right", lineHeight: 1.25 }));
  else els.push(shapeEl("decor", "ink-bar", { x: ctx.W - M - 152, y: y + 6, w: 152, h: 24 }, "accent"));
  els.push(rule(M, y + 48, ctx.W - 2 * M));
  return y + 82;
}
function foot(ctx: LayoutCtx): CanvasElement[] {
  const y = ctx.H - (ctx.aspect === "story" ? 200 : 84);
  return [
    textEl("chrome", "{{handle}}", { x: M, y, w: 420, h: 32 }, { size: 22, weight: 600, lineHeight: 1.2 }),
    textEl("chrome", "{{counter}}", { x: ctx.W - M - 220, y, w: 220, h: 32 }, { size: 22, weight: 600, align: "right", lineHeight: 1.2 }),
  ];
}
const cta = (text: string, box: Frame, o: Parameters<typeof button>[2] = {}) => button(text, box, { fill: "contrast", weight: 700, ...o });

/** Objetos na ordem do passo, para páginas seguidas não repetirem a mesma figura. */
function turn(c: SlideContent): string[] {
  const ids = arts(c);
  const k = Math.max(0, (Number.parseInt(c.step ?? "1", 10) || 1) - 1) % ids.length;
  return [...ids.slice(k), ...ids.slice(0, k)];
}

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function tiragemLayouts(): LayoutDef[] {
  return [
    {
      id: "tir-cartaz", family: "tiragem", label: "Cartaz", hint: "Objeto do nicho gigante em retícula, com a manchete em cima", kinds: ["cover", "cta", "free"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const sup = under(c);
        const base = H - (ctx.aspect === "story" ? 250 : 130);
        const els: CanvasElement[] = [dots({ x: 0, y: H * 0.52, w: W, h: base - H * 0.52 + 2 }, "accentSoft"), rect({ x: 0, y: base, w: W, h: H - base }, "accentSoft"), marks(ctx)];
        const y = head(els, c, ctx);
        const end = tightHeadline(els, c, { x: M - 4, y, w: W - 2 * M + 8, h: a.h * 0.42 }, { align: "left", clear: true, max: 380 });
        const bottom = a.y + a.h;
        const size = Math.min(W * 0.84, bottom - end - 8);
        els.push(ink(ids[0]!, W - M - size / 2 + 40, bottom - size / 2 + 10, size));
        if (sup) els.push(para(sup.role, sup.text, { x: M, y: end + 44, w: 390, h: 230 }, { size: 36, weight: 700, lineHeight: 1.2, variant: "label", hug: true, fill: "background" }));
        if (c.cta && c.kind === "cta") els.push(cta(c.cta, { x: M, y: bottom - 90, w: 480, h: 76 }, { align: "left" }));
        return { background: "background", texture: "grain", elements: [...els, ...foot(ctx)] };
      },
    },
    {
      id: "tir-prova", family: "tiragem", label: "Prova de cor", hint: "O mesmo objeto em quatro combinações de tinta", kinds: ["cover", "image", "quote", "cta"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const sup = under(c);
        const top = ctx.aspect === "story" ? 190 : 0;
        const h = Math.round((a.h * 0.6 + (ctx.aspect === "story" ? 0 : 72)) / 2);
        const half = W / 2;
        const els: CanvasElement[] = [
          print(c, { x: 0, y: top, w: half, h }),
          rect({ x: half, y: top, w: half, h }, "accent"), ink(ids[0]!, half * 1.5, top + h / 2, h * 0.86, "surface"),
          rect({ x: 0, y: top + h, w: half, h }, "surface"), ink(ids[1]!, half / 2, top + h * 1.5, h * 0.86, "accentSoft"),
          rect({ x: half, y: top + h, w: half, h }, "primary"), ink(ids[0]!, half * 1.5, top + h * 1.5, h * 0.86, "accentSoft"),
        ];
        const y = top + 2 * h + 40;
        const bottom = a.y + a.h;
        const supH = sup || c.cta ? 116 : 10;
        tightHeadline(els, c, { x: M - 4, y, w: W - 2 * M + 8, h: bottom - y - supH - 14 }, { align: "left", clear: true, valign: "center" });
        if (sup) els.push(para(sup.role, sup.text, { x: M, y: bottom - supH + 14, w: c.cta && c.kind === "cta" ? 470 : 760, h: supH - 14 }, { size: 36, weight: 600, lineHeight: 1.22 }));
        if (c.cta && c.kind === "cta") els.push(cta(c.cta, { x: W - M - 420, y: bottom - 82, w: 420, h: 76 }, { align: "right" }));
        return { background: "background", texture: "grain", elements: [...els, ...foot(ctx)] };
      },
    },
    {
      id: "tir-corte", family: "tiragem", label: "Fora da página", hint: "Fundo na cor de destaque e objeto cortado pela borda", kinds: ["cta", "cover", "quote", "step"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const sup = under(c);
        const bottom = a.y + a.h;
        const els: CanvasElement[] = [rect({ x: 0, y: 0, w: W, h: ctx.H }, "accent"), marks(ctx)];
        const y = head(els, c, ctx);
        const end = tightHeadline(els, c, { x: M - 4, y, w: W - 2 * M + 8, h: a.h * 0.46 }, { align: "left", clear: true, max: 380, color: "contrast", accent: "contrast" });
        const size = Math.min(900, (ctx.H - end) * 1.15);
        els.push(ink(ids[0]!, W - size * 0.34, end + 6 + size / 2, size, "accentSoft", -8));
        if (sup) els.push(para(sup.role, sup.text, { x: M, y: end + 42, w: 380, h: 280 }, { size: 38, weight: 600, lineHeight: 1.22 }));
        if (first(c.cta)) els.push(cta(c.cta!, { x: M, y: bottom - 96, w: 440, h: 76 }, { align: "left", fill: "background" }));
        // O objeto ocupa o canto de baixo, então o contador vai numa etiqueta por cima dele.
        const [handle, counter] = foot(ctx);
        return { background: "accent", texture: "grain", elements: [...els, handle!, { ...counter!, y: counter!.y - 8, h: 48, variant: "label", hug: true, fill: "background" } as CanvasElement] };
      },
    },
    {
      id: "tir-faixas", family: "tiragem", label: "Faixas", hint: "Cada item numa faixa de cor de ponta a ponta", kinds: ["checklist", "before_after", "free"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const rows = rowsOf(c, 5);
        const els: CanvasElement[] = [marks(ctx)];
        const y = head(els, c, ctx);
        const headH = a.h * 0.32;
        tightHeadline(els, c, { x: M - 4, y, w: W - 2 * M + 8, h: headH - 60 }, { align: "left", clear: true });
        const top = y + headH - 20;
        const end = H - (ctx.aspect === "story" ? 250 : 112);
        const row = (end - top) / Math.max(1, rows.length);
        const fills: CanvasColor[] = ["accent", "accentSoft", "primary", "surface", "accent"];
        const scale = typeSetById(c.typeSet)?.fonts.serif?.scale ?? 1;
        rows.forEach((r, i) => {
          const ry = top + i * row;
          els.push(rect({ x: 0, y: ry, w: W, h: Math.ceil(row) }, fills[i % fills.length]!));
          const tx = r.label ? M : 208;
          if (r.label) els.push(textEl(r.label.role, r.label.text, { x: M, y: ry + 28, w: 560, h: 84 }, { font: "script", size: 70, weight: 500, lineHeight: 1.15 }));
          else els.push(textEl("decor", String(i + 1), { x: M, y: ry + row / 2 - 100 * scale * 0.6, w: 140, h: 200 * scale }, { font: "serif", size: 100, weight: 400, lineHeight: 1.2 }));
          const ty = ry + (r.label ? 118 : 12);
          const line = para(r.role, r.text, { x: tx, y: ty, w: r.label ? 600 : 560, h: ry + row - ty - 12 }, { part: r.part, size: 44, weight: 600, lineHeight: 1.18 });
          // Na fonte real, item que cabe numa linha fica centrado pela altura de uma linha só.
          const em = measuredWidth(typeSetById(c.typeSet)?.fonts.sans?.family, 600, false, r.text);
          const h = em && em * line.size * 1.08 < line.w ? Math.ceil(line.size * 1.18) + 8 : line.h;
          els.push(r.label ? line : { ...line, h, y: Math.round(ry + (row - h) / 2) });
        });
        // O objeto atravessa as faixas, como sobreimpressão.
        els.push(ink(ids[0]!, W - (isPair(c) ? 170 : 140), top + (end - top) * (isPair(c) ? 0.26 : 0.5), isPair(c) ? 340 : 400, "background", 8));
        if (isPair(c)) els.push(ink(ids[1]!, W - 170, top + (end - top) * 0.76, 340, "background", -6));
        return { background: "background", texture: "grain", elements: [...els, ...foot(ctx)] };
      },
    },
    {
      id: "tir-numero", family: "tiragem", label: "Número", hint: "Numeral gigante cortado, com o objeto em cima", kinds: ["step", "free", "quote"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = turn(c);
        const sup = under(c);
        const n = (c.step ?? "").replace(/^0+(?=\d)/, "") || "1";
        const bottom = a.y + a.h;
        const top = ctx.aspect === "story" ? 190 : 0;
        const h = Math.round(a.h * 0.46) + a.y - top;
        const els: CanvasElement[] = [
          rect({ x: 0, y: top, w: W, h }, "accent"),
          textEl("step", n, { x: 0, y: top + h * 0.02, w: W * 0.6, h }, { font: "serif", size: Math.round(h * 0.82), weight: 800, align: "center", lineHeight: 1.2 }),
          ink(ids[0]!, W * 0.68, top + h * 0.56, h * 0.98, "accentSoft", 6),
          ...tag(c, M, top + 40, 480, { weight: 700 }),
        ];
        const y = top + h + 48;
        const end = tightHeadline(els, c, { x: M - 4, y, w: W - 2 * M + 8, h: a.h * 0.27 }, { align: "left", clear: true });
        els.push(rule(M, end + 34, W - 2 * M));
        const ty = end + 58;
        if (sup) els.push(para(sup.role, sup.text, { x: M, y: ty, w: 590, h: bottom - ty - 6 }, { size: 47, weight: 500, lineHeight: 1.26 }));
        if (c.note && sup?.role !== "note") els.push(para("note", c.note, { x: W - M - 310, y: ty, w: 300, h: bottom - ty - 6 }, { size: 36, weight: 700, lineHeight: 1.24, color: "pop" }));
        return { background: "background", texture: "grain", elements: [...els, ...foot(ctx)] };
      },
    },
    {
      id: "tir-bula", family: "tiragem", label: "Folheto dobrado", hint: "Folheto aberto com vincos, tabela de itens e ilustração", kinds: ["checklist", "step", "before_after", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = turn(c);
        const x = 70;
        const w = W - 140;
        const y = a.y + 4;
        const h = a.h - 26;
        const pad = 48;
        const rows = c.items || isPair(c) ? rowsOf(c, 5) : [];
        const sup = under(c);
        const page: CanvasElement[] = [
          shapeEl("decor", "rect", { x: x + 12, y: y + 14, w, h }, "primary", { radius: 0, opacity: 0.3 }),
          rect({ x, y, w, h }, "surface"),
          ...tag(c, x + pad, y + 36, 520, { weight: 700 }),
          shapeEl("decor", "ink-bar", { x: x + w - pad - 152, y: y + 42, w: 152, h: 24 }, "accent"),
          rule(x + pad, y + 84, w - 2 * pad),
        ];
        const end = tightHeadline(page, c, { x: x + pad - 4, y: y + 118, w: w - 2 * pad + 8, h: h * (rows.length ? 0.3 : 0.4) }, { align: "left", clear: true });
        const top = end + 40;
        const bottom = y + h - 40;
        if (rows.length) {
          const row = Math.min(isPair(c) ? 330 : 150, (bottom - top - (c.note ? 80 : 0)) / rows.length);
          rows.forEach((r, i) => {
            const ry = top + i * row;
            page.push(rule(x + pad, ry, w - 2 * pad, 2));
            const lw = r.label ? 220 : 84;
            page.push(textEl(r.label ? r.label.role : "decor", r.label ? r.label.text : String(i + 1), { x: x + pad, y: ry + 12, w: lw, h: row - 18 }, { font: r.label ? "script" : "serif", size: r.label ? 46 : 58, weight: 500, color: "pop", lineHeight: 1.12 }));
            page.push(para(r.role, r.text, { x: x + pad + lw + 12, y: ry + 18, w: w - 2 * pad - lw - (r.label ? 24 : 270), h: row - 26 }, { part: r.part, size: 41, weight: 600, lineHeight: 1.2 }));
          });
          if (c.note) page.push(para("note", c.note, { x: x + pad, y: bottom - 50, w: 520, h: 48 }, { size: 30, weight: 700, lineHeight: 1.22, color: "pop" }));
        } else if (sup) {
          page.push(para(sup.role, sup.text, { x: x + pad, y: top, w: 440, h: bottom - top - (c.note ? 110 : 0) }, { size: 42, weight: 500, lineHeight: 1.28 }));
          if (c.note && sup.role !== "note") page.push(para("note", c.note, { x: x + pad, y: bottom - 84, w: 380, h: 80 }, { size: 32, weight: 700, lineHeight: 1.22, color: "pop" }));
        }
        const size = rows.length ? 380 : 560;
        if (!isPair(c)) page.push(ink(ids[0]!, x + w - size * 0.42, bottom - size * 0.42, size, "accent", 5));
        // Vincos da dobra por cima de tudo, como num papel aberto.
        [1 / 3, 2 / 3].forEach(t => page.push(shapeEl("decor", "rect", { x, y: y + h * t, w, h: 3 }, "black", { radius: 0, opacity: 0.1 })));
        page.push(shapeEl("decor", "rect", { x: x + w / 2, y, w: w / 2, h }, "black", { radius: 0, opacity: 0.035 }));
        const els: CanvasElement[] = [rect({ x: 0, y: 0, w: W, h: ctx.H }, "accentSoft"), ...tilt(page, -1.2, W / 2, y + h / 2)];
        return { background: "accentSoft", texture: "grain", elements: [...els, ...foot(ctx)] };
      },
    },
    {
      id: "tir-negativo", family: "tiragem", label: "Positivo e negativo", hint: "Página partida ao meio: um lado claro, o outro na tinta", kinds: ["before_after", "checklist"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const half = W / 2;
        const rows = isPair(c) ? rowsOf(c, 2) : rowsOf(c, 2).map((r, i) => ({ ...r, label: { role: "decor" as ContentKey, text: String(i + 1) } }));
        const top = Math.round(a.y + a.h * 0.36);
        const els: CanvasElement[] = [marks(ctx)];
        const y = head(els, c, ctx);
        tightHeadline(els, c, { x: M - 4, y, w: W - 2 * M + 8, h: top - y - 34 }, { align: "left", clear: true, valign: "center" });
        els.push(rect({ x: 0, y: top, w: half, h: H - top }, "accentSoft"), rect({ x: half, y: top, w: half, h: H - top }, "primary"));
        const bottom = a.y + a.h;
        rows.forEach((r, i) => {
          const x = i * half + (i ? 40 : M);
          const w = half - M - 40;
          els.push(textEl(r.label!.role, r.label!.text, { x, y: top + 60, w, h: 116 }, { font: "script", size: 62, weight: 500, lineHeight: 1.05 }));
          els.push(para(r.role, r.text, { x, y: top + 176, w, h: 260 }, { part: r.part, size: 42, weight: 600, lineHeight: 1.24 }));
          els.push(ink(ids[i]!, i * half + half / 2 + (i ? 10 : 0), bottom - 170, 370, i ? "accentSoft" : "surface", i ? 6 : -6));
        });
        if (c.note) els.push(textEl("note", c.note, { x: 160, y: top - 36, w: W - 320, h: 70 }, { size: 29, weight: 700, variant: "label", hug: true, fill: "accent", align: "center", lineHeight: 1.2 }));
        return { background: "background", texture: "grain", elements: [...els, ...foot(ctx)] };
      },
    },
    {
      id: "tir-sol", family: "tiragem", label: "Disco impresso", hint: "Frase enorme sobre um disco de tinta com pontos", kinds: ["quote", "cta", "cover", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const sup = under(c);
        const bottom = a.y + a.h;
        const d = 940;
        const cy = a.y + a.h * 0.46;
        const els: CanvasElement[] = [marks(ctx)];
        const y = head(els, c, ctx);
        els.push(shapeEl("decor", "circle", { x: W / 2 - d / 2, y: cy - d / 2 + 20, w: d, h: d }, "accentSoft"));
        els.push(ink(ids[0]!, W * 0.64, bottom - 236, 500, "accent", 8));
        const end = tightHeadline(els, c, { x: M - 4, y: y + 10, w: W - 2 * M + 8, h: a.h * 0.56 }, { align: "left", clear: true, max: 380 });
        if (sup) els.push(para(sup.role, sup.text, { x: M, y: Math.max(end + 50, bottom - (c.cta ? 250 : 170)), w: 370, h: 140 }, { size: 36, weight: 600, lineHeight: 1.24 }));
        if (c.cta && c.kind === "cta") els.push(cta(c.cta, { x: M, y: bottom - 90, w: 440, h: 76 }, { align: "left" }));
        return { background: "background", texture: "grain", elements: [...els, ...foot(ctx)] };
      },
    },
    {
      id: "tir-cliche", family: "tiragem", label: "Foto em retícula", hint: "Foto em duas tintas na página inteira e manchete num bloco", kinds: ["image", "cover", "cta"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const sup = under(c);
        const bottom = a.y + a.h;
        const picH = Math.round(H * (ctx.aspect === "story" ? 0.62 : 0.6));
        const els: CanvasElement[] = [print(c, { x: 0, y: 0, w: W, h: picH }, { focusY: 40 })];
        const x = M;
        const y = picH - 170;
        els.push(rect({ x: 0, y, w: W - 120, h: H - y }, "primary"));
        const supH = sup || c.cta ? 124 : 0;
        els.push(...tag(c, x, y + 34, 560, { weight: 700 }));
        tightHeadline(els, c, { x: x - 4, y: y + (c.eyebrow ? 92 : 44), w: W - 120 - x - 44, h: bottom - y - supH - (c.eyebrow ? 110 : 62) }, { align: "left", clear: true, valign: "center" });
        if (sup) els.push(para(sup.role, sup.text, { x, y: bottom - supH + 18, w: c.cta && c.kind === "cta" ? 420 : 700, h: supH - 18 }, { size: 35, weight: 500, lineHeight: 1.24 }));
        if (c.cta && c.kind === "cta") els.push(cta(c.cta, { x: W - 120 - 420, y: bottom - 80, w: 390, h: 72 }, { align: "right", fill: "accentSoft" }));
        els.push(shapeEl("decor", "ink-bar", { x: W - 96, y: picH + 40, w: 72, h: 30 }, "accent"));
        return { background: "background", texture: "grain", elements: [...els, ...foot(ctx).map((e, i) => (i ? { ...e, x: W - 120 - 44 - 220 } : e))] };
      },
    },
    {
      id: "tir-lambe", family: "tiragem", label: "Lambe-lambe", hint: "Cartazes colados um sobre o outro, com a frase no da frente", kinds: ["quote", "cover", "cta"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const sup = under(c);
        const w = 800;
        const h = a.h - 90;
        const x = (W - w) / 2;
        const y = a.y + 34;
        const cx = W / 2;
        const cy = y + h / 2;
        const back = (dx: number, dy: number, deg: number, fill: CanvasColor, id: string, obj: CanvasColor) =>
          tilt([rect({ x: x + dx, y: y + dy, w, h }, fill), ink(id, cx + dx * 1.35, y + dy + 190, 560, obj)], deg, cx + dx, cy + dy);
        const pad = 50;
        const front: CanvasElement[] = [
          shapeEl("decor", "rect", { x, y, w, h }, "accentSoft", { radius: 0, shadow: "soft" }),
          dots({ x, y: y + h * 0.5, w, h: h * 0.5 }, "accent", "baixo", 0.5),
          ...tag(c, x + pad, y + 38, 420, { weight: 700 }),
          rule(x + pad, y + 86, w - 2 * pad),
        ];
        const end = tightHeadline(front, c, { x: x + pad - 4, y: y + 116, w: w - 2 * pad + 8, h: h * 0.5 }, { align: "left", clear: true });
        const bottom = y + h - 44;
        const size = Math.min(500, bottom - end - 10);
        front.push(ink(ids[0]!, x + w - pad - size / 2 + 20, bottom - size / 2, size, "background", 0));
        if (sup) front.push(para(sup.role, sup.text, { x: x + pad, y: end + 40, w: w - 2 * pad - size + 10, h: 220 }, { size: 34, weight: 700, lineHeight: 1.22, variant: "label", hug: true, fill: "background" }));
        if (c.cta && c.kind === "cta") front.push(cta(c.cta, { x: x + pad, y: bottom - 78, w: 420, h: 76 }, { align: "left" }));
        const els: CanvasElement[] = [
          rect({ x: 0, y: 0, w: W, h: ctx.H }, "primary"),
          ...back(-150, 60, -7, "accent", ids[1]!, "surface"), ...back(160, -30, 6, "surface", ids[2]!, "accent"), ...tilt(front, -1.6, cx, cy),
        ];
        return { background: "primary", texture: "grain", elements: [...els, ...foot(ctx)] };
      },
    },
    {
      id: "tir-ficha", family: "tiragem", label: "Prancha", hint: "Objeto como figura de manual, com legenda e texto em colunas", kinds: ["step", "image", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = turn(c);
        const sup = under(c);
        const bottom = a.y + a.h;
        const els: CanvasElement[] = [marks(ctx)];
        const y = head(els, c, ctx);
        const picH = Math.round(a.h * 0.42);
        els.push(print(c, { x: M, y, w: 610, h: picH }));
        const bx = M + 630;
        const bw = W - M - bx;
        els.push(rect({ x: bx, y, w: bw, h: picH / 2 - 10 }, "primary"), ink(ids[1]!, bx + bw / 2, y + picH / 4 - 5, Math.min(bw, picH / 2) * 0.88, "accentSoft"));
        els.push(rect({ x: bx, y: y + picH / 2 + 10, w: bw, h: picH / 2 - 10 }, "accent"), ink(ids[2]!, bx + bw / 2, y + picH * 0.75 + 5, Math.min(bw, picH / 2) * 0.88, "surface"));
        const ty = y + picH + 40;
        const end = tightHeadline(els, c, { x: M - 4, y: ty, w: W - 2 * M + 8, h: a.h * 0.25 }, { align: "left", clear: true });
        const by = end + 38;
        if (sup) els.push(para(sup.role, sup.text, { x: M, y: by, w: 590, h: bottom - by }, { size: 46, weight: 500, lineHeight: 1.26 }));
        if (c.note && sup?.role !== "note") els.push(rule(bx, by + 4, bw), para("note", c.note, { x: bx, y: by + 24, w: bw, h: bottom - by - 24 }, { size: 36, weight: 700, lineHeight: 1.24 }));
        return { background: "background", texture: "grain", elements: [...els, ...foot(ctx)] };
      },
    },
    {
      id: "tir-modulos", family: "tiragem", label: "Módulos", hint: "Grade de blocos de cor com texto, círculo e objetos", kinds: ["cta", "checklist", "cover", "free"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const rows = c.items ? rowsOf(c, 4) : [];
        const sup = under(c);
        const top = ctx.aspect === "story" ? 190 : 0;
        const end = H - (ctx.aspect === "story" ? 250 : 112);
        const h = end - top;
        const half = W / 2;
        const r1 = Math.round(h * 0.44);
        const cell = Math.round((h - r1) / 2);
        const els: CanvasElement[] = [];
        els.push(...tag(c, M, Math.max(a.y - 10, top + 40), 560, { weight: 700 }));
        const hy = Math.max(a.y - 10, top + 40) + (c.eyebrow ? 60 : 6);
        tightHeadline(els, c, { x: M - 4, y: hy, w: W - 2 * M + 8, h: top + r1 - hy - 40 }, { align: "left", clear: true, valign: "center" });
        const fills: CanvasColor[] = ["accent", "accentSoft", "surface", "primary"];
        const box = (i: number): Frame => ({ x: (i % 2) * half, y: top + r1 + Math.floor(i / 2) * cell, w: half, h: cell });
        fills.forEach((f, i) => els.push(rect(box(i), f)));
        if (rows.length) {
          rows.forEach((r, i) => {
            const b = box(i);
            els.push(ink(ids[i % ids.length]!, b.x + b.w - 120, b.y + b.h - 110, 250, i === 0 ? "surface" : i === 1 ? "accent" : "accentSoft", i % 2 ? 6 : -6));
            els.push(para(r.role, r.text, { x: b.x + 44, y: b.y + 36, w: b.w - 88, h: b.h * 0.5 }, { part: r.part, size: 38, weight: 700, lineHeight: 1.18 }));
          });
        } else {
          const [b0, b1, b2, b3] = [box(0), box(1), box(2), box(3)];
          els.push(ink(ids[0]!, b0.x + half / 2, b0.y + cell / 2, cell * 0.96, "surface"));
          if (sup) els.push(para(sup.role, sup.text, { x: b1.x + 44, y: b1.y + 40, w: half - 88, h: cell - 76 }, { size: 38, weight: 700, lineHeight: 1.22 }));
          if (first(c.cta)) els.push(cta(c.cta!, { x: b2.x + 44, y: b2.y + cell / 2 - 40, w: half - 88, h: 80 }, { size: 31, align: "left" }));
          else els.push(ink(ids[1]!, b2.x + half / 2, b2.y + cell / 2, cell * 0.92, "accentSoft"));
          const d = cell * 0.82;
          els.push(shapeEl("decor", "circle", { x: b3.x + (half - d) / 2, y: b3.y + (cell - d) / 2, w: d, h: d }, "accent"), ink(ids[2]!, b3.x + half / 2, b3.y + cell / 2, d * 0.84, "accentSoft", -6));
        }
        return { background: "background", texture: "grain", elements: [...els, ...foot(ctx)] };
      },
    },
  ];
}
