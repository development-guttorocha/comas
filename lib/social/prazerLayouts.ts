import {
  imageEl, textEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { drawCharacter, PEOPLE, SKINS, SKIN_SHADES, type CharacterLook } from "./characters";
import { sceneSrc, wholeCutSrc } from "./cutouts";
import { doodle } from "./doodles";
import { rowsOf, under } from "./ensaioLayouts";
import { page, read, setOf } from "./entreLayouts";
import { drawParts, illo, openHand, pencilHand, type IlloId, type IlloLook } from "./illustrations";
import { traceFor } from "./photoTrace";
import { headLines, invite, isCta, isStory, rect, type HeadOpts } from "./recorte";

/**
 * Muito Prazer: a pessoa se apresenta com um personagem desenhado. Ele atravessa da capa para a segunda
 * página, uma mancha emenda todas as páginas pelo mesmo ponto e os bichos entram como colegas de trabalho.
 */

const INK: CanvasColor = "primary";
const L = 84; // margem do pacote
const topY = (ctx: LayoutCtx) => (isStory(ctx) ? 270 : L);
const lowY = (ctx: LayoutCtx) => ctx.H - (isStory(ctx) ? 330 : 118);
const isSquare = (ctx: LayoutCtx) => ctx.H <= ctx.W * 1.05;
const hash = (s: string) => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);

/* ------------------------------------------------------------------ personagem e mancha */

/** O mesmo post tem sempre o mesmo personagem: ele sai dos objetos do nicho e da combinação de fontes. */
export const personFor = (c: SlideContent): CharacterLook => PEOPLE[hash(`${c.art ?? ""}${c.typeSet ?? ""}`) % PEOPLE.length]!.look;
const DRESS: IlloLook["colors"] = { main: "accentSoft", soft: "surface", ink: INK, light: "surface" };
/** Personagem de busto. `run` liga as duas metades de uma emenda. */
function person(c: SlideContent, x: number, y: number, w: number, run?: string): CanvasElement[] {
  return drawCharacter(personFor(c), { x, y, w }, { groupId: `prz-gente-${run ?? Math.round(x)}`, colors: DRESS }).map((el, i) => (run ? { ...el, run: el.person ? run : `${run}-${i}` } : el));
}
/** Largura do personagem da capa e quanto dele fica na primeira página. */
const BIG = 1040, SPLIT = 0.55;
const faceY = (ctx: LayoutCtx) => topY(ctx) + (isStory(ctx) ? 470 : isSquare(ctx) ? 260 : 350);

/** Mancha na emenda: metade em cada página, sempre na mesma altura, então emenda em qualquer ordem. */
const BLOB = 460;
function blob(ctx: LayoutCtx, side: "left" | "right" | "both", color: CanvasColor = "accentSoft"): CanvasElement[] {
  const y = Math.round(ctx.H * 0.6);
  const at = (x: number) => illo("mancha", { x, y, w: BLOB }, { groupId: `prz-mancha-${x}`, colors: { main: color } }).map(el => ({ ...el, run: "prz-mancha" }));
  return [...(side !== "right" ? at(-BLOB / 2) : []), ...(side !== "left" ? at(ctx.W - BLOB / 2) : [])];
}

/* ------------------------------------------------------------------ peças */

const art = (id: IlloId, x: number, y: number, w: number, o: Omit<IlloLook, "groupId"> = {}): CanvasElement[] =>
  illo(id, { x: Math.round(x), y: Math.round(y), w: Math.round(w) }, { groupId: `prz-${id}-${Math.round(x)}-${Math.round(y)}`, ...o, colors: { ...DRESS, ...o.colors } });
/** Mão na pele do personagem do post. */
function hand(c: SlideContent, kind: "lapis" | "aceno", x: number, y: number, w: number, o: Omit<IlloLook, "groupId"> = {}): CanvasElement[] {
  const s = personFor(c).skin, parts = (kind === "lapis" ? pencilHand : openHand)(SKINS[s], SKIN_SHADES[s]);
  return drawParts({ tall: 1.5, parts }, { x: Math.round(x), y: Math.round(y), w: Math.round(w) }, { groupId: `prz-mao-${kind}`, ...o, colors: { ...DRESS, ...o.colors } });
}
const star = (x: number, y: number, w: number, rotation = 0) => art("estrela", x, y, w, { rotation, colors: { main: "accentSoft" } });
const pen = (id: Parameters<typeof doodle>[0], x: number, y: number, w: number, o: Parameters<typeof doodle>[3] = {}, color: CanvasColor = INK) => doodle(id, { x, y, w }, color, { tip: "caneta", strokeWidth: 7, ...o });

