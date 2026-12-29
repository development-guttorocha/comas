import sharp from "sharp";
import type { RuntimeEnv } from "@/lib/admin/apiKeys";
import { imageProviders, makeImage } from "@/lib/ai/images";
import { AiError, askJson, connectedProviders, NO_AI } from "@/lib/ai/textModels";
import { CANVAS_SIZE, type CanvasSlide } from "./canvas";
import { lineMetrics } from "./fontMetrics";
import { compileFreePage, FREE_FONTS, FREE_SHAPES, lineEm } from "./freeDesign";
import { uploadSocialMedia } from "./media";
import { nearestAspect } from "./newDesign";
import { ASPECT_DIMENSIONS, STUDIO_ASPECTS, type StudioAspect } from "./studioTypes";

/**
 * Post pronto em imagem (print do Instagram, arte do Canva) refeito em camadas editáveis: a IA lê o que há
 * na arte e onde; as cores e as fotos saem dos pixels do original.
 */

export const IMPORT_PROMPT = `Esta imagem é um post pronto. Refaça o desenho em camadas editáveis, IGUAL ao original: mesmos textos, mesmas posições, mesmas cores.

Medidas em milésimos da imagem inteira que você recebeu: x e w de 0 a 1000 na largura; y e h de 0 a 1000 na altura.

Responda só com este JSON:
{"title":"assunto do post em até 60 letras",
 "frame":{"x","y","w","h"},
 "background":"#hex da cor de fundo da arte",
 "elements":[camadas de trás para a frente]}

"frame" é só a arte do post. Se for um print do aplicativo, deixe de fora a barra do celular, o nome do perfil, os botões e a legenda. Se a imagem inteira é a arte, use 0,0,1000,1000.

Camadas:
- {"type":"text","text":"exatamente como está escrito, com \\n em cada quebra de linha","x","y","w","h","font","weight":100 a 900,"color":"#hex","align":"left|center|right","upper":true se tudo em maiúsculas,"italic":bool,"rotation":graus}
  A caixa é justa em volta das letras. Um bloco de texto do mesmo estilo é uma camada só; estilo, tamanho ou cor diferente é outra camada.
- {"type":"shape","shape":"${FREE_SHAPES.join("|")}","x","y","w","h","fill":"#hex ou transparent","radius":milésimos da largura,"opacity":0 a 1,"borderWidth":pixels,"borderColor":"#hex","rotation"}
  Caixas, faixas, botões, linhas e círculos de cor chapada.
- {"type":"image","kind":"photo|cutout","x","y","w","h","radius":milésimos da largura}
  Foto, ilustração, logotipo, ícone desenhado, textura ou degradê: vou recortar do original. "cutout" é o que está solto sobre cor chapada. Foto de fundo inteira também entra aqui, com a caixa dela.

Fonte: a mais parecida desta lista: ${FREE_FONTS.join(", ")}.
Não corrija o texto, não traduza e não acrescente nada. Não descreva como texto o que está dentro de uma foto ou de um logotipo.`;

type Rect = { x: number; y: number; w: number; h: number };
type Pixels = { data: Buffer; width: number; height: number };
type Raw = Record<string, unknown>;

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const isHex = (v: unknown): v is string => typeof v === "string" && /^#[\da-f]{6}$/i.test(v);
const n = (v: unknown, fallback = 0) => { const x = typeof v === "string" ? parseFloat(v) : v; return typeof x === "number" && Number.isFinite(x) ? x : fallback; };
const far = (p: Buffer, i: number, c: readonly number[]) => Math.hypot(p[i]! - c[0]!, p[i + 1]! - c[1]!, p[i + 2]! - c[2]!);

/** Formato do izibizi mais próximo da proporção da arte. */
export function aspectFor(width: number, height: number): StudioAspect {
  const off = (a: StudioAspect) => Math.abs(Math.log((ASPECT_DIMENSIONS[a].width / ASPECT_DIMENSIONS[a].height) / (width / height)));
  return STUDIO_ASPECTS.reduce((best, a) => (off(a) < off(best) ? a : best));
}

