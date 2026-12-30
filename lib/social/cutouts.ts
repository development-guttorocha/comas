import paintings from "@/content/social/pinturas.json";
import people from "@/content/social/recortes.json";
import type { SlideContent } from "./canvas";
import { ideaUrls, isIdeaScene } from "./ideias";
import { NO_PRICE_MARK } from "./ideiasPreco";
import { sceneUrls, scenesOf } from "./scenePhotos";

/**
 * Pessoas e objetos já recortados do fundo (`public/studio-resources/recortes`), tirados das fotos de
 * uso livre da biblioteca. Vão na mesma lista das fotos de exemplo da página, com o prefixo `corte-`:
 * o layout escolhe se mostra a cena inteira ou o recorte.
 */
const FIRST_CUTOUTS = ["pensativa", "estudio", "notebook", "leitura", "relogio", "perfil", "passeio", "mensagem", "espelho", "pausa", "poltrona", "planta", "cadeira", "filme", "atento", "feliz", "abraco", "pote", "rabanete", "escrita"] as const;
type FirstCutout = (typeof FIRST_CUTOUTS)[number];

/** Segunda leva, com autor, origem e nichos em `content/social/recortes.json`: abre a lista de cada nicho. */
export const CUTOUTS: readonly string[] = [...FIRST_CUTOUTS, ...people.map(p => p.id)];

/**
 * Personagens de pinturas antigas em domínio público (The Met, CC0), com autor, obra e nichos em
 * `content/social/pinturas.json`. Podem aparecer soltos em Objetos, ao contrário das fotos do Pexels e do Unsplash.
 */
export const PAINTINGS: readonly string[] = paintings.map(p => p.id);

const BY_NICHE: Record<string, readonly FirstCutout[]> = {
  geral: ["pensativa", "leitura", "notebook"],
  creator: ["estudio", "mensagem", "filme"],
  contabilidade: ["notebook", "escrita", "leitura"],
  idiomas: ["estudio", "leitura", "pensativa"],
  estetica: ["espelho", "perfil"],
  psicologia: ["poltrona", "pausa", "pensativa"],
  nutricao: ["pote", "rabanete"],
  arquitetura: ["cadeira", "planta", "poltrona"],
  advocacia: ["leitura", "poltrona", "escrita"],
  fitness: ["relogio", "perfil"],
  confeitaria: ["mensagem", "escrita"],
  moda: ["passeio", "pensativa", "espelho"],
  pet: ["atento", "abraco", "feliz"],
  manifesto: ["pensativa", "leitura", "mensagem"],
  enem: ["pensativa", "escrita", "leitura"],
  exatas: ["notebook", "relogio", "escrita"],
  concursos: ["leitura", "relogio", "notebook"],
  reforco: ["escrita", "estudio", "pensativa"],
  cursos: ["notebook", "estudio", "mensagem"],
};

/** Cenas de outros nichos que também servem ao estudo: o Mural precisa de variedade para não repetir foto. */
const EXTRA_SCENES: Record<string, readonly string[]> = { estudo: ["cena-contabilidade-1", "cena-contabilidade-4", "cena-geral-4", "cena-creator-5"] };

/** Recortes do nicho: os novos primeiro; os da primeira leva só completam quando há poucos. */
function cutsOf(nicheId: string | undefined): readonly string[] {
  const id = nicheId && BY_NICHE[nicheId] ? nicheId : "geral";
  const fresh = [...people, ...paintings].filter(p => p.niches.includes(id)).map(p => p.id);
  return fresh.length >= 3 ? fresh : [...fresh, ...BY_NICHE[id]!];
}

const PREFIX = "corte-";
const DIR = "/studio-resources/recortes/";
const PAINTING_DIR = "/studio-resources/pinturas/";
const isCut = (id: string) => id.startsWith(PREFIX) && (CUTOUTS.includes(id.slice(PREFIX.length)) || PAINTINGS.includes(id.slice(PREFIX.length)));
const cutUrl = (id: string) => `${PAINTINGS.includes(id) ? PAINTING_DIR : DIR}${id}.webp`;

/** Lista de exemplo do nicho: recortes e cenas. */
export const cutsAndScenes = (nicheId: string | undefined, scenesFrom: string | undefined): string[] =>
  [...cutsOf(nicheId).map(id => PREFIX + id), ...scenesOf(scenesFrom ?? nicheId), ...(EXTRA_SCENES[scenesFrom ?? ""] ?? [])];

export const cutUrls = (ids: string | undefined | null): string[] =>
  (ids ?? "").split(",").map(id => id.trim()).filter(isCut).map(id => cutUrl(id.slice(PREFIX.length)));

/** Id que a lista de exemplo aceita: foto do catálogo, recorte ou a marca de página sem preço. */
export const isExampleId = (id: string): boolean => id === NO_PRICE_MARK || isCut(id) || ideaUrls(id).length > 0 || sceneUrls(id).length > 0;

const isExampleScene = (src: string) => src.startsWith("/studio-resources/photos/cena-");
export const isExampleCut = (src: string) => src.startsWith(DIR) || src.startsWith(PAINTING_DIR) || isIdeaScene(src);

/** A foto da página no papel pedido. Foto da pessoa nunca é trocada; a de exemplo vira o par dela na outra lista. */
function example(c: SlideContent, wanted: string[], other: string[], keep: (src: string) => boolean): string {
  const src = c.image ?? "";
  if (src && keep(src)) return src;
  const at = Math.max(0, other.indexOf(src));
  return wanted.length ? wanted[at % wanted.length]! : src;
}
export const cutSrc = (c: SlideContent): string => example(c, cutUrls(c.photos), sceneUrls(c.photos), src => !isExampleScene(src));
/** Recortes que a foto original corta pelo lado: soltos no meio da página mostram a borda reta. */
const CUT_AT_SIDE = new Set(["melancia", "bico", "duvida", "gargalhada", "adesivos", "piscada", "lingua", "encarada", "mangas", "dupla-bolo", "mordida", "noiva", "livro-verde", "livro-rosa", "grito", "bocejo", "miado"].map(id => `${DIR}${id}.webp`));
export const isCutAtSide = (src: string) => CUT_AT_SIDE.has(src);
/** Como `cutSrc`, mas prefere um recorte inteiro dos dois lados. */
export function wholeCutSrc(c: SlideContent): string {
  const src = cutSrc(c);
  if (!CUT_AT_SIDE.has(src)) return src;
  const urls = cutUrls(c.photos);
  const at = Math.max(0, urls.indexOf(src));
  return [...urls.slice(at), ...urls.slice(0, at)].find(u => !CUT_AT_SIDE.has(u)) ?? src;
}
export const sceneSrc = (c: SlideContent): string => example(c, sceneUrls(c.photos), cutUrls(c.photos), src => !isExampleCut(src));
/** Todas as cenas, começando pela da página. */
export function scenesFor(c: SlideContent): string[] {
  const first = sceneSrc(c);
  const all = sceneUrls(c.photos);
  const at = all.indexOf(first);
  return at < 0 ? [first, ...all].filter(Boolean) : [...all.slice(at), ...all.slice(0, at)];
}
