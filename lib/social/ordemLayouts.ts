import { shapeEl, textEl, type CanvasColor, type CanvasElement, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent } from "./canvas";
import { button, isPair, rowsOf, under } from "./ensaioLayouts";
import { arts, headOf, headRole, photo } from "./mesaLayouts";
import { copy, inRow, isCta, isStory, M, noteOf, PAPER, rect, sign } from "./recorte";
import { measuredWidth } from "./fontMetrics";
import { typeSetById } from "./typeSets";
import type { WarpKind } from "./warp";

/**
 * Palavra de Ordem: cartaz de rua. A frase vira um bloco de letras deformado (`warp.ts`), o objeto é uma
 * xilogravura e a impressão é gasta. Tudo é peça solta: a frase continua texto, e forma, borda, tinta,
 * objeto, arame, fita e textura mudam no painel do editor.
 */

type Slogan = { kind: WarpKind; amount?: number; edge?: number; loose?: number; color?: CanvasColor; ink?: CanvasTextEl["ink"]; font?: { family: string; styles: string }; rotation?: number; text?: string; role?: CanvasTextEl["role"] };
function slogan(c: SlideContent, box: Frame, o: Slogan): CanvasTextEl {
  const text = o.text ?? headOf(c);
  return {
    ...textEl(o.role ?? headRole(c), text, box, {
      font: "display", weight: 400, upper: true, align: "center", lineHeight: 1, color: o.color ?? "contrast",
      // Só vale enquanto a pessoa digita: o desenho pronto sempre enche a caixa.
      size: Math.round(Math.max(48, Math.min(150, Math.sqrt((box.w * box.h) / Math.max(6, text.length)) * 0.8))),
    }),
    warp: o.kind, warpAmount: o.amount ?? 60, warpEdge: o.edge ?? 30, ...(o.loose ? { warpLoose: o.loose } : {}),
    ...(o.ink ? { ink: o.ink } : {}), ...(o.rotation ? { rotation: o.rotation } : {}),
    ...(o.font ? { webFont: o.font.family, webFontStyles: o.font.styles } : {}),
  };
}
/** Amarelo ácido fixo: precisa ler sobre a foto escurecida em qualquer paleta. */
const ACID: CanvasColor = "#EDF25A";
const THORN = { family: "New Rocker", styles: "400" };

const cutObject = (id: string, box: Frame, flat: CanvasColor, o: { rotation?: number; ink?: CanvasColor; flipX?: boolean } = {}): CanvasElement =>
  shapeEl("decor", "cut-object", box, flat, { glyph: id, ...(o.ink ? { borderColor: o.ink } : {}), ...(o.rotation ? { rotation: o.rotation } : {}), ...(o.flipX ? { flipX: true } : {}) });
const print = (ctx: LayoutCtx, glyph: string, color: CanvasColor, opacity = 1, o: { flipX?: boolean; flipY?: boolean } = {}): CanvasElement =>
  shapeEl("decor", "print-wear", { x: 0, y: 0, w: ctx.W, h: ctx.H }, color, { glyph, opacity, ...o });
const wire = (box: Frame, color: CanvasColor, rotation = 0, thick = 6): CanvasElement => shapeEl("decor", "barbed-wire", box, color, { glyph: "fio", borderWidth: thick, rotation });
const tape = (box: Frame, color: CanvasColor, rotation: number): CanvasElement => shapeEl("decor", "clear-tape", box, color, { rotation });
const seal = (c: SlideContent, box: Frame, color: CanvasColor, rotation = -10): CanvasElement => shapeEl("decor", "ring-stamp", box, color, { glyph: (c.eyebrow || "junto a gente pode").slice(0, 34), rotation });

