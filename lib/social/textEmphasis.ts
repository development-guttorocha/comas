/**
 * Ênfase na palavra pelo painel de texto do Estúdio: liga e desliga as marcas que o motor já lê
 * (`*negrito*`, `_itálico_`, `==grifo==`) no trecho selecionado, ou na última palavra quando nada
 * está selecionado. Só mexe na string; quem desenha continua sendo `parseMarks`.
 */
import { boldMarkRanges, stripMarks } from "./canvas";

export type EmphasisMarker = "*" | "_" | "==";

export type TextRange = { start: number; end: number };

const ESCAPED: Record<EmphasisMarker, string> = { "*": "\\*", _: "_", "==": "==" };

/** Padrões usados pelos botões que alternam a marca. */
const ANY: Record<EmphasisMarker, RegExp> = {
  "*": /\*([^*\n]+)\*/g,
  _: /(?<![\p{L}\p{N}_])_([^_\n]+)_(?![\p{L}\p{N}_])/gu,
  "==": /==([^=]+)==/g,
};

const fresh = (re: RegExp) => new RegExp(re.source, re.flags);

/** A seleção vale quando tem pelo menos um caractere e cabe no texto. */
export function validRange(text: string, range: TextRange | null | undefined): TextRange | null {
  if (!range) return null;
  const start = Math.max(0, Math.min(range.start, range.end));
  const end = Math.min(text.length, Math.max(range.start, range.end));
  return end > start ? { start, end } : null;
}

/** Liga/desliga a marca na seleção; sem seleção, tira as marcas desse tipo ou marca a última palavra. */
export function toggleEmphasis(text: string, range: TextRange | null | undefined, marker: EmphasisMarker): string {
  const n = marker.length;
  const esc = ESCAPED[marker];
  const sel = validRange(text, range);
  if (sel) {
    const before = text.slice(0, sel.start);
    let mid = text.slice(sel.start, sel.end);
    const after = text.slice(sel.end);
    // Seleção que já inclui as marcas: tira.
    if (mid.length > n * 2 && new RegExp(`^${esc}[\\s\\S]*${esc}$`).test(mid)) return `${before}${mid.slice(n, -n)}${after}`;
    // Seleção logo dentro das marcas: tira as de fora.
    if (before.endsWith(marker) && after.startsWith(marker)) return `${before.slice(0, -n)}${mid}${after.slice(n)}`;
    // Espaços nas pontas ficam fora da marca (senão `_` não fecha a palavra).
    const lead = mid.match(/^\s*/)![0];
    const trail = mid.match(/\s*$/)![0];
    mid = mid.trim();
    return mid ? `${before}${lead}${marker}${mid}${marker}${trail}${after}` : text;
  }
  if (fresh(ANY[marker]).test(text)) return text.replace(fresh(ANY[marker]), "$1");
  return text.replace(/(\S+?)([.!?…:,;)]*)(\s*)$/, `${marker}$1${marker}$2$3`);
}

/** Retira pares de negrito que cruzam a seleção, ou todos quando não há seleção. */
export function removeBoldEmphasis(text: string, range: TextRange | null | undefined): string {
  const sel = validRange(text, range);
  let next = "";
  let cursor = 0;
  for (const { start, end } of boldMarkRanges(text)) {
    if (sel && (sel.start >= end || sel.end <= start)) continue;
    next += text.slice(cursor, start) + text.slice(start + 1, end - 1);
    cursor = end;
  }
  if (!cursor) return text;
  next += text.slice(cursor);
  // Remover um par não deve expor ou esconder delimitadores de outras marcas.
  return stripMarks(next) === stripMarks(text) ? next : text;
}

/** A seleção já está com a marca? Sem seleção, diz se o texto tem alguma marca desse tipo. */
export function hasEmphasis(text: string, range: TextRange | null | undefined, marker: EmphasisMarker): boolean {
  const sel = validRange(text, range);
  if (!sel) return fresh(ANY[marker]).test(text);
  const n = marker.length;
  const mid = text.slice(sel.start, sel.end);
  if (mid.length > n * 2 && mid.startsWith(marker) && mid.endsWith(marker)) return true;
  // Dentro de alguma ocorrência da marca.
  for (const m of text.matchAll(fresh(ANY[marker]))) {
    const from = m.index! + n;
    const to = m.index! + m[0].length - n;
    if (sel.start >= from && sel.end <= to) return true;
  }
  return false;
}
