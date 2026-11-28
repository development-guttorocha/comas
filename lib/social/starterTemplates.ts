import type { StyleFamily } from "./canvas";
import type { StudioBlockJson } from "./studioTypes";

export type StarterTemplate = {
  id: string;
  name: string;
  description: string;
  family: StyleFamily;
  paletteId: string;
  blocks: StudioBlockJson[];
};

/** Editable editorial starting points. Their example copy is replaced by the author. */
export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: "dica-rapida",
    name: "Dica rápida",
    description: "Uma ideia, um exemplo e um fechamento para salvar.",
    family: "pop",
    paletteId: "indigo_mostarda",
    blocks: [
      { type: "socialCover", props: { eyebrow: "DICA DE REDAÇÃO", title: "Uma troca que deixa sua frase mais clara", subtitle: "Veja o antes e o depois", cta: "Deslize para comparar →" } },
      { type: "socialBeforeAfter", props: { eyebrow: "NA PRÁTICA", title: "Diga com mais precisão", wrongLabel: "Antes", wrongText: "Esse tema é muito importante.", rightLabel: "Depois", rightText: "Esse tema afeta a rotina de milhares de estudantes.", note: "Troque uma afirmação vaga por uma ideia concreta." } },
      { type: "socialCta", props: { eyebrow: "PARA PRATICAR", title: "Qual frase você melhoraria?", body: "Escolha uma frase do seu texto e deixe a ideia mais específica.", buttonLabel: "Salve para revisar depois" } },
    ],
  },
  {
    id: "antes-depois",
    name: "Antes e depois",
    description: "Mostre uma transformação de texto em três páginas.",
    family: "editorial",
    paletteId: "terracota_historia",
    blocks: [
      { type: "socialCover", props: { eyebrow: "ANTES × DEPOIS", title: "Uma frase pode dizer mais", subtitle: "Pequenos ajustes mudam a leitura", cta: "Veja a comparação →" } },
      { type: "socialBeforeAfter", props: { eyebrow: "REESCRITA", title: "Saia do genérico", wrongLabel: "Primeira versão", wrongText: "A leitura é boa para as pessoas.", rightLabel: "Nova versão", rightText: "A leitura amplia o repertório usado para interpretar o mundo.", note: "Explique o efeito da ideia que você apresenta." } },
      { type: "socialChecklist", props: { eyebrow: "REVISE", title: "Antes de entregar", itemsJson: JSON.stringify(["A frase traz uma ideia específica?", "O exemplo sustenta o argumento?", "Há palavras que podem sair?"]), footerNote: "Volte ao seu texto com essas perguntas." } },
    ],
  },
  {
    id: "passo-a-passo",
    name: "Passo a passo",
    description: "Ensine um método em uma sequência curta.",
    family: "minimal",
    paletteId: "indigo_lavanda",
    blocks: [
      { type: "socialCover", props: { eyebrow: "MÉTODO", title: "Como revisar um parágrafo", subtitle: "Três perguntas para orientar a leitura", cta: "Comece pela primeira →" } },
      { type: "socialStep", props: { stepNumber: "01", eyebrow: "IDEIA", title: "Encontre a afirmação principal", body: "Leia a primeira frase e diga, em voz alta, o que o parágrafo quer defender." } },
      { type: "socialStep", props: { stepNumber: "02", eyebrow: "EVIDÊNCIA", title: "Procure a sustentação", body: "Identifique um exemplo ou explicação que ajude a sustentar a ideia." } },
      { type: "socialStep", props: { stepNumber: "03", eyebrow: "FECHAMENTO", title: "Confira a ligação", body: "A última frase retoma o argumento e prepara a próxima parte?" } },
    ],
  },
  {
    id: "repertorio",
    name: "Repertório comentado",
    description: "Apresente uma referência e mostre como usá-la.",
    family: "editorial",
    paletteId: "bordo_reta_final",
    blocks: [
      { type: "socialCover", props: { eyebrow: "REPERTÓRIO", title: "Uma referência, uma ideia, um argumento", subtitle: "Use este espaço para apresentar a obra ou conceito", cta: "Entenda a relação →" } },
      { type: "socialQuote", props: { eyebrow: "IDEIA CENTRAL", quote: "Escreva aqui a ideia da referência com suas próprias palavras.", author: "Identifique a fonte antes de publicar" } },
      { type: "socialStep", props: { stepNumber: "01", eyebrow: "CONEXÃO", title: "Relacione ao tema", body: "Explique qual aspecto do tema a referência ajuda a compreender." } },
      { type: "socialCta", props: { eyebrow: "SUA VEZ", title: "Construa o argumento", body: "Acrescente um exemplo e desenvolva sua própria análise.", buttonLabel: "Guarde este roteiro" } },
    ],
  },
  {
    id: "checklist",
    name: "Checklist de revisão",
    description: "Uma lista prática para consultar e compartilhar.",
    family: "minimal",
    paletteId: "indigo_mostarda",
    blocks: [
      { type: "socialCover", props: { eyebrow: "REVISÃO", title: "Antes de entregar sua redação", subtitle: "Uma leitura final com atenção ao argumento", cta: "Passe pelas perguntas →" } },
      { type: "socialChecklist", props: { eyebrow: "ARGUMENTO", title: "Confira a ideia", itemsJson: JSON.stringify(["A tese aparece com clareza?", "Cada parágrafo desenvolve uma ideia?", "Os exemplos têm relação com o tema?"]) } },
      { type: "socialChecklist", props: { eyebrow: "LEITURA FINAL", title: "Leia mais uma vez", itemsJson: JSON.stringify(["Há frases longas demais?", "A conclusão retoma o caminho do texto?", "Você revisou as palavras repetidas?"]), footerNote: "Marque o que já foi resolvido no seu rascunho." } },
    ],
  },
  {
    id: "convite",
    name: "Convite para conversar",
    description: "Abra uma pergunta, desenvolva e convide à resposta.",
    family: "pop",
    paletteId: "rosa_manifesto",
    blocks: [
      { type: "socialCover", props: { eyebrow: "VAMOS CONVERSAR?", title: "Qual parte da redação mais te desafia?", subtitle: "A resposta pode orientar a próxima aula", cta: "Pense comigo →" } },
      { type: "socialStep", props: { stepNumber: "01", eyebrow: "PONTO DE PARTIDA", title: "Nomeie a dificuldade", body: "Vale ser uma frase, um tema ou o momento em que você trava." } },
      { type: "socialCta", props: { eyebrow: "SUA VOZ", title: "Conte nos comentários", body: "Escreva a sua dúvida. Podemos trabalhar nela juntos.", buttonLabel: "Quero participar" } },
    ],
  },
];
