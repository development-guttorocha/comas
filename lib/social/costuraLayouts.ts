import { first, shapeEl, textEl, type CanvasColor, type CanvasElement, type Frame, type LayoutCtx, type LayoutDef } from "./canvas";
import { area, arts, eyebrow, headOf, itemsOf, mesaChrome, mixHeadline, para, photo, star, sticker, supportOf, tilt } from "./mesaLayouts";

/**
 * Ateliê: a página é uma mesa de costura. Tecidos (jeans, xadrez, poá, feltro), aviamentos e os
 * objetos do nicho (`content.art`) em adesivo. As fontes do pacote estão em `FAMILY_TYPE_SET`.
 */

/** Papel claro fixo: nas paletas de fundo escuro, `surface` também é escura. */
const PAPER: CanvasColor = "#FFF8E9";

/** Pedaço de tecido. O retângulo embaixo dá a cor de fundo para o contraste automático dos textos. */
function cloth(box: Frame, fill: CanvasColor, glyph: string, o: { stitch?: CanvasColor; radius?: number; rotation?: number } = {}): CanvasElement[] {
  const inset = glyph.includes("picote") ? 16 : 0;
  return [
    { ...shapeEl("decor", "rect", { x: box.x + inset, y: box.y + inset, w: box.w - inset * 2, h: box.h - inset * 2 }, fill, { radius: o.radius ?? 0 }), rotation: o.rotation ?? 0 },
    { ...shapeEl("decor", "fabric", box, fill, { glyph, borderColor: o.stitch ?? "accentSoft", radius: o.radius ?? 0 }), rotation: o.rotation ?? 0 },
  ];
}
const page = (ctx: LayoutCtx, fill: CanvasColor, glyph: string, stitch: CanvasColor = PAPER) => cloth({ x: 0, y: 0, w: ctx.W, h: ctx.H }, fill, glyph, { stitch });
const peg = (x: number, y: number, rotation = 0) => shapeEl("decor", "clothespin", { x: x - 24, y: y - 44, w: 48, h: 120 }, "accent", { rotation });
const button = (x: number, y: number, size: number, fill: CanvasColor, thread: CanvasColor) => shapeEl("decor", "sew-button", { x: x - size / 2, y: y - size / 2, w: size, h: size }, fill, { borderColor: thread });

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function costuraLayouts(): LayoutDef[] {
  return [
    {
      id: "cos-estrela", family: "costura", label: "Remendo em estrela", hint: "Estrela de jeans costurada no xadrez, com a manchete dentro", kinds: ["cover", "quote", "cta"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const d = 1090;
        const cy = H * (ctx.aspect === "story" ? 0.46 : 0.47);
        const sup = supportOf(c);
        const els: CanvasElement[] = [
          ...page(ctx, "background", "xadrez"),
          shapeEl("decor", "star-patch", { x: (W - d) / 2, y: cy - d * 0.53, w: d, h: d }, "accent", { borderColor: PAPER, rotation: -5 }),
          shapeEl("decor", "circle", { x: W / 2 - 280, y: cy - 280, w: 560, h: 560 }, "accent"),
        ];
        mixHeadline(els, c, { x: W / 2 - 320, y: cy - 200, w: 640, h: 380 }, { voice: "bordado", max: 170, valign: "center" });
        if (sup) els.push({ ...textEl(sup.role, sup.text, { x: 150, y: H - (ctx.aspect === "story" ? 430 : 236), w: W - 300, h: 96 }, { size: 34, weight: 600, variant: "label", hug: true, fill: PAPER, align: "center", lineHeight: 1.2, shadow: "soft" }), rotation: -2 });
        els.push(
          sticker(ids[0]!, 176, cy + 330, 300, -12, "accent", "accentSoft"),
          sticker(ids[1]!, W - 170, cy - 330, 260, 12, "accent", "accentSoft"),
          star(190, cy - 380, 120, "accentSoft", -12), star(W - 170, cy + 350, 150, "accentSoft", 14),
          ...eyebrow(c, { x: a.x, y: a.y, w: a.w, h: 56 }, { fill: PAPER }),
        );
        return { background: "background", texture: "none", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "cos-etiqueta", family: "costura", label: "Etiqueta bordada", hint: "Etiqueta de roupa costurada no jeans, com símbolos de lavagem", kinds: ["step", "cover", "quote", "free"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const ids = arts(c);
        const w = 900;
        const h = 700;
        const x = (W - w) / 2;
        const y = H / 2 - h / 2 + 30;
        const sup = supportOf(c);
        const label: CanvasElement[] = [
          shapeEl("decor", "rect", { x, y, w, h }, PAPER),
          shapeEl("decor", "woven-label", { x, y, w, h }, PAPER, { borderColor: "accent" }),
        ];
        const tag = c.step ?? c.eyebrow;
        if (tag) label.push(textEl(c.step ? "step" : "eyebrow", tag, { x: x + 90, y: y + 52, w: w - 180, h: 58 }, { size: c.step ? 44 : 30, weight: 700, align: "center", lineHeight: 1.2 }));
        mixHeadline(label, c, { x: x + 90, y: y + 124, w: w - 180, h: sup ? 266 : 400 }, { voice: "bordado", max: 150, valign: "center" });
        if (sup) label.push(para(sup.role, sup.text, { x: x + 100, y: y + 418, w: w - 200, h: 152 }, { size: 42, weight: 500, align: "center", lineHeight: 1.26 }));
        label.push(shapeEl("decor", "care-symbols", { x: W / 2 - 190, y: y + h - 106, w: 380, h: 66 }, "black", { opacity: 0.75 }));
        const els: CanvasElement[] = [
          ...page(ctx, "accent", "jeans"),
          ...tilt(label, -2.5, W / 2, y + h / 2),
          sticker(ids[0]!, W - 200, y - 90, 330, 9, "accentSoft", PAPER),
          star(190, y - 120, 150, "accentSoft", -12), star(330, y - 200, 84, PAPER, 14),
          star(W - 160, y + h + 90, 120, "accentSoft", 18),
        ];
        if (c.note && sup?.role !== "note") els.push({ ...textEl("note", c.note, { x: 90, y: y + h + 46, w: 640, h: 96 }, { size: 33, weight: 600, variant: "label", hug: true, fill: "accentSoft", lineHeight: 1.2, shadow: "soft" }), rotation: 1.5 });
        return { background: "accent", texture: "none", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "cos-varal", family: "costura", label: "Varal", hint: "Fotos e recados presos no varal com pregador", kinds: ["checklist", "image"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c, 4);
        const items = c.items ? itemsOf(c).slice(0, 4) : [];
        const els: CanvasElement[] = [...page(ctx, "background", "poa", PAPER)];
        els.push(...eyebrow(c, { x: a.x, y: a.y, w: a.w, h: 56 }, { fill: PAPER }));
        const headTop = a.y + (c.eyebrow ? 70 : 0);
        mixHeadline(els, c, { x: 70, y: headTop, w: W - 140, h: 236 }, { voice: "bordado", max: 128, valign: "center", contour: PAPER });
        const top = headTop + 290;
        const bottom = H - (ctx.aspect === "story" ? 260 : 120);
        const rope = (y: number) => shapeEl("decor", "line", { x: -20, y, w: W + 40, h: 7 }, "contrast", { opacity: 0.75 });
        if (items.length) {
          const rows = Math.ceil(items.length / 2);
          const rowH = Math.min(430, (bottom - top) / rows);
          const cw = 440;
          const fills: CanvasColor[] = [PAPER, "accent", "accentSoft", PAPER];
          for (let r = 0; r < rows; r++) els.push(rope(top + r * rowH));
          items.forEach((text, i) => {
            const r = Math.floor(i / 2);
            const alone = i === items.length - 1 && i % 2 === 0;
            const x = alone ? (W - cw) / 2 : i % 2 ? W / 2 + 26 : W / 2 - 26 - cw;
            const y = top + r * rowH + 12;
            const ch = rowH - 62;
            const card: CanvasElement[] = [
              ...cloth({ x, y, w: cw, h: ch }, fills[i]!, "liso+costura", { radius: 18 }),
              para("items", text, { x: x + 48, y: y + 66, w: cw - 96, h: ch - 170 }, { part: i, size: 44, weight: 600, lineHeight: 1.16 }),
              sticker(ids[i]!, x + cw - 84, y + ch - 74, 140, 8, fills[i] === "accent" ? "accentSoft" : "accent", fills[i] === "accent" ? PAPER : fills[i] === "accentSoft" ? PAPER : "accentSoft"),
            ];
            els.push(...tilt(card, [-1.6, 1.4, 1.2, -1.2][i]!, x + cw / 2, y));
            els.push(peg(x + 70, y, -3), peg(x + cw - 70, y, 4));
          });
        } else {
          const ch = Math.min(bottom - top - 40, 640);
          const sup = supportOf(c);
          els.push(rope(top));
          const small = (x: number, id: string, deg: number, fill: CanvasColor) => {
            const card = [...cloth({ x: x - 150, y: top + 12, w: 300, h: 400 }, fill, "listra+costura", { stitch: PAPER, radius: 14 }), sticker(id, x, top + 216, 216, 0, "accent", PAPER)];
            els.push(...tilt(card, deg, x, top), peg(x, top + 12, deg));
          };
          small(150, ids[1]!, 4, "accentSoft");
          small(W - 150, ids[2]!, -4, "accentSoft");
          const w = 560;
          const x = (W - w) / 2;
          const frame: CanvasElement[] = [
            ...cloth({ x, y: top + 14, w, h: ch }, PAPER, "liso+costura", { radius: 18 }),
            photo(c, { x: x + 48, y: top + 72, w: w - 96, h: ch - (sup ? 220 : 110) }, { radius: 14 }),
          ];
          if (sup) frame.push(para(sup.role, sup.text, { x: x + 54, y: top + ch - 124, w: w - 108, h: 100 }, { size: 36, weight: 600, align: "center", lineHeight: 1.16 }));
          els.push(...tilt(frame, -1.5, W / 2, top), peg(x + 90, top + 12, -4), peg(x + w - 90, top + 4, 3));
        }
        return { background: "background", texture: "none", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "cos-bastidor", family: "costura", label: "Bastidor", hint: "Frase bordada num bastidor de madeira, com agulha e linha", kinds: ["quote", "cover", "step"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const ids = arts(c);
        const d = 940;
        const top = (ctx.aspect === "story" ? H * 0.47 : H * 0.485) - d * 0.53;
        const cy = top + d * 0.56;
        const sup = supportOf(c);
        const els: CanvasElement[] = [
          ...page(ctx, "accentSoft", "xadrez"),
          shapeEl("decor", "circle", { x: W / 2 - 420, y: cy - 420, w: 840, h: 840 }, PAPER),
          shapeEl("decor", "hoop", { x: (W - d) / 2, y: top, w: d, h: d * 1.06 }, PAPER),
        ];
        const tag = c.step ?? c.eyebrow;
        if (tag) els.push(textEl(c.step ? "step" : "eyebrow", tag, { x: W / 2 - 250, y: cy - 318, w: 500, h: 60 }, { size: c.step ? 46 : 30, weight: 700, align: "center", lineHeight: 1.2 }));
        mixHeadline(els, c, { x: W / 2 - 350, y: cy - 240, w: 700, h: sup ? 330 : 440 }, { voice: "bordado", max: 164, valign: "center" });
        if (sup) els.push(para(sup.role, sup.text, { x: W / 2 - 280, y: cy + 118, w: 560, h: 180 }, { size: 40, weight: 500, align: "center", lineHeight: 1.26 }));
        els.push(
          shapeEl("decor", "needle-thread", { x: W - 420, y: cy + d * 0.36, w: 400, h: 210 }, "accent"),
          sticker(ids[0]!, 170, cy + d * 0.4, 310, -10, "accent", "accentSoft"),
          button(124, cy - d * 0.42, 116, "accent", PAPER), button(W - 116, cy - d * 0.4, 90, PAPER, "accent"), button(W - 200, cy - d * 0.5, 68, "accent", PAPER),
        );
        return { background: "accentSoft", texture: "none", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "cos-regua", family: "costura", label: "Fita métrica", hint: "Passo a passo com fita métrica na lateral e retalho de tecido", kinds: ["step", "free"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const x = 196;
        const w = W - x - 60;
        const y = a.y + 6;
        const h = a.h - 30;
        const sup = supportOf(c);
        const els: CanvasElement[] = [
          ...page(ctx, "background", "liso"),
          ...cloth({ x: x + 26, y: y + 26, w, h }, "accent", "jeans+picote"),
          ...cloth({ x, y, w, h }, PAPER, "liso+costura+picote", { stitch: "accent" }),
          shapeEl("decor", "measure-tape", { x: 44, y: -20, w: 112, h: H + 40 }, "accentSoft"),
        ];
        let ty = y + 76;
        if (c.step) {
          els.push(shapeEl("decor", "circle", { x: x + 68, y: ty, w: 156, h: 156 }, "accent"));
          els.push(shapeEl("decor", "scallop", { x: x + 58, y: ty - 10, w: 176, h: 176 }, "accent", { borderColor: PAPER }));
          els.push(textEl("step", c.step, { x: x + 68, y: ty + 34, w: 156, h: 92 }, { size: 68, weight: 700, align: "center", lineHeight: 1.24 }));
          ty += 200;
        }
        const headH = Math.min(380, h * 0.32);
        const end = mixHeadline(els, c, { x: x + 72, y: ty, w: w - 144, h: headH }, { voice: "bordado", align: "left", max: 150 });
        const noteH = c.note && sup?.role !== "note" ? 150 : 0;
        if (sup) els.push(para(sup.role, sup.text, { x: x + 72, y: end + 34, w: w - 144, h: y + h - end - 330 - noteH * 0.4 }, { size: 48, weight: 500, lineHeight: 1.32 }));
        if (noteH) els.push({ ...textEl("note", c.note!, { x: x + 66, y: y + h - 206, w: w - 380, h: 126 }, { size: 34, weight: 600, variant: "label", fill: "accentSoft", lineHeight: 1.18 }), rotation: -2 });
        els.push(sticker(ids[0]!, W - 210, y + h - 170, 320, 8, "accent", "accentSoft"), button(W - 130, y + 90, 92, "accent", PAPER));
        // A fita métrica ocupa a margem esquerda: o @ começa depois dela.
        const [handle, counter] = mesaChrome(ctx);
        return { background: "background", texture: "none", elements: [...els, { ...handle!, x: x }, counter!] };
      },
    },
    {
      id: "cos-retalhos", family: "costura", label: "Colcha de retalhos", hint: "Quadrados de tecido com objetos do nicho e a manchete no meio", kinds: ["cover", "image", "cta"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const ids = arts(c, 4);
        const rows = ctx.aspect === "story" ? 5 : 4;
        const cw = W / 3;
        const ch = H / rows;
        const kinds: Array<[CanvasColor, string, CanvasColor]> = [["accent", "jeans", PAPER], [PAPER, "xadrez", "accent"], ["accentSoft", "poa", PAPER], ["background", "listra", PAPER]];
        const els: CanvasElement[] = [];
        const spots: Array<[number, number, CanvasColor]> = [];
        for (let r = 0; r < rows; r++) for (let k = 0; k < 3; k++) {
          const [fill, glyph, stitch] = kinds[(r * 3 + k + r) % kinds.length]!;
          els.push(...cloth({ x: k * cw, y: r * ch, w: cw, h: ch }, fill, `${glyph}+costura`, { stitch }));
          if (r === 0 || r === rows - 1) spots.push([(k + 0.5) * cw, (r + 0.5) * ch, fill]);
        }
        const sup = supportOf(c);
        const cardY = ch * 0.94;
        const cardH = H - ch * 1.88;
        const x = 84;
        const w = W - 168;
        const card: CanvasElement[] = cloth({ x, y: cardY, w, h: cardH }, PAPER, "liso+costura", { radius: 34, stitch: "accent" });
        if (c.eyebrow) card.push(textEl("eyebrow", c.eyebrow, { x: x + 70, y: cardY + 58, w: w - 140, h: 48 }, { size: 30, weight: 700, align: "center", lineHeight: 1.3 }));
        const bodyTop = cardY + (c.eyebrow ? 112 : 64);
        mixHeadline(card, c, { x: x + 66, y: bodyTop, w: w - 132, h: cardH - (bodyTop - cardY) - (sup ? 190 : 70) }, { voice: "bordado", max: 176, valign: "center" });
        if (sup) card.push(para(sup.role, sup.text, { x: x + 90, y: cardY + cardH - 172, w: w - 180, h: 116 }, { size: 40, weight: 500, align: "center", lineHeight: 1.24 }));
        spots.forEach(([sx, sy, fill], i) => {
          const s = i < 3 ? sy - 10 : sy + 0;
          if (c.image && i === 1) els.push({ ...photo(c, { x: sx - 140, y: s - 140, w: 280, h: 280 }, { mask: "circle", borderWidth: 10, borderColor: PAPER }), rotation: 0 });
          else if (i === 1 || i === 4) els.push(star(sx, s, 170, fill === "accentSoft" ? "accent" : "accentSoft", 8));
          else els.push(sticker(ids[i % ids.length]!, sx, s, 250, i % 2 ? 9 : -9, fill === "accent" ? "accentSoft" : "accent", fill === "accentSoft" || fill === "accent" ? PAPER : "accentSoft"));
        });
        els.push(...card, button(x + 6, cardY + 10, 84, "accent", PAPER), button(x + w - 6, cardY + 10, 84, "accent", PAPER), button(x + 6, cardY + cardH - 10, 84, "accent", PAPER), button(x + w - 6, cardY + cardH - 10, 84, "accent", PAPER));
        const y = H - (ctx.aspect === "story" ? 200 : 74);
        els.push(
          textEl("chrome", "{{handle}}", { x: 60, y, w: 400, h: 48 }, { size: 23, weight: 600, variant: "pill", hug: true, fill: PAPER, lineHeight: 1.2 }),
          textEl("chrome", "{{counter}}", { x: W - 260, y, w: 200, h: 48 }, { size: 23, weight: 600, variant: "pill", hug: true, fill: PAPER, align: "right", lineHeight: 1.2 }),
        );
        return { background: "background", texture: "none", elements: els };
      },
    },
    {
      id: "cos-botoes", family: "costura", label: "Lista de botões", hint: "Cada item preso por um botão num cartão de feltro", kinds: ["checklist", "free"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const items = itemsOf(c).slice(0, 6);
        const els: CanvasElement[] = [...page(ctx, "accent", "jeans")];
        const strip = { x: 64, y: a.y, w: W - 128, h: 270 };
        els.push(...tilt([
          ...cloth(strip, "accentSoft", "xadrez+picote", { stitch: PAPER }),
        ], -1.5, W / 2, strip.y + 130));
        mixHeadline(els, c, { x: strip.x + 60, y: strip.y + 26, w: strip.w - 120, h: strip.h - 52 }, { voice: "bordado", max: 124, valign: "center", contour: PAPER });
        const y = strip.y + strip.h + 34;
        const h = a.y + a.h - y - 10;
        els.push(...cloth({ x: 64, y, w: W - 128, h }, PAPER, "liso+costura", { radius: 34, stitch: "accent" }));
        const foot = c.note ? 116 : 40;
        const row = (h - 60 - foot) / Math.max(1, items.length);
        items.forEach((text, i) => {
          const ry = y + 36 + i * row;
          els.push(button(168, ry + row / 2, Math.min(96, row * 0.72), i % 2 ? "accentSoft" : "accent", i % 2 ? "accent" : PAPER));
          const role = c.items ? ("items" as const) : c.body ? ("body" as const) : ("subtitle" as const);
          const t = para(role, text, { x: 248, y: ry, w: W - 248 - 130, h: row }, { part: i, size: 46, weight: 600, lineHeight: 1.16, variant: "label" });
          els.push({ ...t, y: Math.round(ry + 4), h: Math.round(row - 8) });
          if (i) els.push(shapeEl("decor", "dashed", { x: 248, y: ry - 2, w: W - 248 - 130, h: 4 }, "contrast", { opacity: 0.35 }));
        });
        if (c.note) els.push(para("note", c.note, { x: 130, y: y + h - 124, w: W - 480, h: 84 }, { size: 36, weight: 700, color: "pop", lineHeight: 1.16 }));
        els.push(sticker(ids[0]!, W - 170, y + h - 132, 250, 10, "accent", "accentSoft"), star(110, strip.y + 20, 110, PAPER, -10));
        return { background: "accent", texture: "none", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
    {
      id: "cos-ziper", family: "costura", label: "Zíper", hint: "Dois tecidos ligados por um zíper: um lado e o outro", kinds: ["before_after"],
      build: (c, ctx) => {
        const { W, H } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const half = W / 2;
        const els: CanvasElement[] = [
          ...cloth({ x: 0, y: 0, w: half, h: H }, PAPER, "liso"),
          ...cloth({ x: half, y: 0, w: half, h: H }, "accent", "jeans"),
          shapeEl("decor", "zipper", { x: half - 66, y: a.y + 220, w: 132, h: H }, "black", { borderColor: "accentSoft" }),
        ];
        const head: CanvasElement[] = cloth({ x: 60, y: a.y, w: W - 120, h: 264 }, "accentSoft", "liso+costura+picote", { stitch: PAPER });
        mixHeadline(head, c, { x: 120, y: a.y + 34, w: W - 240, h: 196 }, { voice: "bordado", max: 112, valign: "center" });
        els.push(...tilt(head, -1.2, half, a.y + 130));
        const top = a.y + 320;
        const bottom = H - (ctx.aspect === "story" ? 250 : 110);
        const side = (x: number, labelRole: "wrongLabel" | "rightLabel", label: string, role: "wrong" | "right", text: string, id: string, dark: boolean) => {
          const w = half - 72 - 80;
          els.push(textEl(labelRole, label, { x, y: top, w, h: 64 }, { size: 32, weight: 700, variant: "pill", hug: true, fill: dark ? "accentSoft" : "accent", lineHeight: 1.1 }));
          els.push(para(role, text, { x, y: top + 92, w, h: bottom - top - 480 }, { size: 52, weight: 600, lineHeight: 1.2 }));
          els.push(sticker(id, x + w / 2, bottom - 236, 280, dark ? 8 : -8, dark ? "accentSoft" : "accent", dark ? PAPER : "accentSoft"));
        };
        side(64, "wrongLabel", c.wrongLabel || "Antes", "wrong", first(c.wrong, c.body) ?? "", ids[1]!, false);
        side(half + 88, "rightLabel", c.rightLabel || "Depois", "right", first(c.right, c.subtitle) ?? "", ids[0]!, true);
        if (c.note) els.push({ ...textEl("note", c.note, { x: 220, y: bottom - 92, w: W - 440, h: 78 }, { size: 31, weight: 700, variant: "label", hug: true, fill: PAPER, align: "center", lineHeight: 1.2, shadow: "soft" }), rotation: -1.5 });
        const chrome = mesaChrome(ctx);
        return { background: PAPER, texture: "none", elements: [...els, ...chrome] };
      },
    },
    {
      id: "cos-tag", family: "costura", label: "Tag de roupa", hint: "Tag pendurada por barbante com chamada e botão", kinds: ["cta", "step", "cover"],
      build: (c, ctx) => {
        const { W } = ctx;
        const a = area(ctx);
        const ids = arts(c);
        const w = 720;
        const h = Math.min(1010, a.h - 90);
        const x = (W - w) / 2;
        const y = a.y + (ctx.aspect === "story" ? 170 : 66);
        const button = c.cta && c.cta !== headOf(c) ? c.cta : null;
        const sup = first(c.body, c.subtitle, c.note);
        const supRole = c.body ? ("body" as const) : c.subtitle ? ("subtitle" as const) : ("note" as const);
        const tag: CanvasElement[] = [
          shapeEl("decor", "rect", { x: x + 40, y: y + 160, w: w - 80, h: h - 200 }, PAPER),
          shapeEl("decor", "hang-tag", { x, y, w, h }, PAPER, { borderColor: "accent" }),
          sticker(ids[0]!, W / 2, y + 290, 300, -6, "accent", "accentSoft"),
        ];
        const bottom = y + h - (button ? 176 : 70);
        const supH = sup && sup !== headOf(c) ? 150 : 0;
        mixHeadline(tag, c, { x: x + 66, y: y + 456, w: w - 132, h: bottom - supH - y - 476 }, { voice: "bordado", max: 140, valign: "center" });
        if (supH) tag.push(para(supRole, sup!, { x: x + 80, y: bottom - supH, w: w - 160, h: supH }, { size: 38, weight: 500, align: "center", lineHeight: 1.26 }));
        if (button) tag.push(textEl("cta", button, { x: x + 90, y: y + h - 148, w: w - 180, h: 84 }, { size: 36, weight: 700, variant: "pill", hug: true, fill: "accent", align: "center", lineHeight: 1.1 }));
        const els: CanvasElement[] = [
          ...page(ctx, "background", "xadrez"),
          shapeEl("decor", "line", { x: W / 2 - 28, y: -20, w: 7, h: y + 110 }, "contrast", { rotation: -4 }),
          shapeEl("decor", "line", { x: W / 2 + 18, y: -20, w: 7, h: y + 110 }, "contrast", { rotation: 4 }),
          ...tilt(tag, 3, W / 2, y),
          sticker(ids[1]!, 130, y + h * 0.78, 250, -12, "accent", "accentSoft"), star(W - 116, y + h * 0.86, 170, "accentSoft", 12), star(120, y + 180, 120, "accent", -12),
        ];
        return { background: "background", texture: "none", elements: [...els, ...mesaChrome(ctx)] };
      },
    },
  ];
}