const bounded = (r: Rect, p: Pixels): Rect => {
  const x = Math.max(0, Math.min(p.width - 1, Math.round(r.x)));
  const y = Math.max(0, Math.min(p.height - 1, Math.round(r.y)));
  return { x, y, w: Math.max(1, Math.min(p.width - x, Math.round(r.w))), h: Math.max(1, Math.min(p.height - y, Math.round(r.h))) };
};

/** A cor que a IA leu, trocada pela cor de verdade mais comum e próxima dela naquela área. */
export function snapColor(p: Pixels, area: Rect, stated: unknown): string | undefined {
  if (!isHex(stated)) return undefined;
  const want = rgb(stated);
  const r = bounded(area, p);
  const step = Math.max(1, Math.floor(Math.sqrt((r.w * r.h) / 20_000)));
  const bins = new Map<number, [number, number, number, number]>();
  let seen = 0;
  for (let y = r.y; y < r.y + r.h; y += step) for (let x = r.x; x < r.x + r.w; x += step) {
    const i = (y * p.width + x) * 3;
    seen++;
    if (far(p.data, i, want) > 80) continue;
    const key = ((p.data[i]! >> 3) << 10) | ((p.data[i + 1]! >> 3) << 5) | (p.data[i + 2]! >> 3);
    const bin = bins.get(key) ?? [0, 0, 0, 0];
    bin[0] += p.data[i]!; bin[1] += p.data[i + 1]!; bin[2] += p.data[i + 2]!; bin[3]++;
    bins.set(key, bin);
  }
  const top = [...bins.values()].sort((a, b) => b[3] - a[3])[0];
  if (!top || top[3] < seen * 0.01) return stated.toUpperCase();
  return `#${[0, 1, 2].map(k => Math.round(top[k]! / top[3]).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/** Marca as letras a apagar da foto: os pixels da cor do texto, com uma folga em volta. */
export function textMask(p: Pixels, texts: Array<{ box: Rect; color: string; size: number }>): Uint8Array {
  const mask = new Uint8Array(p.width * p.height);
  for (const t of texts) {
    const pad = Math.max(3, Math.round(t.size * 0.12));
    const r = bounded({ x: t.box.x - pad, y: t.box.y - pad, w: t.box.w + pad * 2, h: t.box.h + pad * 2 }, p);
    const c = rgb(t.color);
    const grow = Math.max(2, Math.round(t.size * 0.06));
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      if (far(p.data, (y * p.width + x) * 3, c) > 90) continue;
      for (let yy = Math.max(0, y - grow); yy <= Math.min(p.height - 1, y + grow); yy++) mask.fill(1, yy * p.width + Math.max(0, x - grow), yy * p.width + Math.min(p.width - 1, x + grow) + 1);
    }
  }
  return mask;
}

/** Preenche a área marcada com as cores em volta, do detalhe grosso para o fino. */
export function fillHoles(p: Pixels, mask: Uint8Array): Buffer {
  type Level = { w: number; h: number; c: Float32Array; k: Float32Array };
  const first: Level = { w: p.width, h: p.height, c: new Float32Array(p.width * p.height * 3), k: new Float32Array(p.width * p.height) };
  for (let i = 0; i < mask.length; i++) if (!mask[i]) { first.k[i] = 1; for (let j = 0; j < 3; j++) first.c[i * 3 + j] = p.data[i * 3 + j]!; }
  const levels = [first];
  while (levels.at(-1)!.w > 1 || levels.at(-1)!.h > 1) {
    const a = levels.at(-1)!;
    const b: Level = { w: Math.ceil(a.w / 2), h: Math.ceil(a.h / 2), c: new Float32Array(0), k: new Float32Array(0) };
    b.c = new Float32Array(b.w * b.h * 3); b.k = new Float32Array(b.w * b.h);
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
      const i = y * a.w + x, o = (y >> 1) * b.w + (x >> 1);
      if (!a.k[i]) continue;
      b.k[o]! += a.k[i]!;
      for (let j = 0; j < 3; j++) b.c[o * 3 + j]! += a.c[i * 3 + j]! * a.k[i]!;
    }
    for (let i = 0; i < b.k.length; i++) if (b.k[i]) { for (let j = 0; j < 3; j++) b.c[i * 3 + j]! /= b.k[i]!; b.k[i] = Math.min(1, b.k[i]!); }
    levels.push(b);
  }
  for (let l = levels.length - 2; l >= 0; l--) {
    const a = levels[l]!, b = levels[l + 1]!;
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
      const i = y * a.w + x;
      if (a.k[i]! >= 1) continue;
      // Leitura suave do nível de cima, para o remendo não ficar em blocos.
      const fx = Math.max(0, Math.min(b.w - 1, (x - 0.5) / 2)), fy = Math.max(0, Math.min(b.h - 1, (y - 0.5) / 2));
      const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(b.w - 1, x0 + 1), y1 = Math.min(b.h - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
      for (let j = 0; j < 3; j++) {
        const at = (xx: number, yy: number) => b.c[(yy * b.w + xx) * 3 + j]!;
        const up = (at(x0, y0) * (1 - tx) + at(x1, y0) * tx) * (1 - ty) + (at(x0, y1) * (1 - tx) + at(x1, y1) * tx) * ty;
        a.c[i * 3 + j] = a.c[i * 3 + j]! * a.k[i]! + up * (1 - a.k[i]!);
      }
      a.k[i] = 1;
    }
  }
  const out = Buffer.alloc(p.data.length);
  for (let i = 0; i < out.length; i++) out[i] = Math.max(0, Math.min(255, Math.round(first.c[i]!)));
  return out;
}

/** Tira a cor chapada em volta de um recorte. Null quando a borda não é de uma cor só. */
export function clearAround(p: Pixels): Buffer | null {
  const { width: w, height: h, data } = p;
  const edge: number[] = [];
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1);
  const mid = [0, 1, 2].map(j => edge.map(i => data[i * 3 + j]!).sort((a, b) => a - b)[edge.length >> 1]!);
  if (edge.filter(i => far(data, i * 3, mid) < 26).length < edge.length * 0.8) return null;
  const alpha = Buffer.alloc(w * h, 255);
  const queue = edge.filter(i => far(data, i * 3, mid) < 26);
  for (const i of queue) alpha[i] = 0;
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q]!, x = i % w;
    for (const next of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (next < 0 || next >= w * h || !alpha[next]) continue;
      if (far(data, next * 3, mid) < 26) { alpha[next] = 0; queue.push(next); }
    }
  }
  const out = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) { data.copy(out, i * 4, i * 3, i * 3 + 3); out[i * 4 + 3] = alpha[i]!; }
  return out;
}

const CLEAN_PROMPT = "Remova desta imagem todo o texto e as letras e reconstrua com naturalidade o que está atrás. Não mude mais nada: mesmo enquadramento, mesmas pessoas, objetos, cores e luz. Não acrescente texto, logotipo nem moldura.";

/** Foto sem as letras que estavam por cima: pela IA de imagens, se houver, ou preenchendo com as cores em volta. */
async function cleanPhoto(env: RuntimeEnv, p: Pixels, texts: Array<{ box: Rect; color: string; size: number }>, withAi: boolean, timeoutMs: number): Promise<Buffer> {
  const mask = textMask(p, texts);
  const raw = { width: p.width, height: p.height, channels: 3 as const };
  if (withAi && mask.some(Boolean)) {
    try {
      // A IA só devolve algumas proporções: a foto ganha uma sobra espelhada, cortada na volta.
      const aspect = nearestAspect(p.width / p.height);
      const [aw, ah] = aspect.split(":").map(Number) as [number, number];
      const tw = Math.max(p.width, Math.round((p.height * aw) / ah));
      const th = Math.max(p.height, Math.round((p.width * ah) / aw));
      const left = (tw - p.width) >> 1, top = (th - p.height) >> 1;
      const source = await sharp(p.data, { raw }).extend({ left, right: tw - p.width - left, top, bottom: th - p.height - top, extendWith: "mirror" }).jpeg({ quality: 92 }).toBuffer();
      const made = await makeImage(env, { prompt: CLEAN_PROMPT, aspect, source: { mime: "image/jpeg", base64: source.toString("base64") } }, { timeoutMs });
      const sized = await sharp(made.bytes).resize(tw, th, { fit: "fill" }).removeAlpha().toBuffer();
      return await sharp(sized).extract({ left, top, width: p.width, height: p.height }).webp({ quality: 90 }).toBuffer();
    } catch {
      // Sem a IA, o preenchimento abaixo resolve.
    }
  }
  return sharp(fillHoles(p, mask), { raw }).webp({ quality: 90 }).toBuffer();
}

async function pixelsOf(image: Buffer, area?: Rect): Promise<Pixels> {
  const base = area ? sharp(image).extract({ left: area.x, top: area.y, width: area.w, height: area.h }) : sharp(image);
  const { data, info } = await base.removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/** Tamanho, entrelinha e posição que fazem a fonte ocupar a caixa que o texto ocupava no original. */
export function placeText(e: Raw, box: Rect): Raw {
  const text = String(e.text ?? "").replace(/\\n/g, "\n").trim();
  const lines = text.split("\n").filter(Boolean);
  const family = FREE_FONTS.find(f => f.toLowerCase() === String(e.font ?? "").toLowerCase()) ?? "Inter";
  const weight = n(e.weight, 400);
  const upper = e.upper === true;
  const caps = upper || text === text.toUpperCase();
  const turned = Math.abs(n(e.rotation)) > 3;
  const em = Math.max(0.3, ...lines.map(l => lineEm(family, weight, e.italic === true, l, upper)));
  const tall = caps ? 0.74 : 0.95;
  const byWidth = (box.w / em) * 1.04; // a largura estimada tem folga; se passar, o editor encolhe pela fonte real
  const byHeight = box.h / (lines.length > 1 ? (lines.length - 1) * 1.2 + tall : tall);
  const size = Math.max(12, Math.min(byWidth, byHeight * (lines.length > 1 ? 1.25 : 1.12)));
  const lineHeight = lines.length > 1 ? Math.max(0.86, Math.min(1.7, (box.h / size - tall) / (lines.length - 1))) : 1.1;
  const m = lineMetrics(family, weight, e.italic === true);
  // A caixa do editor começa acima da letra: desconta a folga da linha para a letra cair no lugar.
  const lift = turned ? 0 : size * ((lineHeight - m.asc - m.desc) / 2 + m.asc - m.cap);
  const extra = box.w * 0.06;
  return { ...e, text, font: family, size, lineHeight, x: box.x - (e.align === "center" ? extra / 2 : e.align === "right" ? extra : 0), y: box.y - lift, w: box.w + extra, h: lines.length * size * lineHeight, style: "plain" };
}

export type ImportedPage = { slide: CanvasSlide; title: string; aspect: StudioAspect };

/** Refaz uma arte. `aspect` vazio usa o formato mais próximo do original. */
export async function rebuildPost(ws: string, env: RuntimeEnv, file: Buffer, opts: { aspect?: StudioAspect; deadline: number }): Promise<ImportedPage> {
  if (!connectedProviders(env).length) throw new Error(NO_AI);
  const image = await sharp(file, { limitInputPixels: 60_000_000 }).rotate().resize({ width: 2160, height: 2700, fit: "inside", withoutEnlargement: true }).flatten({ background: "#FFFFFF" }).png().toBuffer();
  const seen = await sharp(image).resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer();
  const answer = await askJson(env, { prompt: IMPORT_PROMPT, image: { mime: "image/jpeg", base64: seen.toString("base64") }, top: true, timeoutMs: Math.min(170_000, opts.deadline - Date.now()) });
  const full = await pixelsOf(image);
  const f = (answer.frame && typeof answer.frame === "object" ? answer.frame : {}) as Raw;
  const mil = (r: Raw): Rect => ({ x: (n(r.x) * full.width) / 1000, y: (n(r.y) * full.height) / 1000, w: (n(r.w, 1000) * full.width) / 1000, h: (n(r.h, 1000) * full.height) / 1000 });
  let frame = bounded(mil(f), full);
  if (frame.w < full.width * 0.2 || frame.h < full.height * 0.2) frame = { x: 0, y: 0, w: full.width, h: full.height };
  const aspect = opts.aspect ?? aspectFor(frame.w, frame.h);
  const { width: W, height: H } = CANVAS_SIZE[aspect];
  // Diferença pequena de proporção estica sem ninguém notar; a grande vira margem na cor do fundo.
  const close = Math.abs(Math.log(W / H / (frame.w / frame.h))) < 0.04;
  const kx = close ? W / frame.w : Math.min(W / frame.w, H / frame.h);
  const ky = close ? H / frame.h : kx;
  const left = (W - frame.w * kx) / 2, top = (H - frame.h * ky) / 2;
  const toPage = (r: Rect): Rect => ({ x: left + (r.x - frame.x) * kx, y: top + (r.y - frame.y) * ky, w: r.w * kx, h: r.h * ky });

  const background = snapColor(full, frame, answer.background) ?? "#FFFFFF";
  const list = (Array.isArray(answer.elements) ? answer.elements : []).filter((e): e is Raw => Boolean(e && typeof e === "object")).slice(0, 60);
  const texts = list.flatMap((e, i) => {
    if (e.type !== "text" || !String(e.text ?? "").trim()) return [];
    const box = bounded(mil(e), full);
    const color = snapColor(full, box, e.color) ?? "#120E1A";
    return [{ i, box, color, size: n(placeText(e, box).size, 40) }];
  });
  let cleaned = 0;
  const elements = await Promise.all(list.map(async (e, i): Promise<Raw | null> => {
    const source = mil(e);
    if (e.type === "text") {
      const t = texts.find(x => x.i === i);
      return t ? { ...placeText(e, toPage(source)), color: t.color } : null;
    }
    if (e.type === "shape") {
      return { ...e, ...toPage(source), radius: (n(e.radius) * full.width * kx) / 1000, ...(isHex(e.fill) ? { fill: n(e.opacity, 1) < 0.95 ? e.fill : snapColor(full, source, e.fill) } : {}) };
    }
    if (e.type !== "image") return null;
    const area = bounded(source, full);
    if (area.w < 6 || area.h < 6) return null;
    const p = await pixelsOf(image, area);
    // Letras por cima desta foto, sem uma caixa de cor no meio.
    const over = texts.filter(t => {
      const cx = t.box.x + t.box.w / 2, cy = t.box.y + t.box.h / 2;
      if (t.i < i || cx < area.x || cx > area.x + area.w || cy < area.y || cy > area.y + area.h) return false;
      return !list.slice(i + 1, t.i).some(s => { const b = mil(s); return s.type === "shape" && isHex(s.fill) && n(s.opacity, 1) >= 0.95 && cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h; });
    }).map(t => ({ ...t, box: { ...t.box, x: t.box.x - area.x, y: t.box.y - area.y } }));
    const cut = e.kind === "cutout" && !over.length ? clearAround(p) : null;
    let bytes: Buffer;
    if (cut) bytes = await sharp(cut, { raw: { width: p.width, height: p.height, channels: 4 } }).webp({ quality: 92 }).toBuffer();
    else if (over.length) {
      const left = opts.deadline - Date.now() - 10_000;
      bytes = await cleanPhoto(env, p, over, left > 25_000 && cleaned++ < 2 && imageProviders(env).some(x => x !== "muapi"), left);
    } else bytes = await sharp(p.data, { raw: { width: p.width, height: p.height, channels: 3 } }).webp({ quality: 92 }).toBuffer();
    const saved = await uploadSocialMedia(ws, new File([new Uint8Array(bytes)], "importada.webp", { type: "image/webp" }), "importados");
    return { type: "image", src: saved.url, cutout: Boolean(cut), ...toPage(area), radius: (n(e.radius) * full.width * kx) / 1000, rotation: 0 };
  }));
  const { slide } = compileFreePage({ background, elements: elements.filter(Boolean) }, { aspect, exact: true });
  if (!slide.elements.length) throw new AiError("A IA não reconheceu nada nesta imagem. Envie uma imagem maior e mais nítida.");
  return { slide, title: typeof answer.title === "string" ? answer.title.trim().slice(0, 72) : "", aspect };
}
