import { IDEAS, sceneSize, type IdeaId } from "./ideias";
import type { StudioResource } from "./resources";

/** As cenas 3D das histórias como peça avulsa: entram na busca e na aba Cenas 3D do painel Adicionar. */
/** As histórias de retrato não têm cena 3D. */
const NAMES: Partial<Record<IdeaId, { words: string; labels: readonly string[] }>> = {
  escada: { words: "degrau etapa crescer subir bola metodo", labels: ["Escada sem um degrau", "Bola no vão", "Degrau de perto", "Degrau voltando", "Escada completa"] },
  marca: { words: "livro marca-texto caneta amarelo leitura estudo", labels: ["Livro todo pintado", "Livro vazando tinta", "Folha de anotações", "Uma linha marcada", "Marca-texto em pé"] },
  torre: { words: "papel pilha tarefas trabalho cadeira prazo", labels: ["Cadeira na torre de papel", "Quatro pilhas", "Bloco Parte 1", "Pilhas em degraus", "Cadeira e papéis"] },
  gaiola: { words: "balao fala conversa medo liberdade idioma", labels: ["Fala na gaiola", "Gaiola aberta", "Fala do lado de fora", "Dois balões", "Gaiola vazia"] },
  novelo: { words: "no corda confusao fio organizar", labels: ["Corda embolada", "Ponta solta", "Corda em voltas", "Corda enrolada", "Linha de chegada"] },
  relogio: { words: "tempo hora bolo fatia agenda", labels: ["Relógio", "Fatia do relógio", "Fatia no prato", "Semana em fatias", "Hora marcada"] },
  papel: { words: "rascunho aviao tentativa ideia erro", labels: ["Papéis amassados", "Bola de papel", "Folha reaberta", "Avião de papel", "Avião sobre os rascunhos"] },
  fosforo: { words: "fogo cansaco pausa burnout descanso", labels: ["Fila de fósforos", "Fósforos queimados", "Um fora da fila", "Fósforo inteiro", "Caixa de fósforos"] },
  lupa: { words: "detalhe procurar pesquisa leitura", labels: ["Lupa sobre o texto"] },
  tijolos: { words: "construir obra constancia parede", labels: ["Parede de tijolos"] },
  chaves: { words: "fechadura solucao abrir segredo", labels: ["Monte de chaves"] },
  cadeiras: { words: "publico plateia vazio solidao aula", labels: ["Cadeiras vazias"] },
  boneca: { words: "matrioska emocao raiva camada psicologia terapia dentro", labels: ["Boneca fechada", "Boneca aberta", "Três bonecas", "Bonecas se abrindo", "Bonecas juntas"] },
  trav: { words: "sono cama pedra peso cansaco insonia psicologia", labels: ["Pedras no travesseiro", "Pedra com etiqueta", "Pedras separadas", "Travesseiro e uma pedra", "Travesseiro livre"] },
  cabeca: { words: "mente pensamento ansiedade psicologia terapia perfil no fio", labels: ["Cabeça com nó", "Fio saindo da cabeça", "Fio pela metade", "Cabeça e fio enrolado", "Cabeça tranquila"] },
  porta: { words: "limite muro entrada casa psicologia nao", labels: ["Muro sem porta", "Muro com porta", "Porta com maçaneta", "Porta aberta", "Porta aberta com visita"] },
  micanga: { words: "micanga conta colar pulseira bijuteria artesanal letra fio", labels: ["Miçangas soltas", "Prato de miçangas", "Agulha e conta", "Pulseira pela metade", "Pulseira pronta"] },
  cromo: { words: "estrela cromada metal copia original brilho barro", labels: ["Estrela entre cópias", "Cópias que murcham", "Estrela de barro", "Estrela e gotas cromadas", "Estrela no pedestal"] },
  abas: { words: "navegador janela computador cursor foco internet", labels: ["Fila de janelas", "Janelas caindo", "Duas janelas", "Janela com linha marcada", "Janela deitada"] },
  vitrine: { words: "loja fachada negocio comercio porta toldo", labels: ["Loja fechada", "Porta subindo", "Loja sem placa", "Loja com toldo", "Loja aberta com plantas"] },
};

export const SCENE_RESOURCES: readonly StudioResource[] = [...IDEAS].reverse().flatMap(idea =>
  Array.from({ length: idea.scenes }, (_, i): StudioResource => {
    const id = `${idea.id}-${i + 1}`;
    const [width, height] = sceneSize(id);
    return { id, label: NAMES[idea.id]?.labels[i] ?? id, keywords: `cena objeto 3d ${NAMES[idea.id]?.words ?? ""}`, category: "ideias", width, height, author: "izibizi", sourceUrl: "" };
  }),
);
