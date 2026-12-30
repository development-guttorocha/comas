import { ELEMENT_DOCK_GROUPS, ELEMENT_PRESETS, type AddCategoryId, type CanvasElement } from "./canvas";
import { ILLOS, type IlloId } from "./illustrations";
import { OBJECT_LIBRARY, type LibraryObject } from "./objectLibrary";
import { isSigned, studioResources, type StudioResource } from "./resources";
import { ALL_VECTOR_ASSETS, type VectorAsset } from "./vectorCatalog";

/**
 * Tudo o que dá para colocar na página, numa lista só, organizado pelo que a coisa é. O menu Adicionar,
 * a ferramenta Texto e a busca leem daqui, então navegar e buscar mostram os mesmos nomes.
 */

export type { AddCategoryId };

export const ADD_CATEGORIES: ReadonlyArray<{ id: AddCategoryId; label: string; hint: string }> = [
  { id: "fotos", label: "Fotos", hint: "Suas fotos e banco grátis" },
  { id: "objetos", label: "Objetos", hint: "Coisas e pessoas com fundo transparente" },
  { id: "ilustracoes", label: "Ilustrações", hint: "Cenas desenhadas" },
  { id: "icones", label: "Ícones", hint: "Símbolos simples e emojis" },
  { id: "formas", label: "Formas e traços", hint: "Formas, setas, linhas e rabiscos" },
  { id: "papel", label: "Papel e texturas", hint: "Fitas, tecidos, tintas e luz" },
  { id: "etiquetas", label: "Etiquetas e balões", hint: "Caixas prontas para escrever" },
];

export const categoryLabel = (id: AddCategoryId): string => ADD_CATEGORIES.find(c => c.id === id)?.label ?? "Textos";

/** `key` identifica a peça na tela; `fav` é o id guardado nos favoritos e nos usados há pouco. */
export type AddItem = { key: string; fav: string; label: string; words: string; category: AddCategoryId; section: string } & (
  | { kind: "preset"; presetId: string }
  | { kind: "vector"; asset: VectorAsset }
  | { kind: "resource"; asset: StudioResource }
  | { kind: "object"; object: LibraryObject }
);

