import sizes from "@/content/social/cenas-3d.json";
import type { SlideLook } from "./canvas";
import { DENTRO_COVERS, DENTRO_IDEAS } from "./ideiasDentro";
import { MEIA_COVERS, MEIA_IDEAS } from "./ideiasMeia";
import { MUSEU_COVERS, MUSEU_IDEAS } from "./ideiasMuseu";
import { ACHADO_COVERS, ACHADO_IDEAS } from "./ideiasAchado";
import { TECLA_COVERS, TECLA_IDEAS } from "./ideiasTecla";
import { NATUREZA_COVERS, NATUREZA_IDEAS } from "./ideiasNatureza";
import { PRAZER_COVERS, PRAZER_IDEAS } from "./ideiasPrazer";
import { NO_PRICE, NO_PRICE_MARK, PRECO_COVERS, PRECO_IDEAS } from "./ideiasPreco";
import { DIA_COVERS, DIA_IDEAS, DIA_NICHE } from "./ideiasDia";
import { VOZ_COVERS, VOZ_IDEAS } from "./ideiasVoz";
import { FIGURINHA_COVERS, FIGURINHA_IDEAS } from "./ideiasFigurinha";
import { GENTE_COVERS, GENTE_IDEAS } from "./ideiasGente";
import { METAFORA_COVERS, METAFORA_IDEAS } from "./ideiasMetafora";
import { scenesOf } from "./scenePhotos";
import { RETRATO_COVERS, RETRATO_IDEAS } from "./ideiasRetrato";

/**
 * Ideia em Cena: cada história parte de uma frase com tensão e de uma cena que prova a frase. O mesmo
 * objeto muda de estado de página em página. Cena, cor e fonte são da história e não mudam com o nicho;
 * o que muda é a frase da capa, a lista e o convite.
 */
export type IdeaId = "sussurro" | "folga" | "basta" | "angulo" | "alicerce" | "umso" | "demora" | "limpo" | "acervo" | "redoma" | "emenda" | "vago" | "visita" | "rascunho" | "detalhe" | "calma" | "sites" | "salvos" | "indico" | "menos" | "ferramenta" | "antes" | "degraca" | "costume" | "repete" | "igual" | "maisuma" | "amanha" | "porque" | "tododia" | "denovo" | "voltei" | "pavio" | "ratoeira" | "castelo" | "gelo" | "pirulito" | "toco" | "ovo" | "telefone" | "oi" | "equipe" | "rotina" | "comeco" | "achismo" | "jogo" | "combinado" | "motivo" | "escada" | "marca" | "torre" | "gaiola" | "novelo" | "relogio" | "papel" | "fosforo" | "lupa" | "tijolos" | "chaves" | "cadeiras" | "boneca" | "trav" | "cabeca" | "porta" | "micanga" | "cromo" | "abas" | "vitrine" | "cobra" | "zap" | "derrete" | "riso" | "brilha" | "fumaca" | "recado" | "santo" | "outdoor" | "cartola" | "maquina" | "monitor" | "balde" | "latas" | "anzol" | "pedra" | "esconde" | "deboche" | "pedaco" | "segredo" | "susto" | "extra" | "trono" | "festa" | "fala" | "aceso" | "colo" | "tamanho" | "eco" | "agora" | "ginga" | "salto" | "cafezinho" | "rua" | "folego" | "ceu" | "domingo" | "juntas" | "offline" | "espelho" | "liquida" | "chegada" | "combo" | "entrega" | "ultimas" | "cupom" | "valor" | "volte";
export type Pair = readonly [title: string, body: string];

export type Idea = {
  id: IdeaId;
  paletteId: string;
  typeSet: string;
  /** Quantas cenas a história tem (`ideias/<id>-<n>.webp`). */
  scenes: number;
  /** Retratos recortados (`recortes/<id>.webp`) das histórias de pessoa, no lugar das cenas. */
  cuts?: readonly string[];
  /** Fotos inteiras da história (`photos/cena-<id>.webp`), com o recorte da frente em `frente/<id>.webp`. */
  shots?: readonly string[];
  /** O que cada cena diz, da segunda em diante; a última é o fecho. */
  beats: readonly Pair[];
  /** Frases soltas para post único e stories. */
  phrases: readonly Pair[];
  compare: readonly [title: string, wrongLabel: string, wrong: string, rightLabel: string, right: string];
  /** A palavra que se repete na fita e na cascata, e os recados que apontam para o objeto (Por Dentro). */
  word?: string;
  notes?: readonly string[];
  /** A pessoa da capa troca pela do nicho quando ele tem recorte próprio (`DIA_NICHE`). */
  own?: boolean;
  /** Fotos por nicho desta história, no lugar de `DIA_NICHE`. */
  nichePhotos?: Record<string, { shots: readonly string[]; cuts: readonly string[] }>;
  /** As fotos da história são as do nicho, todas, para páginas com mais de uma. */
  nicheScenes?: true;
  /** Com `nicheScenes`: a pessoa recortada de cada nicho, que entra depois das fotos. */
  nicheCuts?: Record<string, string>;
  /** Passos próprios de cada nicho, quando a história indica coisas de verdade. */
  byNiche?: Record<string, readonly Pair[]>;
  /** Textos dos nichos que não anunciam preço nem desconto (`NO_PRICE`). */
  calm?: Pick<Idea, "beats" | "phrases" | "compare">;
  /** Textos do nicho de manifesto, que não vende nada. */
  cause?: Pick<Idea, "beats" | "phrases" | "compare">;
};

