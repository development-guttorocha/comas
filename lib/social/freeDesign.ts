import {
  CANVAS_MARGIN, CANVAS_PALETTES, CANVAS_SIZE, contrastRatio, DEFAULT_PALETTE_ID, iconEl, imageEl, measureTextHeight, shapeEl, stripMarks, textEl, uid,
  type CanvasColor, type CanvasElement, type CanvasFont, type CanvasImageEl, type CanvasRole, type CanvasShapeEl, type CanvasSlide, type CanvasTextEl, type ContentKey, type SlideContent,
} from "./canvas";
import { measuredWidth } from "./fontMetrics";
import { OBJECT_LIBRARY } from "./objectLibrary";
import { studioResourceUrl } from "./resources";
import type { StudioAspect } from "./studioTypes";
import { VECTOR_ICONS } from "./vectorCatalog";
import { canvasFontFor, FALLBACK_WEB_FONTS, nearestWeight, webFontWeights } from "./webFonts";

/**
 * Página desenhada pela IA, fora dos modelos. A IA devolve camadas em JSON; aqui elas viram elementos
 * comuns do editor, conferidas uma a uma: o que não existe sai, o texto cabe onde foi posto e se lê.
 * Serve ao post com desenho novo (`newDesign.ts`) e ao post importado de uma imagem (`importPost.ts`).
 */

/** Largura média da letra, em corpos, no peso forte: [minúsculas, maiúsculas]. Medida no navegador em 29/dez/2026. */
const FONT_EM: Record<string, readonly [number, number]> = {"Roboto":[0.48,0.57],"Open Sans":[0.53,0.6],"Montserrat":[0.56,0.66],"Poppins":[0.55,0.6],"Inter":[0.52,0.61],"Lato":[0.47,0.59],"Raleway":[0.51,0.59],"Nunito":[0.49,0.61],"Work Sans":[0.53,0.61],"Rubik":[0.52,0.6],"Space Grotesk":[0.51,0.56],"Syne":[0.59,0.72],"Manrope":[0.51,0.58],"Outfit":[0.49,0.6],"Bricolage Grotesque":[0.52,0.6],"Oswald":[0.43,0.49],"Bebas Neue":[0.35,0.35],"Playfair Display":[0.49,0.61],"Merriweather":[0.52,0.62],"Lora":[0.51,0.61],"EB Garamond":[0.44,0.61],"Cormorant Garamond":[0.42,0.58],"DM Serif Display":[0.47,0.54],"Libre Baskerville":[0.56,0.73],"Instrument Serif":[0.36,0.43],"Abril Fatface":[0.48,0.59],"Alfa Slab One":[0.57,0.7],"Lobster":[0.41,0.53],"Righteous":[0.5,0.58],"Bungee":[0.63,0.63],"Rubik Mono One":[0.85,0.85],"Bowlby One":[0.67,0.69],"Shrikhand":[0.56,0.63],"Monoton":[0.67,0.7],"Fredoka":[0.48,0.57],"Pacifico":[0.43,0.71],"Dancing Script":[0.38,0.55],"Satisfy":[0.4,0.51],"Sacramento":[0.32,0.81],"Kaushan Script":[0.41,0.59],"Permanent Marker":[0.53,0.62],"Shadows Into Light":[0.4,0.47],"Indie Flower":[0.46,0.53],"Amatic SC":[0.3,0.3],"Gloria Hallelujah":[0.53,0.62],"Homemade Apple":[0.58,0.69],"Yellowtail":[0.35,0.57],"IBM Plex Mono":[0.6,0.6],"JetBrains Mono":[0.6,0.6],"Courier Prime":[0.6,0.6],"VT323":[0.4,0.4],"Special Elite":[0.53,0.55]};

export const FREE_SHAPES = ["rect", "circle", "line", "arrow", "dashed", "tape", "underline", "burst", "badge-star", "asterisk-bold", "scribble", "squiggle", "zigzag", "sparkle", "crown", "bolt", "hatch", "torn", "blob", "ticket", "receipt", "arches", "sunrays", "checker", "quote-mark"] as const satisfies ReadonlyArray<CanvasShapeEl["shape"]>;
export const FREE_TEXT_STYLES = ["plain", "pill", "tarja", "note", "card", "highlight", "label", "bubble"] as const;
export const FREE_FONTS = FALLBACK_WEB_FONTS.map(f => f.family);
/** Objetos da biblioteca que a IA pode usar. As letras soltas ficam de fora. */
export const FREE_OBJECTS = OBJECT_LIBRARY.filter(o => o.kind === "image" && o.asset.category !== "letras");