/** Respingo grande nos cantos: a parte de baixo cai fora da página para não sujar a assinatura. */
const splash = (ctx: LayoutCtx, color: CanvasColor, opacity = 1, flipX = false): CanvasElement =>
  shapeEl("decor", "print-wear", { x: flipX ? -ctx.W * 0.34 : -40, y: -40, w: ctx.H * (flipX ? 1.1 : 1.24), h: ctx.H * (flipX ? 1.36 : 1.53) }, color, { glyph: "respingo", opacity, ...(flipX ? { flipX: true } : {}) });

/** Texto corrido com a altura das linhas contadas na fonte real: a estimativa comum sobra uma linha nos textos curtos. */
function read(c: SlideContent, role: CanvasTextEl["role"], value: string, box: Frame, o: Partial<CanvasTextEl> = {}): CanvasTextEl {
  const el = copy(c, role, value, box, o);
  const sans = (typeSetById(c.typeSet || "ordem") ?? typeSetById("ordem")!).fonts.sans;
  const size = el.size * (sans?.scale ?? 1);
  const width = (t: string) => (measuredWidth(sans?.family, 700, false, t) ?? t.length * 0.58) * size;
  let lines = 1, line = "";
  for (const word of value.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && width(next) > el.w) { lines++; line = word; } else line = next;
  }
  return { ...el, h: Math.min(el.h, Math.ceil(lines * size * (el.lineHeight ?? 1.3)) + 6) };
}

/** O cartaz usa a página quase toda: a letra passa da margem do texto de leitura de propósito. */
function sheet(ctx: LayoutCtx) {
  const top = isStory(ctx) ? 236 : 64;
  const bottom = ctx.H - (isStory(ctx) ? 320 : 158);
  return { x: 56, w: ctx.W - 112, top, bottom, h: bottom - top };
}

/** Apoio e botão no pé, de baixo para cima. `first` é onde o pé começa. */
function foot(c: SlideContent, ctx: LayoutCtx, o: { align?: CanvasTextEl["align"]; color?: CanvasColor; plate?: CanvasColor; w?: number; x?: number; size?: number } = {}): { els: CanvasElement[]; first: number } {
  const s = sheet(ctx);
  const align = o.align ?? "left";
  const w = o.w ?? ctx.W - 2 * M;
  const x = o.x ?? M;
  const els: CanvasElement[] = [];
  let y = s.bottom;
  if (isCta(c)) {
    y -= 98;
    els.push(button(c.cta!, { x: align === "center" ? (ctx.W - 620) / 2 : x, y, w: 620, h: 98 }, { align, fill: "accentSoft", color: "contrast", weight: 700, variant: "tarja" }));
    y -= 32;
  }
  const u = under(c);
  if (u) {
    const el = read(c, u.role, u.text, { x, y: 0, w, h: isStory(ctx) ? 240 : 190 }, { size: o.size ?? 44, weight: 600, lineHeight: 1.26, align, ...(o.color ? { color: o.color } : {}) });
    y -= el.h;
    if (o.plate) els.push(rect({ x: x - 26, y: y - 18, w: w + 52, h: el.h + 36 }, o.plate, { radius: 0 }));
    els.push({ ...el, y: Math.round(y) });
    if (o.plate) y -= 18;
  }
  return { els, first: y };
}