export const IDEAS: readonly Idea[] = [
  {
    id: "escada", paletteId: "ide_telha", typeSet: "degrau", scenes: 5,
    beats: [
      ["Força você tem", "Quem cai sempre no mesmo ponto não está sem vontade. Está sem uma etapa."],
      ["Olhe para o vão", "O problema quase nunca é o topo. É o que ficou para trás e ninguém conferiu."],
      ["Encaixe a peça que falta", "Volte um passo e resolva só ele. O resto da escada já estava pronto."],
      ["Agora suba", "Com o degrau no lugar, o caminho é o mesmo. Só que dá pé."],
    ],
    phrases: [["Não falta força. Falta um degrau.", "Volte uma etapa antes de tentar de novo"], ["Voltar um degrau também é subir", "Guarde para o dia em que travar"]],
    compare: ["O mesmo salto, outra escada", "Sem a etapa", "Tentar mais forte e cair no mesmo lugar.", "Com a etapa", "Voltar, encaixar o que falta e seguir."],
  },
  {
    id: "marca", paletteId: "ide_marca", typeSet: "marcador", scenes: 5,
    beats: [
      ["A tinta vaza, a ideia não fica", "Marcar tudo dá a sensação de avanço. Só mostra por onde o olho passou."],
      ["Feche tudo e tente lembrar", "O que você escreve sem olhar é o que ficou. O branco mostra onde voltar."],
      ["Sobrou uma linha", "É ela que resume o resto. Se só uma coisa pudesse ficar, seria esta."],
      ["Marque menos", "Destaque é escolha. Guarde a tinta para o que muda alguma coisa."],
    ],
    phrases: [["Se tudo é importante, nada é", "Escolha uma linha só"], ["Uma linha marcada vale mais que a página inteira", "Escolha a sua hoje"]],
    compare: ["O que o destaque faz", "Tudo pintado", "O olho não sabe onde parar.", "Uma linha", "A ideia principal aparece sozinha."],
  },
  {
    id: "torre", paletteId: "ide_garrafa", typeSet: "apostila", scenes: 5,
    beats: [
      ["Divida a pilha", "Quatro montes menores somam a mesma altura. A diferença é que você alcança cada um."],
      ["Pegue só a parte um", "As outras continuam lá amanhã. Hoje existe uma tarefa, e ela tem fim."],
      ["Cada parte vira degrau", "O que você termina sustenta o que vem depois."],
      ["Pronto, dá para sentar", "O tamanho era o mesmo. O que mudou foi o jeito de chegar."],
    ],
    phrases: [["Não é muita coisa. É tudo de uma vez.", "Separe em partes que terminam"], ["Hoje, só a parte um", "O resto espera a vez dele"]],
    compare: ["A mesma pilha, em outra altura", "Tudo junto", "Uma torre que ninguém alcança.", "Em partes", "Degraus na altura do seu passo."],
  },
  {
    id: "gaiola", paletteId: "ide_rosa", typeSet: "conversa", scenes: 5,
    beats: [
      ["A porta nunca teve chave", "O que segura a frase é o medo de errar, e ele diminui com o uso."],
      ["Comece por uma frase curta", "Pequena, simples e em voz alta. Ela só precisa sair."],
      ["Alguém sempre responde", "A conversa ensina o que o ensaio sozinho não consegue."],
      ["Gaiola vazia é bom sinal", "Quem fala com sotaque, pausa e tropeço já está do lado de fora."],
    ],
    phrases: [["O que você não diz também ocupa espaço", "Abra a porta com uma frase"], ["A frase perfeita está presa. Solte a possível.", "Diga hoje, do jeito que der"]],
    compare: ["A mesma frase, do lado de fora", "Presa", "Ensaiada mil vezes, nunca dita.", "Solta", "Imperfeita, ouvida e respondida."],
  },
  {
    id: "novelo", paletteId: "ide_cobalto", typeSet: "fio", scenes: 5,
    beats: [
      ["Puxe uma ponta só", "Não precisa entender o nó inteiro. Escolha por onde começar."],
      ["O nó vira volta", "Com a primeira ponta solta, o que parecia confusão mostra uma ordem."],
      ["Agora cabe na mão", "É o mesmo fio, do mesmo tamanho. Só está no lugar."],
      ["Do começo ao fim, uma linha", "Quando o caminho é claro, dá para ver aonde ele chega."],
    ],
    phrases: [["Não é difícil. Está embolado.", "Ache a ponta e puxe devagar"], ["Todo nó tem uma ponta", "Procure a sua antes de cortar"]],
    compare: ["O mesmo fio, em outra ordem", "Embolado", "Tudo parece ligado a tudo.", "Em ordem", "Uma coisa puxa a próxima."],
  },
  {
    id: "relogio", paletteId: "ide_bordo", typeSet: "confeito", scenes: 5,
    beats: [
      ["Tire só uma fatia", "Ninguém come o bolo inteiro de uma vez. Com o tempo é igual."],
      ["Fatia pequena termina", "Meia hora com começo e fim rende mais que a tarde livre que nunca chega."],
      ["Três fatias já são uma semana", "Marque os dias possíveis e deixe os outros em paz."],
      ["O dia continua inteiro", "Você não precisava de mais horas. Precisava de um pedaço reservado."],
    ],
    phrases: [["Você não precisa do dia inteiro", "Reserve uma fatia dele"], ["Tempo livre não aparece. Se corta.", "Escolha a fatia de hoje"]],
    compare: ["As mesmas 24 horas, cortadas", "Esperando sobrar", "O dia acaba antes da sua vez.", "Uma fatia", "Meia hora sua, com hora marcada."],
  },
  {
    id: "papel", paletteId: "ide_ceu", typeSet: "rascunho", scenes: 5,
    beats: [
      ["Rascunho ruim é um começo", "Só a página em branco não tem conserto."],
      ["Abra de novo o que você amassou", "Quase sempre há uma parte boa ali. Circule e siga por ela."],
      ["Mude a dobra, não o papel", "A mesma ideia com outra forma já sai do chão."],
      ["Ele voou por causa dos outros", "Cada tentativa amassada ensinou onde dobrar."],
    ],
    phrases: [["O primeiro não voa mesmo", "Dobre mais uma vez"], ["Todo avião já foi uma folha com medo", "Comece pela dobra torta"]],
    compare: ["O mesmo papel, outra dobra", "Amassado", "Joguei fora porque não ficou perfeito.", "Dobrado", "Mexi mais uma vez e ele voou."],
  },
  {
    id: "fosforo", paletteId: "ide_mostarda", typeSet: "faisca", scenes: 5,
    beats: [
      ["Uma queima a próxima", "Sem intervalo, o cansaço de segunda passa para a terça e segue."],
      ["Um passo fora da fila", "Uma pausa no lugar certo protege tudo o que vem depois."],
      ["Energia guardada também conta", "Descansar não é parar de produzir. É ter com o que acender amanhã."],
      ["Guarde alguns na caixa", "Você não precisa queimar todos hoje."],
    ],
    phrases: [["Descanso é o que impede o fogo de passar", "Saia da fila por um dia"], ["Você não precisa acender todos hoje", "Deixe alguns para amanhã"]],
    compare: ["A mesma semana, com um intervalo", "Sem pausa", "Um dia queima o seguinte.", "Com pausa", "O fogo para e o resto fica inteiro."],
  },
  { id: "lupa", paletteId: "ide_salvia", typeSet: "leitura", scenes: 1, beats: [["Chegue mais perto", "A resposta costuma estar no que você passou rápido."]], phrases: [["Você já leu. Só não viu.", "Volte ao trecho que pulou"]], compare: ["O mesmo texto, mais de perto", "Com pressa", "Passei os olhos e não achei.", "De perto", "Estava na linha do meio."] },
  { id: "tijolos", paletteId: "ide_areia", typeSet: "obra", scenes: 1, beats: [["Ponha mais um", "Um por dia não parece muito até virar parede."]], phrases: [["Hoje foi pouco. Mas foi.", "Mais um tijolo no lugar"]], compare: ["A mesma parede, outro ritmo", "De uma vez", "Vou fazer tudo no fim de semana.", "Um por dia", "Pus o de hoje e parei."] },
  { id: "chaves", paletteId: "ide_cobalto", typeSet: "abertura", scenes: 1, beats: [["Entenda a fechadura", "Quem sabe o que precisa abrir procura menos."]], phrases: [["Mais chaves não abrem mais portas", "Entenda a fechadura primeiro"]], compare: ["A mesma porta, menos chaves", "Todas as chaves", "Testei uma por uma, sem olhar.", "A certa", "Olhei a fechadura antes."] },
  { id: "cadeiras", paletteId: "ide_garrafa", typeSet: "apostila", scenes: 1, beats: [["Fale com quem ficou", "É dele que vem a resposta sobre os outros."]], phrases: [["Lugar vazio também é resposta", "Pergunte por que saíram"]], compare: ["A mesma sala, outra pergunta", "Antes", "Contei só quem chegou.", "Agora", "Olhei quem parou de vir."] },
  ...DENTRO_IDEAS,
  ...GENTE_IDEAS,
  ...RETRATO_IDEAS,
  ...METAFORA_IDEAS,
  ...FIGURINHA_IDEAS,
  ...MEIA_IDEAS, ...MUSEU_IDEAS, ...ACHADO_IDEAS, ...TECLA_IDEAS,
  ...NATUREZA_IDEAS,
  ...PRAZER_IDEAS,
  ...PRECO_IDEAS,
  ...DIA_IDEAS,
  ...VOZ_IDEAS,
];

