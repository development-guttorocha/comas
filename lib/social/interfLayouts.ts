import {
  imageEl,
  type CanvasColor, type CanvasElement, type CanvasImageEl, type CanvasTextEl, type Frame, type LayoutCtx, type LayoutDef, type SlideContent,
} from "./canvas";
import { cutSrc } from "./cutouts";
import { closing, foot, head, nth, page, read } from "./entreLayouts";
import { rowsOf, under } from "./ensaioLayouts";
import { title } from "./ideiaLayouts";
import { illo, ILLOS, type IlloId, type IlloLook } from "./illustrations";
import { isCta, isStory, M, rect, sign } from "./recorte";

/**
 * Interferência: retrato em preto e branco e um desenho chapado por cima, que mostra por fora o que se
 * passa por dentro. Cada história tem três momentos: o desenho na pessoa, o desenho saindo da moldura e o
 * desenho sozinho na página. Todo desenho é traço editável, em partes, e muda de cor com a paleta.
 */

const INK = "#16130F";
const COLORS = { main: "accentSoft", soft: "surface", ink: INK, light: "#FFFFFF" } as const;

/* ------------------------------------------------------------------ rosto */

/** Onde fica o rosto em cada recorte, em fração da largura e da altura da imagem. */
type Face = { r: number; l: readonly [number, number]; e: readonly [number, number]; m: readonly [number, number]; chin: number; side: readonly [number, number]; top: number; /** Foto cortada na direita já na altura do rosto: fica encostada na borda. */ flush?: true };
const FACES: Record<string, Face> = {
  encarada: { r: 966 / 1250, l: [0.4, 0.31], e: [0.61, 0.31], m: [0.52, 0.485], chin: 0.58, side: [0.27, 0.75], top: 0 },
  duvida: { r: 874 / 1250, l: [0.4, 0.275], e: [0.62, 0.265], m: [0.52, 0.43], chin: 0.53, side: [0.19, 0.8], top: 0 },
  relogio: { r: 643 / 1100, l: [0.42, 0.17], e: [0.53, 0.17], m: [0.475, 0.245], chin: 0.285, side: [0.31, 0.61], top: 0.01 },
  gargalhada: { r: 1000 / 1142, l: [0.4, 0.3], e: [0.6, 0.275], m: [0.52, 0.46], chin: 0.54, side: [0.2, 0.73], top: 0 },
  estudio: { r: 820 / 1100, l: [0.53, 0.33], e: [0.72, 0.35], m: [0.58, 0.47], chin: 0.55, side: [0.38, 0.9], top: 0.01, flush: true },
  oculos: { r: 763 / 1250, l: [0.39, 0.17], e: [0.55, 0.145], m: [0.48, 0.235], chin: 0.28, side: [0.37, 0.77], top: 0 },
  careta: { r: 841 / 1250, l: [0.23, 0.355], e: [0.46, 0.305], m: [0.43, 0.475], chin: 0.58, side: [0.05, 0.72], top: 0.04 },
  lingua: { r: 906 / 1250, l: [0.47, 0.36], e: [0.69, 0.355], m: [0.6, 0.49], chin: 0.61, side: [0.05, 0.8], top: 0 },
  piscada: { r: 732 / 1250, l: [0.42, 0.265], e: [0.59, 0.26], m: [0.51, 0.41], chin: 0.48, side: [0.1, 0.67], top: 0.04 },
  bico: { r: 908 / 1250, l: [0.37, 0.375], e: [0.63, 0.385], m: [0.47, 0.565], chin: 0.66, side: [0.1, 0.95], top: 0 },
  pug: { r: 933 / 1250, l: [0.25, 0.22], e: [0.61, 0.29], m: [0.37, 0.42], chin: 0.5, side: [0.08, 0.95], top: 0 },
};
/** Foto sem medida: rosto no meio e no alto, como na maioria dos retratos. */
const ANY: Face = { r: 0.8, l: [0.41, 0.28], e: [0.59, 0.28], m: [0.5, 0.42], chin: 0.5, side: [0.27, 0.73], top: 0.06 };
const faceOf = (src: string) => FACES[/recortes\/([\w-]+)\.webp$/.exec(src)?.[1] ?? ""];

/** O rosto já em pontos da página. */
type Spot = { l: [number, number]; e: [number, number]; m: [number, number]; chin: number; left: number; right: number; top: number; cx: number; w: number; cy: number };

