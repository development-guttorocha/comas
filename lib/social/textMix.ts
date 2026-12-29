import { measuredWidth } from "./fontMetrics";

/**
 * Duas letras no mesmo texto: a voz de contraste entra na segunda metade de cada palavra (`half`) ou em uma
 * palavra sim, outra não (`words`). Sem `family`, é a própria fonte do texto em itálico.
 */
export type TextMix = { kind: "half" | "words"; family?: string; styles?: string; weight?: number; italic?: boolean };
/** Primeira letra em cursiva de floreio. `scale` compensa a altura da maiúscula cursiva. */
export type TextSwash = { family: string; scale?: number };

export const SWASH_FONTS: ReadonlyArray<{ family: string; label: string; scale: number }> = [
  { family: "Ephesis", label: "Laço", scale: 1.34 },
  { family: "Mea Culpa", label: "Arabesco", scale: 1.5 },
  { family: "Vujahday Script", label: "Pena", scale: 1.5 },
  { family: "Meow Script", label: "Redonda", scale: 1.26 },
];
/** Espaço (em corpos) que a letra seguinte avança para baixo da cursiva. */
export const SWASH_TUCK = 0.05;

const VOWEL = /[aeiouáàâãéêíóôõúü]/i;
const LETTER = /\p{L}/u;

/** Onde a palavra troca de letra: começo de sílaba mais perto do meio; palavra curta não divide. */
function breakAt(word: string): number {
  const n = word.length;
  if (n < 5) return n;
  let best = n;
  for (let i = 2; i <= n - 2; i++) {
    if (VOWEL.test(word[i]!) || !VOWEL.test(word[i + 1] ?? "") || !LETTER.test(word[i]!)) continue;
    // "nh", "lh", "ch", "br", "tr"… começam a sílaba juntos.
    const at = i > 2 && (/[nlc]h/i.test(word.slice(i - 1, i + 1)) || /[bcdfgptv][rl]/i.test(word.slice(i - 1, i + 1))) ? i - 1 : i;
    if (Math.abs(at - n / 2) < Math.abs(best - n / 2)) best = at;
  }
  return best === n ? Math.ceil(n / 2) : best;
}

/** Trechos do texto com a voz de cada um. `from` é quantas palavras já passaram antes deste trecho. */
export function mixRuns(text: string, kind: TextMix["kind"], from = 0): Array<{ text: string; alt: boolean }> {
  let word = from;
  return text.split(/(\s+)/).filter(Boolean).flatMap(token => {
    if (/^\s/.test(token)) return [{ text: token, alt: false }];
    word++;
    if (kind === "words") return [{ text: token, alt: word % 2 === 0 }];
    const at = breakAt(token);
    return at >= token.length ? [{ text: token, alt: false }] : [{ text: token.slice(0, at), alt: false }, { text: token.slice(at), alt: true }];
  });
}
export const wordsIn = (text: string) => text.split(/\s+/).filter(Boolean).length;

type MixedText = { webFont?: string; weight: number; italic?: boolean; upper?: boolean; letterSpacing?: number; mix?: TextMix; swash?: TextSwash };
/** Peso, fonte e inclinação da voz de contraste. */
export const altVoice = (el: MixedText) => ({ family: el.mix?.family ?? el.webFont, weight: el.mix?.weight ?? el.weight, italic: el.mix?.italic ?? (el.mix?.family ? false : !el.italic) });

/** Largura em corpos de um texto com duas letras e capital de floreio; null quando a fonte não foi medida. */
export function mixedWidth(el: MixedText, raw: string): number | null {
  const text = el.upper ? raw.toUpperCase() : raw;
  const track = el.letterSpacing ?? 0;
  const first = el.swash ? /^\p{L}/u.exec(text)?.[0] : undefined;
  let sum = first ? (measuredWidth(el.swash!.family, 400, false, first) ?? 0.9) * (el.swash!.scale ?? 1.4) - SWASH_TUCK : 0;
  const rest = first ? text.slice(first.length) : text;
  const alt = altVoice(el);
  for (const run of el.mix ? mixRuns(rest, el.mix.kind) : [{ text: rest, alt: false }]) {
    const w = run.alt ? measuredWidth(alt.family, alt.weight, alt.italic, run.text, track) : measuredWidth(el.webFont, el.weight, Boolean(el.italic), run.text, track);
    if (w === null) return null;
    sum += w;
  }
  return sum;
}