export const ideaById = (id: string | undefined): Idea => IDEAS.find(i => i.id === id) ?? IDEAS[0]!;

/** A história com os textos que servem ao nicho. */
export const ideaTexts = (idea: Idea, nicheId: string): Pick<Idea, "beats" | "phrases" | "compare"> =>
  idea.byNiche?.[nicheId] ? { ...idea, beats: idea.byNiche[nicheId]! } : (nicheId === "manifesto" ? idea.cause : undefined) ?? (NO_PRICE.has(nicheId) ? idea.calm : undefined) ?? idea;

/* ---------------------------------------------------------------- cenas */

const PREFIX = "ideia-";
const DIR = "/studio-resources/ideias/";
export const ideaSceneId = (idea: Idea, n: number) => `${PREFIX}${idea.id}-${n}`;
/** Todas as cenas, para teste e para a lista de exemplo. */
export const IDEA_SCENES: readonly string[] = IDEAS.flatMap(i => Array.from({ length: i.scenes }, (_, n) => ideaSceneId(i, n + 1)));
export const isIdeaScene = (src: string) => src.startsWith(DIR);
/** Endereço das cenas pedidas, na ordem e com repetição: a lista tem uma cena por página. */
export const ideaUrls = (ids: string | undefined | null): string[] =>
  (ids ?? "").split(",").map(id => id.trim()).filter(id => IDEA_SCENES.includes(id)).map(id => `${DIR}${id.slice(PREFIX.length)}.webp`);