/** Retrato que ocupa a largura da caixa (ou mais) e é cortado no pé. Solto, `want` é a altura da cabeça e sobra cor dos lados. `chin` é a altura do queixo na página. */
export function person(c: SlideContent, box: Frame, chin: number, want: number, loose = false): { img: CanvasImageEl; at: Spot } {
  const src = cutSrc(c), known = faceOf(src), f = known ?? ANY;
  const own = !known;
  const scale = own ? box.w : loose ? (want / (f.chin - f.top)) * f.r : Math.max(box.w, want / (f.side[1] - f.side[0]));
  const tall = scale / f.r;
  const mid = (f.side[0] + f.side[1]) / 2;
  // O rosto vai ao meio, mas a foto nunca descobre a lateral da caixa.
  const x = !own && loose ? Math.round(f.flush ? box.x + box.w - scale : box.x + box.w / 2 - mid * scale) : Math.round(Math.min(box.x, Math.max(box.x + box.w - scale, box.x + box.w / 2 - mid * scale)));
  const y = Math.round(own ? box.y : Math.max(chin - f.chin * tall, box.y - (f.top + 0.035) * tall));
  const bottom = box.y + box.h;
  const img = imageEl("image", src, own ? box : { x, y, w: Math.round(scale), h: Math.min(Math.round(tall), Math.round(bottom - y)) }, { tone: "bw", focusY: own ? 30 : 0, focusX: 50 });
  const px = (u: number) => x + u * scale, py = (v: number) => y + v * tall;
  const left = px(f.side[0]), right = px(f.side[1]);
  return { img, at: { l: [px(f.l[0]), py(f.l[1])], e: [px(f.e[0]), py(f.e[1])], m: [px(f.m[0]), py(f.m[1])], chin: py(f.chin), left, right, top: py(f.top), cx: (left + right) / 2, w: right - left, cy: (py(f.top) + py(f.chin)) / 2 } };
}

/* ------------------------------------------------------------------ o desenho de cada história */