/** Uma imagem que a página pede e ainda precisa ser criada. */
export type ImageWish = { elementId: string; prompt: string; cutout: boolean; ratio: number };
export type FreePage = { slide: CanvasSlide; wishes: ImageWish[] };
export type FreeOptions = {
  aspect: StudioAspect;
  /** Unidade das medidas recebidas: pixels da página ou milésimos da largura e da altura. */
  units?: "px" | "mil";
  /** Cópia de um post pronto: respeita cores, margens e tamanhos do original em vez de corrigi-los. */
  exact?: boolean;
};

type Raw = Record<string, unknown>;
type Box = { x: number; y: number; w: number; h: number };
const MAX_ELEMENTS = 60;
const INK = "#120E1A";

const num = (v: unknown, fallback: number, min: number, max: number) => {
  const n = typeof v === "string" ? parseFloat(v) : v;
  return Math.min(max, Math.max(min, typeof n === "number" && Number.isFinite(n) ? n : fallback));
};
const hex = (v: unknown): CanvasColor | undefined => {
  if (typeof v !== "string") return undefined;
  const short = /^#([\da-f])([\da-f])([\da-f])$/i.exec(v.trim());
  if (short) return `#${short.slice(1).map(c => c + c).join("")}`.toUpperCase() as CanvasColor;
  return /^#[\da-f]{6}/i.test(v.trim()) ? (v.trim().slice(0, 7).toUpperCase() as CanvasColor) : undefined;
};
/** Chaves e barras são comandos do editor (`{{perfil}}`, `{fonte|texto}`): fora do texto que veio da IA. */
const cleanText = (v: unknown) => (typeof v === "string" ? v.replace(/\\n/g, "\n").replace(/[{}|]/g, "").replace(/[ \t]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 900) : "");

function fontOf(raw: unknown): { family: string; font: CanvasFont; styles: string } {
  const wanted = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  const found = FALLBACK_WEB_FONTS.find(f => f.family.toLowerCase() === wanted) ?? FALLBACK_WEB_FONTS.find(f => wanted && wanted.startsWith(f.family.toLowerCase())) ?? FALLBACK_WEB_FONTS.find(f => f.family === "Inter")!;
  const narrow = (FONT_EM[found.family]?.[0] ?? 0.5) <= 0.43 && found.category !== "handwriting" && found.category !== "serif";
  return { family: found.family, font: narrow ? "condensed" : canvasFontFor(found.category), styles: found.styles };
}

/** Largura da linha em corpos, pela tabela exata da fonte ou pela média dela. */
export function lineEm(family: string, weight: number, italic: boolean, line: string, upper: boolean, tracking = 0): number {
  const shown = upper ? stripMarks(line).toUpperCase() : stripMarks(line);
  const exact = measuredWidth(family, weight, italic, shown, tracking);
  if (exact !== null) return exact;
  const caps = shown === shown.toUpperCase();
  return shown.length * ((FONT_EM[family]?.[caps ? 1 : 0] ?? 0.55) + 0.02 + tracking);
}

/** Quebra a frase em linhas que cabem na largura. Um grifo que atravessa a quebra é fechado e reaberto. */
export function breakLines(text: string, fits: (line: string) => boolean): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let current = "";
    for (const word of paragraph.split(" ").filter(Boolean)) {
      const next = current ? `${current} ${word}` : word;
      if (current && !fits(next)) { lines.push(current); current = word; } else current = next;
    }
    if (current) lines.push(current);
  }
  let open = false;
  return lines.map(line => {
    const starts = open;
    if ((line.match(/==/g)?.length ?? 0) % 2) open = !open;
    return `${starts ? "==" : ""}${line}${open ? "==" : ""}`;
  });
}

