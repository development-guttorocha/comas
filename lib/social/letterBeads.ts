/** Alfabeto de miçangas em 3D (`public/studio-resources/letras`): cada letra do texto vira uma peça. */
const SPECIAL: Record<string, string> = {
  "Á": "a-agudo", "Ã": "a-til", "Â": "a-circunflexo", "À": "a", "É": "e-agudo", "Ê": "e-circunflexo", "Í": "i-agudo", "Ó": "o-agudo", "Õ": "o-til", "Ô": "o-circunflexo",
  "Ú": "u-agudo", "Ü": "u", "Ç": "c-cedilha", "!": "exclamacao", "?": "interrogacao", "&": "e-comercial", "≠": "diferente", "=": "igual", "+": "mais", "♥": "coracao", "❤": "coracao",
};
export const BEAD_IDS: readonly string[] = [...new Set([..."abcdefghijklmnopqrstuvwxyz0123456789", ...Object.values(SPECIAL)])];

/** Peça de uma letra, ou `null` quando o sinal não tem peça (a miçanga desenhada entra no lugar). */
export function beadSrc(ch: string): string | null {
  const up = ch.toLocaleUpperCase("pt-BR");
  const id = SPECIAL[up] ?? (/^[A-Z0-9]$/.test(up) ? up.toLowerCase() : null);
  return id ? `/studio-resources/letras/letra-${id}.webp` : null;
}