const head = (c: SlideContent, box: Frame, o: HeadOpts = {}) => headLines(c, box, { align: "left", color: "contrast", accent: "contrast", valign: "top", max: 200, leading: 0.11, ...o });
const body = (c: SlideContent, box: Omit<Frame, "h"> & { h?: number }, o: Partial<CanvasTextEl> = {}): CanvasTextEl | null => {
  const s = under(c);
  return s ? read(c, s.role, s.text, box, { size: 44, weight: 500, lineHeight: 1.3, letterSpacing: -0.015, color: "contrast", ...o }) : null;
};
/** Recado escrito à mão, com a letra da combinação. */
function note(c: SlideContent, text: string, x: number, y: number, w: number, o: Partial<CanvasTextEl> = {}): CanvasTextEl {
  const f = setOf(c).fonts.script ?? { family: "Covered By Your Grace", styles: "400", scale: 1 };
  return { ...textEl("decor", text, { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: 120 }, { font: "script", size: 56, weight: 400, align: "center", lineHeight: 1.02, color: "contrast", ...o }), webFont: f.family, webFontStyles: f.styles };
}
const sign = (ctx: LayoutCtx): CanvasElement[] => {
  const y = ctx.H - (isStory(ctx) ? 270 : 76), s = { size: 26, weight: 600, lineHeight: 1.3, letterSpacing: -0.01, color: "contrast" as const };
  return [textEl("chrome", "{{handle}}", { x: L, y, w: 460, h: 36 }, s), textEl("chrome", "{{counter}}", { x: ctx.W - L - 240, y, w: 240, h: 36 }, { ...s, align: "right" })];
};
const some = <T,>(...list: (T | null | undefined | false)[]): T[] => list.filter(Boolean) as T[];
/** Apoio e botão, um embaixo do outro. */
function close(c: SlideContent, x: number, y: number, w: number, o: Partial<CanvasTextEl> = {}): { els: CanvasElement[]; end: number } {
  const t = body(c, { x, y, w, h: 260 }, o), end = t ? t.y + t.h : y;
  return { els: [...some<CanvasElement>(t), ...invite(c, { x, y: end + 34, w: Math.min(w, 560), h: 96 }, { align: "left", fill: "primary" })], end: isCta(c) ? end + 130 : end };
}

/* ------------------------------------------------------------------ páginas */

/** Primeira metade: título em cima e o personagem saindo pela direita. */
function half(c: SlideContent, ctx: LayoutCtx, second: boolean) {
  const top = topY(ctx), y = faceY(ctx), x = Math.round(ctx.W - BIG * SPLIT) - (second ? ctx.W : 0), face = person(c, x, y, BIG, "prz-gente");
  const t = head(c, { x: L, y: top, w: ctx.W - 2 * L, h: y - top - 36 }, { lines: 3 });
  const from = y + (isStory(ctx) ? 130 : 70);
  if (second) {
    const s = close(c, 566, from + 40, ctx.W - 566 - L, { size: 46 });
    return page("accent", [...blob(ctx, "right"), ...face, ...t.lines, ...s.els, ...star(ctx.W - 330, Math.min(s.end + 60, ctx.H * 0.6 - 60), 170, 10), ...sign(ctx).slice(1)]);
  }
  const s = close(c, L, from, 400, { size: 42 });
  return page("accent", [...face, ...t.lines, ...s.els, pen("setaReta", L + 10, s.end + 40, 190), ...sign(ctx).slice(0, 1)]);
}