/** Encolhe o texto até caber na largura e na altura livres e acerta a caixa. */
function fitText(el: CanvasTextEl, room: number, minSize: number, fixed = false): CanvasTextEl {
  const headline = el.variant === "plain" && !el.list && (fixed || el.size >= 52 || !/\s/.test(el.text) || stripMarks(el.text).length <= 28);
  const lineHeight = el.lineHeight ?? 1.2;
  const em = (line: string) => lineEm(el.webFont!, el.weight, Boolean(el.italic), line, Boolean(el.upper), el.letterSpacing ?? 0);
  for (let size = el.size; ; size = Math.max(minSize, Math.floor(size * 0.95))) {
    const last = size <= minSize;
    if (headline) {
      const lines = breakLines(el.text, line => em(line) * size <= el.w);
      const h = Math.ceil(lines.length * size * lineHeight + 6);
      if (last || (h <= room && lines.every(l => em(l) * size <= el.w * 1.01))) return { ...el, text: lines.join("\n"), size, h, measured: "lines" };
    } else {
      // O editor calcula a quebra com letra um pouco mais larga: a mesma folga aqui evita que ele encolha o texto.
      const h = measureTextHeight(el.text, { w: el.w * 0.92, size, font: el.font, lineHeight, variant: el.variant, upper: el.upper, list: el.list, letterSpacing: el.letterSpacing });
      if (last || h <= room) return { ...el, size, h };
    }
  }
}

const inside = (b: Box, x: number, y: number) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
const solid = (el: CanvasElement): el is CanvasShapeEl => el.type === "shape" && (el.shape === "rect" || el.shape === "circle") && (el.opacity ?? 1) >= 0.85 && el.fill !== "transparent";
const isPhoto = (el: CanvasElement): el is CanvasImageEl & { fit?: undefined } => el.type === "image" && el.fit !== "contain";

/** O que está atrás do ponto: a cor chapada ou a foto mais alta na pilha. */
function behindAt(under: CanvasElement[], x: number, y: number, background: string): { color: string; photo?: CanvasImageEl } {
  for (const el of [...under].reverse()) {
    if (!inside(el, x, y)) continue;
    if (solid(el)) return { color: el.fill };
    if (isPhoto(el)) return { color: INK, photo: el };
  }
  return { color: background };
}

const SPARE_ROLES: ContentKey[] = ["subtitle", "note", "quote"];

/** Dá a cada texto um papel próprio, para o roteiro, a reescrita e a troca de modelo saberem o que ele é. */
function assignRoles(elements: CanvasElement[]): { elements: CanvasElement[]; content: SlideContent } {
  const content: SlideContent = { kind: "free" };
  const roles = new Map<string, { role: CanvasRole; part?: number }>();
  const texts = elements.filter((e): e is CanvasTextEl => e.type === "text" && e.role !== "chrome");
  const title = texts.reduce<CanvasTextEl | undefined>((a, b) => (!a || b.size * Math.min(30, b.text.length) ** 0.25 > a.size * Math.min(30, a.text.length) ** 0.25 ? b : a), undefined);
  if (title) roles.set(title.id, { role: "title" });
  const rest = texts.filter(t => t !== title);
  const small = (t: CanvasTextEl) => stripMarks(t.text).length <= 32;
  const top = title && rest.filter(t => small(t) && t.y < title.y).sort((a, b) => a.y - b.y)[0];
  if (top) roles.set(top.id, { role: "eyebrow" });
  const bottom = title && rest.filter(t => t !== top && small(t) && t.y > title.y && (t.variant !== "plain" || t.y > title.y + title.h * 2)).sort((a, b) => b.y - a.y)[0];
  if (bottom) roles.set(bottom.id, { role: "cta" });
  const long = rest.filter(t => t !== top && t !== bottom);
  // Vários textos parecidos são uma lista; poucos, corpo e apoio.
  if (long.length > 4) long.sort((a, b) => a.y - b.y || a.x - b.x).forEach((t, part) => roles.set(t.id, { role: "items", part }));
  else [...long].sort((a, b) => b.text.length - a.text.length).forEach((t, i) => roles.set(t.id, { role: i ? SPARE_ROLES[i - 1]! : "body" }));
  const photo = elements.filter(isPhoto).sort((a, b) => b.w * b.h - a.w * a.h)[0];
  const made = elements.map(el => {
    if (el.role === "chrome") return el;
    const own = roles.get(el.id);
    if (own) return { ...el, ...own };
    return { ...el, role: el === photo ? ("image" as const) : ("decor" as const) };
  });
  for (const [id, { role }] of roles) {
    if (role === "items") continue;
    content[role as ContentKey] = texts.find(t => t.id === id)!.text;
  }
  const items = made.filter((e): e is CanvasTextEl => e.type === "text" && e.role === "items").sort((a, b) => a.part! - b.part!);
  if (items.length) content.items = items.map(t => t.text.replace(/\n/g, " ")).join("\n");
  if (photo?.src) content.image = photo.src;
  return { elements: made, content };
}