/** Outros nomes que as pessoas usam para os elementos prontos. */
const PRESET_WORDS: Record<string, string> = {
  "letra-fachada": "placa perspectiva fuga promocao loja vitrine campanha varejo",
  preco: "valor reais promocao oferta desconto etiqueta loja varejo",
  "preco-riscado": "desconto de por antigo promocao oferta liquidacao",
  "etiqueta-grossa": "tag balao aviso promocao oferta destaque 3d",
  "letra-adesivo": "figurinha sticker contorno branco titulo colado",
  "figurinha-giro": "figurinha adesivo selo circular smile sorriso girando",
  "figurinha-icones": "figurinha instagram curtir comentar enviar salvar coracao",
  "figurinha-papel": "figurinha bilhete nota recado smile sorriso",
  "figurinha-certo": "figurinha check verificado aprovado selo",
  "letra-massinha": "massinha relevo 3d argila fofa volume titulo",
  "frase-solta": "linhas desalinhadas fora do prumo escada titulo",
  "frase-fio": "sublinhado linha embaixo titulo manchete",
  "tarja-tracejada": "faixa etiqueta pontilhada costura borda texto",
  "adesivo-oval": "elipse sticker costura tracejado palavra repetida",
  "cartao-ondulado": "biscoito babado borda ondulada justificado texto quadro",
  "oval-ondulado": "biscoito elipse borda ondulada selo",
  "folhas-pilha": "papel folha empilhada repetida texto cartao recado",
  "frase-duas-vozes": "titulo minimalista serifa fina italico palavra grande redonda manchete",
  "frase-vao": "escada caracol espiral arquitetura vazio predio minimalista texto",
  "foto-deitada": "foto virada de lado girada rotacionada imagem moldura menu",
  "foto-um-tom": "foto monocromatica tom cor unica sepia tingida filtro",
  "fio-arco": "arco linha fina contorno borda porta minimalista",
  "publico-museu": "pessoas gente plateia visitantes multidao figuras exposicao galeria sala",
  "peca-pedestal": "museu exposicao galeria base cordao objeto destaque obra",
  "etiqueta-museu": "legenda ficha placa parede obra exposicao galeria descricao",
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
  "janela-navegador": "imagem site print captura tela computador endereco mockup",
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

type Place = { category: AddCategoryId; section: string };
const sectionLabel = (id: string): Place => {
  const group = ELEMENT_DOCK_GROUPS.find(g => g.id === id)!;
  return { category: group.category, section: group.label };
};

/** Peça que ninguém pôs num grupo ainda: vai para onde outras do mesmo tipo estão. */
function placeByType(el: CanvasElement): Place {
  if (el.type === "image") return sectionLabel("fotos-efeito");
  if (el.type === "text") return sectionLabel("letras");
  if (el.type === "path") return sectionLabel("rabiscos");
  return sectionLabel("formas");
}

const PRESET_PLACE = new Map(ELEMENT_DOCK_GROUPS.flatMap(g => g.presets.map((id): [string, Place] => [id, { category: g.category, section: g.label }])));

const GRAPHIC_SECTIONS: Array<[string, RegExp]> = [
  ["setas", /^gfx-(arrow|paper-plane)/],
  ["linhas", /^gfx-(underline|highlight|circle-hand|burst-rays|wave-divider|diamond-divider)/],
  ["molduras", /^gfx-(box-hand|bracket|corner)/],
  ["baloes", /^gfx-(speech|thought)/],
  ["destaques", /^gfx-(ribbon|tag|bookmark)/],
  ["prender", /^gfx-(tape|pin|notebook)/],
  ["recados", /^gfx-seal/],
  ["texturas", /^gfx-dots/],
];

function placeVector(asset: VectorAsset): Place {
  if (asset.kind === "icon") return { category: "icones", section: asset.group };
  if (asset.kind === "illustration") return { category: "ilustracoes", section: "Em duas cores" };
  return sectionLabel(GRAPHIC_SECTIONS.find(([, match]) => match.test(asset.id))?.[0] ?? "rabiscos");
}

/** O que a varredura dos modelos achou não é objeto: é foto tratada, texto ou retalho de papel. */
function placeObject(object: LibraryObject): Place {
  if (!object.id.startsWith("peca/") || object.kind !== "piece") return { category: "objetos", section: object.group };
  return object.el.type === "shape" ? sectionLabel("papelaria") : placeByType(object.el);
}

let all: AddItem[] | null = null;
export function addItems(): readonly AddItem[] {
  if (all) return all;
  const order = new Map([...PRESET_PLACE.keys()].map((id, i) => [id, i]));
  const presets = [...ELEMENT_PRESETS].sort((a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity));
  all = [
    ...presets.map((p): AddItem => ({
      key: `p:${p.id}`, fav: `pre_${p.id}`, label: p.label, kind: "preset", presetId: p.id,
      ...(PRESET_PLACE.get(p.id) ?? placeByType(p.make("carousel"))),
      words: `${p.label} ${p.id} ${p.id.startsWith("gente-") ? "personagem avatar rosto retrato desenho ilustracao boneco mulher homem " : ""}${PRESET_WORDS[p.id] ?? ""} ${p.id.startsWith("ilustra-") ? `ilustracao desenho editavel ${ILLOS[p.id.replace("ilustra-", "") as IlloId].words}` : ""}`,
    })),
    ...OBJECT_LIBRARY.map((object): AddItem => ({
      key: `o:${object.id}`, fav: `obj_${object.id}`, label: object.label, kind: "object", object,
      ...placeObject(object), words: `${object.label} ${object.group} ${object.keywords}`,
    })),
    ...ALL_VECTOR_ASSETS.map((asset): AddItem => ({
      key: `v:${asset.id}`, fav: asset.id, label: asset.label, kind: "vector", asset,
      ...placeVector(asset), words: `${asset.label} ${asset.group} ${asset.keywords}`,
    })),
    ...studioResources.assets
      .filter(asset => asset.category !== "icons" && !isSigned(asset))
      .map((asset): AddItem => ({
        key: `r:${asset.id}`, fav: `cur_${asset.id}`, label: asset.label, kind: "resource", asset,
        ...(asset.category === "photos" ? { category: "fotos" as const, section: "Fotos prontas" } : { category: "ilustracoes" as const, section: "Feitas à mão" }),
        words: `${asset.label} ${asset.keywords}`,
      })),
  ];
  return all;
}

export type AddSection = { label: string; items: AddItem[] };

/** Ordem das seções de Objetos: o mais usado primeiro. Pasta nova entra no fim, sozinha. */
const OBJECT_ORDER = ["Objetos 3D", "Recortes", "Pinturas antigas", "Adesivos", "Metáforas visuais", "Cenas 3D", "Desenhados na sua paleta", "Com a sua frase", "Cenários e molduras", "Cromados", "Retícula"];
const LAST = "Miçangas de letra";

const sections = new Map<AddCategoryId, AddSection[]>();
/** As seções de uma categoria, com tudo o que há em cada uma. */
export function addSections(category: AddCategoryId): AddSection[] {
  const cached = sections.get(category);
  if (cached) return cached;
  const map = new Map<string, AddItem[]>();
  for (const item of addItems()) if (item.category === category) map.set(item.section, [...(map.get(item.section) ?? []), item]);
  let list = [...map].map(([label, items]) => ({ label, items }));
  if (category === "objetos") {
    const rank = (label: string) => (label === LAST ? 999 : OBJECT_ORDER.includes(label) ? OBJECT_ORDER.indexOf(label) : 500);
    list = list.sort((a, b) => rank(a.label) - rank(b.label));
  }
  sections.set(category, list);
  return list;
}

/** Amostra variada da categoria: uma peça de cada seção, em rodízio. */
export function addSample(category: AddCategoryId, count: number): AddItem[] {
  const list = addSections(category), out: AddItem[] = [];
  for (let i = 0; out.length < count && list.some(s => s.items[i]); i++) for (const s of list) if (s.items[i] && out.length < count) out.push(s.items[i]!);
  return out;
}
