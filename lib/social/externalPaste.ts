import { CANVAS_MARGIN, CANVAS_SIZE, textEl, type CanvasImageEl, type CanvasElement, type CanvasTextEl } from "./canvas";
import type { StudioAspect } from "./studioTypes";

/** Colar e soltar na arte conteúdo que vem de fora do editor. Funções puras. */

export type PasteAction = { kind: "elements" } | { kind: "images" } | { kind: "text"; text: string } | null;

const MAX_TEXT = 1200;

/**
 * O que um Ctrl/Cmd+V deve fazer. `copied` é o texto que o editor pôs na área de transferência na última
 * cópia de elementos: enquanto ele ainda estiver lá, a cópia mais recente é a do editor.
 */
export function pasteAction(input: { imageCount: number; types: readonly string[]; text: string; copied: string | null }): PasteAction {
  const text = input.text.replace(/\r\n?/g, "\n").trim();
  if (input.copied !== null && text === input.copied.trim()) return { kind: "elements" };
  // Word e Excel mandam o texto e também uma foto dele: vale o texto.
  if (input.imageCount && !(text && input.types.includes("text/rtf"))) return { kind: "images" };
  if (text) return { kind: "text", text: text.slice(0, MAX_TEXT) };
  return input.copied !== null ? { kind: "elements" } : null;
}

/** Texto que representa os elementos copiados fora do editor (e reconhece a cópia na volta). */
export function clipboardTextFor(elements: readonly CanvasElement[]): string {
  const text = elements.flatMap(el => (el.type === "text" ? [el.text] : [])).join("\n").trim();
  return text || `izibizi: ${elements.length} ${elements.length === 1 ? "elemento copiado" : "elementos copiados"}`;
}

/** Caixa de texto para um texto colado: letra menor quanto mais longo, centrada na página. */
export function pastedTextElement(text: string, aspect: StudioAspect): CanvasTextEl {
  const { width, height } = CANVAS_SIZE[aspect];
  const size = text.length <= 60 ? 60 : text.length <= 220 ? 42 : 30;
  const w = 800;
  const perLine = Math.floor(w / (size * 0.52));
  const lines = text.split("\n").reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / perLine)), 0);
  const h = Math.min(height - CANVAS_MARGIN * 2, Math.max(80, Math.ceil(lines * size * 1.3) + 16));
  return textEl("free", text, { x: (width - w) / 2, y: (height - h) / 2, w, h }, { size, weight: 600, color: "contrast", lineHeight: 1.25 });
}

/** Tamanho e posição de uma foto nova: proporção original, metade da arte, centrada no ponto (ou na página). */
export function photoBox(natural: { width: number; height: number }, aspect: StudioAspect, at?: { x: number; y: number } | null, index = 0) {
  const { width, height } = CANVAS_SIZE[aspect];
  const nw = natural.width > 0 ? natural.width : 1;
  const nh = natural.height > 0 ? natural.height : 1;
  const factor = Math.min((width * 0.56) / nw, (height * 0.5) / nh);
  // Medidas pares: o centro cai num pixel inteiro e alinha com o centro da página.
  const even = (value: number) => Math.max(40, Math.round(value / 2) * 2);
  const w = even(nw * factor);
  const h = even(nh * factor);
  const shift = index * 36;
  const within = (value: number, size: number, total: number) =>
    Math.round(Math.min(Math.max(value, CANVAS_MARGIN), Math.max(CANVAS_MARGIN, total - CANVAS_MARGIN - size)));
  return {
    x: within((at?.x ?? width / 2) - w / 2 + shift, w, width),
    y: within((at?.y ?? height / 2) - h / 2 + shift, h, height),
    w,
    h,
  };
}

/**
 * Foto que recebe o arquivo solto naquele ponto: um espaço vazio ou uma foto que veio do modelo.
 * Foto que a pessoa acrescentou e foto de fundo já preenchida ficam como estão, e o arquivo entra por cima.
 */
export function photoDropTarget(elements: readonly CanvasElement[], at: { x: number; y: number }, aspect: StudioAspect): CanvasImageEl | null {
  const { width, height } = CANVAS_SIZE[aspect];
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i]!;
    if (el.type !== "image" || el.locked) continue;
    if (at.x < el.x || at.x > el.x + el.w || at.y < el.y || at.y > el.y + el.h) continue;
    if (!el.src) return el;
    const background = el.w >= width && el.h >= height;
    return el.role === "free" || background ? null : el;
  }
  return null;
}
