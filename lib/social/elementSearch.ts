import { ELEMENT_PRESETS } from "./canvas";
import { ILLOS, type IlloId } from "./illustrations";
import { OBJECT_LIBRARY, type LibraryObject } from "./objectLibrary";
import { isSigned, studioResources, type StudioResource } from "./resources";
import { ALL_VECTOR_ASSETS, type VectorAsset } from "./vectorCatalog";

/** Busca única do painel Adicionar: textos, formas, objetos, ícones, grafismos, ilustrações e fotos. */

export type SearchGroup = "Textos" | "Elementos" | "Ícones" | "Grafismos" | "Ilustrações" | "Fotos prontas" | (string & {});

export type SearchHit =
  | { key: string; group: SearchGroup; label: string; kind: "preset"; presetId: string }
  | { key: string; group: SearchGroup; label: string; kind: "vector"; asset: VectorAsset }
  | { key: string; group: SearchGroup; label: string; kind: "resource"; asset: StudioResource }
  | { key: string; group: SearchGroup; label: string; kind: "object"; object: LibraryObject };

const TEXT_PRESETS = new Set(["texto", "titulo", "mao", "erro", "acerto", "manchete-condensada", "cartao", "post-it", "pilula", "tarja", "etiqueta", "grifo", "balao-recebido", "balao-enviado"]);

/** Outros nomes que as pessoas usam para os elementos prontos. */
const PRESET_WORDS: Record<string, string> = {
  "letra-adesivo": "figurinha sticker contorno branco titulo colado",
  "figurinha-giro": "figurinha adesivo selo circular smile sorriso girando",
  "figurinha-icones": "figurinha instagram curtir comentar enviar salvar coracao",
  "figurinha-papel": "figurinha bilhete nota recado smile sorriso",
  "figurinha-certo": "figurinha check verificado aprovado selo",
  "metafora-outdoor": "metafora placa painel anuncio propaganda publicidade marketing",
  "metafora-monitor": "metafora computador antigo pesquisa google busca internet marketing",
  "metafora-maquina": "metafora datilografia papel texto escrita redacao",
  "metafora-pastas": "metafora arquivo lista etapas organizar fichario",
  "frase-etiquetas": "metafora titulo tarja adesivo inclinado destaque marketing",
  texto: "paragrafo escrever caixa de texto",
  titulo: "titulo manchete texto grande",
  mao: "manuscrito cursiva recado texto",
  erro: "errado evite x texto",
  acerto: "certo correto check texto",
  retangulo: "quadrado bloco forma caixa",
  circulo: "bola redondo forma",
  linha: "traco divisor separador",
  tracejado: "linha pontilhada divisor",
  seta: "flecha apontar",
  sublinhado: "grifo risco destaque",
  "post-it": "nota bilhete papel lembrete",
  pilula: "botao tag destaque",
  tarja: "faixa destaque",
  etiqueta: "tag rotulo destaque",
  grifo: "marca-texto destaque",
  "balao-recebido": "mensagem conversa whatsapp chat",
  "balao-enviado": "mensagem conversa whatsapp chat",
  balao: "fala quadrinho conversa",
  "foto-circulo": "imagem redonda avatar perfil",
  "foto-arco": "imagem janela",
  "celular-foto": "imagem telefone tela mockup",
  celular: "telefone tela mockup",
  imagem: "foto figura",
  fita: "adesiva durex colagem",
  moldura: "borda quadro",
  estrela: "selo destaque",
  "fita-palavras": "faixa ribbon onda repetir texto",
  "fita-frente": "faixa ribbon aro anel volta repetir texto",
  "fita-atras": "faixa ribbon aro anel volta",
  cascata: "repetir eco janelas e se texto",
  "veu-trama": "textura tecido pano",
  "veu-varredura": "textura vhs tela linhas televisao",
};

export const normalizeSearch = (value: string) =>
  value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR").trim();

const VECTOR_GROUP: Record<VectorAsset["kind"], SearchGroup> = { icon: "Ícones", graphic: "Grafismos", illustration: "Ilustrações" };

type Entry = { hit: SearchHit; label: string; words: string };

let index: Entry[] | null = null;
function entries(): Entry[] {
  index ??= [
    ...ELEMENT_PRESETS.map((p): Entry => ({
      hit: { key: `p:${p.id}`, group: TEXT_PRESETS.has(p.id) ? "Textos" : p.id.startsWith("ilustra-") ? "Ilustrações" : "Elementos", label: p.label, kind: "preset", presetId: p.id },
      label: normalizeSearch(p.label),
      words: normalizeSearch(`${p.label} ${p.id} ${PRESET_WORDS[p.id] ?? ""} ${p.id.startsWith("ilustra-") ? `ilustracao desenho editavel ${ILLOS[p.id.replace("ilustra-", "") as IlloId].words}` : ""}`),
    })),
    ...ALL_VECTOR_ASSETS.map((asset): Entry => ({
      hit: { key: `v:${asset.id}`, group: VECTOR_GROUP[asset.kind], label: asset.label, kind: "vector", asset },
      label: normalizeSearch(asset.label),
      words: normalizeSearch(`${asset.label} ${asset.group} ${asset.keywords}`),
    })),
    ...OBJECT_LIBRARY.map((object): Entry => ({
      hit: { key: `o:${object.id}`, group: object.group, label: object.label, kind: "object", object },
      label: normalizeSearch(object.label),
      words: normalizeSearch(`${object.label} ${object.group} ${object.keywords}`),
    })),
    ...studioResources.assets
      .filter(asset => asset.category !== "icons" && !isSigned(asset))
      .map((asset): Entry => ({
        hit: { key: `r:${asset.id}`, group: asset.category === "photos" ? "Fotos prontas" : "Ilustrações", label: asset.label, kind: "resource", asset },
        label: normalizeSearch(asset.label),
        words: normalizeSearch(`${asset.label} ${asset.keywords}`),
      })),
  ];
  return index;
}

function score(entry: Entry, terms: string[]): number {
  let total = 0;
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

/** Resultados por grupo, do grupo com a melhor resposta para o pior. */
export function searchElements(query: string, perGroup = 12): Array<{ group: SearchGroup; hits: SearchHit[]; total: number }> {
  const terms = normalizeSearch(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const groups = new Map<SearchGroup, Array<{ hit: SearchHit; score: number }>>();
  for (const entry of entries()) {
    const value = score(entry, terms);
    if (!value) continue;
    const list = groups.get(entry.hit.group) ?? [];
    list.push({ hit: entry.hit, score: value });
    groups.set(entry.hit.group, list);
  }
  return [...groups]
    .map(([group, list]) => ({ group, list: list.sort((a, b) => b.score - a.score) }))
    .sort((a, b) => b.list[0]!.score - a.list[0]!.score)
    .map(({ group, list }) => ({ group, hits: list.slice(0, perGroup).map(item => item.hit), total: list.length }));
}