/** Transforma uma página em JSON, vinda da IA, numa página do editor. */
export function compileFreePage(raw: unknown, opts: FreeOptions): FreePage {
  const page = (raw && typeof raw === "object" ? raw : {}) as Raw;
  const { width: W, height: H } = CANVAS_SIZE[opts.aspect];
  const kx = opts.units === "mil" ? W / 1000 : 1;
  const ky = opts.units === "mil" ? H / 1000 : 1;
  const background = hex(page.background) ?? "#FFFFFF";
  const list = (Array.isArray(page.elements) ? page.elements : []).filter((e): e is Raw => Boolean(e && typeof e === "object")).slice(0, MAX_ELEMENTS);
  const wishes: ImageWish[] = [];
  const made: CanvasElement[] = [];
  const wanted = new Map<string, number>();

  for (const e of list) {
    const box: Box = { x: num(e.x, 0, -1000, 3000) * kx, y: num(e.y, 0, -1000, 3000) * ky, w: num(e.w, 300, 1, 3000) * kx, h: num(e.h, 100, 1, 3000) * ky };
    if (box.x >= W || box.y >= H || box.x + box.w <= 0 || box.y + box.h <= 0) continue;
    const rotation = Math.round(num(e.rotation, 0, -180, 180));
    const opacity = num(e.opacity, 1, 0.05, 1);

    if (e.type === "text") {
      const text = cleanText(e.text);
      if (!text) continue;
      const variant = FREE_TEXT_STYLES.find(v => v === e.style) ?? "plain";
      const { family, font, styles } = fontOf(e.font);
      const paper = variant === "plain" ? undefined : hex(e.fill) ?? "#FFFFFF";
      const margin = opts.exact ? 0 : CANVAS_MARGIN;
      if (!rotation) {
        const right = Math.min(W - margin, box.x + box.w);
        box.x = Math.max(margin, Math.min(box.x, W - margin - 80));
        box.w = Math.max(80, right - box.x);
        box.y = Math.max(margin, Math.min(box.y, H - margin - 24));
      }
      const el = textEl("body", text, box, {
        font, webFont: family, webFontStyles: styles,
        size: Math.round(num(e.size, 40, opts.exact ? 12 : 24, 520) * (opts.units === "mil" ? ky : 1)),
        weight: nearestWeight(webFontWeights(styles), Math.round(num(e.weight, 400, 100, 900) / 100) * 100),
        color: hex(e.color) ?? "contrast",
        align: e.align === "center" || e.align === "right" ? e.align : "left",
        lineHeight: num(e.lineHeight, 1.2, 0.8, 1.8),
        variant,
        ...(paper ? { fill: paper } : {}),
        ...(variant === "pill" || variant === "tarja" || variant === "label" ? { hug: true } : {}),
        ...(e.italic === true && /\di/.test(styles) ? { italic: true } : {}),
        ...(e.upper === true ? { upper: true } : {}),
        ...(e.letterSpacing !== undefined ? { letterSpacing: num(e.letterSpacing, 0, -0.08, 0.4) } : {}),
        ...(hex(e.markColor) ? { markColor: hex(e.markColor) } : {}),
        ...(e.list === "check" || e.list === "dot" || e.list === "number" ? { list: e.list } : {}),
      });
      wanted.set(el.id, box.h);
      made.push({ ...el, rotation });
    } else if (e.type === "shape") {
      const shape = FREE_SHAPES.find(s => s === e.shape) ?? "rect";
      const fill = hex(e.fill) ?? (e.fill === "transparent" || e.borderColor ? "transparent" : undefined);
      if (!fill || (fill === "transparent" && !hex(e.borderColor))) continue;
      made.push({
        ...shapeEl("decor", shape, box, fill, {
          ...(e.radius !== undefined ? { radius: Math.round(num(e.radius, 0, 0, 1000) * kx) } : {}),
          ...(opacity < 1 ? { opacity } : {}),
          ...(e.borderWidth || hex(e.borderColor) ? { borderWidth: num(e.borderWidth, 4, 1, 60), ...(hex(e.borderColor) ? { borderColor: hex(e.borderColor) } : {}) } : {}),
          ...(e.shadow === "soft" || e.shadow === "hard" ? { shadow: e.shadow } : {}),
        }),
        rotation,
      });
    } else if (e.type === "image") {
      const src = typeof e.src === "string" ? e.src : "";
      const prompt = cleanText(e.prompt);
      const cutout = e.cutout === true;
      if (!src && !prompt) continue;
      const el = imageEl("image", src, box, {
        ...(cutout ? { fit: "contain" as const } : {}),
        ...(e.radius ? { radius: Math.round(num(e.radius, 0, 0, 1000) * kx) } : {}),
        ...(e.overlay ? { overlay: num(e.overlay, 0, 0, 0.9) } : {}),
        ...(e.tone === "bw" ? { tone: "bw" as const } : {}),
        ...(opacity < 1 ? { opacity } : {}),
      });
      if (!src) wishes.push({ elementId: el.id, prompt, cutout, ratio: box.w / box.h });
      made.push({ ...el, rotation });
    } else if (e.type === "object") {
      const object = FREE_OBJECTS.find(o => o.id === e.id) ?? FREE_OBJECTS.find(o => o.id.endsWith(`/${String(e.id)}`));
      if (object?.kind !== "image") continue;
      const k = Math.min(box.w / object.asset.width, box.h / object.asset.height);
      const w = object.asset.width * k;
      const h = object.asset.height * k;
      made.push({ ...imageEl("decor", studioResourceUrl(object.asset), { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h }, { fit: "contain", ...(e.flip === true ? { flipX: true } : {}) }), rotation });
    } else if (e.type === "icon") {
      const icon = VECTOR_ICONS.find(i => i.id === e.id || i.id === `ico-${String(e.id)}`);
      if (!icon) continue;
      const side = Math.min(box.w, box.h);
      made.push({ ...iconEl("decor", icon.id, icon.paths, { x: box.x + (box.w - side) / 2, y: box.y + (box.h - side) / 2, w: side, h: side }, { color: hex(e.color) ?? "contrast", viewBox: icon.viewBox, strokeWidth: icon.strokeWidth, fillMode: icon.fillMode }), rotation });
    }
  }

  // Textos: cada um cabe até o próximo texto, a borda do painel ou o fim da página.
  const texts = made.filter((el): el is CanvasTextEl => el.type === "text");
  const fitted = made.map((el, i): CanvasElement => {
    if (el.type !== "text") return el;
    const cx = el.x + el.w / 2;
    const probe = el.y + Math.min(el.h, el.size) / 2;
    const under = made.slice(0, i);
    const limits = [H - (opts.exact ? 0 : CANVAS_MARGIN)];
    const panel = [...under].reverse().find(p => solid(p) && !p.rotation && inside(p, cx, probe));
    if (panel) limits.push(panel.y + panel.h - (opts.exact ? 0 : 16));
    for (const other of texts) {
      const beside = other.x >= el.x + el.w || other.x + other.w <= el.x;
      if (other !== el && !beside && !other.rotation && other.y > el.y + el.size * 0.7) limits.push(other.y - (opts.exact ? 0 : 10));
    }
    const room = el.rotation ? wanted.get(el.id)! * 1.3 : Math.min(...limits) - el.y;
    let next = fitText(el, Math.max(room, el.size * 0.9), opts.exact ? Math.max(10, Math.round(el.size * 0.7)) : Math.min(el.size, 24), opts.exact);
    // Em cópia, a letra acompanha a altura que o texto ocupava no original.
    if (opts.exact && next.measured === "lines" && next.h > wanted.get(el.id)! * 1.25) next = fitText(el, wanted.get(el.id)! * 1.12, 10, true);
    if (panel && next.y + next.h > panel.y + panel.h && !opts.exact) next = { ...next, y: Math.max(panel.y + 8, Math.round(panel.y + panel.h - next.h - 8)) };
    if (!opts.exact && next.variant === "plain") {
      const behind = behindAt(under, cx, next.y + next.h / 2, background);
      if (behind.photo) behind.photo.overlay = Math.max(behind.photo.overlay ?? 0, 0.42);
      const color = next.color === "contrast" ? undefined : next.color;
      if (!color || contrastRatio(color, behind.color) < (next.size >= 40 ? 3 : 4.5)) next = { ...next, color: contrastRatio("#FFFFFF", behind.color) >= contrastRatio(INK, behind.color) ? "#FFFFFF" : INK };
    } else if (!opts.exact && next.fill && next.color !== "contrast" && contrastRatio(next.color, next.fill) < 4.5) next = { ...next, color: "contrast" };
    return next;
  });

  if (!opts.exact) {
    // Objeto por cima de título grande é recurso de desenho; por cima de texto de leitura é defeito.
    const covered = (t: CanvasElement, over: CanvasElement) => over.type === "image" && over.x < t.x + t.w && over.x + over.w > t.x && over.y < t.y + t.h && over.y + over.h > t.y;
    const reading = fitted.filter(el => el.type === "text" && el.size < 80);
    for (const [i, el] of fitted.entries()) {
      if (el.type !== "image" || isPhoto(el)) continue;
      const hit = reading.find(t => covered(t, el));
      if (!hit) continue;
      // Encolhe na direção oposta ao texto até desencostar; se não der, o texto vai para a frente.
      for (let k = 0.95; k >= 0.55; k -= 0.05) {
        const w = Math.round(el.w * k), h = Math.round(el.h * k);
        const small = { ...el, w, h, x: el.x + el.w / 2 > hit.x + hit.w / 2 ? el.x + el.w - w : el.x, y: el.y + el.h / 2 > hit.y + hit.h / 2 ? el.y + el.h - h : el.y };
        if (!reading.some(t => covered(t, small))) { fitted[i] = small; break; }
      }
    }
    for (const t of texts) {
      const at = fitted.findIndex(el => el.id === t.id);
      const el = fitted[at] as CanvasTextEl;
      const top = fitted.findLastIndex(over => covered(el, over));
      if (el.size < 80 && top > at) { fitted.splice(at, 1); fitted.splice(top, 0, el); }
    }
    const y = H - (opts.aspect === "story" ? 206 : 88);
    const free = !fitted.some(el => el.type === "text" && el.y + el.h > y - 6 && el.y < y + 44);
    const signature = [textEl("chrome", "{{handle}}", { x: 72, y, w: 460, h: 40 }, { size: 24, weight: 600, color: "contrast", lineHeight: 1 }), textEl("chrome", "{{counter}}", { x: W - 292, y, w: 220, h: 40 }, { size: 24, weight: 700, color: "contrast", align: "right", lineHeight: 1 })];
    // Em cima de um objeto a assinatura não se lê: ali ela não entra.
    if (free) fitted.push(...signature.filter(mark => !fitted.some(el => covered(mark, el) && !isPhoto(el))));
  }
  const { elements, content } = assignRoles(fitted);
  return { slide: { id: uid("slide"), layoutId: "free", background, texture: "none", content, elements }, wishes };
}