/** Personagem inteiro no meio, com o aceno ao lado. Serve sozinho, sem a página seguinte. */
function whole(c: SlideContent, ctx: LayoutCtx) {
  const top = topY(ctx), square = isSquare(ctx), t = head(c, { x: L, y: top, w: ctx.W - 2 * L, h: square ? 220 : 330 }, { align: "center", lines: 3 });
  const s = close(c, 150, t.end + 44, ctx.W - 300, { align: "center", size: 42 }), from = s.end + 40, w = Math.min(820, (ctx.H - from) / 0.98), x = (ctx.W - w) / 2 - 40;
  return page("accent", [
    ...art("mancha", x - 60, from + w * 0.1, w + 200, { colors: { main: "surface" } }), ...person(c, Math.round(x), Math.round(from), Math.round(w)),
    ...hand(c, "aceno", ctx.W - w * 0.36 - 20, ctx.H - w * 0.5, w * 0.36, { rotation: 10 }), ...t.lines, ...s.els.map(e => (e.role === "cta" ? { ...e, x: (ctx.W - e.w) / 2 } : e)),
  ]);
}

/** Foto de verdade numa polaroide presa com clipe. */
function polaroid(c: SlideContent, ctx: LayoutCtx) {
  const top = topY(ctx), square = isSquare(ctx), t = head(c, { x: L, y: top, w: ctx.W - 2 * L, h: square ? 210 : 300 }, { lines: 3 });
  const y = t.end + (isStory(ctx) ? 130 : 70), w = Math.round(Math.min(520, (ctx.H - y - 120) / 1.2)), h = Math.round(w * 1.2), x = ctx.W - w - 70;
  const turn = 5, s = close(c, L, y + 60, x - L - 56, { size: 43 });
  const photo = imageEl("image", sceneSrc(c), { x: x + 28, y: y + 28, w: w - 56, h: h - 130 }, { focusY: 30, radius: 0, rotation: turn });
  return page("background", [
    ...blob(ctx, "both"), { ...rect({ x, y, w, h }, "surface", { radius: 6 }), rotation: turn }, spin(photo, { x, y, w, h }, turn),
    spin(note(c, "arquivo pessoal", x + 40, y + h - 92, w - 80, { size: 50 }), { x, y, w, h }, turn),
    ...art("clipe", x + 60, y - 62, 62, { rotation: -8, colors: { main: "accent" } }), ...star(x - 70, y + h - 90, 170, -12), ...t.lines, ...s.els, ...sign(ctx),
  ]);
}
/** Gira uma peça junto com a caixa que a segura. */
function spin<T extends CanvasElement>(el: T, box: Frame, turn: number): T {
  const a = (turn * Math.PI) / 180, cx = box.x + box.w / 2, cy = box.y + box.h / 2, dx = el.x + el.w / 2 - cx, dy = el.y + el.h / 2 - cy;
  return { ...el, rotation: turn, x: Math.round(cx + dx * Math.cos(a) - dy * Math.sin(a) - el.w / 2), y: Math.round(cy + dx * Math.sin(a) + dy * Math.cos(a) - el.h / 2) };
}

/** Pessoa ou objeto recortado, com contorno branco grosso e estrelas atrás. */
function outlined(c: SlideContent, ctx: LayoutCtx) {
  const top = topY(ctx), square = isSquare(ctx), t = head(c, { x: L, y: top, w: ctx.W - 2 * L, h: square ? 230 : 320 }, { lines: 3 });
  const src = wholeCutSrc(c), g = traceFor(src), r = g?.r ?? 0.75, from = t.end + 50, h = Math.min(ctx.H - from, 640 / r), w = h * r, x = ctx.W - w - Math.max(20, (620 - w) / 2);
  const img: CanvasImageEl = imageEl("image", src, { x: Math.round(x), y: Math.round(ctx.H - h), w: Math.round(w), h: Math.round(h) }, { fit: "contain", focusY: 100, radius: 0, cutline: 14, borderColor: "surface" });
  const s = close(c, L, from + 40, Math.max(330, x - L - 40), { size: 43 });
  return page("accent", [
    ...blob(ctx, "left"), ...star(x - 120, ctx.H - h * 0.62, 250, -10), ...star(ctx.W - 190, ctx.H - h - 20, 170, 14), img, ...t.lines, ...s.els, ...sign(ctx).slice(0, 1),
  ]);
}

