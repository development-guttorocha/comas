import type { SlideContent } from "./canvas";
import { ideaUrls, isIdeaScene } from "./ideias";
import { sceneUrls, scenesOf } from "./scenePhotos";

/**
 * Pessoas e objetos já recortados do fundo (`public/studio-resources/recortes`), tirados das fotos de
 * uso livre da biblioteca. Vão na mesma lista das fotos de exemplo da página, com o prefixo `corte-`:
 * o layout escolhe se mostra a cena inteira ou o recorte.
 */
export const CUTOUTS = ["pensativa", "estudio", "notebook", "leitura", "relogio", "perfil", "passeio", "mensagem", "espelho", "pausa", "poltrona", "planta", "cadeira", "filme", "atento", "feliz", "abraco", "pote", "rabanete", "escrita"] as const;
type Cutout = (typeof CUTOUTS)[number];

const BY_NICHE: Record<string, readonly Cutout[]> = {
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
  enem: ["pensativa", "escrita", "leitura"],
  exatas: ["notebook", "relogio", "escrita"],
  concursos: ["leitura", "relogio", "notebook"],
  reforco: ["escrita", "estudio", "pensativa"],
  cursos: ["notebook", "estudio", "mensagem"],
};

/** Cenas de outros nichos que também servem ao estudo: o Mural precisa de variedade para não repetir foto. */
const EXTRA_SCENES: Record<string, readonly string[]> = { estudo: ["cena-contabilidade-1", "cena-contabilidade-4", "cena-geral-4", "cena-creator-5"] };

const PREFIX = "corte-";
const DIR = "/studio-resources/recortes/";
const isCut = (id: string) => id.startsWith(PREFIX) && (CUTOUTS as readonly string[]).includes(id.slice(PREFIX.length));

/** Lista de exemplo do nicho: recortes e cenas. */
export const cutsAndScenes = (nicheId: string | undefined, scenesFrom: string | undefined): string[] =>
  [...(BY_NICHE[nicheId ?? ""] ?? BY_NICHE.geral!).map(id => PREFIX + id), ...scenesOf(scenesFrom ?? nicheId), ...(EXTRA_SCENES[scenesFrom ?? ""] ?? [])];

export const cutUrls = (ids: string | undefined | null): string[] =>
  (ids ?? "").split(",").map(id => id.trim()).filter(isCut).map(id => `${DIR}${id.slice(PREFIX.length)}.webp`);

/** Id que a lista de exemplo aceita: foto do catálogo ou recorte. */
export const isExampleId = (id: string): boolean => isCut(id) || ideaUrls(id).length > 0 || sceneUrls(id).length > 0;

const isExampleScene = (src: string) => src.startsWith("/studio-resources/photos/cena-");
export const isExampleCut = (src: string) => src.startsWith(DIR) || isIdeaScene(src);

/** A foto da página no papel pedido. Foto da pessoa nunca é trocada; a de exemplo vira o par dela na outra lista. */
function example(c: SlideContent, wanted: string[], other: string[], keep: (src: string) => boolean): string {
  const src = c.image ?? "";
  if (src && keep(src)) return src;
  const at = Math.max(0, other.indexOf(src));
  return wanted.length ? wanted[at % wanted.length]! : src;
}
export const cutSrc = (c: SlideContent): string => example(c, cutUrls(c.photos), sceneUrls(c.photos), src => !isExampleScene(src));
export const sceneSrc = (c: SlideContent): string => example(c, sceneUrls(c.photos), cutUrls(c.photos), src => !isExampleCut(src));
/** Todas as cenas, começando pela da página. */
export function scenesFor(c: SlideContent): string[] {
  const first = sceneSrc(c);
  const all = sceneUrls(c.photos);
  const at = all.indexOf(first);
  return at < 0 ? [first, ...all].filter(Boolean) : [...all.slice(at), ...all.slice(0, at)];
}
