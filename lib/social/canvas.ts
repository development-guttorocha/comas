import type { DashKind } from "./edges";
import type { BrushTip } from "./brush";
import type { SketchStyle } from "./sketch";
import type { WarpKind } from "./warp";
import { SOCIAL_PALETTE_PRESETS } from "./presets";
import { VECTOR_ILLUSTRATIONS, type VectorAsset } from "./vectorCatalog";
import { mesaLayouts } from "./mesaLayouts";
import { nicheObjectById, objectAsIllustration, objectsFor } from "./nicheObjects";
import { ensaioLayouts } from "./ensaioLayouts";
import { cenaLayouts } from "./cenaLayouts";
import { letraLayouts } from "./letraLayouts";
import { dentroLayouts } from "./dentroLayouts";
import { genteLayouts } from "./genteLayouts";
import { entreLayouts } from "./entreLayouts";
import { tracoLayouts } from "./tracoLayouts";
import { interfLayouts } from "./interfLayouts";
import { metaforaLayouts, propSet, type PropSet } from "./metaforaLayouts";
import { diaLayouts } from "./diaLayouts";
import { achadoLayouts } from "./achadoLayouts";
import { museuLayouts } from "./museuLayouts";
import { meiaLayouts, softHeadline } from "./meiaLayouts";
import { photoColorOf, tonalPalette } from "./photoPalette";
import { carryHorizon } from "./perspective";
import { visitor } from "./visitors";
import { teclaLayouts } from "./teclaLayouts";
import { naturezaLayouts } from "./naturezaLayouts";
import { prazerLayouts } from "./prazerLayouts";
import { precoLayouts } from "./precoLayouts";
import { vozLayouts } from "./vozLayouts";
import { figurinhaLayouts, stickerSet, type StickerSet } from "./figurinhaLayouts";
import { doodle } from "./doodles";
import { drawCharacter, PEOPLE, type CharacterLook } from "./characters";
import { ILLO_IDS, illoElements, ILLOS, type IlloId } from "./illustrations";
import { relinkTraces, strokesD } from "./pathPoints";
import { ordemLayouts } from "./ordemLayouts";
import { ideiaLayouts } from "./ideiaLayouts";
import { muralLayouts } from "./muralLayouts";
import { rasgoLayouts } from "./rasgoLayouts";
import { respiroLayouts } from "./respiroLayouts";
import { revistaLayouts } from "./revistaLayouts";
import { isExampleId } from "./cutouts";
import { ideaUrls } from "./ideias";
import { sceneUrls } from "./scenePhotos";
import { tiragemLayouts } from "./tiragemLayouts";
import { costuraLayouts } from "./costuraLayouts";
import { setentaLayouts } from "./setentaLayouts";
import { applyTypeSet, FAMILY_TYPE_SET, typeSetById } from "./typeSets";
import type { TextMix, TextSwash } from "./textMix";
import type { SocialPalette, SocialTheme, TemplatePreset } from "./types";
import { ASPECT_DIMENSIONS, type CompiledSlide, type StudioAspect, type StudioBlockJson } from "./studioTypes";

/**
 * Canvas do Estúdio: cada slide é uma prancheta livre (elementos posicionados em px na base
 * 1080×1350 ou 1080×1920), mas separado em três camadas:
 *  - Conteúdo (`content`): o que se diz, por papel (título, erro, acerto, citação…).
 *  - Composição (`layoutId` + elementos com `role`): como se organiza, em 4 famílias gráficas
 *    (`editorial`, `minimal`, `pop`, `jornal`). Trocar o layout reconstrói os elementos a partir do conteúdo
 *    sem perder o texto; os elementos livres (`role: "free"`) ficam onde a Renata os colocou.
 *  - Estilo (`paletteId` do deck + tokens de cor com contraste WCAG >= 4.5:1): a atmosfera.
 */

/* ---------------------------------------------------------------- tipos */

export type StyleFamily = "meia" | "museu" | "achado" | "tecla" | "natureza" | "prazer" | "preco" | "dia" | "voz" | "figura" | "metafora" | "interf" | "traco" | "entre" | "ordem" | "gente" | "dentro" | "ideia" | "letra" | "rasgo" | "mural" | "respiro" | "cena" | "revista" | "tiragem" | "ensaio" | "mesa" | "costura" | "setenta" | "colagem" | "poster" | "zine" | "duo" | "numerada" | "rosa" | "datilo" | "editorial" | "minimal" | "pop" | "jornal";

export const STYLE_FAMILIES: ReadonlyArray<{
  id: StyleFamily;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: "meia",
    label: "Meia Voz",
    shortLabel: "Meia Voz",
    description: "Post minimalista, em um tom de cor só. Frase calma e segura, sem exclamação. O título da capa tem até seis palavras e termina na palavra mais forte, que aparece enorme; o apoio é uma etiqueta de até quatro palavras. Cada página de dentro traz um título de duas a quatro palavras, que também termina na palavra forte, e um texto de até duas frases curtas, com um trecho em *negrito*. O fecho é um convite simples.",
  },
  {
    id: "museu",
    label: "Exposição",
    shortLabel: "Exposição",
    description: "Post como visita a um museu: uma coisa comum do assunto é exibida em tamanho de estátua. A frase da capa tem até seis palavras e termina na palavra mais forte, que cresce atrás da peça; o apoio é uma cursiva curta, de até quatro palavras. Cada página de dentro é uma parada da visita, com um título de duas a quatro palavras e um texto de até três frases curtas, com um trecho em *negrito*. O fecho convida a voltar ou a trazer alguém.",
  },
  {
    id: "achado",
    label: "Achados",
    shortLabel: "Achados",
    description: "Post de indicação. A capa promete uma lista curta, em até seis palavras, com um objeto fora de lugar no campo e uma linha de apoio que provoca. Cada página de dentro traz um achado: o nome vira título e o texto diz para que serve e quando usar, com um ou dois trechos em *negrito*. Só indique o que existe; na dúvida, fale do hábito e não do nome. O fecho pede para salvar.",
  },
  {
    id: "tecla",
    label: "Mesma Tecla",
    shortLabel: "Mesma Tecla",
    description: "O post fala de repetição e se repete para mostrar: uma palavra aparece três vezes em adesivos ovais e o título termina a frase com humor, em até sete palavras. O mesmo personagem volta em todas as páginas, em moldura, em par, em grade ou em fila. Tom de conversa, frase curta, uma ideia por página, com dois ou três trechos em *negrito* que contam a ideia sozinhos.",
  },
  {
    id: "natureza",
    label: "Natureza-morta",
    shortLabel: "Natureza-morta",
    description: "Um objeto em cima de uma mesa de estúdio conta a ideia: vela no fim, ratoeira armada, castelo de cartas, gelo derretendo. Título de duas a quatro palavras em letra de massinha, que nomeia o problema com o objeto, e um recado curto e irônico escrito à mão. Depois o mesmo objeto volta de perto, entre folhas de texto e em uma cor só, até aparecer gasto ou resolvido. Uma ideia por página, frase seca, sem conselho genérico, sem prometer resultado.",
  },
  {
    id: "prazer",
    label: "Muito Prazer",
    shortLabel: "Muito Prazer",
    description: "Apresentação pessoal com um personagem desenhado que a pessoa monta. Fala em primeira pessoa, com humor leve e detalhe concreto: quem é, como trabalha, de onde veio, do que gosta. Título de duas a cinco palavras e um apoio curto. A capa sai para a segunda página, então as duas primeiras pedem uma frase que continua. Não invente nome, formação, prêmio nem número que a pessoa não informou.",
  },
  {
    id: "preco",
    label: "Preço Bom",
    shortLabel: "Preço Bom",
    description: "Varejo com cara de campanha: uma cor cheia por página, manchete curta que corre em fuga dentro de uma placa escura, produto por cima dela e etiquetas grossas para preço, prazo e condição. Título de duas a quatro palavras. No passo, o corpo pode começar com o preço no formato 'De R$ 89,90 por R$ 59,90.', que vira etiqueta. Nunca invente preço, desconto ou prazo que a pessoa não informou. Sem preço nem desconto para advocacia, saúde e contabilidade.",
  },
  {
    id: "dia",
    label: "Dia Bom",
    shortLabel: "Dia Bom",
    description: "Lifestyle: foto de um momento comum, com uma palavra enorme em bloco passando por trás da pessoa, começo da frase em cursiva por cima e emojis 3D em volta. Título de duas a quatro palavras, com uma palavra forte de até nove letras. O apoio é uma frase curta e próxima, como legenda de amiga."
  },
  {
    id: "voz",
    label: "Voz Alta",
    shortLabel: "Voz Alta",
    description: "A letra é a personagem: ela cobre o rosto em bloco, acende em neon sobre o corpo, anda pelo contorno da pessoa ou cresce até abraçar a cabeça. Pessoa em preto e branco, uma cor forte por post e título muito curto, de no máximo cinco palavras. O apoio é uma frase corrida, que pode dar a volta na pessoa.",
  },
  {
    id: "figura",
    label: "Figurinha",
    shortLabel: "Figurinha",
    description: "Post de criador: cor chapada, pessoa recortada com contorno de adesivo e a frase colada por cima em letra com contorno branco, com a última linha em etiqueta. O gesto da pessoa é a piada e o título responde a ele, em voz de conversa, com no máximo sete palavras. Ícones, estouros e objetos entram como figurinhas.",
  },
  {
    id: "metafora",
    label: "Metáfora",
    shortLabel: "Metáfora",
    description: "Um objeto em preto e branco sobre cor forte faz o papel do problema: balde que vaza, outdoor que ninguém lê, latas com barbante frouxo, pedra parada. O objeto muda de estado até resolver. Título condensado e curto, com uma linha em etiqueta inclinada e um recado à mão. A frase usa o objeto, nunca explica a metáfora.",
  },
  {
    id: "interf",
    label: "Interferência",
    shortLabel: "Interferência",
    description: "Retrato em preto e branco sobre cor chapada e um desenho com contorno por cima, que mostra por fora o que a pessoa sente por dentro: cobra que aperta, raio nos olhos, relógio que derrete, fumaça na cabeça. O desenho muda de página em página. Frase curta e tensa, com a palavra forte a pincel.",
  },
  {
    id: "traco",
    label: "Traço Vivo",
    shortLabel: "Traço Vivo",
    description: "Frase desenhada à mão, em giz ou pincel seco, com letras de tamanhos diferentes e uma palavra em cursiva. A caneta passa por cima da foto em preto e branco: contorna a roupa, solta raios, setas e balões. Poucas cores chapadas. Escreva frases curtas, de fala, com uma palavra forte.",
  },
  {
    id: "entre",
    label: "Entrelinhas",
    shortLabel: "Entrelinhas",
    description: "Uma frase calma em que uma palavra cresce e passa por trás do objeto. Letra reta e itálica na mesma palavra, capital de floreio, tecido, moldura, caderno, placa e lembrete de celular, em duas ou três cores e com muito respiro. Escreva frases de até oito palavras, com uma palavra forte de cinco letras ou mais, e apoio de uma ou duas frases.",
  },
  {
    id: "ordem",
    label: "Palavra de Ordem",
    shortLabel: "Palavra de Ordem",
    description: "Cartaz de rua. Uma frase curta em letra deformada enche a página, com objeto em xilogravura, arame, fita e impressão gasta, em poucas cores fortes. Escreva frases de até sete palavras, com verbo e lado claro, e explique em uma ou duas frases simples.",
  },
  {
    id: "gente",
    label: "Mão de Gente",
    shortLabel: "Mão de Gente",
    description: "O que tem marca de quem fez se destaca. Objeto 3D em cor chapada, título que enche a largura, palavra em miçangas, etiqueta costurada, tinta gasta, menu com cursor e foto com luz vazada. Tom direto e bem-humorado: frase curta com tensão, sem jargão e sem promessa.",
  },
  {
    id: "dentro",
    label: "Por Dentro",
    shortLabel: "Por Dentro",
    description: "O que se vê por fora e o que está por baixo. Objeto 3D com fita de palavras, tinta chapada com trama, varredura de tela com itálico grande e foto com as palavras espalhadas na linha. Tom adulto e acolhedor: frase curta que nomeia um sentimento ou um hábito, sem promessa e sem diagnóstico.",
  },
  {
    id: "ideia",
    label: "Ideia em Cena",
    shortLabel: "Ideia em Cena",
    description: "Uma frase com tensão e uma cena 3D que prova a frase. A cena conta uma história: a bola diante de uma escada sem um degrau, a queda, o vão, o degrau encaixado e a bola no topo. Escreva sobre a etapa que foi pulada no assunto e como voltar a ela, com títulos de até oito palavras que o leitor reconheça em si e textos de uma ou duas frases.",
  },
  {
    id: "letra",
    label: "Letra à Mão",
    shortLabel: "Letra à Mão",
    description: "Título desenhado à mão em linhas curvas, cor chapada, pessoa em preto e branco com contorno vivo e riscos de caneta. Tom adulto, direto e bem-humorado, com títulos de até sete palavras e textos curtos.",
  },
  {
    id: "rasgo",
    label: "Papel Rasgado",
    shortLabel: "Papel Rasgado",
    description: "Manchete condensada em tiras de papel rasgado, uma cor dominante, pessoa recortada com contorno de papel, bilhete na fita e numeração. Tom provocador e claro, com frases curtas de impacto.",
  },
  {
    id: "mural",
    label: "Mural",
    shortLabel: "Mural",
    description: "Fundo escuro com mosaico de fotos do nicho, título grosso e bem junto e uma cor de destaque. Rótulos sobre foto, folha de caderno e lista com miniaturas. Tom de curadoria, com parágrafos curtos.",
  },
  {
    id: "respiro",
    label: "Respiro",
    shortLabel: "Respiro",
    description: "Margens largas, um só destaque por página e muito espaço entre os blocos. Foto dentro da margem, cartão sobre foto, objeto único, lista e frase. Tom calmo e adulto, com títulos de até seis palavras e textos curtos.",
  },
  {
    id: "cena",
    label: "Cena",
    shortLabel: "Cena",
    description: "Foto do nicho na página inteira, com sombra só no lado do texto. Manchete grande, cartaz de filme, coluna lateral, lista e ficha de papel sobre a foto. Tom adulto e fotográfico, com frases curtas.",
  },
  {
    id: "revista",
    label: "Revista",
    shortLabel: "Revista",
    description: "Capa de banca com o assunto do nicho no lugar do nome da revista, objeto em foto de estúdio por cima do título e páginas internas de matéria, sumário, citação e contracapa. Tom adulto e editorial, com espaço para texto mais longo.",
  },
  {
    id: "tiragem",
    label: "Tiragem",
    shortLabel: "Tiragem",
    description: "Cartaz impresso em poucas tintas: objeto do nicho em retícula com a cor fora de registro, marcas de corte, blocos chapados e letra de cartaz que enche a página. Tom adulto e gráfico para qualquer nicho.",
  },
  {
    id: "ensaio",
    label: "Ensaio",
    shortLabel: "Ensaio",
    description: "Objetos com cara de foto de estúdio, luz de janela, crachá, comanda, selo, envelope e folha de papel, com manchete apertada que cruza serifa, sem serifa e cursiva. Tom adulto para qualquer nicho.",
  },
  {
    id: "mesa",
    label: "Mesa Criativa",
    shortLabel: "Mesa Criativa",
    description: "Objetos de mesa e de nicho em adesivo, crachá, envelope, pasta, player, bloco de notas, selo e fichário, com manchete que mistura fontes. Serve a qualquer assunto.",
  },
  {
    id: "costura",
    label: "Ateliê",
    shortLabel: "Ateliê",
    description: "Jeans, xadrez e feltro costurados: remendo em estrela, etiqueta bordada, bastidor, varal, zíper e botões, com objetos do nicho.",
  },
  {
    id: "setenta",
    label: "Anos 70",
    shortLabel: "Anos 70",
    description: "Listras em arco, raios de sol, disco, televisão, fita cassete, letreiro e cardápio em cores quentes, com letra gorda arredondada.",
  },
  {
    id: "colagem",
    label: "Colagem Editorial",
    shortLabel: "Colagem Editorial",
    description: "Campos de cor chapados, manchetes condensadas, serifa itálica, tarjas, grifos, rabiscos e textura de grão.",
  },
  {
    id: "poster",
    label: "Pôster & Recortes",
    shortLabel: "Pôster & Recortes",
    description: "Celular com balões, pixels, papel rasgado, caderno com balão à mão, stickers, pôster com desfoque e objetos desenhados.",
  },
  {
    id: "zine",
    label: "Zine & Papelaria",
    shortLabel: "Zine & Papelaria",
    description: "Cupom fiscal, ingresso destacável, polaroide com fita, letras recortadas, cartão-postal, janela retrô, faixas de aviso e mural de recados.",
  },
  {
    id: "duo",
    label: "Duotone Elétrico",
    shortLabel: "Duotone Elétrico",
    description: "Rosa-magenta e azul-elétrico, fotos tingidas em duas cores, asteriscos gigantes, manchetes em caixas, números enormes sobre padrões, ondas e textura de plástico.",
  },
  {
    id: "numerada",
    label: "Manchete Numerada & Recorte",
    shortLabel: "Numerada & Recorte",
    description: "Fundos chapados que mudam a cada página, manchete curta numerada em caixa-alta, recorte P&B com círculo, explosão ou papel rasgado atrás e rabiscos à mão.",
  },
  {
    id: "rosa",
    label: "Rosa & Bordô",
    shortLabel: "Rosa & Bordô",
    description: "Rosa-claro e bordô, serifa de revista com itálico, letra cursiva, balões de mensagem, janelas de app, passos numerados em tarjas, papel quadriculado, brilhos e post-its.",
  },
  {
    id: "datilo",
    label: "Máquina de Escrever",
    shortLabel: "Máquina de Escrever",
    description: "Cinza, preto e vermelho vivo, letra de máquina de escrever, títulos em tarja preta, citações em itálico, fotos P&B com rabiscos vermelhos, letras gigantes à mão e feixe de luz.",
  },
  {
    id: "editorial",
    label: "Editorial & Caderno",
    shortLabel: "Editorial",
    description: "Papel literário, fichas de dicionário, folha pautada e tipografia de livro.",
  },
  {
    id: "minimal",
    label: "Minimalista & Suíço",
    shortLabel: "Minimalista",
    description: "Muito respiro, fios arquitetônicos precisos e leitura limpa.",
  },
  {
    id: "pop",
    label: "Colagem & Pop",
    shortLabel: "Colagem",
    description: "Tarjas recortadas, post-its, bordas marcadas e energia de pôster.",
  },
  {
    id: "jornal",
    label: "Jornal & Revista",
    shortLabel: "Jornal",
    description: "Fios editoriais finos, capas de revista, números em destaque e fichas de repertório.",
  },
];

export type CanvasColor = keyof SocialPalette | "white" | "black" | "note" | "transparent" | "contrast" | "pop" | "twist" | "paper" | `#${string}`;
export type CanvasFont = "serif" | "sans" | "display" | "hand" | "condensed" | "mono" | "script";
export type CanvasTexture = "none" | "paper" | "grid" | "lines" | "dots" | "grain" | "halftone" | "plastic" | "gingham" | "weave" | "scan" | "stripes" | "pixels";
/** Espessura padrão do contorno de adesivo, em % do corpo da letra. */
export const CONTOUR_THICK = 5.5;
export type TextVariant = "plain" | "pill" | "tarja" | "note" | "card" | "marker" | "label" | "highlight" | "bubble" | "words" | "tags" | "tiles" | "beads" | "beads3d" | "contour";
/** Tinta da letra: gasta, como carimbo velho, ou nítida de um lado e fora de foco do outro. */
export type TextInk = "worn" | "blur" | "copy";
export type CanvasShadow = "none" | "soft" | "hard" | "note";

export type ContentKey =
  | "eyebrow" | "title" | "subtitle" | "body" | "wrongLabel" | "wrong" | "rightLabel" | "right"
  | "note" | "quote" | "author" | "step" | "items" | "cta" | "image";
export type CanvasRole = ContentKey | "chrome" | "decor" | "free";
export type SlideKind = "cover" | "before_after" | "step" | "checklist" | "quote" | "image" | "cta" | "free";
export type SlideContent = Partial<Record<ContentKey, string>> & {
  kind: SlideKind;
  /** Objetos de nicho da página (ids de `nicheObjects.ts` separados por vírgula). */
  art?: string;
  /** Combinação de fontes da página (id de `typeSets.ts`). Vazio = fontes da casa. */
  typeSet?: string;
  /** Fotos de exemplo do nicho (ids de `scenePhotos.ts` separados por vírgula), uma por página. */
  photos?: string;
};
/** O que acompanha o conteúdo sem ser texto: objetos de nicho e combinação de fontes. */
export type SlideLook = Pick<SlideContent, "art" | "typeSet" | "photos">;

/** `turn`: giro de cada cópia em graus, alternando o lado, como folhas empilhadas. */
export type CanvasEcho = { n: number; dx: number; dy: number; fade?: boolean; turn?: number };
export const ECHO_MAX = 12;
/** Cascata válida ou `undefined`, para dados antigos ou corrompidos. */
export function readEcho(value: unknown): CanvasEcho | undefined {
  const e = value as CanvasEcho | undefined;
  if (!e || ![e.n, e.dx, e.dy].every(Number.isFinite)) return undefined;
  const n = Math.min(ECHO_MAX, Math.round(e.n));
  const turn = Number.isFinite(e.turn) ? Math.max(-45, Math.min(45, e.turn!)) : 0;
  return n > 0 && (e.dx || e.dy || turn) ? { n, dx: e.dx, dy: e.dy, ...(e.fade ? { fade: true } : {}), ...(turn ? { turn } : {}) } : undefined;
}

type ElBase = {
  id: string;
  role: CanvasRole;
  part?: number;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  /** Espelha o elemento na horizontal. */
  flipX?: boolean;
  /** Espelha o elemento na vertical. */
  flipY?: boolean;
  /**
   * O usuário mexeu no estilo, na posição ou (fotos) na imagem deste elemento de conteúdo.
   * Ao trocar layout, família ou formato, o que ele mudou é levado para o novo elemento.
   */
  edited?: true;
  /** Travado: não é escolhido por clique na arte (só pela lista de camadas) e não se move. */
  locked?: true;
  /** Repetição em cascata: cópias atrás do elemento, cada uma `dx`/`dy` px mais longe. `fade` apaga as de trás. */
  echo?: CanvasEcho;
  /** Elementos com o mesmo `groupId` são escolhidos, movidos e escalados juntos. */
  groupId?: string;
  /** Peça que atravessa páginas: as cópias com o mesmo `run` mudam juntas e continuam alinhadas na emenda. */
  run?: string;
};

export type CanvasTextEl = ElBase & {
  type: "text";
  text: string;
  font: CanvasFont;
  size: number;
  weight: number;
  color: CanvasColor;
  fill?: CanvasColor;
  /** Etiqueta por linha (`variant: "tags"`): cor das linhas pares. Sem valor, repete `fill`. */
  fillAlt?: CanvasColor;
  /** Contorno de adesivo (`variant: "contour"`): espessura em % do corpo e, se `rimFlat`, sem a sombra embaixo. */
  rim?: number;
  rimFlat?: boolean;
  variant: TextVariant;
  align: "left" | "center" | "right";
  hug?: boolean;
  shadow?: CanvasShadow;
  borderWidth?: number;
  borderColor?: CanvasColor;
  italic?: boolean;
  upper?: boolean;
  list?: "check" | "dot" | "number";
  prefix?: string;
  lineHeight?: number;
  /** Cor do grifo `==texto==` (padrão: mostarda). */
  markColor?: CanvasColor;
  /** Espaçamento entre letras em `em` (ex.: 0.05). Sem valor, o render escolhe pelo estilo. */
  letterSpacing?: number;
  /** Balão de mensagem (`variant: "bubble"`): lado da ponta. Padrão: esquerda. */
  bubbleSide?: "left" | "right";
  /** Balão de mensagem: mostra a ponta no canto de baixo (padrão: true). */
  bubbleTail?: boolean;
  /** A fonte foi escolhida pela pessoa no editor: o tema da marca não a troca. */
  fontPicked?: boolean;
  /**
   * Família do Google Fonts escolhida no editor (ex.: "Playfair Display"). Desenhada no lugar de
   * `font`, que fica como reserva da mesma categoria. Ver `lib/social/webFonts.ts`.
   */
  webFont?: string;
  /** Estilos que a família `webFont` tem no Google Fonts, ex.: "400,400i,700". */
  webFontStyles?: string;
  /** Linha dimensionada pela largura real da fonte (`fontMetrics.ts`), e não pela largura média da casa. `"lines"`: várias linhas já quebradas, e vale a mais comprida. */
  measured?: boolean | "lines";
  /** Linha em curva: graus do arco entre a primeira e a última letra. Positivo sobe no meio, negativo desce. */
  arc?: number;
  /**
   * Letra deformada (`warp.ts`): o texto enche a caixa inteira e passa por uma deformação, desenhado pelos
   * contornos da fonte. `size` só vale enquanto a pessoa digita. Intensidade de -100 a 100; borda e letras soltas de 0 a 100.
   */
  warp?: WarpKind;
  warpAmount?: number;
  warpEdge?: number;
  warpLoose?: number;
  /** Relevo de massinha na letra deformada, de 0 a 100: luz em cima, sombra embaixo e miolo arredondado. */
  clay?: number;
  /** Linhas fora do prumo: cada linha entra ou sai, de 0 a 100. A quebra é a do texto. */
  stagger?: number;
  /** Fio embaixo de cada linha, em % do corpo. */
  lineRule?: number;
  /** Caixa (`variant: "card"`): cantos e folga interna em px. Sem valor, 24 e 26 por 32. */
  corner?: number;
  boxPad?: number;
  /** Borda ondulada da caixa: largura de cada onda em px. Vale no lugar dos cantos. */
  wave?: number;
  /** Contorno tracejado: na beira ou por dentro da caixa, como costura de adesivo. */
  dash?: DashKind;
  /** Caixa oval, no lugar do retângulo. */
  oval?: true;
  /** Texto corrido alinhado nos dois lados. `"spread"`: cada linha, até a última, vai de ponta a ponta. */
  justify?: boolean | "spread";
  /** Placa atrás da letra deformada, com a mesma forma: cor e folga (px). */
  plate?: CanvasColor;
  platePad?: number;
  /** Preço de vitrine (`price.ts`): cifrão, centavos e complemento pequenos em volta do número. */
  price?: boolean;
  /** Risco por cima do texto, como o do preço antigo. */
  struck?: boolean;
  /** Espessura (px) da etiqueta: uma borda sólida embaixo da caixa, na cor `borderColor`. */
  slab?: number;
  /**
   * Texto que segue um traço: `d` no mesmo formato do desenho livre (0–1000 na caixa), com pontos editáveis.
   * A letra encolhe quando a frase é maior que o traço; `spread` espalha a frase de uma ponta à outra.
   */
  follow?: string;
  /** Brilho neon em volta da letra, de 0 a 100, na cor `glowColor` (vazio: a da letra). */
  glow?: number;
  glowColor?: CanvasColor;
  /** Contorno da letra por cima de tudo: aparece onde uma pessoa ou objeto cobre a palavra. */
  frontLine?: boolean;
  /** Texto corrido em colunas (2 a 4). */
  columns?: number;
  /** Letra desenhada (`sketch.ts`): o texto vira traços de giz, pincel ou caneta e enche a caixa. Cada letra pode ser ajustada sozinha. */
  sketch?: SketchStyle;
  /** Espalha as palavras de cada linha de uma ponta à outra da caixa. */
  spread?: boolean;
  /** Tinta gasta ou desfocada. Vale para o texto livre e para o contorno de adesivo. */
  ink?: TextInk;
  /** Letra capitular: a primeira letra do texto ocupa três linhas. `family` vazio usa a fonte do próprio texto. */
  dropCap?: { family?: string; weight?: number };
  /** Duas letras no mesmo texto (`textMix.ts`): metade da palavra ou uma palavra sim, outra não. */
  mix?: TextMix;
  /** Primeira letra em cursiva de floreio. */
  swash?: TextSwash;
};

/** Peças da Mesa Criativa, do Ateliê e do Anos 70: usam `fill` como cor principal e `borderColor` como segunda cor. */
export type MesaShape =
  | "sticker" | "lanyard" | "envelope-back" | "envelope-front" | "folder" | "star-puffy" | "player" | "pushpin" | "paper-clip"
  | "binder-rings" | "pocket" | "postage" | "ornament" | "ghost-text" | "barcode" | "punched"
  | "fabric" | "star-patch" | "woven-label" | "hoop" | "measure-tape" | "sew-button" | "zipper" | "hang-tag" | "clothespin" | "needle-thread" | "care-symbols"
  | "arches" | "sunrays" | "stripe-turn" | "checker" | "vinyl" | "retro-tv" | "cassette" | "bulb-sign" | "scallop"
  | "object-photo" | "backdrop" | "window-light" | "plinth"
  | "ink-object" | "dot-fade" | "crop-marks" | "ink-bar"
  | "scrap" | "rip" | "ticks" | "loop" | "swash" | "fade"
  | "ribbon-wave" | "ribbon-front" | "ribbon-back" | "veil"
  | "select-frame" | "menu" | "patch-oval" | "patch-tag"
  | "cut-object" | "print-wear" | "barbed-wire" | "clear-tape" | "ring-stamp"
  | "alert" | "menu-bar" | "search-pill" | "text-select" | "bracket-tag";
export const MESA_SHAPES: readonly MesaShape[] = [
  "sticker", "lanyard", "envelope-back", "envelope-front", "folder", "star-puffy", "player", "pushpin", "paper-clip",
  "binder-rings", "pocket", "postage", "ornament", "ghost-text", "barcode", "punched",
  "fabric", "star-patch", "woven-label", "hoop", "measure-tape", "sew-button", "zipper", "hang-tag", "clothespin", "needle-thread", "care-symbols",
  "arches", "sunrays", "stripe-turn", "checker", "vinyl", "retro-tv", "cassette", "bulb-sign", "scallop",
  "object-photo", "backdrop", "window-light", "plinth",
  "ink-object", "dot-fade", "crop-marks", "ink-bar",
  "scrap", "rip", "ticks", "loop", "swash", "fade",
  "ribbon-wave", "ribbon-front", "ribbon-back", "veil",
  "select-frame", "menu", "patch-oval", "patch-tag",
  "cut-object", "print-wear", "barbed-wire", "clear-tape", "ring-stamp",
  "alert", "menu-bar", "search-pill", "text-select", "bracket-tag",
];
export const isMesaShape = (shape: string): shape is MesaShape => (MESA_SHAPES as readonly string[]).includes(shape);

export type CanvasShapeEl = ElBase & {
  type: "shape";
  shape:
    | "rect" | "circle" | "line" | "arrow" | "tape" | "underline" | "frame" | "notebook-margin" | "badge-star" | "quote-mark"
    | "burst" | "asterisk" | "scribble" | "squiggle" | "crown" | "bolt" | "strike"
    | "phone" | "sparkle" | "pixels" | "plus" | "torn" | "bubble" | "blob"
    | "receipt" | "ticket" | "stamp" | "dashed"
    | "asterisk-bold" | "glyph-grid" | "ripples"
    | "hatch" | "star-sketch" | "zigzag" | "chart-arrow"
    | "flames" | "hands" | "beam"
    | MesaShape;
  fill: CanvasColor;
  /**
   * Caractere repetido pelo padrão `glyph-grid` (ex.: "*", "?", "$"), palavra repetida em `ghost-text`
   * e nas fitas (`ribbon-*`), textura do véu (`veil`)
   * ou id do objeto desenhado em `sticker` (ver `nicheObjects.ts`).
   */
  glyph?: string;
  radius?: number;
  opacity?: number;
  shadow?: CanvasShadow;
  borderWidth?: number;
  borderColor?: CanvasColor;
  /** Retângulo e círculo: borda ondulada (largura da onda em px) e contorno tracejado. */
  wave?: number;
  dash?: DashKind;
  /** Retângulo e moldura: o alto vira meio círculo, como um arco de porta. */
  arch?: true;
  /** Moldura de um fio só, sem a linha de dentro. */
  single?: true;
  /** Círculo esticado vira oval, no lugar da pílula. */
  oval?: true;
};

/**
 * Como a forma usa `borderWidth`/`borderColor`:
 * - "stroke": a forma é um traço (rabisco, seta, linha…). A cor do traço é `fill`
 *   e a espessura é `borderWidth` (padrão em `SHAPE_STROKE_WIDTH`).
 * - "outline": a forma é chapada; `borderWidth`/`borderColor` desenham um contorno opcional.
 * - "none": a forma não tem traço nem contorno.
 */
export type ShapeStrokeKind = "stroke" | "outline" | "none";

/** Espessura padrão do traço das formas "stroke" (undefined = calculada pelo tamanho da forma). */
export const SHAPE_STROKE_WIDTH: Partial<Record<CanvasShapeEl["shape"], number>> = {
  hatch: 7,
  "star-sketch": 5,
  zigzag: 6,
  "chart-arrow": 10,
  scribble: 6,
  squiggle: 26,
  crown: 6,
  bolt: 9,
  strike: 9,
  arrow: 9,
  underline: 9,
  plus: 7,
  bubble: 5,
  frame: 2,
  "notebook-margin": 2.5,
  ripples: 26,
  flames: 6,
  hands: 6,
};

const STROKE_SHAPES = new Set<CanvasShapeEl["shape"]>([
  ...(Object.keys(SHAPE_STROKE_WIDTH) as CanvasShapeEl["shape"][]),
  "line",
  "dashed",
]);
const PLAIN_SHAPES = new Set<CanvasShapeEl["shape"]>(["pixels", "blob", "tape", "glyph-grid", "beam", ...MESA_SHAPES]);

export function shapeStrokeKind(shape: CanvasShapeEl["shape"]): ShapeStrokeKind {
  if (STROKE_SHAPES.has(shape)) return "stroke";
  if (PLAIN_SHAPES.has(shape)) return "none";
  return "outline";
}

/** Espessura efetiva do traço de uma forma "stroke". */
export function shapeStrokeWidth(el: Pick<CanvasShapeEl, "shape" | "w" | "h" | "borderWidth">): number {
  if (el.borderWidth !== undefined) return el.borderWidth;
  return SHAPE_STROKE_WIDTH[el.shape] ?? Math.max(2, Math.min(el.w, el.h));
}

export type CanvasImageEl = ElBase & {
  type: "image";
  src: string;
  /** Non-destructive crop string serialized by lib/mediaCrop.ts (`x,y,w,h`). */
  crop?: string;
  /** Original image source when a local background cutout has been applied. */
  backgroundOriginalSrc?: string;
  fit?: "contain";
  /** Tratamento de foto: preto e branco contrastado (recorte de colagem), duotone, carimbo (só duas tintas, sem meio-tom) ou um tom só (a foto inteira na cor de `duoDark`, com todo o detalhe). */
  tone?: "bw" | "duo" | "stamp" | "tint";
  /** Carimbo: quanto da foto vira tinta clara, 0–100 (padrão 50). */
  stampLevel?: number;
  /** Duotone: cor das luzes (padrão `accent`). */
  duoLight?: CanvasColor;
  /** Duotone: cor das sombras (padrão `primary`). */
  duoDark?: CanvasColor;
  /** Enquadramento dentro da moldura: ponto da foto que fica à vista, 0–100 (padrão 50 = centro). */
  focusX?: number;
  focusY?: number;
  /** Aproximação dentro da moldura, 1–4 (padrão 1 = foto inteira cobrindo a moldura). */
  zoom?: number;
  /** Escurecimento por cima da foto, 0–0.9. */
  overlay?: number;
  /** Sombra só no lado do texto: pé, alto, os dois ou coluna da esquerda. */
  shade?: PhotoShade;
  /** Opacidade da foto, 0–1 (padrão 1). */
  opacity?: number;
  radius?: number;
  shadow?: CanvasShadow;
  /** Contorno desenhado em volta da foto (ex.: polaroide), em px. */
  borderWidth?: number;
  borderColor?: CanvasColor;
  /** Contorno que segue o recorte (foto sem fundo), em px, na cor de `borderColor`. */
  cutline?: number;
  /**
   * Foto dentro de uma forma (lib/social/photoMask.ts). Sem máscara, a foto é um retângulo
   * (com `radius`). Em `"phone"`, a foto vira a tela de um celular cuja moldura usa `borderColor`
   * e, se houver, `borderWidth` como espessura. Em `"browser"`, vira a página aberta numa janela de navegador.
   */
  mask?: PhotoMask;
  /** Objetos de nicho (ids separados por vírgula) mostrados enquanto não há foto. */
  art?: string;
  /** Mostra os objetos de `art` como foto (e não como adesivo desenhado). */
  artPhoto?: boolean;
  /** Cor da parede do estúdio atrás do objeto de `art` (padrão: um tom claro da paleta). */
  artWall?: CanvasColor;
  /** Mostra os objetos de `art` impressos em retícula. */
  artInk?: boolean;
  /** Textura por cima da foto (só onde há foto): grão de impressão ou retícula. */
  texture?: "grain" | "halftone" | "weave" | "scan";
  /** Por onde a textura começa a sumir: ela fica cheia deste lado e some até o outro. */
  textureFade?: "top" | "bottom" | "left" | "right";
  /** Linha do horizonte, em px da página: a figura encolhe ao subir e cresce ao descer (lib/social/perspective.ts). */
  horizon?: number;
  /** Foto deitada: a imagem gira dentro da moldura, que continua reta. */
  turn?: 90 | 180 | 270;
  /** Janela de navegador (`mask: "browser"`): o que está escrito na barra de endereço. */
  address?: string;
};

export type PhotoShade = "bottom" | "top" | "ends" | "left" | "head" | "foot";

/** Onde a sombra já garante leitura de texto claro, em fração da foto (`x`, `y` do centro do texto). */
export function photoIsDarkAt(img: Pick<CanvasImageEl, "src" | "overlay" | "shade" | "x" | "y" | "w" | "h">, cx: number, cy: number): boolean {
  if (!img.src) return false;
  if ((img.overlay ?? 0) >= 0.25) return true;
  const x = (cx - img.x) / img.w;
  const y = (cy - img.y) / img.h;
  if (img.shade === "left") return x <= 0.6;
  if (img.shade === "head") return y <= 0.26;
  if (img.shade === "foot") return y >= 0.88;
  if (img.shade === "bottom") return y >= 0.54 || y <= 0.13;
  if (img.shade === "top") return y <= 0.38 || y >= 0.84;
  return img.shade === "ends" && (y >= 0.54 || y <= 0.36);
}

export type PhotoMask = "circle" | "oval" | "arch" | "blob" | "torn" | "star" | "burst" | "heart" | "head" | "phone" | "browser";

export type CanvasIconEl = ElBase & {
  type: "icon";
  iconId: string;
  label?: string;
  /** SVG `<path d="..." />` commands (rendered inside `viewBox`, default `0 0 24 24`). */
  paths: string[];
  /** Optional secondary accent paths rendered in `accentColor` (for multi-tone illustrations). */
  accentPaths?: string[];
  viewBox?: string;
  color: CanvasColor;
  accentColor?: CanvasColor;
  strokeWidth?: number;
  fillMode?: "stroke" | "fill";
  opacity?: number;
};

/**
 * Traço à mão livre (caneta). `d` é um path SVG normalizado num viewBox 0..1000
 * relativo à caixa x/y/w/h: o traço escala com a caixa, a espessura não.
 */
export type CanvasPathEl = ElBase & {
  type: "path";
  d: string;
  color: CanvasColor;
  /** Espessura do traço em px do slide (não escala com a caixa). */
  strokeWidth: number;
  /** Opacidade do traço, 0–1 (padrão 1). Marcador usa ~0.5. */
  opacity?: number;
  /** Tremor do traço, 0 = liso. */
  roughness?: number;
  /** Ponta do desenho. Vazio é o traço liso da caneta. */
  tip?: BrushTip;
  /** Sombra de cor deslocada, 0 a 100. */
  shade?: number;
  /** Riscado por dentro da forma: distância entre as linhas, em px. */
  hatch?: number;
  /** Id da foto que este traço contorna: sai junto quando a foto é trocada. */
  over?: string;
  /** Cor de dentro: o traço vira uma forma pintada, com a linha por cima. */
  fill?: CanvasColor;
  /** O último ponto volta ao primeiro. */
  closed?: boolean;
  /** Liga os pontos em linha reta, com quina. */
  sharp?: boolean;
  /** Contorno do próprio traço: cobra, fita, fumaça. Onde ele cruza, a volta de cima cobre a de baixo. */
  edge?: { color: CanvasColor; width: number };
  /** Afina a ponta, de -100 (o começo) a 100 (o fim). */
  taper?: number;
  /** Tracinhos no meio do traço grosso. */
  dash?: CanvasColor;
  /** Traço grosso sem arremate nas pontas, para emendar com outro que passa por trás. */
  butt?: boolean;
  /** Receita do personagem de que esta parte é o rosto: dela o editor redesenha o grupo inteiro. */
  person?: CharacterLook;
};

export type CanvasElement = CanvasTextEl | CanvasShapeEl | CanvasImageEl | CanvasIconEl | CanvasPathEl;

export type CanvasSlide = {
  id: string;
  layoutId: string;
  background: CanvasColor;
  texture: CanvasTexture;
  content: SlideContent;
  elements: CanvasElement[];
  /** Página sem modelo: formato em que foi desenhada. É a medida para trocar de formato e voltar sem encolher. */
  native?: StudioAspect;
};

export type StudioCanvas = { version: 1; paletteId: string; slides: CanvasSlide[] };

/* ---------------------------------------------------------------- medidas */

/** Margem de respiro: nada sai dela ao arrastar. */
export const CANVAS_MARGIN = 56;
export const CANVAS_SIZE: Record<StudioAspect, { width: number; height: number }> = ASPECT_DIMENSIONS;

export type Frame = { x: number; y: number; w: number; h: number };

/** Área útil do layout (Stories reservam o topo e o rodapé da interface do Instagram). */
export function contentFrame(aspect: StudioAspect): Frame {
  const { width, height } = CANVAS_SIZE[aspect];
  const top = aspect === "story" ? 230 : 104;
  const bottom = aspect === "story" ? 260 : 124;
  return { x: 96, y: top, w: width - 192, h: height - top - bottom };
}

/** Mantém o elemento inteiro dentro da margem de respiro (considerando o tamanho, não a rotação). */
export function clampToMargin(el: Pick<ElBase, "x" | "y" | "w" | "h">, aspect: StudioAspect, margin = CANVAS_MARGIN) {
  const { width, height } = CANVAS_SIZE[aspect];
  const w = Math.min(el.w, width - margin * 2);
  const h = Math.min(el.h, height - margin * 2);
  return {
    w,
    h,
    x: Math.round(Math.min(Math.max(el.x, margin), width - margin - w)),
    y: Math.round(Math.min(Math.max(el.y, margin), height - margin - h)),
  };
}

/* ---------------------------------------------------------------- cor & contraste WCAG */

export const BRAND_PALETTE_ID = "brand";
export const CANVAS_PALETTES = SOCIAL_PALETTE_PRESETS;
export const DEFAULT_PALETTE_ID = CANVAS_PALETTES[0]!.id;

export function paletteById(id: string | undefined, theme?: Pick<SocialTheme, "palette"> | null): SocialPalette {
  if (id === BRAND_PALETTE_ID && theme?.palette) return theme.palette;
  const fromPhoto = photoColorOf(id);
  if (fromPhoto) return tonalPalette(fromPhoto);
  return (CANVAS_PALETTES.find(p => p.id === id) ?? CANVAS_PALETTES[0]!).palette;
}

/** Paleta sugerida por editoria (o deck pode trocar depois). */
export const PRESET_PALETTE: Record<TemplatePreset, string> = {
  repertorio_banca: "indigo_mostarda",
  before_after: "indigo_lavanda",
  cycle_steps: "bordo_reta_final",
  radar_temas: "terracota_historia",
  quick_tip: "rosa_manifesto",
};

function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 1;
  const n = parseInt(m[1]!, 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
}

/** Razão de contraste WCAG 2.1 entre duas cores hexadecimais (1 a 21). */
export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = luminance(hexA);
  const l2 = luminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const FIXED: Record<string, string> = {
  white: "#FFFFFF",
  black: "#120E1A",
  note: "#F8E07A",
  transparent: "transparent",
};

/**
 * Resolve um token de cor. `contrast` escolhe automaticamente a tinta da marca (`primary`),
 * tinta editorial escura (`#120E1A`) ou branco (`#FFFFFF`), garantindo contraste WCAG AA >= 4.5:1
 * contra qualquer cor de fundo (`behind`). `pop` faz o mesmo com a cor mais viva da paleta.
 */
export function resolveColor(token: CanvasColor | undefined, palette: SocialPalette, behind?: string): string {
  if (!token) return "transparent";
  if (/^#[\da-f]{6}$/i.test(token)) return token;
  if (token === "contrast") {
    const bg = behind && behind !== "transparent" ? behind : palette.background;
    if (contrastRatio(palette.primary, bg) >= 5.5) return palette.primary;
    const cBlack = contrastRatio(FIXED.black!, bg);
    const cDeep = contrastRatio("#08060E", bg);
    const cWhite = contrastRatio("#FFFFFF", bg);
    if (cWhite >= cDeep) return "#FFFFFF";
    return cBlack >= 4.55 ? FIXED.black! : "#08060E";
  }
  if (token === "pop" || token === "twist") {
    // A cor mais viva da paleta que ainda se lê sobre o fundo; sem nenhuma, a tinta de contraste. `twist` começa pela segunda cor.
    const bg = behind && behind !== "transparent" ? behind : palette.background;
    const vivid = (token === "pop" ? [palette.accent, palette.accentSoft, palette.surface] : [palette.accentSoft, palette.accent, palette.surface]).find(c => contrastRatio(c, bg) >= 4.5);
    return vivid ?? resolveColor("contrast", palette, bg);
  }
  if (token === "paper") {
    // O tom claro da paleta (creme, não branco) sobre fundo escuro; se não se lê ali, a tinta de contraste.
    const bg = behind && behind !== "transparent" ? behind : palette.primary;
    return contrastRatio(palette.background, bg) >= 4.5 ? palette.background : resolveColor("contrast", palette, bg);
  }
  if (token in FIXED) return FIXED[token]!;
  return palette[token as keyof SocialPalette] ?? "transparent";
}

export const FONT_STACK: Record<CanvasFont, string> = {
  serif: "var(--font-studio-serif), Georgia, 'Times New Roman', serif",
  sans: "var(--font-dm-sans), 'DM Sans', system-ui, sans-serif",
  display: "var(--font-studio-display), 'Archivo Black', Impact, system-ui, sans-serif",
  hand: "var(--font-studio-hand), 'Caveat', 'Comic Sans MS', cursive",
  condensed: "var(--font-studio-condensed), 'Anton', 'Oswald', Impact, sans-serif",
  mono: "var(--font-studio-mono), 'Space Mono', 'Courier New', monospace",
  script: "var(--font-studio-script), 'Great Vibes', 'Brush Script MT', cursive",
};

/** Pesos que cada família realmente tem (ver `app/(pt)/layout.tsx`). Fora daqui o navegador inventa negrito. */
export const FONT_WEIGHTS: Record<CanvasFont, number[]> = {
  serif: [300, 400, 500, 600, 700, 800, 900],
  sans: [300, 400, 500, 600, 700, 800, 900],
  display: [400],
  hand: [400, 500, 600, 700],
  condensed: [400],
  mono: [400, 700],
  script: [400],
};

/* ---------------------------------------------------------------- ids */

let counter = 0;
export const uid = (prefix = "el") => `${prefix}_${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/* ---------------------------------------------------------------- construtores & medição óptica */

type TextOpts = Partial<Omit<CanvasTextEl, "type" | "id" | "role" | "text" | "x" | "y" | "w" | "h">>;
export function textEl(role: CanvasRole, text: string, box: Frame, opts: TextOpts = {}): CanvasTextEl {
  return {
    id: uid("t"),
    type: "text",
    role,
    text,
    x: Math.round(box.x),
    y: Math.round(box.y),
    w: Math.round(box.w),
    h: Math.round(box.h),
    rotation: 0,
    font: "sans",
    size: 40,
    weight: 500,
    color: "contrast",
    variant: "plain",
    align: "left",
    lineHeight: 1.2,
    ...opts,
  };
}

export function shapeEl(
  role: CanvasRole,
  shape: CanvasShapeEl["shape"],
  box: Frame,
  fill: CanvasColor,
  opts: Partial<CanvasShapeEl> = {},
): CanvasShapeEl {
  return {
    id: uid("s"),
    type: "shape",
    role,
    shape,
    fill,
    x: Math.round(box.x),
    y: Math.round(box.y),
    w: Math.round(box.w),
    h: Math.round(box.h),
    rotation: 0,
    ...opts,
  };
}

export function imageEl(role: CanvasRole, src: string, box: Frame, opts: Partial<CanvasImageEl> = {}): CanvasImageEl {
  return {
    id: uid("i"),
    type: "image",
    role,
    src,
    x: Math.round(box.x),
    y: Math.round(box.y),
    w: Math.round(box.w),
    h: Math.round(box.h),
    rotation: 0,
    ...opts,
  };
}

export function iconEl(
  role: CanvasRole,
  iconId: string,
  paths: string[],
  box: Frame,
  opts: Partial<Omit<CanvasIconEl, "type" | "id" | "role" | "iconId" | "paths" | "x" | "y" | "w" | "h">> = {},
): CanvasIconEl {
  return {
    id: uid("v"),
    type: "icon",
    role,
    iconId,
    paths,
    x: Math.round(box.x),
    y: Math.round(box.y),
    w: Math.round(box.w),
    h: Math.round(box.h),
    rotation: 0,
    color: "contrast",
    strokeWidth: 1.85,
    fillMode: "stroke",
    viewBox: "0 0 24 24",
    ...opts,
  };
}

/** Letras em peças (recorte, miçanga) e palavras em etiqueta ocupam mais largura do que a letra solta. */
export function variantCharFactor(variant: TextVariant, factor: number): number {
  return variant === "tiles" ? 1.08 : variant === "beads" ? 1.14 : variant === "beads3d" ? 1.02 : variant === "words" ? factor + 0.16 : factor;
}

/**
 * Estima a altura óptica real de um bloco de texto levando em conta largura útil,
 * família tipográfica, caixa-alta, listas e preenchimento interno da variante.
 */
export function measureTextHeight(
  rawText: string,
  opts: {
    w: number;
    size: number;
    font?: CanvasFont;
    lineHeight?: number;
    variant?: TextVariant;
    upper?: boolean;
    list?: "check" | "dot" | "number";
    minH?: number;
    maxH?: number;
    /** Espaçamento extra entre letras, em `em`. */
    letterSpacing?: number;
  },
): number {
  const plain = stripMarks(rawText).trim();
  const variant = opts.variant ?? "plain";
  const padX =
    variant === "note" ? 76 : variant === "card" ? 68 : variant === "bubble" ? 76 : variant === "tarja" || variant === "marker" ? 56 : variant === "pill" ? 52 : variant === "label" ? 44 : variant === "highlight" ? 24 : 8;
  const padY =
    variant === "note" ? 72 : variant === "card" ? 52 : variant === "bubble" ? 48 : variant === "tarja" ? 36 : variant === "marker" ? 40 : variant === "pill" ? 26 : variant === "label" ? 26 : variant === "highlight" ? 14 : 8;

  if (!plain) {
    const emptyH = opts.size + padY;
    return Math.min(opts.maxH ?? emptyH, Math.max(opts.minH ?? 0, emptyH));
  }

  const font = opts.font ?? "sans";
  const factorOf = (f: CanvasFont) =>
    f === "display" ? 0.62 : f === "hand" || f === "script" ? 0.44 : f === "serif" ? 0.5 : f === "condensed" ? 0.4 : f === "mono" ? 0.62 : 0.51;
  // Trechos `{fonte|…}` com outra fonte: média ponderada da largura das letras (aproximação).
  let baseFactor = factorOf(font);
  const runs = parseMarks(rawText);
  if (runs.some(r => r.font && r.font !== font)) {
    let chars = 0;
    let weighted = 0;
    for (const r of runs) {
      chars += r.text.length;
      weighted += r.text.length * factorOf(r.font ?? font);
    }
    if (chars > 0) baseFactor = weighted / chars;
  }
  const charFactor = variantCharFactor(variant, Math.max(0.2, (opts.upper ? baseFactor + 0.06 : baseFactor) + (opts.letterSpacing ?? 0)));
  const listIndent = opts.list ? opts.size * 1.15 : 0;
  const availW = Math.max(110, opts.w - padX - listIndent);
  const maxChars = Math.max(5, Math.floor(availW / (opts.size * charFactor)));

  const paragraphs = plain.split("\n").filter(l => l.trim().length > 0);
  let totalLines = 0;
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    let lines = 1;
    let cur = 0;
    for (const word of words) {
      const next = cur === 0 ? word.length : cur + 1 + word.length;
      if (cur > 0 && next > maxChars) {
        lines++;
        cur = word.length;
      } else {
        cur = next;
      }
    }
    totalLines += lines;
  }

  const lh = opts.lineHeight ?? 1.2;
  const listGaps = opts.list && paragraphs.length > 1 ? (paragraphs.length - 1) * Math.round(opts.size * 0.36) : 0;
  const rawH = Math.ceil(totalLines * opts.size * lh + padY + listGaps + 8);
  return Math.min(opts.maxH ?? 9999, Math.max(opts.minH ?? 0, rawH));
}

/** Centraliza um grupo vertical opticamente (levemente acima do centro matemático). */
function opticalStartY(f: Frame, totalH: number, bias = 0.44): number {
  return Math.round(f.y + Math.max(0, (f.h - totalH) * bias));
}

/* ---------------------------------------------------------------- layouts (15 modelos · 3 famílias) */

export type LayoutCtx = { aspect: StudioAspect; W: number; H: number; f: Frame };
export type LayoutResult = { background: CanvasColor; texture: CanvasTexture; elements: CanvasElement[] };
export type LayoutDef = {
  id: string;
  family: StyleFamily;
  label: string;
  hint: string;
  kinds: SlideKind[];
  build: (c: SlideContent, ctx: LayoutCtx) => LayoutResult;
};

export const first = (...values: Array<string | undefined>) => values.find(v => v && v.trim())?.trim() ?? "";
const mainText = (c: SlideContent) => first(c.title, c.quote, c.body, c.items);
const supportText = (c: SlideContent) => {
  const used = mainText(c);
  return (
    [c.subtitle, c.body, c.quote, c.items ? c.items.split("\n").map(l => `• ${l}`).join("\n") : undefined, c.note]
      .filter((v): v is string => Boolean(v && v.trim() && v.trim() !== used && !(c.items && v === c.items)))
      .slice(0, 1)[0] ?? ""
  );
};

/** Rodapé editorial com assinatura @textoemciclo e paginação. */
function chrome(ctx: LayoutCtx, color: CanvasColor = "contrast"): CanvasElement[] {
  const y = ctx.H - (ctx.aspect === "story" ? 206 : 88);
  return [
    textEl("chrome", "{{handle}}", { x: ctx.f.x, y, w: 460, h: 40 }, { size: 24, weight: 600, color, lineHeight: 1 }),
    textEl("chrome", "{{counter}}", { x: ctx.W - ctx.f.x - 220, y, w: 220, h: 40 }, { size: 24, weight: 700, color, align: "right", lineHeight: 1 }),
  ];
}

/** Escolhe um objeto desenhado do catálogo que combine com o texto (ou um fixo pelo tamanho do texto). */
export function pickIllustration(text: string, nicheArt?: string): VectorAsset {
  if (nicheArt) {
    const own = objectAsIllustration(objectsFor(nicheArt, text, 1)[0]);
    if (own) return own;
  }
  const words = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter(w => w.length > 3);
  let best: VectorAsset | undefined;
  let bestScore = 0;
  for (const asset of VECTOR_ILLUSTRATIONS) {
    const keys = asset.keywords.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const score = words.reduce((acc, w) => acc + (keys.includes(w) ? 1 : 0), 0);
    if (score > bestScore) {
      best = asset;
      bestScore = score;
    }
  }
  if (best) return best;
  const hash = [...text].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return VECTOR_ILLUSTRATIONS[hash % VECTOR_ILLUSTRATIONS.length]!;
}

/** Rodapé da Colagem Editorial: assinatura e paginação em mono caixa-alta. */
function colagemChrome(ctx: LayoutCtx): CanvasElement[] {
  const y = ctx.H - (ctx.aspect === "story" ? 206 : 88);
  return [
    textEl("chrome", "{{handle}}", { x: ctx.f.x, y, w: 460, h: 40 }, { font: "mono", size: 22, weight: 700, upper: true, lineHeight: 1 }),
    textEl("chrome", "{{counter}}", { x: ctx.W - ctx.f.x - 220, y, w: 220, h: 40 }, { font: "mono", size: 22, weight: 700, align: "right", lineHeight: 1 }),
  ];
}

/** Quebra uma lista (uma ideia por linha), tirando marcadores. */
export const listLines = (text: string) =>
  text
    .split("\n")
    .map(t => t.replace(/^[•\-–✓]\s*/, "").trim())
    .filter(Boolean);

/** Mede o tamanho que faz uma manchete caber em caixas por linha (no máximo `maxLines` linhas e `maxH` px). */
function fitBoxed(text: string, w: number, start: number, maxLines: number, maxH: number): { size: number; h: number } {
  let size = start;
  const lines = (s: number) => splitChunks(text, Math.max(4, Math.floor((w - 44) / (s * 0.5))), 99).length;
  const height = (s: number) => Math.min(lines(s), maxLines) * (Math.round(s * 1.04 + 22) + 4);
  while (size > 40 && (lines(size) > maxLines || height(size) > maxH)) size -= 4;
  return { size, h: height(size) };
}

/** Manchete quebrada em linhas, cada uma numa caixa de cor justa ao texto (como tarjas recortadas). */
function boxedLines(
  els: CanvasElement[],
  role: CanvasRole,
  text: string,
  box: Frame,
  o: { size: number; fill: CanvasColor; align: "left" | "right" | "center"; maxLines?: number },
): number {
  const maxLines = o.maxLines ?? Math.max(1, Math.round(box.h / (Math.round(o.size * 1.04 + 22) + 4)));
  const raw = splitChunks(text, Math.max(4, Math.floor((box.w - 44) / (o.size * 0.5))), maxLines);
  const lines: string[] = [];
  raw.forEach((ln, i) => {
    if (ln.length <= 2 && i < raw.length - 1) raw[i + 1] = `${ln} ${raw[i + 1]}`;
    else lines.push(ln);
  });
  const lineH = Math.round(o.size * 1.04 + 22);
  let y = box.y;
  lines.forEach((ln, i) => {
    els.push(textEl(role, ln, { x: box.x, y, w: box.w, h: lineH }, { part: i, font: "condensed", size: o.size, weight: 400, upper: true, variant: "label", hug: true, fill: o.fill, align: o.align, lineHeight: 1.0 }));
    y += lineH + 4;
  });
  return y;
}

/** Manchete numerada da família Numerada: "1." numa linha e a frase curta em caixa-alta pesada logo abaixo. */
function numHeadline(els: CanvasElement[], c: SlideContent, ctx: LayoutCtx, wFrac: number): number {
  const { f } = ctx;
  const head = first(c.title, c.quote, c.body) || "Uma ideia por vez";
  const role: ContentKey = c.title ? "title" : c.quote ? "quote" : "body";
  const w = Math.round(f.w * wFrac);
  let y = f.y - 20;
  if (c.eyebrow) {
    els.push(textEl("eyebrow", c.eyebrow, { x: f.x, y, w, h: 34 }, { font: "mono", size: 20, weight: 700, upper: true, lineHeight: 1.2 }));
    y += 44;
  }
  let size = head.length <= 18 ? 120 : head.length <= 34 ? 100 : head.length <= 60 ? 78 : 60;
  const longest = Math.max(4, ...head.split(/\s+/).map(word => word.length));
  size = Math.max(40, Math.min(size, Math.floor(w / (longest * 0.8))));
  let h = measureTextHeight(head, { w, size, font: "display", upper: true, lineHeight: 0.98, minH: 60 });
  while (size > 40 && h > f.h * 0.4) {
    size -= 4;
    h = measureTextHeight(head, { w, size, font: "display", upper: true, lineHeight: 0.98, minH: 50 });
  }
  if (c.step) {
    const n = `${c.step.replace(/^0+(?=\d)/, "")}.`;
    els.push(textEl("step", n, { x: f.x, y, w, h: Math.round(size * 1.05) }, { font: "display", size, weight: 400, lineHeight: 1 }));
    y += Math.round(size * 1.05);
  }
  els.push(textEl(role, head, { x: f.x, y, w, h }, { font: "display", size, weight: 400, upper: true, lineHeight: 0.98, markColor: "accent" }));
  return y + h;
}

/** Área do recorte (foto ou objeto) abaixo da manchete, sem invadir o rodapé. */
function numVisualBox(ctx: LayoutCtx, top: number, wFrac: number, align: "left" | "right" | "center"): Frame {
  const { W, H, aspect } = ctx;
  const bottom = H - (aspect === "story" ? 250 : 130);
  const y = Math.min(top + 40, bottom - 320);
  const w = Math.round(W * wFrac);
  const x = align === "right" ? W - w - 20 : align === "left" ? 20 : Math.round((W - w) / 2);
  return { x, y, w, h: bottom - y };
}

/** Recorte P&B (quando há foto) ou objeto desenhado do catálogo. */
function numVisual(els: CanvasElement[], c: SlideContent, vb: Frame) {
  if (c.image || c.kind === "image") {
    els.push(imageEl("image", c.image ?? "", vb, { tone: "bw", fit: "contain" }));
    return;
  }
  const art = pickIllustration(`${first(c.title, c.quote, c.body)} ${c.subtitle ?? ""}`, c.art);
  const s = Math.min(vb.w, vb.h);
  els.push(iconEl("decor", art.id, art.paths, { x: vb.x + Math.round((vb.w - s) / 2), y: vb.y + vb.h - s, w: s, h: s }, { color: "contrast", accentColor: "surface", accentPaths: art.accentPaths, viewBox: art.viewBox, strokeWidth: 3.4 }));
}

/** Linha de apoio miúda numa tarja, no pé da página. */
function numSub(c: SlideContent, ctx: LayoutCtx, fill: CanvasColor = "surface"): CanvasElement[] {
  const head = first(c.title, c.quote, c.body);
  const sub = first(c.subtitle, c.body !== head ? c.body : undefined, c.author, c.cta, c.note);
  if (!sub) return [];
  const role: ContentKey = c.subtitle ? "subtitle" : c.body && c.body !== head ? "body" : c.author ? "author" : c.cta ? "cta" : "note";
  const { f } = ctx;
  return [textEl(role, sub, { x: f.x, y: f.y + f.h - 56, w: Math.round(f.w * 0.7), h: 56 }, { font: "mono", size: 22, weight: 700, upper: true, variant: "label", hug: true, fill, lineHeight: 1.15 })];
}

/** Máquina de escrever: chamada pequena entre dois pontos vermelhos, centralizada. */
function datKicker(els: CanvasElement[], role: CanvasRole, text: string, f: Frame, y: number): void {
  const t = text.trim();
  const tw = Math.min(f.w - 120, Math.round(t.length * 26 * 0.62) + 24);
  const x = f.x + Math.round((f.w - tw) / 2);
  els.push(textEl(role, t, { x, y, w: tw, h: 38 }, { font: "mono", size: 26, weight: 700, upper: true, align: "center", lineHeight: 1.2 }));
  els.push(shapeEl("decor", "circle", { x: x - 34, y: y + 12, w: 14, h: 14 }, "accent"));
  els.push(shapeEl("decor", "circle", { x: x + tw + 20, y: y + 12, w: 14, h: 14 }, "accent"));
}

/** Marca (==grifo==) a palavra mais longa da frase, para o destaque em caixa clara. */
function markLongest(text: string): string {
  const words = text.split(/\s+/);
  let k = 0;
  words.forEach((w, i) => { if (w.replace(/[^\p{L}]/gu, "").length > words[k]!.replace(/[^\p{L}]/gu, "").length) k = i; });
  return words.map((w, i) => (i === k ? `==${w}==` : w)).join(" ");
}

/** Sem foto: ilustração em traço preto sobre quadrado ou círculo cinza, no lugar do retrato P&B. */
function datArt(els: CanvasElement[], text: string, box: Frame, round = false, nicheArt?: string): void {
  const art = pickIllustration(text, nicheArt);
  els.push(shapeEl("decor", round ? "circle" : "rect", box, "surface", { radius: round ? undefined : 2 }));
  const pad = Math.round(box.w * 0.2);
  els.push(iconEl("decor", art.id, art.paths, { x: box.x + pad, y: box.y + pad, w: box.w - pad * 2, h: box.h - pad * 2 }, { color: "primary", accentColor: "muted", accentPaths: art.accentPaths, viewBox: art.viewBox, strokeWidth: 3 }));
}

const WEAK_TAIL = /^(o|a|os|as|de|da|do|dos|das|em|na|no|nos|nas|um|uma|e|é|com|por|sem)$/i;

export function splitChunks(text: string, maxChars: number, maxChunks: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let cur: string[] = [];
  for (const w of words) {
    const joined = cur.length ? `${cur.join(" ")} ${w}` : w;
    if (cur.length && joined.length > maxChars && out.length < maxChunks - 1) {
      if (cur.length >= 2 && WEAK_TAIL.test(cur[cur.length - 1]!)) {
        const carry = cur.pop()!;
        out.push(cur.join(" "));
        cur = [carry, w];
      } else {
        out.push(cur.join(" "));
        cur = [w];
      }
    } else {
      cur.push(w);
    }
  }
  if (cur.length) out.push(cur.join(" "));
  return out;
}

export const LAYOUTS: LayoutDef[] = [
  /* ========================================================================
     FAMÍLIA 0: COLAGEM EDITORIAL (8 layouts)
     Campos de cor chapados, manchetes condensadas misturadas com serifa
     itálica, tarjas e grifos, rabiscos à mão, explosões, asteriscos, foto P&B
     recortada, grão de impressão e meta-texto pequeno nos cantos.
     ======================================================================== */
  {
    id: "cartaz",
    family: "colagem",
    label: "Cartaz Condensado",
    hint: "Manchete condensada gigante, uma linha em tarja de cor, fita sinuosa e asterisco",
    kinds: ["cover", "free", "cta"],
    build: (c, ctx) => {
      const { f, H, W } = ctx;
      const els: CanvasElement[] = [];
      const role: ContentKey = c.title ? "title" : c.quote ? "quote" : "body";
      const headline = mainText(c) || "Uma ideia clara";
      const chunks = splitChunks(headline, Math.max(12, Math.ceil(headline.length / 4.4)), 5);
      const longest = Math.max(...chunks.map(ch => ch.length), 4);
      const size = Math.max(52, Math.min(176, Math.floor((f.w - 60) / (longest * 0.62))));
      const lineH = Math.round(size * 1.04);
      const sub = first(c.subtitle, c.body !== mainText(c) ? c.body : undefined, c.author);
      const subH = sub ? measureTextHeight(sub, { w: Math.round(f.w * 0.62), size: 28, upper: true, lineHeight: 1.22, minH: 40, maxH: 150 }) : 0;
      const ctaH = c.cta ? 56 : 0;

      els.push({
        ...shapeEl("decor", "squiggle", { x: -60, y: Math.round(H * 0.5), w: W + 120, h: Math.round(H * 0.2) }, "accent", { opacity: 0.95 }),
        rotation: -6,
      });
      els.push({ ...shapeEl("decor", "asterisk", { x: W - f.x - 132, y: f.y + 34, w: 132, h: 132 }, "accent"), rotation: 12 });

      if (c.eyebrow) {
        els.push(textEl("eyebrow", c.eyebrow, { x: f.x, y: f.y, w: Math.round(f.w * 0.7), h: 40 }, { font: "mono", size: 24, weight: 700, upper: true, lineHeight: 1.1 }));
      }

      const blockH = chunks.length * lineH;
      const bottomReserve = (subH ? subH + 28 : 0) + (ctaH ? ctaH + 20 : 0);
      const top = f.y + (c.eyebrow ? 190 : 150);
      const avail = f.y + f.h - bottomReserve - top;
      let y = Math.round(top + Math.max(0, (avail - blockH) * 0.35));
      const markIdx = chunks.length >= 2 ? 1 : -1;
      chunks.forEach((chunk, i) => {
        const isMark = i === markIdx;
        els.push(
          textEl(role, chunk, { x: f.x - (isMark ? 10 : 0), y, w: f.w + (isMark ? 10 : 0), h: lineH }, {
            part: i,
            font: "condensed",
            size,
            weight: 400,
            upper: true,
            lineHeight: 0.98,
            variant: isMark ? "highlight" : "plain",
            fill: isMark ? "accent" : undefined,
          }),
        );
        y += lineH;
      });

      let by = f.y + f.h - bottomReserve;
      if (sub) {
        by += 8;
        els.push(
          textEl(c.subtitle ? "subtitle" : c.body && c.body !== mainText(c) ? "body" : "author", sub, { x: f.x, y: by, w: Math.round(f.w * 0.62), h: subH }, {
            size: 28,
            weight: 700,
            upper: true,
            lineHeight: 1.22,
          }),
        );
        by += subH + 20;
      }
      if (c.cta) {
        els.push(textEl("cta", c.cta, { x: f.x, y: by, w: f.w, h: ctaH }, { font: "mono", size: 24, weight: 700, variant: "label", hug: true, fill: "primary", upper: true, lineHeight: 1.1 }));
      }
      return { background: "background", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "maquina",
    family: "colagem",
    label: "Máquina de Escrever",
    hint: "Tarja preta datilografada, número em selo de cor, texto mono centrado e rabisco",
    kinds: ["step", "checklist", "cover", "free", "cta"],
    build: (c, ctx) => {
      const { f } = ctx;
      const els: CanvasElement[] = [];
      const cx = f.x + f.w / 2;
      const titleText = first(c.title, c.quote) || "Escreva com método";
      const bodyText = first(c.items, c.body, c.subtitle);
      const isList = Boolean(c.items);
      const footer = first(c.note, c.cta);
      const innerW = f.w - 40;

      const eyeH = c.eyebrow ? 40 : 0;
      const stepD = c.step ? 150 : 0;
      const titleH = measureTextHeight(titleText, { w: innerW, size: 46, font: "mono", upper: true, variant: "label", lineHeight: 1.2, minH: 70, maxH: 260 });
      const bodyH = bodyText
        ? measureTextHeight(bodyText, { w: innerW, size: 32, font: "mono", lineHeight: 1.5, list: isList ? "check" : undefined, minH: 60, maxH: 420 })
        : 0;
      const footH = footer ? measureTextHeight(footer, { w: innerW, size: 26, font: "mono", variant: "highlight", lineHeight: 1.45, minH: 50, maxH: 150 }) : 0;
      const total = (eyeH ? eyeH + 30 : 0) + (stepD ? stepD + 36 : 0) + titleH + (bodyH ? 40 + bodyH : 0) + (footH ? 32 + footH : 0);
      let y = opticalStartY(f, Math.min(total, f.h), 0.42);

      if (c.eyebrow) {
        els.push(textEl("eyebrow", c.eyebrow, { x: f.x, y, w: f.w, h: eyeH }, { font: "mono", size: 22, weight: 700, upper: true, align: "center", prefix: "✱ ", lineHeight: 1.1 }));
        y += eyeH + 30;
      }
      if (c.step) {
        els.push({ ...shapeEl("decor", "scribble", { x: cx - 150, y: y - 30, w: 300, h: stepD + 60 }, "accent"), rotation: -8 });
        els.push(shapeEl("decor", "circle", { x: cx - stepD / 2, y, w: stepD, h: stepD }, "accent"));
        els.push(textEl("step", c.step, { x: cx - stepD / 2, y: y + 18, w: stepD, h: stepD - 36 }, { font: "condensed", size: 84, weight: 400, align: "center", lineHeight: 1.05 }));
        y += stepD + 36;
      }
      els.push(
        textEl("title", titleText, { x: f.x + 20, y, w: innerW, h: titleH }, {
          font: "mono",
          size: 46,
          weight: 700,
          upper: true,
          variant: "label",
          hug: true,
          fill: "primary",
          align: "center",
          lineHeight: 1.2,
        }),
      );
      y += titleH;
      if (bodyText && bodyH) {
        y += 40;
        els.push(
          textEl(c.items ? "items" : c.body ? "body" : "subtitle", bodyText, { x: f.x + 20, y, w: innerW, h: bodyH }, {
            font: "mono",
            size: 32,
            weight: 400,
            align: isList ? "left" : "center",
            lineHeight: 1.5,
            list: isList ? "check" : undefined,
            markColor: "accent",
          }),
        );
        y += bodyH;
      }
      if (footer && footH) {
        y += 32;
        els.push(
          textEl(c.note ? "note" : "cta", footer, { x: f.x + 20, y, w: innerW, h: footH }, {
            font: "mono",
            size: 26,
            weight: 700,
            variant: "highlight",
            fill: "accentSoft",
            align: "center",
            lineHeight: 1.45,
          }),
        );
      }
      return { background: "background", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "recorte",
    family: "colagem",
    label: "Recorte em Campos",
    hint: "Campo escuro, faixas de cor tortas, foto P&B recortada e etiquetas inclinadas",
    kinds: ["cover", "image", "cta", "free"],
    build: (c, ctx) => {
      const { f, W, H, aspect } = ctx;
      const els: CanvasElement[] = [];
      const role: ContentKey = c.title ? "title" : c.quote ? "quote" : "body";
      const titleText = mainText(c) || "mas afinal, o que é repertório?";
      const titleSize = titleText.length > 70 ? 76 : titleText.length > 40 ? 92 : 108;
      const sub = first(c.subtitle, c.body !== titleText ? c.body : undefined, c.author);
      const fieldY = Math.round(H * (aspect === "story" ? 0.56 : 0.54));

      els.push({ ...shapeEl("decor", "rect", { x: -120, y: fieldY + 40, w: W + 240, h: H - fieldY + 200 }, "accent", { radius: 0 }), rotation: -7 });
      els.push({ ...shapeEl("decor", "rect", { x: Math.round(W * 0.46), y: fieldY - 70, w: Math.round(W * 0.7), h: 170 }, "accentSoft", { radius: 0 }), rotation: 9 });

      let y = f.y;
      if (c.eyebrow) {
        els.push({
          ...textEl("eyebrow", c.eyebrow, { x: f.x, y, w: Math.round(f.w * 0.8), h: 52 }, { font: "serif", italic: true, size: 28, weight: 600, variant: "label", hug: true, fill: "accent", lineHeight: 1.1 }),
          rotation: -3,
        });
        y += 84;
      }
      const titleMax = fieldY - 60 - y - (sub ? 130 : 0);
      const titleH = measureTextHeight(titleText, { w: f.w, size: titleSize, font: "display", lineHeight: 1.0, minH: 120, maxH: Math.max(160, titleMax) });
      els.push(textEl(role, titleText, { x: f.x, y, w: f.w, h: titleH }, { font: "display", size: titleSize, weight: 400, lineHeight: 1.0, markColor: "accentSoft" }));
      y += titleH + 18;
      if (sub) {
        const subH = Math.min(120, measureTextHeight(sub, { w: Math.round(f.w * 0.8), size: 34, font: "serif", lineHeight: 1.2, minH: 44, maxH: 120 }));
        els.push(
          textEl(c.subtitle ? "subtitle" : c.body && c.body !== titleText ? "body" : "author", sub, { x: f.x, y, w: Math.round(f.w * 0.8), h: subH }, {
            font: "serif",
            italic: true,
            size: 34,
            weight: 400,
            lineHeight: 1.2,
          }),
        );
      }

      if (c.image) {
        const iw = Math.round(W * 0.62);
        const ih = Math.round(H - fieldY - 40);
        els.push(imageEl("image", c.image, { x: W - iw - 20, y: fieldY + 10, w: iw, h: ih }, { tone: "bw" }));
      } else {
        els.push({ ...shapeEl("decor", "burst", { x: W - f.x - 300, y: fieldY + 150, w: 300, h: 300 }, "accentSoft"), rotation: 10 });
        els.push({ ...shapeEl("decor", "bolt", { x: f.x + 40, y: fieldY + 170, w: 110, h: 240 }, "primary"), rotation: -14 });
      }
      if (c.cta) {
        els.push({
          ...textEl("cta", c.cta, { x: f.x, y: f.y + f.h - 70, w: Math.round(f.w * 0.75), h: 64 }, { font: "mono", size: 26, weight: 700, upper: true, variant: "label", hug: true, fill: "surface", lineHeight: 1.1 }),
          rotation: -2,
        });
      }
      return { background: "primary", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "grifo",
    family: "colagem",
    label: "Grifo Marca-texto",
    hint: "Frase em serifa grifada linha a linha, autor em tarja e rabisco à mão",
    kinds: ["quote", "free", "cover", "cta"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      const role: ContentKey = c.quote ? "quote" : c.title ? "title" : "body";
      const text = first(c.quote, c.title, c.body) || "Você é muito mais que uma nota";
      const size = text.length > 150 ? 48 : text.length > 90 ? 60 : 76;
      const author = first(c.author, c.subtitle, c.note, c.cta);
      const authorRole: ContentKey = c.author ? "author" : c.subtitle ? "subtitle" : c.note ? "note" : "cta";
      const w = f.w - 40;

      if (c.image) {
        els.push(imageEl("image", c.image, { x: 0, y: 0, w: W, h: H }, { tone: "bw", overlay: 0.3 }));
      }
      const eyeH = c.eyebrow ? 48 : 0;
      const mainH = measureTextHeight(text, { w, size, font: "serif", variant: "highlight", lineHeight: 1.36, minH: 120, maxH: Math.round(f.h * 0.66) });
      const autH = author ? Math.min(150, measureTextHeight(author, { w: Math.round(w * 0.8), size: 24, font: "mono", upper: true, variant: "label", lineHeight: 1.25, minH: 52, maxH: 150 })) : 0;
      const total = (eyeH ? eyeH + 34 : 0) + mainH + (autH ? 44 + autH : 0);
      let y = opticalStartY(f, Math.min(total, f.h), 0.46);

      els.push({ ...shapeEl("decor", "quote-mark", { x: f.x - 10, y: Math.max(20, y - 120), w: 150, h: 110 }, "accent"), rotation: -4 });
      if (c.eyebrow) {
        els.push(textEl("eyebrow", c.eyebrow, { x: f.x + 20, y, w, h: eyeH }, { font: "mono", size: 22, weight: 700, upper: true, variant: "label", hug: true, fill: "primary", lineHeight: 1.1 }));
        y += eyeH + 34;
      }
      els.push(
        textEl(role, text, { x: f.x + 20, y, w, h: mainH }, {
          font: "serif",
          size,
          weight: 500,
          variant: "highlight",
          fill: "accentSoft",
          lineHeight: 1.36,
          markColor: "accent",
        }),
      );
      y += mainH;
      els.push({ ...shapeEl("decor", "strike", { x: f.x + 40, y: y + 2, w: Math.round(w * 0.5), h: 34 }, "accent"), rotation: -2 });
      if (author && autH) {
        y += 44;
        els.push(
          textEl(authorRole, author, { x: f.x + 20, y, w: Math.round(w * 0.8), h: autH }, {
            font: "mono",
            size: 24,
            weight: 700,
            upper: true,
            variant: "label",
            hug: true,
            fill: "accent",
            prefix: "— ",
            lineHeight: 1.25,
          }),
        );
      }
      els.push({ ...shapeEl("decor", "crown", { x: W - f.x - 120, y: f.y + f.h - 150, w: 120, h: 80 }, "accent"), rotation: 12 });
      return { background: "background", texture: "halftone", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "explosao",
    family: "colagem",
    label: "Explosão de Pôster",
    hint: "Estouro chapado gigante no centro com pergunta em caixa-baixa pesada",
    kinds: ["cta", "cover", "quote", "free"],
    build: (c, ctx) => {
      const { f, W } = ctx;
      const els: CanvasElement[] = [];
      const role: ContentKey = c.title ? "title" : c.quote ? "quote" : "body";
      const text = mainText(c) || "mas afinal, o que muda na prática?";
      const sub = first(c.subtitle, c.body !== text ? c.body : undefined, c.author);
      const burst = Math.round(Math.min(W * 1.1, f.h * 1.02));
      const cx = W / 2;
      const cy = f.y + f.h * 0.46;
      const circ = Math.round(burst * 0.66);
      const innerW = Math.round(circ * 0.86);
      const size = text.length > 70 ? 54 : text.length > 40 ? 66 : 80;

      els.push({ ...shapeEl("decor", "burst", { x: Math.round(cx - burst / 2), y: Math.round(cy - burst / 2), w: burst, h: burst }, "primary"), rotation: 8 });
      els.push(shapeEl("decor", "circle", { x: Math.round(cx - circ / 2), y: Math.round(cy - circ / 2), w: circ, h: circ }, "primary"));

      const eyeH = c.eyebrow ? 38 : 0;
      const titleH = measureTextHeight(text, { w: innerW, size, font: "display", lineHeight: 1.02, minH: 90, maxH: Math.round(circ * 0.58) });
      const subH = sub ? measureTextHeight(sub, { w: innerW, size: 32, font: "serif", lineHeight: 1.2, minH: 40, maxH: Math.round(circ * 0.2) }) : 0;
      const total = (eyeH ? eyeH + 18 : 0) + titleH + (subH ? 18 + subH : 0);
      let y = Math.round(cy - total / 2);
      const x = Math.round(cx - innerW / 2);
      if (c.eyebrow) {
        els.push(textEl("eyebrow", c.eyebrow, { x, y, w: innerW, h: eyeH }, { font: "mono", size: 22, weight: 700, upper: true, align: "center", lineHeight: 1.1 }));
        y += eyeH + 18;
      }
      els.push({ ...textEl(role, text, { x, y, w: innerW, h: titleH }, { font: "display", size, weight: 400, align: "center", lineHeight: 1.02 }), rotation: -6 });
      y += titleH + 18;
      if (sub && subH) {
        els.push({
          ...textEl(c.subtitle ? "subtitle" : c.body && c.body !== text ? "body" : "author", sub, { x, y, w: innerW, h: subH }, {
            font: "serif",
            italic: true,
            size: 32,
            weight: 400,
            align: "center",
            lineHeight: 1.2,
          }),
          rotation: -6,
        });
      }
      if (c.cta) {
        const ctaY = Math.min(f.y + f.h - 64, Math.round(cy + burst / 2 - 20));
        els.push(textEl("cta", c.cta, { x: f.x, y: ctaY, w: f.w, h: 60 }, { font: "mono", size: 24, weight: 700, upper: true, align: "center", variant: "label", hug: true, fill: "surface", lineHeight: 1.1 }));
      }
      return { background: "accent", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "numeral",
    family: "colagem",
    label: "Número Gigante",
    hint: "Número condensado enorme, título em etiquetas de cor sobrepostas e asterisco",
    kinds: ["step", "checklist", "free", "cover"],
    build: (c, ctx) => {
      const { f, W } = ctx;
      const els: CanvasElement[] = [];
      const itemsCount = c.items ? c.items.split("\n").filter(l => l.trim()).length : 0;
      const num = first(c.step, itemsCount ? String(itemsCount) : undefined, "1");
      const titleText = first(c.title, c.quote) || "Ideias para destravar";
      const chunks = splitChunks(titleText, 16, 4);
      const bodyText = first(c.items, c.body, c.subtitle);
      const isList = Boolean(c.items);
      const numH = Math.round(Math.min(560, f.h * 0.42));
      const labelH = 82;

      els.push({ ...shapeEl("decor", "asterisk", { x: W - f.x - 190, y: f.y + 10, w: 190, h: 190 }, "accent"), rotation: 18 });
      let y = f.y;
      if (c.eyebrow) {
        els.push(textEl("eyebrow", c.eyebrow, { x: f.x, y, w: Math.round(f.w * 0.62), h: 40 }, { font: "mono", size: 24, weight: 700, upper: true, lineHeight: 1.1 }));
        y += 52;
      }
      if (c.step) {
        els.push(textEl("step", num, { x: f.x - 12, y, w: Math.round(f.w * 0.7), h: numH }, { font: "condensed", size: Math.round(numH * 0.9), weight: 400, lineHeight: 1 }));
      } else {
        els.push(textEl("decor", num, { x: f.x - 12, y, w: Math.round(f.w * 0.7), h: numH }, { font: "condensed", size: Math.round(numH * 0.9), weight: 400, lineHeight: 1 }));
      }
      y += Math.round(numH * 0.72);
      chunks.forEach((chunk, i) => {
        els.push(
          textEl("title", chunk, { x: f.x + Math.round(f.w * 0.16), y, w: Math.round(f.w * 0.84), h: labelH }, {
            part: i,
            font: "condensed",
            size: 58,
            weight: 400,
            upper: true,
            variant: "label",
            hug: true,
            fill: "accent",
            lineHeight: 1.0,
          }),
        );
        y += labelH - 6;
      });
      const bottom = f.y + f.h;
      if (bodyText) {
        y += 30;
        const avail = bottom - y;
        if (avail > 70) {
          const bH = Math.min(avail, measureTextHeight(bodyText, { w: f.w, size: 32, lineHeight: 1.36, list: isList ? "number" : undefined, minH: 60, maxH: avail }));
          els.push(
            textEl(c.items ? "items" : c.body ? "body" : "subtitle", bodyText, { x: f.x, y, w: f.w, h: bH }, {
              size: 32,
              weight: 600,
              lineHeight: 1.36,
              list: isList ? "number" : undefined,
              markColor: "accentSoft",
            }),
          );
        }
      }
      return { background: "background", texture: "halftone", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "rasura",
    family: "colagem",
    label: "Rasura × Grifo",
    hint: "O jeito errado riscado à mão e o certo grifado em cor",
    kinds: ["before_after"],
    build: (c, ctx) => {
      const { f } = ctx;
      const els: CanvasElement[] = [];
      const titleText = first(c.title, c.quote) || "Antes × depois";
      const wrong = first(c.wrong, c.body) || "Frase genérica";
      const right = first(c.right, c.subtitle) || "Frase precisa";
      const w = f.w;
      const titleSize = titleText.length > 40 ? 84 : 104;
      const eyeH = c.eyebrow ? 40 : 0;
      const labH = 50;
      const raw = [
        measureTextHeight(titleText, { w, size: titleSize, font: "condensed", upper: true, lineHeight: 0.98, minH: 100, maxH: 300 }),
        measureTextHeight(wrong, { w: w - 30, size: 38, font: "serif", lineHeight: 1.3, minH: 60, maxH: 220 }),
        measureTextHeight(right, { w: w - 30, size: 38, variant: "highlight", lineHeight: 1.36, minH: 60, maxH: 240 }),
        c.note ? measureTextHeight(c.note, { w, size: 42, font: "hand", lineHeight: 1.1, minH: 50, maxH: 140 }) : 0,
      ];
      const fixed = (eyeH ? eyeH + 24 : 0) + 44 + labH + 14 + 40 + labH + 14 + (raw[3] ? 30 : 0);
      const k = Math.min(1, (f.h - fixed) / raw.reduce((a, b) => a + b, 0));
      const [titleH, wH, rH, nH] = raw.map(h => Math.floor(h * k)) as [number, number, number, number];
      const total = fixed + titleH + wH + rH + nH;
      let y = opticalStartY(f, Math.min(total, f.h), 0.4);

      if (c.eyebrow) {
        els.push(textEl("eyebrow", c.eyebrow, { x: f.x, y, w, h: eyeH }, { font: "mono", size: 24, weight: 700, upper: true, prefix: "✱ ", lineHeight: 1.1 }));
        y += eyeH + 24;
      }
      els.push(textEl("title", titleText, { x: f.x, y, w, h: titleH }, { font: "condensed", size: titleSize, weight: 400, upper: true, lineHeight: 0.98 }));
      y += titleH + 44;

      els.push(textEl("wrongLabel", c.wrongLabel || "Antes", { x: f.x, y, w: 420, h: labH }, { font: "mono", size: 22, weight: 700, upper: true, variant: "label", hug: true, fill: "primary", lineHeight: 1.1 }));
      y += labH + 14;
      els.push(textEl("wrong", wrong, { x: f.x + 30, y, w: w - 30, h: wH }, { font: "serif", italic: true, size: 38, weight: 400, lineHeight: 1.3 }));
      els.push({ ...shapeEl("decor", "strike", { x: f.x + 20, y: y + Math.round(wH * 0.3), w: w - 40, h: Math.max(30, Math.round(wH * 0.4)) }, "accent"), rotation: -1.5 });
      y += wH + 40;

      els.push(textEl("rightLabel", c.rightLabel || "Depois", { x: f.x, y, w: 420, h: labH }, { font: "mono", size: 22, weight: 700, upper: true, variant: "label", hug: true, fill: "accent", lineHeight: 1.1 }));
      y += labH + 14;
      els.push(textEl("right", right, { x: f.x + 20, y, w: w - 20, h: rH }, { size: 38, weight: 800, variant: "highlight", fill: "accentSoft", lineHeight: 1.36 }));
      y += rH;
      if (c.note && nH) {
        y += 30;
        els.push(textEl("note", c.note, { x: f.x, y, w, h: nH }, { font: "hand", size: 42, weight: 700, lineHeight: 1.1, prefix: "→ " }));
      }
      return { background: "background", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "mista",
    family: "colagem",
    label: "Serifa & Caixa-alta",
    hint: "Linhas alternando serifa itálica e caixa-alta pesada, fio fino e meta nos cantos",
    kinds: ["cover", "quote", "free", "cta"],
    build: (c, ctx) => {
      const { f } = ctx;
      const els: CanvasElement[] = [];
      const role: ContentKey = c.title ? "title" : c.quote ? "quote" : "body";
      const headline = mainText(c) || "Clareza constrói autoria";
      const chunks = splitChunks(headline, Math.max(13, Math.ceil(headline.length / 4.4)), 5);
      const longest = Math.max(...chunks.map(ch => ch.length), 5);
      const size = Math.max(48, Math.min(124, Math.floor(f.w / (longest * 0.62))));
      const lineH = Math.round(size * 1.1);
      const sub = first(c.subtitle, c.body !== mainText(c) ? c.body : undefined, c.author);
      const subW = Math.round(f.w * 0.5);
      const subH = sub ? measureTextHeight(sub, { w: subW, size: 24, upper: true, lineHeight: 1.25, minH: 36, maxH: 130 }) : 0;

      if (c.eyebrow) {
        els.push(textEl("eyebrow", c.eyebrow, { x: f.x, y: f.y, w: Math.round(f.w * 0.6), h: 40 }, { font: "mono", size: 22, weight: 700, upper: true, lineHeight: 1.1 }));
      }
      els.push({ ...shapeEl("decor", "asterisk", { x: f.x + f.w - 70, y: f.y - 6, w: 70, h: 70 }, "contrast") });

      const blockH = chunks.length * lineH;
      const bottomReserve = Math.max(subH, c.cta ? 56 : 0) + 60;
      const top = f.y + 90;
      const avail = f.y + f.h - bottomReserve - top;
      let y = Math.round(top + Math.max(0, (avail - blockH) * 0.45));
      chunks.forEach((chunk, i) => {
        const serifLine = i % 2 === 0;
        els.push(
          textEl(role, chunk, { x: f.x + (serifLine ? 0 : Math.round(f.w * 0.06)), y, w: f.w - (serifLine ? 0 : Math.round(f.w * 0.06)), h: lineH }, {
            part: i,
            font: serifLine ? "serif" : "display",
            italic: serifLine,
            size: serifLine ? Math.round(size * 1.06) : Math.round(size * 0.86),
            weight: serifLine ? 400 : 400,
            upper: !serifLine,
            lineHeight: 1.02,
            markColor: "accentSoft",
          }),
        );
        y += lineH;
      });
      els.push(shapeEl("decor", "line", { x: f.x, y: y + 18, w: Math.round(f.w * 0.38), h: 4 }, "contrast"));

      const by = f.y + f.h - Math.max(subH, c.cta ? 56 : 0);
      if (sub) {
        els.push(
          textEl(c.subtitle ? "subtitle" : c.body && c.body !== mainText(c) ? "body" : "author", sub, { x: f.x, y: by, w: subW, h: subH }, {
            size: 24,
            weight: 700,
            upper: true,
            lineHeight: 1.25,
          }),
        );
      }
      if (c.cta) {
        els.push(textEl("cta", c.cta, { x: f.x + subW + 20, y: by, w: f.w - subW - 20, h: 56 }, { font: "mono", size: 22, weight: 700, upper: true, align: "right", lineHeight: 1.2 }));
      }
      return { background: "background", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  /* ========================================================================
     FAMÍLIA: PÔSTER & RECORTES (11 layouts)
     Cada composição nasce de uma referência diferente: celular com balões,
     pixels e brilhos, papel rasgado com fita, caderno com balão à mão,
     lista em pílulas, stickers repetidos, pôster vermelho com desfoque,
     objeto recortado com círculo, painel dividido, etiquetas e grade de cartões.
     ======================================================================== */
  {
    id: "celular",
    family: "poster",
    label: "Celular com Balões",
    hint: "Manchete pesada em duas cores e um celular com a conversa em balões",
    kinds: ["cta", "checklist", "free", "quote", "cover"],
    build: (c, ctx) => {
      const { f, W, H, aspect } = ctx;
      const els: CanvasElement[] = [];
      const head = first(c.title, c.quote) || "chegou uma mensagem";
      const chunks = splitChunks(head, Math.max(12, Math.ceil(head.length / 2.2)), 3);
      const lines = first(c.items, c.body, c.subtitle, c.author)
        .split("\n")
        .map(l => l.replace(/^[•\-–✓]\s*/, "").trim())
        .filter(Boolean)
        .slice(0, 4);
      const bubbles = lines.length ? lines : ["Me conta nos comentários!"];
      const headSize = head.length > 46 ? 64 : 84;
      const headLineH = Math.round(headSize * 1.06);
      let y = f.y;
      if (c.eyebrow) {
        els.push(textEl("eyebrow", c.eyebrow, { x: f.x, y, w: f.w, h: 40 }, { font: "mono", size: 22, weight: 700, upper: true, align: "center", lineHeight: 1.1 }));
        y += 52;
      }
      chunks.forEach((chunk, i) => {
        els.push(
          textEl(c.title ? "title" : "quote", chunk, { x: f.x, y, w: f.w, h: headLineH }, {
            part: i,
            font: "display",
            size: headSize,
            weight: 400,
            align: "center",
            lineHeight: 1.0,
            variant: i === chunks.length - 1 && chunks.length > 1 ? "highlight" : "plain",
            fill: i === chunks.length - 1 && chunks.length > 1 ? "accent" : undefined,
          }),
        );
        y += headLineH;
      });
      y += 34;
      const phoneW = Math.round(W * 0.6);
      const phoneX = Math.round((W - phoneW) / 2);
      const phoneBottom = aspect === "story" ? H - 230 : H + 160;
      const phoneH = phoneBottom - y;
      els.push(shapeEl("decor", "phone", { x: phoneX, y, w: phoneW, h: phoneH }, "primary"));
      const screen: Frame = { x: phoneX + 22, y: y + 22, w: phoneW - 44, h: phoneH - 44 };
      els.push(shapeEl("decor", "rect", screen, "surface", { radius: 46 }));
      els.push({ ...shapeEl("decor", "sparkle", { x: phoneX - 120, y: y + 60, w: 96, h: 96 }, "accent"), rotation: 0 });
      els.push({ ...shapeEl("decor", "sparkle", { x: phoneX + phoneW + 30, y: y + 220, w: 70, h: 70 }, "accent"), rotation: 0 });

      let by = screen.y + 92;
      const limit = f.y + f.h - 8;
      bubbles.forEach((line, i) => {
        const bw = Math.round(screen.w * 0.82);
        const bh = measureTextHeight(line, { w: bw, size: 28, variant: "card", lineHeight: 1.25, minH: 72, maxH: 190 });
        if (by + bh > limit) return;
        const mine = i % 2 === 1;
        els.push(
          textEl(c.items ? "items" : c.body ? "body" : c.subtitle ? "subtitle" : "author", line, { x: mine ? screen.x + screen.w - bw - 18 : screen.x + 18, y: by, w: bw, h: bh }, {
            part: i,
            size: 28,
            weight: 600,
            variant: "card",
            fill: mine ? "accent" : "accentSoft",
            lineHeight: 1.25,
            align: mine ? "right" : "left",
          }),
        );
        by += bh + 18;
      });
      return { background: "background", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "pixel",
    family: "poster",
    label: "Pixels & Brilhos",
    hint: "Fundo escuro, blocos de pixel, brilho de 4 pontas e serifa misturada com caixa-alta",
    kinds: ["cover", "free", "cta", "quote"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      const head = mainText(c) || "ideias que movem";
      const chunks = splitChunks(head, Math.max(10, Math.ceil(head.length / 3.6)), 4);
      const longest = Math.max(...chunks.map(ch => ch.length), 5);
      const size = Math.max(60, Math.min(130, Math.floor(f.w / (longest * 0.6))));
      const lineH = Math.round(size * 1.04);
      const meta = first(c.subtitle, c.body !== head ? c.body : undefined, c.author);

      els.push({ ...shapeEl("decor", "pixels", { x: Math.round(W * 0.42), y: Math.round(H * 0.08), w: Math.round(W * 0.5), h: Math.round(W * 0.5) }, "accent") });
      els.push({ ...shapeEl("decor", "pixels", { x: Math.round(W * 0.7), y: Math.round(H * 0.7), w: Math.round(W * 0.26), h: Math.round(W * 0.26) }, "accentSoft"), rotation: 90 });
      els.push(shapeEl("decor", "sparkle", { x: f.x + 10, y: f.y + 70, w: 110, h: 110 }, "accent"));
      els.push(shapeEl("decor", "plus", { x: f.x + f.w - 50, y: f.y + f.h - 60, w: 50, h: 50 }, "contrast"));

      if (c.eyebrow) els.push(textEl("eyebrow", c.eyebrow, { x: f.x, y: f.y, w: Math.round(f.w * 0.55), h: 40 }, { size: 24, weight: 800, upper: true, lineHeight: 1.05 }));
      if (c.cta) els.push(textEl("cta", c.cta, { x: f.x + Math.round(f.w * 0.55), y: f.y, w: Math.round(f.w * 0.45), h: 40 }, { size: 24, weight: 800, upper: true, align: "right", lineHeight: 1.05 }));

      const metaH = meta ? measureTextHeight(meta, { w: Math.round(f.w * 0.5), size: 26, upper: true, lineHeight: 1.18, minH: 40, maxH: 140 }) : 0;
      const blockH = chunks.length * lineH;
      let y = Math.round(f.y + Math.max(200, (f.h - blockH - metaH) * 0.55));
      y = Math.min(y, f.y + f.h - metaH - 40 - blockH);
      chunks.forEach((chunk, i) => {
        const serif = i % 2 === 0;
        els.push(
          textEl(c.title ? "title" : c.quote ? "quote" : "body", chunk, { x: f.x, y, w: f.w, h: lineH }, {
            part: i,
            font: serif ? "serif" : "condensed",
            italic: false,
            size: serif ? size : Math.round(size * 1.02),
            weight: serif ? 400 : 400,
            upper: !serif,
            lineHeight: 1.0,
            variant: i === 1 ? "highlight" : "plain",
            fill: i === 1 ? "accent" : undefined,
          }),
        );
        y += lineH;
      });
      if (meta) {
        els.push(textEl(c.subtitle ? "subtitle" : c.body && c.body !== head ? "body" : "author", meta, { x: f.x, y: f.y + f.h - metaH, w: Math.round(f.w * 0.5), h: metaH }, { size: 26, weight: 800, upper: true, lineHeight: 1.18 }));
      }
      return { background: "primary", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "papel-rasgado",
    family: "poster",
    label: "Papel Rasgado com Fita",
    hint: "Folha rasgada presa com fita sobre campo de cor, selo redondo e texto pesado",
    kinds: ["step", "quote", "free", "cta", "cover"],
    build: (c, ctx) => {
      const { f, W } = ctx;
      const els: CanvasElement[] = [];
      const titleText = first(c.title, c.quote) || "Escreva com intenção";
      const bodyText = first(c.body, c.items, c.subtitle, c.author);
      const isList = Boolean(c.items) && !c.body;
      const innerW = f.w - 120;
      const titleH = measureTextHeight(titleText, { w: innerW, size: 70, font: "display", lineHeight: 1.0, minH: 90, maxH: 360 });
      const bodyH = bodyText ? measureTextHeight(bodyText, { w: innerW, size: 32, lineHeight: 1.35, list: isList ? "dot" : undefined, minH: 50, maxH: 360 }) : 0;
      const eyeH = c.eyebrow ? 44 : 0;
      const inner = (eyeH ? eyeH + 26 : 0) + titleH + (bodyH ? 30 + bodyH : 0);
      const paperH = Math.min(f.h - 40, inner + 180);
      const paperY = opticalStartY(f, paperH, 0.5);
      const paper: Frame = { x: f.x - 20, y: paperY, w: f.w + 40, h: paperH };

      els.push({ ...shapeEl("decor", "torn", paper, "surface"), rotation: -2 });
      els.push(shapeEl("decor", "rect", { x: paper.x + 30, y: paper.y + 50, w: paper.w - 60, h: paper.h - 100 }, "surface", { radius: 0 }));
      els.push({ ...shapeEl("decor", "tape", { x: Math.round(W / 2 - 110), y: paper.y - 26, w: 220, h: 60 }, "accentSoft", { opacity: 0.9 }), rotation: -4 });
      if (c.step) {
        els.push(shapeEl("decor", "circle", { x: paper.x + paper.w - 150, y: paper.y - 70, w: 170, h: 170 }, "accent"));
        els.push(textEl("step", c.step, { x: paper.x + paper.w - 150, y: paper.y - 40, w: 170, h: 110 }, { font: "condensed", size: 86, weight: 400, align: "center", lineHeight: 1 }));
      } else {
        els.push({ ...shapeEl("decor", "burst", { x: paper.x + paper.w - 150, y: paper.y - 80, w: 180, h: 180 }, "accent"), rotation: 12 });
      }
      let y = paper.y + 90;
      const x = paper.x + 60;
      if (c.eyebrow) {
        els.push(textEl("eyebrow", c.eyebrow, { x, y, w: innerW, h: eyeH }, { font: "mono", size: 22, weight: 700, upper: true, variant: "label", hug: true, fill: "primary", lineHeight: 1.1 }));
        y += eyeH + 26;
      }
      els.push(textEl(c.title ? "title" : "quote", titleText, { x, y, w: innerW, h: titleH }, { font: "display", size: 70, weight: 400, lineHeight: 1.0, markColor: "accentSoft" }));
      y += titleH;
      if (bodyText && bodyH) {
        y += 30;
        const h = Math.min(bodyH, paper.y + paper.h - 60 - y);
        if (h > 40) els.push(textEl(c.body ? "body" : c.items ? "items" : c.subtitle ? "subtitle" : "author", bodyText, { x, y, w: innerW, h }, { size: 32, weight: 500, lineHeight: 1.35, list: isList ? "dot" : undefined }));
      }
      return { background: "accent", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "caderno-balao",
    family: "poster",
    label: "Caderno & Balão à Mão",
    hint: "Folha quadriculada, objeto recortado com contorno branco, balão rabiscado e tarjas com sombra",
    kinds: ["cover", "quote", "step", "free", "cta"],
    build: (c, ctx) => {
      const { f, W } = ctx;
      const els: CanvasElement[] = [];
      const titleText = first(c.title, c.quote) || "Qualquer pessoa pode escrever bem";
      const chunks = splitChunks(titleText, 20, 3);
      const sub = first(c.subtitle, c.body, c.author);
      const art = pickIllustration(`${titleText} ${c.eyebrow ?? ""}`, c.art);
      const artSize = Math.round(Math.min(W * 0.52, f.h * 0.4));
      const artX = Math.round(W / 2 - artSize / 2 + W * 0.08);
      const artY = f.y + 40;

      els.push(iconEl("decor", art.id, art.paths, { x: artX, y: artY, w: artSize, h: artSize }, { color: "white", strokeWidth: 11, opacity: 1, viewBox: art.viewBox }));
      els.push(iconEl("decor", art.id, art.paths, { x: artX, y: artY, w: artSize, h: artSize }, { color: "primary", accentColor: "accent", accentPaths: art.accentPaths, viewBox: art.viewBox, strokeWidth: 4.2 }));
      const bubbleText = first(c.eyebrow, c.cta) || "você consegue!";
      els.push({ ...shapeEl("decor", "bubble", { x: f.x - 10, y: f.y, w: 330, h: 200 }, "accent", { borderWidth: 5 }), rotation: -6 });
      els.push({
        ...textEl(c.eyebrow ? "eyebrow" : "cta", bubbleText, { x: f.x + 30, y: f.y + 40, w: 250, h: 110 }, { font: "hand", size: 44, weight: 700, align: "center", lineHeight: 1.0 }),
        rotation: -6,
      });

      let y = artY + artSize + 30;
      const subH = sub ? measureTextHeight(sub, { w: f.w - 40, size: 34, variant: "label", lineHeight: 1.25, minH: 60, maxH: 200 }) : 0;
      const stripH = 112;
      const room = f.y + f.h - y - (subH ? subH + 24 : 0);
      const n = Math.max(1, Math.min(chunks.length, Math.floor(room / (stripH + 12))));
      const shown = n < chunks.length ? [...chunks.slice(0, n - 1), chunks.slice(n - 1).join(" ")] : chunks;
      if (sub) {
        els.push({
          ...textEl(c.subtitle ? "subtitle" : c.body ? "body" : "author", sub, { x: f.x + 20, y, w: f.w - 40, h: subH }, { size: 34, weight: 600, variant: "label", hug: true, fill: "accent", shadow: "hard", align: "center", lineHeight: 1.25 }),
          rotation: -1.5,
        });
        y += subH + 24;
      }
      shown.forEach((chunk, i) => {
        els.push({
          ...textEl(c.title ? "title" : "quote", chunk, { x: f.x, y, w: f.w, h: stripH }, {
            part: i,
            font: "display",
            size: 64,
            weight: 400,
            variant: "label",
            hug: true,
            fill: "accentSoft",
            shadow: "hard",
            align: "center",
            upper: true,
            lineHeight: 1.0,
          }),
          rotation: i % 2 ? 1.2 : -1.2,
        });
        y += stripH + 12;
      });
      return { background: "background", texture: "grid", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "lista-pilulas",
    family: "poster",
    label: "Lista em Pílulas",
    hint: "Itens em cartões arredondados numerados sobre fita sinuosa e meta nos cantos",
    kinds: ["checklist", "step", "free", "cta"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      const rows = first(c.items, c.body, c.subtitle)
        .split("\n")
        .map(l => l.replace(/^[•\-–✓]\s*/, "").trim())
        .filter(Boolean)
        .slice(0, 6);
      const list = rows.length ? rows : ["Ideia central", "Argumento", "Repertório", "Fechamento"];
      els.push({ ...shapeEl("decor", "squiggle", { x: -80, y: Math.round(H * 0.18), w: W + 160, h: Math.round(H * 0.7) }, "accent"), rotation: 64 });
      let y = f.y;
      if (c.eyebrow) {
        els.push(textEl("eyebrow", c.eyebrow, { x: f.x, y, w: f.w, h: 40 }, { size: 24, weight: 800, upper: true, lineHeight: 1.05 }));
        y += 56;
      }
      const titleText = first(c.title, c.quote);
      if (titleText) {
        const th = measureTextHeight(titleText, { w: f.w, size: 58, font: "display", upper: true, lineHeight: 1.0, minH: 70, maxH: 200 });
        els.push(textEl("title", titleText, { x: f.x, y, w: f.w, h: th }, { font: "display", size: 58, weight: 400, upper: true, lineHeight: 1.0 }));
        y += th + 40;
      }
      const footH = c.note || c.cta ? 50 : 0;
      const avail = f.y + f.h - y - (footH ? footH + 24 : 0);
      const rowH = Math.max(86, Math.min(150, Math.floor((avail - (list.length - 1) * 18) / list.length)));
      list.forEach((row, i) => {
        if (y + rowH > f.y + f.h - (footH ? footH + 24 : 0)) return;
        els.push(shapeEl("decor", "rect", { x: f.x + 40, y, w: f.w - 80, h: rowH }, "surface", { radius: 26 }));
        els.push(textEl(c.items ? "items" : c.body ? "body" : "subtitle", row, { x: f.x + 76, y: y + 8, w: f.w - 260, h: rowH - 16 }, { part: i, font: "display", size: 34, weight: 400, upper: true, lineHeight: 1.05 }));
        els.push(textEl("decor", String(i + 1).padStart(2, "0"), { x: f.x + f.w - 170, y: y + 8, w: 100, h: rowH - 16 }, { font: "mono", size: 30, weight: 700, align: "right", lineHeight: 1 }));
        y += rowH + 18;
      });
      if (footH) {
        els.push(textEl(c.note ? "note" : "cta", first(c.note, c.cta), { x: f.x, y: f.y + f.h - footH, w: f.w, h: footH }, { size: 24, weight: 800, upper: true, lineHeight: 1.1 }));
      }
      return { background: "primary", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "stickers",
    family: "poster",
    label: "Stickers Repetidos",
    hint: "Fundo coberto de etiquetas da marca giradas e um cartão central com a mensagem",
    kinds: ["cover", "cta", "free", "quote"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      const word = (first(c.eyebrow, "destaque").split(/[·|,]/)[0] ?? "destaque").trim().slice(0, 16) || "destaque";
      const fills: CanvasColor[] = ["accent", "primary", "accentSoft", "surface"];
      const cols = 3;
      const rowsN = Math.ceil(H / 190) + 1;
      for (let r = 0; r < rowsN; r++) {
        for (let k = 0; k < cols; k++) {
          const idx = r * cols + k;
          els.push({
            ...textEl("decor", word, { x: Math.round(-60 + k * (W / cols) + (r % 2) * 80), y: Math.round(-40 + r * 190), w: 360, h: 96 }, {
              font: "display",
              size: 46,
              weight: 400,
              variant: "pill",
              hug: true,
              fill: fills[idx % fills.length],
              align: "center",
              lineHeight: 1,
            }),
            rotation: [-18, 12, -6, 22, -26, 8][idx % 6]!,
          });
        }
      }
      const head = mainText(c) || "Bem-vindo ao ciclo";
      const sub = first(c.subtitle, c.body !== head ? c.body : undefined, c.author, c.cta);
      const cardW = Math.round(f.w * 0.92);
      const th = measureTextHeight(head, { w: cardW - 100, size: 74, font: "display", lineHeight: 1.0, minH: 90, maxH: 420 });
      const sh = sub ? measureTextHeight(sub, { w: cardW - 100, size: 30, lineHeight: 1.3, minH: 40, maxH: 180 }) : 0;
      const cardH = Math.min(f.h - 20, th + (sh ? sh + 30 : 0) + 120);
      const card: Frame = { x: Math.round((W - cardW) / 2), y: opticalStartY(f, cardH, 0.5), w: cardW, h: cardH };
      els.push(shapeEl("decor", "rect", card, "background", { radius: 44, shadow: "hard", borderWidth: 4, borderColor: "black" }));
      let y = card.y + 60;
      els.push(textEl(c.title ? "title" : c.quote ? "quote" : "body", head, { x: card.x + 50, y, w: cardW - 100, h: Math.min(th, cardH - 120) }, { font: "display", size: 74, weight: 400, align: "center", lineHeight: 1.0 }));
      y += th + 30;
      if (sub && y + sh <= card.y + card.h - 40) {
        els.push(textEl(c.subtitle ? "subtitle" : c.body && c.body !== head ? "body" : c.author ? "author" : "cta", sub, { x: card.x + 50, y, w: cardW - 100, h: sh }, { size: 30, weight: 600, align: "center", lineHeight: 1.3 }));
      }
      return { background: "accentSoft", texture: "none", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "poster-vermelho",
    family: "poster",
    label: "Pôster com Desfoque",
    hint: "Campo de cor com mancha desfocada, colunas de meta-texto miúdo e manchete serifada gigante",
    kinds: ["cover", "quote", "free", "cta"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      const head = mainText(c) || "Pensar é a melhor tortura";
      const size = head.length > 70 ? 72 : head.length > 36 ? 92 : 124;
      els.push(shapeEl("decor", "blob", { x: -Math.round(W * 0.2), y: Math.round(H * 0.24), w: Math.round(W * 1.4), h: Math.round(H * 0.5) }, "surface", { opacity: 0.9 }));
      const metaW = Math.round((f.w - 40) / 3);
      const metas: Array<[ContentKey, string | undefined]> = [["eyebrow", c.eyebrow], ["step", c.step], ["cta", c.cta]];
      metas.forEach(([role, text], i) => {
        if (!text) return;
        els.push(textEl(role, text, { x: f.x + i * (metaW + 20), y: f.y, w: metaW, h: 90 }, { font: "mono", size: 20, weight: 700, upper: true, lineHeight: 1.25 }));
      });
      els.push(shapeEl("decor", "line", { x: f.x, y: f.y + 104, w: f.w, h: 3 }, "contrast"));
      const sub = first(c.subtitle, c.body !== head ? c.body : undefined, c.author);
      const subH = sub ? measureTextHeight(sub, { w: Math.round(f.w * 0.6), size: 26, lineHeight: 1.3, minH: 40, maxH: 150 }) : 0;
      const th = measureTextHeight(head, { w: f.w, size, font: "serif", lineHeight: 0.98, minH: 120, maxH: Math.round(f.h * 0.55) });
      const y = f.y + f.h - th - (subH ? subH + 30 : 0);
      els.push(textEl(c.title ? "title" : c.quote ? "quote" : "body", head, { x: f.x, y, w: f.w, h: th }, { font: "serif", size, weight: 500, lineHeight: 0.98, markColor: "surface" }));
      if (sub) {
        els.push(textEl(c.subtitle ? "subtitle" : c.body && c.body !== head ? "body" : "author", sub, { x: f.x, y: f.y + f.h - subH, w: Math.round(f.w * 0.6), h: subH }, { size: 26, weight: 600, lineHeight: 1.3 }));
      }
      els.push(shapeEl("decor", "plus", { x: f.x + f.w - 60, y: f.y + f.h - 60, w: 54, h: 54 }, "contrast"));
      return { background: "accent", texture: "dots", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "objeto",
    family: "poster",
    label: "Frase & Objeto",
    hint: "Frase numerada pesada no canto, objeto desenhado sobre círculo de cor e rabiscos",
    kinds: ["cover", "free", "quote", "cta", "step"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      const head = first(c.title, c.quote, c.body) || "Questione o seu lado.";
      const num = c.step ? `${c.step.replace(/^0/, "")}.` : "";
      const art = pickIllustration(`${head} ${c.eyebrow ?? ""} ${c.body ?? ""}`, c.art);
      const size = head.length > 60 ? 62 : head.length > 30 ? 76 : 92;
      const tw = Math.round(f.w * 0.78);
      const th = measureTextHeight(`${num} ${head}`, { w: tw, size, font: "display", upper: true, lineHeight: 1.0, minH: 100, maxH: Math.round(f.h * 0.45) });
      let y = f.y;
      if (c.eyebrow) {
        els.push(textEl("eyebrow", c.eyebrow, { x: f.x, y, w: tw, h: 40 }, { font: "mono", size: 22, weight: 700, upper: true, lineHeight: 1.1 }));
        y += 56;
      }
      if (num) {
        els.push(textEl("step", num, { x: f.x, y, w: tw, h: Math.round(size * 1.05) }, { font: "display", size, weight: 400, lineHeight: 1 }));
        y += Math.round(size * 1.05);
      }
      els.push(textEl(c.title ? "title" : c.quote ? "quote" : "body", head, { x: f.x, y, w: tw, h: th }, { font: "display", size, weight: 400, upper: true, lineHeight: 1.0 }));
      y += th;
      const circ = Math.round(Math.min(W * 0.62, H * 0.42));
      const cx = W - f.x - circ + 40;
      const cy = Math.max(y + 20, H - circ - (ctx.aspect === "story" ? 300 : 160));
      els.push(shapeEl("decor", "circle", { x: cx, y: cy, w: circ, h: circ }, "accent"));
      els.push(iconEl("decor", art.id, art.paths, { x: cx - 60, y: cy - 40, w: circ + 80, h: circ + 80 }, { color: "contrast", accentColor: "surface", accentPaths: art.accentPaths, viewBox: art.viewBox, strokeWidth: 3.6 }));
      els.push({ ...shapeEl("decor", "scribble", { x: f.x, y: cy + circ * 0.35, w: 220, h: 150 }, "contrast"), rotation: -10 });
      els.push({ ...shapeEl("decor", "crown", { x: cx + circ * 0.3, y: cy - 90, w: 120, h: 80 }, "contrast"), rotation: 8 });
      const sub = first(c.subtitle, c.cta, c.author);
      if (sub) {
        els.push(textEl(c.subtitle ? "subtitle" : c.cta ? "cta" : "author", sub, { x: f.x, y: f.y + f.h - 60, w: Math.round(f.w * 0.5), h: 60 }, { font: "hand", size: 40, weight: 700, lineHeight: 1.05 }));
      }
      return { background: "background", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "painel-dividido",
    family: "poster",
    label: "Painel Dividido",
    hint: "Dois painéis lado a lado (erro × acerto ou texto × objeto), com selo explodido no encontro",
    kinds: ["before_after", "step", "cover", "free"],
    build: (c, ctx) => {
      const { f, W, H, aspect } = ctx;
      const els: CanvasElement[] = [];
      const vertical = aspect === "story";
      const isBA = Boolean(c.wrong && c.right);
      const half = vertical ? Math.round(H / 2) : Math.round(W / 2);
      const panelA: Frame = vertical ? { x: 0, y: 0, w: W, h: half } : { x: 0, y: 0, w: half, h: H };
      const panelB: Frame = vertical ? { x: 0, y: half, w: W, h: H - half } : { x: half, y: 0, w: W - half, h: H };
      els.push(shapeEl("decor", "rect", panelA, "surface", { radius: 0 }));
      els.push(shapeEl("decor", "rect", panelB, "accent", { radius: 0 }));
      const pad = 56;
      const boxA: Frame = vertical ? { x: f.x, y: f.y, w: f.w, h: half - f.y - 40 } : { x: pad, y: f.y, w: half - pad * 2, h: f.h };
      const boxB: Frame = vertical ? { x: f.x, y: half + 50, w: f.w, h: f.y + f.h - half - 50 } : { x: half + pad, y: f.y, w: W - half - pad * 2, h: f.h };
      const stack = (box: Frame, label: string | undefined, labelRole: ContentKey, text: string, role: ContentKey, size: number, font: CanvasFont): Frame => {
        let y = box.y;
        if (label) {
          els.push(textEl(labelRole, label, { x: box.x, y, w: box.w, h: 48 }, { font: "mono", size: 22, weight: 700, upper: true, variant: "label", hug: true, fill: "primary", lineHeight: 1.1 }));
          y += 72;
        }
        const h = Math.min(box.y + box.h - y, measureTextHeight(text, { w: box.w, size, font, lineHeight: 1.15, minH: 80, maxH: box.h }));
        els.push(textEl(role, text, { x: box.x, y, w: box.w, h }, { font, size, weight: font === "display" ? 400 : 600, lineHeight: 1.15 }));
        return { x: box.x, y, w: box.w, h };
      };
      if (isBA) {
        const wrongBox = stack(boxA, c.wrongLabel || "Assim não", "wrongLabel", c.wrong!, "wrong", 44, "serif");
        stack(boxB, c.rightLabel || "Assim sim", "rightLabel", c.right!, "right", 46, "display");
        const used = Math.min(wrongBox.h, measureTextHeight(c.wrong!, { w: wrongBox.w, size: 44, font: "serif", lineHeight: 1.15 }));
        els.push({ ...shapeEl("decor", "scribble", { x: wrongBox.x - 20, y: wrongBox.y - 20, w: wrongBox.w + 40, h: used + 40 }, "accent"), rotation: -3 });
      } else {
        const head = first(c.title, c.quote, c.body) || "Ideia central";
        stack(boxA, first(c.eyebrow, c.step ? `Passo ${c.step}` : undefined) || undefined, c.eyebrow ? "eyebrow" : "step", head, c.title ? "title" : c.quote ? "quote" : "body", head.length > 50 ? 54 : 68, "display");
        const art = pickIllustration(head, c.art);
        const s = Math.round(Math.min(boxB.w, boxB.h) * 0.9);
        els.push(iconEl("decor", art.id, art.paths, { x: Math.round(boxB.x + (boxB.w - s) / 2), y: Math.round(boxB.y + (boxB.h - s) / 2), w: s, h: s }, { color: "contrast", accentColor: "surface", accentPaths: art.accentPaths, viewBox: art.viewBox, strokeWidth: 3.4 }));
        const sub = first(c.subtitle, c.body !== head ? c.body : undefined, c.note);
        if (sub) {
          const sh = measureTextHeight(sub, { w: boxB.w, size: 28, lineHeight: 1.3, minH: 40, maxH: 200 });
          els.push(textEl(c.subtitle ? "subtitle" : c.body && c.body !== head ? "body" : "note", sub, { x: boxB.x, y: boxB.y + boxB.h - sh, w: boxB.w, h: sh }, { size: 28, weight: 700, lineHeight: 1.3 }));
        }
      }
      const seal = 170;
      els.push({ ...shapeEl("decor", "burst", vertical ? { x: W - seal - 40, y: half - seal / 2, w: seal, h: seal } : { x: half - seal / 2, y: Math.round(H * 0.56), w: seal, h: seal }, "accentSoft"), rotation: 14 });
      const title = isBA ? first(c.title) : "";
      if (title) {
        els.push(textEl("title", title, vertical ? { x: f.x, y: half - 120, w: f.w - 230, h: 70 } : { x: half + pad, y: f.y + f.h - 120, w: W - half - pad * 2, h: 100 }, { font: "mono", size: 24, weight: 700, upper: true, lineHeight: 1.2 }));
      }
      return { background: "surface", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "etiquetas",
    family: "poster",
    label: "Manchete & Etiquetas",
    hint: "Manchete pesada, fileira de etiquetas arredondadas, data em bloco e estrela",
    kinds: ["checklist", "cover", "cta", "free"],
    build: (c, ctx) => {
      const { f, W } = ctx;
      const els: CanvasElement[] = [];
      const head = first(c.title, c.quote) || "Festival de ideias";
      const tags = first(c.items, c.subtitle, c.body)
        .split(/\n|·|,/)
        .map(t => t.replace(/^[•\-–✓]\s*/, "").trim())
        .filter(Boolean)
        .slice(0, 6);
      const size = head.length > 40 ? 84 : 112;
      const th = measureTextHeight(head, { w: f.w, size, font: "display", upper: true, lineHeight: 0.96, minH: 100, maxH: Math.round(f.h * 0.4) });
      let y = f.y;
      if (c.eyebrow) {
        els.push(textEl("eyebrow", c.eyebrow, { x: f.x, y, w: f.w, h: 40 }, { size: 24, weight: 800, upper: true, lineHeight: 1.05 }));
        y += 60;
      }
      els.push(textEl(c.title ? "title" : "quote", head, { x: f.x, y, w: f.w - 120, h: th }, { font: "display", size, weight: 400, upper: true, lineHeight: 0.96 }));
      els.push({ ...shapeEl("decor", "asterisk", { x: f.x + f.w - 110, y: y + th - 120, w: 110, h: 110 }, "contrast"), rotation: 10 });
      y += th + 40;
      const fills: CanvasColor[] = ["accentSoft", "accent", "surface", "primary"];
      let x = f.x;
      tags.forEach((tag, i) => {
        const w = Math.min(f.w, Math.round(tag.length * 17 + 80));
        if (x + w > f.x + f.w) {
          x = f.x;
          y += 76;
        }
        if (y + 64 > f.y + f.h - 170) return;
        els.push(textEl(c.items ? "items" : c.subtitle ? "subtitle" : "body", tag, { x, y, w, h: 64 }, { part: i, size: 24, weight: 800, upper: true, variant: "pill", fill: fills[i % fills.length], borderWidth: 2, borderColor: "black", align: "center", lineHeight: 1 }));
        x += w + 14;
      });
      const art = pickIllustration(head, c.art);
      const s = Math.round(W * 0.42);
      els.push(iconEl("decor", art.id, art.paths, { x: W - s - 20, y: f.y + f.h - s - 20, w: s, h: s }, { color: "contrast", accentColor: "accent", accentPaths: art.accentPaths, viewBox: art.viewBox, strokeWidth: 3.4, opacity: 0.9 }));
      const date = first(c.cta, c.note, c.step);
      if (date) {
        els.push(textEl(c.cta ? "cta" : c.note ? "note" : "step", date, { x: f.x, y: f.y + f.h - 130, w: Math.round(f.w * 0.5), h: 120 }, { font: "condensed", size: 48, weight: 400, upper: true, variant: "label", hug: true, fill: "accent", lineHeight: 1.0 }));
      }
      return { background: "background", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "grade-cartoes",
    family: "poster",
    label: "Grade de Cartões",
    hint: "Cartões de cor numa grade escura, cada um com uma ideia em serifa itálica",
    kinds: ["checklist", "free", "step"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      const items = first(c.items, c.body, c.subtitle)
        .split("\n")
        .map(t => t.replace(/^[•\-–✓]\s*/, "").trim())
        .filter(Boolean)
        .slice(0, 4);
      const cards = items.length ? items : ["um post que viralize", "um perfil que engaje", "um público que interage"];
      const head = first(c.title, c.quote);
      const headH = head ? measureTextHeight(head, { w: f.w, size: 44, font: "condensed", upper: true, lineHeight: 1.0, minH: 50, maxH: 150 }) : 0;
      const gridTop = f.y + (headH ? headH + 30 : 0);
      const gap = 26;
      const cw = Math.round((W - 2 * 40 - gap) / 2);
      const rowsN = Math.ceil((cards.length + (head ? 0 : 0)) / 2);
      const ch = Math.round(Math.min((f.y + f.h - gridTop - gap * (rowsN - 1)) / rowsN, cw * 1.05));
      if (head) els.push(textEl("title", head, { x: f.x, y: f.y, w: f.w, h: headH }, { font: "condensed", size: 44, weight: 400, upper: true, lineHeight: 1.0 }));
      cards.forEach((card, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const box: Frame = { x: 40 + col * (cw + gap), y: gridTop + row * (ch + gap), w: cw, h: ch };
        els.push(shapeEl("decor", "rect", box, "background", { radius: 28 }));
        els.push(textEl(c.items ? "items" : c.body ? "body" : "subtitle", card, { x: box.x + 36, y: box.y + 36, w: box.w - 72, h: box.h - 72 }, { part: i, font: "serif", italic: true, size: 66, weight: 400, lineHeight: 1.02 }));
      });
      void H;
      return { background: "primary", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  /* ========================================================================
     FAMÍLIA 0b: ZINE & PAPELARIA (8 layouts)
     Objetos de papel do dia a dia transformados em post: cupom fiscal,
     ingresso destacável, polaroide com fita, manchete em letras recortadas,
     cartão-postal com selo, janela retrô de computador, faixas de aviso e
     mural de recados.
     ======================================================================== */
  {
    id: "recibo",
    family: "zine",
    label: "Cupom Fiscal",
    hint: "Cupom de papel branco com letra de máquina, linhas pontilhadas, total e código de barras",
    kinds: ["checklist", "step", "free", "cta"],
    build: (c, ctx) => {
      const { f, W } = ctx;
      const els: CanvasElement[] = [];
      const rw = Math.round(W * 0.72);
      const rx = Math.round((W - rw) / 2);
      const ix = rx + 50;
      const iw = rw - 100;
      const head = first(c.title, c.quote) || "Seu texto, item por item";
      const headSize = head.length > 50 ? 50 : 62;
      const headH = measureTextHeight(head, { w: iw, size: headSize, font: "condensed", upper: true, lineHeight: 1.0, minH: 60, maxH: 240 });
      const rows = listLines(first(c.items, c.body, c.subtitle)).slice(0, 6);
      const rowsRole: ContentKey = c.items ? "items" : c.body ? "body" : "subtitle";
      const total = first(c.note, c.cta, c.author);
      const totalRole: ContentKey = c.note ? "note" : c.cta ? "cta" : "author";
      const totalH = total ? measureTextHeight(total, { w: iw, size: 26, font: "mono", upper: true, lineHeight: 1.25, minH: 40, maxH: 110 }) : 0;
      const rowH = (r: string) => measureTextHeight(r, { w: iw - 66, size: 26, font: "mono", lineHeight: 1.25, minH: 40, maxH: 130 });
      const fixed = 60 + 44 + 36 + headH + 36 + 30 + (totalH ? 56 + totalH : 0) + 30 + 80 + 48 + 50;
      const maxH = f.h + 40;
      while (rows.length > 1 && fixed + rows.reduce((a, r) => a + rowH(r) + 14, 0) > maxH) rows.pop();
      const rh = Math.min(maxH, fixed + rows.reduce((a, r) => a + rowH(r) + 14, 0));
      const ry = Math.max(f.y - 40, opticalStartY(f, rh, 0.5));

      els.push({ ...shapeEl("decor", "sparkle", { x: 40, y: Math.round(ry + rh * 0.12), w: 90, h: 90 }, "contrast"), rotation: 0 });
      els.push({ ...shapeEl("decor", "asterisk", { x: W - 150, y: Math.round(ry + rh * 0.62), w: 110, h: 110 }, "contrast"), rotation: 12 });
      els.push(shapeEl("decor", "receipt", { x: rx, y: ry, w: rw, h: rh }, "white"));
      els.push(shapeEl("decor", "rect", { x: rx, y: ry + 22, w: rw, h: rh - 44 }, "white", { radius: 0 }));

      let y = ry + 60;
      if (c.eyebrow) els.push(textEl("eyebrow", c.eyebrow, { x: ix, y, w: iw, h: 44 }, { font: "mono", size: 22, weight: 700, upper: true, align: "center", lineHeight: 1.2 }));
      else els.push(textEl("decor", "★ CUPOM DE IDEIAS ★", { x: ix, y, w: iw, h: 44 }, { font: "mono", size: 22, weight: 700, upper: true, align: "center", lineHeight: 1.2 }));
      y += 44 + 18;
      els.push(shapeEl("decor", "dashed", { x: ix, y, w: iw, h: 4 }, "black"));
      y += 18;
      els.push(textEl(c.title ? "title" : "quote", head, { x: ix, y, w: iw, h: headH }, { font: "condensed", size: headSize, weight: 400, upper: true, align: "center", lineHeight: 1.0 }));
      y += headH + 18;
      els.push(shapeEl("decor", "dashed", { x: ix, y, w: iw, h: 4 }, "black"));
      y += 30;
      rows.forEach((row, i) => {
        const h = rowH(row);
        els.push(textEl("decor", String(i + 1).padStart(2, "0"), { x: ix, y, w: 56, h: 40 }, { font: "mono", size: 26, weight: 700, lineHeight: 1.25 }));
        els.push(textEl(rowsRole, row, { x: ix + 66, y, w: iw - 66, h }, { part: i, font: "mono", size: 26, weight: 400, lineHeight: 1.25 }));
        y += h + 14;
      });
      if (total && totalH) {
        y += 4;
        els.push(shapeEl("decor", "dashed", { x: ix, y, w: iw, h: 4 }, "black"));
        y += 18;
        els.push(textEl("decor", "TOTAL", { x: ix, y, w: iw, h: 34 }, { font: "mono", size: 22, weight: 700, lineHeight: 1.2 }));
        y += 38;
        els.push(textEl(totalRole, total, { x: ix, y, w: iw, h: totalH }, { font: "mono", size: 26, weight: 700, upper: true, lineHeight: 1.25 }));
        y += totalH;
      }
      y += 30;
      const seedText = `${head}${rows.join("")}`;
      let hash = [...seedText].reduce((acc, ch) => (acc * 33 + ch.charCodeAt(0)) >>> 0, 5381);
      const barW = Math.round(iw * 0.8);
      let bx = ix + Math.round((iw - barW) / 2);
      const bEnd = bx + barW;
      while (bx < bEnd - 4) {
        const w = 2 + (hash % 4) * 2;
        hash = (hash * 1103515245 + 12345) >>> 0;
        const gap = 3 + (hash % 3) * 2;
        hash = (hash * 1103515245 + 12345) >>> 0;
        els.push(shapeEl("decor", "rect", { x: bx, y, w: Math.min(w, bEnd - bx), h: 80 }, "black", { radius: 0 }));
        bx += w + gap;
      }
      y += 80 + 10;
      els.push(textEl("decor", "* VOLTE SEMPRE *", { x: ix, y, w: iw, h: 34 }, { font: "mono", size: 20, weight: 700, align: "center", lineHeight: 1.2 }));
      return { background: "accent", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "ingresso",
    family: "zine",
    label: "Ingresso Destacável",
    hint: "Ingresso com picote e canhoto numerado, manchete pesada e meta-texto de bilheteria",
    kinds: ["cover", "cta", "step", "free"],
    build: (c, ctx) => {
      const { f, W } = ctx;
      const els: CanvasElement[] = [];
      const th = Math.round(f.h * (ctx.aspect === "story" ? 0.86 : 0.94));
      const ty = opticalStartY(f, th, 0.5);
      const tx = f.x - 20;
      const tw = f.w + 40;
      const stubH = Math.round(th * 0.26);
      const perfY = ty + th - stubH;
      const pad = 60;
      const ix = tx + pad;
      const iw = tw - pad * 2;

      els.push({ ...shapeEl("decor", "burst", { x: W - 260, y: ty - 90, w: 260, h: 260 }, "accentSoft"), rotation: 12 });
      els.push(shapeEl("decor", "ticket", { x: tx, y: ty, w: tw, h: th }, "surface"));
      els.push(shapeEl("decor", "rect", { x: tx + 48, y: ty, w: tw - 96, h: th - stubH - 48 }, "surface", { radius: 0 }));
      els.push(shapeEl("decor", "rect", { x: tx + 48, y: perfY + 48, w: tw - 96, h: stubH - 48 }, "surface", { radius: 0 }));
      els.push(shapeEl("decor", "dashed", { x: tx + 60, y: perfY - 2, w: tw - 120, h: 5 }, "contrast"));

      let y = ty + pad;
      if (c.eyebrow) els.push(textEl("eyebrow", c.eyebrow, { x: ix, y, w: Math.round(iw * 0.62), h: 48 }, { font: "mono", size: 22, weight: 700, upper: true, variant: "label", hug: true, fill: "primary", lineHeight: 1.1 }));
      els.push(textEl("decor", "ADMITE 1 · ENTRADA", { x: ix + Math.round(iw * 0.55), y: y + 8, w: Math.round(iw * 0.45), h: 34 }, { font: "mono", size: 20, weight: 700, align: "right", lineHeight: 1.1 }));
      y += 80;
      els.push(shapeEl("decor", "line", { x: ix, y, w: iw, h: 3 }, "contrast"));
      y += 40;

      const head = mainText(c) || "Encontro aberto da semana";
      const sub = first(c.subtitle, c.body !== head ? c.body : undefined, c.author);
      const area = perfY - 50 - y;
      const subH = sub ? measureTextHeight(sub, { w: iw, size: 34, font: "serif", lineHeight: 1.2, minH: 44, maxH: 170 }) : 0;
      let size = head.length > 60 ? 76 : head.length > 30 ? 96 : 124;
      let headH = measureTextHeight(head, { w: iw, size, font: "display", upper: true, lineHeight: 0.98, minH: 100 });
      while (size > 52 && headH + (subH ? subH + 28 : 0) > area) {
        size -= 6;
        headH = measureTextHeight(head, { w: iw, size, font: "display", upper: true, lineHeight: 0.98, minH: 80 });
      }
      headH = Math.min(headH, area - (subH ? subH + 28 : 0));
      els.push(textEl(c.title ? "title" : c.quote ? "quote" : "body", head, { x: ix, y, w: iw, h: headH }, { font: "display", size, weight: 400, upper: true, lineHeight: 0.98, markColor: "accentSoft" }));
      y += headH + 28;
      if (sub && subH) {
        els.push(textEl(c.subtitle ? "subtitle" : c.body && c.body !== head ? "body" : "author", sub, { x: ix, y, w: iw, h: Math.min(subH, perfY - 40 - y) }, { font: "serif", italic: true, size: 34, weight: 400, lineHeight: 1.2 }));
      }

      const sy = perfY + 40;
      const sh = stubH - 80;
      els.push(textEl("decor", "Nº", { x: ix, y: sy, w: 80, h: 40 }, { font: "mono", size: 22, weight: 700, lineHeight: 1.1 }));
      els.push(textEl(c.step ? "step" : "decor", c.step || "001", { x: ix, y: sy + 34, w: Math.round(iw * 0.36), h: Math.max(60, sh - 34) }, { font: "condensed", size: Math.min(120, Math.max(60, sh - 40)), weight: 400, lineHeight: 0.95 }));
      const stubText = first(c.cta, c.note);
      if (stubText) {
        els.push(textEl(c.cta ? "cta" : "note", stubText, { x: ix + Math.round(iw * 0.4), y: sy + 6, w: Math.round(iw * 0.6), h: Math.max(60, sh - 6) }, { font: "mono", size: 24, weight: 700, upper: true, align: "right", lineHeight: 1.25 }));
      } else {
        els.push(shapeEl("decor", "sparkle", { x: ix + iw - 100, y: sy, w: 100, h: 100 }, "accent"));
      }
      return { background: "primary", texture: "halftone", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "polaroide",
    family: "zine",
    label: "Polaroide com Fita",
    hint: "Foto instantânea presa com fita, legenda escrita à mão e manchete em serifa itálica",
    kinds: ["image", "cover", "quote", "free"],
    build: (c, ctx) => {
      const { f, W, aspect } = ctx;
      const els: CanvasElement[] = [];
      const head = first(c.title, c.quote) || "Bastidores da semana";
      const caption = first(c.subtitle, c.body, c.author, c.note);
      const captionRole: ContentKey = c.subtitle ? "subtitle" : c.body ? "body" : c.author ? "author" : "note";
      const pw = Math.round(W * (aspect === "story" ? 0.74 : 0.6));
      const photo = pw - 56;
      const capArea = 150;
      const ph = 28 + photo + capArea;
      let y = f.y;
      if (c.eyebrow) {
        els.push(textEl("eyebrow", c.eyebrow, { x: f.x, y, w: f.w, h: 40 }, { font: "mono", size: 22, weight: 700, upper: true, lineHeight: 1.1 }));
        y += 58;
      }
      const headMax = f.y + f.h - ph - 50 - y;
      let size = head.length > 50 ? 64 : 80;
      let headH = measureTextHeight(head, { w: f.w, size, font: "serif", lineHeight: 1.02, minH: 80 });
      while (size > 44 && headH > headMax) {
        size -= 4;
        headH = measureTextHeight(head, { w: f.w, size, font: "serif", lineHeight: 1.02, minH: 60 });
      }
      headH = Math.min(headH, Math.max(60, headMax));
      els.push(textEl(c.title ? "title" : "quote", head, { x: f.x, y, w: f.w, h: headH }, { font: "serif", italic: true, size, weight: 400, lineHeight: 1.02, markColor: "accent" }));
      y += headH + 50;
      const px = Math.round((W - pw) / 2) + 20;
      const py = Math.min(y, f.y + f.h - ph);
      els.push({ ...shapeEl("decor", "rect", { x: px - 70, y: py + 30, w: pw, h: ph }, "accent", { radius: 4, shadow: "soft" }), rotation: -7 });
      els.push(shapeEl("decor", "rect", { x: px, y: py, w: pw, h: ph }, "white", { radius: 4, shadow: "soft" }));
      const photoBox: Frame = { x: px + 28, y: py + 28, w: photo, h: photo };
      if (c.image || c.kind === "image") {
        els.push(imageEl("image", c.image ?? "", photoBox, { radius: 0 }));
      } else {
        els.push(shapeEl("decor", "rect", photoBox, "accentSoft", { radius: 0 }));
        const art = pickIllustration(`${head} ${caption}`, c.art);
        els.push(iconEl("decor", art.id, art.paths, { x: photoBox.x + 30, y: photoBox.y + 30, w: photo - 60, h: photo - 60 }, { color: "contrast", accentColor: "accent", accentPaths: art.accentPaths, viewBox: art.viewBox, strokeWidth: 3.4 }));
      }
      els.push({ ...shapeEl("decor", "tape", { x: px + Math.round(pw / 2) - 100, y: py - 30, w: 200, h: 58 }, "accentSoft", { opacity: 0.85 }), rotation: 5 });
      if (caption) {
        els.push(textEl(captionRole, caption, { x: px + 36, y: py + 28 + photo + 18, w: pw - 72, h: capArea - 36 }, { font: "hand", size: caption.length > 60 ? 34 : 44, weight: 700, align: "center", lineHeight: 1.05 }));
      }
      els.push({ ...shapeEl("decor", "squiggle", { x: px + pw - 40, y: py + Math.round(ph * 0.55), w: Math.max(80, W - (px + pw) - 10), h: 60 }, "contrast"), rotation: -20 });
      return { background: "accentSoft", texture: "paper", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "letras-recortadas",
    family: "zine",
    label: "Letras Recortadas",
    hint: "Manchete montada com palavras recortadas de revistas diferentes, cada uma com fonte e cor próprias",
    kinds: ["cover", "quote", "cta", "free"],
    build: (c, ctx) => {
      const { f } = ctx;
      const els: CanvasElement[] = [];
      const head = mainText(c) || "Escreva do seu jeito";
      const role: ContentKey = c.title ? "title" : c.quote ? "quote" : c.body ? "body" : "items";
      const words = head.replace(/\n/g, " ").split(/\s+/).filter(Boolean).slice(0, 18);
      const styles: Array<{ font: CanvasFont; fill: CanvasColor; upper?: boolean; italic?: boolean; factor: number; border?: boolean }> = [
        { font: "display", fill: "white", upper: true, factor: 0.8, border: true },
        { font: "serif", fill: "accent", italic: true, factor: 0.62 },
        { font: "condensed", fill: "primary", upper: true, factor: 0.52 },
        { font: "mono", fill: "accentSoft", upper: true, factor: 0.68 },
        { font: "serif", fill: "black", factor: 0.64 },
        { font: "display", fill: "surface", factor: 0.74 },
      ];
      const sub = first(c.subtitle, c.author, c.cta);
      const subRole: ContentKey = c.subtitle ? "subtitle" : c.author ? "author" : "cta";
      const top = f.y + (c.eyebrow ? 90 : 20);
      const bottom = f.y + f.h - (sub ? 150 : 40);
      const gapX = 14;
      const gapY = 22;
      const layoutRows = (size: number) => {
        const rows: Array<Array<{ word: string; w: number; i: number }>> = [[]];
        let rowW = 0;
        words.forEach((word, i) => {
          const st = styles[i % styles.length]!;
          const w = Math.min(f.w, Math.round(Math.max(word.length, 2) * size * st.factor + 64));
          if (rowW && rowW + gapX + w > f.w) {
            rows.push([]);
            rowW = 0;
          }
          rows[rows.length - 1]!.push({ word, w, i });
          rowW += (rowW ? gapX : 0) + w;
        });
        return rows;
      };
      let size = 120;
      let rows = layoutRows(size);
      const rowH = (s: number) => Math.round(s * 1.12 + 28);
      while (size > 48 && rows.length * (rowH(size) + gapY) - gapY > bottom - top) {
        size -= 6;
        rows = layoutRows(size);
      }
      const blockH = rows.length * (rowH(size) + gapY) - gapY;
      let y = Math.round(top + Math.max(0, (bottom - top - blockH) * 0.45));
      const tilts = [-4, 3, -2, 5, -3, 2, -5, 4];
      rows.forEach(row => {
        const total = row.reduce((a, r) => a + r.w, 0) + gapX * (row.length - 1);
        let x = f.x + Math.round((f.w - total) / 2);
        row.forEach(({ word, w, i }) => {
          const st = styles[i % styles.length]!;
          els.push({
            ...textEl(role, word, { x, y, w, h: rowH(size) }, {
              part: i,
              font: st.font,
              size,
              weight: st.font === "serif" ? 600 : 400,
              italic: st.italic,
              upper: st.upper,
              variant: "label",
              fill: st.fill,
              borderWidth: st.border ? 3 : undefined,
              borderColor: st.border ? "black" : undefined,
              shadow: "soft",
              align: "center",
              lineHeight: 1.05,
            }),
            rotation: tilts[i % tilts.length]!,
          });
          x += w + gapX;
        });
        y += rowH(size) + gapY;
      });
      if (c.eyebrow) {
        els.push(textEl("eyebrow", c.eyebrow, { x: f.x, y: f.y, w: f.w, h: 44 }, { font: "mono", size: 22, weight: 700, upper: true, align: "center", lineHeight: 1.1 }));
      }
      els.push({ ...shapeEl("decor", "asterisk", { x: f.x - 30, y: Math.max(f.y + 60, y - 30), w: 100, h: 100 }, "accent"), rotation: 8 });
      els.push({ ...shapeEl("decor", "scribble", { x: f.x + f.w - 200, y: Math.max(f.y + 40, top - 70), w: 200, h: 120 }, "contrast"), rotation: -12 });
      if (sub) {
        const sh = Math.min(120, measureTextHeight(sub, { w: Math.round(f.w * 0.8), size: 34, font: "serif", lineHeight: 1.2, minH: 44, maxH: 120 }));
        els.push(textEl(subRole, sub, { x: f.x + Math.round(f.w * 0.1), y: f.y + f.h - sh, w: Math.round(f.w * 0.8), h: sh }, { font: "serif", italic: true, size: 34, weight: 400, align: "center", lineHeight: 1.2 }));
      }
      return { background: "background", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "cartao-postal",
    family: "zine",
    label: "Cartão-Postal",
    hint: "Manchete sobre campo de cor e um cartão-postal com recado à mão, selo e linhas de endereço",
    kinds: ["quote", "cta", "free", "cover"],
    build: (c, ctx) => {
      const { f, W, aspect } = ctx;
      const els: CanvasElement[] = [];
      const head = first(c.title, c.eyebrow && c.quote ? c.eyebrow : undefined) || "Um recado para você";
      const headRole: ContentKey = c.title ? "title" : "eyebrow";
      const message = first(c.quote, c.body, c.items, c.subtitle) || "Seu texto melhora a cada versão. Continue.";
      const msgRole: ContentKey = c.quote ? "quote" : c.body ? "body" : c.items ? "items" : "subtitle";
      const sign = first(c.author, c.cta, c.note);
      const signRole: ContentKey = c.author ? "author" : c.cta ? "cta" : "note";
      const cw = W - 100;
      const cx = 50;
      const chMin = aspect === "story" ? 820 : 640;
      let y = f.y;
      if (c.eyebrow && headRole !== "eyebrow") {
        els.push(textEl("eyebrow", c.eyebrow, { x: f.x, y, w: f.w, h: 48 }, { font: "mono", size: 22, weight: 700, upper: true, variant: "label", hug: true, fill: "surface", lineHeight: 1.1 }));
        y += 72;
      }
      const headMax = f.y + f.h - chMin - 40 - y;
      let size = head.length > 40 ? 76 : 100;
      let headH = measureTextHeight(head, { w: f.w, size, font: "display", lineHeight: 0.98, minH: 90 });
      while (size > 48 && headH > headMax) {
        size -= 6;
        headH = measureTextHeight(head, { w: f.w, size, font: "display", lineHeight: 0.98, minH: 60 });
      }
      headH = Math.min(headH, Math.max(60, headMax));
      els.push(textEl(headRole, head, { x: f.x, y, w: f.w, h: headH }, { font: "display", size, weight: 400, lineHeight: 0.98, markColor: "accentSoft" }));
      const cy = y + headH + 50;
      const ch = Math.min(aspect === "story" ? 1000 : 900, f.y + f.h - cy);
      els.push({ ...shapeEl("decor", "rect", { x: cx + 18, y: cy + 18, w: cw, h: ch }, "primary", { radius: 6, opacity: 0.25 }), rotation: 0 });
      els.push(shapeEl("decor", "rect", { x: cx, y: cy, w: cw, h: ch }, "white", { radius: 6, shadow: "soft" }));
      const split = Math.round(cw * 0.56);
      els.push(shapeEl("decor", "line", { x: cx + split, y: cy + 50, w: 3, h: ch - 100 }, "black", { opacity: 0.5 }));
      const lx = cx + 50;
      const lw = split - 90;
      const msgSize = message.length > 140 ? 40 : message.length > 80 ? 48 : 56;
      const msgH = Math.min(ch - 100 - (sign ? 80 : 0), measureTextHeight(message, { w: lw, size: msgSize, font: "hand", lineHeight: 1.12, minH: 80 }));
      els.push(textEl(msgRole, message, { x: lx, y: cy + 50, w: lw, h: msgH }, { font: "hand", size: msgSize, weight: 700, lineHeight: 1.12, list: msgRole === "items" ? "dot" : undefined }));
      if (sign) {
        els.push(textEl(signRole, sign, { x: lx, y: cy + ch - 50 - 64, w: lw, h: 64 }, { font: "hand", size: 36, weight: 700, lineHeight: 1.05 }));
      }
      const rx = cx + split + 40;
      const rw = cw - split - 80;
      const sw = 170;
      const sx = cx + cw - 50 - sw;
      const sy = cy + 44;
      els.push(shapeEl("decor", "stamp", { x: sx, y: sy, w: sw, h: 200 }, "accent"));
      const art = pickIllustration(`${head} ${message}`, c.art);
      els.push(iconEl("decor", art.id, art.paths, { x: sx + 22, y: sy + 26, w: sw - 44, h: 148 }, { color: "contrast", accentColor: "surface", accentPaths: art.accentPaths, viewBox: art.viewBox, strokeWidth: 3.2 }));
      els.push(shapeEl("decor", "circle", { x: sx - 140, y: sy + 30, w: 130, h: 130 }, "transparent", { borderWidth: 4, borderColor: "black", opacity: 0.45 }));
      els.push({ ...shapeEl("decor", "squiggle", { x: sx - 190, y: sy + 60, w: 260, h: 70 }, "black", { opacity: 0.5 }), rotation: -8 });
      const linesTop = sy + 320;
      for (let k = 0; k < 8; k++) {
        const ly = linesTop + k * 84;
        if (ly > cy + ch - 50) break;
        els.push(shapeEl("decor", "line", { x: rx, y: ly, w: rw, h: 3 }, "black", { opacity: 0.4 }));
      }
      els.push(textEl("decor", "para: você", { x: rx, y: linesTop - 58, w: rw, h: 54 }, { font: "hand", size: 38, weight: 700, lineHeight: 1 }));
      return { background: "accent", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "janela-retro",
    family: "zine",
    label: "Janela Retrô",
    hint: "Caixa de diálogo de computador antigo, com barra de título, botões e cursor em pixel",
    kinds: ["cta", "checklist", "quote", "free", "cover"],
    build: (c, ctx) => {
      const { f, W } = ctx;
      const els: CanvasElement[] = [];
      const head = first(c.title, c.quote) || "Seu texto foi salvo!";
      const bodyText = first(c.items, c.body, c.subtitle, c.author);
      const bodyRole: ContentKey = c.items ? "items" : c.body ? "body" : c.subtitle ? "subtitle" : "author";
      const isList = bodyRole === "items";
      const ww = f.w + 20;
      const wx = Math.round((W - ww) / 2);
      const pad = 50;
      const iw = ww - pad * 2;
      const barH = 78;
      const btn = first(c.cta, c.note) || "OK";
      const btnRole: ContentKey | "decor" = c.cta ? "cta" : c.note ? "note" : "decor";
      let size = head.length > 50 ? 76 : 96;
      let headH = measureTextHeight(head, { w: iw, size, font: "display", lineHeight: 1.0, minH: 80 });
      let bodyH = bodyText ? measureTextHeight(bodyText, { w: iw, size: 36, lineHeight: 1.35, list: isList ? "check" : undefined, minH: 50 }) : 0;
      const budget = f.h - 140;
      const artH = 190;
      const total = () => barH + 50 + artH + 30 + headH + (bodyH ? 30 + bodyH : 0) + 60 + 90 + 50;
      while (size > 44 && total() > budget) {
        size -= 6;
        headH = measureTextHeight(head, { w: iw, size, font: "display", lineHeight: 1.0, minH: 60 });
      }
      if (total() > budget) bodyH = Math.max(0, budget - (total() - bodyH));
      const wh = total();
      const wy = opticalStartY(f, wh, 0.5);

      els.push({ ...shapeEl("decor", "pixels", { x: W - 300, y: Math.max(20, wy - 200), w: 260, h: 260 }, "accent"), rotation: 0 });
      els.push({ ...shapeEl("decor", "pixels", { x: 20, y: wy + wh - 80, w: 200, h: 200 }, "accentSoft"), rotation: 90 });
      els.push(shapeEl("decor", "rect", { x: wx, y: wy, w: ww, h: wh }, "surface", { radius: 14, borderWidth: 4, borderColor: "black", shadow: "hard" }));
      els.push(shapeEl("decor", "rect", { x: wx, y: wy, w: ww, h: barH }, "accentSoft", { radius: 14, borderWidth: 4, borderColor: "black" }));
      const barText = c.eyebrow || "aviso.txt";
      els.push(textEl(c.eyebrow ? "eyebrow" : "decor", barText, { x: wx + 30, y: wy + 18, w: ww - 260, h: 44 }, { font: "mono", size: 24, weight: 700, upper: true, lineHeight: 1.4 }));
      ["–", "□", "×"].forEach((g, k) => {
        const bx = wx + ww - 30 - (3 - k) * 58 + 8;
        els.push(shapeEl("decor", "rect", { x: bx, y: wy + 17, w: 46, h: 44 }, "white", { radius: 6, borderWidth: 3, borderColor: "black" }));
        els.push(textEl("decor", g, { x: bx, y: wy + 17, w: 46, h: 44 }, { font: "mono", size: 26, weight: 700, align: "center", lineHeight: 1.6 }));
      });
      let y = wy + barH + 50;
      const art = pickIllustration(`${head} ${bodyText}`, c.art);
      els.push(iconEl("decor", art.id, art.paths, { x: wx + pad - 10, y, w: artH, h: artH }, { color: "contrast", accentColor: "accent", accentPaths: art.accentPaths, viewBox: art.viewBox, strokeWidth: 3.4 }));
      y += artH + 30;
      els.push(textEl(c.title ? "title" : "quote", head, { x: wx + pad, y, w: iw, h: headH }, { font: "display", size, weight: 400, lineHeight: 1.0, markColor: "accentSoft" }));
      y += headH;
      if (bodyText && bodyH > 40) {
        y += 30;
        els.push(textEl(bodyRole, bodyText, { x: wx + pad, y, w: iw, h: bodyH }, { size: 36, weight: 500, lineHeight: 1.35, list: isList ? "check" : undefined }));
        y += bodyH;
      }
      y += 60;
      const okW = Math.min(iw, Math.max(220, Math.round(btn.length * 17 + 90)));
      const okX = wx + ww - pad - okW;
      els.push(shapeEl("decor", "rect", { x: okX, y, w: okW, h: 90 }, "accentSoft", { radius: 12, borderWidth: 4, borderColor: "black", shadow: "hard" }));
      els.push(textEl(btnRole, btn, { x: okX + 10, y: y + 10, w: okW - 20, h: 70 }, { size: 26, weight: 800, upper: true, align: "center", lineHeight: 2.2 }));
      if (okX - (wx + pad) > 260) {
        els.push(shapeEl("decor", "rect", { x: okX - 240, y, w: 220, h: 90 }, "white", { radius: 12, borderWidth: 4, borderColor: "black" }));
        els.push(textEl("decor", "AGORA NÃO", { x: okX - 230, y: y + 10, w: 200, h: 70 }, { size: 24, weight: 800, align: "center", lineHeight: 2.3 }));
      }
      els.push({ ...shapeEl("decor", "arrow", { x: okX + okW - 60, y: y + 50, w: 90, h: 90 }, "black"), rotation: 225 });
      return { background: "primary", texture: "dots", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "faixas-aviso",
    family: "zine",
    label: "Faixas de Aviso",
    hint: "Duas faixas diagonais com palavra repetida cruzando o post e a manchete condensada no meio",
    kinds: ["cover", "cta", "free", "quote"],
    build: (c, ctx) => {
      const { f, W, H, aspect } = ctx;
      const els: CanvasElement[] = [];
      const word = (c.eyebrow || "atenção").split(/[·|,]/)[0]!.trim().slice(0, 22) || "atenção";
      const bandSize = 54;
      const unit = `${word} ✶ `;
      const reps = Math.max(3, Math.ceil((W * 1.7) / (unit.length * bandSize * 0.5)));
      const band = unit.repeat(reps).trim();
      const b1y = Math.round(H * (aspect === "story" ? 0.17 : 0.12));
      const b2y = Math.round(H * (aspect === "story" ? 0.7 : 0.72));
      const bandOpts = (fill: CanvasColor) => ({ font: "condensed" as CanvasFont, size: bandSize, weight: 400, upper: true, variant: "label" as TextVariant, fill, align: "center" as const, lineHeight: 1.05 });
      els.push({ ...textEl("decor", band, { x: -Math.round(W * 0.4), y: b1y, w: Math.round(W * 1.8), h: 96 }, bandOpts("accentSoft")), rotation: -8 });
      els.push({ ...textEl("decor", band, { x: -Math.round(W * 0.4), y: b2y, w: Math.round(W * 1.8), h: 96 }, bandOpts("accent")), rotation: 6 });

      const head = mainText(c) || "O ponto que muda tudo";
      const role: ContentKey = c.title ? "title" : c.quote ? "quote" : c.body ? "body" : "items";
      const sub = first(c.subtitle, c.body !== head ? c.body : undefined, c.author);
      const subRole: ContentKey = c.subtitle ? "subtitle" : c.body && c.body !== head ? "body" : "author";
      const top = b1y + 190;
      const bottom = b2y - 90;
      const subH = sub ? measureTextHeight(sub, { w: Math.round(f.w * 0.84), size: 34, font: "serif", lineHeight: 1.2, minH: 44, maxH: 130 }) : 0;
      let size = head.length > 60 ? 96 : head.length > 30 ? 124 : 150;
      let headH = measureTextHeight(head, { w: f.w, size, font: "condensed", upper: true, lineHeight: 0.95, minH: 100 });
      while (size > 56 && headH + (subH ? subH + 30 : 0) > bottom - top) {
        size -= 6;
        headH = measureTextHeight(head, { w: f.w, size, font: "condensed", upper: true, lineHeight: 0.95, minH: 70 });
      }
      headH = Math.min(headH, bottom - top - (subH ? subH + 30 : 0));
      const block = headH + (subH ? subH + 30 : 0);
      let y = Math.round(top + Math.max(0, (bottom - top - block) / 2));
      els.push(textEl(role, head, { x: f.x, y, w: f.w, h: headH }, { font: "condensed", size, weight: 400, upper: true, align: "center", lineHeight: 0.95, markColor: "accent" }));
      y += headH + 30;
      if (sub && subH) {
        els.push(textEl(subRole, sub, { x: f.x + Math.round(f.w * 0.08), y, w: Math.round(f.w * 0.84), h: subH }, { font: "serif", italic: true, size: 34, weight: 400, align: "center", lineHeight: 1.2 }));
      }
      const tail = first(c.cta, c.note);
      if (tail) {
        els.push({
          ...textEl(c.cta ? "cta" : "note", tail, { x: f.x + Math.round(f.w * 0.15), y: f.y + f.h - 64, w: Math.round(f.w * 0.7), h: 60 }, { font: "mono", size: 24, weight: 700, upper: true, variant: "label", fill: "surface", align: "center", lineHeight: 1.1 }),
          rotation: -2,
        });
      }
      els.push(shapeEl("decor", "plus", { x: f.x, y: f.y, w: 50, h: 50 }, "contrast"));
      els.push(shapeEl("decor", "plus", { x: f.x + f.w - 50, y: f.y, w: 50, h: 50 }, "contrast"));
      return { background: "primary", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "mural",
    family: "zine",
    label: "Mural de Recados",
    hint: "Recados presos com alfinete num mural, cada um com cor, inclinação e letra à mão",
    kinds: ["checklist", "free", "step", "cta"],
    build: (c, ctx) => {
      const { f, W } = ctx;
      const els: CanvasElement[] = [];
      const head = first(c.title, c.quote) || "Três lembretes para a semana";
      const notes = listLines(first(c.items, c.body, c.subtitle)).slice(0, 6);
      const notesRole: ContentKey = c.items ? "items" : c.body ? "body" : "subtitle";
      const cards = notes.length ? notes : ["Comece pelo que importa", "Defina o próximo passo", "Revise com calma"];
      let y = f.y;
      if (c.eyebrow) {
        els.push({ ...textEl("eyebrow", c.eyebrow, { x: f.x, y, w: f.w, h: 56 }, { font: "hand", size: 44, weight: 700, lineHeight: 1.1 }), rotation: -2 });
        y += 66;
      }
      const headSize = head.length > 50 ? 58 : 74;
      const headH = measureTextHeight(head, { w: f.w, size: headSize, font: "display", lineHeight: 1.0, minH: 70, maxH: 260 });
      els.push(textEl(c.title ? "title" : "quote", head, { x: f.x, y, w: f.w, h: headH }, { font: "display", size: headSize, weight: 400, lineHeight: 1.0 }));
      y += headH + 50;
      const tail = first(c.cta, c.note);
      const bottom = f.y + f.h - (tail ? 80 : 0);
      const cols = 2;
      const gap = 40;
      const cw = Math.round((W - 2 * 70 - gap) / cols);
      const rowsN = Math.ceil(cards.length / cols);
      const chMax = Math.round((bottom - y - gap * (rowsN - 1)) / rowsN);
      const ch = Math.max(140, Math.min(Math.round(cw * 0.9), chMax));
      const fills: CanvasColor[] = ["note", "white", "accent", "surface", "accentSoft", "white"];
      const tilts = [-3, 2, 3, -2, -1, 3];
      cards.forEach((card, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const box: Frame = { x: 70 + col * (cw + gap), y: y + row * (ch + gap), w: cw, h: ch };
        if (box.y + box.h > bottom) return;
        els.push({ ...shapeEl("decor", "rect", box, fills[i % fills.length]!, { radius: 4, shadow: "note" }), rotation: tilts[i % tilts.length]! });
        els.push(shapeEl("decor", "circle", { x: box.x + Math.round(cw / 2) - 18, y: box.y - 14, w: 36, h: 36 }, i % 2 ? "primary" : "accent", { shadow: "soft" }));
        const size = card.length > 60 ? 40 : card.length > 30 ? 48 : 58;
        els.push({
          ...textEl(notesRole, card, { x: box.x + 30, y: box.y + 34, w: box.w - 60, h: box.h - 60 }, { part: i, font: "hand", size, weight: 700, align: "center", lineHeight: 1.08 }),
          rotation: tilts[i % tilts.length]!,
        });
      });
      if (tail) {
        els.push(textEl(c.cta ? "cta" : "note", tail, { x: f.x, y: f.y + f.h - 60, w: f.w, h: 60 }, { font: "mono", size: 24, weight: 700, upper: true, align: "center", lineHeight: 1.2 }));
      }
      return { background: "accentSoft", texture: "dots", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  /* ========================================================================
     FAMÍLIA 0c: DUOTONE ELÉTRICO (9 layouts)
     Rosa-magenta e azul-elétrico chapados, fotos P&B tingidas em duas cores,
     asteriscos gigantes, manchetes condensadas em caixas por linha, números
     enormes e finos sobre padrões repetidos, ondas concêntricas, texto
     monoespaçado em tarjas e textura de plástico.
     ======================================================================== */
  {
    id: "duo-capa-foto",
    family: "duo",
    label: "Foto Tingida & Caixas",
    hint: "Foto em duas cores, asterisco gigante atrás e manchete condensada em caixas, uma por linha",
    kinds: ["cover", "image", "quote", "free"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      const head = mainText(c) || "O cinema e a estética do futuro";
      const role: ContentKey = c.title ? "title" : c.quote ? "quote" : c.body ? "body" : "items";
      els.push({ ...shapeEl("decor", "asterisk-bold", { x: Math.round(W * 0.3), y: Math.round(H * 0.02), w: Math.round(W * 0.42), h: Math.round(W * 0.42) }, "background"), rotation: 8 });
      const photo: Frame = { x: 0, y: Math.round(H * 0.14), w: Math.round(W * 0.64), h: H - Math.round(H * 0.14) };
      if (c.image || c.kind === "image") {
        els.push(imageEl("image", c.image ?? "", photo, { tone: "duo", duoLight: "accentSoft", duoDark: "primary" }));
      } else {
        const art = pickIllustration(head, c.art);
        els.push(iconEl("decor", art.id, art.paths, { x: -60, y: photo.y + 40, w: photo.w + 60, h: photo.w + 60 }, { color: "white", accentColor: "white", accentPaths: art.accentPaths, viewBox: art.viewBox, strokeWidth: 2.4 }));
      }
      if (c.eyebrow) els.push(textEl("eyebrow", c.eyebrow, { x: f.x - 30, y: f.y - 40, w: Math.round(f.w * 0.6), h: 60 }, { size: 46, weight: 300, upper: true, lineHeight: 1.1 }));
      const sub = first(c.subtitle, c.author, c.cta);
      const subRole: ContentKey = c.subtitle ? "subtitle" : c.author ? "author" : "cta";
      const boxW = Math.round(W * 0.54);
      const subH = sub ? 70 : 0;
      const bottom = f.y + f.h - (subH ? subH + 20 : 0);
      const fit = fitBoxed(head, boxW, 96, 5, Math.round(f.h * 0.6));
      boxedLines(els, role, head, { x: f.x + f.w - boxW, y: bottom - fit.h, w: boxW, h: fit.h }, { size: fit.size, fill: "background", align: "right" });
      if (sub) {
        els.push(textEl(subRole, sub, { x: f.x + f.w - boxW, y: f.y + f.h - subH, w: boxW, h: subH }, { font: "mono", size: 24, weight: 700, variant: "label", hug: true, fill: "surface", align: "right", lineHeight: 1.15 }));
      }
      return { background: "accent", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "duo-traco",
    family: "duo",
    label: "Traço Gigante",
    hint: "Ilustração em linha branca ocupando o post, manchete em caixas e fileira de asteriscos",
    kinds: ["cover", "free", "quote", "step"],
    build: (c, ctx) => {
      const { f, W } = ctx;
      const els: CanvasElement[] = [];
      const head = first(c.title, c.quote, c.body) || "Todo marketing é neuro";
      const role: ContentKey = c.title ? "title" : c.quote ? "quote" : "body";
      const art = pickIllustration(`${head} ${c.eyebrow ?? ""} ${c.subtitle ?? ""}`, c.art);
      const s = Math.round(W * 0.92);
      els.push(iconEl("decor", art.id, art.paths, { x: -Math.round(W * 0.08), y: f.y + 20, w: s, h: s }, { color: "white", accentColor: "white", accentPaths: art.accentPaths, viewBox: art.viewBox, strokeWidth: 2.2 }));
      if (c.eyebrow) els.push(textEl("eyebrow", c.eyebrow, { x: Math.round(W * 0.36), y: f.y - 40, w: Math.round(f.w * 0.6), h: 60 }, { size: 46, weight: 300, upper: true, lineHeight: 1.1 }));
      const boxW = Math.round(W * 0.46);
      const fit = fitBoxed(head, boxW, 100, 5, Math.round(f.h * 0.62));
      const top = Math.round(f.y + f.h * 0.3);
      boxedLines(els, role, head, { x: f.x + f.w - boxW, y: Math.min(top, f.y + f.h - fit.h - 140), w: boxW, h: fit.h }, { size: fit.size, fill: "background", align: "right" });
      els.push(textEl("decor", "*****", { x: f.x - 30, y: f.y + f.h - 120, w: 420, h: 110 }, { font: "display", size: 110, weight: 400, color: "white", lineHeight: 1 }));
      const sub = first(c.subtitle, c.step ? `#${c.step}` : undefined, c.cta);
      if (sub) {
        els.push(textEl(c.subtitle ? "subtitle" : c.step ? "step" : "cta", sub, { x: f.x + f.w - boxW, y: f.y + f.h - 64, w: boxW, h: 64 }, { font: "mono", size: 24, weight: 700, variant: "label", hug: true, fill: "surface", align: "right", lineHeight: 1.15 }));
      }
      return { background: "accent", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "duo-foto-mono",
    family: "duo",
    label: "Foto & Tarjas Mono",
    hint: "Foto tingida de ponta a ponta, asterisco no canto e texto de máquina em tarjas, linha a linha",
    kinds: ["image", "quote", "free", "cta"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      if (c.image || c.kind === "image") {
        els.push(imageEl("image", c.image ?? "", { x: 0, y: 0, w: W, h: H }, { tone: "duo", duoLight: "background", duoDark: "primary", overlay: 0.25 }));
      } else {
        els.push(shapeEl("decor", "ripples", { x: -Math.round(W * 0.5), y: -Math.round(H * 0.35), w: Math.round(W * 1.6), h: Math.round(H * 1.0) }, "accent", { opacity: 0.85 }));
      }
      els.push({ ...shapeEl("decor", "asterisk-bold", { x: W - 260, y: 50, w: 200, h: 200 }, "background"), rotation: 10 });
      if (c.eyebrow) els.push(textEl("eyebrow", c.eyebrow, { x: f.x - 30, y: f.y - 40, w: Math.round(f.w * 0.6), h: 60 }, { size: 46, weight: 300, upper: true, variant: "label", hug: true, fill: "primary", lineHeight: 1.1 }));
      const text = first(c.body, c.quote, c.title, c.subtitle) || "Uma frase que merece ser lida devagar";
      const role: ContentKey = c.body ? "body" : c.quote ? "quote" : c.title ? "title" : "subtitle";
      const boxW = Math.round(f.w * 0.9);
      let size = 40;
      let lines = splitChunks(text, Math.floor((boxW - 44) / (size * 0.62)), 99);
      while (size > 26 && lines.length > 7) {
        size -= 2;
        lines = splitChunks(text, Math.floor((boxW - 44) / (size * 0.62)), 99);
      }
      lines = splitChunks(text, Math.floor((boxW - 44) / (size * 0.62)), 7);
      const lineH = Math.round(size * 1.15 + 18);
      const sign = first(c.author, c.cta, c.note);
      const signRole: ContentKey = c.author ? "author" : c.cta ? "cta" : "note";
      const blockH = lines.length * lineH + (sign ? 80 : 0);
      let y = f.y + f.h - blockH;
      lines.forEach((ln, i) => {
        els.push(textEl(role, ln, { x: f.x, y, w: boxW, h: lineH }, { part: i, font: "mono", size, weight: 400, variant: "label", hug: true, fill: "accent", lineHeight: 1.15 }));
        y += lineH;
      });
      if (sign) {
        els.push(textEl(signRole, sign, { x: f.x, y: y + 16, w: boxW, h: 60 }, { size: 30, weight: 300, upper: true, variant: "label", hug: true, fill: "primary", lineHeight: 1.1 }));
      }
      return { background: "primary", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "duo-numero-padrao",
    family: "duo",
    label: "Número sobre Padrão",
    hint: "Número enorme e fino sobre um padrão repetido de interrogações, manchete em caixas e asterisco",
    kinds: ["checklist", "step", "cover", "free"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      els.push(shapeEl("decor", "glyph-grid", { x: 0, y: 0, w: W, h: H - (ctx.aspect === "story" ? 240 : 140) }, "background", { glyph: "?", opacity: 0.9 }));
      const items = listLines(c.items ?? "");
      const num = c.step ? c.step.replace(/^0+(?=\d)/, "") : String(items.length || 3);
      const head = first(c.title, c.quote, c.body) || "Referências para guardar";
      const role: ContentKey = c.title ? "title" : c.quote ? "quote" : "body";
      const numSize = Math.round(H * (ctx.aspect === "story" ? 0.42 : 0.56));
      const numH = Math.round(numSize * 0.92);
      const numY = Math.round(f.y + (f.h - numH) * 0.3);
      els.push(textEl(c.step ? "step" : "decor", num, { x: f.x - 40, y: numY, w: Math.round(W * 0.7), h: numH }, { size: numSize, weight: 200, color: c.step ? "contrast" : "white", lineHeight: 0.9 }));
      const boxX = f.x + Math.round(f.w * 0.16);
      const boxW = f.x + f.w - boxX;
      const fit = fitBoxed(head, boxW, 88, 5, Math.round(f.h * 0.5));
      let y = Math.min(numY + Math.round(numH * 0.55), f.y + f.h - fit.h - 40);
      y = boxedLines(els, role, head, { x: boxX, y, w: boxW, h: fit.h }, { size: fit.size, fill: "background", align: "left" });
      if (c.eyebrow) els.push(textEl("eyebrow", c.eyebrow, { x: f.x - 30, y: f.y - 40, w: Math.round(f.w * 0.7), h: 60 }, { size: 40, weight: 300, upper: true, variant: "label", hug: true, fill: "accent", lineHeight: 1.1 }));
      const extras = items.length ? items.slice(0, 4) : [first(c.subtitle, c.note, c.cta)].filter(Boolean);
      const extraRole: ContentKey = items.length ? "items" : c.subtitle ? "subtitle" : c.note ? "note" : "cta";
      y += 10;
      extras.forEach((ex, i) => {
        if (y + 56 > f.y + f.h) return;
        els.push(textEl(extraRole, ex, { x: boxX, y, w: boxW, h: 56 }, { part: i, font: "mono", size: 26, weight: 700, variant: "label", hug: true, fill: "surface", lineHeight: 1.15 }));
        y += 62;
      });
      els.push({ ...shapeEl("decor", "asterisk-bold", { x: f.x - 50, y: Math.round(H * 0.72), w: 170, h: 170 }, "white"), rotation: 0 });
      return { background: "accent", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "duo-plastico",
    family: "duo",
    label: "Plástico & Asterisco",
    hint: "Fundo com textura de plástico amassado, asterisco gigante e manchete condensada alinhada à direita",
    kinds: ["cover", "quote", "cta", "free"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      els.push({ ...shapeEl("decor", "asterisk-bold", { x: -Math.round(W * 0.12), y: Math.round(H * 0.12), w: Math.round(W * 0.86), h: Math.round(W * 0.86) }, "accent", { opacity: 0.92 }), rotation: 16 });
      const head = mainText(c) || "Tecnofilia e mercado de trabalho";
      const role: ContentKey = c.title ? "title" : c.quote ? "quote" : c.body ? "body" : "items";
      const tw = Math.round(f.w * 0.72);
      let size = head.length > 60 ? 100 : 130;
      let th = measureTextHeight(head, { w: tw, size, font: "condensed", upper: true, lineHeight: 0.98, minH: 100 });
      while (size > 60 && th > f.h * 0.62) {
        size -= 6;
        th = measureTextHeight(head, { w: tw, size, font: "condensed", upper: true, lineHeight: 0.98, minH: 80 });
      }
      const y = opticalStartY(f, th, 0.4);
      els.push(textEl(role, head, { x: f.x + f.w - tw, y, w: tw, h: th }, { font: "condensed", size, weight: 400, upper: true, align: "right", lineHeight: 0.98 }));
      if (c.eyebrow) els.push(textEl("eyebrow", c.eyebrow, { x: f.x - 30, y: f.y - 40, w: Math.round(f.w * 0.6), h: 60 }, { size: 46, weight: 300, upper: true, lineHeight: 1.1 }));
      const tag = first(c.cta, c.author, c.subtitle, c.note);
      if (tag) {
        els.push(textEl(c.cta ? "cta" : c.author ? "author" : c.subtitle ? "subtitle" : "note", tag, { x: f.x, y: f.y + f.h - 64, w: Math.round(f.w * 0.8), h: 64 }, { font: "mono", size: 28, weight: 700, variant: "label", hug: true, fill: "accent", lineHeight: 1.15 }));
      }
      return { background: "background", texture: "plastic", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "duo-entrevista",
    family: "duo",
    label: "Entrevista em Ondas",
    hint: "Ondas concêntricas atrás de um retrato recortado, palavra fina enorme e nome em duas caixas",
    kinds: ["cover", "image", "quote", "free"],
    build: (c, ctx) => {
      const { f, W, H, aspect } = ctx;
      const els: CanvasElement[] = [];
      const pw = Math.round(W * 0.66);
      const ph = Math.round(H * (aspect === "story" ? 0.46 : 0.52));
      const px = Math.round((W - pw) / 2);
      const py = H - (aspect === "story" ? 250 : 140) - ph;
      els.push(shapeEl("decor", "ripples", { x: -Math.round(W * 0.3), y: py - Math.round(W * 0.35), w: Math.round(W * 1.6), h: ph + Math.round(W * 0.8) }, "accent"));
      if (c.image || c.kind === "image") {
        els.push(imageEl("image", c.image ?? "", { x: px, y: py, w: pw, h: ph }, { tone: "bw" }));
      } else {
        els.push(shapeEl("decor", "circle", { x: px + 40, y: py + 30, w: pw - 80, h: pw - 80 }, "surface"));
        const art = pickIllustration(first(c.title, c.quote, c.subtitle), c.art);
        els.push(iconEl("decor", art.id, art.paths, { x: px + 90, y: py + 80, w: pw - 180, h: pw - 180 }, { color: "primary", accentColor: "accent", accentPaths: art.accentPaths, viewBox: art.viewBox, strokeWidth: 3 }));
      }
      const word = c.eyebrow || "Entrevista";
      els.push(textEl("eyebrow", word, { x: f.x - 30, y: f.y - 50, w: f.w + 60, h: 120 }, { size: word.length > 12 ? 70 : 104, weight: 300, upper: true, lineHeight: 1 }));
      const name = first(c.title, c.quote) || "Convidada especial";
      const role: ContentKey = c.title ? "title" : "quote";
      const words = name.split(/\s+/).filter(Boolean);
      const cut = Math.max(1, Math.ceil(words.length / 2));
      const parts = words.length > 1 ? [words.slice(0, cut).join(" "), words.slice(cut).join(" ")] : [name];
      let size = 72;
      const width = (t: string, s: number) => Math.round(t.length * s * 0.47 + 60);
      while (size > 36 && parts.reduce((a, p) => a + width(p, size), 0) > f.w + 60) size -= 4;
      let x = f.x - 30;
      const y = f.y + 80;
      parts.forEach((p, i) => {
        const w = Math.min(f.w + 60, width(p, size));
        if (x + w > f.x + f.w + 30) x = f.x - 30;
        els.push(textEl(role, p, { x, y: i && x === f.x - 30 ? y + size + 40 : y, w, h: size + 30 }, { part: i, font: "condensed", size, weight: 400, upper: true, variant: "label", fill: i ? "accent" : "surface", align: "center", lineHeight: 1.0 }));
        x += w;
      });
      const sub = first(c.subtitle, c.body, c.author);
      if (sub) {
        const sh = Math.min(130, measureTextHeight(sub, { w: Math.round(f.w * 0.62), size: 24, font: "mono", variant: "label", lineHeight: 1.25, minH: 50, maxH: 130 }));
        els.push(textEl(c.subtitle ? "subtitle" : c.body ? "body" : "author", sub, { x: f.x - 30, y: y + 2 * size + 110, w: Math.round(f.w * 0.62), h: sh }, { font: "mono", size: 24, weight: 700, variant: "label", fill: "surface", lineHeight: 1.25 }));
      }
      els.push(textEl("decor", "****", { x: W - 330, y: H - (aspect === "story" ? 360 : 250), w: 320, h: 100 }, { font: "display", size: 96, weight: 400, color: "white", lineHeight: 1 }));
      return { background: "background", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "duo-numero-asteriscos",
    family: "duo",
    label: "Número & Asteriscos",
    hint: "Fundo claro coberto de asteriscos, número gigante e fino e a manchete numa caixa cheia",
    kinds: ["checklist", "step", "cover", "cta"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      els.push(shapeEl("decor", "glyph-grid", { x: 0, y: 0, w: W, h: H - (ctx.aspect === "story" ? 240 : 140) }, "background", { glyph: "*" }));
      const items = listLines(c.items ?? "");
      const num = c.step ? c.step.replace(/^0+(?=\d)/, "") : String(items.length || 5);
      const numSize = Math.round(H * (ctx.aspect === "story" ? 0.5 : 0.68));
      const numH = Math.round(numSize * 0.86);
      const head = first(c.title, c.quote, c.body) || "Livros incríveis para o seu repertório";
      const role: ContentKey = c.title ? "title" : c.quote ? "quote" : "body";
      const fit = fitBoxed(head, f.w, 92, 3, Math.round(f.h * 0.34));
      const headY = f.y + f.h - fit.h;
      const numY = Math.max(f.y + 40, headY - numH + Math.round(numSize * 0.12));
      els.push(textEl(c.step ? "step" : "decor", num, { x: f.x - 20, y: numY, w: Math.round(W * 0.8), h: numH }, { size: numSize, weight: 200, color: c.step ? "contrast" : "accent", lineHeight: 0.86 }));
      if (c.eyebrow) els.push(textEl("eyebrow", c.eyebrow, { x: f.x - 30, y: f.y - 40, w: Math.round(f.w * 0.7), h: 60 }, { size: 40, weight: 300, upper: true, variant: "label", hug: true, fill: "surface", lineHeight: 1.1 }));
      boxedLines(els, role, head, { x: f.x, y: headY, w: f.w, h: fit.h }, { size: fit.size, fill: "accent", align: "left" });
      return { background: "surface", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "duo-lista-caixas",
    family: "duo",
    label: "Lista em Caixas",
    hint: "Cada item numa tarja de máquina com número, manchete em caixas e asterisco gigante no canto",
    kinds: ["checklist", "step", "free"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      els.push({ ...shapeEl("decor", "asterisk-bold", { x: W - Math.round(W * 0.42), y: H - Math.round(W * 0.5), w: Math.round(W * 0.6), h: Math.round(W * 0.6) }, "background", { opacity: 0.95 }), rotation: 12 });
      const head = first(c.title, c.quote) || "O que revisar antes de entregar";
      let y = f.y - 40;
      if (c.eyebrow) {
        els.push(textEl("eyebrow", c.eyebrow, { x: f.x - 30, y, w: Math.round(f.w * 0.8), h: 60 }, { size: 44, weight: 300, upper: true, lineHeight: 1.1 }));
        y += 90;
      }
      const fit = fitBoxed(head, Math.round(f.w * 0.9), 84, 3, Math.round(f.h * 0.34));
      y = boxedLines(els, c.title ? "title" : "quote", head, { x: f.x - 30, y, w: Math.round(f.w * 0.9), h: fit.h }, { size: fit.size, fill: "background", align: "left" }) + 36;
      const rows = listLines(first(c.items, c.body, c.subtitle)).slice(0, 6);
      const rowsRole: ContentKey = c.items ? "items" : c.body ? "body" : "subtitle";
      const iw = Math.round(f.w * 0.84);
      rows.forEach((row, i) => {
        const h = measureTextHeight(row, { w: iw, size: 30, font: "mono", variant: "label", lineHeight: 1.2, minH: 64, maxH: 150 });
        if (y + h > f.y + f.h) return;
        els.push(textEl("decor", String(i + 1).padStart(2, "0"), { x: f.x - 30, y, w: 90, h: 64 }, { font: "condensed", size: 56, weight: 400, color: "white", lineHeight: 1.1 }));
        els.push(textEl(rowsRole, row, { x: f.x + 70, y, w: iw, h }, { part: i, font: "mono", size: 30, weight: 700, variant: "label", hug: true, fill: i % 2 ? "background" : "surface", lineHeight: 1.2 }));
        y += h + 16;
      });
      return { background: "accent", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "duo-asterisco-foto",
    family: "duo",
    label: "Asterisco sobre Foto",
    hint: "Foto escura tingida, um asterisco enorme no centro e a chamada pequena numa tarja",
    kinds: ["image", "cover", "cta", "free"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      els.push(imageEl("image", c.image ?? "", { x: 0, y: 0, w: W, h: H }, { tone: "duo", duoLight: "accent", duoDark: "primary", overlay: 0.25 }));
      const s = Math.round(W * 0.78);
      els.push(shapeEl("decor", "asterisk-bold", { x: Math.round((W - s) / 2), y: Math.round(H * 0.42 - s / 2), w: s, h: s }, "background"));
      if (c.eyebrow) els.push(textEl("eyebrow", c.eyebrow, { x: f.x - 30, y: f.y - 40, w: Math.round(f.w * 0.7), h: 60 }, { size: 46, weight: 300, upper: true, variant: "label", hug: true, fill: "primary", lineHeight: 1.1 }));
      const head = mainText(c) || "Saiu um texto novo no blog";
      const role: ContentKey = c.title ? "title" : c.quote ? "quote" : c.body ? "body" : "items";
      const sub = first(c.subtitle, c.cta, c.author);
      const fit = fitBoxed(head, f.w, 76, 3, Math.round(f.h * 0.3));
      const y = f.y + f.h - fit.h - (sub ? 80 : 0);
      boxedLines(els, role, head, { x: f.x - 30, y, w: f.w + 30, h: fit.h }, { size: fit.size, fill: "background", align: "left" });
      if (sub) {
        els.push(textEl(c.subtitle ? "subtitle" : c.cta ? "cta" : "author", sub, { x: f.x - 30, y: f.y + f.h - 64, w: f.w, h: 64 }, { font: "mono", size: 26, weight: 700, variant: "label", hug: true, fill: "surface", lineHeight: 1.15 }));
      }
      return { background: "primary", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  /* ========================================================================
     FAMÍLIA 0d: MANCHETE NUMERADA & RECORTE (8 layouts)
     Fundos chapados que mudam a cada página, manchete curta numerada em
     caixa-alta preta no topo, recorte de foto P&B com forma de cor atrás
     (círculo, explosão, papel rasgado, mancha), rabiscos, coroas, estrelas
     desenhadas à mão e textura de papel.
     ======================================================================== */
  {
    id: "num-circulo",
    family: "numerada",
    label: "Numerada & Círculo",
    hint: "Manchete numerada no topo e recorte P&B na frente de um círculo de cor",
    kinds: ["step", "cover", "quote", "free", "image"],
    build: (c, ctx) => {
      const { W, H } = ctx;
      const els: CanvasElement[] = [];
      const top = numHeadline(els, c, ctx, 0.82);
      const vb = numVisualBox(ctx, top, 0.66, "right");
      const d = Math.round(vb.w * 0.82);
      els.push(shapeEl("decor", "circle", { x: vb.x + vb.w - d + 30, y: vb.y - 20, w: d, h: d }, "accent"));
      numVisual(els, c, vb);
      els.push({ ...shapeEl("decor", "crown", { x: vb.x + Math.round(vb.w * 0.3), y: vb.y - 90, w: 130, h: 86 }, "contrast"), rotation: -8 });
      els.push({ ...shapeEl("decor", "hatch", { x: 60, y: Math.round(H * 0.66), w: 150, h: 110 }, "contrast"), rotation: 0 });
      void W;
      return { background: "background", texture: "paper", elements: [...els, ...numSub(c, ctx), ...colagemChrome(ctx)] };
    },
  },

  {
    id: "num-explosao",
    family: "numerada",
    label: "Numerada & Explosão",
    hint: "Explosão de cor estourando no canto, manchete numerada e recorte P&B embaixo",
    kinds: ["step", "cover", "cta", "free", "image"],
    build: (c, ctx) => {
      const { W, H } = ctx;
      const els: CanvasElement[] = [];
      const b = Math.round(W * 0.62);
      els.push({ ...shapeEl("decor", "burst", { x: W - Math.round(b * 0.78), y: -Math.round(b * 0.18), w: b, h: b }, "accent"), rotation: 12 });
      const top = numHeadline(els, c, ctx, 0.66);
      const vb = numVisualBox(ctx, top, 0.62, "center");
      numVisual(els, c, vb);
      els.push({ ...shapeEl("decor", "crown", { x: W - 300, y: Math.round(H * 0.08), w: 120, h: 80 }, "contrast"), rotation: 10 });
      els.push({ ...shapeEl("decor", "scribble", { x: 50, y: Math.round(H * 0.62), w: 170, h: 120 }, "contrast"), rotation: -14 });
      return { background: "surface", texture: "paper", elements: [...els, ...numSub(c, ctx), ...colagemChrome(ctx)] };
    },
  },

  {
    id: "num-rasgado",
    family: "numerada",
    label: "Numerada & Papel Rasgado",
    hint: "Pedaço de papel rasgado atrás do recorte, estrela desenhada e traços à mão",
    kinds: ["step", "quote", "free", "cover", "image"],
    build: (c, ctx) => {
      const { W, H } = ctx;
      const els: CanvasElement[] = [];
      const top = numHeadline(els, c, ctx, 0.8);
      const vb = numVisualBox(ctx, top, 0.62, "left");
      els.push({ ...shapeEl("decor", "torn", { x: vb.x - 30, y: vb.y + Math.round(vb.h * 0.12), w: Math.round(vb.w * 0.95), h: Math.round(vb.h * 0.7) }, "accentSoft"), rotation: -6 });
      numVisual(els, c, vb);
      els.push({ ...shapeEl("decor", "star-sketch", { x: W - 260, y: Math.round(H * 0.5), w: 150, h: 150 }, "contrast"), rotation: 8 });
      els.push({ ...shapeEl("decor", "hatch", { x: W - 220, y: Math.round(H * 0.72), w: 140, h: 100 }, "contrast"), rotation: 0 });
      return { background: "accent", texture: "paper", elements: [...els, ...numSub(c, ctx), ...colagemChrome(ctx)] };
    },
  },

  {
    id: "num-foto-cheia",
    family: "numerada",
    label: "Numerada sobre Foto",
    hint: "Foto P&B de ponta a ponta, manchete numerada em caixas claras e coroa desenhada",
    kinds: ["image", "cover", "step", "quote", "free"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      if (c.image || c.kind === "image") {
        els.push(imageEl("image", c.image ?? "", { x: 0, y: 0, w: W, h: H }, { tone: "bw", overlay: 0.25 }));
      } else {
        const art = pickIllustration(first(c.title, c.quote, c.body), c.art);
        els.push(shapeEl("decor", "circle", { x: Math.round(W * 0.2), y: Math.round(H * 0.34), w: Math.round(W * 0.7), h: Math.round(W * 0.7) }, "accent"));
        els.push(iconEl("decor", art.id, art.paths, { x: Math.round(W * 0.16), y: Math.round(H * 0.3), w: Math.round(W * 0.78), h: Math.round(W * 0.78) }, { color: "contrast", accentColor: "surface", accentPaths: art.accentPaths, viewBox: art.viewBox, strokeWidth: 3.2 }));
      }
      const head = first(c.title, c.quote, c.body) || "Pensar também é agir";
      const role: ContentKey = c.title ? "title" : c.quote ? "quote" : "body";
      const text = c.step ? `${c.step.replace(/^0+(?=\d)/, "")}. ${head}` : head;
      const size = text.length > 44 ? 56 : 70;
      const maxChars = Math.max(6, Math.floor((f.w * 0.8 - 44) / (size * 0.72)));
      const lines = splitChunks(text, maxChars, 5);
      const lineH = Math.round(size * 1.05 + 26);
      let y = f.y - 20;
      lines.forEach((ln, i) => {
        els.push(textEl(role, ln, { x: f.x - 30, y, w: Math.round(f.w * 0.86), h: lineH }, { part: i, font: "display", size, weight: 400, upper: true, variant: "label", hug: true, fill: "surface", lineHeight: 1.0 }));
        y += lineH + 2;
      });
      els.push({ ...shapeEl("decor", "crown", { x: f.x + Math.round(f.w * 0.62), y: y + 10, w: 130, h: 86 }, "accent"), rotation: 8 });
      return { background: "primary", texture: "grain", elements: [...els, ...numSub(c, ctx, "surface"), ...colagemChrome(ctx)] };
    },
  },

  {
    id: "num-objeto",
    family: "numerada",
    label: "Numerada & Objeto",
    hint: "Objeto grande desenhado sobre mancha de cor, manchete numerada e brilhos à mão",
    kinds: ["step", "cover", "free", "quote", "cta"],
    build: (c, ctx) => {
      const { W, H } = ctx;
      const els: CanvasElement[] = [];
      const top = numHeadline(els, c, ctx, 0.78);
      const vb = numVisualBox(ctx, top, 0.78, "center");
      const cd = Math.round(Math.min(vb.w, vb.h) * 0.92);
      els.push(shapeEl("decor", "circle", { x: vb.x + Math.round((vb.w - cd) / 2) + 40, y: vb.y + vb.h - cd - 10, w: cd, h: cd }, "accent"));
      const art = pickIllustration(`${first(c.title, c.quote, c.body)} ${c.subtitle ?? ""}`, c.art);
      const s = Math.min(vb.w, vb.h);
      els.push(iconEl("decor", art.id, art.paths, { x: vb.x + Math.round((vb.w - s) / 2), y: vb.y + Math.round((vb.h - s) / 2), w: s, h: s }, { color: "contrast", accentColor: "surface", accentPaths: art.accentPaths, viewBox: art.viewBox, strokeWidth: 3.4 }));
      els.push(shapeEl("decor", "sparkle", { x: W - 200, y: Math.round(H * 0.4), w: 90, h: 90 }, "contrast"));
      els.push({ ...shapeEl("decor", "zigzag", { x: 60, y: Math.round(H * 0.48), w: 180, h: 70 }, "contrast"), rotation: -10 });
      return { background: "accentSoft", texture: "paper", elements: [...els, ...numSub(c, ctx), ...colagemChrome(ctx)] };
    },
  },

  {
    id: "num-grafico",
    family: "numerada",
    label: "Numerada & Seta de Gráfico",
    hint: "Manchete numerada, seta de gráfico subindo em zigue-zague e recorte P&B atrás",
    kinds: ["step", "cover", "free", "cta", "image"],
    build: (c, ctx) => {
      const { W, H } = ctx;
      const els: CanvasElement[] = [];
      const top = numHeadline(els, c, ctx, 0.7);
      const vb = numVisualBox(ctx, top, 0.6, "right");
      els.push(shapeEl("decor", "circle", { x: vb.x + Math.round(vb.w * 0.25), y: vb.y - 40, w: Math.round(vb.w * 0.6), h: Math.round(vb.w * 0.6) }, "surface", { opacity: 0.9 }));
      numVisual(els, c, vb);
      els.push(shapeEl("decor", "chart-arrow", { x: 30, y: Math.round(vb.y + vb.h * 0.05), w: Math.round(W * 0.86), h: Math.round(vb.h * 0.6) }, "accentSoft"));
      void H;
      return { background: "accent", texture: "paper", elements: [...els, ...numSub(c, ctx), ...colagemChrome(ctx)] };
    },
  },

  {
    id: "num-retrato",
    family: "numerada",
    label: "Numerada & Foto Impressa",
    hint: "Foto impressa com borda branca, inclinada sobre um círculo de cor, e rabiscos",
    kinds: ["image", "step", "quote", "cover", "free"],
    build: (c, ctx) => {
      const { W, H } = ctx;
      const els: CanvasElement[] = [];
      const top = numHeadline(els, c, ctx, 0.8);
      const vb = numVisualBox(ctx, top, 0.7, "center");
      const d = Math.round(vb.w * 0.6);
      els.push(shapeEl("decor", "circle", { x: vb.x + vb.w - d + 20, y: vb.y - 30, w: d, h: d }, "accent"));
      const pw = Math.round(vb.w * 0.86);
      const ph = Math.min(vb.h - 20, Math.round(pw * 0.78));
      const px = vb.x + Math.round((vb.w - pw) / 2);
      const py = vb.y + Math.round((vb.h - ph) / 2);
      els.push({ ...shapeEl("decor", "rect", { x: px, y: py, w: pw, h: ph }, "white", { radius: 4, shadow: "soft" }), rotation: -5 });
      const inner: Frame = { x: px + 22, y: py + 22, w: pw - 44, h: ph - 44 };
      if (c.image || c.kind === "image") {
        els.push({ ...imageEl("image", c.image ?? "", inner, { tone: "bw" }), rotation: -5 });
      } else {
        els.push({ ...shapeEl("decor", "rect", inner, "accentSoft", { radius: 0 }), rotation: -5 });
        const art = pickIllustration(first(c.title, c.quote, c.body), c.art);
        const s = Math.min(inner.w, inner.h) - 40;
        els.push({ ...iconEl("decor", art.id, art.paths, { x: inner.x + Math.round((inner.w - s) / 2), y: inner.y + 20, w: s, h: s }, { color: "contrast", accentColor: "accent", accentPaths: art.accentPaths, viewBox: art.viewBox, strokeWidth: 3.2 }), rotation: -5 });
      }
      els.push({ ...shapeEl("decor", "squiggle", { x: Math.round(W * 0.5), y: Math.min(H - 220, py + ph + 10), w: 260, h: 70 }, "contrast"), rotation: -6 });
      return { background: "surface", texture: "paper", elements: [...els, ...numSub(c, ctx), ...colagemChrome(ctx)] };
    },
  },

  {
    id: "num-pixels",
    family: "numerada",
    label: "Numerada & Pixels",
    hint: "Cascata de quadradinhos coloridos, manchete numerada e recorte P&B no canto",
    kinds: ["step", "cover", "free", "quote", "image"],
    build: (c, ctx) => {
      const { W, H } = ctx;
      const els: CanvasElement[] = [];
      const top = numHeadline(els, c, ctx, 0.82);
      const vb = numVisualBox(ctx, top, 0.6, "left");
      const fills: CanvasColor[] = ["accent", "accentSoft", "primary", "surface"];
      for (let i = 0; i < 10; i++) {
        const s = 46 + (i % 3) * 18;
        els.push({ ...shapeEl("decor", "rect", { x: Math.round(W * 0.56 + ((i * 53) % 260)), y: Math.round(vb.y + i * (vb.h / 11)), w: s, h: s }, fills[i % fills.length]!, { radius: 0 }), rotation: (i % 2 ? 6 : -4) });
      }
      numVisual(els, c, vb);
      els.push({ ...shapeEl("decor", "hatch", { x: W - 200, y: Math.round(H * 0.3), w: 130, h: 90 }, "contrast"), rotation: 0 });
      return { background: "background", texture: "paper", elements: [...els, ...numSub(c, ctx), ...colagemChrome(ctx)] };
    },
  },

  /* ========================================================================
     FAMÍLIA 0e: ROSA & BORDÔ (9 layouts)
     Rosa-claro e bordô, serifa display alta e itálica misturada com sans
     bold e cursiva, balões de mensagem, janelas de app, passos em tarjas,
     palavras soltas ao redor do título, quadriculado, brilhos, celular e
     post-it sobre foto de mesa.
     ======================================================================== */
  {
    id: "rosa-passos",
    family: "rosa",
    label: "Boas-vindas em Passos",
    hint: "Título em serifa itálica, subtítulo sans com palavra grifada, passos em tarjas e celular de lado",
    kinds: ["checklist", "step", "cover", "cta"],
    build: (c, ctx) => {
      const { f, W, H, aspect } = ctx;
      const els: CanvasElement[] = [];
      const head = first(c.title, c.quote) || "Bem-vinda!";
      const size = head.length > 24 ? 84 : 118;
      const th = measureTextHeight(head, { w: f.w, size, font: "serif", lineHeight: 1.0, minH: 100, maxH: 300 });
      els.push(textEl(c.title ? "title" : "quote", head, { x: f.x, y: f.y, w: f.w, h: th }, { font: "serif", italic: true, size, weight: 500, align: "center", lineHeight: 1.0 }));
      let y = f.y + th + 10;
      const sub = first(c.subtitle, c.step ? undefined : c.eyebrow);
      if (sub) {
        els.push(textEl(c.subtitle ? "subtitle" : "eyebrow", sub, { x: f.x, y, w: f.w, h: 60 }, { size: 40, weight: 800, align: "center", lineHeight: 1.2, markColor: "accentSoft" }));
        y += 90;
      }
      const phoneW = Math.round(W * 0.36);
      const phoneX = W - phoneW + 60;
      const phoneY = Math.round(y + 20);
      els.push(shapeEl("decor", "phone", { x: phoneX, y: phoneY, w: phoneW, h: H - phoneY + 200 }, "primary"));
      els.push(shapeEl("decor", "rect", { x: phoneX + 18, y: phoneY + 18, w: phoneW - 36, h: H - phoneY + 160 }, "surface", { radius: 40 }));
      els.push(shapeEl("decor", "sparkle", { x: phoneX - 70, y: phoneY - 30, w: 64, h: 64 }, "accent"));
      const pArt = pickIllustration(head, c.art);
      const pa = phoneW - 120;
      els.push(iconEl("decor", pArt.id, pArt.paths, { x: phoneX + 50, y: phoneY + 90, w: pa, h: pa }, { color: "primary", accentColor: "accent", accentPaths: pArt.accentPaths, viewBox: pArt.viewBox, strokeWidth: 3 }));
      els.push(shapeEl("decor", "rect", { x: phoneX + 50, y: phoneY + 110 + pa, w: pa, h: 22 }, "accentSoft", { radius: 11 }));
      els.push(shapeEl("decor", "rect", { x: phoneX + 50, y: phoneY + 150 + pa, w: Math.round(pa * 0.6), h: 22 }, "accentSoft", { radius: 11 }));
      const rows = listLines(first(c.items, c.body)).slice(0, 4);
      const steps = rows.length ? rows : ["Salve este post", "Escreva sua tese", "Mande para correção"];
      const role: ContentKey = c.items ? "items" : c.body ? "body" : "decor" as ContentKey;
      const cw = phoneX - f.x - 40;
      const bottom = f.y + f.h - (c.note || c.cta ? 70 : 0);
      steps.forEach((st, i) => {
        const ch = measureTextHeight(st, { w: cw, size: 38, variant: "card", lineHeight: 1.22, minH: 90, maxH: 220 });
        if (y + 50 + ch > bottom) return;
        els.push(textEl("decor", `PASSO ${steps.length === 1 && c.step ? c.step : i + 1}`, { x: f.x + Math.round(cw * 0.25), y, w: Math.round(cw * 0.5), h: 50 }, { size: 28, weight: 800, upper: true, variant: "label", hug: true, fill: "primary", align: "center", lineHeight: 1.1 }));
        y += 60;
        els.push(textEl(role === ("decor" as ContentKey) ? "decor" : role, st, { x: f.x, y, w: cw, h: ch }, { part: i, size: 38, weight: 600, variant: "card", fill: "accentSoft", lineHeight: 1.22 }));
        y += ch + 24;
      });
      const tail = first(c.note, c.cta);
      if (tail) els.push(textEl(c.note ? "note" : "cta", tail, { x: f.x, y: f.y + f.h - 56, w: cw, h: 56 }, { font: "script", size: 48, weight: 400, lineHeight: 1 }));
      void aspect;
      return { background: "background", texture: "none", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "rosa-mensagens",
    family: "rosa",
    label: "Recebi uma Mensagem",
    hint: "Manchete sans bold no meio, balões de mensagem espalhados e um celular segurado por baixo",
    kinds: ["cta", "free", "quote", "checklist", "cover"],
    build: (c, ctx) => {
      const { f, W, H, aspect } = ctx;
      const els: CanvasElement[] = [];
      const head = first(c.title, c.quote) || "chegou mensagem";
      const size = head.length > 30 ? 84 : 112;
      const th = measureTextHeight(head, { w: f.w, size, lineHeight: 0.98, minH: 100, maxH: 300 });
      const lines = listLines(first(c.items, c.body, c.subtitle)).slice(0, 6);
      const bubbles = lines.length ? lines : c.author ? ["Posso tirar uma dúvida?", c.author] : ["Posso tirar uma dúvida?", "Claro! Manda aqui", "Acabei de enviar!", "Já vou te responder"];
      const role: ContentKey = c.items ? "items" : c.body ? "body" : c.subtitle ? "subtitle" : ("decor" as ContentKey);
      const authorOnly = !lines.length && Boolean(c.author);
      const headY = Math.round(f.y + f.h * 0.3);
      els.push(textEl(c.title ? "title" : "quote", head, { x: f.x, y: headY, w: f.w, h: th }, { size, weight: 800, align: "center", lineHeight: 0.98 }));
      const phoneW = Math.round(W * 0.42);
      const phoneY = headY + th + 40;
      const phX = Math.round((W - phoneW) / 2);
      els.push({ ...shapeEl("decor", "phone", { x: phX, y: phoneY, w: phoneW, h: H - phoneY + 300 }, "primary"), rotation: 0 });
      els.push(shapeEl("decor", "rect", { x: phX + 16, y: phoneY + 16, w: phoneW - 32, h: H - phoneY + 260 }, "surface", { radius: 36 }));
      [0, 1, 2].forEach(k => els.push(shapeEl("decor", "rect", { x: phX + 44 + (k % 2) * 60, y: phoneY + 80 + k * 62, w: phoneW - 148, h: 40 }, k % 2 ? "accent" : "accentSoft", { radius: 20 })));
      const slots: Array<[number, number]> = [
        [f.x - 30, f.y - 20], [f.x + Math.round(f.w * 0.5), f.y + 10], [f.x - 30, f.y + 150], [f.x + Math.round(f.w * 0.52), f.y + 170],
        [f.x - 30, phoneY + 40], [f.x + Math.round(f.w * 0.66), phoneY + 120],
      ];
      bubbles.forEach((b, i) => {
        const [bx, by] = slots[i % slots.length]!;
        const bw = Math.round(f.w * (i >= 4 ? 0.36 : 0.48));
        const bh = measureTextHeight(b, { w: bw, size: 24, variant: "card", lineHeight: 1.2, minH: 64, maxH: 150 });
        if (by + bh > (i < 4 ? headY - 10 : f.y + f.h)) return;
        const bRole: ContentKey = authorOnly ? (i === 1 ? "author" : ("decor" as ContentKey)) : role;
        els.push({ ...textEl(bRole, b, { x: bx, y: by, w: bw, h: bh }, { part: authorOnly ? undefined : i, size: 24, weight: 600, variant: "card", fill: i % 2 ? "accentSoft" : "surface", lineHeight: 1.2 }), rotation: i % 2 ? 2 : -2 });
      });
      void aspect;
      return { background: "background", texture: "none", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "rosa-palavras-soltas",
    family: "rosa",
    label: "Pergunta & Palavras Soltas",
    hint: "Pergunta em serifa display no centro e palavras soltas espalhadas em volta, em sans e cursiva",
    kinds: ["checklist", "cover", "free", "quote"],
    build: (c, ctx) => {
      const { f } = ctx;
      const els: CanvasElement[] = [];
      const head = first(c.title, c.quote) || "O que eu posso fazer por você?";
      const size = head.length > 40 ? 92 : 118;
      const tw = Math.round(f.w * 0.7);
      const th = measureTextHeight(head, { w: tw, size, font: "serif", lineHeight: 0.92, minH: 120, maxH: Math.round(f.h * 0.6) });
      const ty = opticalStartY(f, th, 0.5);
      els.push(textEl(c.title ? "title" : "quote", head, { x: f.x + Math.round((f.w - tw) / 2), y: ty, w: tw, h: th }, { font: "serif", size, weight: 600, align: "center", lineHeight: 0.92 }));
      const top = (c.eyebrow ?? "").split(/[·|,]/).map(t => t.trim()).filter(Boolean).slice(0, 3);
      top.forEach((t, i) => {
        els.push(textEl("decor", t, { x: f.x + i * Math.round(f.w / 3), y: f.y - 40, w: Math.round(f.w / 3), h: 34 }, { size: 20, weight: 700, upper: true, align: i === 0 ? "left" : i === 1 ? "center" : "right", lineHeight: 1.2 }));
      });
      const words = listLines(first(c.items, c.body, c.subtitle)).slice(0, 8);
      const role: ContentKey = c.items ? "items" : c.body ? "body" : "subtitle";
      // [x relativo, faixa: -2/-1 acima do título, 1/2 abaixo, rotação]
      const spots: Array<[number, number, number]> = [
        [0.6, -1, -6], [0.04, -1, 3], [0.66, 1, 5], [0.02, 1, -6], [0.35, -2, 0], [0.38, 2, 2], [0.0, -2, -4], [0.7, 2, -3],
      ];
      words.forEach((w, i) => {
        const [sx, band, rot] = spots[i]!;
        const script = i % 3 === 1;
        const bw = Math.round(f.w * 0.3);
        const y = band < 0 ? ty - 20 - Math.abs(band) * 80 : ty + th + 10 + (band - 1) * 80;
        const box: Frame = { x: Math.round(f.x + f.w * sx), y: Math.max(f.y, Math.min(f.y + f.h - 60, y)), w: bw, h: script ? 70 : 60 };
        if (box.x + box.w > f.x + f.w) box.x = f.x + f.w - box.w;
        els.push({ ...textEl(role, w, box, { part: i, font: script ? "script" : "sans", size: script ? 52 : 26, weight: script ? 400 : 700, upper: !script, align: "center", lineHeight: 1.1 }), rotation: rot });
      });
      const tail = first(c.note, c.cta, c.author);
      if (tail) els.push(textEl(c.note ? "note" : c.cta ? "cta" : "author", tail, { x: f.x, y: f.y + f.h - 40, w: f.w, h: 40 }, { size: 20, weight: 700, upper: true, align: "center", lineHeight: 1.2 }));
      return { background: "surface", texture: "none", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "rosa-foto-serifa",
    family: "rosa",
    label: "Foto & Serifa Gigante",
    hint: "Foto grande de pessoa, título enorme em serifa fina por cima e cursiva pequena",
    kinds: ["image", "cover", "quote", "free"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      const head = first(c.title, c.quote) || "Formas de estudar comigo";
      const size = head.length > 30 ? 104 : 140;
      const th = measureTextHeight(head, { w: f.w + 40, size, font: "serif", upper: true, lineHeight: 0.9, minH: 120, maxH: Math.round(f.h * 0.5) });
      if (c.image || c.kind === "image") {
        const iy = Math.max(Math.round(H * 0.18), f.y + th + 30);
        els.push(imageEl("image", c.image ?? "", { x: 0, y: iy, w: W, h: H - iy }, {}));
      } else {
        const art = pickIllustration(first(c.title, c.quote), c.art);
        const s = Math.round(W * 0.78);
        els.push(shapeEl("decor", "circle", { x: Math.round((W - s) / 2), y: Math.round(H * 0.4), w: s, h: s }, "accentSoft"));
        els.push(iconEl("decor", art.id, art.paths, { x: Math.round((W - s) / 2) + 60, y: Math.round(H * 0.4) + 60, w: s - 120, h: s - 120 }, { color: "primary", accentColor: "accent", accentPaths: art.accentPaths, viewBox: art.viewBox, strokeWidth: 3 }));
      }
      if (c.eyebrow) els.push(textEl("eyebrow", c.eyebrow, { x: f.x, y: f.y - 40, w: f.w, h: 34 }, { size: 20, weight: 800, upper: true, align: "center", lineHeight: 1.2 }));
      els.push(textEl(c.title ? "title" : "quote", head, { x: f.x - 20, y: f.y, w: f.w + 40, h: th }, { font: "serif", size, weight: 300, upper: true, align: "center", lineHeight: 0.9, color: "primary" }));
      const sub = first(c.subtitle, c.body, c.author, c.cta);
      if (sub) els.push(textEl(c.subtitle ? "subtitle" : c.body ? "body" : c.author ? "author" : "cta", sub, { x: f.x + Math.round(f.w * 0.45), y: f.y + th + 50, w: Math.round(f.w * 0.55), h: 70 }, { font: "script", size: 52, weight: 400, align: "right", lineHeight: 1, variant: "label", hug: true, fill: "surface" }));
      return { background: "background", texture: "none", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "rosa-tarja-script",
    family: "rosa",
    label: "Tarja & Cursiva",
    hint: "Manchete sans bold com uma linha em tarja bordô e outra em cursiva, etiquetas com setas em volta",
    kinds: ["cover", "checklist", "image", "free"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      const head = first(c.title, c.quote) || "Sem tempo para revisar seu texto";
      const role: ContentKey = c.title ? "title" : "quote";
      const chunks = splitChunks(head, Math.max(10, Math.ceil(head.length / 3)), 3);
      let y = f.y - 10;
      chunks.forEach((ch, i) => {
        const script = i === chunks.length - 1 && chunks.length > 1;
        const tarja = i === 1 && chunks.length > 2;
        const h = script ? 96 : 80;
        els.push(textEl(role, ch, { x: f.x, y, w: f.w, h }, { part: i, font: script ? "script" : "sans", size: script ? 86 : 58, weight: script ? 400 : 900, upper: !script, align: "center", lineHeight: 1.05, variant: tarja ? "label" : "plain", hug: tarja, fill: tarja ? "primary" : undefined }));
        y += h + 6;
      });
      const vb: Frame = { x: Math.round(W * 0.2), y: y + 30, w: Math.round(W * 0.6), h: H - (ctx.aspect === "story" ? 250 : 130) - (y + 30) };
      if (c.image || c.kind === "image") {
        els.push(imageEl("image", c.image ?? "", vb, { fit: "contain" }));
      } else {
        const art = pickIllustration(head, c.art);
        const s = Math.min(vb.w, vb.h);
        els.push(shapeEl("decor", "circle", { x: vb.x + Math.round((vb.w - s) / 2), y: vb.y, w: s, h: s }, "accentSoft"));
        els.push(iconEl("decor", art.id, art.paths, { x: vb.x + Math.round((vb.w - s) / 2) + 40, y: vb.y + 40, w: s - 80, h: s - 80 }, { color: "primary", accentColor: "accent", accentPaths: art.accentPaths, viewBox: art.viewBox, strokeWidth: 3 }));
      }
      const tags = listLines(first(c.items, c.body, c.subtitle)).slice(0, 6);
      const tagRole: ContentKey = c.items ? "items" : c.body ? "body" : "subtitle";
      tags.forEach((t, i) => {
        const left = i % 2 === 0;
        const ty = vb.y + 30 + Math.floor(i / 2) * Math.round(vb.h / 3.2);
        if (ty + 50 > f.y + f.h) return;
        els.push(textEl(tagRole, t, { x: left ? 30 : W - 30 - 260, y: ty, w: 260, h: 50 }, { part: i, size: 22, weight: 700, variant: "label", hug: true, fill: "accent", align: left ? "left" : "right", lineHeight: 1.1 }));
        els.push({ ...shapeEl("decor", "arrow", { x: left ? 150 : W - 250, y: ty + 52, w: 100, h: 40 }, "primary"), rotation: left ? 20 : 160 });
      });
      return { background: "surface", texture: "none", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "rosa-janela-app",
    family: "rosa",
    label: "Janela de App",
    hint: "Cartão de app arredondado sobre foto ou quadriculado, pergunta em serifa itálica e campo de texto",
    kinds: ["quote", "cta", "cover", "free", "image"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      const withPhoto = Boolean(c.image) || c.kind === "image";
      if (withPhoto) els.push(imageEl("image", c.image ?? "", { x: 0, y: 0, w: W, h: H }, {}));
      const head = first(c.title, c.quote) || "Por que parei de decorar repertório?";
      const sub = first(c.subtitle, c.body, c.author, c.cta);
      const ww = f.w + 20;
      const wx = Math.round((W - ww) / 2);
      const hs = head.length > 50 ? 58 : 72;
      const th = measureTextHeight(head, { w: ww - 100, size: hs, font: "serif", lineHeight: 1.05, minH: 80, maxH: 380 });
      const wh = 80 + 40 + th + 40 + (sub ? 90 : 0) + 50;
      const wy = Math.round(withPhoto ? H * 0.32 : opticalStartY(f, wh, 0.5));
      els.push(shapeEl("decor", "rect", { x: wx, y: wy, w: ww, h: wh }, "surface", { radius: 34, shadow: "soft" }));
      els.push(shapeEl("decor", "rect", { x: wx, y: wy, w: ww, h: 70 }, "accentSoft", { radius: 34 }));
      els.push(shapeEl("decor", "rect", { x: wx, y: wy + 40, w: ww, h: 30 }, "surface", { radius: 0 }));
      [0, 1, 2].forEach(k => els.push(shapeEl("decor", "circle", { x: wx + 30 + k * 34, y: wy + 22, w: 22, h: 22 }, k === 0 ? "accent" : "primary", { opacity: 0.85 })));
      if (c.eyebrow) els.push(textEl("eyebrow", c.eyebrow, { x: wx + 150, y: wy + 16, w: ww - 300, h: 36 }, { size: 20, weight: 700, align: "center", lineHeight: 1.3 }));
      let y = wy + 80 + 30;
      els.push(textEl(c.title ? "title" : "quote", head, { x: wx + 50, y, w: ww - 100, h: th }, { font: "serif", italic: true, size: hs, weight: 500, align: "center", lineHeight: 1.05, markColor: "accentSoft" }));
      y += th + 40;
      if (sub) {
        els.push(shapeEl("decor", "rect", { x: wx + 50, y, w: ww - 100, h: 70 }, "background", { radius: 99 }));
        els.push(textEl(c.subtitle ? "subtitle" : c.body ? "body" : c.author ? "author" : "cta", sub, { x: wx + 80, y: y + 8, w: ww - 160, h: 54 }, { size: 24, weight: 600, align: "center", lineHeight: 1.2 }));
      }
      els.push(shapeEl("decor", "sparkle", { x: wx + ww - 70, y: wy - 50, w: 90, h: 90 }, "accent"));
      if (!withPhoto) els.push(shapeEl("decor", "sparkle", { x: wx - 20, y: wy + wh - 30, w: 60, h: 60 }, "primary"));
      return { background: "background", texture: withPhoto ? "none" : "grid", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "rosa-quadriculado",
    family: "rosa",
    label: "Quadriculado & Adesivos",
    hint: "Papel quadriculado, manchete sans bold com cursiva por cima, código de barras e adesivos",
    kinds: ["cover", "image", "free", "cta"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      const head = first(c.title, c.quote) || "Resultado na prática";
      const words = head.split(/\s+/);
      const last = words.length > 1 ? words.pop()! : "";
      const main = words.join(" ");
      const size = main.length > 18 ? 78 : 104;
      const mh = measureTextHeight(main, { w: f.w, size, upper: true, lineHeight: 0.95, minH: 90, maxH: 260 });
      const role: ContentKey = c.title ? "title" : "quote";
      els.push(textEl(role, main, { x: f.x, y: f.y + 20, w: f.w, h: mh }, { part: 0, size, weight: 900, upper: true, align: "center", lineHeight: 0.95 }));
      if (last) els.push({ ...textEl(role, last, { x: f.x + Math.round(f.w * 0.3), y: f.y + mh - 10, w: Math.round(f.w * 0.7), h: 110 }, { part: 1, font: "script", size: 96, weight: 400, align: "right", lineHeight: 1 }), rotation: -6 });
      if (c.eyebrow) els.push(textEl("eyebrow", c.eyebrow, { x: f.x - 30, y: f.y - 50, w: 300, h: 44 }, { size: 20, weight: 700, variant: "pill", hug: true, fill: "accentSoft", lineHeight: 1.1 }));
      let bx = W - 300;
      for (let k = 0; k < 22; k++) {
        const w = 2 + ((k * 7) % 4) * 2;
        els.push(shapeEl("decor", "rect", { x: bx, y: f.y - 50, w, h: 46 }, "primary", { radius: 0 }));
        bx += w + 4;
      }
      const vy = f.y + mh + 110;
      const vb: Frame = { x: Math.round(W * 0.18), y: vy, w: Math.round(W * 0.64), h: H - (ctx.aspect === "story" ? 250 : 130) - vy };
      if (c.image || c.kind === "image") els.push(imageEl("image", c.image ?? "", vb, { fit: "contain" }));
      else {
        const art = pickIllustration(head, c.art);
        const s = Math.min(vb.w, vb.h);
        els.push(iconEl("decor", art.id, art.paths, { x: vb.x + Math.round((vb.w - s) / 2), y: vb.y, w: s, h: s }, { color: "primary", accentColor: "accent", accentPaths: art.accentPaths, viewBox: art.viewBox, strokeWidth: 3 }));
      }
      const sub = first(c.subtitle, c.body, c.cta, c.author);
      if (sub) {
        els.push({ ...textEl(c.subtitle ? "subtitle" : c.body ? "body" : c.cta ? "cta" : "author", sub, { x: W - 380, y: Math.round(vb.y + vb.h * 0.62), w: 330, h: 120 }, { size: 24, weight: 700, variant: "card", fill: "accent", align: "center", lineHeight: 1.2 }), rotation: 4 });
      }
      els.push(shapeEl("decor", "sparkle", { x: 50, y: Math.round(vb.y + vb.h * 0.2), w: 80, h: 80 }, "accent"));
      els.push(shapeEl("decor", "sparkle", { x: 120, y: Math.round(vb.y + vb.h * 0.2) + 90, w: 44, h: 44 }, "primary"));
      return { background: "surface", texture: "grid", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "rosa-postit-mesa",
    family: "rosa",
    label: "Post-it na Mesa",
    hint: "Foto de mesa de ponta a ponta e um bilhete rosa preso com fita, com frase em serifa",
    kinds: ["quote", "step", "free", "image"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      const withPhoto = Boolean(c.image) || c.kind === "image";
      if (withPhoto) els.push(imageEl("image", c.image ?? "", { x: 0, y: 0, w: W, h: H }, {}));
      else {
        els.push(shapeEl("decor", "circle", { x: -120, y: -120, w: 420, h: 420 }, "surface"));
        els.push(shapeEl("decor", "circle", { x: W - 260, y: H - 420, w: 360, h: 360 }, "accentSoft"));
      }
      const head = first(c.title, c.quote, c.body) || "Funções do texto que você precisa dominar";
      const role: ContentKey = c.title ? "title" : c.quote ? "quote" : "body";
      const nw = Math.round(W * 0.66);
      const nx = Math.round((W - nw) / 2);
      const hs = head.length > 60 ? 50 : 62;
      const th = measureTextHeight(head, { w: nw - 120, size: hs, font: "serif", lineHeight: 1.08, minH: 100, maxH: 460 });
      const sub = first(c.subtitle, c.title ? c.body : undefined, c.author, c.note, c.cta);
      const nh = th + 160 + (sub ? 70 : 0);
      const ny = opticalStartY(f, nh, 0.5);
      els.push({ ...shapeEl("decor", "rect", { x: nx, y: ny, w: nw, h: nh }, "accentSoft", { radius: 6, shadow: "note" }), rotation: 0 });
      els.push({ ...shapeEl("decor", "tape", { x: nx + Math.round(nw / 2) - 90, y: ny - 26, w: 180, h: 52 }, "surface", { opacity: 0.85 }), rotation: -4 });
      if (c.step) els.push(textEl("step", `nº ${c.step}`, { x: nx + 60, y: ny + 30, w: 200, h: 56 }, { font: "serif", italic: true, size: 48, weight: 500, lineHeight: 1 }));
      els.push(textEl(role, head, { x: nx + 60, y: ny + 90, w: nw - 120, h: th }, { font: "serif", size: hs, weight: 400, align: "center", lineHeight: 1.08 }));
      if (sub) els.push(textEl(c.subtitle ? "subtitle" : c.title && c.body ? "body" : c.author ? "author" : c.note ? "note" : "cta", sub, { x: nx + 60, y: ny + 90 + th + 30, w: nw - 120, h: 60 }, { font: "script", size: 48, weight: 400, align: "center", lineHeight: 1 }));
      els.push(shapeEl("decor", "sparkle", { x: nx + nw - 40, y: ny + nh - 50, w: 80, h: 80 }, "primary"));
      return { background: "background", texture: "none", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "rosa-cartao-fita",
    family: "rosa",
    label: "Cartão com Fita",
    hint: "Cartão branco sobre foto, título em serifa e fecho em sans bold, faixa bordô no canto e estrelinhas",
    kinds: ["quote", "cta", "cover", "free", "image"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      const withPhoto = Boolean(c.image) || c.kind === "image";
      if (withPhoto) els.push(imageEl("image", c.image ?? "", { x: 0, y: 0, w: W, h: H }, {}));
      else els.push({ ...shapeEl("decor", "rect", { x: -100, y: Math.round(H * 0.1), w: Math.round(W * 0.6), h: Math.round(H * 0.7) }, "accentSoft", { radius: 0 }), rotation: -8 });
      const head = first(c.title, c.quote) || "Você tem tudo para começar…";
      const tail = first(c.body, c.subtitle, c.author);
      const cw = Math.round(W * 0.78);
      const cx = Math.round((W - cw) / 2) + 20;
      const hs = head.length > 50 ? 62 : 78;
      const th = measureTextHeight(head, { w: cw - 120, size: hs, font: "serif", lineHeight: 1.04, minH: 100, maxH: 460 });
      const tl = tail ? measureTextHeight(tail, { w: cw - 120, size: 52, lineHeight: 1.05, minH: 60, maxH: 200 }) : 0;
      const ch = 100 + th + (tl ? 20 + tl : 0) + 110;
      const cy = opticalStartY(f, ch, 0.5);
      els.push({ ...shapeEl("decor", "rect", { x: cx, y: cy, w: cw, h: ch }, "white", { radius: 4, shadow: "soft" }), rotation: 0 });
      els.push(textEl(c.title ? "title" : "quote", head, { x: cx + 60, y: cy + 90, w: cw - 120, h: th }, { font: "serif", size: hs, weight: 500, align: "center", lineHeight: 1.04 }));
      if (tail) els.push(textEl(c.body ? "body" : c.subtitle ? "subtitle" : "author", tail, { x: cx + 60, y: cy + 90 + th + 20, w: cw - 120, h: tl }, { size: 52, weight: 800, align: "center", lineHeight: 1.05 }));
      const rib = first(c.cta, c.note, c.eyebrow);
      if (rib) els.push(textEl(c.cta ? "cta" : c.note ? "note" : "eyebrow", rib, { x: cx + cw - 380, y: cy + ch - 40, w: 420, h: 60 }, { font: "script", size: 40, weight: 400, variant: "label", hug: true, fill: "primary", align: "right", lineHeight: 1.1 }));
      els.push(shapeEl("decor", "sparkle", { x: cx - 50, y: cy - 40, w: 90, h: 90 }, "accent"));
      els.push(shapeEl("decor", "sparkle", { x: cx + cw - 30, y: cy + 40, w: 56, h: 56 }, "accent"));
      return { background: "background", texture: "none", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  /* ========================================================================
     FAMÍLIA DATILOGRAFIA: MÁQUINA DE ESCREVER (10 layouts)
     Paleta restrita (cinza/papel, preto, vermelho vivo), fonte de máquina de
     escrever, títulos em tarja preta, citações em itálico, fotos P&B com
     rabiscos vermelhos (coroa, chamas, raios, mãos, círculos), letras gigantes
     à mão sobre vermelho e feixe de luz.
     ======================================================================== */
  {
    id: "dat-tarja-texto",
    family: "datilo",
    label: "Tarja & Texto Datilografado",
    hint: "Chamada pequena entre pontos vermelhos, título em tarja preta e texto datilografado centralizado",
    kinds: ["step", "cover", "checklist", "cta", "free"],
    build: (c, ctx) => {
      const { f } = ctx;
      const els: CanvasElement[] = [];
      const head = first(c.title, c.quote) || "Crie seu espaço de escrita";
      const hs = head.length > 44 ? 42 : head.length > 24 ? 50 : 58;
      const tw = Math.round(f.w * 0.9);
      const th = measureTextHeight(head, { w: tw, size: hs, font: "mono", upper: true, variant: "label", lineHeight: 1.2, minH: 70, maxH: 300 });
      const items = listLines(c.items ?? "").slice(0, 6);
      const body = items.length ? "" : first(c.body, c.subtitle);
      const bs = body.length > 220 ? 30 : 36;
      const bw = Math.round(f.w * 0.9);
      const bh = body ? measureTextHeight(body, { w: bw, size: bs, font: "mono", upper: true, lineHeight: 1.5, minH: 60, maxH: Math.round(f.h * 0.5) }) : 0;
      const ih = items.map(t => measureTextHeight(t, { w: bw - 60, size: 34, font: "mono", upper: true, lineHeight: 1.4, minH: 44, maxH: 150 }));
      const itemsH = ih.reduce((a, b) => a + b + 22, 0);
      const kick = first(c.eyebrow, c.step ? `passo ${c.step}` : undefined) || "como escrever";
      const tail = first(c.cta, c.note);
      const total = 40 + 56 + th + 56 + (bh || itemsH) + (tail ? 90 : 0);
      let y = opticalStartY(f, total, 0.46);
      datKicker(els, c.eyebrow ? "eyebrow" : c.step ? "step" : "decor", kick, f, y);
      y += 40 + 56;
      els.push(textEl(c.title ? "title" : "quote", head, { x: f.x + Math.round((f.w - tw) / 2), y, w: tw, h: th }, { font: "mono", size: hs, weight: 700, upper: true, variant: "label", hug: true, fill: "primary", align: "center", lineHeight: 1.2 }));
      y += th + 56;
      if (body) {
        els.push(textEl(c.body ? "body" : "subtitle", body, { x: f.x + Math.round((f.w - bw) / 2), y, w: bw, h: bh }, { font: "mono", size: bs, weight: 400, upper: true, align: "center", lineHeight: 1.5 }));
        y += bh;
      }
      items.forEach((t, i) => {
        els.push(shapeEl("decor", "circle", { x: f.x + Math.round((f.w - bw) / 2), y: y + 12, w: 16, h: 16 }, "accent"));
        els.push(textEl("items", t, { x: f.x + Math.round((f.w - bw) / 2) + 40, y, w: bw - 60, h: ih[i]! }, { part: i, font: "mono", size: 34, weight: 400, upper: true, lineHeight: 1.4 }));
        y += ih[i]! + 22;
      });
      if (tail) els.push(textEl(c.cta ? "cta" : "note", tail, { x: f.x, y: y + 40, w: f.w, h: 50 }, { font: "mono", size: 24, weight: 700, upper: true, align: "center", lineHeight: 1.2, variant: "label", hug: true, fill: "accent" }));
      return { background: "background", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "dat-citacao-coroa",
    family: "datilo",
    label: "Citação & Coroa Rabiscada",
    hint: "Citação em itálico datilografado no alto, retrato P&B com coroa vermelha rabiscada e autor com ponto vermelho",
    kinds: ["quote", "image"],
    build: (c, ctx) => {
      const { f, W } = ctx;
      const els: CanvasElement[] = [];
      const q = first(c.quote, c.title) || "Há crimes piores do que queimar livros.";
      const qs = q.length > 110 ? 40 : q.length > 60 ? 48 : 58;
      const qx = f.x + Math.round(f.w * 0.26);
      const qw = f.x + f.w - qx;
      const qh = measureTextHeight(q, { w: qw, size: qs, font: "mono", lineHeight: 1.3, minH: 80, maxH: Math.round(f.h * 0.48) });
      els.push(textEl(c.quote ? "quote" : "title", q, { x: qx, y: f.y + 10, w: qw, h: qh }, { font: "mono", size: qs, weight: 400, italic: true, lineHeight: 1.3 }));
      let pw = Math.round(f.w * 0.52);
      let py = f.y + 10 + qh + Math.round(pw * 0.32) + 30;
      if (py + pw > f.y + f.h - 70) {
        pw = Math.max(260, Math.round((f.y + f.h - 70 - (f.y + 40 + qh)) / 1.32));
        py = f.y + 10 + qh + Math.round(pw * 0.32) + 30;
      }
      const px = f.x + 10;
      if (c.image || c.kind === "image") els.push(imageEl("image", c.image ?? "", { x: px, y: py, w: pw, h: pw }, { tone: "bw" }));
      else datArt(els, first(q), { x: px, y: py, w: pw, h: pw }, false, c.art);
      els.push({ ...shapeEl("decor", "crown", { x: px + Math.round(pw * 0.14), y: py - Math.round(pw * 0.3), w: Math.round(pw * 0.72), h: Math.round(pw * 0.46) }, "accent", { borderWidth: 7 }), rotation: -6 });
      const who = first(c.author, c.subtitle, c.body);
      if (who) {
        const ax = px + pw + 50;
        els.push(shapeEl("decor", "circle", { x: ax, y: py + pw - 44, w: 16, h: 16 }, "accent"));
        els.push(textEl(c.author ? "author" : c.subtitle ? "subtitle" : "body", who, { x: ax + 34, y: py + pw - 60, w: Math.max(200, W - f.x - ax - 34), h: 50 }, { font: "mono", size: 28, weight: 700, upper: true, lineHeight: 1.2 }));
      }
      return { background: "background", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "dat-preto-destaque",
    family: "datilo",
    label: "Fundo Preto & Palavra Marcada",
    hint: "Fundo preto granulado, frase datilografada centralizada com uma palavra marcada em caixa clara",
    kinds: ["cover", "quote", "cta", "free"],
    build: (c, ctx) => {
      const { f } = ctx;
      const els: CanvasElement[] = [];
      const raw = first(c.title, c.quote) || "Cobre de você mesmo o seu livro";
      const head = raw.includes("==") ? raw : markLongest(raw);
      const hs = raw.length > 50 ? 48 : 60;
      const tw = Math.round(f.w * 0.84);
      const th = measureTextHeight(head, { w: tw, size: hs, font: "mono", upper: true, lineHeight: 1.45, minH: 80, maxH: Math.round(f.h * 0.6) });
      const sub = first(c.subtitle, c.body, c.author);
      const sh = sub ? measureTextHeight(sub, { w: tw, size: 26, font: "mono", upper: true, lineHeight: 1.4, minH: 40, maxH: 220 }) : 0;
      let y = opticalStartY(f, th + (sh ? sh + 60 : 0), 0.5);
      els.push(textEl(c.title ? "title" : "quote", head, { x: f.x + Math.round((f.w - tw) / 2), y, w: tw, h: th }, { font: "mono", size: hs, weight: 700, upper: true, align: "center", lineHeight: 1.45, markColor: "background" }));
      y += th + 60;
      if (sub) els.push(textEl(c.subtitle ? "subtitle" : c.body ? "body" : "author", sub, { x: f.x + Math.round((f.w - tw) / 2), y, w: tw, h: sh }, { font: "mono", size: 26, weight: 400, upper: true, align: "center", lineHeight: 1.4 }));
      const tail = first(c.cta, c.note);
      if (tail) els.push(textEl(c.cta ? "cta" : "note", tail, { x: f.x, y: f.y + f.h - 70, w: f.w, h: 50 }, { font: "mono", size: 24, weight: 700, upper: true, align: "center", lineHeight: 1.2, variant: "label", hug: true, fill: "accent" }));
      return { background: "primary", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "dat-letras-gigantes",
    family: "datilo",
    label: "Letras Gigantes à Mão",
    hint: "Fundo vermelho, uma palavra em letras enormes desenhadas à mão e rabiscos pretos em volta",
    kinds: ["cover", "free", "cta"],
    build: (c, ctx) => {
      const { f, W } = ctx;
      const els: CanvasElement[] = [];
      const head = first(c.title, c.quote) || "Escreva";
      const words = head.replace(/[^\p{L}\p{N}\s]/gu, "").split(/\s+/).filter(Boolean);
      const single = words.length === 1 && words[0]!.length <= 10;
      const fits = words.filter(w => w.length <= 10);
      const word = (single ? words[0]! : fits.reduce((a, b) => (b.length > a.length ? b : a), fits[0] ?? "Escreva")).toUpperCase();
      const half = Math.ceil(word.length / 2);
      const rows = word.length > 4 ? [word.slice(0, half), word.slice(half)] : [word];
      const longest = Math.max(...rows.map(r => r.length));
      const bigArea = single ? f.h * 0.86 : f.h * 0.66;
      const size = Math.round(Math.min((f.w + 40) / (longest * 0.62), bigArea / (rows.length * 1.0)));
      const blockH = Math.round(rows.length * size * 0.98);
      let y = f.y + Math.round((bigArea - blockH) / 2);
      rows.forEach((r, i) => {
        els.push({ ...textEl(single ? "title" : "decor", r.split("").join(" "), { x: f.x - 20, y, w: f.w + 40, h: Math.round(size * 0.98) }, { font: "hand", size, weight: 700, align: "center", lineHeight: 0.95, part: single && rows.length > 1 ? i : undefined }), rotation: i % 2 ? 2 : -2 });
        y += Math.round(size * 0.98);
      });
      els.push({ ...shapeEl("decor", "scribble", { x: f.x + Math.round(f.w * 0.55), y: f.y - 10, w: 220, h: 140 }, "primary", { borderWidth: 5 }), rotation: 0 });
      els.push(shapeEl("decor", "zigzag", { x: f.x, y: f.y + Math.round(bigArea) - 30, w: 260, h: 60 }, "primary", { borderWidth: 5 }));
      els.push({ ...shapeEl("decor", "bolt", { x: W - f.x - 90, y: f.y + Math.round(bigArea * 0.4), w: 70, h: 160 }, "primary", { borderWidth: 5 }), rotation: 10 });
      if (!single) {
        const th = measureTextHeight(head, { w: f.w, size: 34, font: "mono", upper: true, variant: "label", lineHeight: 1.2, minH: 60, maxH: 220 });
        els.push(textEl(c.title ? "title" : "quote", head, { x: f.x, y: f.y + f.h - th - 70, w: f.w, h: th }, { font: "mono", size: 34, weight: 700, upper: true, variant: "label", hug: true, fill: "primary", align: "center", lineHeight: 1.2 }));
      }
      const tail = first(c.subtitle, c.cta, c.body);
      if (tail) els.push(textEl(c.subtitle ? "subtitle" : c.cta ? "cta" : "body", tail, { x: f.x, y: f.y + f.h - 56, w: f.w, h: 46 }, { font: "mono", size: 24, weight: 700, upper: true, align: "center", lineHeight: 1.2 }));
      return { background: "accent", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "dat-circulo-rabisco",
    family: "datilo",
    label: "Círculo Rabiscado",
    hint: "Frase datilografada no centro, cercada por voltas de caneta vermelha",
    kinds: ["cover", "step", "free", "cta"],
    build: (c, ctx) => {
      const { f } = ctx;
      const els: CanvasElement[] = [];
      const head = first(c.title, c.quote) || "Faça o roteiro da sua história";
      const hs = head.length > 40 ? 44 : 54;
      const tw = Math.round(f.w * 0.56);
      const th = measureTextHeight(head, { w: tw, size: hs, font: "mono", upper: true, lineHeight: 1.3, minH: 60, maxH: Math.round(f.h * 0.4) });
      const cy = opticalStartY(f, th, 0.5);
      const sw = Math.round(f.w * 1.04);
      const sh = Math.max(th + 340, Math.round(f.w * 0.9));
      els.push({ ...shapeEl("decor", "scribble", { x: f.x - Math.round(f.w * 0.01), y: cy + Math.round(th / 2) - Math.round(sh / 2), w: sw, h: sh }, "accent", { borderWidth: 4 }), rotation: -4 });
      els.push({ ...shapeEl("decor", "scribble", { x: f.x + 30, y: cy + Math.round(th / 2) - Math.round(sh / 2) + 20, w: sw - 60, h: sh - 40 }, "accent", { borderWidth: 3, opacity: 0.85 }), rotation: 8 });
      if (c.step) els.push(textEl("step", `nº ${c.step}`, { x: f.x, y: f.y, w: 240, h: 50 }, { font: "mono", size: 30, weight: 700, upper: true, lineHeight: 1 }));
      else if (c.eyebrow) datKicker(els, "eyebrow", c.eyebrow, f, f.y);
      els.push(textEl(c.title ? "title" : "quote", head, { x: f.x + Math.round((f.w - tw) / 2), y: cy, w: tw, h: th }, { font: "mono", size: hs, weight: 700, upper: true, align: "center", lineHeight: 1.3 }));
      const sub = first(c.body, c.subtitle, c.cta);
      if (sub) {
        const bh = measureTextHeight(sub, { w: f.w, size: 26, font: "mono", upper: true, lineHeight: 1.4, minH: 40, maxH: 200 });
        els.push(textEl(c.body ? "body" : c.subtitle ? "subtitle" : "cta", sub, { x: f.x, y: f.y + f.h - bh - 60, w: f.w, h: bh }, { font: "mono", size: 26, weight: 400, upper: true, align: "center", lineHeight: 1.4 }));
      }
      return { background: "background", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "dat-foto-chamas",
    family: "datilo",
    label: "Foto P&B em Chamas",
    hint: "Foto P&B de ponta a ponta com chamas vermelhas rabiscadas e título em tarja preta",
    kinds: ["image", "cover"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      const withPhoto = Boolean(c.image) || c.kind === "image";
      if (withPhoto) els.push(imageEl("image", c.image ?? "", { x: 0, y: 0, w: W, h: H }, { tone: "bw", overlay: 0.3 }));
      else {
        const art = pickIllustration(first(c.title, c.subtitle), c.art);
        const s = Math.round(W * 0.62);
        els.push(iconEl("decor", art.id, art.paths, { x: Math.round((W - s) / 2), y: Math.round(H * 0.42), w: s, h: s }, { color: "background", accentColor: "background", accentPaths: art.accentPaths, viewBox: art.viewBox, strokeWidth: 3 }));
      }
      const fw = Math.round(W * (withPhoto ? 0.32 : 0.42));
      els.push(shapeEl("decor", "flames", withPhoto ? { x: W - f.x - fw + 20, y: f.y + 60, w: fw, h: Math.round(fw * 0.9) } : { x: Math.round((W - fw) / 2), y: Math.round(H * 0.2), w: fw, h: Math.round(fw * 0.9) }, "accent", { borderWidth: 7 }));
      const head = first(c.title, c.quote) || "Escreva com fogo";
      const th = measureTextHeight(head, { w: f.w, size: 40, font: "mono", upper: true, variant: "label", lineHeight: 1.2, minH: 64, maxH: 260 });
      const sub = first(c.subtitle, c.body);
      const subH = sub ? 60 : 0;
      const ty = f.y + f.h - th - subH - 50;
      els.push(textEl(c.title ? "title" : "quote", head, { x: f.x, y: ty, w: f.w, h: th }, { font: "mono", size: 40, weight: 700, upper: true, variant: "label", hug: true, fill: "primary", align: "center", lineHeight: 1.2 }));
      if (sub) els.push(textEl(c.subtitle ? "subtitle" : "body", sub, { x: f.x, y: ty + th + 14, w: f.w, h: 48 }, { font: "mono", size: 24, weight: 700, upper: true, variant: "label", hug: true, fill: "accent", align: "center", lineHeight: 1.2 }));
      if (c.eyebrow) els.push(textEl("eyebrow", c.eyebrow, { x: f.x, y: f.y - 10, w: f.w, h: 46 }, { font: "mono", size: 22, weight: 700, upper: true, variant: "label", hug: true, fill: "background", align: "center", lineHeight: 1.2 }));
      return { background: "primary", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "dat-retrato-raio",
    family: "datilo",
    label: "Retrato & Raios",
    hint: "Retrato P&B em círculo, raios vermelhos rabiscados descendo e citação em itálico datilografado",
    kinds: ["quote", "image"],
    build: (c, ctx) => {
      const { f, W } = ctx;
      const els: CanvasElement[] = [];
      const pw = Math.round(W * 0.44);
      const px = Math.round(W * 0.5 - pw / 2) + 40;
      const py = f.y + 10;
      els.push(shapeEl("decor", "circle", { x: px - 24, y: py - 24, w: pw + 48, h: pw + 48 }, "surface"));
      if (c.image || c.kind === "image") els.push(imageEl("image", c.image ?? "", { x: px, y: py, w: pw, h: pw }, { tone: "bw", radius: Math.round(pw / 2) }));
      else datArt(els, first(c.quote, c.title), { x: px, y: py, w: pw, h: pw }, true, c.art);
      const by = py + Math.round(pw * 0.7);
      const bh = Math.round((f.y + f.h - by) * 0.72);
      els.push({ ...shapeEl("decor", "bolt", { x: px + Math.round(pw * 0.6), y: by, w: 150, h: bh }, "accent", { borderWidth: 9 }), rotation: -8 });
      els.push({ ...shapeEl("decor", "bolt", { x: px + Math.round(pw * 0.86), y: by + 60, w: 110, h: Math.round(bh * 0.7) }, "accent", { borderWidth: 7 }), rotation: 6 });
      if (c.image) {
        els.push(shapeEl("decor", "circle", { x: px + Math.round(pw * 0.28), y: py + Math.round(pw * 0.38), w: 54, h: 54 }, "accent", { opacity: 0.9 }));
        els.push(shapeEl("decor", "circle", { x: px + Math.round(pw * 0.56), y: py + Math.round(pw * 0.38), w: 54, h: 54 }, "accent", { opacity: 0.9 }));
      }
      const q = first(c.quote, c.title) || "Se você não tem tempo para ler, não tem as ferramentas para escrever.";
      const qw = Math.round(f.w * 0.56);
      const qy = py + pw + 70;
      const qs = q.length > 100 ? 36 : 44;
      const qh = measureTextHeight(q, { w: qw, size: qs, font: "mono", lineHeight: 1.35, minH: 80, maxH: f.y + f.h - qy - 80 });
      els.push(textEl(c.quote ? "quote" : "title", q, { x: f.x, y: qy, w: qw, h: qh }, { font: "mono", size: qs, weight: 400, italic: true, lineHeight: 1.35 }));
      const who = first(c.author, c.subtitle, c.body);
      if (who) {
        els.push(shapeEl("decor", "circle", { x: f.x, y: qy + qh + 30, w: 16, h: 16 }, "accent"));
        els.push(textEl(c.author ? "author" : c.subtitle ? "subtitle" : "body", who, { x: f.x + 32, y: qy + qh + 14, w: qw - 32, h: 48 }, { font: "mono", size: 24, weight: 700, upper: true, lineHeight: 1.2 }));
      }
      return { background: "background", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "dat-feixe-luz",
    family: "datilo",
    label: "Feixe de Luz",
    hint: "Fundo vermelho com um feixe de luz branco saindo de uma figura pequena e título em tarja preta",
    kinds: ["cover", "cta", "free"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      els.push(shapeEl("decor", "beam", { x: 0, y: 0, w: W, h: H }, "white", { opacity: 0.92 }));
      const ox = Math.round(W * 0.1);
      const oy = Math.round(H * 0.84);
      els.push(shapeEl("decor", "circle", { x: ox - 10, y: oy - 70, w: 34, h: 34 }, "black"));
      els.push(shapeEl("decor", "rect", { x: ox - 14, y: oy - 38, w: 40, h: 90 }, "black", { radius: 10 }));
      const tx = f.x + Math.round(f.w * 0.36);
      const tw = f.x + f.w - tx;
      const head = first(c.title, c.quote) || "Ilumine a sua ideia";
      const th = measureTextHeight(head, { w: tw, size: 38, font: "mono", upper: true, variant: "label", lineHeight: 1.25, minH: 64, maxH: 300 });
      const sub = first(c.subtitle, c.body, c.cta);
      const sh = sub ? measureTextHeight(sub, { w: tw, size: 26, font: "mono", upper: true, lineHeight: 1.4, minH: 40, maxH: 200 }) : 0;
      const ty = f.y + f.h - th - (sh ? sh + 30 : 0) - 70;
      els.push(textEl(c.title ? "title" : "quote", head, { x: tx, y: ty, w: tw, h: th }, { font: "mono", size: 38, weight: 700, upper: true, variant: "label", hug: true, fill: "primary", align: "right", lineHeight: 1.25 }));
      if (sub) els.push(textEl(c.subtitle ? "subtitle" : c.body ? "body" : "cta", sub, { x: tx, y: ty + th + 30, w: tw, h: sh }, { font: "mono", size: 26, weight: 700, upper: true, align: "right", lineHeight: 1.4 }));
      return { background: "accent", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "dat-livros-maos",
    family: "datilo",
    label: "Páginas & Mãos Rabiscadas",
    hint: "Páginas de livro em P&B de fundo, mãos vermelhas desenhadas por cima e título em tarja preta",
    kinds: ["image", "cover", "free"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [];
      const withPhoto = Boolean(c.image) || c.kind === "image";
      if (withPhoto) els.push(imageEl("image", c.image ?? "", { x: 0, y: 0, w: W, h: H }, { tone: "bw", overlay: 0.25 }));
      else {
        const cols = 3;
        const pw = Math.round(W / cols) + 10;
        const ph = Math.round(pw * 0.72);
        for (let r = 0; r * ph < H; r++) for (let k = 0; k < cols; k++) {
          els.push({ ...shapeEl("decor", "rect", { x: k * pw - 20 + (r % 2) * 30, y: r * ph - 20, w: pw - 16, h: ph - 16 }, "surface", { borderWidth: 2, borderColor: "muted", radius: 2 }), rotation: ((r + k) % 3) - 1 });
          els.push(shapeEl("decor", "hatch", { x: k * pw + 20 + (r % 2) * 30, y: r * ph + 30, w: pw - 80, h: ph - 90 }, "muted", { borderWidth: 1, opacity: 0.5 }));
        }
      }
      els.push(shapeEl("decor", "hands", { x: -20, y: Math.round(H * 0.38), w: Math.round(W * 1.04), h: Math.round(H * 0.64) }, "accent", { borderWidth: 6 }));
      const head = first(c.title, c.quote) || "Leia antes de escrever";
      const th = measureTextHeight(head, { w: f.w, size: 40, font: "mono", upper: true, variant: "label", lineHeight: 1.2, minH: 64, maxH: 260 });
      els.push(textEl(c.title ? "title" : "quote", head, { x: f.x, y: f.y + 20, w: f.w, h: th }, { font: "mono", size: 40, weight: 700, upper: true, variant: "label", hug: true, fill: "primary", align: "center", lineHeight: 1.2 }));
      const sub = first(c.subtitle, c.body);
      if (sub) els.push(textEl(c.subtitle ? "subtitle" : "body", sub, { x: f.x, y: f.y + 20 + th + 16, w: f.w, h: 48 }, { font: "mono", size: 24, weight: 700, upper: true, variant: "label", hug: true, fill: "accent", align: "center", lineHeight: 1.2 }));
      return { background: "background", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  {
    id: "dat-citacao-recorte",
    family: "datilo",
    label: "Citação & Retrato Recortado",
    hint: "Citação longa em itálico datilografado à esquerda e retrato P&B em círculo saindo da página, com asterisco vermelho",
    kinds: ["quote", "image"],
    build: (c, ctx) => {
      const { f, W } = ctx;
      const els: CanvasElement[] = [];
      const s = Math.round(W * 0.7);
      const cx = Math.round(W * 0.52);
      const q = first(c.quote, c.title) || "A arte não é um jeito de ganhar a vida. É um jeito de tornar a vida suportável.";
      const qw = cx - f.x - 30;
      const qs = q.length > 120 ? 34 : q.length > 70 ? 40 : 48;
      const qh = measureTextHeight(q, { w: qw, size: qs, font: "mono", lineHeight: 1.4, minH: 100, maxH: Math.round(f.h * 0.8) });
      const qy = opticalStartY(f, qh + 80, 0.5);
      const cy = Math.round(qy + qh / 2 - s / 2);
      els.push(shapeEl("decor", "circle", { x: cx - 20, y: cy - 20, w: s + 40, h: s + 40 }, "surface"));
      if (c.image || c.kind === "image") els.push(imageEl("image", c.image ?? "", { x: cx, y: cy, w: s, h: s }, { tone: "bw", radius: Math.round(s / 2) }));
      else datArt(els, q, { x: cx, y: cy, w: s, h: s }, true, c.art);
      els.push({ ...shapeEl("decor", "asterisk", { x: cx + Math.round(s * 0.62), y: cy - 10, w: 130, h: 130 }, "accent"), rotation: 12 });
      els.push(textEl(c.quote ? "quote" : "title", q, { x: f.x, y: qy, w: qw, h: qh }, { font: "mono", size: qs, weight: 400, italic: true, lineHeight: 1.4 }));
      const who = first(c.author, c.subtitle, c.body);
      if (who) {
        els.push(shapeEl("decor", "circle", { x: f.x, y: qy + qh + 46, w: 16, h: 16 }, "accent"));
        els.push(textEl(c.author ? "author" : c.subtitle ? "subtitle" : "body", who, { x: f.x + 32, y: qy + qh + 30, w: qw - 32, h: 48 }, { font: "mono", size: 24, weight: 700, upper: true, lineHeight: 1.2 }));
      }
      return { background: "background", texture: "grain", elements: [...els, ...colagemChrome(ctx)] };
    },
  },

  /* ========================================================================
     FAMÍLIA 1: EDITORIAL & CADERNO (5 layouts)
     ======================================================================== */
  {
    id: "manchete",
    family: "editorial",
    label: "Capa Revista",
    hint: "Moldura literária, pílula ajustada e serifada equilibrada",
    kinds: ["cover", "free", "quote", "cta"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [
        shapeEl("decor", "frame", { x: 40, y: 40, w: W - 80, h: H - 80 }, "primary", { radius: 26, opacity: 0.14 }),
      ];

      const titleText = mainText(c) || "Escreva o título";
      const subText = first(c.subtitle, c.body !== titleText ? c.body : undefined);
      const ctaText = first(c.cta, "deslize →");

      const eyebrowH = c.eyebrow ? 58 : 0;
      const titleH = measureTextHeight(titleText, { w: f.w, size: 92, font: "serif", lineHeight: 1.04, minH: 112, maxH: Math.round(f.h * 0.52) });
      const ruleH = 22;
      const subH = subText
        ? measureTextHeight(subText, { w: Math.round(f.w * 0.88), size: 35, font: "sans", lineHeight: 1.35, minH: 56, maxH: Math.round(f.h * 0.24) })
        : 0;

      const lockupH = (eyebrowH ? eyebrowH + 28 : 0) + titleH + 24 + ruleH + (subH ? 26 + subH : 0);
      let y = opticalStartY(f, lockupH, 0.42);

      if (c.eyebrow) {
        els.push(
          textEl("eyebrow", c.eyebrow, { x: f.x, y, w: Math.round(f.w * 0.78), h: eyebrowH }, {
            variant: "pill",
            hug: true,
            fill: "accent",
            color: "contrast",
            size: 23,
            weight: 700,
            upper: true,
            lineHeight: 1,
          }),
        );
        y += eyebrowH + 28;
      }

      els.push(
        textEl("title", titleText, { x: f.x, y, w: f.w, h: titleH }, {
          font: "serif",
          size: 92,
          weight: 800,
          color: "primary",
          lineHeight: 1.04,
        }),
      );
      y += titleH + 24;

      els.push(shapeEl("decor", "underline", { x: f.x, y, w: 256, h: ruleH }, "accent"));
      y += ruleH;

      if (subText) {
        y += 26;
        els.push(
          textEl("subtitle", subText, { x: f.x, y, w: Math.round(f.w * 0.88), h: subH }, {
            size: 35,
            weight: 500,
            color: "muted",
            lineHeight: 1.35,
          }),
        );
      }

      const ctaY = Math.max(y + (subH || 0) + 24, f.y + f.h - 72);
      els.push(
        textEl("cta", ctaText, { x: f.x + Math.round(f.w * 0.42), y: Math.min(ctaY, f.y + f.h - 68), w: Math.round(f.w * 0.58), h: 64 }, {
          font: "hand",
          size: 46,
          weight: 700,
          color: "primary",
          align: "right",
          lineHeight: 1,
        }),
      );

      return { background: "background", texture: "paper", elements: [...els, ...chrome(ctx, "muted")] };
    },
  },

  {
    id: "verbete",
    family: "editorial",
    label: "Ficha de Dicionário",
    hint: "Cartão elevado com fita adesiva, ❌ erro comum e ✔️ forma recomendada",
    kinds: ["before_after"],
    build: (c, ctx) => {
      const { f } = ctx;
      const innerW = f.w - 112;
      const innerX = f.x + 56;

      const headword = first(c.title, c.quote) || "Conceito-chave";
      const grammarTag = first(c.eyebrow, c.subtitle, c.step);
      const wrong = first(c.wrong, c.body);
      const right = first(c.right);
      const note = first(c.note);

      const headH = measureTextHeight(headword, { w: Math.round(innerW * 0.88), size: 70, font: "serif", lineHeight: 1.02, minH: 82, maxH: 180 });
      const tagH = grammarTag ? measureTextHeight(grammarTag, { w: innerW, size: 28, font: "serif", lineHeight: 1.2, minH: 38, maxH: 76 }) : 0;
      const wH = wrong ? measureTextHeight(`❌ ${wrong}`, { w: innerW, size: 35, font: "sans", lineHeight: 1.3, minH: 74, maxH: 210 }) : 0;
      const rH = right ? measureTextHeight(`✔️ ${right}`, { w: innerW, size: 35, font: "sans", lineHeight: 1.3, minH: 74, maxH: 210 }) : 0;
      const nH = note ? measureTextHeight(note, { w: innerW, size: 29, variant: "card", lineHeight: 1.32, minH: 108, maxH: 210 }) : 0;

      const innerStackH =
        headH +
        (tagH ? 8 + tagH + 20 : 16) +
        2 +
        28 +
        (wH ? wH : 0) +
        (wH && rH ? 20 : 0) +
        (rH ? rH : 0) +
        (nH ? 28 + nH : 0);

      const cardH = Math.min(f.h - 20, innerStackH + 108);
      const cardY = opticalStartY(f, cardH, 0.45);
      const card: Frame = { x: f.x, y: cardY, w: f.w, h: cardH };

      const els: CanvasElement[] = [
        shapeEl("decor", "rect", card, "surface", { radius: 32, shadow: "soft", borderWidth: 2, borderColor: "primary" }),
        { ...shapeEl("decor", "tape", { x: card.x + card.w - 180, y: card.y - 22, w: 136, h: 46 }, "note", { opacity: 0.9 }), rotation: 4 },
      ];

      let y = card.y + 54;
      els.push(
        textEl("title", headword, { x: innerX, y, w: Math.round(innerW * 0.88), h: headH }, {
          font: "serif",
          size: 70,
          weight: 800,
          color: "primary",
          lineHeight: 1.02,
        }),
      );
      y += headH;

      if (tagH && grammarTag) {
        y += 8;
        els.push(
          textEl("eyebrow", grammarTag, { x: innerX, y, w: innerW, h: tagH }, {
            font: "serif",
            size: 28,
            italic: true,
            color: "muted",
            lineHeight: 1.2,
          }),
        );
        y += tagH + 20;
      } else {
        y += 16;
      }

      els.push(shapeEl("decor", "line", { x: innerX, y, w: innerW, h: 2 }, "muted", { opacity: 0.25 }));
      y += 30;

      if (wH && wrong) {
        els.push(
          textEl(c.wrong ? "wrong" : "body", wrong, { x: innerX, y, w: innerW, h: wH }, {
            prefix: c.wrong ? "❌ " : "",
            size: 35,
            weight: 600,
            color: c.wrong ? "wrong" : "primary",
            lineHeight: 1.3,
          }),
        );
        y += wH;
      }

      if (rH && right) {
        if (wH) y += 20;
        els.push(
          textEl("right", right, { x: innerX, y, w: innerW, h: rH }, {
            prefix: "✔️ ",
            size: 35,
            weight: 700,
            color: "right",
            lineHeight: 1.3,
          }),
        );
        y += rH;
      }

      if (nH && note) {
        y += 28;
        els.push(
          textEl("note", note, { x: innerX, y, w: innerW, h: nH }, {
            variant: "card",
            fill: "accentSoft",
            color: "contrast",
            size: 29,
            weight: 500,
            lineHeight: 1.32,
          }),
        );
      }

      return { background: "accent", texture: "dots", elements: [...els, ...chrome(ctx, "contrast")] };
    },
  },

  {
    id: "passo",
    family: "editorial",
    label: "Folha de Caderno",
    hint: "Papel pautado com margem de caderno, selo numérico e grifo",
    kinds: ["step", "checklist", "free"],
    build: (c, ctx) => {
      const { f, H } = ctx;
      const els: CanvasElement[] = [
        shapeEl("decor", "notebook-margin", { x: 68, y: 0, w: 8, h: H }, "accent", { opacity: 0.32 }),
      ];

      const stepNum = first(c.step, "01");
      const titleText = first(c.title, c.quote) || "Título do passo";
      const bodyText = first(c.body, c.subtitle, c.items);
      const isList = !c.body && !c.subtitle && Boolean(c.items);

      const headerH = 128;
      const titleH = measureTextHeight(titleText, { w: f.w, size: 68, font: "serif", lineHeight: 1.06, minH: 88, maxH: 260 });
      const bodyH = bodyText
        ? measureTextHeight(bodyText, { w: f.w, size: 36, lineHeight: 1.38, list: isList ? "dot" : undefined, minH: 90, maxH: 340 })
        : 0;
      const noteH = c.note
        ? measureTextHeight(c.note, { w: f.w, size: 30, variant: "marker", lineHeight: 1.32, minH: 96, maxH: 200 })
        : 0;

      const totalH = headerH + 28 + titleH + (bodyH ? 24 + bodyH : 0) + (noteH ? 30 + noteH : 0);
      let y = opticalStartY(f, totalH, 0.42);

      els.push(shapeEl("decor", "circle", { x: f.x, y, w: 124, h: 124 }, "accentSoft"));
      els.push(
        textEl("step", stepNum, { x: f.x, y: y + 18, w: 124, h: 96 }, {
          font: "serif",
          size: 64,
          weight: 800,
          color: "contrast",
          align: "center",
          lineHeight: 1,
        }),
      );

      if (c.eyebrow) {
        els.push(
          textEl("eyebrow", c.eyebrow, { x: f.x + 152, y: y + 34, w: f.w - 152, h: 56 }, {
            variant: "pill",
            hug: true,
            fill: "accent",
            color: "contrast",
            size: 22,
            weight: 700,
            upper: true,
            lineHeight: 1,
          }),
        );
      }
      y += headerH + 28;

      els.push(
        textEl("title", titleText, { x: f.x, y, w: f.w, h: titleH }, {
          font: "serif",
          size: 68,
          weight: 800,
          color: "primary",
          lineHeight: 1.06,
        }),
      );
      y += titleH;

      if (bodyText) {
        y += 24;
        els.push(
          textEl(c.body ? "body" : c.subtitle ? "subtitle" : "items", bodyText, { x: f.x, y, w: f.w, h: bodyH }, {
            size: 36,
            color: "primary",
            lineHeight: 1.38,
            list: isList ? "dot" : undefined,
          }),
        );
        y += bodyH;
      }

      if (c.note) {
        y += 30;
        els.push(
          textEl("note", c.note, { x: f.x, y, w: f.w, h: noteH }, {
            variant: "marker",
            fill: "accentSoft",
            color: "contrast",
            size: 30,
            weight: 600,
            lineHeight: 1.32,
          }),
        );
      }

      return { background: "background", texture: "lines", elements: [...els, ...chrome(ctx, "muted")] };
    },
  },

  {
    id: "citacao",
    family: "editorial",
    label: "Página Literária",
    hint: "Moldura dupla de livro, aspas esculpidas e citação itálica",
    kinds: ["quote", "cover", "cta", "free"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [
        shapeEl("decor", "frame", { x: 44, y: 44, w: W - 88, h: H - 88 }, "primary", { radius: 22, opacity: 0.16 }),
      ];

      const quoteText = first(c.quote, c.title, c.body) || "Clareza é tirar o que atrapalha a ideia principal.";
      const authorText = first(c.author, c.eyebrow);
      const quoteW = Math.round(f.w * 0.92);
      const quoteX = f.x + Math.round((f.w - quoteW) / 2);

      const markH = 76;
      const quoteH = measureTextHeight(quoteText, { w: quoteW, size: 60, font: "serif", lineHeight: 1.24, minH: 130, maxH: Math.round(f.h * 0.56) });
      const authorH = authorText ? 58 : 0;
      const totalH = markH + 28 + quoteH + 28 + 3 + (authorH ? 26 + authorH : 0);

      let y = opticalStartY(f, totalH, 0.45);

      els.push(shapeEl("decor", "quote-mark", { x: Math.round(W / 2 - 52), y, w: 104, h: markH }, "accent", { opacity: 0.9 }));
      y += markH + 28;

      els.push(
        textEl("quote", quoteText, { x: quoteX, y, w: quoteW, h: quoteH }, {
          font: "serif",
          size: 60,
          weight: 600,
          italic: true,
          color: "primary",
          align: "center",
          lineHeight: 1.24,
        }),
      );
      y += quoteH + 28;

      els.push(shapeEl("decor", "line", { x: Math.round(W / 2 - 64), y, w: 128, h: 3 }, "accent", { opacity: 0.6 }));
      y += 29;

      if (authorText) {
        els.push(
          textEl(c.author ? "author" : "eyebrow", authorText, { x: quoteX, y, w: quoteW, h: authorH }, {
            variant: "pill",
            hug: true,
            fill: "accent",
            color: "contrast",
            size: 25,
            weight: 700,
            align: "center",
            lineHeight: 1,
          }),
        );
      }

      return { background: "background", texture: "paper", elements: [...els, ...chrome(ctx, "muted")] };
    },
  },

  {
    id: "checklist",
    family: "editorial",
    label: "Ficha de Revisão",
    hint: "Lista de conferência em cartão papel com nota manuscrita",
    kinds: ["checklist", "step", "before_after", "free"],
    build: (c, ctx) => {
      const { f } = ctx;
      const els: CanvasElement[] = [];

      const titleText = first(c.title) || "Para revisar antes de entregar";
      const itemsText =
        first(c.items, c.wrong && c.right ? `Evite: ${c.wrong}\nPrefira: ${c.right}` : undefined, c.body) ||
        "Conferir o objetivo principal\nDefinir o próximo passo\nRevisar clareza e contexto";

      const eyebrowH = c.eyebrow ? 54 : 0;
      const titleH = measureTextHeight(titleText, { w: f.w, size: 64, font: "serif", lineHeight: 1.06, minH: 84, maxH: 220 });
      const innerW = f.w - 96;
      const itemsH = measureTextHeight(itemsText, { w: innerW, size: 35, lineHeight: 1.4, list: "check", minH: 180, maxH: Math.round(f.h * 0.5) });
      const cardH = itemsH + 84;
      const noteH = c.note ? 64 : 0;

      const totalH = (eyebrowH ? eyebrowH + 20 : 0) + titleH + 28 + cardH + (noteH ? 24 + noteH : 0);
      let y = opticalStartY(f, totalH, 0.44);

      if (c.eyebrow) {
        els.push(
          textEl("eyebrow", c.eyebrow, { x: f.x, y, w: Math.round(f.w * 0.75), h: eyebrowH }, {
            variant: "pill",
            hug: true,
            fill: "accent",
            color: "contrast",
            size: 22,
            weight: 700,
            upper: true,
            lineHeight: 1,
          }),
        );
        y += eyebrowH + 20;
      }

      els.push(
        textEl("title", titleText, { x: f.x, y, w: f.w, h: titleH }, {
          font: "serif",
          size: 64,
          weight: 800,
          color: "primary",
          lineHeight: 1.06,
        }),
      );
      y += titleH + 28;

      const card: Frame = { x: f.x, y, w: f.w, h: cardH };
      els.push(shapeEl("decor", "rect", card, "surface", { radius: 28, shadow: "soft", borderWidth: 2, borderColor: "accentSoft" }));
      els.push(
        textEl(c.items ? "items" : "body", itemsText, { x: card.x + 48, y: card.y + 42, w: innerW, h: itemsH }, {
          size: 35,
          weight: 500,
          color: "primary",
          lineHeight: 1.4,
          list: "check",
        }),
      );
      y += cardH;

      if (c.note) {
        y += 24;
        els.push(
          textEl("note", c.note, { x: f.x, y, w: f.w, h: noteH }, {
            font: "hand",
            size: 42,
            weight: 700,
            color: "primary",
            lineHeight: 1.1,
          }),
        );
      }

      return { background: "background", texture: "paper", elements: [...els, ...chrome(ctx, "muted")] };
    },
  },

  /* ========================================================================
     FAMÍLIA 2: MINIMALISTA & SUÍÇO (5 layouts)
     ======================================================================== */
  {
    id: "suico",
    family: "minimal",
    label: "Grid Suíço",
    hint: "Fio superior, tipografia assimétrica limpa e amplo respiro",
    kinds: ["cover", "step", "free", "cta"],
    build: (c, ctx) => {
      const { f } = ctx;
      const els: CanvasElement[] = [
        shapeEl("decor", "line", { x: f.x, y: f.y, w: f.w, h: 3 }, "primary"),
      ];

      const topY = f.y + 20;
      if (c.eyebrow) {
        els.push(
          textEl("eyebrow", c.eyebrow, { x: f.x, y: topY, w: Math.round(f.w * 0.65), h: 38 }, {
            size: 22,
            weight: 700,
            upper: true,
            color: "muted",
            lineHeight: 1,
          }),
        );
      }
      els.push(
        textEl("decor", first(c.step, "ENSAIO"), { x: f.x + Math.round(f.w * 0.68), y: topY, w: Math.round(f.w * 0.32), h: 38 }, {
          size: 22,
          weight: 700,
          upper: true,
          color: "muted",
          align: "right",
          lineHeight: 1,
        }),
      );

      const titleText = mainText(c) || "Clareza constrói autoria";
      const subText = supportText(c);
      const ctaText = first(c.cta);

      const titleH = measureTextHeight(titleText, { w: f.w, size: 86, font: "sans", lineHeight: 1.02, minH: 110, maxH: Math.round(f.h * 0.48) });
      const indentX = f.x + Math.round(f.w * 0.14);
      const indentW = f.w - Math.round(f.w * 0.14);
      const subH = subText
        ? measureTextHeight(subText, { w: indentW, size: 34, lineHeight: 1.38, minH: 56, maxH: Math.round(f.h * 0.28) })
        : 0;
      const ctaH = ctaText ? 58 : 0;

      const bodyBlockH = titleH + 34 + 8 + (subH ? 28 + subH : 0) + (ctaH ? 34 + ctaH : 0);
      const innerFrame: Frame = { x: f.x, y: topY + 64, w: f.w, h: f.h - 84 };
      let y = opticalStartY(innerFrame, bodyBlockH, 0.42);

      els.push(
        textEl("title", titleText, { x: f.x, y, w: f.w, h: titleH }, {
          font: "sans",
          size: 86,
          weight: 800,
          color: "primary",
          lineHeight: 1.02,
        }),
      );
      y += titleH + 34;

      els.push(shapeEl("decor", "rect", { x: indentX, y, w: 84, h: 8 }, "accent", { radius: 99 }));
      y += 8;

      if (subText) {
        y += 28;
        els.push(
          textEl(c.subtitle ? "subtitle" : "body", subText, { x: indentX, y, w: indentW, h: subH }, {
            size: 34,
            weight: 400,
            color: "muted",
            lineHeight: 1.38,
          }),
        );
        y += subH;
      }

      if (ctaText) {
        y += 34;
        els.push(
          textEl("cta", ctaText, { x: indentX, y, w: indentW, h: ctaH }, {
            variant: "pill",
            hug: true,
            fill: "primary",
            color: "contrast",
            size: 24,
            weight: 700,
            lineHeight: 1,
          }),
        );
      }

      return { background: "surface", texture: "none", elements: [...els, ...chrome(ctx, "muted")] };
    },
  },

  {
    id: "antes-depois",
    family: "minimal",
    label: "Comparativo em Fios",
    hint: "Fios finos separando Antes e Depois com pílulas de alto contraste",
    kinds: ["before_after"],
    build: (c, ctx) => {
      const { f } = ctx;
      const els: CanvasElement[] = [];

      const titleText = first(c.title) || "Antes e depois na prática";
      const wrongLabel = first(c.wrongLabel, "Antes");
      const wrongText = first(c.wrong) || "Frase vaga do senso comum";
      const rightLabel = first(c.rightLabel, "Depois");
      const rightText = first(c.right) || "Construção analítica precisa";

      const eyebrowH = c.eyebrow ? 34 : 0;
      const titleH = measureTextHeight(titleText, { w: f.w, size: 58, font: "sans", lineHeight: 1.06, minH: 72, maxH: 170 });
      const wrongH = measureTextHeight(wrongText, { w: f.w, size: 42, font: "serif", lineHeight: 1.26, minH: 68, maxH: 210 });
      const rightH = measureTextHeight(rightText, { w: f.w, size: 42, font: "serif", lineHeight: 1.26, minH: 68, maxH: 210 });
      const noteH = c.note
        ? measureTextHeight(c.note, { w: f.w, size: 28, variant: "marker", lineHeight: 1.32, minH: 88, maxH: 160 })
        : 0;

      const pillH = 50;
      const totalH =
        (eyebrowH ? eyebrowH + 10 : 0) +
        titleH +
        28 +
        pillH +
        16 +
        wrongH +
        32 +
        pillH +
        16 +
        rightH +
        (noteH ? 30 + noteH : 0);

      let y = opticalStartY(f, totalH, 0.42);

      if (c.eyebrow) {
        els.push(
          textEl("eyebrow", c.eyebrow, { x: f.x, y, w: f.w, h: eyebrowH }, {
            size: 22,
            weight: 700,
            upper: true,
            color: "muted",
            lineHeight: 1,
          }),
        );
        y += eyebrowH + 10;
      }

      els.push(
        textEl("title", titleText, { x: f.x, y, w: f.w, h: titleH }, {
          font: "sans",
          size: 58,
          weight: 800,
          color: "primary",
          lineHeight: 1.06,
        }),
      );
      y += titleH + 20;

      els.push(shapeEl("decor", "line", { x: f.x, y, w: f.w, h: 2 }, "primary", { opacity: 0.14 }));
      y += 22;

      els.push(
        textEl("wrongLabel", wrongLabel, { x: f.x, y, w: Math.round(f.w * 0.6), h: pillH }, {
          variant: "pill",
          hug: true,
          fill: "wrong",
          color: "contrast",
          size: 22,
          weight: 700,
          upper: true,
          lineHeight: 1,
        }),
      );
      y += pillH + 16;

      els.push(
        textEl("wrong", wrongText, { x: f.x, y, w: f.w, h: wrongH }, {
          font: "serif",
          size: 42,
          italic: true,
          color: "primary",
          lineHeight: 1.26,
        }),
      );
      y += wrongH + 22;

      els.push(shapeEl("decor", "line", { x: f.x, y, w: f.w, h: 2 }, "primary", { opacity: 0.14 }));
      y += 22;

      els.push(
        textEl("rightLabel", rightLabel, { x: f.x, y, w: Math.round(f.w * 0.6), h: pillH }, {
          variant: "pill",
          hug: true,
          fill: "right",
          color: "contrast",
          size: 22,
          weight: 700,
          upper: true,
          lineHeight: 1,
        }),
      );
      y += pillH + 16;

      els.push(
        textEl("right", rightText, { x: f.x, y, w: f.w, h: rightH }, {
          font: "serif",
          size: 42,
          weight: 700,
          color: "primary",
          lineHeight: 1.26,
        }),
      );
      y += rightH;

      if (c.note) {
        y += 28;
        els.push(
          textEl("note", c.note, { x: f.x, y, w: f.w, h: noteH }, {
            variant: "marker",
            fill: "accentSoft",
            color: "contrast",
            size: 28,
            weight: 500,
            lineHeight: 1.32,
          }),
        );
      }

      return { background: "surface", texture: "none", elements: [...els, ...chrome(ctx, "muted")] };
    },
  },

  {
    id: "indice",
    family: "minimal",
    label: "Grande Número",
    hint: "Numeral arquitetônico com divisória vertical e coluna limpa",
    kinds: ["step", "checklist", "free"],
    build: (c, ctx) => {
      const { f } = ctx;
      const els: CanvasElement[] = [];

      const stepNum = first(c.step, "01");
      const titleText = first(c.title, c.quote) || "Domine o projeto de texto";
      const bodyText = first(c.body, c.items, c.subtitle);
      const isList = !c.body && Boolean(c.items);

      const topH = 140;
      const titleH = measureTextHeight(titleText, { w: f.w, size: 62, font: "sans", lineHeight: 1.06, minH: 84, maxH: 220 });
      const bodyH = bodyText
        ? measureTextHeight(bodyText, { w: f.w, size: 36, lineHeight: 1.4, list: isList ? "check" : undefined, minH: 80, maxH: 340 })
        : 0;
      const noteH = c.note ? measureTextHeight(c.note, { w: f.w, size: 29, lineHeight: 1.32, minH: 48, maxH: 130 }) : 0;

      const totalH = topH + 30 + 2 + 30 + titleH + (bodyH ? 24 + bodyH : 0) + (noteH ? 28 + noteH : 0);
      let y = opticalStartY(f, totalH, 0.42);

      els.push(
        textEl("step", stepNum, { x: f.x, y, w: 230, h: topH }, {
          font: "sans",
          size: 138,
          weight: 800,
          color: "primary",
          lineHeight: 0.88,
        }),
      );
      els.push(shapeEl("decor", "line", { x: f.x + 246, y: y + 14, w: 4, h: 104 }, "accent"));
      if (c.eyebrow) {
        els.push(
          textEl("eyebrow", c.eyebrow, { x: f.x + 278, y: y + 44, w: f.w - 278, h: 52 }, {
            size: 24,
            weight: 700,
            upper: true,
            color: "muted",
            lineHeight: 1.2,
          }),
        );
      }
      y += topH + 30;

      els.push(shapeEl("decor", "line", { x: f.x, y, w: f.w, h: 2 }, "primary", { opacity: 0.16 }));
      y += 32;

      els.push(
        textEl("title", titleText, { x: f.x, y, w: f.w, h: titleH }, {
          font: "sans",
          size: 62,
          weight: 800,
          color: "primary",
          lineHeight: 1.06,
        }),
      );
      y += titleH;

      if (bodyText) {
        y += 24;
        els.push(
          textEl(c.body ? "body" : c.items ? "items" : "subtitle", bodyText, { x: f.x, y, w: f.w, h: bodyH }, {
            size: 36,
            color: "muted",
            lineHeight: 1.4,
            list: isList ? "check" : undefined,
          }),
        );
        y += bodyH;
      }

      if (c.note) {
        y += 28;
        els.push(
          textEl("note", c.note, { x: f.x, y, w: f.w, h: noteH }, {
            size: 29,
            weight: 700,
            color: "primary",
            lineHeight: 1.32,
          }),
        );
      }

      return { background: "background", texture: "none", elements: [...els, ...chrome(ctx, "muted")] };
    },
  },

  {
    id: "impacto",
    family: "minimal",
    label: "Frase Pura",
    hint: "Fundo sólido profundo com frase lapidada e grifo mostarda",
    kinds: ["free", "quote", "step", "cover", "cta"],
    build: (c, ctx) => {
      const { f } = ctx;
      const els: CanvasElement[] = [];

      const main = mainText(c) || "O que muda o jogo";
      const role: ContentKey = c.title ? "title" : c.quote ? "quote" : c.body ? "body" : "items";
      const marked = /==/.test(main) ? main : main.replace(/(\S+)(\s*[.!?…:)]*)$/, "==$1==$2");
      const sub = first(c.subtitle, role !== "body" ? c.body : undefined, c.author, c.note);

      const eyebrowH = c.eyebrow ? 54 : 0;
      const mainH = measureTextHeight(marked, { w: f.w, size: 84, font: "serif", lineHeight: 1.08, minH: 120, maxH: Math.round(f.h * 0.56) });
      const subH = sub ? measureTextHeight(sub, { w: Math.round(f.w * 0.85), size: 33, lineHeight: 1.36, minH: 52, maxH: 180 }) : 0;

      const totalH = (eyebrowH ? eyebrowH + 32 : 0) + mainH + (subH ? 30 + 4 + 26 + subH : 0);
      let y = opticalStartY(f, totalH, 0.45);

      if (c.eyebrow) {
        els.push(
          textEl("eyebrow", c.eyebrow, { x: f.x, y, w: Math.round(f.w * 0.75), h: eyebrowH }, {
            variant: "pill",
            hug: true,
            fill: "accent",
            color: "contrast",
            size: 22,
            weight: 700,
            upper: true,
            lineHeight: 1,
          }),
        );
        y += eyebrowH + 32;
      }

      els.push(
        textEl(role, marked, { x: f.x, y, w: f.w, h: mainH }, {
          font: "serif",
          size: 84,
          weight: 700,
          color: "contrast",
          lineHeight: 1.08,
        }),
      );
      y += mainH;

      if (sub) {
        y += 30;
        els.push(shapeEl("decor", "rect", { x: f.x, y, w: 72, h: 4 }, "accent", { radius: 99 }));
        y += 30;
        els.push(
          textEl(c.subtitle ? "subtitle" : role !== "body" && c.body ? "body" : c.author ? "author" : "note", sub, { x: f.x, y, w: Math.round(f.w * 0.85), h: subH }, {
            size: 33,
            weight: 500,
            color: "contrast",
            lineHeight: 1.36,
          }),
        );
      }

      return { background: "primary", texture: "none", elements: [...els, ...chrome(ctx, "contrast")] };
    },
  },

  {
    id: "foto-dividida",
    family: "minimal",
    label: "Foto Editorial",
    hint: "Fotografia emoldurada no topo com legenda de revista",
    kinds: ["image", "cover", "step", "free"],
    build: (c, ctx) => {
      const { f } = ctx;
      const photoH = Math.round(f.h * 0.48);
      const els: CanvasElement[] = [
        imageEl("image", c.image ?? "", { x: f.x, y: f.y, w: f.w, h: photoH }, { radius: 24, shadow: "soft" }),
      ];

      const below: Frame = { x: f.x, y: f.y + photoH + 38, w: f.w, h: f.h - photoH - 38 };
      const titleText = mainText(c) || "Escreva o título";
      const subText = supportText(c) || first(c.subtitle);

      const eyebrowH = c.eyebrow ? 48 : 0;
      const titleH = measureTextHeight(titleText, { w: below.w, size: 58, font: "serif", lineHeight: 1.08, minH: 76, maxH: Math.round(below.h * 0.52) });
      const subH = subText ? measureTextHeight(subText, { w: below.w, size: 32, lineHeight: 1.35, minH: 48, maxH: Math.round(below.h * 0.36) }) : 0;

      let y = below.y;
      if (c.eyebrow) {
        els.push(
          textEl("eyebrow", c.eyebrow, { x: below.x, y, w: Math.round(below.w * 0.7), h: eyebrowH }, {
            variant: "pill",
            hug: true,
            fill: "accentSoft",
            color: "contrast",
            size: 21,
            weight: 700,
            upper: true,
            lineHeight: 1,
          }),
        );
        y += eyebrowH + 18;
      }

      els.push(
        textEl("title", titleText, { x: below.x, y, w: below.w, h: titleH }, {
          font: "serif",
          size: 58,
          weight: 800,
          color: "primary",
          lineHeight: 1.08,
        }),
      );
      y += titleH;

      if (subText) {
        y += 18;
        els.push(
          textEl(c.subtitle ? "subtitle" : "body", subText, { x: below.x, y, w: below.w, h: subH }, {
            size: 32,
            color: "muted",
            lineHeight: 1.35,
          }),
        );
      }

      return { background: "surface", texture: "none", elements: [...els, ...chrome(ctx, "muted")] };
    },
  },

  /* ========================================================================
     FAMÍLIA 3: COLAGEM & POP / NEOBRUTALISTA (5 layouts)
     ======================================================================== */
  {
    id: "manifesto",
    family: "pop",
    label: "Tarjas de Pôster",
    hint: "Tiras recortadas justas ao texto com sombra deslocada",
    kinds: ["quote", "cover", "free", "cta"],
    build: (c, ctx) => {
      const { f } = ctx;
      const els: CanvasElement[] = [];

      const role: ContentKey = c.title ? "title" : c.quote ? "quote" : "body";
      const chunks = splitChunks(mainText(c) || "Clareza em cada etapa", 16, 4);
      const sub = first(c.subtitle, c.body !== mainText(c) ? c.body : undefined, c.author, c.cta);

      const eyebrowH = c.eyebrow ? 58 : 0;
      const stripH = chunks.length >= 4 ? 108 : 118;
      const stripGap = 16;
      const stripsTotalH = chunks.length * stripH + (chunks.length - 1) * stripGap;
      const subH = sub ? measureTextHeight(sub, { w: f.w, size: 33, lineHeight: 1.32, minH: 52, maxH: 150 }) : 0;

      const totalH = (eyebrowH ? eyebrowH + 18 : 0) + stripsTotalH + (subH ? 34 + subH : 0);
      let y = opticalStartY(f, totalH, 0.44);

      if (c.eyebrow) {
        els.push(
          textEl("eyebrow", c.eyebrow, { x: f.x, y, w: f.w, h: eyebrowH }, {
            font: "hand",
            size: 48,
            weight: 700,
            color: "primary",
            lineHeight: 1,
          }),
        );
        y += eyebrowH + 18;
      }

      chunks.forEach((chunk, i) => {
        const shiftX = i % 2 === 1 ? Math.round(f.w * 0.05) : 0;
        els.push({
          ...textEl(role, chunk, { x: f.x + shiftX, y, w: f.w - shiftX, h: stripH }, {
            part: i,
            variant: "tarja",
            hug: true,
            shadow: "hard",
            borderWidth: 3,
            borderColor: "black",
            fill: i % 2 === 0 ? "primary" : "accent",
            color: "contrast",
            font: "display",
            size: chunks.length >= 4 ? 58 : 66,
            weight: 400,
            upper: true,
            lineHeight: 1.02,
          }),
          rotation: i % 2 === 0 ? -1.8 : 1.5,
        });
        y += stripH + stripGap;
      });

      if (sub) {
        y += 18;
        els.push(
          textEl(c.subtitle ? "subtitle" : c.body && c.body !== mainText(c) ? "body" : c.author ? "author" : "cta", sub, { x: f.x, y, w: f.w, h: subH }, {
            size: 33,
            weight: 700,
            color: "primary",
            lineHeight: 1.32,
          }),
        );
      }

      return { background: "background", texture: "dots", elements: [...els, ...chrome(ctx, "muted")] };
    },
  },

  {
    id: "neobrutal",
    family: "pop",
    label: "Cartão Pop",
    hint: "Cartão com borda grossa, sombra dura e selo estrela",
    kinds: ["step", "checklist", "before_after", "cover", "free"],
    build: (c, ctx) => {
      const { f } = ctx;
      const innerW = f.w - 104;
      const innerX = f.x + 52;

      const topLabel = first(c.eyebrow, c.step ? `PASSO ${c.step}` : undefined);
      const titleText = first(c.title, c.quote) || "Ideia central";
      const footerNote = first(c.note, c.cta);
      const bodyText = first(c.items, c.body, c.subtitle);
      const isList = Boolean(c.items);

      const topH = topLabel ? 52 : 0;
      const titleH = measureTextHeight(titleText, { w: innerW, size: 58, font: "display", upper: true, lineHeight: 1.04, minH: 80, maxH: 230 });
      const wH = c.wrong && c.right ? measureTextHeight(`❌ ${c.wrong}`, { w: innerW, size: 34, lineHeight: 1.3, minH: 70, maxH: 180 }) : 0;
      const rH = c.wrong && c.right ? measureTextHeight(`✔️ ${c.right}`, { w: innerW, size: 34, lineHeight: 1.3, minH: 70, maxH: 180 }) : 0;
      const bH =
        !c.wrong || !c.right
          ? bodyText
            ? measureTextHeight(bodyText, { w: innerW, size: 35, lineHeight: 1.38, list: isList ? "check" : undefined, minH: 84, maxH: 340 })
            : 0
          : 0;
      const nH = footerNote ? measureTextHeight(footerNote, { w: innerW, size: 28, variant: "card", lineHeight: 1.3, minH: 84, maxH: 170 }) : 0;

      const midBlockH = c.wrong && c.right ? wH + 18 + rH : bH;
      const innerStackH =
        (topH ? topH + 22 : 0) +
        titleH +
        (midBlockH ? 26 + midBlockH : 0) +
        (nH ? 28 + nH : 0);

      const cardH = Math.min(f.h - 24, innerStackH + 104);
      const cardY = opticalStartY(f, cardH, 0.46);
      const card: Frame = { x: f.x, y: cardY, w: f.w, h: cardH };

      const els: CanvasElement[] = [
        shapeEl("decor", "rect", card, "surface", { radius: 28, shadow: "hard", borderWidth: 4, borderColor: "black" }),
        { ...shapeEl("decor", "badge-star", { x: card.x + card.w - 78, y: card.y - 34, w: 96, h: 96 }, "note"), rotation: 14 },
      ];

      let y = card.y + 52;
      if (topLabel) {
        els.push(
          textEl(c.eyebrow ? "eyebrow" : "step", topLabel, { x: innerX, y, w: Math.round(innerW * 0.78), h: topH }, {
            variant: "pill",
            hug: true,
            fill: "accent",
            color: "contrast",
            borderWidth: 2,
            borderColor: "black",
            size: 22,
            weight: 700,
            upper: true,
            lineHeight: 1,
          }),
        );
        y += topH + 22;
      }

      els.push(
        textEl("title", titleText, { x: innerX, y, w: innerW, h: titleH }, {
          font: "display",
          size: 58,
          weight: 400,
          upper: true,
          color: "primary",
          lineHeight: 1.04,
        }),
      );
      y += titleH;

      if (c.wrong && c.right) {
        y += 26;
        els.push(
          textEl("wrong", c.wrong, { x: innerX, y, w: innerW, h: wH }, {
            prefix: "❌ ",
            size: 34,
            weight: 600,
            color: "wrong",
            lineHeight: 1.3,
          }),
        );
        y += wH + 18;

        els.push(
          textEl("right", c.right, { x: innerX, y, w: innerW, h: rH }, {
            prefix: "✔️ ",
            size: 34,
            weight: 700,
            color: "right",
            lineHeight: 1.3,
          }),
        );
        y += rH;
      } else if (bodyText && bH) {
        y += 26;
        els.push(
          textEl(c.items ? "items" : c.body ? "body" : "subtitle", bodyText, { x: innerX, y, w: innerW, h: bH }, {
            size: 35,
            weight: 500,
            color: "primary",
            lineHeight: 1.38,
            list: isList ? "check" : undefined,
          }),
        );
        y += bH;
      }

      if (footerNote && nH) {
        y += 28;
        els.push(
          textEl(c.note ? "note" : "cta", footerNote, { x: innerX, y, w: innerW, h: nH }, {
            variant: "card",
            fill: "note",
            color: "black",
            borderWidth: 2,
            borderColor: "black",
            size: 28,
            weight: 700,
            lineHeight: 1.3,
          }),
        );
      }

      return { background: "accentSoft", texture: "grid", elements: [...els, ...chrome(ctx, "contrast")] };
    },
  },

  {
    id: "post-it",
    family: "pop",
    label: "Post-it Colagem",
    hint: "Bilhete amarelo com fita translúcida e canto dobrado",
    kinds: ["step", "quote", "free", "checklist", "cta"],
    build: (c, ctx) => {
      const { f } = ctx;
      const els: CanvasElement[] = [];

      const title = first(c.title);
      const body = first(c.quote, c.body, c.items, c.subtitle, c.note) || "Anota no post-it do lado da cama!";
      const role: ContentKey = c.quote ? "quote" : c.body ? "body" : c.items ? "items" : c.subtitle ? "subtitle" : "note";
      const isList = role === "items";

      const eyebrowH = c.eyebrow ? 52 : 0;
      const titleH = title
        ? measureTextHeight(title, { w: f.w, size: 58, font: "display", upper: true, lineHeight: 1.04, minH: 76, maxH: 190 })
        : 0;
      const noteW = Math.round(f.w * 0.88);
      const noteX = f.x + Math.round((f.w - noteW) / 2);
      const noteH = measureTextHeight(body, {
        w: noteW,
        size: 54,
        font: "hand",
        variant: "note",
        lineHeight: 1.2,
        list: isList ? "dot" : undefined,
        minH: 256,
        maxH: Math.round(f.h * 0.54),
      });

      const totalH = (eyebrowH ? eyebrowH + 20 : 0) + (titleH ? titleH + 34 : 0) + noteH + 60;
      let y = opticalStartY(f, totalH, 0.44);

      if (c.eyebrow) {
        els.push(
          textEl("eyebrow", c.eyebrow, { x: f.x, y, w: Math.round(f.w * 0.72), h: eyebrowH }, {
            variant: "pill",
            hug: true,
            shadow: "hard",
            borderWidth: 2,
            borderColor: "black",
            fill: "surface",
            color: "contrast",
            size: 22,
            weight: 700,
            upper: true,
            lineHeight: 1,
          }),
        );
        y += eyebrowH + 20;
      }

      if (title) {
        els.push(
          textEl("title", title, { x: f.x, y, w: f.w, h: titleH }, {
            font: "display",
            size: 58,
            weight: 400,
            upper: true,
            color: "contrast",
            lineHeight: 1.04,
          }),
        );
        y += titleH + 34;
      }

      els.push({
        ...textEl(role, body, { x: noteX, y, w: noteW, h: noteH }, {
          variant: "note",
          shadow: "note",
          fill: "note",
          color: "black",
          font: "hand",
          size: 52,
          weight: 700,
          lineHeight: 1.18,
          list: isList ? "dot" : undefined,
        }),
        rotation: -2.2,
      });
      els.push({
        ...shapeEl("decor", "tape", { x: Math.round(noteX + noteW / 2 - 88), y: y - 22, w: 176, h: 44 }, "white", { opacity: 0.58 }),
        rotation: 2,
      });
      y += noteH + 18;

      els.push({ ...shapeEl("decor", "arrow", { x: f.x + Math.round(f.w * 0.68), y: y - 10, w: 210, h: 74 }, "contrast"), rotation: -10 });

      if (c.author) {
        els.push(
          textEl("author", c.author, { x: noteX, y: y + 8, w: Math.round(f.w * 0.58), h: 44 }, {
            size: 26,
            weight: 700,
            color: "contrast",
            lineHeight: 1,
          }),
        );
      }

      return { background: "accent", texture: "dots", elements: [...els, ...chrome(ctx, "contrast")] };
    },
  },

  {
    id: "foto-tarja",
    family: "pop",
    label: "Foto + Tarja Pop",
    hint: "Foto sangrada com tarjas recortadas e sombra marcada",
    kinds: ["cover", "image", "free", "quote"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const els: CanvasElement[] = [imageEl("image", c.image ?? "", { x: 0, y: 0, w: W, h: H }, { overlay: 0.32 })];

      if (c.eyebrow) {
        els.push(
          textEl("eyebrow", c.eyebrow, { x: f.x, y: f.y + 8, w: Math.round(f.w * 0.72), h: 54 }, {
            variant: "pill",
            hug: true,
            shadow: "hard",
            borderWidth: 2,
            borderColor: "black",
            fill: "note",
            color: "black",
            size: 22,
            weight: 800,
            upper: true,
            lineHeight: 1,
          }),
        );
      }

      const titleText = mainText(c) || "Escreva o título";
      const subText = first(c.subtitle, c.body !== titleText ? c.body : undefined);

      const titleH = measureTextHeight(titleText, {
        w: Math.round(f.w * 0.94),
        size: 62,
        font: "display",
        variant: "tarja",
        upper: true,
        lineHeight: 1.04,
        minH: 108,
        maxH: 300,
      });
      const subH = subText
        ? measureTextHeight(subText, { w: Math.round(f.w * 0.86), size: 30, variant: "tarja", lineHeight: 1.28, minH: 76, maxH: 170 })
        : 0;

      const bottomTotal = titleH + (subH ? 18 + subH : 0);
      let y = f.y + f.h - bottomTotal - 20;

      els.push({
        ...textEl("title", titleText, { x: f.x, y, w: Math.round(f.w * 0.94), h: titleH }, {
          variant: "tarja",
          hug: true,
          shadow: "hard",
          borderWidth: 3,
          borderColor: "black",
          fill: "accent",
          color: "contrast",
          font: "display",
          size: 62,
          weight: 400,
          upper: true,
          lineHeight: 1.04,
        }),
        rotation: -1.5,
      });
      y += titleH;

      if (subText) {
        y += 18;
        els.push(
          textEl("subtitle", subText, { x: f.x, y, w: Math.round(f.w * 0.86), h: subH }, {
            variant: "tarja",
            hug: true,
            shadow: "hard",
            borderWidth: 2,
            borderColor: "black",
            fill: "surface",
            color: "contrast",
            size: 30,
            weight: 600,
            lineHeight: 1.28,
          }),
        );
      }

      return { background: "black", texture: "none", elements: [...els, ...chrome(ctx, "white")] };
    },
  },

  {
    id: "chamada",
    family: "pop",
    label: "Chamada Pop",
    hint: "Fechamento vibrante com selo estrela e botão tátil",
    kinds: ["cta", "quote", "cover"],
    build: (c, ctx) => {
      const { f, W } = ctx;
      const els: CanvasElement[] = [
        { ...shapeEl("decor", "badge-star", { x: f.x + f.w - 110, y: f.y + 8, w: 104, h: 104 }, "note"), rotation: 12 },
      ];

      const titleText = mainText(c) || "Salve para consultar depois";
      const bodyText = first(c.body !== titleText ? c.body : undefined, c.subtitle);
      const ctaText = first(c.cta, "Vamos juntos? :)");

      const eyebrowH = c.eyebrow ? 52 : 0;
      const titleH = measureTextHeight(titleText, { w: f.w, size: 70, font: "display", upper: true, lineHeight: 1.04, minH: 104, maxH: 300 });
      const bodyW = Math.round(f.w * 0.88);
      const bodyH = bodyText ? measureTextHeight(bodyText, { w: bodyW, size: 35, lineHeight: 1.34, minH: 56, maxH: 180 }) : 0;
      const ctaH = 72;

      const totalH = (eyebrowH ? eyebrowH + 24 : 0) + titleH + (bodyH ? 24 + bodyH : 0) + 38 + ctaH;
      let y = opticalStartY(f, totalH, 0.46);

      if (c.eyebrow) {
        els.push(
          textEl("eyebrow", c.eyebrow, { x: f.x, y, w: f.w, h: eyebrowH }, {
            variant: "pill",
            hug: true,
            fill: "surface",
            color: "contrast",
            borderWidth: 2,
            borderColor: "black",
            size: 22,
            weight: 700,
            upper: true,
            align: "center",
            lineHeight: 1,
          }),
        );
        y += eyebrowH + 24;
      }

      els.push(
        textEl("title", titleText, { x: f.x, y, w: f.w, h: titleH }, {
          font: "display",
          size: 70,
          weight: 400,
          upper: true,
          color: "contrast",
          align: "center",
          lineHeight: 1.04,
        }),
      );
      y += titleH;

      if (bodyText) {
        y += 24;
        els.push(
          textEl(c.body ? "body" : "subtitle", bodyText, { x: Math.round((W - bodyW) / 2), y, w: bodyW, h: bodyH }, {
            size: 35,
            weight: 600,
            color: "contrast",
            align: "center",
            lineHeight: 1.34,
          }),
        );
        y += bodyH;
      }

      y += 38;
      els.push(
        textEl("cta", ctaText, { x: f.x, y, w: f.w, h: ctaH }, {
          variant: "pill",
          hug: true,
          shadow: "hard",
          borderWidth: 3,
          borderColor: "black",
          fill: "note",
          color: "black",
          size: 30,
          weight: 800,
          align: "center",
          lineHeight: 1,
        }),
      );

      return { background: "accent", texture: "dots", elements: [...els, ...chrome(ctx, "contrast")] };
    },
  },
  {
    id: "foto-cheia",
    family: "editorial",
    label: "Foto Cheia Editorial",
    hint: "Imagem em tela inteira com véu escuro legível e chamada serifada",
    kinds: ["image", "cover", "quote", "free"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const chromeY = H - (ctx.aspect === "story" ? 206 : 88);
      const maxBottom = chromeY - 28;
      const titleText = mainText(c) || "Uma imagem que abre a conversa";
      const subText = first(c.subtitle, c.body !== titleText ? c.body : undefined);

      const eyebrowH = c.eyebrow ? 52 : 0;
      const titleH = measureTextHeight(titleText, { w: f.w, size: 78, font: "serif", lineHeight: 1.06, minH: 96, maxH: Math.round(f.h * 0.36) });
      const subH = subText ? measureTextHeight(subText, { w: f.w, size: 32, lineHeight: 1.34, minH: 56, maxH: Math.round(f.h * 0.2) }) : 0;
      const blockH = (eyebrowH ? eyebrowH + 20 : 0) + titleH + (subH ? 20 + subH : 0);
      let y = Math.max(f.y + 40, maxBottom - blockH);

      const els: CanvasElement[] = [
        imageEl("image", c.image ?? "", { x: 0, y: 0, w: W, h: H }, { overlay: 0.58 }),
      ];

      if (c.eyebrow) {
        els.push(
          textEl("eyebrow", c.eyebrow, { x: f.x, y, w: f.w, h: eyebrowH }, {
            variant: "pill",
            hug: true,
            fill: "note",
            color: "black",
            size: 21,
            weight: 800,
            upper: true,
            lineHeight: 1,
          }),
        );
        y += eyebrowH + 20;
      }

      els.push(
        textEl("title", titleText, { x: f.x, y, w: f.w, h: titleH }, {
          font: "serif",
          size: 78,
          weight: 800,
          color: "white",
          lineHeight: 1.06,
        }),
      );
      y += titleH;

      if (subText) {
        y += 20;
        els.push(
          textEl(c.subtitle ? "subtitle" : "body", subText, { x: f.x, y, w: f.w, h: subH }, {
            size: 32,
            weight: 500,
            color: "white",
            lineHeight: 1.34,
          }),
        );
      }

      return { background: "black", texture: "none", elements: [...els, ...chrome(ctx, "white")] };
    },
  },
  {
    id: "grade-quadrantes",
    family: "minimal",
    label: "Grade 2×2",
    hint: "Quatro blocos estruturados para pilares, comparações ou resumos",
    kinds: ["checklist", "step", "free", "before_after"],
    build: (c, ctx) => {
      const { f, H } = ctx;
      const chromeY = H - (ctx.aspect === "story" ? 206 : 88);
      const maxBottom = chromeY - 24;
      const titleText = first(c.title, "Quatro pilares essenciais");
      const rawItems = (c.items ?? "")
        .split("\n")
        .map(s => s.trim())
        .filter(Boolean);
      const quadrants = (
        rawItems.length >= 2
          ? rawItems
          : [
              first(c.wrong, "Ponto 01 — defina a ideia principal."),
              first(c.right, "Ponto 02 — traga um exemplo concreto."),
              first(c.body, "Ponto 03 — conecte ao tema central."),
              first(c.note, "Ponto 04 — conclua com clareza."),
            ]
      ).slice(0, 4);
      while (quadrants.length < 4) quadrants.push(`Item 0${quadrants.length + 1}`);

      const eyebrowH = c.eyebrow ? 46 : 0;
      const titleH = measureTextHeight(titleText, { w: f.w, size: 60, font: "serif", lineHeight: 1.08, minH: 76, maxH: 210 });
      let y = f.y + 8;
      const els: CanvasElement[] = [];

      if (c.eyebrow) {
        els.push(
          textEl("eyebrow", c.eyebrow, { x: f.x, y, w: f.w, h: eyebrowH }, {
            variant: "pill",
            hug: true,
            fill: "accentSoft",
            color: "contrast",
            size: 20,
            weight: 700,
            upper: true,
            lineHeight: 1,
          }),
        );
        y += eyebrowH + 18;
      }

      els.push(
        textEl("title", titleText, { x: f.x, y, w: f.w, h: titleH }, {
          font: "serif",
          size: 60,
          weight: 800,
          color: "contrast",
          lineHeight: 1.08,
        }),
      );
      y += titleH + 28;

      const gap = 20;
      const availH = Math.max(360, maxBottom - y);
      const cellW = Math.floor((f.w - gap) / 2);
      const cellH = Math.min(320, Math.floor((availH - gap) / 2));

      quadrants.forEach((txt, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const cx = f.x + col * (cellW + gap);
        const cy = y + row * (cellH + gap);
        els.push(
          shapeEl("decor", "rect", { x: cx, y: cy, w: cellW, h: cellH }, "surface", {
            radius: 22,
            borderWidth: 2,
            borderColor: "accentSoft",
            shadow: "soft",
          }),
          textEl("decor", `0${idx + 1}`, { x: cx + 24, y: cy + 20, w: 72, h: 36 }, {
            size: 22,
            weight: 800,
            color: "contrast",
            fill: "accentSoft",
            variant: "pill",
            hug: true,
            lineHeight: 1,
          }),
          textEl("items", txt, { x: cx + 24, y: cy + 72, w: cellW - 48, h: cellH - 92 }, {
            part: idx,
            size: 28,
            weight: 600,
            color: "contrast",
            lineHeight: 1.28,
          }),
        );
      });

      return { background: "background", texture: "grid", elements: [...els, ...chrome(ctx, "contrast")] };
    },
  },
  {
    id: "split-vertical",
    family: "minimal",
    label: "Divisão Vertical",
    hint: "Foto em destaque no topo e leitura editorial limpa na metade inferior",
    kinds: ["image", "cover", "step", "free"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const chromeY = H - (ctx.aspect === "story" ? 206 : 88);
      const photoH = Math.round(H * (ctx.aspect === "story" ? 0.44 : 0.46));
      const titleText = mainText(c) || "Título com foto em destaque";
      const bodyText = supportText(c);

      const els: CanvasElement[] = [
        imageEl("image", c.image ?? "", { x: 0, y: 0, w: W, h: photoH }, { overlay: 0.14 }),
      ];

      let y = photoH + 40;
      const maxBottom = chromeY - 22;

      if (c.eyebrow) {
        els.push(
          textEl("eyebrow", c.eyebrow, { x: f.x, y, w: f.w, h: 46 }, {
            variant: "pill",
            hug: true,
            fill: "accent",
            color: "contrast",
            size: 20,
            weight: 700,
            upper: true,
            lineHeight: 1,
          }),
        );
        y += 64;
      }

      const titleMaxH = bodyText ? Math.max(110, Math.round((maxBottom - y) * 0.52)) : Math.max(120, maxBottom - y);
      const titleH = measureTextHeight(titleText, { w: f.w, size: 62, font: "serif", lineHeight: 1.08, minH: 82, maxH: titleMaxH });
      els.push(
        textEl("title", titleText, { x: f.x, y, w: f.w, h: titleH }, {
          font: "serif",
          size: 62,
          weight: 800,
          color: "contrast",
          lineHeight: 1.08,
        }),
      );
      y += titleH + 20;

      if (bodyText && maxBottom - y >= 64) {
        const bodyH = Math.min(maxBottom - y, measureTextHeight(bodyText, { w: f.w, size: 30, lineHeight: 1.36, minH: 64, maxH: maxBottom - y }));
        els.push(
          textEl("body", bodyText, { x: f.x, y, w: f.w, h: bodyH }, {
            size: 30,
            weight: 500,
            color: "contrast",
            lineHeight: 1.36,
          }),
        );
      }

      return { background: "surface", texture: "none", elements: [...els, ...chrome(ctx, "contrast")] };
    },
  },
  {
    id: "quiz-alternativas",
    family: "pop",
    label: "Quiz / Mito × Verdade",
    hint: "Cartões contrastados em formato de desafio interativo para salvar e responder",
    kinds: ["before_after", "cover", "free", "cta"],
    build: (c, ctx) => {
      const { f, H } = ctx;
      const chromeY = H - (ctx.aspect === "story" ? 206 : 88);
      const maxBottom = chromeY - 24;
      const titleText = first(c.title, "Qual caminho funciona melhor?");
      const optALabel = first(c.wrongLabel, "MITO · OPÇÃO A");
      const optAText = first(c.wrong, "Repetir o que todo mundo faz sem testar.");
      const optBLabel = first(c.rightLabel, "VERDADE · OPÇÃO B");
      const optBText = first(c.right, "Ajustar o processo ao que funciona na prática.");

      let y = f.y + 8;
      const els: CanvasElement[] = [];

      if (c.eyebrow) {
        els.push(
          textEl("eyebrow", c.eyebrow, { x: f.x, y, w: f.w, h: 48 }, {
            variant: "pill",
            hug: true,
            fill: "note",
            color: "black",
            borderWidth: 2,
            borderColor: "black",
            size: 21,
            weight: 800,
            upper: true,
            lineHeight: 1,
          }),
        );
        y += 66;
      }

      const titleH = measureTextHeight(titleText, { w: f.w, size: 60, font: "display", upper: true, lineHeight: 1.06, minH: 80, maxH: 220 });
      els.push(
        textEl("title", titleText, { x: f.x, y, w: f.w, h: titleH }, {
          font: "display",
          size: 60,
          weight: 400,
          upper: true,
          color: "contrast",
          lineHeight: 1.06,
        }),
      );
      y += titleH + 28;

      const gap = 22;
      const cardH = Math.min(270, Math.floor((maxBottom - y - gap) / 2));

      const drawCard = (top: number, labelRole: "wrongLabel" | "rightLabel", textRole: "wrong" | "right", label: string, body: string, pillFill: CanvasColor) => {
        els.push(
          shapeEl("decor", "rect", { x: f.x, y: top, w: f.w, h: cardH }, "surface", {
            radius: 22,
            borderWidth: 3,
            borderColor: "black",
            shadow: "hard",
          }),
          textEl(labelRole, label, { x: f.x + 28, y: top + 22, w: f.w - 56, h: 44 }, {
            variant: "pill",
            hug: true,
            fill: pillFill,
            color: pillFill === "note" ? "black" : "contrast",
            size: 20,
            weight: 800,
            upper: true,
            lineHeight: 1,
          }),
          textEl(textRole, body, { x: f.x + 28, y: top + 82, w: f.w - 56, h: cardH - 102 }, {
            size: 32,
            weight: 600,
            color: "contrast",
            lineHeight: 1.28,
          }),
        );
      };

      drawCard(y, "wrongLabel", "wrong", optALabel, optAText, "accentSoft");
      drawCard(y + cardH + gap, "rightLabel", "right", optBLabel, optBText, "note");

      return { background: "background", texture: "dots", elements: [...els, ...chrome(ctx, "contrast")] };
    },
  },
  /* ========================================================================
     FAMÍLIA 4: JORNAL & REVISTA (5 layouts)
     ======================================================================== */
  {
    id: "capa-revista",
    family: "jornal",
    label: "Capa de Jornal",
    hint: "Cabeçalho de revista literária com fios finos, grande manchete e chamada",
    kinds: ["cover", "free", "quote"],
    build: (c, ctx) => {
      const { f, H } = ctx;
      const chromeY = H - (ctx.aspect === "story" ? 206 : 88);
      const maxBottom = chromeY - 28;
      const issue = first(c.eyebrow, "EDIÇÃO ESPECIAL · DESTAQUE");
      const titleText = mainText(c) || "A manchete que abre o debate";
      const subText = first(c.subtitle, c.body !== titleText ? c.body : undefined);
      const ctaText = first(c.cta, "leia a matéria →");

      let y = f.y;
      const els: CanvasElement[] = [
        shapeEl("decor", "line", { x: f.x, y, w: f.w, h: 4 }, "primary"),
        textEl("eyebrow", issue, { x: f.x, y: y + 14, w: f.w, h: 38 }, {
          size: 22,
          weight: 700,
          upper: true,
          align: "center",
          color: "contrast",
          lineHeight: 1,
        }),
        shapeEl("decor", "line", { x: f.x, y: y + 60, w: f.w, h: 2 }, "primary", { opacity: 0.45 }),
      ];

      y += 96;
      const remaining = maxBottom - y;
      const titleMaxH = Math.round(remaining * (subText ? 0.56 : 0.72));
      const titleH = measureTextHeight(titleText, { w: f.w, size: 96, font: "serif", lineHeight: 1.02, minH: 120, maxH: titleMaxH });

      els.push(
        textEl("title", titleText, { x: f.x, y, w: f.w, h: titleH }, {
          font: "serif",
          size: 96,
          weight: 800,
          color: "contrast",
          lineHeight: 1.02,
        }),
      );
      y += titleH + 28;

      els.push(shapeEl("decor", "line", { x: f.x, y, w: 140, h: 6 }, "accent"));
      y += 30;

      if (subText && maxBottom - y > 120) {
        const subH = Math.min(maxBottom - y - 84, measureTextHeight(subText, { w: f.w, size: 34, lineHeight: 1.36, minH: 60, maxH: 220 }));
        els.push(
          textEl("subtitle", subText, { x: f.x, y, w: f.w, h: subH }, {
            size: 34,
            weight: 500,
            color: "contrast",
            lineHeight: 1.36,
          }),
        );
        y += subH + 28;
      }

      els.push(
        textEl("cta", ctaText, { x: f.x, y: Math.min(y, maxBottom - 56), w: f.w, h: 52 }, {
          variant: "pill",
          hug: true,
          fill: "accent",
          color: "contrast",
          size: 24,
          weight: 700,
          lineHeight: 1,
        }),
      );

      return { background: "background", texture: "paper", elements: [...els, ...chrome(ctx, "contrast")] };
    },
  },
  {
    id: "grande-numero",
    family: "jornal",
    label: "Grande Número / Dado",
    hint: "Estatística ou marco numérico gigante com leitura analítica",
    kinds: ["step", "cover", "quote", "free"],
    build: (c, ctx) => {
      const { f, H } = ctx;
      const chromeY = H - (ctx.aspect === "story" ? 206 : 88);
      const maxBottom = chromeY - 24;
      const stat = first(c.step, "01");
      const titleText = mainText(c) || "O dado que muda o argumento";
      const bodyText = supportText(c);

      const eyebrowH = c.eyebrow ? 44 : 0;
      const statH = 190;
      const titleH = measureTextHeight(titleText, { w: f.w, size: 58, font: "serif", lineHeight: 1.1, minH: 76, maxH: 220 });
      const bodyH = bodyText ? measureTextHeight(bodyText, { w: f.w - 64, size: 31, lineHeight: 1.38, minH: 88, maxH: 280 }) : 0;
      const totalH = (eyebrowH ? eyebrowH + 16 : 0) + statH + 18 + titleH + (bodyH ? 28 + bodyH + 44 : 0);
      let y = Math.min(opticalStartY(f, totalH, 0.44), Math.max(f.y, maxBottom - totalH));

      const els: CanvasElement[] = [];
      if (c.eyebrow) {
        els.push(
          textEl("eyebrow", c.eyebrow, { x: f.x, y, w: f.w, h: eyebrowH }, {
            size: 22,
            weight: 700,
            upper: true,
            color: "contrast",
            lineHeight: 1,
          }),
        );
        y += eyebrowH + 16;
      }

      els.push(
        textEl("step", stat, { x: f.x, y, w: f.w, h: statH }, {
          font: "serif",
          size: 168,
          weight: 800,
          color: "contrast",
          lineHeight: 0.95,
        }),
      );
      y += statH + 10;
      els.push(shapeEl("decor", "line", { x: f.x, y, w: f.w, h: 3 }, "accent"));
      y += 24;

      els.push(
        textEl("title", titleText, { x: f.x, y, w: f.w, h: titleH }, {
          font: "serif",
          size: 58,
          weight: 800,
          color: "contrast",
          lineHeight: 1.1,
        }),
      );
      y += titleH + 24;

      if (bodyText && maxBottom - y >= 84) {
        const cardH = Math.min(maxBottom - y, bodyH + 44);
        els.push(
          shapeEl("decor", "rect", { x: f.x, y, w: f.w, h: cardH }, "surface", {
            radius: 18,
            borderWidth: 2,
            borderColor: "accentSoft",
          }),
          textEl("body", bodyText, { x: f.x + 32, y: y + 22, w: f.w - 64, h: cardH - 44 }, {
            size: 31,
            weight: 500,
            color: "contrast",
            lineHeight: 1.38,
          }),
        );
      }

      return { background: "background", texture: "paper", elements: [...els, ...chrome(ctx, "contrast")] };
    },
  },
  {
    id: "linha-do-tempo",
    family: "jornal",
    label: "Linha do Tempo",
    hint: "Sequência cronológica ou passos conectados em eixo vertical",
    kinds: ["checklist", "step", "free"],
    build: (c, ctx) => {
      const { f, H } = ctx;
      const chromeY = H - (ctx.aspect === "story" ? 206 : 88);
      const maxBottom = chromeY - 24;
      const titleText = first(c.title, "Evolução do tema passo a passo");
      const rawSteps = (c.items ?? "")
        .split("\n")
        .map(s => s.trim())
        .filter(Boolean);
      const steps = (
        rawSteps.length >= 2
          ? rawSteps
          : [
              first(c.subtitle, "Contexto inicial e origem do problema"),
              first(c.body, "Virada histórica ou impacto contemporâneo"),
              first(c.note, "Como articular esse recorte na prova"),
            ]
      ).slice(0, 4);

      let y = f.y + 6;
      const els: CanvasElement[] = [];

      if (c.eyebrow) {
        els.push(
          textEl("eyebrow", c.eyebrow, { x: f.x, y, w: f.w, h: 42 }, {
            variant: "pill",
            hug: true,
            fill: "accent",
            color: "contrast",
            size: 20,
            weight: 700,
            upper: true,
            lineHeight: 1,
          }),
        );
        y += 58;
      }

      const titleH = measureTextHeight(titleText, { w: f.w, size: 58, font: "serif", lineHeight: 1.08, minH: 76, maxH: 200 });
      els.push(
        textEl("title", titleText, { x: f.x, y, w: f.w, h: titleH }, {
          font: "serif",
          size: 58,
          weight: 800,
          color: "contrast",
          lineHeight: 1.08,
        }),
      );
      y += titleH + 30;

      const count = steps.length;
      const gap = 18;
      const stepH = Math.min(185, Math.floor((maxBottom - y - gap * (count - 1)) / count));
      const axisX = f.x + 28;
      els.push(
        shapeEl("decor", "line", { x: axisX, y: y + 28, w: 4, h: Math.max(40, (stepH + gap) * (count - 1)) }, "accent", { opacity: 0.45 }),
      );

      steps.forEach((txt, idx) => {
        const sy = y + idx * (stepH + gap);
        els.push(
          shapeEl("decor", "circle", { x: axisX - 18, y: sy + 14, w: 40, h: 40 }, "accent"),
          textEl("decor", `${idx + 1}`, { x: axisX - 18, y: sy + 14, w: 40, h: 40 }, {
            size: 22,
            weight: 800,
            align: "center",
            color: "contrast",
            lineHeight: 1.8,
          }),
          shapeEl("decor", "rect", { x: f.x + 76, y: sy, w: f.w - 76, h: stepH }, "surface", {
            radius: 16,
            borderWidth: 2,
            borderColor: "accentSoft",
          }),
          textEl("items", txt, { x: f.x + 104, y: sy + 18, w: f.w - 132, h: stepH - 36 }, {
            part: idx,
            size: 29,
            weight: 600,
            color: "contrast",
            lineHeight: 1.3,
          }),
        );
      });

      return { background: "background", texture: "paper", elements: [...els, ...chrome(ctx, "contrast")] };
    },
  },
  {
    id: "ficha-obra",
    family: "jornal",
    label: "Ficha de Obra / Repertório",
    hint: "Cartão catalográfico com referência, citação comentada e aplicação prática",
    kinds: ["quote", "step", "cover", "free"],
    build: (c, ctx) => {
      const { f, H } = ctx;
      const chromeY = H - (ctx.aspect === "story" ? 206 : 88);
      const maxBottom = chromeY - 24;
      const label = first(c.eyebrow, "FICHA DE REPERTÓRIO");
      const titleText = first(c.title, c.author, "Obra ou conceito-chave");
      const quoteText = first(c.quote, c.body, "Escreva aqui a ideia central da referência com suas palavras.");
      const noteText = first(c.note, c.author && c.author !== titleText ? c.author : undefined);

      const cardY = f.y + 16;
      const cardH = Math.min(maxBottom - cardY, ctx.aspect === "story" ? 1120 : 920);
      const innerX = f.x + 42;
      const innerW = f.w - 84;
      let y = cardY + 38;

      const els: CanvasElement[] = [
        shapeEl("decor", "rect", { x: f.x, y: cardY, w: f.w, h: cardH }, "surface", {
          radius: 20,
          borderWidth: 2,
          borderColor: "primary",
          shadow: "soft",
        }),
        textEl("eyebrow", label, { x: innerX, y, w: innerW, h: 42 }, {
          variant: "pill",
          hug: true,
          fill: "accentSoft",
          color: "contrast",
          size: 20,
          weight: 700,
          upper: true,
          lineHeight: 1,
        }),
      ];
      y += 62;

      const titleH = measureTextHeight(titleText, { w: innerW, size: 58, font: "serif", lineHeight: 1.08, minH: 74, maxH: 200 });
      els.push(
        textEl("title", titleText, { x: innerX, y, w: innerW, h: titleH }, {
          font: "serif",
          size: 58,
          weight: 800,
          color: "contrast",
          lineHeight: 1.08,
        }),
      );
      y += titleH + 20;
      els.push(shapeEl("decor", "line", { x: innerX, y, w: innerW, h: 2 }, "accent", { opacity: 0.5 }));
      y += 26;

      const reserveNote = noteText ? 116 : 24;
      const quoteMaxH = Math.max(140, cardY + cardH - y - reserveNote);
      const quoteH = Math.min(quoteMaxH, measureTextHeight(quoteText, { w: innerW, size: 38, font: "serif", lineHeight: 1.32, minH: 100, maxH: quoteMaxH }));
      els.push(
        textEl("quote", quoteText, { x: innerX, y, w: innerW, h: quoteH }, {
          font: "serif",
          italic: true,
          size: 38,
          weight: 600,
          color: "contrast",
          lineHeight: 1.32,
        }),
      );

      if (noteText) {
        const noteY = cardY + cardH - 96;
        els.push(
          textEl("author", noteText, { x: innerX, y: noteY, w: innerW, h: 64 }, {
            size: 26,
            weight: 700,
            color: "contrast",
            lineHeight: 1.25,
          }),
        );
      }

      return { background: "background", texture: "lines", elements: [...els, ...chrome(ctx, "contrast")] };
    },
  },
  {
    id: "resumo-final",
    family: "jornal",
    label: "Fechamento Editorial",
    hint: "Moldura dupla de revista com resumo central e botão de ação",
    kinds: ["cta", "quote", "free", "cover"],
    build: (c, ctx) => {
      const { f, W, H } = ctx;
      const chromeY = H - (ctx.aspect === "story" ? 206 : 88);
      const maxBottom = chromeY - 28;
      const titleText = mainText(c) || "Salve para revisar antes da prova";
      const bodyText = first(c.body !== titleText ? c.body : undefined, c.subtitle, c.note);
      const ctaText = first(c.cta, "Salve e compartilhe →");

      const innerW = f.w - 84;
      const eyebrowH = c.eyebrow ? 46 : 0;
      const titleH = measureTextHeight(titleText, { w: innerW, size: 70, font: "serif", lineHeight: 1.06, minH: 92, maxH: 280 });
      const bodyH = bodyText ? measureTextHeight(bodyText, { w: innerW, size: 32, lineHeight: 1.38, minH: 60, maxH: 220 }) : 0;
      const ctaH = 66;
      const totalH = (eyebrowH ? eyebrowH + 22 : 0) + titleH + (bodyH ? 24 + bodyH : 0) + 34 + ctaH;
      const boxPad = 48;
      const boxH = Math.min(maxBottom - f.y, totalH + boxPad * 2);
      const boxY = Math.max(f.y, Math.round(f.y + (maxBottom - f.y - boxH) * 0.45));
      let y = boxY + Math.max(32, Math.round((boxH - totalH) / 2));

      const els: CanvasElement[] = [
        shapeEl("decor", "frame", { x: 40, y: 40, w: W - 80, h: H - 80 }, "primary", { radius: 18, opacity: 0.2 }),
        shapeEl("decor", "rect", { x: f.x, y: boxY, w: f.w, h: boxH }, "surface", {
          radius: 22,
          borderWidth: 2,
          borderColor: "primary",
          shadow: "soft",
        }),
      ];

      if (c.eyebrow) {
        els.push(
          textEl("eyebrow", c.eyebrow, { x: f.x + 42, y, w: innerW, h: eyebrowH }, {
            size: 22,
            weight: 700,
            upper: true,
            align: "center",
            color: "contrast",
            lineHeight: 1,
          }),
        );
        y += eyebrowH + 22;
      }

      els.push(
        textEl("title", titleText, { x: f.x + 42, y, w: innerW, h: titleH }, {
          font: "serif",
          size: 70,
          weight: 800,
          align: "center",
          color: "contrast",
          lineHeight: 1.06,
        }),
      );
      y += titleH;

      if (bodyText && y + 24 + bodyH + 34 + ctaH <= boxY + boxH - 16) {
        y += 24;
        els.push(
          textEl("body", bodyText, { x: f.x + 42, y, w: innerW, h: bodyH }, {
            size: 32,
            weight: 500,
            align: "center",
            color: "contrast",
            lineHeight: 1.38,
          }),
        );
        y += bodyH;
      }

      y = Math.min(y + 34, boxY + boxH - ctaH - 24);
      els.push(
        textEl("cta", ctaText, { x: f.x + 42, y, w: innerW, h: ctaH }, {
          variant: "pill",
          hug: true,
          fill: "accent",
          color: "contrast",
          size: 28,
          weight: 700,
          align: "center",
          lineHeight: 1,
        }),
      );

      return { background: "background", texture: "paper", elements: [...els, ...chrome(ctx, "contrast")] };
    },
  },
  ...letraLayouts(),
  ...rasgoLayouts(),
  ...meiaLayouts(),
  ...museuLayouts(),
  ...achadoLayouts(),
  ...teclaLayouts(),
  ...naturezaLayouts(),
  ...prazerLayouts(),
  ...precoLayouts(),
  ...diaLayouts(),
  ...vozLayouts(),
  ...figurinhaLayouts(),
  ...metaforaLayouts(),
  ...interfLayouts(),
  ...tracoLayouts(),
  ...entreLayouts(),
  ...ordemLayouts(),
  ...genteLayouts(),
  ...dentroLayouts(),
  ...ideiaLayouts(),
  ...muralLayouts(),
  ...respiroLayouts(),
  ...cenaLayouts(),
  ...revistaLayouts(),
  ...tiragemLayouts(),
  ...ensaioLayouts(),
  ...mesaLayouts(),
  ...costuraLayouts(),
  ...setentaLayouts(),
];

const LEGACY_LAYOUT_ALIASES: Record<string, string> = {
  bloco: "neobrutal",
};

export const layoutById = (id: string) => {
  const resolved = LEGACY_LAYOUT_ALIASES[id] ?? id;
  return LAYOUTS.find(l => l.id === resolved) ?? LAYOUTS[0]!;
};

/** Família do layout (sem cair no primeiro layout quando o id não existe). */
export function layoutFamilyOf(layoutId: string | undefined): StyleFamily | undefined {
  if (!layoutId) return undefined;
  const resolved = LEGACY_LAYOUT_ALIASES[layoutId] ?? layoutId;
  return LAYOUTS.find(l => l.id === resolved)?.family;
}

/** Famílias novas: desenham a própria tipografia e não seguem a fonte de título do tema da marca. */
const OWN_TYPE_FAMILIES = new Set<StyleFamily>(["meia", "museu", "achado", "tecla", "natureza", "prazer", "preco", "dia", "voz", "figura", "metafora", "interf", "traco", "entre", "ordem", "gente", "dentro", "ideia", "letra", "rasgo", "mural", "respiro", "cena", "revista", "tiragem", "ensaio", "mesa", "costura", "setenta", "colagem", "poster", "zine", "duo", "numerada", "rosa", "datilo"]);

/**
 * Fonte usada no render. Modelos antigos trocam o serifado por sans quando o tema da marca pede
 * títulos sem serifa; textos livres, fontes escolhidas pela pessoa e famílias novas ficam como estão.
 */
export function renderFont(el: Pick<CanvasTextEl, "font" | "role" | "fontPicked">, layoutId: string | undefined, displayFont?: string): CanvasFont {
  if (el.font !== "serif" || displayFont !== "sans") return el.font;
  if (el.role === "free" || el.fontPicked) return el.font;
  const family = layoutFamilyOf(layoutId);
  if (family && OWN_TYPE_FAMILIES.has(family)) return el.font;
  return "sans";
}

export const layoutsFor = (kind: SlideKind, family: StyleFamily | "all" = "all") => {
  const pool = family === "all" ? LAYOUTS : LAYOUTS.filter(l => l.family === family);
  const fit = pool.filter(l => l.kinds.includes(kind));
  return [...fit, ...pool.filter(l => !l.kinds.includes(kind))];
};

/* ---------------------------------------------------------------- slide ops */

/**
 * Os layouts têm medidas fixas pensadas para 1350 px de altura ou mais. No quadrado eles são montados
 * numa folha de 1350×1350 e reduzidos inteiros para 1080×1080, para nada se sobrepor.
 */
const SQUARE_SHEET = 1350;

function buildLayout(layout: LayoutDef, content: SlideContent, aspect: StudioAspect): LayoutResult {
  const { width: W, height: H } = CANVAS_SIZE[aspect];
  if (aspect !== "square") return layout.build(content, { aspect, W, H, f: contentFrame(aspect) });
  const side = SQUARE_SHEET - 192;
  const f = { x: 96, y: 104, w: side, h: SQUARE_SHEET - 104 - 124 };
  const built = layout.build(content, { aspect, W: SQUARE_SHEET, H: SQUARE_SHEET, f });
  return { ...built, elements: built.elements.map(el => scaleElement(el, W / SQUARE_SHEET)) };
}

/** Reduz ou aumenta um elemento inteiro (caixa, letra, traço e cantos), a partir do canto da página. */
export function scaleElement<T extends CanvasElement>(el: T, k: number): T {
  if (k === 1) return el;
  const px = (v: number) => Math.round(v * k);
  const next = { ...el, x: px(el.x), y: px(el.y), w: Math.max(1, px(el.w)), h: Math.max(1, px(el.h)) } as CanvasElement;
  if (next.type === "text") next.size = Math.max(8, px(next.size));
  if (next.type === "path") {
    next.strokeWidth = Math.max(next.strokeWidth ? 1 : 0, next.strokeWidth * k);
    if (next.edge) next.edge = { ...next.edge, width: next.edge.width * k };
  }
  if ("radius" in next && next.radius !== undefined) next.radius = px(next.radius);
  if ("borderWidth" in next && next.borderWidth) next.borderWidth = Math.max(1, next.borderWidth * k);
  if ("wave" in next && next.wave) next.wave = px(next.wave);
  if (next.type === "image" && next.horizon !== undefined) next.horizon = px(next.horizon);
  if (next.type === "text") {
    if (next.corner) next.corner = px(next.corner);
    if (next.boxPad) next.boxPad = px(next.boxPad);
  }
  if ("echo" in next && next.echo) next.echo = { ...next.echo, dx: px(next.echo.dx), dy: px(next.echo.dy) };
  return next as T;
}

/**
 * Leva um elemento livre para outro formato. A posição acompanha a altura da página; entrando ou
 * saindo do quadrado o elemento também muda de tamanho, como o resto do layout.
 */
function moveToAspect<T extends CanvasElement>(el: T, from: StudioAspect, to: StudioAspect): T {
  const next = placeInAspect(el, from, to);
  return next !== el && el.type === "image" && el.horizon !== undefined ? { ...next, horizon: carryHorizon({ ...el, horizon: el.horizon }, next) } : next;
}
function placeInAspect<T extends CanvasElement>(el: T, from: StudioAspect, to: StudioAspect): T {
  if (from === to) return el;
  const a = CANVAS_SIZE[from];
  const b = CANVAS_SIZE[to];
  const cy = ((el.y + el.h / 2) / a.height) * b.height;
  if ((from === "square") === (to === "square")) return { ...el, y: Math.round((el.y * b.height) / a.height) };
  const k = Math.min(to === "square" ? a.width / SQUARE_SHEET : SQUARE_SHEET / a.width, b.width / el.w, b.height / el.h);
  const sized = scaleElement(el, k);
  const cx = a.width / 2 + (el.x + el.w / 2 - a.width / 2) * k;
  return { ...sized, x: Math.round(cx - sized.w / 2), y: Math.round(cy - sized.h / 2) };
}

export function buildSlide(
  content: SlideContent,
  layoutId: string,
  aspect: StudioAspect,
  keep: CanvasElement[] = [],
  id = uid("slide"),
): CanvasSlide {
  const layout = layoutById(layoutId);
  const built = buildLayout(layout, content, aspect);
  return {
    id,
    layoutId: layout.id,
    background: built.background,
    texture: built.texture,
    content: { ...content },
    elements: [...applyTypeSet(built.elements, content.typeSet || FAMILY_TYPE_SET[layout.family]), ...keep],
  };
}

/** Troca a composição: reconstrói os elementos do layout a partir do conteúdo, mantém os livres e as edições. */
export function applyLayout(slide: CanvasSlide, layoutId: string, aspect: StudioAspect): CanvasSlide {
  return rebuildSlide(slide, { layoutId, fromAspect: aspect, toAspect: aspect });
}

/** Um layout diferente do atual, entre os que combinam com o tipo do slide (e família opcional). */
export function remixLayoutId(
  slide: CanvasSlide,
  rand: () => number = Math.random,
  avoid: string[] = [],
  family: StyleFamily | "all" = "all",
): string {
  const familyPool = family === "all" ? LAYOUTS : LAYOUTS.filter(l => l.family === family);
  const fit = familyPool.filter(l => l.kinds.includes(slide.content.kind) && l.id !== slide.layoutId && !avoid.includes(l.id));
  const fallback = familyPool.filter(l => l.id !== slide.layoutId && !avoid.includes(l.id));
  const pool = fit.length ? fit : fallback.length ? fallback : familyPool.filter(l => l.id !== slide.layoutId);
  return (pool[Math.floor(rand() * pool.length) % Math.max(1, pool.length)] ?? familyPool[0] ?? LAYOUTS[0]!).id;
}

/** O conteúdo volta a refletir os textos editados direto na arte. */
export function syncContent(slide: CanvasSlide): CanvasSlide {
  const content: SlideContent = { ...slide.content };
  const byRole = new Map<ContentKey, CanvasElement[]>();
  for (const el of slide.elements) {
    if (el.role === "chrome" || el.role === "decor" || el.role === "free") continue;
    const list = byRole.get(el.role) ?? [];
    list.push(el);
    byRole.set(el.role, list);
  }
  for (const [role, els] of byRole) {
    if (role === "image") {
      const img = els.find(e => e.type === "image") as CanvasImageEl | undefined;
      if (img) content.image = img.src;
      continue;
    }
    const texts = els.filter((e): e is CanvasTextEl => e.type === "text").sort((a, b) => (a.part ?? 0) - (b.part ?? 0));
    if (texts.length) content[role] = texts.map(t => t.text).join(texts.length > 1 ? (role === "items" ? "\n" : " ") : "");
  }
  return { ...slide, content };
}

/* ---------------------------------------------------------------- edições que sobrevivem à troca de layout */

/** Propriedades de estilo do texto que acompanham o elemento quando a página é remontada. */
export const TEXT_STYLE_KEYS = ["font", "color", "fill", "fillAlt", "rim", "rimFlat", "variant", "letterSpacing", "italic", "upper", "markColor", "weight", "bubbleSide", "bubbleTail", "fontPicked", "webFont", "webFontStyles", "arc", "spread", "echo", "ink", "warp", "warpAmount", "warpEdge", "warpLoose", "clay", "stagger", "lineRule", "corner", "boxPad", "wave", "dash", "oval", "justify", "plate", "platePad", "price", "struck", "slab", "glow", "glowColor", "frontLine", "columns", "sketch", "mix", "swash"] as const;
/** O que a foto leva para a nova moldura (o `src` vem de `content.image`). */
export const IMAGE_KEEP_KEYS = ["crop", "backgroundOriginalSrc", "focusX", "focusY", "zoom", "tone", "duoLight", "duoDark", "mask", "texture", "opacity", "cutline", "stampLevel", "echo"] as const;
const GEOMETRY_KEYS = ["x", "y", "w", "h", "rotation", "flipX", "flipY"] as const;

const isContentRole = (role: CanvasRole): role is ContentKey => role !== "chrome" && role !== "decor" && role !== "free";

function propsDiffer(a: CanvasElement, b: CanvasElement, keys: readonly string[]): boolean {
  const ra = a as unknown as Record<string, unknown>;
  const rb = b as unknown as Record<string, unknown>;
  // Estilo em objeto (mistura, letra desenhada) volta do arquivo como outra cópia: vale o conteúdo.
  return keys.some(k => (ra[k] ?? undefined) !== (rb[k] ?? undefined) && !(typeof ra[k] === "object" && JSON.stringify(ra[k]) === JSON.stringify(rb[k])));
}

/**
 * Marca como `edited` os elementos de conteúdo cujo estilo, posição ou foto mudou entre `prev` e `next`
 * (mesmo id). Mudança só de texto não conta: o texto já vai para `slide.content`.
 */
export function markEditedElements(prev: CanvasSlide, next: CanvasSlide): CanvasSlide {
  const before = new Map(prev.elements.map(e => [e.id, e]));
  let changed = false;
  const elements = next.elements.map(el => {
    if (el.edited || !isContentRole(el.role)) return el;
    const old = before.get(el.id);
    if (!old || old.type !== el.type) return el;
    if (el.type === "text" && old.type === "text" && el.text !== old.text) return el;
    const keys: readonly string[] =
      el.type === "text"
        ? [...TEXT_STYLE_KEYS, ...GEOMETRY_KEYS]
        : el.type === "image"
          ? ["src", ...IMAGE_KEEP_KEYS, ...GEOMETRY_KEYS]
          : GEOMETRY_KEYS;
    if (!propsDiffer(old, el, keys)) return el;
    changed = true;
    return { ...el, edited: true as const };
  });
  return changed ? { ...next, elements } : next;
}

const partOf = (el: CanvasElement) => el.part ?? 0;

/** Elemento equivalente (mesmo papel, tipo e parte; senão a primeira parte do papel). */
function counterpart<T extends CanvasElement>(pool: CanvasElement[], el: CanvasElement): T | undefined {
  const same = pool.filter(e => e.role === el.role && e.type === el.type);
  return (same.find(e => partOf(e) === partOf(el)) ?? same[0]) as T | undefined;
}

/** O que o usuário mudou em `edited` em relação ao elemento que o layout de origem criaria (`ref`). */
function editedProps(edited: CanvasElement, ref: CanvasElement | undefined, keys: readonly string[]): Record<string, unknown> | null {
  if (!ref) return null;
  const e = edited as unknown as Record<string, unknown>;
  const r = ref as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of keys) if ((e[k] ?? undefined) !== (r[k] ?? undefined)) out[k] = e[k];
  return out;
}

function withProps<T extends CanvasElement>(el: T, props: Record<string, unknown>): T {
  const next = { ...el } as Record<string, unknown>;
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined) delete next[k];
    else next[k] = v;
  }
  return next as T;
}

/** Leva as edições de estilo/foto de `source` (comparado com `reference`, a montagem original) para `built`. */
function carryEdits(built: CanvasElement[], source: CanvasElement[], reference: CanvasElement[]): CanvasElement[] {
  const edited = source.filter(e => e.edited && isContentRole(e.role));
  if (!edited.length) return built;
  return built.map(el => {
    if (!isContentRole(el.role)) return el;
    const candidates = edited.filter(e => e.role === el.role && e.type === el.type);
    if (!candidates.length) return el;
    const src = candidates.find(e => partOf(e) === partOf(el)) ?? candidates[0]!;
    const keys = el.type === "text" ? TEXT_STYLE_KEYS : el.type === "image" ? IMAGE_KEEP_KEYS : [];
    const props = editedProps(src, counterpart(reference, src), keys);
    if (!props) return el;
    return withProps({ ...el, edited: true as const }, props);
  });
}

function decorSignature(el: CanvasElement): string {
  const what = el.type === "shape" ? el.shape : el.type === "icon" ? el.iconId : el.type === "text" ? el.text : el.type;
  return `${el.role}|${el.type}|${what}`;
}

/**
 * Quais decorações (role `decor`/`chrome`) da montagem `reference` o usuário apagou da página `current`:
 * devolve, por assinatura, os índices de ocorrência que sumiram.
 */
function removedDecor(current: CanvasElement[], reference: CanvasElement[]): Map<string, Set<number>> {
  const isDecor = (e: CanvasElement) => e.role === "decor" || e.role === "chrome";
  const refBySig = new Map<string, CanvasElement[]>();
  for (const e of reference.filter(isDecor)) refBySig.set(decorSignature(e), [...(refBySig.get(decorSignature(e)) ?? []), e]);
  const curBySig = new Map<string, CanvasElement[]>();
  for (const e of current.filter(isDecor)) curBySig.set(decorSignature(e), [...(curBySig.get(decorSignature(e)) ?? []), e]);
  const out = new Map<string, Set<number>>();
  for (const [sig, refs] of refBySig) {
    const curs = curBySig.get(sig) ?? [];
    if (curs.length >= refs.length) continue;
    const free = new Set(refs.map((_, i) => i));
    for (const c of curs) {
      let best = -1;
      let bestD = Infinity;
      for (const i of free) {
        const r = refs[i]!;
        const d = Math.hypot(r.x + r.w / 2 - (c.x + c.w / 2), r.y + r.h / 2 - (c.y + c.h / 2));
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      if (best >= 0) free.delete(best);
    }
    out.set(sig, free);
  }
  return out;
}

export type RebuildOptions = {
  layoutId: string;
  fromAspect: StudioAspect;
  toAspect: StudioAspect;
  /** Conteúdo novo (ex.: reescrito pela IA). Sem ele, usa o texto que está na arte. */
  content?: SlideContent;
};

/**
 * Remonta a página num layout/formato, sem jogar fora o que o usuário fez:
 * - o texto vem de `slide.content` (sincronizado com a arte);
 * - estilos editados (fonte, cor, fundo, variante…) passam para o novo elemento do mesmo papel,
 *   na posição e tamanho do novo layout;
 * - a foto leva recorte, enquadramento, zoom e tratamento; se o novo layout não tem foto e a
 *   foto tinha sido trocada, ela fica na página como elemento livre;
 * - decorações apagadas continuam apagadas quando o layout é o mesmo (troca de formato);
 * - elementos livres ficam (reposicionados na proporção quando o formato muda).
 */
export function rebuildSlide(slide: CanvasSlide, opts: RebuildOptions): CanvasSlide {
  const synced = syncContent(slide);
  if (slide.layoutId === FREE_LAYOUT && opts.layoutId === FREE_LAYOUT) return rebuildFreeSlide(synced, opts);
  const content: SlideContent = { ...(opts.content ?? synced.content) };
  const sameLayout = layoutById(opts.layoutId).id === layoutById(slide.layoutId).id;
  const toPage = <T extends CanvasElement>(e: T): T => moveToAspect(e, opts.fromAspect, opts.toAspect);

  const needsReference = sameLayout || slide.elements.some(e => e.edited && isContentRole(e.role));
  const reference = needsReference ? buildSlide(synced.content, slide.layoutId, opts.fromAspect, [], slide.id).elements : [];

  const built = buildSlide(content, opts.layoutId, opts.toAspect, [], slide.id);
  let elements = carryEdits(built.elements, slide.elements, reference);

  if (sameLayout) {
    const removed = removedDecor(slide.elements, reference);
    if (removed.size) {
      const seen = new Map<string, number>();
      elements = elements.filter(e => {
        if (e.role !== "decor" && e.role !== "chrome") return true;
        const sig = decorSignature(e);
        const k = seen.get(sig) ?? 0;
        seen.set(sig, k + 1);
        return !removed.get(sig)?.has(k);
      });
    }
  }

  const keep = slide.elements.filter(e => e.role === "free").map(toPage);
  const behind: CanvasElement[] = [];
  const oldPhoto = slide.elements.find((e): e is CanvasImageEl => e.type === "image" && e.role === "image" && Boolean(e.edited) && Boolean(e.src));
  if (oldPhoto && !elements.some(e => e.type === "image" && e.role === "image")) {
    const { edited: _edited, part: _part, ...rest } = oldPhoto;
    void _edited;
    void _part;
    // Fica no fundo da pilha, para não cobrir os textos do layout novo.
    behind.push(toPage({ ...rest, role: "free" }));
    delete content.image;
  }

  return { ...built, content, elements: [...behind, ...elements, ...keep] };
}

/** Página sem modelo: desenhada do zero pela IA ou importada. */
export const FREE_LAYOUT = "free";

/** Sem modelo não há o que remontar: o desenho vai inteiro para o formato novo e só os textos trocam. */
function rebuildFreeSlide(slide: CanvasSlide, opts: RebuildOptions): CanvasSlide {
  const from = CANVAS_SIZE[opts.fromAspect];
  const to = CANVAS_SIZE[opts.toAspect];
  const native = slide.native ?? opts.fromAspect;
  const fit = (page: { height: number }) => Math.min(1, page.height / CANVAS_SIZE[native].height);
  const k = fit(to) / fit(from);
  const dx = Math.round((to.width - from.width * k) / 2);
  const dy = Math.round((to.height - from.height * k) / 2);
  const content: SlideContent = { ...slide.content, ...opts.content };
  const items = (content.items ?? "").split("\n");
  const elements = slide.elements.map((el): CanvasElement => {
    const cover = !el.rotation && el.x <= 2 && el.y <= 2 && el.x + el.w >= from.width - 2 && el.y + el.h >= from.height - 2;
    const sized = scaleElement(el, k);
    // O que foi posto na sobra de uma página mais alta não pode sumir na mais baixa.
    const y = sized.y + dy;
    const middle = y + sized.h / 2;
    const inside = middle >= 0 && middle <= to.height ? y : Math.max(0, Math.min(to.height - sized.h, y));
    const moved = opts.fromAspect === opts.toAspect ? el
      : cover ? { ...el, x: 0, y: 0, w: to.width, h: to.height }
      // Assinatura e numeração ficam no pé da página nova.
      : el.role === "chrome" ? { ...el, y: Math.round(to.height - (from.height - el.y)) }
      : { ...sized, x: sized.x + dx, y: inside };
    if (moved.type !== "text" || !opts.content || !isContentRole(moved.role)) return moved;
    const text = moved.role === "items" && moved.part !== undefined ? items[moved.part] : opts.content[moved.role];
    // Quebra em linhas é do desenho antigo: o texto novo volta a quebrar sozinho.
    if (!text || text === moved.text) return moved;
    return { ...moved, text, ...(moved.measured === "lines" && !text.includes("\n") ? { measured: undefined } : {}) };
  });
  return { ...slide, content, elements, ...(opts.fromAspect === opts.toAspect ? {} : { native }) };
}

/** Papéis cuja frase o layout fatia em linhas (as listas e parágrafos em linhas ficam de fora). */
export const SLICED_HEADLINE_ROLES: ReadonlyArray<ContentKey> = ["title", "quote"];

/** A manchete deste papel está dividida em várias caixas (uma por linha)? */
export function isSlicedHeadline(slide: CanvasSlide, role: CanvasRole): role is ContentKey {
  if (!SLICED_HEADLINE_ROLES.includes(role as ContentKey)) return false;
  const parts = slide.elements.filter(e => e.role === role && e.type === "text");
  return parts.length > 1 && parts.some(e => e.part !== undefined);
}

/**
 * Manchete fatiada (`part`): junta o texto das partes de `role` (ou usa `text`), quebra de novo pelas
 * regras do layout e troca só esses elementos. A primeira linha fica onde estava; ids e estilos
 * editados são mantidos. Devolve a mesma página se nada muda.
 */
export function resliceRole(slide: CanvasSlide, role: ContentKey, aspect: StudioAspect, text?: string): CanvasSlide {
  if (!isSlicedHeadline(slide, role)) return slide;
  const current = slide.elements.filter((e): e is CanvasTextEl => e.role === role && e.type === "text");
  const synced = syncContent(slide);
  const content: SlideContent = { ...synced.content };
  if (text !== undefined) content[role] = text;
  const rebuilt = buildSlide(content, slide.layoutId, aspect, [], slide.id).elements.filter(
    (e): e is CanvasTextEl => e.role === role && e.type === "text",
  );
  if (!rebuilt.length) return slide;
  const ordered = [...current].sort((a, b) => partOf(a) - partOf(b));
  if (rebuilt.length === ordered.length && rebuilt.every((e, i) => e.text === ordered[i]!.text)) {
    return text === undefined ? slide : { ...slide, content };
  }
  const reference = buildSlide(synced.content, slide.layoutId, aspect, [], slide.id).elements;
  const anchorNow = ordered[0]!;
  const anchorNew = rebuilt[0]!;
  const dx = anchorNow.x - anchorNew.x;
  const dy = anchorNow.y - anchorNew.y;
  const carried = carryEdits(rebuilt, slide.elements, reference) as CanvasTextEl[];
  const fresh: CanvasElement[] = carried.map((e, i) => ({
    ...e,
    id: ordered[i]?.id ?? e.id,
    x: e.x + dx,
    y: e.y + dy,
  }));
  const firstIdx = slide.elements.findIndex(e => e.role === role && e.type === "text");
  const rest = slide.elements.filter(e => !(e.role === role && e.type === "text"));
  const before = slide.elements.slice(0, firstIdx).filter(e => !(e.role === role && e.type === "text")).length;
  return { ...slide, content, elements: [...rest.slice(0, before), ...fresh, ...rest.slice(before)] };
}

/** Uma prancheta vazia de texto livre. */
export function blankSlide(aspect: StudioAspect, layoutId = "impacto"): CanvasSlide {
  return buildSlide({ kind: "free", title: "Escreva aqui" }, layoutId, aspect);
}

/** Cópia profunda com ids novos. */
export function cloneSlide(slide: CanvasSlide): CanvasSlide {
  return {
    ...structuredClone(slide),
    id: uid("slide"),
    elements: relinkTraces(slide.elements, slide.elements.map(e => ({ ...structuredClone(e), id: uid(e.type[0]) }))),
  };
}

/** Reposiciona todos os slides para outro formato, preservando os livres proporcionalmente. */
export function reflowCanvas(canvas: StudioCanvas, from: StudioAspect, to: StudioAspect): StudioCanvas {
  if (from === to) return canvas;
  return {
    ...canvas,
    slides: canvas.slides.map(s => rebuildSlide(s, { layoutId: s.layoutId, fromAspect: from, toAspect: to })),
  };
}

/* ---------------------------------------------------------------- roteiro ↔ canvas */

export function compiledToContent(s: CompiledSlide): SlideContent {
  switch (s.kind) {
    case "cover":
      return { kind: "cover", eyebrow: s.eyebrow, title: s.title, subtitle: s.subtitle, cta: s.cta, image: s.imageUrl };
    case "before_after":
      return { kind: "before_after", eyebrow: s.eyebrow, title: s.title, wrongLabel: s.wrongLabel, wrong: s.wrongText, rightLabel: s.rightLabel, right: s.rightText, note: s.note };
    case "step":
      return { kind: "step", step: s.stepNumber, eyebrow: s.eyebrow, title: s.title, body: s.body, note: s.tip };
    case "checklist":
      return { kind: "checklist", eyebrow: s.eyebrow, title: s.title, items: s.items.join("\n"), note: s.footerNote };
    case "quote":
      return { kind: "quote", eyebrow: s.eyebrow, quote: s.quote, author: s.author };
    case "image":
      return { kind: "image", eyebrow: s.eyebrow, title: s.title, body: s.caption, image: s.imageUrl };
    case "cta":
      return { kind: "cta", eyebrow: s.eyebrow, title: s.title, body: s.body, cta: s.buttonLabel };
    case "free":
      return {
        kind: "free",
        eyebrow: s.eyebrow,
        title: s.heading,
        body: s.paragraphs.map(p => (p.kind === "bullet" ? `• ${p.text}` : p.kind === "numbered" ? `– ${p.text}` : p.text)).join("\n") || undefined,
      };
  }
}

function cleanContent(c: SlideContent): SlideContent {
  const out: SlideContent = { kind: c.kind };
  for (const [k, v] of Object.entries(c)) {
    if (k !== "kind" && typeof v === "string" && v.trim()) out[k as ContentKey] = v.trim();
  }
  return out;
}

/** Junta objetos de nicho e fontes ao conteúdo; valores vazios não entram. */
export function withLook(content: SlideContent, look: SlideLook | undefined): SlideContent {
  const out: SlideContent = { ...content };
  if (look?.art) out.art = look.art;
  if (look?.typeSet) out.typeSet = look.typeSet;
  if (look?.photos) out.photos = look.photos;
  return out;
}

/** Objetos e fontes em uso no post (da primeira página que os tem), para remontar sem perdê-los. */
export function lookOf(canvas: StudioCanvas | null | undefined): SlideLook {
  const art = canvas?.slides.find(s => s.content.art)?.content.art;
  const typeSet = canvas?.slides.find(s => s.content.typeSet)?.content.typeSet;
  const photos = canvas?.slides.find(s => s.content.photos)?.content.photos;
  return { ...(art ? { art } : {}), ...(typeSet ? { typeSet } : {}), ...(photos ? { photos } : {}) };
}

/** Lê objetos e fontes vindos de fora, ficando só com ids que existem. */
export function readLook(raw: unknown): SlideLook {
  const v = (raw && typeof raw === "object" ? raw : {}) as { art?: unknown; typeSet?: unknown; photos?: unknown };
  const art = typeof v.art === "string" ? v.art.split(",").filter(id => nicheObjectById(id)).slice(0, 4).join(",") : "";
  const photos = typeof v.photos === "string" ? v.photos.split(",").filter(isExampleId).slice(0, 12).join(",") : "";
  return { ...(art ? { art } : {}), ...(typeof v.typeSet === "string" && typeSetById(v.typeSet) ? { typeSet: v.typeSet } : {}), ...(photos ? { photos } : {}) };
}

/** Troca objetos e/ou fontes do post inteiro, mantendo textos, fotos e edições. */
export function applyLookToCanvas(canvas: StudioCanvas, look: SlideLook, aspect: StudioAspect): StudioCanvas {
  return {
    ...canvas,
    slides: canvas.slides.map(raw => {
      const content = { ...syncContent(raw).content };
      if ("art" in look) content.art = look.art || undefined;
      if ("typeSet" in look) content.typeSet = look.typeSet || undefined;
      return rebuildSlide(raw, { layoutId: raw.layoutId, fromAspect: aspect, toAspect: aspect, content });
    }),
  };
}

/** O modelo de alguma página mostra objetos do nicho (`look.art`)? Sem eles, trocar objetos não muda nada na arte. */
export function canvasUsesObjects(canvas: StudioCanvas, aspect: StudioAspect): boolean {
  const drawn = (slide: CanvasSlide, art: string) => JSON.stringify(
    buildLayout(layoutById(slide.layoutId), { ...slide.content, art }, aspect).elements, (key, value) => (key === "id" || key === "groupId" ? undefined : value),
  );
  return canvas.slides.some(slide => drawn(slide, "camera") !== drawn(slide, "moedas"));
}

const IMAGE_REQUIRED_LAYOUTS = new Set(["foto-tarja", "foto-dividida", "foto-cheia", "split-vertical"]);

/**
 * Monta os slides a partir do roteiro, variando a composição dentro da família escolhida
 * (ou entre todas) e nunca repetindo o mesmo layout duas vezes seguidas.
 */
export function slidesFromCompiled(
  compiled: CompiledSlide[],
  aspect: StudioAspect,
  seed = 0,
  family: StyleFamily | "all" = "all",
  look: SlideLook = {},
): CanvasSlide[] {
  let prev = "";
  const usage = new Map<string, number>();
  const familyPool = family === "all" ? LAYOUTS : LAYOUTS.filter(l => l.family === family);

  // As cenas de uma história já vêm na ordem das páginas; as fotos de exemplo giram.
  const photos = [...ideaUrls(look.photos), ...sceneUrls(look.photos)];
  return compiled.map((s, i) => {
    const content = withLook(cleanContent(compiledToContent(s)), look);
    if (photos.length && !content.image) content.image = photos[i % photos.length];
    const needsImage = (id: string) => IMAGE_REQUIRED_LAYOUTS.has(id) && !content.image;
    const fitKind = familyPool.filter(l => l.kinds.includes(content.kind) && l.id !== prev);
    const fitNoImg = fitKind.filter(l => !needsImage(l.id));
    const famFallback = familyPool.filter(l => l.id !== prev && !needsImage(l.id));

    const pool = (fitNoImg.length ? fitNoImg : fitKind.length ? fitKind : famFallback.length ? famFallback : familyPool).slice();
    pool.sort((a, b) => (usage.get(a.id) ?? 0) - (usage.get(b.id) ?? 0));
    const least = pool.filter(l => (usage.get(l.id) ?? 0) === (usage.get(pool[0]!.id) ?? 0));
    const layout = least[(seed + i) % least.length] ?? familyPool[0] ?? LAYOUTS[0]!;
    prev = layout.id;
    usage.set(layout.id, (usage.get(layout.id) ?? 0) + 1);
    return buildSlide(content, layout.id, aspect);
  });
}

/** Reconstrói todos os slides de um canvas já existente aplicando uma família gráfica coesa. */
export function applyFamilyToCanvas(
  canvas: StudioCanvas,
  family: StyleFamily,
  aspect: StudioAspect,
  seed = 0,
): StudioCanvas {
  let prev = "";
  const usage = new Map<string, number>();
  const familyPool = LAYOUTS.filter(l => l.family === family);

  const nextSlides = canvas.slides.map((raw, i) => {
    const content = syncContent(raw).content;
    const needsImage = (id: string) => IMAGE_REQUIRED_LAYOUTS.has(id) && !content.image;
    const fitKind = familyPool.filter(l => l.kinds.includes(content.kind) && l.id !== prev);
    const fitNoImg = fitKind.filter(l => !needsImage(l.id));
    const famFallback = familyPool.filter(l => l.id !== prev && !needsImage(l.id));

    const pool = (fitNoImg.length ? fitNoImg : fitKind.length ? fitKind : famFallback.length ? famFallback : familyPool).slice();
    pool.sort((a, b) => (usage.get(a.id) ?? 0) - (usage.get(b.id) ?? 0));
    const least = pool.filter(l => (usage.get(l.id) ?? 0) === (usage.get(pool[0]!.id) ?? 0));
    const layout = least[(seed + i) % least.length] ?? familyPool[0]!;
    prev = layout.id;
    usage.set(layout.id, (usage.get(layout.id) ?? 0) + 1);
    return rebuildSlide(raw, { layoutId: layout.id, fromAspect: aspect, toAspect: aspect });
  });

  return { ...canvas, slides: nextSlides };
}

const inline = (text: string) => [{ type: "text", text, styles: {} }];

/** Atualiza o roteiro (BlockNote) com o que está nos slides. */
export function blocksFromCanvas(canvas: StudioCanvas): StudioBlockJson[] {
  const blocks: StudioBlockJson[] = [];
  for (const raw of canvas.slides) {
    const c = syncContent(raw).content;
    switch (c.kind) {
      case "cover":
        blocks.push({ type: "socialCover", props: { eyebrow: c.eyebrow ?? "", title: c.title ?? "", subtitle: c.subtitle ?? "", cta: c.cta ?? "", imageUrl: c.image ?? "", imageOverlay: 0.78 } });
        break;
      case "before_after":
        blocks.push({ type: "socialBeforeAfter", props: { eyebrow: c.eyebrow ?? "", title: c.title ?? "", wrongLabel: c.wrongLabel ?? "Antes", wrongText: c.wrong ?? "", rightLabel: c.rightLabel ?? "Depois", rightText: c.right ?? "", note: c.note ?? "" } });
        break;
      case "step":
        blocks.push({ type: "socialStep", props: { stepNumber: c.step ?? "01", eyebrow: c.eyebrow ?? "", title: c.title ?? "", body: c.body ?? "", tip: c.note ?? "" } });
        break;
      case "checklist":
        blocks.push({ type: "socialChecklist", props: { eyebrow: c.eyebrow ?? "", title: c.title ?? "", itemsJson: JSON.stringify((c.items ?? "").split("\n").map(s => s.trim()).filter(Boolean)), footerNote: c.note ?? "" } });
        break;
      case "quote":
        blocks.push({ type: "socialQuote", props: { eyebrow: c.eyebrow ?? "", quote: c.quote ?? c.title ?? "", author: c.author ?? "" } });
        break;
      case "image":
        blocks.push({ type: "socialImage", props: { eyebrow: c.eyebrow ?? "", title: c.title ?? "", caption: c.body ?? "", imageUrl: c.image ?? "", imageOverlay: 0.45 } });
        break;
      case "cta":
        blocks.push({ type: "socialCta", props: { eyebrow: c.eyebrow ?? "", title: c.title ?? "", body: c.body ?? "", buttonLabel: c.cta ?? "" } });
        break;
      default: {
        const heading = first(c.title, c.quote);
        if (heading) blocks.push({ type: "heading", props: { level: 2 }, content: inline(heading) });
        for (const line of first(c.body, c.items, c.subtitle).split("\n").map(l => l.trim()).filter(Boolean)) {
          const bullet = /^[•\-–]\s*/.test(line);
          blocks.push({ type: bullet ? "bulletListItem" : "paragraph", content: inline(line.replace(/^[•\-–]\s*/, "")) });
        }
        blocks.push({ type: "slideBreak", props: {} });
      }
    }
  }
  return blocks;
}

export function canvasFromCompiled(
  compiled: CompiledSlide[],
  aspect: StudioAspect,
  paletteId = DEFAULT_PALETTE_ID,
  seed = 0,
  family: StyleFamily | "all" = "all",
  layouts?: ReadonlyArray<string | undefined>,
  look?: SlideLook,
): StudioCanvas {
  const slides = slidesFromCompiled(compiled, aspect, seed, family, look).map((slide, i) => {
    const pinned = layouts?.[i];
    return pinned && LAYOUTS.some(l => l.id === pinned) ? buildSlide(slide.content, pinned, aspect, [], slide.id) : slide;
  });
  return { version: 1, paletteId, slides };
}

/** Lê com tolerância o que veio do banco. */
export function readCanvas(value: unknown): StudioCanvas | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Partial<StudioCanvas>;
  if (v.version !== 1 || !Array.isArray(v.slides)) return null;
  return {
    version: 1,
    paletteId: typeof v.paletteId === "string" ? v.paletteId : DEFAULT_PALETTE_ID,
    slides: v.slides.filter(s => s && Array.isArray(s.elements) && s.content && typeof s.content.kind === "string"),
  };
}

/* ---------------------------------------------------------------- texto */

export type TextRun = { text: string; mark?: boolean; bold?: boolean; italic?: boolean; font?: CanvasFont; color?: CanvasColor };

/** Fontes aceitas em `{fonte|trecho}`. */
export const CANVAS_FONTS: readonly CanvasFont[] = ["serif", "sans", "display", "hand", "condensed", "mono", "script"];
/** Tokens de cor aceitos em `{cor|trecho}` (além de hex `#rgb`/`#rrggbb`). */
const MARK_COLOR_TOKENS = new Set([
  "background", "surface", "primary", "accent", "accentSoft", "muted", "wrong", "right", "white", "black", "note", "contrast",
]);

/** Lê a chave de `{chave|trecho}`: fonte, cor da paleta ou hex. `null` = não é marca (fica literal). */
export function styleMarkKey(key: string): { font: CanvasFont } | { color: CanvasColor } | null {
  const k = key.trim();
  if ((CANVAS_FONTS as readonly string[]).includes(k)) return { font: k as CanvasFont };
  if (MARK_COLOR_TOKENS.has(k)) return { color: k as CanvasColor };
  if (/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(k)) return { color: k.toLowerCase() as CanvasColor };
  return null;
}

/**
 * Marcas de texto: `==grifo==` vira marca-texto, `*negrito*` vira negrito e `_itálico_` vira itálico.
 * O `_` só conta fora de palavras (`texto_em_ciclo` continua igual).
 * `{script|palavra}` troca a fonte do trecho e `{accent|palavra}` / `{#c0392b|palavra}` troca a cor.
 * Chaves sem `|`, ou com uma chave desconhecida, continuam texto comum.
 */
const MARKS_RE = /\{([^{}|\n]{1,24})\|([^{}\n]+)\}|==([^=]+)==|\*([^*\n]+)\*|(?<![\p{L}\p{N}_])_([^_\n]+)_(?![\p{L}\p{N}_])/gu;

export function parseMarks(text: string): TextRun[] {
  return parseMarkedText(text, 0);
}

/** Intervalos, incluindo delimitadores, dos trechos que o parser lê como negrito. */
export function boldMarkRanges(text: string): Array<{ start: number; end: number }> {
  const ranges: Array<{ start: number; end: number }> = [];
  parseMarkedText(text, 0, ranges);
  return ranges;
}

function parseMarkedText(text: string, offset: number, boldRanges?: Array<{ start: number; end: number }>): TextRun[] {
  const runs: TextRun[] = [];
  const re = new RegExp(MARKS_RE.source, MARKS_RE.flags);
  let last = 0;
  let pending = "";
  const flush = () => {
    if (pending) runs.push({ text: pending });
    pending = "";
  };
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    pending += text.slice(last, m.index);
    last = m.index + m[0].length;
    if (m[1] !== undefined) {
      const style = styleMarkKey(m[1]);
      if (!style) {
        // Chave desconhecida: a abertura `{` fica literal e o resto continua sendo lido.
        pending += "{";
        last = m.index + 1;
        re.lastIndex = last;
        continue;
      }
      flush();
      const innerOffset = offset + m.index + m[1].length + 2;
      for (const inner of parseMarkedText(m[2]!, innerOffset, boldRanges)) runs.push({ ...inner, ...style });
      continue;
    }
    flush();
    if (m[3] !== undefined) runs.push({ text: m[3], mark: true });
    else if (m[4] !== undefined) {
      runs.push({ text: m[4], bold: true });
      boldRanges?.push({ start: offset + m.index, end: offset + last });
    }
    else runs.push({ text: m[5]!, italic: true });
  }
  pending += text.slice(last);
  flush();
  return runs;
}

export const stripMarks = (text: string) => parseMarks(text).map(r => r.text).join("");

const STYLE_MARK_RE = /\{([^{}|\n]{1,24})\|([^{}\n]+)\}/g;
const markKind = (key: string): "font" | "color" | null => {
  const st = styleMarkKey(key);
  return !st ? null : "font" in st ? "font" : "color";
};

/**
 * Aplica (ou tira) uma marca `{chave|trecho}` no trecho selecionado, como o botão de grifo.
 * - Com seleção: embrulha o trecho; se ele já tem marca do mesmo tipo, troca a chave
 *   (ou tira, quando é a mesma chave). `key: null` tira a marca do tipo.
 * - Sem seleção: com marcas do tipo no texto, a mesma chave as tira e outra chave as troca;
 *   sem marcas, embrulha a última palavra.
 */
export function applyStyleMark(
  text: string,
  range: { start: number; end: number } | null,
  key: string | null,
  kind: "font" | "color",
): string {
  if (key !== null && markKind(key) !== kind) return text;
  const rewrap = (k: string, inner: string) => (key === null || key === k ? inner : `{${key}|${inner}}`);

  if (range && range.end > range.start) {
    let start = range.start;
    let end = range.end;
    // Seleção só da palavra dentro de `{chave|palavra}`: conta a marca inteira.
    const open = /\{([^{}|\n]{1,24})\|$/.exec(text.slice(0, start));
    if (open && text[end] === "}" && markKind(open[1]!) === kind) {
      start -= open[0].length;
      end += 1;
    }
    const before = text.slice(0, start);
    let mid = text.slice(start, end);
    const after = text.slice(end);
    const whole = /^\{([^{}|\n]{1,24})\|([^{}\n]+)\}$/.exec(mid);
    if (whole && markKind(whole[1]!) === kind) return `${before}${rewrap(whole[1]!, whole[2]!)}${after}`;
    if (key === null) {
      return `${before}${mid.replace(STYLE_MARK_RE, (all, k: string, inner: string) => (markKind(k) === kind ? inner : all))}${after}`;
    }
    const lead = mid.match(/^\s*/)![0];
    const trail = mid.match(/\s*$/)![0];
    mid = mid.trim();
    return mid ? `${before}${lead}{${key}|${mid}}${trail}${after}` : text;
  }

  let found = false;
  const replaced = text.replace(STYLE_MARK_RE, (all, k: string, inner: string) => {
    if (markKind(k) !== kind) return all;
    found = true;
    return rewrap(k, inner);
  });
  if (found || key === null) return replaced;
  return text.replace(/(\S+?)([.!?…:,;)]*)(\s*)$/, `{${key}|$1}$2$3`);
}

/** Texto de um balão de mensagem pronto (variante "bubble"), para modelos de conversa e presets. */
export function bubbleText(
  role: CanvasRole,
  text: string,
  box: Frame,
  opts: { side?: "left" | "right"; tail?: boolean } & TextOpts = {},
): CanvasTextEl {
  const { side = "left", tail = true, ...rest } = opts;
  const mine = side === "right";
  return textEl(role, text, box, {
    variant: "bubble",
    bubbleSide: side,
    bubbleTail: tail,
    fill: mine ? "accent" : "surface",
    color: "contrast",
    size: 34,
    weight: 500,
    lineHeight: 1.3,
    align: "left",
    shadow: "soft",
    ...rest,
  });
}

export function fillPlaceholders(text: string, vars: { handle: string; index: number; total: number }): string {
  const pageNum = String(vars.index + 1).padStart(2, "0");
  const totalNum = String(vars.total).padStart(2, "0");
  const counterLabel =
    vars.total > 1
      ? vars.index + 1 < vars.total
        ? `${pageNum}/${totalNum} →`
        : `${pageNum}/${totalNum} ✓`
      : "";
  return text.replace(/\{\{handle\}\}/g, vars.handle).replace(/\{\{counter\}\}/g, counterLabel);
}

/* ---------------------------------------------------------------- elementos livres */

export type ElementPreset = {
  id: string; label: string; make: (aspect: StudioAspect) => CanvasElement;
  /** Peça feita de várias partes, num grupo. `make` devolve só a primeira. */
  all?: (aspect: StudioAspect) => CanvasElement[];
};

const centerBox = (aspect: StudioAspect, w: number, h: number): Frame => {
  const { width, height } = CANVAS_SIZE[aspect];
  return { x: (width - w) / 2, y: (height - h) / 2, w, h };
};

/** Ilustração em partes, no meio da página. */
const illoPreset = (id: IlloId): ElementPreset => {
  const { tall, label } = ILLOS[id], w = Math.min(560, 620 / tall);
  const all = (a: StudioAspect) => illoElements(id, centerBox(a, w, w * tall), { role: "free" });
  return { id: `ilustra-${id}`, label, make: a => all(a)[0]!, all };
};

/** Objeto da Metáfora já com a frase no lugar. */
const propPreset = (id: PropSet, label: string): ElementPreset => {
  const all = (a: StudioAspect) => propSet(id, CANVAS_SIZE[a].width, CANVAS_SIZE[a].height);
  return { id: `metafora-${id}`, label, make: a => all(a)[0]!, all };
};

/** Peças do Figurinha: desenho e texto num grupo, cada parte editável. */
const stickerPreset = (id: StickerSet, label: string): ElementPreset => {
  const all = (a: StudioAspect) => stickerSet(id, CANVAS_SIZE[a].width, CANVAS_SIZE[a].height);
  return { id: `figurinha-${id}`, label, make: a => all(a)[0]!, all };
};

/** Quatro pessoas soltas, que mudam de tamanho quando andam pela página. */
function museumCrowd(a: StudioAspect): CanvasElement[] {
  const { width: W, height: H } = CANVAS_SIZE[a], horizon = Math.round(H * 0.55), foot = Math.round(H * 0.86);
  return ([[4, 0.24, 0.9], [8, 0.42, 1], [3, 0.62, 0.94], [7, 0.8, 1.06]] as const).map(([id, x, k]) => {
    const y = Math.round(horizon + (foot - horizon) * k);
    return { ...visitor(id, W * x, y, (y - horizon) * 0.6, horizon), role: "free" as const };
  });
}
/** Pedestal, objeto e cordão, em um grupo. */
function museumPiece(a: StudioAspect): CanvasElement[] {
  const b = centerBox(a, 620, 700), group = uid("g"), img = (id: string, x: number, y: number, w: number, tall: number) => imageEl("free", `/studio-resources/museu/${id}.webp`, { x: b.x + x, y: b.y + y, w, h: w * tall }, { fit: "contain" });
  return [img("pedestal", 20, 500, 580, 0.28), shapeEl("free", "object-photo", { x: b.x + 70, y: b.y + 80, w: 470, h: 470 }, "accent", { glyph: "camera" }), img("cordao", 0, 545, 620, 0.25)].map(el => ({ ...el, groupId: group }));
}
/** Etiqueta de parede: número, nome da peça e descrição. */
function museumLabel(a: StudioAspect): CanvasElement[] {
  const b = centerBox(a, 460, 340), group = uid("g"), t = (text: string, y: number, h: number, size: number, weight: number, color: CanvasColor) => textEl("free", text, { x: b.x + 34, y: b.y + y, w: 392, h }, { size, weight, lineHeight: 1.28, letterSpacing: -0.01, color });
  return [
    shapeEl("free", "rect", b, "#FFFFFF", { radius: 3, shadow: "note" }), t("Peça 1", 30, 36, 26, 700, "#B4231F"),
    t("Nome da peça", 72, 52, 38, 700, "#17171A"), t("O que ela conta sobre o seu trabalho, em até três linhas.", 134, 170, 34, 400, "#17171A"),
  ].map(el => ({ ...el, groupId: group }));
}
/** Peças do Dia Bom: cada parte é um elemento solto dentro do grupo. */
const handleBand = (a: StudioAspect): CanvasElement[] => {
  const { width: w, height: h } = CANVAS_SIZE[a], y = h - 96, groupId = "g-faixa-arroba";
  return [
    { ...shapeEl("free", "rect", { x: 0, y, w, h: 96 }, "accentSoft", { radius: 0 }), groupId },
    ...[0, 1, 2].map(i => ({ ...textEl("free", "{{handle}}", { x: Math.round(w * (0.19 + 0.31 * i)) - 150, y: y + 30, w: 300, h: 36 }, { size: 25, weight: i === 1 ? 700 : 400, align: "center", lineHeight: 1.3, letterSpacing: -0.02, color: "primary" }), groupId })),
  ];
};
const scriptOverBlock = (a: StudioAspect): CanvasElement[] => {
  const { width: w, height: h } = CANVAS_SIZE[a], x = (w - 860) / 2, y = Math.round(h * 0.34), groupId = "g-cursiva-bloco";
  return [
    { ...textEl("free", "ABERTO", { x, y: y + 90, w: 860, h: 300 }, { font: "condensed", size: 280, weight: 400, align: "center", lineHeight: 1, upper: true, color: "contrast" }), webFont: "Anton", webFontStyles: "400", groupId },
    { ...textEl("free", "Hoje está", { x: x + 20, y, w: 640, h: 170 }, { font: "hand", size: 120, weight: 400, align: "center", lineHeight: 1.3, color: "accent" }), webFont: "Pacifico", webFontStyles: "400", rotation: -5, groupId },
  ];
};

/** Peças do Meia Voz: a frase em duas letras, a frase no vazio de uma escada e a foto deitada com o menu em cima. */
const twoVoices = (a: StudioAspect): CanvasElement[] => softHeadline("fale menos e diga *melhor*", { ...centerBox(a, 800, 300) }, uid("g"));
const stairPhrase = (a: StudioAspect): CanvasElement[] => {
  const w = 600, h = Math.round((w * 16) / 9), b = centerBox(a, w, h), groupId = uid("g");
  return [
    { ...shapeEl("free", "circle", { x: b.x + w * 0.16, y: b.y + h * 0.31, w: Math.round(w * 0.68), h: Math.round(w * 0.68) }, "accent"), groupId },
    { ...imageEl("free", "/studio-resources/vaos/escada.webp", b, { fit: "contain", tone: "tint", duoDark: "accent" }), groupId },
    ...softHeadline("abra um *vão*", { x: Math.round(b.x + w * 0.26), y: Math.round(b.y + h * 0.43), w: Math.round(w * 0.48), h: 180 }, groupId, true),
  ];
};
const lyingPhoto = (a: StudioAspect): CanvasElement[] => {
  const b = centerBox(a, 820, 520), groupId = uid("g");
  return [{ ...imageEl("free", "", b, { radius: 84, turn: 90, tone: "tint", duoDark: "accent" }), groupId }, { ...shapeEl("free", "menu-bar", { x: b.x + 60, y: b.y - 34, w: 500, h: 70 }, "primary", { glyph: "Cortar/Copiar/Girar" }), groupId }];
};

export const ELEMENT_PRESETS: ElementPreset[] = [
  { id: "frase-duas-vozes", label: "Linha fina e palavra enorme", make: a => twoVoices(a)[1]!, all: twoVoices },
  { id: "frase-vao", label: "Frase no vão da escada", make: a => stairPhrase(a)[1]!, all: stairPhrase },
  { id: "foto-deitada", label: "Foto deitada", make: a => lyingPhoto(a)[0]!, all: lyingPhoto },
  { id: "foto-um-tom", label: "Foto em um tom só", make: a => imageEl("free", "", centerBox(a, 620, 720), { radius: 60, tone: "tint", duoDark: "accent" }) },
  { id: "fio-arco", label: "Fio em arco", make: a => shapeEl("free", "frame", centerBox(a, 520, 760), "accent", { arch: true, radius: 14, borderWidth: 4, single: true, opacity: 1 }) },
  { id: "publico-museu", label: "Público da sala", make: a => museumCrowd(a)[0]!, all: museumCrowd },
  { id: "peca-pedestal", label: "Peça no pedestal", make: a => museumPiece(a)[0]!, all: museumPiece },
  { id: "etiqueta-museu", label: "Etiqueta de museu", make: a => museumLabel(a)[0]!, all: museumLabel },
  { id: "faixa-arroba", label: "Faixa com o seu @", make: a => handleBand(a)[0]!, all: handleBand },
  { id: "cursiva-bloco", label: "Cursiva sobre palavra grande", make: a => scriptOverBlock(a)[0]!, all: scriptOverBlock },
  { id: "texto-colunas", label: "Texto em colunas", make: a => ({ ...textEl("free", "Escreva aqui um texto mais longo. Ele se divide sozinho em duas colunas, e você escolhe quantas quer no painel do texto.", centerBox(a, 840, 260), { size: 38, weight: 500, lineHeight: 1.3, color: "contrast" }), columns: 2 }) },
  { id: "texto-contorno", label: "Texto que anda num traço", make: a => ({ ...textEl("free", "escreva aqui e arraste os pontos", centerBox(a, 820, 320), { font: "hand", size: 84, weight: 400, align: "center", lineHeight: 1, color: "contrast" }), follow: strokesD([[{ x: 20, y: 760 }, { x: 260, y: 300 }, { x: 500, y: 420 }, { x: 740, y: 680 }, { x: 980, y: 240 }]]), spread: true }) },
  { id: "letra-neon", label: "Letra neon", make: a => ({ ...textEl("free", "ACESO", centerBox(a, 760, 230), { font: "hand", size: 180, weight: 400, align: "center", lineHeight: 1.2, color: "accent" }), webFont: "Permanent Marker", webFontStyles: "400", glow: 60 }) },
  { id: "letra-fachada", label: "Letra de fachada", make: a => ({ ...textEl("free", "abrimos hoje", centerBox(a, 820, 360), { font: "display", size: 120, weight: 400, upper: true, align: "center", lineHeight: 1, color: "background" }), webFont: "Protest Strike", webFontStyles: "400", warp: "fuga", warpAmount: 52, warpEdge: 0, plate: "primary", platePad: 40 }) },
  { id: "preco", label: "Preço", make: a => ({ ...textEl("free", "R$ 59,90", centerBox(a, 700, 260), { size: 240, weight: 800, align: "center", lineHeight: 1, letterSpacing: -0.05, color: "primary" }), price: true }) },
  { id: "preco-riscado", label: "Preço antigo riscado", make: a => ({ ...textEl("free", "De R$ 89,90", centerBox(a, 420, 84), { size: 48, weight: 700, align: "center", variant: "pill", fill: "primary", color: "background", lineHeight: 1 }), struck: true }) },
  { id: "etiqueta-grossa", label: "Etiqueta com espessura", make: a => ({ ...textEl("free", "Só até sábado", centerBox(a, 460, 92), { size: 50, weight: 700, align: "center", variant: "pill", fill: "accentSoft", color: "primary", lineHeight: 1 }), borderWidth: 6, borderColor: "primary", slab: 12, rotation: -3 }) },
  { id: "letra-massinha", label: "Letra de massinha", make: a => ({ ...textEl("free", "bom demais", centerBox(a, 820, 460), { font: "display", size: 150, weight: 400, upper: true, align: "center", lineHeight: 1, color: "accent" }), webFont: "Caprasimo", webFontStyles: "400", warp: "reto", warpAmount: 0, warpEdge: 0, clay: 62 }) },
  { id: "frase-solta", label: "Frase em linhas soltas", make: a => ({ ...textEl("free", "cansaço\nnão é\nmedalha", centerBox(a, 860, 420), { font: "condensed", size: 122, weight: 400, upper: true, lineHeight: 1.06, letterSpacing: -0.01, color: "primary" }), webFont: "Bowlby One", webFontStyles: "400", measured: "lines", stagger: 62 }) },
  { id: "frase-fio", label: "Frase com fio embaixo", make: a => ({ ...textEl("free", "apague\nantes do fim", centerBox(a, 820, 300), { font: "condensed", size: 112, weight: 400, upper: true, align: "center", lineHeight: 1.24, letterSpacing: -0.01, color: "primary" }), webFont: "Bowlby One", webFontStyles: "400", measured: "lines", lineRule: 5, rotation: -2 }) },
  { id: "tarja-tracejada", label: "Tarja tracejada", make: a => ({ ...textEl("free", "de novo, *até lembrarem*", centerBox(a, 640, 112), { variant: "card", fill: "primary", size: 52, weight: 300, align: "center", lineHeight: 1.15, letterSpacing: -0.03, color: "contrast" }), corner: 0, boxPad: 26, borderWidth: 3, borderColor: "accent", dash: "edge", rotation: -2 }) },
  { id: "adesivo-oval", label: "Adesivo oval costurado", make: a => ({ ...textEl("free", "repete", centerBox(a, 360, 140), { variant: "card", fill: "white", font: "display", size: 66, weight: 800, align: "center", lineHeight: 1.1, letterSpacing: -0.02, color: "contrast" }), webFont: "Gabarito", webFontStyles: "800", measured: true, oval: true, boxPad: 0, borderWidth: 3, borderColor: "contrast", dash: "inside", rotation: -6 }) },
  { id: "cartao-ondulado", label: "Cartão ondulado", make: a => ({ ...textEl("free", "O texto fica alinhado dos dois lados, e a *borda ondula* em volta. Mude o tamanho da onda no painel.", centerBox(a, 760, 480), { variant: "card", fill: "white", size: 48, weight: 300, lineHeight: 1.26, letterSpacing: -0.02, color: "contrast" }), corner: 0, boxPad: 84, wave: 54, justify: true }) },
  { id: "oval-ondulado", label: "Oval ondulado", make: a => shapeEl("decor", "circle", centerBox(a, 460, 320), "accent", { wave: 44, oval: true }) },
  { id: "folhas-pilha", label: "Folhas empilhadas", make: a => ({ ...textEl("free", "O mesmo recado, em uma *pilha de folhas*. Escreva uma vez e todas mudam juntas.", centerBox(a, 620, 420), { variant: "card", fill: "white", size: 46, weight: 400, lineHeight: 1.3, letterSpacing: -0.02, color: "contrast" }), shadow: "soft", corner: 0, boxPad: 52, rotation: -3, echo: { n: 2, dx: 26, dy: -40, turn: 7 } }) },
  { id: "letra-abraco", label: "Letra que abraça", make: a => ({ ...textEl("free", "ABRAÇO", centerBox(a, 860, 420), { font: "display", size: 180, weight: 400, align: "center", lineHeight: 1, color: "contrast" }), webFont: "Chango", webFontStyles: "400", warp: "abraco", warpAmount: 72, warpEdge: 0 }) },
  { id: "letra-adesivo", label: "Letra de adesivo", make: a => ({ ...textEl("free", "cola aqui", centerBox(a, 820, 220), { variant: "contour", font: "display", fill: "surface", color: "primary", size: 150, weight: 400, align: "center", lineHeight: 1.2 }), webFont: "Chango", webFontStyles: "400", rim: 7.5, rimFlat: true }) },
  stickerPreset("giro", "Carinha com texto girando"),
  stickerPreset("icones", "Ícones do feed"),
  stickerPreset("papel", "Recado em papel com carinha"),
  stickerPreset("certo", "Selo de certo"),
  propPreset("outdoor", "Outdoor com frase"),
  propPreset("monitor", "Tela com busca"),
  propPreset("maquina", "Folha na máquina de escrever"),
  propPreset("pastas", "Pastas com abas"),
  ...PEOPLE.map(({ id, label, look }): ElementPreset => {
    const all = (a: StudioAspect) => drawCharacter(look, { ...centerBox(a, 560, 745) }, { role: "free" });
    return { id: `gente-${id}`, label, make: a => all(a)[0]!, all };
  }),
  ...ILLO_IDS.map(illoPreset),
  { id: "letra-bojo", label: "Letra em bojo", make: a => ({ ...textEl("free", "sua palavra de ordem", centerBox(a, 860, 760), { font: "display", size: 120, weight: 400, upper: true, align: "center", lineHeight: 1, color: "primary" }), warp: "bojo", warpAmount: 72, warpEdge: 46, warpLoose: 12, ink: "copy", webFont: "Londrina Solid", webFontStyles: "100,300,400,900" }) },
  { id: "letra-perspectiva", label: "Letra em perspectiva", make: a => ({ ...textEl("free", "vem com a gente", centerBox(a, 880, 620), { font: "display", size: 120, weight: 400, upper: true, align: "center", lineHeight: 1, color: "primary" }), warp: "perspectiva", warpAmount: 74, warpEdge: 24, warpLoose: 0, ink: "copy", webFont: "Protest Strike", webFontStyles: "400" }) },
  { id: "letra-bandeira", label: "Letra em bandeira", make: a => ({ ...textEl("free", "nossa voz conta", centerBox(a, 880, 560), { font: "display", size: 120, weight: 400, upper: true, align: "center", lineHeight: 1, color: "accent" }), warp: "bandeira", warpAmount: 60, warpEdge: 30, warpLoose: 0, ink: "copy", webFont: "Anton", webFontStyles: "400" }) },
  { id: "letra-arco", label: "Letra em arco", make: a => ({ ...textEl("free", "juntos", centerBox(a, 880, 460), { font: "display", size: 120, weight: 400, upper: true, align: "center", lineHeight: 1, color: "primary" }), warp: "leque", warpAmount: 60, warpEdge: 26, warpLoose: 0, ink: "copy", webFont: "Dela Gothic One", webFontStyles: "400" }) },
  { id: "letra-funil", label: "Letra em funil", make: a => ({ ...textEl("free", "gente é prioridade", centerBox(a, 860, 560), { font: "display", size: 120, weight: 400, upper: true, align: "center", lineHeight: 1, color: "primary" }), warp: "funil", warpAmount: 60, warpEdge: 34, warpLoose: 0, ink: "copy", webFont: "Protest Guerrilla", webFontStyles: "400" }) },
  { id: "letra-onda", label: "Letra em onda", make: a => ({ ...textEl("free", "quem se junta não se cala", centerBox(a, 860, 720), { font: "display", size: 120, weight: 400, upper: true, align: "center", lineHeight: 1, color: "accent" }), warp: "onda", warpAmount: 78, warpEdge: 40, warpLoose: 0, ink: "copy", webFont: "Protest Strike", webFontStyles: "400" }) },
  { id: "letra-rasgada", label: "Letra rasgada", make: a => ({ ...textEl("free", "chega de esperar", centerBox(a, 860, 560), { font: "display", size: 120, weight: 400, upper: true, align: "center", lineHeight: 1, color: "primary" }), warp: "reto", warpAmount: 0, warpEdge: 92, warpLoose: 62, ink: "copy", webFont: "Londrina Solid", webFontStyles: "100,300,400,900" }) },
  { id: "letra-espinho", label: "Letra de espinho", make: a => ({ ...textEl("free", "não se cale", centerBox(a, 860, 560), { font: "display", size: 120, weight: 400, upper: true, align: "center", lineHeight: 1, color: "primary" }), warp: "torto", warpAmount: 60, warpEdge: 14, warpLoose: 0, ink: "copy", webFont: "New Rocker", webFontStyles: "400" }) },
  { id: "xilogravura", label: "Objeto em xilogravura", make: a => shapeEl("free", "cut-object", centerBox(a, 560, 560), "accentSoft", { glyph: "megafone" }) },
  { id: "arame", label: "Arame farpado", make: a => shapeEl("free", "barbed-wire", { x: -40, y: CANVAS_SIZE[a].height * 0.45, w: CANVAS_SIZE[a].width + 80, h: 96 }, "primary", { glyph: "fio", borderWidth: 6 }) },
  { id: "moldura-arame", label: "Moldura de arame", make: a => shapeEl("free", "barbed-wire", centerBox(a, 960, 900), "primary", { glyph: "moldura", borderWidth: 6 }) },
  { id: "fita-transparente", label: "Fita transparente", make: a => shapeEl("free", "clear-tape", centerBox(a, 460, 96), "white", { rotation: -7 }) },
  { id: "carimbo-redondo", label: "Carimbo redondo", make: a => shapeEl("free", "ring-stamp", centerBox(a, 260, 260), "accent", { glyph: "junto a gente pode", rotation: -10 }) },
  { id: "nuvem-spray", label: "Nuvem de spray", make: a => shapeEl("free", "print-wear", { x: 0, y: 0, w: CANVAS_SIZE[a].width, h: CANVAS_SIZE[a].height }, "accent", { glyph: "nuvem", opacity: 1 }) },
  { id: "fumaca", label: "Fumaça de tinta", make: a => shapeEl("free", "print-wear", { x: 0, y: 0, w: CANVAS_SIZE[a].width, h: CANVAS_SIZE[a].height }, "accent", { glyph: "fumaca", opacity: 1 }) },
  { id: "fotocopia", label: "Sujeira de fotocópia", make: a => shapeEl("free", "print-wear", { x: 0, y: 0, w: CANVAS_SIZE[a].width, h: CANVAS_SIZE[a].height }, "primary", { glyph: "fotocopia", opacity: 0.5 }) },
  { id: "riscos", label: "Riscos", make: a => shapeEl("free", "print-wear", { x: 0, y: 0, w: CANVAS_SIZE[a].width, h: CANVAS_SIZE[a].height }, "primary", { glyph: "riscos", opacity: 0.6 }) },
  { id: "respingo", label: "Respingo de tinta", make: a => shapeEl("free", "print-wear", { x: 0, y: 0, w: CANVAS_SIZE[a].width, h: CANVAS_SIZE[a].height }, "accent", { glyph: "respingo", opacity: 1 }) },
  { id: "papel-gasto", label: "Papel gasto", make: a => shapeEl("free", "print-wear", { x: 0, y: 0, w: CANVAS_SIZE[a].width, h: CANVAS_SIZE[a].height }, "primary", { glyph: "papel-gasto", opacity: 0.35 }) },
  { id: "fita-palavras", label: "Fita de palavras", make: a => shapeEl("free", "ribbon-wave", { x: -40, y: CANVAS_SIZE[a].height * 0.36, w: CANVAS_SIZE[a].width + 80, h: 380 }, "accent", { glyph: "sua palavra", borderWidth: 92 }) },
  { id: "fita-frente", label: "Fita em volta (frente)", make: a => shapeEl("free", "ribbon-front", centerBox(a, 860, 260), "accent", { glyph: "sua palavra", borderWidth: 84 }) },
  { id: "fita-atras", label: "Fita em volta (atrás)", make: a => shapeEl("free", "ribbon-back", centerBox(a, 860, 260), "accent", { borderWidth: 84 }) },
  { id: "veu-trama", label: "Trama por cima", make: a => shapeEl("free", "veil", { x: 0, y: 0, w: CANVAS_SIZE[a].width, h: CANVAS_SIZE[a].height }, "black", { glyph: "weave", opacity: 0.3 }) },
  { id: "veu-varredura", label: "Varredura por cima", make: a => shapeEl("free", "veil", { x: 0, y: 0, w: CANVAS_SIZE[a].width, h: CANVAS_SIZE[a].height }, "black", { glyph: "scan", opacity: 0.35 }) },
  { id: "micangas-3d", label: "Miçangas 3D", make: a => textEl("free", "FEITO À MÃO", centerBox(a, 900, 260), { variant: "beads3d", size: 118, weight: 700, upper: true, align: "center", lineHeight: 1.2 }) },
  { id: "adesivo-duplo", label: "Adesivo com dois contornos", make: a => textEl("free", "original", centerBox(a, 820, 200), { variant: "contour", font: "display", fill: "surface", color: "pop", borderWidth: 12, borderColor: "primary", size: 150, weight: 800, align: "center", lineHeight: 1.2 }) },
  { id: "letra-gasta", label: "Letra gasta", make: a => textEl("free", "tinta de verdade", centerBox(a, 860, 180), { ink: "worn", font: "display", color: "primary", size: 130, weight: 800, align: "center", lineHeight: 1.1 }) },
  { id: "letra-desfocada", label: "Letra fora de foco", make: a => textEl("free", "quase lá", centerBox(a, 760, 200), { ink: "blur", font: "display", color: "primary", size: 160, weight: 800, align: "center", lineHeight: 1.1 }) },
  { id: "moldura-selecao", label: "Moldura de seleção", make: a => shapeEl("free", "select-frame", centerBox(a, 720, 360), "accent") },
  { id: "letra-giz", label: "Letra a giz", make: a => ({ ...textEl("free", "coisas que eu faria de novo", centerBox(a, 860, 620), { font: "display", size: 120, weight: 400, upper: true, align: "center", lineHeight: 1, color: "contrast" }), sketch: { voice: "forma", tip: "giz", curve: "arco", bend: 40, thick: 11, bounce: 45, swap: 35, shade: 45 } }) },
  { id: "letra-pincel", label: "Letra a pincel seco", make: a => ({ ...textEl("free", "hoje não", centerBox(a, 860, 460), { font: "display", size: 120, weight: 400, upper: true, align: "center", lineHeight: 1, color: "pop" }), sketch: { voice: "forma", tip: "pincel", curve: "sobe", bend: 24, thick: 14, bounce: 60, swap: 35 } }) },
  { id: "letra-caneta", label: "Letra de caneta", make: a => ({ ...textEl("free", "anota aí", centerBox(a, 820, 340), { font: "display", size: 120, weight: 400, upper: true, align: "center", lineHeight: 1, color: "contrast" }), sketch: { voice: "forma", tip: "caneta", curve: "reto", thick: 10, bounce: 40, swap: 30 } }) },
  { id: "cursiva-giz", label: "Cursiva a giz", make: a => ({ ...textEl("free", "com calma", centerBox(a, 860, 320), { font: "display", size: 120, weight: 400, upper: false, align: "center", lineHeight: 1, color: "pop" }), sketch: { voice: "corrida", tip: "giz", curve: "sobe", bend: 16, thick: 12, bounce: 20, shade: 45 } }) },
  { id: "cursiva-pincel", label: "Cursiva a pincel", make: a => ({ ...textEl("free", "feito à mão", centerBox(a, 860, 320), { font: "display", size: 120, weight: 400, upper: false, align: "center", lineHeight: 1, color: "contrast" }), sketch: { voice: "corrida", tip: "pincel", curve: "reto", thick: 14, bounce: 20 } }) },
  { id: "frase-em-volta", label: "Frase em volta", make: a => ({ ...textEl("free", "tudo o que passa pela sua cabeça antes de começar", centerBox(a, 900, 760), { font: "display", size: 120, weight: 400, upper: false, align: "center", lineHeight: 1, color: "pop" }), sketch: { voice: "corrida", tip: "giz", curve: "volta", bend: 38, thick: 12, bounce: 20, shade: 40 } }) },
  { id: "traco-raios", label: "Três raios", make: a => doodle("raios", centerBox(a, 150, 150), "contrast", { role: "free" }) },
  { id: "traco-raios-lado", label: "Raios de lado", make: a => doodle("raiosLado", centerBox(a, 150, 150), "contrast", { role: "free" }) },
  { id: "traco-seta-laco", label: "Seta com laço", make: a => doodle("setaVolta", centerBox(a, 360, 360), "contrast", { role: "free" }) },
  { id: "traco-seta-curva", label: "Seta em curva", make: a => doodle("setaCurva", centerBox(a, 280, 280), "contrast", { role: "free" }) },
  { id: "traco-seta", label: "Seta riscada", make: a => doodle("setaReta", centerBox(a, 360, 360), "contrast", { role: "free" }) },
  { id: "traco-risco", label: "Risco embaixo", make: a => doodle("sublinhado", centerBox(a, 520, 520), "contrast", { role: "free" }) },
  { id: "traco-risco-duplo", label: "Risco duplo", make: a => doodle("sublinhadoDuplo", centerBox(a, 520, 520), "contrast", { role: "free" }) },
  { id: "traco-nuvem", label: "Risco em nuvem", make: a => doodle("nuvem", centerBox(a, 460, 460), "contrast", { role: "free" }) },
  { id: "traco-volta", label: "Volta na palavra", make: a => doodle("volta", centerBox(a, 520, 520), "contrast", { role: "free" }) },
  { id: "traco-balao", label: "Balão riscado", make: a => doodle("balao", centerBox(a, 640, 640), "contrast", { role: "free" }) },
  { id: "traco-certo", label: "Certo riscado", make: a => doodle("check", centerBox(a, 170, 170), "contrast", { role: "free" }) },
  { id: "traco-errado", label: "Errado riscado", make: a => doodle("xis", centerBox(a, 160, 160), "contrast", { role: "free" }) },
  { id: "traco-asterisco", label: "Asterisco riscado", make: a => doodle("asterisco", centerBox(a, 170, 170), "contrast", { role: "free" }) },
  { id: "traco-espiral", label: "Espiral", make: a => doodle("espiral", centerBox(a, 220, 220), "contrast", { role: "free" }) },
  { id: "traco-moldura", label: "Moldura riscada", make: a => doodle("moldura", centerBox(a, 760, 760), "contrast", { role: "free" }) },
  { id: "traco-coracao", label: "Coração riscado", make: a => doodle("coracao", centerBox(a, 240, 240), "contrast", { role: "free", hatch: 16 }) },
  { id: "traco-estrela", label: "Estrela de um traço", make: a => doodle("estrela", centerBox(a, 240, 240), "contrast", { role: "free" }) },
  { id: "traco-chave", label: "Chave riscada", make: a => doodle("chave", centerBox(a, 130, 130), "contrast", { role: "free" }) },
  { id: "duas-letras", label: "Duas letras na palavra", make: a => ({ ...textEl("free", "respiração", centerBox(a, 900, 210), { font: "serif", size: 176, weight: 400, align: "center", lineHeight: 1.1 }), webFont: "Instrument Serif", webFontStyles: "400,400i", mix: { kind: "half" } }) },
  { id: "palavras-alternadas", label: "Palavras alternadas", make: a => ({ ...textEl("free", "Menos pressa, mais presença", centerBox(a, 860, 300), { font: "serif", size: 116, weight: 400, align: "center", lineHeight: 1.05 }), webFont: "Instrument Serif", webFontStyles: "400,400i", mix: { kind: "words" } }) },
  { id: "capital-floreio", label: "Capital de floreio", make: a => ({ ...textEl("free", "Silêncio", centerBox(a, 860, 260), { font: "serif", size: 190, weight: 400, align: "center", lineHeight: 1.1 }), webFont: "Instrument Serif", webFontStyles: "400,400i", swash: { family: "Ephesis", scale: 1.34 } }) },
  { id: "lembrete", label: "Lembrete de celular", make: a => shapeEl("free", "alert", centerBox(a, 720, 380), "white", { glyph: "Lembrete/Você já fez o bastante hoje/Depois/*Combinado", borderColor: "accent" }) },
  { id: "barra-acoes", label: "Barra de ações", make: a => shapeEl("free", "menu-bar", centerBox(a, 620, 104), "#1C1B20", { glyph: "Cortar/Copiar/*Guardar", borderColor: "accentSoft" }) },
  { id: "busca", label: "Barra de busca", make: a => shapeEl("free", "search-pill", centerBox(a, 720, 104), "white", { glyph: "por onde começar" }) },
  { id: "texto-selecionado", label: "Texto selecionado", make: a => shapeEl("free", "text-select", centerBox(a, 620, 120), "#2F7BF6") },
  { id: "etiqueta-colchete", label: "Etiqueta entre colchetes", make: a => shapeEl("free", "bracket-tag", centerBox(a, 340, 76), "contrast", { glyph: "sem pressa" }) },
  { id: "menu-cursor", label: "Menu com cursor", make: a => shapeEl("free", "menu", centerBox(a, 460, 300), "surface", { glyph: "Copiar/Colar/*Criar do zero", borderColor: "accent" }) },
  { id: "patch-oval", label: "Etiqueta costurada oval", make: a => shapeEl("free", "patch-oval", centerBox(a, 420, 190), "accentSoft", { glyph: "feito à mão", borderColor: "contrast" }) },
  { id: "patch-tag", label: "Etiqueta costurada reta", make: a => shapeEl("free", "patch-tag", centerBox(a, 440, 130), "accentSoft", { glyph: "peça única", borderColor: "contrast" }) },
  { id: "luz-vazada", label: "Luz vazada", make: a => shapeEl("free", "veil", { x: 0, y: 0, w: CANVAS_SIZE[a].width, h: CANVAS_SIZE[a].height }, "#FF6A2B", { glyph: "leak", opacity: 0.8 }) },
  { id: "mosaico", label: "Mosaico de pixels", make: a => shapeEl("free", "veil", { x: 0, y: 0, w: CANVAS_SIZE[a].width, h: CANVAS_SIZE[a].height }, "black", { glyph: "pixels", opacity: 0.6 }) },
  { id: "cascata", label: "Frase em cascata", make: a => ({ ...textEl("free", "e se?", centerBox(a, 520, 170), { font: "condensed", size: 130, weight: 700, color: "primary", fill: "accent", variant: "tarja", hug: true, align: "center" }), echo: { n: 5, dx: 34, dy: 46 } }) },
  { id: "objeto-reticula", label: "Objeto em retícula", make: a => shapeEl("free", "ink-object", centerBox(a, 520, 520), "accent", { glyph: "camera" }) },
  { id: "reticula", label: "Degradê de pontos", make: a => shapeEl("free", "dot-fade", centerBox(a, 800, 420), "accent", { glyph: "baixo" }) },
  { id: "marcas-corte", label: "Marcas de corte", make: a => shapeEl("free", "crop-marks", { x: 0, y: 0, w: CANVAS_SIZE[a].width, h: CANVAS_SIZE[a].height }, "contrast") },
  { id: "barra-tintas", label: "Barra de tintas", make: a => shapeEl("free", "ink-bar", centerBox(a, 220, 40), "accent") },
  { id: "tira-rasgada", label: "Tira de papel rasgado", make: a => shapeEl("free", "scrap", centerBox(a, 760, 200), "#F7F2E6", { glyph: "tira" }) },
  { id: "borda-rasgada", label: "Borda rasgada", make: a => shapeEl("free", "rip", { x: 0, y: CANVAS_SIZE[a].height - 280, w: CANVAS_SIZE[a].width, h: 280 }, "accent", { glyph: "baixo" }) },
  { id: "tracos", label: "Traços de destaque", make: a => shapeEl("free", "ticks", centerBox(a, 180, 174), "accent") },
  { id: "laco", label: "Volta de caneta", make: a => shapeEl("free", "loop", centerBox(a, 460, 260), "accent") },
  { id: "risco-duplo", label: "Risco de caneta", make: a => shapeEl("free", "swash", centerBox(a, 520, 50), "accent") },
  { id: "degrade", label: "Degradê", make: a => shapeEl("free", "fade", { x: 0, y: CANVAS_SIZE[a].height / 2, w: CANVAS_SIZE[a].width, h: CANVAS_SIZE[a].height / 2 }, "black", { glyph: "baixo" }) },
  { id: "objeto-foto", label: "Objeto em foto", make: a => shapeEl("free", "object-photo", centerBox(a, 460, 460), "accent", { glyph: "camera" }) },
  { id: "pedestal", label: "Pedestal", make: a => shapeEl("free", "plinth", centerBox(a, 500, 250), "accentSoft") },
  { id: "luz-janela", label: "Luz de janela", make: a => shapeEl("free", "window-light", { x: 0, y: 0, w: CANVAS_SIZE[a].width, h: CANVAS_SIZE[a].height }, "black", { glyph: "janela", opacity: 0.5 }) },
  { id: "luz-folhas", label: "Sombra de folhas", make: a => shapeEl("free", "window-light", { x: 0, y: 0, w: CANVAS_SIZE[a].width, h: CANVAS_SIZE[a].height }, "black", { glyph: "folhas", opacity: 0.5 }) },
  { id: "estudio", label: "Fundo de estúdio", make: a => shapeEl("free", "backdrop", { x: 0, y: 0, w: CANVAS_SIZE[a].width, h: CANVAS_SIZE[a].height }, "background", { glyph: "0.75" }) },
  { id: "objeto", label: "Objeto de nicho", make: a => ({ ...shapeEl("free", "sticker", centerBox(a, 380, 380), "accent", { glyph: "camera", borderColor: "accentSoft" }), rotation: -8 }) },
  { id: "estrela-fofa", label: "Estrela fofa", make: a => ({ ...shapeEl("free", "star-puffy", centerBox(a, 190, 190), "accentSoft"), rotation: 10 }) },
  { id: "cordao", label: "Cordão de crachá", make: a => shapeEl("free", "lanyard", centerBox(a, 300, 460), "accent", { borderColor: "surface" }) },
  { id: "envelope-fundo", label: "Envelope (fundo)", make: a => shapeEl("free", "envelope-back", centerBox(a, 820, 760), "accent") },
  { id: "envelope-frente", label: "Envelope (frente)", make: a => shapeEl("free", "envelope-front", centerBox(a, 820, 480), "accent", { borderColor: "accentSoft" }) },
  { id: "pasta", label: "Pasta", make: a => shapeEl("free", "folder", centerBox(a, 780, 560), "accent") },
  { id: "player", label: "Player de música", make: a => shapeEl("free", "player", centerBox(a, 640, 190), "accent") },
  { id: "tachinha", label: "Tachinha", make: a => shapeEl("free", "pushpin", centerBox(a, 90, 110), "accent") },
  { id: "clipe", label: "Clipe de papel", make: a => ({ ...shapeEl("free", "paper-clip", centerBox(a, 84, 200), "accent"), rotation: 12 }) },
  { id: "argolas", label: "Argolas de fichário", make: a => shapeEl("free", "binder-rings", centerBox(a, 120, 760), "muted") },
  { id: "bolso", label: "Bolso costurado", make: a => shapeEl("free", "pocket", centerBox(a, 720, 640), "accent", { borderColor: "accentSoft" }) },
  { id: "selo-picotado", label: "Selo picotado", make: a => shapeEl("free", "postage", centerBox(a, 560, 700), "surface") },
  { id: "bordado", label: "Bordado ponto-cruz", make: a => shapeEl("free", "ornament", centerBox(a, 320, 320), "accent", { borderColor: "accentSoft" }) },
  { id: "texto-fantasma", label: "Texto repetido ao fundo", make: a => shapeEl("free", "ghost-text", centerBox(a, 900, 520), "contrast", { glyph: "sua frase aqui", opacity: 0.22 }) },
  { id: "codigo-barras", label: "Código de barras", make: a => shapeEl("free", "barcode", centerBox(a, 300, 90), "contrast") },
  { id: "folha-furada", label: "Folha de caderno", make: a => shapeEl("free", "punched", centerBox(a, 700, 860), "surface", { borderColor: "accentSoft" }) },
  { id: "tecido-jeans", label: "Retalho de jeans", make: a => shapeEl("free", "fabric", centerBox(a, 620, 460), "accent", { glyph: "jeans+costura", borderColor: "accentSoft", radius: 24 }) },
  { id: "tecido-xadrez", label: "Retalho xadrez", make: a => shapeEl("free", "fabric", centerBox(a, 620, 460), "surface", { glyph: "xadrez+picote", borderColor: "accent" }) },
  { id: "remendo-estrela", label: "Remendo em estrela", make: a => shapeEl("free", "star-patch", centerBox(a, 560, 560), "accent", { borderColor: "surface" }) },
  { id: "etiqueta-bordada", label: "Etiqueta bordada", make: a => shapeEl("free", "woven-label", centerBox(a, 640, 300), "surface", { borderColor: "accent" }) },
  { id: "bastidor", label: "Bastidor", make: a => shapeEl("free", "hoop", centerBox(a, 620, 657), "surface") },
  { id: "fita-metrica", label: "Fita métrica", make: a => shapeEl("free", "measure-tape", centerBox(a, 900, 110), "accentSoft") },
  { id: "botao", label: "Botão", make: a => shapeEl("free", "sew-button", centerBox(a, 130, 130), "accent", { borderColor: "surface" }) },
  { id: "ziper", label: "Zíper", make: a => shapeEl("free", "zipper", centerBox(a, 130, 800), "accent", { borderColor: "surface" }) },
  { id: "tag", label: "Tag de roupa", make: a => shapeEl("free", "hang-tag", centerBox(a, 480, 700), "surface", { borderColor: "accent" }) },
  { id: "pregador", label: "Pregador", make: a => shapeEl("free", "clothespin", centerBox(a, 60, 150), "accent") },
  { id: "agulha", label: "Agulha e linha", make: a => shapeEl("free", "needle-thread", centerBox(a, 420, 220), "accent") },
  { id: "lavagem", label: "Símbolos de lavagem", make: a => shapeEl("free", "care-symbols", centerBox(a, 420, 73), "contrast") },
  { id: "arcos", label: "Arcos em listra", make: a => shapeEl("free", "arches", centerBox(a, 760, 620), "accent") },
  { id: "raios", label: "Raios de sol", make: a => shapeEl("free", "sunrays", centerBox(a, 900, 900), "accentSoft") },
  { id: "listra-curva", label: "Listras em curva", make: a => shapeEl("free", "stripe-turn", centerBox(a, 800, 700), "accent") },
  { id: "quadriculado", label: "Quadriculado", make: a => shapeEl("free", "checker", centerBox(a, 1000, 90), "accent") },
  { id: "disco", label: "Disco de vinil", make: a => shapeEl("free", "vinyl", centerBox(a, 560, 560), "accent") },
  { id: "televisao", label: "Televisão antiga", make: a => shapeEl("free", "retro-tv", centerBox(a, 720, 680), "accent") },
  { id: "cassete", label: "Fita cassete", make: a => shapeEl("free", "cassette", centerBox(a, 700, 420), "accent") },
  { id: "letreiro", label: "Letreiro de lâmpadas", make: a => shapeEl("free", "bulb-sign", centerBox(a, 780, 520), "accent") },
  { id: "selo-ondulado", label: "Selo ondulado", make: a => shapeEl("free", "scallop", centerBox(a, 300, 300), "accent", { borderColor: "surface" }) },
  { id: "letra-contorno", label: "Letra com contorno", make: a => textEl("free", "Feito à mão", centerBox(a, 820, 190), { variant: "contour", font: "script", fill: "surface", color: "pop", size: 130, weight: 400, align: "center", lineHeight: 1.3 }) },
  { id: "palavras-etiqueta", label: "Palavras em etiqueta", make: a => textEl("free", "cada palavra colada", centerBox(a, 760, 280), { variant: "words", fill: "surface", size: 84, weight: 700, align: "center", lineHeight: 1.36 }) },
  { id: "frase-etiquetas", label: "Frase em etiquetas", make: a => ({ ...textEl("free", "não é sobre\npostar mais", centerBox(a, 820, 300), { variant: "tags", fill: "accentSoft", font: "display", size: 104, weight: 400, upper: true, align: "left", lineHeight: 1.2, color: "contrast" }) }) },
  { id: "letras-recorte", label: "Letras recortadas", make: a => textEl("free", "RECORTE", centerBox(a, 860, 150), { variant: "tiles", fill: "accent", font: "display", size: 92, weight: 400, upper: true, align: "center", lineHeight: 1.36 }) },
  { id: "micangas", label: "Miçangas", make: a => textEl("free", "AMIZADE", centerBox(a, 760, 120), { variant: "beads", fill: "surface", size: 72, weight: 700, upper: true, align: "center", lineHeight: 1.4 }) },
  { id: "texto", label: "Texto", make: a => textEl("free", "Novo texto", centerBox(a, 640, 140), { size: 48, weight: 600, color: "contrast" }) },
  { id: "titulo", label: "Título serifado", make: a => textEl("free", "Título", centerBox(a, 800, 200), { font: "serif", size: 88, weight: 800, color: "contrast", lineHeight: 1.04 }) },
  { id: "pilula", label: "Pílula", make: a => textEl("free", "DESTAQUE", centerBox(a, 360, 64), { variant: "pill", hug: true, fill: "accent", color: "contrast", size: 26, weight: 700, upper: true, align: "center", lineHeight: 1 }) },
  { id: "tarja", label: "Tarja", make: a => ({ ...textEl("free", "frase em tarja", centerBox(a, 700, 118), { variant: "tarja", hug: true, shadow: "hard", borderWidth: 3, borderColor: "black", fill: "primary", color: "contrast", font: "display", size: 58, weight: 400, upper: true, lineHeight: 1.02 }), rotation: -2 }) },
  { id: "post-it", label: "Post-it", make: a => ({ ...textEl("free", "Anota no post-it do lado da cama!", centerBox(a, 460, 400), { variant: "note", shadow: "note", fill: "note", color: "black", font: "hand", size: 50, weight: 700, lineHeight: 1.15 }), rotation: -4 }) },
  { id: "mao", label: "Letra de mão", make: a => textEl("free", "Vamos juntos? :)", centerBox(a, 560, 110), { font: "hand", size: 64, weight: 700, color: "contrast" }) },
  { id: "cartao", label: "Cartão", make: a => textEl("free", "Comentário sincero sobre o assunto", centerBox(a, 720, 220), { variant: "card", shadow: "soft", fill: "accentSoft", color: "contrast", size: 34, lineHeight: 1.3 }) },
  { id: "erro", label: "Erro ❌", make: a => textEl("free", "O jeito que costuma dar errado", centerBox(a, 820, 120), { prefix: "❌ ", size: 38, weight: 600, color: "wrong" }) },
  { id: "acerto", label: "Acerto ✔️", make: a => textEl("free", "O jeito que funciona", centerBox(a, 820, 120), { prefix: "✔️ ", size: 38, weight: 700, color: "right" }) },
  { id: "seta", label: "Seta", make: a => ({ ...shapeEl("free", "arrow", centerBox(a, 260, 90), "contrast"), rotation: -10 }) },
  { id: "sublinhado", label: "Sublinhado", make: a => shapeEl("free", "underline", centerBox(a, 360, 22), "accent") },
  { id: "circulo", label: "Círculo", make: a => shapeEl("free", "circle", centerBox(a, 220, 220), "accentSoft") },
  { id: "retangulo", label: "Bloco", make: a => shapeEl("free", "rect", centerBox(a, 520, 320), "surface", { radius: 28, shadow: "soft" }) },
  { id: "fita", label: "Fita adesiva", make: a => ({ ...shapeEl("free", "tape", centerBox(a, 200, 56), "note", { opacity: 0.88 }), rotation: -8 }) },
  { id: "estrela", label: "Selo Pop ✦", make: a => ({ ...shapeEl("free", "badge-star", centerBox(a, 140, 140), "note"), rotation: 12 }) },
  { id: "sticker", label: "Sticker ✦", make: a => ({ ...textEl("free", "✦", centerBox(a, 160, 160), { size: 120, color: "accent", align: "center", lineHeight: 1 }), rotation: 10 }) },
  { id: "imagem", label: "Imagem", make: a => imageEl("free", "", centerBox(a, 600, 600), { radius: 24, shadow: "soft" }) },
  { id: "manchete-condensada", label: "Manchete condensada", make: a => textEl("free", "IDEIAS QUE MOVEM", centerBox(a, 860, 200), { font: "condensed", size: 120, weight: 400, upper: true, color: "contrast", lineHeight: 0.98 }) },
  { id: "etiqueta", label: "Etiqueta datilografada", make: a => textEl("free", "ESCREVA COM MÉTODO", centerBox(a, 640, 70), { font: "mono", variant: "label", hug: true, fill: "primary", color: "contrast", size: 30, weight: 700, upper: true, align: "center", lineHeight: 1.1 }) },
  { id: "grifo", label: "Grifo marca-texto", make: a => textEl("free", "frase grifada linha a linha", centerBox(a, 720, 150), { font: "serif", variant: "highlight", fill: "accentSoft", color: "contrast", size: 54, weight: 500, lineHeight: 1.36 }) },
  { id: "explosao", label: "Explosão", make: a => ({ ...shapeEl("free", "burst", centerBox(a, 360, 360), "accent"), rotation: 8 }) },
  { id: "asterisco", label: "Asterisco", make: a => ({ ...shapeEl("free", "asterisk", centerBox(a, 160, 160), "accent"), rotation: 12 }) },
  { id: "rabisco", label: "Rabisco à mão", make: a => ({ ...shapeEl("free", "scribble", centerBox(a, 420, 280), "accent"), rotation: -6 }) },
  { id: "fita-sinuosa", label: "Fita sinuosa", make: a => ({ ...shapeEl("free", "squiggle", centerBox(a, 1000, 240), "accent"), rotation: -6 }) },
  { id: "coroa", label: "Coroa rabiscada", make: a => ({ ...shapeEl("free", "crown", centerBox(a, 150, 100), "accent"), rotation: 10 }) },
  { id: "raio", label: "Raio rabiscado", make: a => ({ ...shapeEl("free", "bolt", centerBox(a, 120, 260), "accent"), rotation: -12 }) },
  { id: "rasura", label: "Rasura", make: a => shapeEl("free", "strike", centerBox(a, 520, 50), "accent") },
  { id: "foto-pb", label: "Foto P&B recortada", make: a => imageEl("free", "", centerBox(a, 560, 640), { tone: "bw" }) },
  { id: "linha", label: "Linha", make: a => shapeEl("free", "line", centerBox(a, 600, 6), "contrast") },
  { id: "tracejado", label: "Linha tracejada", make: a => shapeEl("free", "dashed", centerBox(a, 600, 6), "contrast") },
  { id: "moldura", label: "Moldura", make: a => shapeEl("free", "frame", centerBox(a, 760, 900), "contrast", { opacity: 0.6 }) },
  {
    id: "margem",
    label: "Margem de caderno",
    make: a => shapeEl("free", "notebook-margin", { x: 120, y: 0, w: 24, h: CANVAS_SIZE[a].height }, "accent", { opacity: 0.6 }),
  },
  { id: "aspas", label: "Aspas", make: a => shapeEl("free", "quote-mark", centerBox(a, 200, 146), "accent") },
  { id: "celular", label: "Celular", make: a => shapeEl("free", "phone", centerBox(a, 520, 1000), "black") },
  { id: "brilho", label: "Brilho", make: a => shapeEl("free", "sparkle", centerBox(a, 140, 140), "accent") },
  { id: "pixels", label: "Pixels", make: a => shapeEl("free", "pixels", centerBox(a, 200, 200), "accent") },
  { id: "mais", label: "Sinal de mais", make: a => shapeEl("free", "plus", centerBox(a, 120, 120), "contrast") },
  { id: "papel-rasgado", label: "Papel rasgado", make: a => ({ ...shapeEl("free", "torn", centerBox(a, 700, 420), "white"), rotation: -2 }) },
  { id: "balao", label: "Balão de fala", make: a => ({ ...shapeEl("free", "bubble", centerBox(a, 330, 200), "accent"), rotation: -6 }) },
  { id: "mancha", label: "Mancha de cor", make: a => shapeEl("free", "blob", centerBox(a, 600, 600), "accent", { opacity: 0.9 }) },
  { id: "recibo", label: "Recibo", make: a => ({ ...shapeEl("free", "receipt", centerBox(a, 560, 760), "white"), rotation: 2 }) },
  { id: "ingresso", label: "Ingresso", make: a => ({ ...shapeEl("free", "ticket", centerBox(a, 640, 360), "accent"), rotation: -3 }) },
  { id: "selo-postal", label: "Selo postal", make: a => ({ ...shapeEl("free", "stamp", centerBox(a, 300, 360), "accent"), rotation: 5 }) },
  { id: "asterisco-grosso", label: "Asterisco grosso", make: a => shapeEl("free", "asterisk-bold", centerBox(a, 200, 200), "accent") },
  { id: "padrao-simbolos", label: "Padrão de símbolos", make: a => shapeEl("free", "glyph-grid", centerBox(a, 600, 400), "accentSoft", { glyph: "*" }) },
  { id: "ondas", label: "Ondas", make: a => shapeEl("free", "ripples", centerBox(a, 500, 500), "accent", { opacity: 0.85 }) },
  { id: "hachura", label: "Hachura", make: a => shapeEl("free", "hatch", centerBox(a, 150, 100), "accent") },
  { id: "estrela-rabiscada", label: "Estrela rabiscada", make: a => ({ ...shapeEl("free", "star-sketch", centerBox(a, 160, 160), "accent"), rotation: 8 }) },
  { id: "zigue-zague", label: "Zigue-zague", make: a => shapeEl("free", "zigzag", centerBox(a, 400, 80), "accent") },
  { id: "chamas", label: "Chamas rabiscadas", make: a => shapeEl("free", "flames", centerBox(a, 300, 270), "accent", { borderWidth: 7 }) },
  { id: "maos", label: "Mãos rabiscadas", make: a => shapeEl("free", "hands", centerBox(a, 560, 360), "accent", { borderWidth: 6 }) },
  { id: "feixe", label: "Feixe de luz", make: a => shapeEl("free", "beam", centerBox(a, 600, 600), "white", { opacity: 0.92 }) },
  { id: "foto-circulo", label: "Foto em círculo", make: a => imageEl("free", "", centerBox(a, 560, 560), { mask: "circle", shadow: "soft" }) },
  { id: "foto-arco", label: "Foto em arco", make: a => imageEl("free", "", centerBox(a, 520, 700), { mask: "arch", shadow: "soft" }) },
  { id: "janela-navegador", label: "Janela de navegador", make: a => imageEl("free", "", centerBox(a, 760, 540), { mask: "browser", borderColor: "white", address: "seusite.com.br", shadow: "soft" }) },
  { id: "celular-foto", label: "Celular com foto", make: a => imageEl("free", "", centerBox(a, 480, 960), { mask: "phone", borderColor: "black", shadow: "soft" }) },
  {
    id: "balao-recebido",
    label: "Balão recebido",
    make: a => bubbleText("free", "Oi! Vi seu post e fiquei com uma dúvida…", centerBox(a, 640, 150), { side: "left" }),
  },
  {
    id: "balao-enviado",
    label: "Balão enviado",
    make: a => bubbleText("free", "Bora! Te explico tudo aqui 💬", centerBox(a, 600, 120), { side: "right" }),
  },
  { id: "grafico", label: "Gráfico subindo", make: a => shapeEl("free", "chart-arrow", centerBox(a, 500, 300), "accent") },
];

/** Seções do menu Adicionar e da ferramenta Texto. `letras` fica só em Texto. */
export type AddCategoryId = "fotos" | "objetos" | "ilustracoes" | "icones" | "formas" | "papel" | "etiquetas" | "letras";

/**
 * Onde cada elemento pronto (id de ELEMENT_PRESETS) aparece. O agrupamento é pelo que a coisa é, nunca
 * pelo pacote de modelos de onde ela veio. Elemento novo entra em um grupo, e só em um.
 */
export const ELEMENT_DOCK_GROUPS: Array<{ id: string; category: AddCategoryId; label: string; presets: string[] }> = [
  {
    id: "fotos",
    category: "fotos",
    label: "Molduras para foto",
    presets: ["foto-circulo", "foto-arco", "celular-foto", "janela-navegador"],
  },
  {
    id: "fotos-efeito",
    category: "fotos",
    label: "Efeitos de foto",
    presets: ["foto-pb", "foto-um-tom", "foto-deitada"],
  },
  {
    id: "desenhados",
    category: "objetos",
    label: "Desenhados na sua paleta",
    presets: ["objeto", "celular", "pasta", "televisao", "cassete", "disco", "letreiro", "xilogravura", "objeto-reticula", "objeto-foto"],
  },
  {
    id: "museu",
    category: "objetos",
    label: "Sala de museu",
    presets: ["publico-museu", "peca-pedestal", "etiqueta-museu"],
  },
  {
    id: "com-frase",
    category: "objetos",
    label: "Com a sua frase",
    presets: ["frase-vao", "metafora-outdoor", "metafora-monitor", "metafora-maquina", "metafora-pastas"],
  },
  {
    id: "personagens",
    category: "ilustracoes",
    label: "Personagens que você monta",
    presets: PEOPLE.map(p => `gente-${p.id}`),
  },
  {
    id: "ilustracoes",
    category: "ilustracoes",
    label: "Editáveis em partes",
    presets: ILLO_IDS.map(id => `ilustra-${id}`),
  },
  {
    id: "formas",
    category: "formas",
    label: "Formas",
    presets: ["retangulo", "circulo", "estrela", "explosao", "asterisco", "asterisco-grosso", "brilho", "mais", "estrela-fofa", "selo-ondulado", "oval-ondulado", "mancha", "pixels", "ondas", "arcos", "raios", "listra-curva", "quadriculado", "padrao-simbolos", "mosaico"],
  },
  {
    id: "setas",
    category: "formas",
    label: "Setas",
    presets: ["seta", "traco-seta", "traco-seta-curva", "traco-seta-laco", "grafico"],
  },
  {
    id: "linhas",
    category: "formas",
    label: "Linhas e grifos",
    presets: ["linha", "tracejado", "sublinhado", "traco-risco", "traco-risco-duplo", "risco-duplo", "rasura", "laco", "traco-volta", "traco-nuvem", "tracos", "traco-raios", "traco-raios-lado", "hachura", "zigue-zague", "fita-sinuosa"],
  },
  {
    id: "rabiscos",
    category: "formas",
    label: "Rabiscos",
    presets: ["rabisco", "coroa", "raio", "estrela-rabiscada", "chamas", "maos", "traco-certo", "traco-errado", "traco-asterisco", "traco-espiral", "traco-coracao", "traco-estrela", "traco-chave", "aspas"],
  },
  {
    id: "molduras",
    category: "formas",
    label: "Molduras",
    presets: ["moldura", "fio-arco", "traco-moldura", "moldura-selecao", "moldura-arame", "arame", "marcas-corte"],
  },
  {
    id: "papelaria",
    category: "papel",
    label: "Papel e fitas",
    presets: ["cartao-ondulado", "folhas-pilha", "papel-rasgado", "tira-rasgada", "borda-rasgada", "papel-gasto", "folha-furada", "margem", "fita", "fita-transparente", "fita-palavras", "fita-frente", "fita-atras", "envelope-fundo", "envelope-frente", "recibo", "ingresso", "selo-postal", "selo-picotado", "codigo-barras"],
  },
  {
    id: "prender",
    category: "papel",
    label: "Para prender",
    presets: ["tachinha", "clipe", "argolas", "pregador", "cordao"],
  },
  {
    id: "costura",
    category: "papel",
    label: "Tecido e costura",
    presets: ["tecido-jeans", "tecido-xadrez", "remendo-estrela", "bolso", "bordado", "bastidor", "fita-metrica", "botao", "ziper", "agulha", "lavagem"],
  },
  {
    id: "texturas",
    category: "papel",
    label: "Texturas e tintas",
    presets: ["reticula", "veu-trama", "veu-varredura", "fotocopia", "riscos", "respingo", "nuvem-spray", "fumaca", "barra-tintas", "texto-fantasma"],
  },
  {
    id: "luz",
    category: "papel",
    label: "Luz e cenário",
    presets: ["degrade", "feixe", "luz-janela", "luz-folhas", "luz-vazada", "pedestal", "estudio"],
  },
  {
    id: "destaques",
    category: "etiquetas",
    label: "Etiquetas e tarjas",
    presets: ["pilula", "tarja", "tarja-tracejada", "adesivo-oval", "etiqueta", "grifo", "etiqueta-colchete", "palavras-etiqueta", "frase-etiquetas", "etiqueta-bordada", "patch-oval", "patch-tag", "tag", "faixa-arroba", "preco", "preco-riscado", "etiqueta-grossa"],
  },
  {
    id: "baloes",
    category: "etiquetas",
    label: "Balões de conversa",
    presets: ["balao-recebido", "balao-enviado", "balao", "traco-balao"],
  },
  {
    id: "recados",
    category: "etiquetas",
    label: "Recados e selos",
    presets: ["post-it", "cartao", "figurinha-papel", "sticker", "figurinha-giro", "figurinha-certo", "carimbo-redondo"],
  },
  {
    id: "telas",
    category: "etiquetas",
    label: "Telas de aplicativo",
    presets: ["lembrete", "barra-acoes", "busca", "texto-selecionado", "menu-cursor", "player", "figurinha-icones"],
  },
  {
    id: "textos",
    category: "letras",
    label: "Textos",
    presets: ["titulo", "texto", "texto-colunas", "mao", "erro", "acerto"],
  },
  {
    id: "letras",
    category: "letras",
    label: "Letras com efeito",
    presets: ["manchete-condensada", "letra-adesivo", "letra-arco", "letra-onda", "letra-bojo", "letra-bandeira", "letra-funil", "letra-perspectiva", "letra-contorno", "adesivo-duplo", "letra-rasgada", "letra-espinho", "letra-gasta", "letra-desfocada", "letras-recorte", "micangas", "micangas-3d", "letra-neon", "letra-massinha", "letra-abraco", "letra-fachada"],
  },
  {
    id: "letras-mao",
    category: "letras",
    label: "Letras desenhadas",
    presets: ["letra-giz", "letra-pincel", "letra-caneta", "cursiva-giz", "cursiva-pincel", "frase-em-volta", "texto-contorno"],
  },
  {
    id: "arranjos",
    category: "letras",
    label: "Arranjos de palavras",
    presets: ["frase-duas-vozes", "frase-solta", "frase-fio", "duas-letras", "palavras-alternadas", "capital-floreio", "cascata", "cursiva-bloco"],
  },
];
