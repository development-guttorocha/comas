import type { StyleFamily } from "./canvas";
import { STYLE_FAMILIES } from "./canvas";
import { STARTER_TEMPLATES, type StarterTemplate, type TemplateFormatKind } from "./starterTemplates";

/** As famílias com tipografia e paleta próprias, na ordem em que aparecem para escolher. */
export const PACK_FAMILIES: ReadonlyArray<StyleFamily> = ["meia", "museu", "achado", "tecla", "natureza", "prazer", "preco", "dia", "voz", "figura", "metafora", "interf", "traco", "entre", "ordem", "gente", "dentro", "ideia", "letra", "rasgo", "mural", "respiro", "cena", "revista", "tiragem", "ensaio", "mesa", "costura", "setenta", "colagem", "duo", "numerada", "rosa", "datilo", "poster", "zine"];

export const PACK_INFO: Record<string, { name: string; blurb: string }> = {
  meia: { name: "Meia Voz", blurb: "Minimalista: uma cor só por post, muito espaço e uma palavra enorme embaixo de uma linha fina. A pessoa, o vão de um prédio ou uma foto deitada seguram a página." },
  museu: { name: "Exposição", blurb: "Uma coisa comum vira peça de museu: sala clara, pedestal, cordão e gente pequena em volta. O público anda pela sala e muda de tamanho com a distância." },
  achado: { name: "Achados", blurb: "Para indicar: um objeto fora de lugar no campo, letra larga de ponta a ponta, janelas de navegador e um risco de pincel que abraça as fotos. Tudo é peça solta." },
  tecla: { name: "Mesma Tecla", blurb: "Tudo se repete para ser lembrado: palavra em três adesivos, moldura dourada, o mesmo bicho em grade e tarjas de borda tracejada sobre papel amassado. Tudo é peça solta." },
  natureza: { name: "Natureza-morta", blurb: "Um objeto em uma mesa de estúdio conta a história: vela, ratoeira, castelo de cartas, gelo. Título em massinha, folhas empilhadas e páginas de uma cor só. Tudo é peça solta." },
  prazer: { name: "Muito Prazer", blurb: "Para se apresentar: um personagem que você monta atravessa as páginas, com bichos, polaroide e letra grande. Pele, cabelo, óculos e roupa mudam em um toque." },
  preco: { name: "Preço Bom", blurb: "Promoção e varejo: manchete em fuga numa placa, etiqueta de preço, cupom, toldo e produto em 3D. Preço, prazo e desenho mudam em um toque." },
  dia: { name: "Dia Bom", blurb: "Lifestyle: foto de dia comum, palavra enorme por trás da pessoa, cursiva por cima e emojis 3D. Tudo continua texto." },
  voz: { name: "Voz Alta", blurb: "A frase vira a imagem: bloco no rosto, neon no corpo, texto no contorno da pessoa e letra gorda que abraça. Tudo continua texto." },
  figura: { name: "Figurinha", blurb: "Cor chapada, pessoa recortada e frase em letra de adesivo. Contorno, etiqueta, ícones e desenhos mudam de cor, espessura e forma." },
  metafora: { name: "Metáfora", blurb: "Um objeto em preto e branco sobre cor forte explica o problema: balde furado, outdoor, cartola, latas com barbante. Título, etiquetas e recados são texto." },
  interf: { name: "Interferência", blurb: "Retrato em preto e branco com ilustração por cima: cobra, raios, relógio derretido, pássaros. Cada parte do desenho muda de cor e de forma." },
  traco: { name: "Traço Vivo", blurb: "Letra desenhada a giz e pincel, foto em preto e branco contornada à mão, raios, setas e balões. Cada letra e cada ponto do traço se ajusta." },
  entre: { name: "Entrelinhas", blurb: "Uma palavra cresce e passa por trás do objeto. Reta e itálica na mesma palavra, tecido, moldura, caderno, placa e lembrete de celular, com muito respiro." },
  ordem: { name: "Palavra de Ordem", blurb: "Cartaz de rua: letra deformada que enche a página, objeto em xilogravura, arame, fita e impressão gasta. Tudo editável, para manifesto e para qualquer nicho." },
  gente: { name: "Mão de Gente", blurb: "O que tem marca de quem fez: miçangas 3D com a sua palavra, metal cromado, etiqueta costurada, tinta gasta e menu com cursor. Serve a qualquer nicho." },
  dentro: { name: "Por Dentro", blurb: "O que se vê por fora e o que está por baixo: objetos 3D, fita de palavras, duas tintas e a sua foto. Nasceu para psicologia e serve a qualquer nicho." },
  ideia: { name: "Ideia em Cena", blurb: "Uma frase que cutuca e uma cena 3D que prova a frase. O objeto muda de página em página e conta a história até o fim." },
  letra: { name: "Letra à Mão", blurb: "Título desenhado em arco sobre cor chapada, com gente em preto e branco contornada e riscos de caneta. Nasceu para educação e serve a qualquer nicho." },
  rasgo: { name: "Papel Rasgado", blurb: "Manchete em tiras de papel, pessoa recortada numa cor só e recados à mão. Bom para erro comum, passo a passo e rotina de estudo." },
  mural: { name: "Mural", blurb: "Mosaico de fotos em fundo escuro, título grosso e páginas de fichário, site e lista com miniaturas." },
  respiro: { name: "Respiro", blurb: "Margens largas, um destaque por página e texto com folga. Foto, objeto ou cartão do seu nicho no centro da atenção." },
  cena: { name: "Cena", blurb: "Foto do seu nicho na página inteira, com manchete, lista ou ficha por cima. É só trocar pela sua foto." },
  revista: { name: "Revista", blurb: "Capa de banca com o assunto do seu nicho no título e páginas de matéria, sumário, citação e contracapa." },
  tiragem: { name: "Tiragem", blurb: "Cartaz impresso em poucas tintas: objeto do seu nicho em retícula, blocos de cor e letra que enche a página." },
  ensaio: { name: "Ensaio", blurb: "Objetos fotografados do seu nicho, luz de janela, papel e manchete que cruza serifa, sem serifa e cursiva." },
  mesa: { name: "Mesa Criativa", blurb: "Crachá, envelope, pasta, player e selo com objetos do seu nicho em adesivo e manchete que mistura fontes." },
  costura: { name: "Ateliê", blurb: "Jeans, xadrez, remendo em estrela, etiqueta bordada e bastidor, com objetos do seu nicho costurados na página." },
  setenta: { name: "Anos 70", blurb: "Arcos, raios de sol, disco, televisão e letreiro em cores quentes, com letra gorda arredondada." },
  colagem: { name: "Colagem editorial", blurb: "Campos chapados, manchete condensada, tarjas e asteriscos." },
  duo: { name: "Duotone elétrico", blurb: "Foto em duas cores, rosa e azul, e numerais gigantes." },
  numerada: { name: "Numerada", blurb: "Número na frente, recorte P&B e uma forma de cor atrás." },
  rosa: { name: "Rosa & Bordô", blurb: "Serifa com uma palavra cursiva, balões e post-its." },
  datilo: { name: "Máquina de escrever", blurb: "Cinza, preto e vermelho, tarja preta e rabiscos à mão." },
  poster: { name: "Pôster & Recortes", blurb: "Celular com balões, papel rasgado, stickers e objetos desenhados." },
  zine: { name: "Zine & Papelaria", blurb: "Cupom fiscal, ingresso, polaroide, letras recortadas e mural." },
};