type Art = { back: CanvasElement[]; front: CanvasElement[] };
/** Desenho pelo centro. */
const at = (id: IlloId, cx: number, cy: number, w: number, o: IlloLook = {}) => illo(id, { x: cx - w / 2, y: cy - (w * ILLOS[id].tall) / 2, w }, { colors: COLORS, bold: Math.max(0.7, Math.min(1.5, 420 / w)), ...o });
/** Empurra a peça para dentro da página pelos lados e pelo alto, com um respiro. */
const inside = (els: CanvasElement[], gap = 26): CanvasElement[] => {
  const l = Math.min(...els.map(e => e.x)), r = Math.max(...els.map(e => e.x + e.w)), t = Math.min(...els.map(e => e.y));
  const dx = l < gap ? gap - l : r > 1080 - gap ? 1080 - gap - r : 0, dy = Math.max(0, gap - t);
  return els.map(e => ({ ...e, x: e.x + dx, y: e.y + dy }));
};
let seq = 0;
const team = () => `g_${Date.now().toString(36)}${(seq = (seq + 1) % 1e6).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

type Tale = {
  id: string; label: string; hint: string;
  /** Na pessoa. */ on: (f: Spot) => Art;
  /** Na última página, já resolvido. */ end: (f: Spot) => Art;
  /** Saindo da moldura: `b` é o cartão da foto. */ out: (f: Spot, b: Frame) => Art;
  /** Sozinho na página. */ solo: (b: Frame) => CanvasElement[];
};
const none: CanvasElement[] = [];
/** Cabe inteiro na caixa. */
const fit = (id: IlloId, b: Frame, o: IlloLook = {}) => at(id, b.x + b.w / 2, b.y + b.h / 2, Math.min(b.w, b.h / ILLOS[id].tall), o);

const TALES: readonly Tale[] = [
  {
    id: "cobra", label: "Cobra no pescoço", hint: "Uma cobra desenhada aperta o pescoço do retrato e afrouxa ao longo das páginas",
    on: f => {
      const w = f.w * 1.5, g = team(), x = f.cx + f.w * 0.06, y = f.chin - f.w * 0.06;
      return { back: at("laco", x, y, w, { only: [0], groupId: g }), front: at("laco", x, y, w, { only: [1, 2, 3, 4, 5, 6, 7], groupId: g }) };
    },
    end: f => ({ back: none, front: inside(at("borboleta", f.right + f.w * 0.06, f.top + f.w * 0.34, f.w * 0.42, { rotation: 16 })) }),
    out: (f, b) => ({ back: none, front: at("cobra", b.x + b.w - 40, b.y + b.h * 0.6, 330, { rotation: 6 }) }),
    solo: b => fit("cobra", b, { rotation: 0 }),
  },
  {
    id: "zap", label: "Raios nos olhos", hint: "Raios atingem os olhos do retrato e depois viram luz",
    on: f => {
      const w = f.w * 0.98;
      return { back: none, front: [
        ...at("zap", f.l[0] - w * 0.44, f.l[1] - w * 0.17, w * 0.9, { rotation: 20 }),
        ...at("zap", f.e[0] + w * 0.44, f.e[1] - w * 0.17, w * 0.9, { rotation: -20, flipX: true }),
      ] };
    },
    end: f => ({ back: none, front: [...inside(at("brilho", f.left - f.w * 0.1, f.top + f.w * 0.3, f.w * 0.3)), ...inside(at("brilho", f.right + f.w * 0.14, f.top + f.w * 0.62, f.w * 0.2))] }),
    out: (f, b) => ({ back: none, front: [...at("raio", b.x + b.w - 30, b.y + b.h * 0.3, 260, { rotation: 10 }), ...at("raio", b.x + 10, b.y + b.h * 0.72, 170, { rotation: -14 })] }),
    solo: b => fit("raio", b),
  },
  {
    id: "derrete", label: "Relógio derretido", hint: "Um relógio escorre pela cabeça do retrato e volta a ter borda",
    on: f => ({ back: none, front: inside(at("relogio", f.cx - f.w * 0.16, f.top + f.w * 0.3, f.w * 0.98, { rotation: -8 })) }),
    end: f => ({ back: at("sol", f.cx, f.cy, f.w * 2.1), front: none }),
    out: (f, b) => ({ back: none, front: at("relogio", b.x + b.w - 70, b.y + b.h * 0.3, 330, { rotation: 8 }) }),
    solo: b => fit("relogio", b),
  },
  {
    id: "riso", label: "Lágrimas desenhadas", hint: "Lágrimas chapadas escorrem de um retrato que ri",
    on: f => {
      const w = f.w * 0.25;
      return { back: none, front: [...at("lagrima", f.l[0], f.l[1] + w * 1.02, w), ...at("lagrima", f.e[0], f.e[1] + w * 1.02, w, { flipX: true })] };
    },
    end: f => ({ back: none, front: inside(at("coracao", f.right + f.w * 0.14, f.top + f.w * 0.42, f.w * 0.36, { rotation: 10 })) }),
    out: (f, b) => ({ back: none, front: [...at("nuvem", b.x + b.w - 90, b.y + 40, 380), ...at("lagrima", f.l[0], f.l[1] + f.w * 0.24, f.w * 0.22)] }),
    solo: b => { const w = Math.min(b.w * 0.5, (b.h * 0.76) / ILLOS.lagrima.tall); return [...at("lagrima", b.x + b.w / 2, b.y + (w * ILLOS.lagrima.tall) / 2, w), ...at("poca", b.x + b.w / 2, b.y + b.h - 70, b.w * 0.86)]; },
  },
  {
    id: "brilha", label: "Raios de sol", hint: "Raios de sol abrem atrás da cabeça do retrato",
    on: f => ({ back: at("sol", f.cx, f.cy, Math.min(1010, f.w * 2.5)), front: none }),
    end: f => ({ back: at("sol", f.cx, f.cy, Math.min(1010, f.w * 2.5)), front: inside(at("coroa", f.cx + f.w * 0.02, f.top - f.w * 0.08, f.w * 0.56, { rotation: -6, colors: { ...COLORS, main: "surface", soft: "accentSoft" } })) }),
    out: (f, b) => ({ back: none, front: [...at("brilho", b.x + b.w - 20, b.y + 60, 220), ...at("brilho", b.x + 16, b.y + b.h - 90, 140)] }),
    solo: b => { const w = Math.min(b.w, b.h); return [...at("sol", b.x + b.w / 2, b.y + b.h / 2, w), ...at("olho", b.x + b.w / 2, b.y + b.h / 2 - w * 0.02, w * 0.46)]; },
  },
  {
    id: "fumaca", label: "Fumaça na cabeça", hint: "Fumaça em caracol sai da cabeça do retrato e some",
    on: f => ({ back: none, front: inside(at("fumaca", f.cx - f.w * 0.2, f.top - f.w * 0.1, f.w * 0.78, { rotation: -10 })) }),
    end: f => ({ back: none, front: inside(at("flor", f.cx - f.w * 0.3, f.top - f.w * 0.02, f.w * 0.36, { rotation: -14 })) }),
    out: (f, b) => ({ back: none, front: at("fumaca", b.x + b.w - 70, b.y + b.h * 0.22, 320, { rotation: 8 }) }),
    solo: b => fit("fumaca", b),
  },
  {
    id: "recado", label: "Pássaros da fala", hint: "Pássaros saem da boca do retrato e pousam em outro lugar",
    on: f => ({ back: none, front: [
      ...inside(at("passaro", f.m[0] + f.w * 0.34, f.m[1] + f.w * 0.04, f.w * 0.42, { rotation: -8 })),
      ...inside(at("passaro", f.right + f.w * 0.1, f.top + f.w * 0.34, f.w * 0.3, { rotation: -20 })),
      ...inside(at("passaro", f.left + f.w * 0.24, f.top + f.w * 0.1, f.w * 0.36, { flipX: true, rotation: 6 })),
    ] }),
    end: f => ({ back: none, front: [...inside(at("passaro", f.cx - f.w * 0.1, f.top + f.w * 0.1, f.w * 0.5)), ...inside(at("coracao", f.right + f.w * 0.1, f.top + f.w * 0.2, f.w * 0.2, { rotation: 12 }))] }),
    out: (f, b) => ({ back: none, front: [...at("passaro", b.x + b.w - 60, b.y + b.h * 0.24, 330, { rotation: -10 }), ...at("passaro", b.x + 24, b.y + 30, 190, { flipX: true })] }),
    solo: b => [...at("passaro", b.x + b.w * 0.5, b.y + b.h * 0.62, Math.min(b.w * 0.86, b.h)), ...at("passaro", b.x + b.w * 0.82, b.y + b.h * 0.14, Math.min(b.w * 0.3, b.h * 0.34), { rotation: -14 })],
  },
  {
    id: "santo", label: "Tarja e auréola", hint: "Tarja a pincel nos olhos e auréola sobre a cabeça do retrato",
    on: f => ({ back: none, front: [
      ...at("tarja", (f.l[0] + f.e[0]) / 2, (f.l[1] + f.e[1]) / 2, f.w * 1.3, { rotation: -3 }),
      ...inside(at("aureola", f.cx + f.w * 0.04, f.top - f.w * 0.06, f.w * 0.86, { rotation: -6 })),
    ] }),
    end: f => ({ back: none, front: at("oculos", (f.l[0] + f.e[0]) / 2, (f.l[1] + f.e[1]) / 2 + f.w * 0.02, f.w * 0.94, { rotation: -3 }) }),
    out: (f, b) => ({ back: none, front: [...at("aureola", f.cx, f.top - f.w * 0.06, f.w * 0.8, { rotation: -6 }), ...at("estrela", b.x + b.w - 20, b.y + b.h * 0.7, 180, { rotation: 12 })] }),
    solo: b => { const w = Math.min(b.w, b.h * 1.1); return [...at("aureola", b.x + b.w / 2, b.y + b.h * 0.2, w * 0.78), ...at("oculos", b.x + b.w / 2, b.y + b.h * 0.64, w * 0.92)]; },
  },
];

/** Desenho pequeno da lista, na mesma história da foto. */
const MARKS: Record<string, IlloId> = { gargalhada: "coracao", estudio: "flor", piscada: "estrela", lingua: "passaro", oculos: "brilho" };

/* ------------------------------------------------------------------ páginas */

/** A última linha da frase leva a cor da história. */
const hot = (lines: CanvasTextEl[]) => lines.map((l, i) => (lines.length > 1 && i === lines.length - 1 ? { ...l, color: "pop" as const } : l));

/** Retrato sobre a cor da história; a frase na faixa escura do pé. */
function portrait(c: SlideContent, ctx: LayoutCtx, tale: Tale) {
  const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05, cta = isCta(c);
  const band = Math.round(ctx.H * (story ? (cta ? 0.55 : 0.58) : cta ? 0.55 : 0.6));
  const p = person(c, { x: 0, y: 0, w: ctx.W, h: band }, band - (story ? 120 : square ? 20 : 50), story ? 740 : square ? 480 : 610, true);
  const art = c.kind === "cta" ? tale.end(p.at) : tale.on(p.at);
  const y = band + (story ? 76 : square ? 46 : 66), bottom = foot(ctx) + (story ? 0 : 16), w = ctx.W - 2 * M;
  const tail = Boolean(under(c)) || cta;
  const last = closing(c, { x: M, y: bottom, w: w - 40, h: cta ? 250 : 104 }, { up: true, size: 40, color: "contrast", pill: "accentSoft" });
  const t = title(c, { x: M, y, w, h: (tail ? last.top - 36 : bottom) - y }, { max: story ? 128 : 112, lines: 3 });
  // O texto de apoio acompanha a frase quando ela é curta.
  const up = tail ? Math.max(0, last.top - t.end - (cta ? 40 : 44)) : 0;
  return page("primary", [
    rect({ x: 0, y: 0, w: ctx.W, h: band }, "accent", { radius: 0 }), ...art.back, p.img, ...art.front,
    rect({ x: 0, y: band, w: ctx.W, h: ctx.H - band }, "primary", { radius: 0 }),
    ...hot(t.lines), ...last.els.map(el => ({ ...el, y: Math.round(el.y - up) })), ...sign(ctx),
  ]);
}

/** Meio rosto: a foto entra pela lateral, cortada no meio pela borda da página. */
function half(c: SlideContent, ctx: LayoutCtx) {
  const story = isStory(ctx), x = 612, top = head(ctx), bottom = foot(ctx), w = x - M - 44;
  const src = cutSrc(c), f = faceOf(src);
  // O meio do rosto cai na borda da página; a foto desce até o pé.
  const face = story ? 700 : 640, scale = f ? face / (f.side[1] - f.side[0]) : 0, tall = f ? scale / f.r : 0;
  const box = f ? { x: Math.round(ctx.W - scale * (f.side[0] + f.side[1]) / 2), y: 0, w: Math.round(scale), h: Math.round(tall) } : { x, y: 0, w: ctx.W - x, h: ctx.H };
  if (f) box.y = Math.round(Math.max(ctx.H - tall, Math.min(ctx.H * 0.3, ctx.H * 0.56 - (tall * (f.top + f.chin)) / 2)));
  const t = title(c, { x: M, y: top, w, h: (bottom - top) * 0.4 }, { max: story ? 104 : 90, lines: 5 });
  const last = closing(c, { x: M, y: t.end + 44, w, h: bottom - t.end - 44 }, { size: 42, pill: "accentSoft" });
  return page("background", [
    rect({ x, y: 0, w: ctx.W - x, h: ctx.H }, "accent", { radius: 0 }),
    imageEl("image", src, box, { tone: "bw", focusY: 0 }),
    ...t.lines, ...last.els, ...sign(ctx).slice(0, 1),
  ]);
}

/** Foto num cartão de cor; a cabeça e o desenho saem da moldura. */
function framed(c: SlideContent, ctx: LayoutCtx, tale: Tale) {
  const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05;
  const top = head(ctx), bottom = foot(ctx);
  const left = Number(nth(c)) % 2 === 1;
  const w = square ? 560 : 700, x = left ? M : ctx.W - M - w;
  const h = Math.round((bottom - top) * (story ? 0.54 : square ? 0.46 : 0.6));
  const lift = square ? 40 : 76;
  const card = { x, y: top + lift, w, h: h - lift };
  const p = person(c, card, top + h * 0.8, w * 0.46);
  const img = { ...p.img, y: Math.max(top - 20, p.img.y) };
  img.h = card.y + card.h - img.y;
  const dy = img.y - p.img.y;
  const f: Spot = { ...p.at, l: [p.at.l[0], p.at.l[1] + dy], e: [p.at.e[0], p.at.e[1] + dy], m: [p.at.m[0], p.at.m[1] + dy], top: p.at.top + dy, chin: p.at.chin + dy, cy: p.at.cy + dy };
  // A foto mais larga que o cartão é cortada nas laterais dele.
  if (img.w > w) { const over = (x - img.x) / (img.w - w); Object.assign(img, { x, w, focusX: Math.round(over * 100), zoom: undefined }); }
  const art = tale.out(f, card);
  const y = top + h + (square ? 40 : 58);
  const t = title(c, { x: M, y, w: ctx.W - 2 * M, h: (bottom - y) * 0.5 }, { max: story ? 116 : 104, lines: 2 });
  const last = closing(c, { x: M, y: t.end + 34, w: ctx.W - 2 * M - 40, h: bottom + 10 - t.end - 34 }, { size: story ? 46 : 41, pill: "accentSoft" });
  return page("background", [rect(card, "accent", { radius: 0 }), ...art.back, img, ...art.front, ...t.lines, ...last.els, ...sign(ctx)]);
}

/** O desenho sozinho, enorme, sobre a cor da história. */
function alone(c: SlideContent, ctx: LayoutCtx, tale: Tale) {
  const top = head(ctx), bottom = foot(ctx), w = ctx.W - 2 * M;
  const t = title(c, { x: M, y: top, w, h: (bottom - top) * 0.26 }, { max: 122, lines: 3 });
  const last = closing(c, { x: M, y: t.end + 40, w: w - 60, h: 200 }, { size: 42, pill: "accentSoft" });
  const y = last.end + 50;
  return page("accent", [...tale.solo({ x: M + 40, y, w: w - 80, h: bottom + 6 - y }), ...t.lines, ...last.els, ...sign(ctx)]);
}

/** Função (e não constante) porque `canvas.ts` e este arquivo se importam mutuamente. */
export function interfLayouts(): LayoutDef[] {
  return [
    ...TALES.map((t): LayoutDef => ({ id: `itf-${t.id}`, family: "interf", label: t.label, hint: t.hint, kinds: ["cover", "cta", "quote", "image"], build: (c, ctx) => portrait(c, ctx, t) })),
    ...TALES.map((t): LayoutDef => ({ id: `itf-${t.id}-sai`, family: "interf", label: `${t.label}: saindo`, hint: `Foto num cartão e o desenho escapando da moldura. ${t.hint}`, kinds: ["step", "image", "free"], build: (c, ctx) => framed(c, ctx, t) })),
    ...TALES.map((t): LayoutDef => ({ id: `itf-${t.id}-so`, family: "interf", label: `${t.label}: só o desenho`, hint: "O desenho sozinho, enorme, sobre a cor da página", kinds: ["step", "quote", "free"], build: (c, ctx) => alone(c, ctx, t) })),
    {
      id: "itf-meio", family: "interf", label: "Meio rosto", hint: "O retrato entra pela lateral, cortado ao meio pela borda da página", kinds: ["step", "quote", "image", "free"],
      build: (c, ctx) => half(c, ctx),
    },
    {
      id: "itf-faixa", family: "interf", label: "Frase na tarja", hint: "A frase escrita numa tarja que cobre os olhos do retrato", kinds: ["quote", "cover"],
      build: (c, ctx) => {
        const story = isStory(ctx);
        const p = person(c, { x: 0, y: 0, w: ctx.W, h: ctx.H }, ctx.H * (story ? 0.66 : 0.74), 640);
        const eye = (p.at.l[1] + p.at.e[1]) / 2;
        const probe = title(c, { x: M, y: 0, w: ctx.W - 2 * M, h: 210 }, { max: 108, lines: 2, align: "center" });
        const h = probe.end + 104, y = Math.round(eye - h / 2);
        const lines = probe.lines.map(l => ({ ...l, y: l.y + y + 52, color: "#FFFFFF" as const }));
        const s = under(c);
        const low = s ? read(c, s.role, s.text, { x: M, y: 0, w: 620, h: 130 }, { size: 38, weight: 600, fill: "accentSoft", variant: "highlight" }) : null;
        return page("accent", [p.img, rect({ x: -20, y, w: ctx.W + 40, h }, INK, { radius: 0 }), rect({ x: 0, y: ctx.H - (story ? 300 : 158), w: ctx.W, h: story ? 300 : 158 }, INK, { radius: 0 }), ...lines, ...(low ? [{ ...low, y: foot(ctx) - low.h - 30 }] : []), ...sign(ctx, { color: "#FFFFFF" })]);
      },
    },
    {
      id: "itf-lista", family: "interf", label: "Lista com raios", hint: "Itens com um desenho pequeno na frente de cada um", kinds: ["checklist", "free", "before_after"],
      build: (c, ctx) => {
        const top = head(ctx), bottom = foot(ctx), w = ctx.W - 2 * M;
        const rows = rowsOf(c, 5), mark = MARKS[/recortes\/([\w-]+)\.webp$/.exec(cutSrc(c))?.[1] ?? ""] ?? "raio";
        const t = title(c, { x: M, y: top, w: w - 60, h: (bottom - top) * 0.24 }, { max: 100, lines: 3 });
        const note = c.note ? read(c, "note", c.note, { x: M, y: 0, w, h: 90 }, { size: 34 }) : null;
        const from = t.end + 50, to = bottom - (note ? note.h + 56 : 0), row = Math.min(isStory(ctx) ? 220 : 190, (to - from) / Math.max(1, rows.length));
        return page("background", [
          rect({ x: 0, y: from - 14, w: ctx.W, h: row * rows.length + 28 }, "accent", { radius: 0 }), ...t.lines,
          ...rows.flatMap((r, i): CanvasElement[] => {
            const y = from + i * row, size = Math.min(84, row * 0.62);
            const text = r.label ? `${r.label.text}: ${r.text}` : r.text;
            const el = read(c, r.role, text, { x: M + 130, y: 0, w: w - 130, h: row - 14 }, { size: 44, weight: 500, part: r.part });
            return [...(i ? [rect({ x: M + 130, y: Math.round(y), w: w - 130, h: 3 }, "contrast", { radius: 0, opacity: 0.22 })] : []), ...at(mark, M + 46, y + row / 2, size, { rotation: i % 2 ? 12 : -4, bold: 2.2 }), { ...el, y: Math.round(y + (row - el.h) / 2) }];
          }),
          ...(note ? [{ ...note, y: bottom - note.h }] : []), ...sign(ctx),
        ]);
      },
    },
    {
      id: "itf-dupla", family: "interf", label: "Dois estados", hint: "O mesmo rosto com nuvem de um lado e sol do outro", kinds: ["before_after", "checklist"],
      build: (c, ctx) => {
        const story = isStory(ctx), square = ctx.H <= ctx.W * 1.05, top = head(ctx), bottom = foot(ctx);
        const t = title(c, { x: M, y: top, w: ctx.W - 2 * M, h: 180 }, { max: 92, lines: 2 });
        const half = ctx.W / 2, from = t.end + 50, pic = Math.round((ctx.H - from) * (story ? 0.54 : square ? 0.44 : 0.54));
        const rows = rowsOf(c, 2);
        const els: CanvasElement[] = [];
        rows.forEach((r, i) => {
          const x = i * half, card = { x, y: from, w: half, h: pic };
          const p = person(c, card, from + pic * 0.9, pic * 0.72, true);
          let img = p.img;
          if (img.w > half) img = { ...img, x, w: half, focusX: Math.round(((x - img.x) / (img.w - half)) * 100) };
          els.push(rect({ x, y: from, w: half, h: ctx.H - from }, i ? "accent" : "surface", { radius: 0 }));
          els.push(...(i ? at("sol", p.at.cx, p.at.cy, Math.min(half * 0.98, p.at.w * 2.1)) : []), img, ...(i ? [] : at("nuvem", x + half * 0.5, from + 24 + half * 0.52 * ILLOS.nuvem.tall * 0.5, half * 0.52)),
            rect({ x, y: from + pic, w: half, h: ctx.H - from - pic }, i ? "accent" : "surface", { radius: 0 }));
          const y = from + pic + 34, lead = i ? 40 : M, w = half - lead - (i ? M : 40);
          const label = r.label ? read(c, r.label.role, r.label.text, { x: x + lead, y, w }, { size: 46, weight: 800 }) : null;
          if (label) els.push(label);
          els.push(read(c, r.role, r.text, { x: x + lead, y: label ? y + label.h + 6 : y, w, h: bottom - y - (label?.h ?? 0) }, { size: 40, part: r.part }));
        });
        return page("background", [...els, ...t.lines, ...sign(ctx)]);
      },
    },
  ];
}