/** Cenas, fontes e nada mais: a cor vem da paleta da história. */
export const ideaLook = (idea: Idea, scenes: readonly number[] = Array.from({ length: idea.scenes }, (_, i) => i + 1), niche?: { id: string; seed: number }): SlideLook => {
  if (idea.nicheScenes) {
    const all = scenesOf(niche?.id), at = (niche?.seed ?? 0) % all.length;
    return { typeSet: idea.typeSet, photos: [...[...all.slice(at), ...all.slice(0, at)].slice(0, 8), ...(idea.nicheCuts ? [`corte-${idea.nicheCuts[niche?.id ?? "geral"] ?? idea.nicheCuts.geral}`] : [])].join(",") };
  }
  // Nas histórias com foto inteira, o nicho que tem foto própria usa a dele.
  const own = (idea.shots || idea.own) && niche ? (idea.nichePhotos ?? DIA_NICHE)[niche.id] : undefined, turn = (list: readonly string[]) => [list[(niche?.seed ?? 0) % list.length]!];
  const cuts = own ? turn(own.cuts) : idea.cuts, shots = own && idea.shots ? turn(own.shots) : idea.shots ?? [];
  return { typeSet: idea.typeSet, photos: cuts ? [...cuts.map(id => `corte-${id}`), ...shots.map(id => `cena-${id}`), ...(idea.calm && niche && (NO_PRICE.has(niche.id) || niche.id === "manifesto") ? [NO_PRICE_MARK] : [])].join(",") : scenes.map(n => ideaSceneId(idea, n)).join(",") };
};

/* ---------------------------------------------------------------- a frase da capa em cada nicho */