/** Linha miúda e aberta no alto, como o crédito de um cartaz. */
const credit = (c: SlideContent, box: Frame, o: Partial<CanvasTextEl> = {}): CanvasElement[] =>
  c.eyebrow ? [textEl("eyebrow", c.eyebrow, box, { size: 26, weight: 700, upper: true, letterSpacing: 0.14, lineHeight: 1.2, ...o })] : [];

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function ordemLayouts(): LayoutDef[] {
  return [
    {
      id: "ord-bojo", family: "ordem", label: "Bojo e arame", hint: "A frase inteira num bloco que incha no meio, com arame farpado por cima", kinds: ["cover", "quote", "cta", "image", "step", "free"],
      build: (c, ctx) => {
        const s = sheet(ctx);
        const b = foot(c, ctx, { align: "center", plate: "background" });
        const h = b.first - 44 - s.top;
        return {
          background: "background", texture: "grain",
          elements: [
            print(ctx, "nuvem", "accent"),
            slogan(c, { x: s.x, y: s.top, w: s.w, h }, { kind: "bojo", amount: 72, edge: 46, loose: 12, ink: "copy" }),
            wire({ x: -40, y: s.top + h * 0.6, w: ctx.W + 80, h: 96 }, "accentSoft", -4, 6),
            ...b.els, ...sign(ctx),
          ],
        };
      },
    },
    {
      id: "ord-perspectiva", family: "ordem", label: "Letra que avança", hint: "As linhas crescem na direção de quem lê, com objetos no pé", kinds: ["cover", "quote", "image", "cta", "step"],
      build: (c, ctx) => {
        const s = sheet(ctx);
        const ids = arts(c, 2);
        const size = isStory(ctx) ? 600 : ctx.H < 1200 ? 360 : 500;
        const b = foot(c, ctx, { w: ctx.W - size - M - 40 });
        const top = s.top + (c.eyebrow ? 74 : 0);
        const h = s.bottom - size * 0.66 - top;
        return {
          background: "accent", texture: "grain",
          elements: [
            print(ctx, "fumaca", "background", 0.5, { flipY: true }),
            ...credit(c, { x: s.x, y: s.top, w: s.w, h: 36 }, { spread: true }),
            slogan(c, { x: s.x - 20, y: top, w: s.w + 40, h }, { kind: "perspectiva", amount: 74, edge: 24, ink: "copy" }),
            cutObject(ids[0]!, { x: ctx.W - size - 30, y: s.bottom - size + 20, w: size, h: size }, "accentSoft", { rotation: 3 }),
            ...b.els, ...sign(ctx),
          ],
        };
      },
    },
    {
      id: "ord-trem", family: "ordem", label: "Funil", hint: "A frase aperta no meio e o objeto entra na frente, em papel gasto", kinds: ["cover", "quote", "cta", "image", "step"],
      build: (c, ctx) => {
        const s = sheet(ctx);
        const size = isStory(ctx) ? 700 : ctx.H < 1200 ? 400 : 560;
        const b = foot(c, ctx, { w: ctx.W - size - M - 10 });
        const h = s.bottom - size * 0.84 - s.top;
        return {
          background: "accentSoft", texture: "grain",
          elements: [
            print(ctx, "papel-gasto", "primary", 0.2),
            slogan(c, { x: s.x, y: s.top, w: s.w, h }, { kind: "funil", amount: 60, edge: 40, ink: "copy" }),
            shapeEl("decor", "circle", { x: ctx.W - size * 0.94, y: s.bottom - size * 0.92, w: size * 0.86, h: size * 0.86 }, "accent"),
            cutObject(arts(c)[0]!, { x: ctx.W - size - 6, y: s.bottom - size + 24, w: size, h: size }, PAPER, { rotation: 4 }),
            seal(c, { x: M, y: b.first - 204, w: 168, h: 168 }, "contrast"),
            ...b.els, ...sign(ctx),
          ],
        };
      },
    },
    {
      id: "ord-arco", family: "ordem", label: "Arco", hint: "A frase em arco sobre um objeto em xilogravura", kinds: ["cover", "quote", "cta", "image", "step"],
      build: (c, ctx) => {
        const s = sheet(ctx);
        const b = foot(c, ctx, { align: "center" });
        const h = b.first - 30 - s.top;
        // Arco alto demais espreme as linhas de dentro: ele nunca passa de dois terços da largura.
        const arc = Math.min(h * 0.72, ctx.W * 0.66);
        const size = Math.min(ctx.W * 0.74, h * 0.54, h - arc * 0.56);
        return {
          background: "background", texture: "grain",
          elements: [
            splash(ctx, "accent"),
            slogan(c, { x: s.x - 14, y: s.top, w: s.w + 28, h: arc }, { kind: "leque", amount: 62, edge: 26, ink: "copy" }),
            cutObject(arts(c)[0]!, { x: (ctx.W - size) / 2, y: b.first - 20 - size, w: size, h: size }, "accentSoft"),
            ...b.els, ...sign(ctx),
          ],
        };
      },
    },
    {
      id: "ord-bandeira", family: "ordem", label: "Bandeira na foto", hint: "Foto em duas tintas e a frase subindo como bandeira", kinds: ["cover", "image", "quote", "cta", "step"],
      build: (c, ctx) => {
        const s = sheet(ctx);
        const b = foot(c, ctx, { color: "white" });
        const top = s.top + (c.eyebrow ? 96 : 0);
        const room = b.first - 60 - top;
        const h = Math.min(room, isStory(ctx) ? 980 : 800);
        return {
          background: "background", texture: "grain",
          elements: [
            photo(c, { x: 0, y: 0, w: ctx.W, h: ctx.H }, { tone: "duo", duoLight: "accent", duoDark: "#160E0D", overlay: 0.34, texture: "halftone", artPhoto: true, artWall: "accent" }),
            print(ctx, "riscos", "white", 0.5),
            ...credit(c, { x: s.x, y: s.top, w: s.w, h: 40 }, { color: "white", spread: true }),
            slogan(c, { x: s.x - 10, y: top + (room - h) / 2, w: s.w + 20, h }, { kind: "bandeira", amount: 64, edge: 30, ink: "copy", color: ACID }),
            ...b.els, ...sign(ctx, { color: "white" }),
          ],
        };
      },
    },
    {
      id: "ord-gotica", family: "ordem", label: "Letra de espinho", hint: "Linhas tortas em letra gótica presas com fita transparente", kinds: ["quote", "cover", "step", "cta", "image"],
      build: (c, ctx) => {
        const s = sheet(ctx);
        const b = foot(c, ctx, { w: ctx.W - 2 * M });
        const h = b.first - 56 - s.top;
        const left = c.eyebrow ? 118 : s.x;
        return {
          background: "background", texture: "grain",
          elements: [
            shapeEl("decor", "dot-fade", { x: 0, y: ctx.H * 0.4, w: ctx.W, h: ctx.H * 0.6 }, "accent", { glyph: "baixo", opacity: 0.6 }),
            print(ctx, "riscos", "contrast", 0.35),
            slogan(c, { x: left, y: s.top, w: ctx.W - left - s.x, h }, { kind: "torto", amount: 60, edge: 14, ink: "copy", font: THORN }),
            tape({ x: left - 40, y: s.top + h * 0.28, w: 430, h: 92 }, "white", -8),
            tape({ x: ctx.W - 470, y: s.top + h * 0.7, w: 450, h: 92 }, "white", 6),
            ...(c.eyebrow ? [textEl("decor", c.eyebrow, { x: 62 - h / 2, y: s.top + h / 2 - 18, w: h, h: 36 }, { size: 25, weight: 700, upper: true, letterSpacing: 0.16, lineHeight: 1.2, align: "center", rotation: -90 })] : []),
            ...b.els.map(el => (el.type === "text" ? { ...el, fill: el.fill ?? "background" } : el)), ...sign(ctx),
          ],
        };
      },
    },
    {
      id: "ord-capa", family: "ordem", label: "Letra rasgada", hint: "Letras recortadas à mão enchendo a página e o objeto na frente", kinds: ["cover", "cta", "quote", "image", "step"],
      build: (c, ctx) => {
        const s = sheet(ctx);
        const size = isStory(ctx) ? 700 : ctx.H < 1200 ? 420 : 560;
        const b = foot(c, ctx, { w: ctx.W - size - M - 10 });
        const h = s.bottom - size * 0.82 - s.top;
        return {
          background: "accent", texture: "grain",
          elements: [
            print(ctx, "papel-gasto", "black", 0.28),
            splash(ctx, "black", 0.55, true),
            slogan(c, { x: s.x, y: s.top, w: s.w, h }, { kind: "reto", edge: 92, loose: 62, ink: "copy" }),
            cutObject(arts(c)[0]!, { x: ctx.W - size - 6, y: s.bottom - size + 24, w: size, h: size }, "accentSoft", { rotation: -5 }),
            ...b.els, ...sign(ctx),
          ],
        };
      },
    },
    {
      id: "ord-passo", family: "ordem", label: "Passo", hint: "Número enorme, chamada em bloco e texto grande para ler", kinds: ["step", "free", "quote", "image"],
      build: (c, ctx) => {
        const s = sheet(ctx);
        const note = noteOf(c);
        const els: CanvasElement[] = [print(ctx, "fotocopia", "primary", 0.16)];
        const band = Math.round(ctx.H * (isStory(ctx) ? 0.5 : 0.52));
        const pad = s.top + 6;
        // Passos seguidos alternam a tinta da faixa e o lado do objeto.
        const even = Number(c.step ?? 1) % 2 === 0;
        const tx = c.step ? 300 : s.x;
        els.push(
          rect({ x: 0, y: 0, w: ctx.W, h: band + 90 }, even ? "accentSoft" : "accent", { radius: 0 }),
          // A rasgadura sobe um terço da altura da peça: faixa baixa, com um retângulo fechando a página embaixo.
          shapeEl("decor", "rip", { x: -20, y: band - 40, w: ctx.W + 40, h: 300 }, "background"),
          rect({ x: 0, y: band + 210, w: ctx.W, h: ctx.H - band - 210 }, "background", { radius: 0 }),
          ...(c.step ? [slogan(c, { x: s.x, y: pad, w: 200, h: 236 }, { kind: "reto", edge: 60, color: even ? "accent" : "contrast", text: c.step, role: "step", ink: "copy" })] : []),
          slogan(c, { x: tx, y: pad, w: ctx.W - s.x - tx, h: band - 74 - pad }, { kind: even ? "bandeira" : "funil", amount: even ? 34 : -34, edge: 34, ink: "copy" }),
        );
        const size = isStory(ctx) ? 440 : ctx.H < 1200 ? 250 : 340;
        const body = under(c);
        let y = band + 104;
        if (body) {
          const el = read(c, body.role, body.text, { x: M, y, w: ctx.W - 2 * M, h: s.bottom - y - (note ? 130 : 20) }, { size: 52, weight: 600, lineHeight: 1.22 });
          els.push(el);
          y += el.h + 36;
        }
        if (note) els.push(textEl("note", note, { x: M, y: s.bottom - 76, w: 560, h: 72 }, { size: 33, weight: 700, variant: "tarja", hug: true, fill: "accentSoft", color: "contrast", align: "left", lineHeight: 1.2 }));
        els.push(cutObject(arts(c, 3)[Number(c.step ?? 1) % 3]!, { x: ctx.W - size - 40, y: s.bottom - size + 22, w: size, h: size }, "accentSoft", { rotation: even ? -5 : 6 }));
        return { background: "background", texture: "grain", elements: [...els, ...sign(ctx)] };
      },
    },
    {
      id: "ord-lista", family: "ordem", label: "Pauta", hint: "Lista de reivindicações numerada, com a chamada em bandeira", kinds: ["checklist", "free", "before_after"],
      build: (c, ctx) => {
        const s = sheet(ctx);
        const rows = rowsOf(c, 5);
        const note = isPair(c) ? "" : c.note;
        const headH = isStory(ctx) ? 420 : ctx.H < 1200 ? 220 : 330;
        const top = s.top + headH + 54;
        const row = Math.min(isStory(ctx) ? 190 : 168, (s.bottom - (note ? 92 : 0) - top) / Math.max(1, rows.length));
        const els: CanvasElement[] = [
          print(ctx, "papel-gasto", "primary", 0.18),
          slogan(c, { x: s.x, y: s.top, w: s.w, h: headH }, { kind: "bandeira", amount: 30, edge: 36, ink: "copy" }),
        ];
        rows.forEach((r, i) => {
          const y = top + i * row;
          els.push(rect({ x: s.x, y, w: s.w, h: 5 }, "contrast", { radius: 0 }));
          if (r.label) els.push(textEl(r.label.role, r.label.text, { x: s.x, y: y + row / 2 - 24, w: 220, h: 50 }, { size: 34, weight: 700, lineHeight: 1.3 }));
          else els.push(slogan(c, { x: s.x + 6, y: y + row / 2 - 40, w: 58, h: 84 }, { kind: "reto", edge: 40, text: String(i + 1), role: "decor" }));
          const x = s.x + (r.label ? 240 : 112);
          els.push(inRow(read(c, r.role, r.text, { x, y: 0, w: s.x + s.w - x, h: row - 20 }, { part: r.part, size: 45, weight: 700, lineHeight: 1.14 }), y + 3, row));
        });
        if (note) els.push(textEl("note", note, { x: s.x, y: s.bottom - 72, w: 640, h: 72 }, { size: 33, weight: 700, variant: "tarja", hug: true, fill: "background", color: "contrast", align: "left", lineHeight: 1.2 }));
        return { background: "accentSoft", texture: "grain", elements: [...els, ...sign(ctx)] };
      },
    },
    {
      id: "ord-ato", family: "ordem", label: "Convocação", hint: "Cartaz de encontro: chamada torta, blocos de informação e moldura de arame", kinds: ["checklist", "free", "cta", "cover"],
      build: (c, ctx) => {
        const s = sheet(ctx);
        const rows = rowsOf(c, 4);
        const inset = isStory(ctx) ? 210 : 26;
        const box = { x: 26, y: inset, w: ctx.W - 52, h: ctx.H - inset - (isStory(ctx) ? 196 : 26) };
        const x = 104, w = ctx.W - 208, top = s.top + 40;
        const floor = isStory(ctx) ? s.bottom + 20 : s.bottom + 10;
        const cta = isCta(c) ? 128 : 0;
        const cols = rows.length > 2 ? 2 : rows.length;
        const lines = Math.ceil(rows.length / Math.max(1, cols));
        const cell = isStory(ctx) ? 210 : ctx.H < 1200 ? 138 : 176;
        const grid = lines * cell;
        const h = floor - cta - grid - 40 - top;
        const cw = (w - (cols - 1) * 36) / Math.max(1, cols);
        const els: CanvasElement[] = [
          print(ctx, "fumaca", "accent", 0.9),
          slogan(c, { x, y: top, w, h }, { kind: "onda", amount: 46, edge: 30, ink: "copy" }),
          shapeEl("decor", "barbed-wire", box, "contrast", { glyph: "moldura", borderWidth: 6 }),
        ];
        rows.forEach((r, i) => {
          const cx = x + (i % cols) * (cw + 36), y = top + h + 40 + Math.floor(i / cols) * cell;
          els.push(rect({ x: cx, y, w: cw, h: cell - 20 }, "background", { radius: 0 }), rect({ x: cx, y, w: 9, h: cell - 20 }, "accentSoft", { radius: 0 }));
          els.push(inRow(read(c, r.role, r.label ? `${r.label.text}: ${r.text}` : r.text, { x: cx + 32, y: 0, w: cw - 48, h: cell - 40 }, { part: r.part, size: 36, weight: 700, lineHeight: 1.16 }), y, cell - 20));
        });
        if (cta) els.push(button(c.cta!, { x, y: floor - 96, w: 640, h: 92 }, { align: "left", fill: "accentSoft", color: "contrast", weight: 700, variant: "tarja" }));
        return { background: "background", texture: "grain", elements: [...els, ...(isStory(ctx) ? sign(ctx) : sign(ctx, { size: 22, fill: "background" }))] };
      },
    },
    {
      id: "ord-versus", family: "ordem", label: "De que lado", hint: "Página partida em duas cores, com um lado de cada discurso", kinds: ["before_after", "checklist"],
      build: (c, ctx) => {
        const s = sheet(ctx);
        const rows = rowsOf(c, 2);
        const split = Math.round((s.top + s.bottom) / 2) + 20;
        const els: CanvasElement[] = [
          rect({ x: 0, y: split, w: ctx.W, h: ctx.H - split }, "accent", { radius: 0 }),
          print(ctx, "fotocopia", "primary", 0.14),
          wire({ x: -40, y: split - 46, w: ctx.W + 80, h: 84 }, "accentSoft", -2, 6),
        ];
        rows.forEach((r, i) => {
          const top = i ? split + 74 : s.top;
          const end = i ? s.bottom : split - 78;
          const label = r.label?.text ?? String(i + 1);
          const labelH = (end - top) * 0.5;
          els.push(slogan(c, { x: s.x, y: top, w: s.w, h: labelH }, { kind: i ? "perspectiva" : "funil", amount: i ? 40 : 44, edge: 34, ink: "copy", text: label, ...(r.label ? { role: r.label.role } : { role: "decor" }) }));
          els.push(read(c, r.role, r.text, { x: s.x + 6, y: top + labelH + 34, w: s.w - 60, h: end - top - labelH - 34 }, { part: r.part, size: 52, weight: 600, lineHeight: 1.18 }));
        });
        // As duas metades mudam de fundo: cada texto escolhe a tinta sobre a sua.
        return { background: "background", texture: "grain", elements: [...els.map(el => (el.type === "text" && el.y > split ? { ...el, color: "contrast" as const } : el)), ...sign(ctx)] };
      },
    },
    {
      id: "ord-frase", family: "ordem", label: "Frase em onda", hint: "Uma frase curta ondulando na página, com fumaça de cor", kinds: ["quote", "cover", "cta", "image"],
      build: (c, ctx) => {
        const s = sheet(ctx);
        const b = foot(c, ctx, { align: "center" });
        const h = b.first - 50 - s.top;
        return {
          background: "accentSoft", texture: "grain",
          elements: [
            print(ctx, "fumaca", "accent", 1, { flipX: true }),
            slogan(c, { x: s.x, y: s.top, w: s.w, h }, { kind: "onda", amount: 78, edge: 40, ink: "copy" }),
            ...b.els.map(el => (el.type === "text" && el.role !== "cta" ? { ...el, fill: "accentSoft" as const } : el)),
            ...sign(ctx),
          ],
        };
      },
    },
    {
      id: "ord-chamada", family: "ordem", label: "Chamada", hint: "O objeto grande anuncia e a frase sai dele, com o convite no pé", kinds: ["cta", "cover", "quote", "image"],
      build: (c, ctx) => {
        const s = sheet(ctx);
        const b = foot(c, ctx, {});
        const room = b.first - 40 - s.top;
        const h = room * 0.58;
        const size = Math.min(ctx.W * 0.6, room * 0.54);
        return {
          background: "accent", texture: "grain",
          elements: [
            shapeEl("decor", "sunrays", { x: 0, y: 0, w: ctx.W, h: ctx.H }, "background", { opacity: 0.16 }),
            print(ctx, "fotocopia", "background", 0.4),
            cutObject(arts(c)[0]!, { x: ctx.W - size - 34, y: b.first - size - 10, w: size, h: size }, "accentSoft", { rotation: -6 }),
            seal(c, { x: M, y: b.first - 236, w: 190, h: 190 }, "contrast", 8),
            slogan(c, { x: s.x, y: s.top, w: s.w, h }, { kind: "bandeira", amount: 52, edge: 36, ink: "copy" }),
            ...b.els, ...sign(ctx),
          ],
        };
      },
    },
  ];
}