/** Põe a imagem criada no lugar pedido. O recorte que não saiu some; a foto que não saiu deixa a moldura para a pessoa preencher. */
export function fulfillWish(slide: CanvasSlide, wish: ImageWish, url: string | null, opaque = false): CanvasSlide {
  const elements = slide.elements.flatMap((el): CanvasElement[] => {
    if (el.id !== wish.elementId || el.type !== "image") return [el];
    if (!url) return wish.cutout ? [] : [el];
    if (!wish.cutout || !opaque) return [{ ...el, src: url }];
    // Veio com fundo: vira foto em moldura, e não um retângulo solto com jeito de erro.
    const { fit: _fit, ...rest } = el;
    void _fit;
    return [{ ...rest, src: url, radius: 24 }];
  });
  const photo = elements.find(el => el.role === "image");
  return { ...slide, elements, content: { ...slide.content, ...(photo?.type === "image" && photo.src ? { image: photo.src } : {}) } };
}

const channels = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const apart = (a: string, b: string) => Math.hypot(...channels(a).map((v, i) => v - channels(b)[i]!));

/** A paleta da casa mais próxima das cores desenhadas: é dela que saem os marcadores de lista e o que a pessoa acrescentar. */
export function closestPaletteId(slides: CanvasSlide[]): string {
  const used = new Map<string, number>();
  const count = (color: unknown, area: number) => { const c = hex(color); if (c) used.set(c, (used.get(c) ?? 0) + area); };
  for (const s of slides) {
    count(s.background, 3);
    for (const el of s.elements) count(el.type === "text" ? el.color : el.type === "shape" ? el.fill : undefined, 1);
  }
  const colors = [...used];
  if (!colors.length) return DEFAULT_PALETTE_ID;
  const miss = (wanted: string) => Math.min(...colors.map(([c]) => apart(c, wanted)));
  return CANVAS_PALETTES.reduce((best, p) => {
    const score = miss(p.palette.accent) * 2 + miss(p.palette.primary) + miss(p.palette.background);
    return score < best.score ? { id: p.id, score } : best;
  }, { id: DEFAULT_PALETTE_ID, score: Infinity }).id;
}