/** Os bichos apresentados como colegas, com cargo e seta. */
function pets(c: SlideContent, ctx: LayoutCtx) {
  const top = topY(ctx), square = isSquare(ctx), t = head(c, { x: L, y: top, w: ctx.W - 2 * L, h: square ? 200 : 300 }, { lines: 3 }), s = close(c, L, t.end + 44, ctx.W - 2 * L - 60, { size: 42 });
  const floor = ctx.H - (isStory(ctx) ? 330 : 100), dogH = Math.min(floor - s.end - 50, 780), dw = dogH / 1.5, cw = dw * 0.7, dx = 60, cx = ctx.W - cw - 70;
  return page("accent", [
    ...blob(ctx, "both"), ...art("cao", dx, floor - dogH, dw, { colors: { main: "surface", soft: "accentSoft", light: "background" } }), ...art("gato", cx, floor - cw * 1.4, cw, { colors: { main: "accentSoft", soft: "accent" } }),
    note(c, "chefia", dx + dw + 6, floor - dogH, 190), pen("setaReta", dx + dw + 30, floor - dogH + 78, 120, { flipX: true }),
    note(c, "controle\nde qualidade", cx + cw / 2 - 160, floor - cw * 1.4 - 126, 340), ...t.lines, ...s.els, ...sign(ctx),
  ]);
}

/** Mão gigante que acabou de riscar embaixo do título. */
function pencil(c: SlideContent, ctx: LayoutCtx) {
  const top = topY(ctx), square = isSquare(ctx), t = head(c, { x: L, y: top, w: ctx.W - 2 * L, h: square ? 330 : 440 }, { max: 240 }), w = Math.min(square ? 560 : 760, (ctx.H - t.end + 150) / 1.42), x = ctx.W - w - 10, y = ctx.H - w * 1.42 + 20;
  const s = close(c, L, t.end + 130, Math.max(360, x + w * 0.14 - L), { size: 44 });
  return page("background", [
    ...blob(ctx, "both"), pen("sublinhadoDuplo", L, t.end + 24, 520, { strokeWidth: 14 }, "accent"), ...hand(c, "lapis", x + 60, y, w, { colors: { main: "accent" } }), ...t.lines, ...s.els, ...sign(ctx).slice(0, 1),
  ]);
}

/** Lista num papel, com o personagem espiando por cima. */
function list(c: SlideContent, ctx: LayoutCtx) {
  const top = topY(ctx), low = lowY(ctx) - 6, square = isSquare(ctx), pw = square ? 300 : 430, t = head(c, { x: L, y: top, w: ctx.W - 2 * L - pw + 20, h: square ? 240 : 340 }, { lines: 4 });
  const y = top + (square ? 262 : 392), rows = rowsOf(c, 5), pad = 30, high = Math.min(170, (low - y - 2 * pad) / Math.max(1, rows.length));
  const sheet = { x: 60, y, w: ctx.W - 120, h: Math.round(rows.length * high + 2 * pad) };
  return page("accent", [
    ...blob(ctx, "both"), ...person(c, ctx.W - pw - 56, y - Math.round(pw * 0.74), pw), rect(sheet, "surface", { radius: 28, borderWidth: 7, borderColor: INK }),
    ...rows.flatMap((r, i): CanvasElement[] => {
      const cy = y + pad + i * high, el = read(c, r.role, r.label ? `${r.label.text}: ${r.text}` : r.text, { x: sheet.x + 150, y: 0, w: sheet.w - 200, h: high - 16 }, { size: 42, weight: 600, part: r.part, lineHeight: 1.18, letterSpacing: -0.02, color: "contrast" });
      return [
        ...(i ? [rect({ x: sheet.x + 44, y: Math.round(cy), w: sheet.w - 88, h: 3 }, INK, { radius: 0, opacity: 0.18 })] : []),
        pen("check", sheet.x + 52, Math.round(cy + high / 2 - 30), 64, { strokeWidth: 11 }, "pop"), { ...el, y: Math.round(cy + (high - el.h) / 2) },
      ];
    }), ...t.lines, ...sign(ctx),
  ]);
}

