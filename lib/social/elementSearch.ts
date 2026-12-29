import { ADD_CATEGORIES, addItems, categoryLabel, type AddCategoryId, type AddItem } from "./addCatalog";

/** Busca do menu Adicionar: olha tudo, ou só uma categoria, e responde com os mesmos nomes do menu. */

export const normalizeSearch = (value: string) =>
  value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR").trim();

type Entry = { hit: AddItem; label: string; words: string };

let index: Entry[] | null = null;
function entries(): Entry[] {
  index ??= addItems().map(hit => ({ hit, label: normalizeSearch(hit.label), words: normalizeSearch(`${hit.words} ${hit.section}`) }));
  return index;
}

function score(entry: Entry, terms: string[]): number {
  // O nome exato vence quem só começa igual.
  let total = entry.label === terms.join(" ") ? 2 : 0;
  for (const term of terms) {
    if (entry.label.startsWith(term)) total += 4;
    else if (entry.label.includes(` ${term}`)) total += 3;
    else if (entry.words.startsWith(term) || entry.words.includes(` ${term}`)) total += 2;
    // Pedaço no meio da palavra só vale com três letras ou mais.
    else if (term.length > 2 && entry.words.includes(term)) total += 1;
    else return 0;
  }
  return total;
}

export type SearchResult = { category: AddCategoryId; group: string; hits: AddItem[]; total: number };

/** Resultados por categoria, da que tem a melhor resposta para a pior. Com `only`, busca só nela. */
export function searchElements(query: string, perGroup = 12, only?: AddCategoryId): SearchResult[] {
  const terms = normalizeSearch(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const groups = new Map<AddCategoryId, Array<{ hit: AddItem; score: number }>>();
  for (const entry of entries()) {
    if (only && entry.hit.category !== only) continue;
    const value = score(entry, terms);
    if (value) groups.set(entry.hit.category, [...(groups.get(entry.hit.category) ?? []), { hit: entry.hit, score: value }]);
  }
  const order = ADD_CATEGORIES.map(c => c.id);
  return [...groups]
    .map(([category, list]) => ({ category, list: list.sort((a, b) => b.score - a.score) }))
    .sort((a, b) => b.list[0]!.score - a.list[0]!.score || order.indexOf(a.category) - order.indexOf(b.category))
    .map(({ category, list }) => ({ category, group: categoryLabel(category), hits: list.slice(0, perGroup).map(item => item.hit), total: list.length }));
}
