import { isFrontCutout } from "./photoTrace";
import { canvasFromCompiled, CANVAS_SIZE, ELEMENT_PRESETS, stripMarks, type CanvasElement } from "./canvas";
import { compileDocToSlides } from "./compileDoc";
import { NICHE_OBJECTS, OBJECT_PHOTOS } from "./nicheObjects";
import { STARTER_TEMPLATES, type StarterTemplate } from "./starterTemplates";
import type { StudioAspect } from "./studioTypes";
import { ALL_VECTOR_ASSETS } from "./vectorCatalog";

/**
 * Varredura dos modelos: acha as peças que eles usam e que ainda não dá para pegar soltas no editor.
 * Só o gerador da biblioteca (`scripts/biblioteca/gerar.ts`) e os testes usam este arquivo; o editor lê o
 * resultado pronto em `objectLibrary.ts`.
 */

/** Texto escrito dentro da peça: tem espaço, barra ou maiúscula. */
const isWriting = (glyph: string) => /[\s/*\p{Lu}]/u.test(glyph);
/** Nestas formas o `glyph` é uma palavra, um número ou uma semente, não um desenho diferente. */
const FREE_GLYPH = new Set<string>([
  "glyph-grid", "ribbon-back", "scrap", "backdrop",
  // Se o exemplo do painel já vem com uma frase, a forma é de escrever.
  ...ELEMENT_PRESETS.flatMap(p => {
    const el = p.make("carousel");
    return el.type === "shape" && isWriting(el.glyph ?? "") ? [el.shape] : [];
  }),
]);
/** Objetos de nicho: a biblioteca já lista um por um. */
const OBJECT_SHAPES = new Set<string>(["sticker", "object-photo", "ink-object", "cut-object"]);
const OBJECT_IDS = new Set<string>([...NICHE_OBJECTS.map(o => o.id), ...OBJECT_PHOTOS]);
const VECTOR_IDS = new Set([...ALL_VECTOR_ASSETS.map(a => a.id), ...NICHE_OBJECTS.map(o => `obj-${o.id}`)]);

/** O que torna a peça diferente das outras. `null` quando ela já entra na biblioteca por outro caminho. */
export function pieceKeys(el: CanvasElement): string[] {
  if (el.type === "shape") {
    if (OBJECT_SHAPES.has(el.shape) && OBJECT_IDS.has(el.glyph ?? "")) return [];
    // O acabamento da borda do tecido (`+costura`, `+picote`) não é outra peça.
    const glyph = FREE_GLYPH.has(el.shape) || isWriting(el.glyph ?? "") ? "" : (el.glyph ?? "").split("+")[0];
    return [glyph ? `${el.shape}:${glyph}` : el.shape];
  }
  if (el.type === "text") {
    return [
      ...(el.variant === "plain" ? [] : [`texto:${el.variant}`]),
      ...(el.warp ? [`texto:warp-${el.warp}`] : []),
      ...(el.sketch ? [`texto:desenhada-${el.sketch.voice}-${el.sketch.tip}`] : []),
      // Legenda miúda em curva não serve de exemplo de título em arco.
      ...(el.arc && el.size >= 60 ? ["texto:arco"] : []),
      ...(el.spread && !el.follow ? ["texto:espalhado"] : []),
      ...(el.dropCap ? ["texto:capitular"] : []),
    ];
  }
  if (el.type === "image") return [...(el.mask ? [`foto:${el.mask}`] : []), ...(el.tone ? [`foto:${el.tone}`] : [])];
  // Traço de caneta é de quem desenhou, não é peça de biblioteca.
  if (el.type === "path") return [];
  return VECTOR_IDS.has(el.iconId) ? [] : [`icone:${el.iconId}`];
}

/** Peças que o painel Elementos já oferece. Forma sem variante vale para a forma inteira. */
export function presetKeys(): Set<string> {
  return new Set(ELEMENT_PRESETS.flatMap(p => {
    const el = p.make("carousel");
    return [...pieceKeys(el), ...(el.type === "shape" ? [el.shape] : [])];
  }));
}

/** A peça solta, sem o papel que tinha na página. O lugar é escolhido ao colocar (`placePiece`). */
function loose(el: CanvasElement): CanvasElement {
  const next = { ...structuredClone(el), role: "free" as const, x: 0, y: 0, w: Math.round(el.w), h: Math.round(el.h) };
  delete next.part;
  delete next.groupId;
  if (next.type === "text") {
    delete next.measured;
    next.text = stripMarks(next.text);
  }
  if (next.type === "image") {
    next.src = "";
    for (const k of ["art", "artPhoto", "artWall", "artInk", "crop", "focusX", "focusY", "zoom"] as const) delete next[k];
  }
  return next;
}

/** Exemplo ruim da peça: do tamanho da página ou da cor do fundo, some ou cobre a arte ao ser colocado. */
function isBackground(el: CanvasElement, aspect: StudioAspect): boolean {
  const { width, height } = CANVAS_SIZE[aspect];
  return (el.type === "shape" && el.fill === "background") || el.w * el.h > width * height * 0.7;
}

export type ScannedPiece = { key: string; el: CanvasElement };

/** Peças dos modelos que faltam no painel, uma por variante, na ordem dos modelos. */
export function scanTemplates(templates: readonly StarterTemplate[] = STARTER_TEMPLATES): { pieces: ScannedPiece[]; images: Set<string> } {
  const known = presetKeys();
  const pieces = new Map<string, ScannedPiece & { poor: boolean }>();
  const images = new Set<string>();
  for (const t of templates) {
    const canvas = canvasFromCompiled(compileDocToSlides(t.blocks), t.aspect, t.paletteId, 0, t.family, t.layouts, t.look);
    for (const el of canvas.slides.flatMap(s => s.elements)) {
      if (el.type === "image" && el.src && !isFrontCutout(el.src)) images.add(el.src);
      for (const key of pieceKeys(el)) {
        const held = pieces.get(key);
        const poor = isBackground(el, t.aspect);
        if (!known.has(key) && (!held || (held.poor && !poor))) pieces.set(key, { key, poor, el: { ...loose(el), id: key } });
      }
    }
  }
  return { pieces: [...pieces.values()].map(({ key, el }) => ({ key, el })), images };
}