export const IDEA_COVERS: Record<IdeaId, Record<string, Pair>> = {
  escada: {
    manifesto: ["A culpa não é sua. Tiraram o degrau.", "Oportunidade também se constrói"],
    geral: ["Você não é ruim nisso. Pularam um degrau.", "E dá para voltar nele"],
    creator: ["Seu perfil não travou. Faltou um degrau.", "A etapa entre postar e vender"],
    contabilidade: ["Vender mais não resolve um degrau que falta", "Confira o preço antes da meta"],
    idiomas: ["Você não é ruim em inglês. Pularam o básico.", "E ninguém te avisou"],
    estetica: ["O produto é bom. A etapa antes dele sumiu.", "Tratamento caro em pele sem rotina"],
    psicologia: ["Você não é fraco. O degrau é que sumiu.", "Nem todo tropeço é falta de vontade"],
    nutricao: ["Não faltou força. Faltou o jantar de terça.", "A etapa que toda dieta pula"],
    arquitetura: ["A obra não atrasou. Pularam o projeto.", "O degrau mais barato de todos"],
    advocacia: ["O problema não foi o acordo. Foi o que faltou nele.", "A etapa que evita o processo"],
    fitness: ["Você não é fraco. Pulou uma carga.", "O degrau entre o leve e o pesado"],
    confeitaria: ["Sua massa não é difícil. Você pulou o descanso.", "O degrau que ninguém filma"],
    moda: ["Não falta roupa. Falta a peça do meio.", "O degrau entre a calça e o blazer"],
    pet: ["Ele não é teimoso. Você pulou uma etapa.", "Ninguém começa pelo passeio sem guia"],
    enem: ["Você não escreve mal. Pulou o projeto de texto.", "O degrau entre o tema e a tese"],
    exatas: ["Você não é ruim em matemática. Pulou uma etapa.", "E ela costuma ser do sétimo ano"],
    concursos: ["Não faltou estudo. Faltou a base.", "O degrau que o edital não avisa"],
    reforco: ["Ele não desaprendeu. Ficou um degrau para trás.", "Um conteúdo antigo trava o novo"],
    cursos: ["Seu aluno não desistiu. Caiu na aula três.", "Procure o degrau que falta"],
  },
  marca: {
    manifesto: ["Nem tudo é prioridade. Gente é.", "Marque o que importa primeiro"],
    geral: ["Se tudo é importante, nada é", "O destaque que não destaca"],
    creator: ["Você destacou tudo. Ninguém viu nada.", "Uma ideia por post"],
    contabilidade: ["Sua planilha tem dez cores e nenhuma resposta", "Marque só o que decide"],
    idiomas: ["Você não aprendeu a palavra. Você pintou.", "Grifar não é falar"],
    estetica: ["Dez ativos na pele. Nenhum fazendo efeito.", "Escolha o que tratar primeiro"],
    psicologia: ["Quando tudo é urgente, você some da lista", "Escolha uma linha para hoje"],
    nutricao: ["Se tudo é proibido, nada fica claro", "Mude uma linha do prato"],
    arquitetura: ["Uma parede de destaque. Não quatro.", "O olho precisa de um lugar para parar"],
    advocacia: ["O contrato inteiro grifado. A cláusula, não lida.", "Ache a linha que importa"],
    fitness: ["Você treinou tudo. E não evoluiu nada.", "Escolha o foco do mês"],
    confeitaria: ["Se o bolo tem tudo, tem gosto de quê?", "Um sabor no comando"],
    moda: ["Tudo chama atenção. Nada fica na memória.", "Uma peça por look"],
    pet: ["Dez comandos por dia. Ele não guardou nenhum.", "Ensine uma palavra por vez"],
    enem: ["Você não estudou. Você pintou o livro.", "O que fica quando a tinta seca"],
    exatas: ["Você grifou a fórmula. A conta continua lá.", "Exatas se estuda com lápis"],
    concursos: ["A lei seca inteira de amarelo. E agora?", "Marcar não é memorizar"],
    reforco: ["O caderno está colorido. A dúvida, intacta.", "Peça para ele explicar sem olhar"],
    cursos: ["Sua aula tem cem destaques. O aluno guardou zero.", "Uma ideia por vídeo"],
  },
  torre: {
    manifesto: ["Quem está embaixo segura a pilha", "E quase nunca aparece na foto"],
    geral: ["Você não consegue nem sentar para começar", "Porque a pilha está inteira"],
    creator: ["Um mês de conteúdo. Hoje. De uma vez.", "Não admira que você não comece"],
    contabilidade: ["Doze meses de nota numa gaveta só", "E o prazo é sexta"],
    idiomas: ["Fluência até dezembro. A pilha inteira.", "Comece por uma conversa"],
    estetica: ["Rotina de doze passos. Você parou no segundo.", "Três já resolvem"],
    psicologia: ["Resolver a vida inteira na segunda-feira", "Ninguém alcança essa cadeira"],
    nutricao: ["Dieta, treino, água, sono. Tudo na segunda.", "Comece por um deles"],
    arquitetura: ["Reformar a casa toda. Morando nela.", "Um cômodo por vez"],
    advocacia: ["Uma pasta, dez anos de papel", "Separe antes de procurar ajuda"],
    fitness: ["Voltar a treinar seis vezes por semana", "Volte para duas"],
    confeitaria: ["Cem doces para sábado. Hoje é sexta.", "Divida a produção"],
    moda: ["Arrumar o guarda-roupa inteiro num domingo", "Uma gaveta já muda a semana"],
    pet: ["Banho, tosa, vacina e adestramento no mesmo dia", "Ele também precisa de partes"],
    enem: ["A matéria do ano inteiro na última semana", "Escolha a parte um"],
    exatas: ["Cinquenta exercícios. Você não fez nenhum.", "Faça três"],
    concursos: ["O edital não é grande. Ele está empilhado.", "Edital aberto? Divida primeiro"],
    reforco: ["Um bimestre inteiro na véspera da prova", "Dá para dividir com ele"],
    cursos: ["Seu curso assusta antes da primeira aula", "Mostre só o módulo um"],
  },
  gaiola: {
    manifesto: ["Calaram a pergunta, não o problema", "Abra a conversa"],
    geral: ["Você sabe o que dizer. Só não solta.", "A frase está pronta há dias"],
    creator: ["Seu melhor vídeo está preso no rascunho", "Desde março"],
    contabilidade: ["Você sabe que cobra pouco. Só não fala.", "O reajuste mora na garganta"],
    idiomas: ["Seu inglês existe. Só não sai.", "Você entende tudo e responde yes"],
    estetica: ["A dúvida que você não conta na consulta", "Ela muda o tratamento"],
    psicologia: ["Está tudo bem, você disse. De novo.", "A frase que ficou presa"],
    nutricao: ["Você tem fome e diz que não quer", "Comer também se conversa"],
    arquitetura: ["Você odiou a sala. E disse que ficou ótima.", "Fale antes da obra"],
    advocacia: ["Você assinou com uma dúvida na garganta", "Pergunte antes da caneta"],
    fitness: ["Doeu, e você não avisou o professor", "Falar também é técnica"],
    confeitaria: ["Você faz o bolo. Só não fala o preço.", "Diga o valor sem pedir desculpa"],
    moda: ["Aquela roupa é a sua cara. E está na etiqueta.", "Vista antes da ocasião"],
    pet: ["Ele está falando. Você ouve só o latido.", "Aprenda a ler o resto"],
    enem: ["Você tem opinião. Ela só não chega ao papel.", "Fale em voz alta primeiro"],
    exatas: ["A pergunta que você não fez em sala", "Metade da turma tinha a mesma"],
    concursos: ["Você sabe a matéria. Na oral, ela some.", "Treine em voz alta"],
    reforco: ["Entendeu? Ele disse que sim.", "A dúvida ficou presa"],
    cursos: ["Você sabe ensinar. Só não aperta gravar.", "A primeira aula pode ser curta"],
  },
  novelo: {
    manifesto: ["Parece complicado para você desistir", "Puxe um fio de cada vez"],
    geral: ["Não é complicado. Está embolado.", "Ache a ponta"],
    creator: ["Você fala de tudo. Ninguém sabe do quê.", "Escolha um fio para o perfil"],
    contabilidade: ["Conta da casa, conta da empresa, um nó só", "Comece separando uma"],
    idiomas: ["Verbo, tempo, phrasal, exceção. Um nó.", "Puxe uma frase por vez"],
    estetica: ["Seis produtos, nenhuma ordem", "O nó da sua prateleira"],
    psicologia: ["Não é um problema enorme. São vários embolados.", "Puxe um fio de cada vez"],
    nutricao: ["Cada vídeo diz uma coisa. Você almoça o quê?", "Volte ao prato simples"],
    arquitetura: ["Pedreiro, prazo, piso, pintor. Um nó.", "O projeto é a ponta"],
    advocacia: ["Herança não é briga. É fio embolado.", "Existe uma ponta para puxar"],
    fitness: ["Dez treinos salvos e nenhum plano", "Escolha um e siga até o fim"],
    confeitaria: ["Pedido no direct, no bloco e na cabeça", "Um lugar só para tudo"],
    moda: ["Armário cheio, ideia embolada", "Comece por três peças"],
    pet: ["Cada um da casa ensina uma regra", "Ele só segue o nó"],
    enem: ["Suas ideias são boas. Estão emboladas.", "O projeto de texto é a ponta"],
    exatas: ["O problema não é difícil. É comprido.", "Ache o primeiro dado"],
    concursos: ["Dez materiais, nenhum caminho", "Escolha um fio e vá até a prova"],
    reforco: ["Não é preguiça. É matéria embolada.", "Ache onde o nó começou"],
    cursos: ["Seu curso não precisa de cem aulas", "Precisa de uma linha"],
  },
  relogio: {
    manifesto: ["Seu tempo virou lucro de quem?", "Descanso também é pauta"],
    geral: ["Você não está sem tempo. Está esperando sobrar.", "Corte uma fatia"],
    creator: ["Conteúdo não toma o dia. Toma uma fatia.", "Se ela tiver hora marcada"],
    contabilidade: ["Meia hora por semana evita o susto do mês", "A fatia do financeiro"],
    idiomas: ["Inglês cabe entre o café e o ônibus", "Quinze minutos por dia"],
    estetica: ["Sua pele pede três minutos. Não um spa.", "A fatia da noite"],
    psicologia: ["Sobrou um tempo para você? Não sobra.", "Se reserva"],
    nutricao: ["Você tem tempo de cozinhar. Uma fatia.", "Domingo, uma hora, cinco almoços"],
    arquitetura: ["Uma hora de conversa poupa um mês de obra", "A fatia mais barata"],
    advocacia: ["Dez minutos de leitura. Anos de dor de cabeça.", "Leia antes de assinar"],
    fitness: ["Trinta minutos. O resto do dia é seu.", "Treino curto também conta"],
    confeitaria: ["Um dia para massa. Outro para recheio.", "Fatie a semana, não só o bolo"],
    moda: ["Dez minutos no domingo. Cinco looks prontos.", "A fatia que salva a segunda"],
    pet: ["Ele passa o dia esperando a sua fatia", "Vinte minutos sem celular"],
    enem: ["Você não precisa estudar o dia inteiro", "Precisa de uma fatia que se repete"],
    exatas: ["Trinta minutos de conta, todo dia", "Ganham do domingo inteiro"],
    concursos: ["Trabalha oito horas? Ainda há uma fatia.", "E ela é suficiente para começar"],
    reforco: ["Vinte minutos de lição. Sem briga.", "O resto da tarde é dele"],
    cursos: ["Seu aluno tem quinze minutos. Sua aula, duas horas.", "Corte em fatias"],
  },
  papel: {
    manifesto: ["A lei foi amassada. A luta não.", "Dá para abrir de novo"],
    geral: ["O primeiro sai torto. É para sair.", "Ninguém acerta de primeira"],
    creator: ["Seu primeiro vídeo vai ser ruim. Poste.", "O décimo depende dele"],
    contabilidade: ["Seu primeiro orçamento vai errar. Faça.", "O segundo já erra menos"],
    idiomas: ["Fale errado, mas fale até o fim", "A correção vem depois"],
    estetica: ["A rotina certa não veio na primeira compra", "Ajuste sem jogar tudo fora"],
    psicologia: ["Recomeçar não apaga o que você tentou", "Desamasse antes de desistir"],
    nutricao: ["Furou a dieta? Não amasse a semana.", "A próxima refeição conta"],
    arquitetura: ["Toda casa boa já foi lixo na prancheta", "A versão três é a que fica"],
    advocacia: ["O primeiro acordo é um rascunho", "Mexa nele antes de assinar"],
    fitness: ["O primeiro treino é feio. Vá mesmo assim.", "Forma vem depois da frequência"],
    confeitaria: ["O primeiro macaron racha. O décimo também.", "Anote o que mudou"],
    moda: ["Errou o look? Você está mais perto do seu.", "Estilo é tentativa"],
    pet: ["Hoje ele fez no tapete. Amanhã, no lugar.", "Adestrar é repetir"],
    enem: ["Travou na introdução? Escreva feio.", "Mas escreva até o fim"],
    exatas: ["Errar a conta faz parte da conta", "Guarde o erro e refaça"],
    concursos: ["Reprovar é um rascunho", "Desamasse a prova e leia de novo"],
    reforco: ["Não apague o erro dele", "É ali que a aula começa"],
    cursos: ["Grave a aula ruim. Ela ensina a próxima.", "Todo curso bom teve a versão um"],
  },
  fosforo: {
    manifesto: ["Cansaço de quem trabalha não é preguiça", "É falta de descanso"],
    geral: ["Você não está com preguiça. Está queimado.", "E passando fogo para amanhã"],
    creator: ["Postar todo dia até não sobrar nada", "Pausa também é calendário"],
    contabilidade: ["Quem faz tudo sozinho queima junto com o caixa", "Tire uma tarefa da fila"],
    idiomas: ["Três horas num dia. Nenhuma no resto do mês.", "Não queime a vontade de uma vez"],
    estetica: ["Ácido todo dia não é cuidado. É incêndio.", "Dê folga para a pele"],
    psicologia: ["Você descansa ou só desmaia?", "Cansaço passa de um dia para o outro"],
    nutricao: ["Pular o almoço acende a noite", "Uma refeição protege a outra"],
    arquitetura: ["Um prazo impossível queima todos os outros", "Deixe folga no cronograma"],
    advocacia: ["Uma resposta com raiva acende dez problemas", "Espere um dia"],
    fitness: ["O músculo cresce no dia em que você para", "Descanso é treino"],
    confeitaria: ["Aceitar todos os pedidos queima a cozinha", "Feche a agenda antes"],
    moda: ["Uma compra por impulso acende a próxima", "Espere um dia na sacola"],
    pet: ["Brincar até cair também cansa ele", "Todo cão precisa de pausa"],
    enem: ["Estudar até apagar não é dedicação", "O descanso guarda a matéria"],
    exatas: ["A décima lista seguida só ensina a errar", "Pare na oitava"],
    concursos: ["São meses de prova. Não queime em uma semana.", "Marque a folga no plano"],
    reforco: ["Escola, inglês, natação, reforço. E ele?", "Criança também queima"],
    cursos: ["Lançamento atrás de lançamento até apagar", "Deixe um mês de respiro"],
  },
  lupa: {
    manifesto: ["Olhe de perto quem paga a conta", "O detalhe mora no fim da página"],
    geral: ["A resposta já estava na sua frente", "Faltou chegar perto"],
    creator: ["Seu próximo post está nos seus comentários", "Leia de novo, com calma"],
    contabilidade: ["O dinheiro some nas linhas pequenas", "Olhe as tarifas do extrato"],
    idiomas: ["Você ouviu a frase. Perdeu a palavrinha.", "É ela que muda o sentido"],
    estetica: ["Leia a parte de trás do frasco", "A frente é só propaganda"],
    psicologia: ["A irritação de hoje começou antes", "Olhe um pouco mais de perto"],
    nutricao: ["O açúcar tem outro nome no rótulo", "Procure na lista de ingredientes"],
    arquitetura: ["A boa reforma se decide na tomada", "O detalhe que ninguém olha"],
    advocacia: ["A multa mora na letra pequena", "Leia a cláusula inteira"],
    fitness: ["Dois centímetros mudam o exercício inteiro", "Ajuste antes de aumentar"],
    confeitaria: ["A receita dizia temperatura ambiente", "Era a linha mais importante"],
    moda: ["Boa roupa se reconhece pelo avesso", "Olhe a costura"],
    pet: ["Ele avisou. Foi na orelha.", "Os sinais são pequenos"],
    enem: ["Sua tese está escondida no texto", "Os motivadores já deram a pista"],
    exatas: ["O dado que falta está no enunciado", "Leia de novo, com lápis"],
    concursos: ["A questão era fácil. Tinha um exceto.", "Circule antes de responder"],
    reforco: ["Ele sabe a conta. Não leu a pergunta.", "Leiam juntos, em voz alta"],
    cursos: ["Seu aluno já disse o que quer aprender", "Está nas dúvidas repetidas"],
  },
  tijolos: {
    manifesto: ["Direito nenhum caiu do céu", "Foi posto um por um"],
    geral: ["Hoje foi pouco. Mas foi.", "Parede se faz assim"],
    creator: ["Trinta posts depois, alguém reparou", "Os outros vinte e nove eram a parede"],
    contabilidade: ["Reserva não se junta. Se empilha.", "Um pouco por mês"],
    idiomas: ["Uma palavra por dia parece nada", "Até você precisar dela"],
    estetica: ["Protetor hoje. Pele daqui a dez anos.", "Um tijolo por manhã"],
    psicologia: ["Você levantou da cama. Conta.", "Tem dia que o tijolo é esse"],
    nutricao: ["Uma fruta não muda nada. Trinta mudam.", "Ponha a de hoje"],
    arquitetura: ["Casa boa se faz decisão por decisão", "Qual é a desta semana?"],
    advocacia: ["Guarde o comprovante de hoje", "Prova se constrói aos poucos"],
    fitness: ["Você foi. Era só isso que precisava.", "Mais um tijolo"],
    confeitaria: ["Clientela se faz de um bolo por vez", "Capriche no de hoje"],
    moda: ["Bom guarda-roupa leva anos", "Uma peça certa por estação"],
    pet: ["Cinco minutos de treino por dia", "É assim que ele aprende"],
    enem: ["Um parágrafo por dia chega a novembro", "Escreva o de hoje"],
    exatas: ["Três exercícios hoje. Mil até a prova.", "Só faça os três"],
    concursos: ["Constância passa na frente da pressa", "Assente o tijolo de hoje"],
    reforco: ["Ele leu uma página. Comemore.", "Amanhã são duas"],
    cursos: ["Grave uma aula por semana", "Em três meses, um curso"],
  },
  chaves: {
    manifesto: ["Tem casa sem gente e gente sem casa", "Moradia também é chave"],
    geral: ["Você não precisa de mais chaves", "Precisa entender a porta"],
    creator: ["Mais um aplicativo não vai abrir seu perfil", "Entenda quem está do outro lado"],
    contabilidade: ["Antes do empréstimo, ache a fechadura", "Por que o caixa fecha no vermelho?"],
    idiomas: ["Decorar mil palavras não abre a conversa", "Aprenda as cem que se repetem"],
    estetica: ["Outro sérum não é a resposta", "Primeiro, descubra o que a pele tem"],
    psicologia: ["Conselho pronto não serve na sua porta", "A sua tem outro formato"],
    nutricao: ["A dieta dela não abre a sua porta", "Seu corpo tem outra fechadura"],
    arquitetura: ["Não copie a sala do vizinho", "A sua planta pede outra chave"],
    advocacia: ["Modelo de internet não fecha contrato", "Cada caso tem a sua fechadura"],
    fitness: ["O treino dele não serve para você", "Comece pelo seu objetivo"],
    confeitaria: ["Mais uma forma não melhora o bolo", "Conheça o seu forno"],
    moda: ["Comprar mais não abre o armário", "Descubra o que você veste mesmo"],
    pet: ["Grito não é a chave", "Descubra o que ele quer dizer"],
    enem: ["Repertório decorado não abre qualquer tema", "Entenda a proposta primeiro"],
    exatas: ["Pare de decorar fórmula", "Entenda o que ela abre"],
    concursos: ["Mais um material não abre a prova", "Conheça a banca"],
    reforco: ["Mais lição não resolve", "Descubra onde ele travou"],
    cursos: ["Mais bônus não vende o curso", "Entenda o que o aluno quer abrir"],
  },
  ...DENTRO_COVERS,
  ...GENTE_COVERS,
  ...(RETRATO_COVERS as Record<"cobra" | "zap" | "derrete" | "riso" | "brilha" | "fumaca" | "recado" | "santo", Record<string, Pair>>),
  ...(FIGURINHA_COVERS as Record<"esconde" | "deboche" | "pedaco" | "segredo" | "susto" | "extra" | "trono" | "festa", Record<string, Pair>>),
  ...MEIA_COVERS, ...MUSEU_COVERS, ...ACHADO_COVERS, ...TECLA_COVERS,
  ...NATUREZA_COVERS,
  ...(PRAZER_COVERS as Record<"oi" | "equipe" | "rotina" | "comeco" | "achismo" | "jogo" | "combinado" | "motivo", Record<string, Pair>>),
  ...(PRECO_COVERS as Record<"liquida" | "chegada" | "combo" | "entrega" | "ultimas" | "cupom" | "valor" | "volte", Record<string, Pair>>),
  ...(DIA_COVERS as Record<"cafezinho" | "rua" | "folego" | "ceu" | "domingo" | "juntas" | "offline" | "espelho", Record<string, Pair>>),
  ...(VOZ_COVERS as Record<"fala" | "aceso" | "colo" | "tamanho" | "eco" | "agora" | "ginga" | "salto", Record<string, Pair>>),
  ...(METAFORA_COVERS as Record<"outdoor" | "cartola" | "maquina" | "monitor" | "balde" | "latas" | "anzol" | "pedra", Record<string, Pair>>),
  cadeiras: {
    manifesto: ["Quem decide por você está sentado onde?", "Puxe uma cadeira"],
    geral: ["Todo mundo começa. Quem fica?", "O meio é que decide"],
    creator: ["Mil seguidores. Um ficou até o fim.", "Fale com esse"],
    contabilidade: ["Cliente novo entra. O antigo saiu quando?", "Conte as duas portas"],
    idiomas: ["Em março, a sala fica vazia", "Seja quem continua"],
    estetica: ["A cliente veio uma vez. E depois?", "O retorno se combina no primeiro dia"],
    psicologia: ["Você está numa sala cheia e se sente assim", "Solidão não é falta de gente"],
    nutricao: ["Todo mundo começa em janeiro", "O prato de março é o que conta"],
    arquitetura: ["Oito lugares na mesa. Você usa dois.", "Projete para o dia comum"],
    advocacia: ["Na hora da reunião, só um lado tinha papel", "Leve o seu"],
    fitness: ["Janeiro lota. Março é seu.", "Apareça quando esvazia"],
    confeitaria: ["Vitrine cheia, balcão vazio", "Avise que o café está pronto"],
    moda: ["Dez pares no armário. Um nos pés.", "Olhe para o que você usa"],
    pet: ["A casa esvazia. Ele fica.", "Prepare o cão para ficar só"],
    enem: ["Em agosto, metade para", "Fique na cadeira"],
    exatas: ["Metade da turma desiste na primeira letra", "O x não morde"],
    concursos: ["Dez mil inscritos. Quantos estudaram?", "Sua concorrência é menor"],
    reforco: ["Ele está na sala. A atenção, não.", "Descubra quando ela saiu"],
    cursos: ["Por que o aluno some no meio?", "Olhe para a aula em que ele parou"],
  },
};

export const ideaCover = (idea: Idea, nicheId: string | undefined): Pair => IDEA_COVERS[idea.id][nicheId ?? ""] ?? IDEA_COVERS[idea.id].geral!;

/** Largura e altura do arquivo da cena, pelo id (`boneca-1`) ou pelo endereço. */
export function sceneSize(src: string): readonly [number, number] {
  const id = /([a-z]+-\d+)(?:\.webp)?$/.exec(src)?.[1] ?? "";
  return (sizes as unknown as Record<string, [number, number]>)[id] ?? [1000, 1000];
}
