/**
 * Copy de ajuda do editor não é conteúdo: certos textos existem apenas como
 * placeholder interno de templates e nunca devem renderizar na prévia nem na
 * página pública (recorte pós-IZI-18, frente 1 / 1.3).
 */

const EDITOR_ONLY_HELPER_COPY = new Set([
  "tire duvidas sobre este servico ou curso",
  "leva para a pagina principal",
]);

function normalizeForMatch(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function isEditorOnlyHelperCopy(raw?: string | null): boolean {
  if (!raw) return false;
  return EDITOR_ONLY_HELPER_COPY.has(normalizeForMatch(raw));
}

/** Texto de descrição que o visitante pode ver (vazio quando é só ajuda interna). */
export function visibleSiteDescription(raw?: string | null): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  return isEditorOnlyHelperCopy(trimmed) ? "" : trimmed;
}
