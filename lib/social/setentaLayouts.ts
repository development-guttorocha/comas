import { first, shapeEl, textEl, type CanvasColor, type CanvasElement, type Frame, type LayoutDef } from "./canvas";
import { area, arts, eyebrow, headOf, itemsOf, mesaChrome, mixHeadline, para, photo, sticker, supportOf, tilt } from "./mesaLayouts";

/**
 * Anos 70: listras em arco, raios de sol, disco, televisão, fita cassete, letreiro e cardápio.
 * Letra gorda arredondada em `FAMILY_TYPE_SET`; objetos do nicho vêm de `content.art`.
 */

const checker = (box: Frame, fill: CanvasColor = "accent") => shapeEl("decor", "checker", box, fill);
/** Fundo para o contraste automático e, por cima, a forma desenhada. */
const block = (box: Frame, fill: CanvasColor, radius = 0): CanvasElement => shapeEl("decor", "rect", box, fill, { radius });

/** Papel claro fixo: nas paletas de fundo escuro, `surface` também é escura. */
const PAPER: CanvasColor = "#FFF8E9";

export function setentaLayouts(): LayoutDef[] {
  return [
    {
      id: "set-arcos", family: "setenta", label: "Arcos", hint: "Arco de listras com objeto ou foto no centro e manchete em cima", kinds: ["cover", "image", "cta"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const els: CanvasElement[] = [];
        const w = 940;
        const x = (W - w) / 2;
        const h = ctx.aspect === "story" ? 1010 : 760;
        const y = H - h;
        const sup = supportOf(c);
        els.push(...eyebrow(c, { x: a.x, y: a.y, w: a.w, h: 56 }, { fill: "accent" }));
        const top = a.y + (c.eyebrow ? 72 : 0);
        mixHeadline(els, c, { x: 60, y: top, w: W - 120, h: y - top - (sup ? 112 : 40) }, { voice: "setenta", max: 210, valign: "center" });
        if (sup) els.push(para(sup.role, sup.text, { x: 110, y: y - 100, w: W - 220, h: 76 }, { size: 38, weight: 600, align: "center", lineHeight: 1.2 }));
        els.push(shapeEl("decor", "arches", { x, y, w, h }, "accent", { borderColor: "accentSoft" }));
        const iw = w * 0.66;
        els.push(c.image
          ? photo(c, { x: (W - iw) / 2, y: y + w * 0.17, w: iw, h: h - w * 0.17 }, { mask: "arch" })
          : sticker(ids[0]!, W / 2, y + w * 0.17 + 296, 440, -4, "accent", "accentSoft"));
        if (!c.image) els.push(sticker(ids[1]!, 128, H - 230, 210, -10, "accentSoft", PAPER), sticker(ids[2]!, W - 128, H - 230, 210, 10, "accentSoft", PAPER));
        const base = H - (ctx.aspect === "story" ? 230 : 96);
        els.push(block({ x: 0, y: base, w: W, h: H - base }, "accent"));
        return { background: "background", texture: "grain", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "set-raios", family: "setenta", label: "Raios de sol", hint: "Raios na página inteira, manchete de contorno e selo ondulado", kinds: ["cover", "quote", "cta"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const cy = ctx.aspect === "story" ? H * 0.62 : H * 0.66;
        const sup = supportOf(c);
        const els: CanvasElement[] = [
          shapeEl("decor", "sunrays", { x: -400, y: cy - 1500, w: W + 800, h: 3000 }, "accentSoft", { opacity: 0.55 }),
          shapeEl("decor", "circle", { x: W / 2 - 300, y: cy - 300, w: 600, h: 600 }, "accent"),
          shapeEl("decor", "circle", { x: W / 2 - 250, y: cy - 250, w: 500, h: 500 }, "accentSoft"),
          sticker(ids[0]!, W / 2, cy, 480, -5, "accent", PAPER),
        ];
        els.push(...eyebrow(c, { x: a.x, y: a.y, w: a.w, h: 56 }, { fill: PAPER }));
        const top = a.y + (c.eyebrow ? 76 : 10);
        mixHeadline(els, c, { x: 56, y: top, w: W - 112, h: cy - 250 - top }, { voice: "setenta", max: 220, valign: "center", contour: PAPER });
        if (sup) {
          els.push(
            shapeEl("decor", "circle", { x: W - 376, y: cy + 70, w: 290, h: 290 }, "primary"),
            shapeEl("decor", "scallop", { x: W - 396, y: cy + 50, w: 330, h: 330 }, "primary", { borderColor: "accentSoft" }),
            { ...para(sup.role, sup.text, { x: W - 344, y: cy + 128, w: 226, h: 174 }, { size: 34, weight: 700, align: "center", lineHeight: 1.16 }), rotation: 8 },
          );
        }
        els.push(sticker(ids[1]!, 170, cy + 210, 270, -10, "accent", PAPER));
        return { background: "background", texture: "grain", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "set-rotulo", family: "setenta", label: "Rótulo em blocos", hint: "Página dividida em blocos como rótulo antigo: manchete, listras e objeto", kinds: ["cover", "step", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const x = 56;
        const w = W - 112;
        const y = a.y - 12;
        const h = a.h;
        const g = 16;
        const h1 = Math.round(h * 0.42);
        const h3 = 150;
        const h2 = h - h1 - h3 - g * 2;
        const lw = Math.round(w * 0.56);
        const sup = supportOf(c);
        const els: CanvasElement[] = [
          block({ x, y, w, h: h1 }, "accent"),
        ];
        const tag = c.step ?? c.eyebrow;
        const tagH = tag ? 70 : 0;
        if (tag) els.push(textEl(c.step ? "step" : "eyebrow", tag, { x: x + 40, y: y + 32, w: w - 80, h: 58 }, { size: c.step ? 44 : 30, weight: 800, lineHeight: 1.2 }));
        mixHeadline(els, c, { x: x + 34, y: y + 28 + tagH, w: w - 68, h: h1 - 56 - tagH }, { voice: "setenta", align: "left", max: 230, valign: "center", color: "contrast" });
        const y2 = y + h1 + g;
        els.push(block({ x, y: y2, w: lw, h: h2 }, "accentSoft"));
        els.push(shapeEl("decor", "sunrays", { x, y: y2, w: lw, h: h2 }, PAPER, { opacity: 0.6 }));
        els.push(c.image ? photo(c, { x: x + 22, y: y2 + 22, w: lw - 44, h: h2 - 44 }) : sticker(ids[0]!, x + lw / 2, y2 + h2 / 2, Math.min(h2, lw) * 0.86, -6, "accent", PAPER));
        const rx = x + lw + g;
        const rw = w - lw - g;
        els.push(block({ x: rx, y: y2, w: rw, h: h2 }, PAPER));
        if (sup) els.push(para(sup.role, sup.text, { x: rx + 30, y: y2 + 32, w: rw - 60, h: h2 - 64 }, { size: 46, weight: 600, lineHeight: 1.24 }));
        else els.push(sticker(ids[1]!, rx + rw / 2, y2 + h2 / 2, rw * 0.7, 6));
        const y3 = y2 + h2 + g;
        const cw = 220;
        const note = c.note && sup?.role !== "note" ? { role: "note" as const, text: c.note } : null;
        els.push(block({ x, y: y3, w: w - cw - g, h: h3 }, "primary"));
        els.push(para(note?.role ?? "decor", note?.text ?? "Guarde esta página", { x: x + 34, y: y3 + 20, w: w - cw - g - 68, h: h3 - 40 }, { font: "display", size: 48, weight: 400, color: "contrast", lineHeight: 1.12 }));
        els.push(block({ x: x + w - cw, y: y3, w: cw, h: h3 }, PAPER), checker({ x: x + w - cw, y: y3, w: cw, h: h3 }, "accent"));
        return { background: "background", texture: "grain", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "set-faixas", family: "setenta", label: "Listras em curva", hint: "Listras que viram a página, número grande e texto", kinds: ["step", "quote", "free"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const sup = supportOf(c);
        const s = 700;
        const els: CanvasElement[] = [
          shapeEl("decor", "stripe-turn", { x: W - s, y: a.y - 20, w: s, h: H }, "accent", { borderColor: "accentSoft" }),
          block({ x: -4, y: 0, w: W - s + 8, h: 2 }, "transparent"),
        ];
        const text = W - 72 - 390;
        const mark = c.step ?? "";
        const top = a.y + 386;
        if (mark) els.push(textEl("step", mark, { x: 64, y: a.y + 10, w: 260, h: 290 }, { font: "display", size: 172, weight: 400, color: "pop", lineHeight: 1.2 }));
        else els.push(sticker(ids[1]!, 176, a.y + 130, 230, -8));
        const space = H - top - (ctx.aspect === "story" ? 260 : 130);
        const end = mixHeadline(els, c, { x: 64, y: top, w: text, h: space * 0.5 }, { voice: "setenta", align: "left", max: 130 });
        if (sup) els.push(para(sup.role, sup.text, { x: 68, y: end + 30, w: text, h: H - end - (ctx.aspect === "story" ? 280 : 150) - (c.note && sup.role !== "note" ? 110 : 0) }, { size: 44, weight: 500, lineHeight: 1.32 }));
        if (c.note && sup?.role !== "note") els.push({ ...textEl("note", c.note, { x: 64, y: H - (ctx.aspect === "story" ? 340 : 196), w: text, h: 84 }, { size: 32, weight: 700, variant: "label", hug: true, fill: "accentSoft", lineHeight: 1.2 }), rotation: -2 });
        els.push(sticker(ids[0]!, W - 220, H - (ctx.aspect === "story" ? 480 : 300), 380, 7, "accent", PAPER));
        const chrome = mesaChrome(ctx);
        chrome[1] = textEl("chrome", "{{counter}}", { x: W - 250, y: chrome[0]!.y - 8, w: 178, h: 50 }, { size: 23, weight: 700, variant: "pill", hug: true, fill: PAPER, align: "right", lineHeight: 1.2 });
        return { background: "background", texture: "grain", elements: [...els, ...chrome] };
      },
    },
    {
      id: "set-letreiro", family: "setenta", label: "Letreiro de estrada", hint: "Placa com lâmpadas e seta, para chamada ou frase", kinds: ["cta", "quote", "cover"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const ids = arts(c);
        const w = 900;
        const h = ctx.aspect === "story" ? 900 : 780;
        const x = (W - w) / 2;
        const y = ctx.aspect === "story" ? 330 : 150;
        const bodyH = h * 0.8;
        const button = c.cta && c.cta !== headOf(c) ? c.cta : null;
        const sup = supportOf(c.cta ? { ...c, cta: undefined } : c);
        const els: CanvasElement[] = [
          shapeEl("decor", "circle", { x: W / 2 - 480, y: H - 560, w: 960, h: 960 }, "accentSoft"),
          block({ x: W - 250, y: y + 200, w: 34, h: H }, "primary"),
          block({ x: x + 30, y: y + 30, w: w - 60, h: bodyH - 60 }, "accent"),
          shapeEl("decor", "bulb-sign", { x, y, w, h }, "accent", { borderColor: "accentSoft" }),
        ];
        if (c.eyebrow) els.push(textEl("eyebrow", c.eyebrow, { x: x + 100, y: y + 84, w: w - 200, h: 50 }, { size: 30, weight: 700, align: "center", lineHeight: 1.3 }));
        mixHeadline(els, c, { x: x + 92, y: y + (c.eyebrow ? 140 : 90), w: w - 184, h: bodyH - (c.eyebrow ? 230 : 180) }, { voice: "setenta", max: 190, valign: "center", color: "contrast" });
        const under = y + h + 6;
        if (sup) els.push(textEl(sup.role, sup.text, { x: 300, y: y + bodyH + 50, w: W - 300 - 290, h: 190 }, { size: 42, weight: 700, lineHeight: 1.24, variant: "label", hug: true, fill: PAPER }));
        if (button) els.push({ ...textEl("cta", button, { x: 300, y: under + 104, w: 480, h: 86 }, { size: 36, weight: 800, variant: "pill", hug: true, fill: "primary", lineHeight: 1.1 }) });
        els.push(sticker(ids[0]!, 172, H - (ctx.aspect === "story" ? 420 : 270), 280, -8, "accent", PAPER));
        if (ctx.aspect === "story") els.push(sticker(ids[1]!, W - 190, H - 470, 260, 8, "accent", PAPER));
        return { background: "background", texture: "grain", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "set-disco", family: "setenta", label: "Capa de disco", hint: "Disco saindo da capa, com foto ou objeto e a manchete embaixo", kinds: ["image", "cover", "step", "quote"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const s = 620;
        const x = 72;
        const y = a.y + (ctx.aspect === "story" ? 40 : 0);
        const sup = supportOf(c);
        const sleeve: CanvasElement[] = [
          shapeEl("decor", "rect", { x, y, w: s, h: s }, "accent", { shadow: "note" }),
        ];
        if (c.image) sleeve.push(photo(c, { x: x + 30, y: y + 30, w: s - 60, h: s - 60 }));
        else sleeve.push(shapeEl("decor", "arches", { x: x + 60, y: y + 120, w: s - 120, h: s - 120 }, "accentSoft", { borderColor: PAPER }), sticker(ids[0]!, x + s / 2, y + s - 180, 310, -5, "accentSoft", PAPER));
        const tag = c.step ?? c.eyebrow;
        if (tag) sleeve.push(textEl(c.step ? "step" : "eyebrow", tag, { x: x + 34, y: y + 32, w: s - 68, h: 56 }, { size: c.step ? 42 : 29, weight: 800, lineHeight: 1.2, ...(c.image ? { variant: "label" as const, hug: true, fill: PAPER } : {}) }));
        const els: CanvasElement[] = [
          shapeEl("decor", "vinyl", { x: x + s - 300, y: y + 20, w: s - 40, h: s - 40 }, "accent", { borderColor: "accentSoft" }),
          ...tilt(sleeve, -2, x + s / 2, y + s / 2),
        ];
        const top = y + s + 44;
        const bottom = H - (ctx.aspect === "story" ? 260 : 124);
        const supH = sup ? 128 : 0;
        mixHeadline(els, c, { x: 72, y: top, w: W - 144, h: bottom - top - supH }, { voice: "setenta", align: "left", max: 170, valign: "center" });
        if (sup) els.push(para(sup.role, sup.text, { x: 76, y: bottom - supH + 14, w: W - 330, h: supH - 14 }, { size: 40, weight: 600, lineHeight: 1.24 }));
        els.push(sticker(ids[1]!, W - 160, bottom - 104, 210, 10, "accent", "accentSoft"));
        return { background: "background", texture: "grain", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "set-tv", family: "setenta", label: "Televisão antiga", hint: "Foto ou objeto na tela da TV, manchete por cima do papel de parede", kinds: ["image", "cover", "step"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const w = 860;
        const h = 780;
        const x = (W - w) / 2;
        const y = H - h - (ctx.aspect === "story" ? 330 : 122);
        const sup = supportOf(c);
        const els: CanvasElement[] = [
          block({ x: 0, y: y + h * 0.86, w: W, h: H - y - h * 0.86 }, "accentSoft"),
          checker({ x: 0, y: y + h * 0.86, w: W, h: 72 }, "primary"),
        ];
        els.push(...eyebrow(c, { x: a.x, y: a.y - 10, w: a.w, h: 56 }, { fill: "accentSoft" }));
        const top = a.y + (c.eyebrow ? 56 : 0);
        mixHeadline(els, c, { x: 60, y: top, w: W - 120, h: y + 90 - top }, { voice: "setenta", max: 190, valign: "center" });
        els.push(
          shapeEl("decor", "retro-tv", { x, y, w, h }, "accent", { borderColor: "accentSoft" }),
          photo(c, { x: x + w * 0.075, y: y + h * 0.24, w: w * 0.636, h: h * 0.6 }, { radius: 62 }),
        );
        if (sup) els.push({ ...textEl(sup.role, sup.text, { x: x - 40, y: y + h * 0.8, w: 640, h: 96 }, { size: 33, weight: 700, variant: "label", hug: true, fill: PAPER, lineHeight: 1.2, shadow: "soft" }), rotation: -2.5 });
        els.push(sticker(ids[1]!, W - 150, y + h - 150, 230, 9, "accent", PAPER));
        return { background: "background", texture: "grain", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "set-cardapio", family: "setenta", label: "Cardápio de lanchonete", hint: "Lista em cardápio com barra quadriculada e números redondos", kinds: ["checklist", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const items = itemsOf(c).slice(0, 6);
        const x = 72;
        const w = W - 144;
        const y = a.y - 8;
        const h = a.h - 10;
        const els: CanvasElement[] = [
          shapeEl("decor", "rect", { x, y, w, h }, PAPER, { radius: 40, shadow: "note" }),
          block({ x, y, w, h: 330 }, "accent", 40), block({ x, y: y + 200, w, h: 130 }, "accent"),
        ];
        if (c.eyebrow) els.push(textEl("eyebrow", c.eyebrow, { x: x + 60, y: y + 30, w: w - 120, h: 48 }, { size: 29, weight: 700, align: "center", lineHeight: 1.3 }));
        mixHeadline(els, c, { x: x + 44, y: y + (c.eyebrow ? 84 : 40), w: w - 88, h: c.eyebrow ? 222 : 260 }, { voice: "setenta", max: 130, valign: "center", color: "contrast" });
        els.push(checker({ x, y: y + 330, w, h: 60 }, "black"));
        const top = y + 414;
        const foot = c.note ? 130 : 50;
        const row = (y + h - top - foot) / Math.max(1, items.length);
        items.forEach((text, i) => {
          const ry = top + i * row;
          const d = Math.min(84, row * 0.7);
          els.push(shapeEl("decor", "circle", { x: x + 50, y: ry + row / 2 - d / 2, w: d, h: d }, i % 2 ? "accentSoft" : "accent"));
          els.push(textEl("decor", String(i + 1), { x: x + 50, y: ry + row / 2 - d * 0.36, w: d, h: d * 0.76 }, { font: "display", size: Math.round(d * 0.5), weight: 400, align: "center", lineHeight: 1.3 }));
          const role = c.items ? ("items" as const) : c.body ? ("body" as const) : ("subtitle" as const);
          const t = para(role, text, { x: x + 156, y: ry, w: w - 210, h: row }, { part: i, size: 46, weight: 700, lineHeight: 1.16, variant: "label" });
          els.push({ ...t, y: Math.round(ry + 4), h: Math.round(row - 8) });
          if (i) els.push(shapeEl("decor", "line", { x: x + 56, y: ry - 2, w: w - 112, h: 3 }, "contrast", { opacity: 0.2 }));
        });
        if (c.note) els.push(para("note", c.note, { x: x + 56, y: y + h - 116, w: w - 320, h: 84 }, { font: "display", size: 40, weight: 400, color: "pop", lineHeight: 1.12 }));
        els.push(sticker(ids[0]!, W - 176, y + h - 134, 250, 9, "accent", "accentSoft"));
        return { background: "background", texture: "grain", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "set-cassete", family: "setenta", label: "Lado A, lado B", hint: "Duas fitas cassete: cada lado da comparação numa etiqueta", kinds: ["before_after"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const els: CanvasElement[] = [shapeEl("decor", "stripe-turn", { x: W - 620, y: a.y + 180, w: 620, h: H }, "accentSoft", { borderColor: "accent", opacity: 0.9 })];
        els.push(...eyebrow(c, { x: a.x, y: a.y - 6, w: a.w, h: 56 }, { fill: "accentSoft" }));
        const top = a.y + (c.eyebrow ? 62 : 0);
        const headH = 220;
        mixHeadline(els, c, { x: 60, y: top, w: W - 120, h: headH }, { voice: "setenta", max: 120, valign: "center", contour: "background" });
        const start = top + headH + 30;
        const bottom = H - (ctx.aspect === "story" ? 260 : 112);
        const h = Math.min(480, (bottom - start - 24) / 2);
        const w = Math.min(880, h * 1.95);
        const tape = (x: number, y: number, deg: number, fill: CanvasColor, labelRole: "wrongLabel" | "rightLabel", label: string, role: "wrong" | "right", text: string) => {
          const lx = x + w * 0.06;
          const lw = w * 0.88;
          const part: CanvasElement[] = [
            shapeEl("decor", "cassette", { x, y, w, h }, fill, { borderColor: "accentSoft" }),
            block({ x: lx + 6, y: y + h * 0.1, w: lw - 12, h: h * 0.5 }, "#FFFDF8"),
            textEl("decor", role === "wrong" ? "A" : "B", { x: lx + 14, y: y + h * 0.1, w: 90, h: 100 }, { font: "display", size: 70, weight: 400, align: "center", color: "#201A1E", lineHeight: 1.3 }),
            textEl(labelRole, label, { x: lx + 118, y: y + h * 0.115, w: lw - 140, h: 50 }, { size: 32, weight: 800, color: "#201A1E", lineHeight: 1.3 }),
            para(role, text, { x: lx + 118, y: y + h * 0.115 + 56, w: lw - 150, h: h * 0.49 - 62 }, { size: 50, weight: 600, color: "#201A1E", lineHeight: 1.14 }),
          ];
          els.push(...tilt(part, deg, x + w / 2, y + h / 2));
        };
        tape(56, start, -2, "black", "wrongLabel", c.wrongLabel || "Antes", "wrong", first(c.wrong, c.body) ?? "");
        tape(W - w - 56, start + h + 24, 1.5, "accent", "rightLabel", c.rightLabel || "Depois", "right", first(c.right, c.subtitle) ?? "");
        els.push(sticker(ids[0]!, W - 120, start + h * 0.82, 210, 10, "accent", "accentSoft"));
        if (c.note) els.push({ ...textEl("note", c.note, { x: 60, y: bottom - 62, w: 520, h: 76 }, { size: 30, weight: 700, variant: "label", hug: true, fill: PAPER, lineHeight: 1.2, shadow: "soft" }), rotation: -2 });
        return { background: "background", texture: "grain", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
  ];
}