export function packName(family: StyleFamily): string {
  return PACK_INFO[family]?.name ?? STYLE_FAMILIES.find(f => f.id === family)?.shortLabel ?? family;
}

/** Modelos de uma família, no formato pedido primeiro (os outros formatos vêm depois). */
export function familyTemplates(family: StyleFamily, format?: TemplateFormatKind): StarterTemplate[] {
  const own = STARTER_TEMPLATES.filter(t => t.family === family);
  if (!format) return own;
  return [...own.filter(t => t.format === format), ...own.filter(t => t.format !== format)];
}

/** A paleta que os modelos da família usam (a do primeiro modelo), para o que a IA gerar nesse estilo. */
export function familyPaletteId(family: StyleFamily): string | undefined {
  return STARTER_TEMPLATES.find(t => t.family === family)?.paletteId;
}

/**
 * O modelo com o título da primeira página trocado pelo texto de quem está escolhendo,
 * para comparar os estilos com o próprio assunto. Não altera o modelo original.
 */
export function templateWithTitle(template: StarterTemplate, title: string): StarterTemplate {
  const text = title.trim();
  if (!text) return template;
  const blocks = structuredClone(template.blocks);
  const first = blocks[0];
  if (first?.props) {
    if (typeof first.props.title === "string") first.props.title = text;
    else if (typeof first.props.quote === "string") first.props.quote = text;
  }
  return { ...template, blocks };
}
