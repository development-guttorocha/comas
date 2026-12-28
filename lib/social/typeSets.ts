import type { CanvasElement, CanvasFont, StyleFamily } from "./canvas";

/**
 * Combinações de fontes para o post inteiro: cada uma troca as fontes da casa por famílias do
 * Google Fonts da mesma função (sem serifa, serifa, cursiva…). `scale` compensa a largura média de
 * cada família em relação à fonte da casa, para o texto continuar cabendo na mesma caixa.
 */
type SetFont = { family: string; styles: string; scale: number };
export type TypeSet = { id: string; label: string; hint: string; fonts: Partial<Record<CanvasFont, SetFont>> };

const INTER: SetFont = { family: "Inter Tight", styles: "300,400,500,600,700,800", scale: 1.04 };

export const TYPE_SETS: readonly TypeSet[] = [
  {
    id: "neo", label: "Neo", hint: "Sem serifa justa com pincel retrô",
    fonts: { sans: INTER, script: { family: "Yellowtail", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
  },
  {
    id: "vogue", label: "Revista", hint: "Serifa fina com caligrafia",
    fonts: { sans: INTER, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 }, script: { family: "Pinyon Script", styles: "400", scale: 0.84 }, display: { family: "Gloock", styles: "400", scale: 1.16 } },
  },
  {
    id: "autoral", label: "Autoral", hint: "Serifa macia com letra de caneta",
    fonts: { serif: { family: "Young Serif", styles: "400", scale: 0.94 }, sans: INTER, script: { family: "Reenie Beanie", styles: "400", scale: 1.12 }, hand: { family: "Reenie Beanie", styles: "400", scale: 1.1 } },
  },
  {
    id: "retro", label: "Retrô", hint: "Serifa cheia com letreiro",
    fonts: { serif: { family: "Gloock", styles: "400", scale: 0.98 }, sans: { family: "Bricolage Grotesque", styles: "300,400,500,600,700,800", scale: 1.02 }, script: { family: "Lobster", styles: "400", scale: 0.86 } },
  },
  {
    id: "doce", label: "Doce", hint: "Letreiro arredondado e serifa macia",
    fonts: { serif: { family: "Young Serif", styles: "400", scale: 0.94 }, sans: { family: "Bricolage Grotesque", styles: "300,400,500,600,700,800", scale: 1.02 }, script: { family: "Shrikhand", styles: "400", scale: 0.68 } },
  },
  {
    id: "bordado", label: "Bordado", hint: "Letra de pixel com caligrafia solta",
    fonts: { serif: { family: "Jersey 10", styles: "400", scale: 1.3 }, sans: INTER, display: { family: "Jersey 10", styles: "400", scale: 1.5 }, script: { family: "Oooh Baby", styles: "400", scale: 0.96 } },
  },
  {
    id: "forte", label: "Forte", hint: "Bloco pesado com pincel",
    fonts: { sans: { family: "Bricolage Grotesque", styles: "300,400,500,600,700,800", scale: 1.02 }, serif: { family: "Shrikhand", styles: "400", scale: 0.86 }, script: { family: "Yellowtail", styles: "400", scale: 1.02 } },
  },
  {
    id: "costura", label: "Ateliê", hint: "Letreiro cheio com sem serifa redonda",
    fonts: { sans: { family: "Fredoka", styles: "300,400,500,600,700", scale: 1.04 }, script: { family: "Leckerli One", styles: "400", scale: 0.86 }, serif: { family: "Young Serif", styles: "400", scale: 0.94 }, display: { family: "Fredoka", styles: "300,400,500,600,700", scale: 1.16 } },
  },
  {
    id: "setenta", label: "Anos 70", hint: "Letra gorda arredondada",
    fonts: { display: { family: "Caprasimo", styles: "400", scale: 1.1 }, script: { family: "Shrikhand", styles: "400", scale: 0.68 }, sans: { family: "Figtree", styles: "300,400,500,600,700,800", scale: 1 }, serif: { family: "Caprasimo", styles: "400", scale: 0.92 } },
  },
];

/** Combinação com que cada pacote foi desenhado, usada quando a pessoa não escolheu outra. */
export const FAMILY_TYPE_SET: Partial<Record<StyleFamily, string>> = { costura: "costura", setenta: "setenta" };

export const typeSetById = (id: string | undefined): TypeSet | undefined => (id ? TYPE_SETS.find(t => t.id === id) : undefined);

/** Aplica a combinação aos textos montados pelo layout. Fonte escolhida pela pessoa não muda. */
export function applyTypeSet(elements: CanvasElement[], id: string | undefined): CanvasElement[] {
  const set = typeSetById(id);
  if (!set) return elements;
  return elements.map(el => {
    if (el.type !== "text" || el.webFont || el.fontPicked) return el;
    const f = set.fonts[el.font];
    if (!f) return el;
    const size = Math.round(el.size * f.scale);
    // Linha única de manchete: a letra menor continua centrada onde a original estava.
    const lh = el.lineHeight ?? 1.2;
    const oneLine = el.part !== undefined && el.variant === "plain" && el.h < el.size * lh * 1.5;
    return { ...el, webFont: f.family, webFontStyles: f.styles, size, ...(oneLine ? { y: el.y + Math.round(((el.size - size) * lh) / 2) } : {}) };
  });
}