/** Dois balões, um de cada lado do personagem. */
function two(c: SlideContent, ctx: LayoutCtx) {
  const top = topY(ctx), square = isSquare(ctx), t = head(c, { x: L, y: top, w: ctx.W - 2 * L, h: square ? 170 : 250 }, { lines: 3 }), rows = rowsOf(c, 2), from = t.end + 50;
  const high = square ? 240 : 210, foot = from + high * (square ? 1 : 2) + (square ? 0 : 36), pw = Math.min(isStory(ctx) ? 800 : 640, (ctx.H - foot) / 0.8), py = Math.max(foot + 10, ctx.H - pw * 1.2);
  const card = (r: (typeof rows)[number] | undefined, i: number): CanvasElement[] => {
    if (!r) return [];
    const w = square ? 464 : 770, x = i ? ctx.W - w - 60 : 60, y = Math.round(from + (square ? 0 : i * (high + 36))), el = read(c, r.role, r.text, { x: x + 44, y: 0, w: w - 88, h: high - 92 }, { size: 44, weight: 600, part: r.part, lineHeight: 1.2, letterSpacing: -0.02, color: "contrast" });
    return [
      rect({ x, y, w, h: Math.round(high) }, i ? "accentSoft" : "surface", { radius: 44, borderWidth: 7, borderColor: INK }),
      ...(r.label ? [note(c, r.label.text, x + 34, y + 20, w - 68, { role: r.label.role, align: "left", size: 50, h: 60 } as Partial<CanvasTextEl>)] : []), { ...el, y: Math.round(y + 78 + (high - 96 - el.h) / 2) },
    ];
  };
  return page("background", [...blob(ctx, "both", "accent"), ...person(c, Math.round((ctx.W - pw) / 2), Math.round(py), pw), ...card(rows[0], 0), ...card(rows[1], 1), ...t.lines]);
}

/** Despedida: personagem com o passarinho na cabeça, recado e botão. */
function bye(c: SlideContent, ctx: LayoutCtx) {
  const top = topY(ctx), square = isSquare(ctx), t = head(c, { x: L, y: top, w: ctx.W - 2 * L, h: square ? 220 : 320 }, { lines: 3 }), s = close(c, L, t.end + 48, square ? 470 : 640, { size: 44 });
  const pw = square ? 640 : 760, x = ctx.W - pw + 30, y = Math.max(square ? t.end + 150 : s.end + 90, ctx.H - pw * 1.16);
  // O passarinho pousa na peça mais alta: cabelo, coque ou boné.
  const who = person(c, x, Math.round(y), pw), perch = who.reduce((a, el) => (el.y < a.y ? el : a)), bird = pw * 0.24;
  return page("accent", [
    ...blob(ctx, "left"), ...who, ...art("passarinho", perch.x + perch.w / 2 - bird * 0.5, perch.y - bird * 1.16, bird, { colors: { main: "surface", soft: "accentSoft", light: "background" } }), ...t.lines, ...s.els, ...sign(ctx).slice(0, 1),
  ]);
}

const KINDS: LayoutDef["kinds"] = ["cover", "step", "image", "quote", "cta"];
/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function prazerLayouts(): LayoutDef[] {
  return [
    { id: "prz-oi", family: "prazer", label: "Metade que chega", hint: "Título e o personagem saindo para a próxima página", kinds: KINDS, build: (c, ctx) => half(c, ctx, false) },
    { id: "prz-outra", family: "prazer", label: "Outra metade", hint: "Continua o personagem da página anterior", kinds: KINDS, build: (c, ctx) => half(c, ctx, true) },
    { id: "prz-inteiro", family: "prazer", label: "Personagem acenando", hint: "O personagem inteiro, com a mão aberta", kinds: KINDS, build: whole },
    { id: "prz-foto", family: "prazer", label: "Polaroide", hint: "Foto sua presa com um clipe", kinds: KINDS, build: polaroid },
    { id: "prz-contorno", family: "prazer", label: "Foto contornada", hint: "Foto recortada com contorno branco e estrelas", kinds: KINDS, build: outlined },
    { id: "prz-bichos", family: "prazer", label: "Colegas de quatro patas", hint: "Cachorro e gato com cargo e seta", kinds: KINDS, build: pets },
    { id: "prz-lapis", family: "prazer", label: "Mão com lápis", hint: "Uma mão gigante risca embaixo do título", kinds: KINDS, build: pencil },
    { id: "prz-lista", family: "prazer", label: "Lista espiada", hint: "O personagem olha por cima da lista", kinds: ["checklist", "free"], build: list },
    { id: "prz-dois", family: "prazer", label: "Dois balões", hint: "O que acham e o que é, com o personagem embaixo", kinds: ["before_after"], build: two },
    { id: "prz-tchau", family: "prazer", label: "Despedida", hint: "Personagem com um passarinho na cabeça e o convite", kinds: KINDS, build: bye },
  ];
}
