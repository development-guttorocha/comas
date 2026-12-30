import type { StyleFamily } from "./canvas";
import type { IdeaId } from "./ideias";
import { nicheById, templateForNiche } from "./niches";
import type { StarterTemplate, TemplateCategory, TemplateFormatKind } from "./starterTemplates";
import type { StudioBlockJson } from "./studioTypes";

/**
 * Modelos da Letra à Mão, do Papel Rasgado, do Mural, do Respiro, da Cena, da Revista, da Tiragem, do Ensaio, da Mesa Criativa, do Ateliê e do Anos 70. Cada um define só a sequência de composições; os textos, as cores, as
 * fontes e os objetos vêm do nicho com que ele aparece na biblioteca (e de qualquer outro escolhido).
 */

type Page = "cover" | "step" | "compare" | "list" | "quote" | "image" | "cta";

/** Campos preenchidos com um marcador: `templateForNiche` troca pelo texto do nicho. */
function page(kind: Page, n: number): StudioBlockJson {
  const x = "…";
  switch (kind) {
    case "cover": return { type: "socialCover", props: { eyebrow: x, title: x, subtitle: x, cta: "" } };
    case "step": return { type: "socialStep", props: { stepNumber: String(n).padStart(2, "0"), eyebrow: "", title: x, body: x, tip: x } };
    case "compare": return { type: "socialBeforeAfter", props: { eyebrow: x, title: x, wrongLabel: x, wrongText: x, rightLabel: x, rightText: x, note: x } };
    case "list": return { type: "socialChecklist", props: { eyebrow: x, title: x, itemsJson: "[]", footerNote: x } };
    case "quote": return { type: "socialQuote", props: { eyebrow: x, quote: x, author: x } };
    case "image": return { type: "socialImage", props: { eyebrow: x, title: x, caption: x, imageUrl: "" } };
    case "cta": return { type: "socialCta", props: { eyebrow: "", title: x, body: x, buttonLabel: x } };
  }
}

type Spec = [id: string, name: string, description: string, niche: string, category: TemplateCategory, pages: Array<[kind: Page, layout: string]>];

const CAROUSELS: Spec[] = [
  ["mesa-cracha-guia", "Crachá e passo a passo", "Crachá na capa, folha de caderno e fichário nos passos.", "creator", "metodo", [["cover", "mesa-cracha"], ["step", "mesa-caderneta"], ["step", "mesa-playlist"], ["step", "mesa-fichario"], ["cta", "mesa-pedestal"]]],
  ["mesa-pasta-contas", "Pasta aberta", "Papéis saindo da pasta, comparação em fichário e agenda.", "contabilidade", "correcao", [["cover", "mesa-pasta"], ["step", "mesa-notas"], ["compare", "mesa-fichario"], ["list", "mesa-agenda"], ["cta", "mesa-bolso"]]],
  ["mesa-playlist-aula", "Playlist da semana", "Player de música, círculo gigante e quatro caixas.", "idiomas", "metodo", [["cover", "mesa-playlist"], ["compare", "mesa-comanda"], ["step", "mesa-circulo"], ["list", "mesa-topicos"], ["cta", "mesa-letras"]]],
  ["mesa-revista-rotina", "Capa de revista", "Objeto gigante na capa, selo postal e lista em agenda.", "estetica", "checklist", [["cover", "mesa-capa-foto"], ["list", "mesa-agenda"], ["step", "mesa-caderneta"], ["quote", "mesa-selo"], ["cta", "mesa-cracha"]]],
  ["mesa-carta-conversa", "Carta aberta", "Envelope com carta, bloco de notas e frase em círculo.", "psicologia", "engajamento", [["cover", "mesa-envelope"], ["step", "mesa-notas"], ["compare", "mesa-topicos"], ["quote", "mesa-circulo"], ["cta", "mesa-polaroides"]]],
  ["mesa-feira-lista", "Lista de balcão", "Bolso costurado na capa, comanda e quatro caixas.", "nutricao", "checklist", [["cover", "mesa-bolso"], ["list", "mesa-comanda"], ["step", "mesa-pasta"], ["compare", "mesa-fichario"], ["cta", "mesa-circulo"]]],
  ["mesa-projeto-mural", "Mural de referências", "Polaroides, folha de caderno e pedestal.", "arquitetura", "bastidores", [["image", "mesa-polaroides"], ["step", "mesa-caderneta"], ["step", "mesa-circulo"], ["list", "mesa-topicos"], ["cta", "mesa-pedestal"]]],
  ["mesa-selo-guia", "Selo e contrato", "Selo picotado, fichário e lista em bloco de notas.", "advocacia", "repertorio", [["cover", "mesa-selo"], ["compare", "mesa-fichario"], ["list", "mesa-notas"], ["quote", "mesa-envelope"], ["cta", "mesa-cracha"]]],
  ["mesa-letras-treino", "Letras coladas", "Letras recortadas, comanda de treino e pedestal.", "fitness", "metodo", [["cover", "mesa-letras"], ["list", "mesa-comanda"], ["step", "mesa-playlist"], ["compare", "mesa-topicos"], ["cta", "mesa-bolso"]]],
  ["mesa-doce-pedestal", "Vitrine", "Objeto no pedestal, folha de receita e polaroides.", "confeitaria", "bastidores", [["cover", "mesa-pedestal"], ["step", "mesa-caderneta"], ["image", "mesa-polaroides"], ["list", "mesa-agenda"], ["cta", "mesa-letras"]]],
];
const SINGLES: Spec[] = [
  ["mesa-frase-selo", "Frase em selo", "Uma frase curta num selo postal.", "pet", "engajamento", [["quote", "mesa-selo"]]],
  ["mesa-frase-circulo", "Frase em círculo", "Uma frase grande no centro da página.", "moda", "engajamento", [["quote", "mesa-circulo"]]],
  ["mesa-frase-carta", "Frase no envelope", "Um lembrete saindo do envelope.", "psicologia", "engajamento", [["quote", "mesa-envelope"]]],
  ["mesa-lista-comanda", "Lista na comanda", "Checklist rápido como pedido de balcão.", "confeitaria", "checklist", [["list", "mesa-comanda"]]],
  ["mesa-lista-caixas", "Quatro caixas", "Quatro tópicos com um objeto em cada.", "nutricao", "checklist", [["list", "mesa-topicos"]]],
];
const STORIES: Spec[] = [
  ["story-mesa-cracha", "Story crachá", "Apresentação com crachá e cordão.", "moda", "bastidores", [["cover", "mesa-cracha"]]],
  ["story-mesa-notas", "Story bloco de notas", "Um passo escrito no app de notas.", "creator", "metodo", [["step", "mesa-notas"]]],
  ["story-mesa-player", "Story player", "O assunto do dia como música tocando.", "idiomas", "engajamento", [["cover", "mesa-playlist"]]],
  ["story-mesa-mural", "Story mural", "Foto do dia com polaroides.", "pet", "bastidores", [["image", "mesa-polaroides"]]],
  ["story-mesa-agenda", "Story agenda", "Lista do dia na agenda.", "fitness", "checklist", [["list", "mesa-agenda"]]],
];

/** Letra à Mão: título desenhado, gente em preto e branco com contorno e cor chapada. */
const LETRA: Record<TemplateFormatKind, Spec[]> = {
  carousel: [
    ["let-tese-visivel", "Tese à vista", "Pessoa contornada na capa, passos à mão e lista riscada.", "enem", "metodo", [["cover", "let-recorte"], ["step", "let-passo"], ["step", "let-celular"], ["list", "let-lista"], ["cta", "let-titulo"]]],
    ["let-fala-solta", "Fala solta", "Título em arco, troca de frases e foto com letra por cima.", "idiomas", "correcao", [["cover", "let-titulo"], ["compare", "let-lados"], ["step", "let-passo"], ["quote", "let-foto"], ["cta", "let-recorte"]]],
    ["let-conta-certa", "Conta certa", "Capa de livro, comparação em duas cores e passo no celular.", "exatas", "correcao", [["cover", "let-livro"], ["compare", "let-lados"], ["step", "let-passo"], ["list", "let-celular"], ["cta", "let-recorte"]]],
    ["let-familia-escola", "Família e escola", "Foto na capa, passos à mão e convite para conversar.", "reforco", "engajamento", [["cover", "let-foto"], ["step", "let-passo"], ["quote", "let-titulo"], ["list", "let-lista"], ["cta", "let-livro"]]],
    ["let-plano-edital", "Plano do edital", "Pessoa na capa, rotina em lista e frase para guardar.", "concursos", "checklist", [["cover", "let-recorte"], ["list", "let-lista"], ["step", "let-passo"], ["quote", "let-livro"], ["cta", "let-celular"]]],
    ["let-aula-aberta", "Aula aberta", "Título desenhado, bastidores em foto e passos curtos.", "cursos", "bastidores", [["cover", "let-titulo"], ["image", "let-foto"], ["step", "let-passo"], ["step", "let-celular"], ["cta", "let-recorte"]]],
  ],
  single: [
    ["let-frase-arco", "Frase em arco", "Uma frase desenhada à mão, sozinha na página.", "enem", "engajamento", [["quote", "let-titulo"]]],
    ["let-frase-gente", "Frase com gente", "Frase desenhada e pessoa em preto e branco.", "concursos", "engajamento", [["quote", "let-recorte"]]],
    ["let-lista-riscada", "Lista riscada", "Quatro itens com risco de caneta.", "reforco", "checklist", [["list", "let-lista"]]],
    ["let-duas-frases", "Troque isto", "O jeito antigo e o novo, cada um na sua cor.", "idiomas", "correcao", [["compare", "let-lados"]]],
  ],
  story: [
    ["story-let-chamada", "Story desenhado", "Chamada em arco com pessoa contornada.", "cursos", "engajamento", [["cover", "let-recorte"]]],
    ["story-let-foto", "Story foto e letra", "Foto em preto e branco com título à mão.", "enem", "bastidores", [["image", "let-foto"]]],
    ["story-let-celular", "Story no celular", "Lista na tela de um celular.", "exatas", "checklist", [["list", "let-celular"]]],
  ],
};

/** Papel Rasgado: manchete em tiras, pessoa em uma cor só e recados à mão. */
const RASGO: Record<TemplateFormatKind, Spec[]> = {
  carousel: [
    ["ras-erro-comum", "Erro comum", "Manchete em tiras, comparação em dois papéis e passos com pessoa.", "exatas", "correcao", [["cover", "ras-capa"], ["compare", "ras-lados"], ["step", "ras-meio"], ["step", "ras-passo"], ["cta", "ras-frase"]]],
    ["ras-projeto-texto", "Projeto de texto", "Pessoa na capa, passos em papel e lista em tiras.", "enem", "metodo", [["cover", "ras-capa"], ["step", "ras-passo"], ["step", "ras-meio"], ["list", "ras-lista"], ["cta", "ras-capa"]]],
    ["ras-rotina-prova", "Rotina de prova", "Foto colada na capa, lista em tiras e frase no centro.", "concursos", "checklist", [["cover", "ras-foto"], ["list", "ras-lista"], ["step", "ras-passo"], ["quote", "ras-frase"], ["cta", "ras-meio"]]],
    ["ras-frase-inglesa", "Uma frase por dia", "Frase na capa, troca de papéis e passo com pessoa.", "idiomas", "repertorio", [["cover", "ras-frase"], ["compare", "ras-lados"], ["step", "ras-meio"], ["list", "ras-lista"], ["cta", "ras-capa"]]],
    ["ras-turma-nova", "Turma nova", "Pessoa na capa, bastidores em foto e convite.", "cursos", "bastidores", [["cover", "ras-capa"], ["image", "ras-foto"], ["step", "ras-passo"], ["compare", "ras-lados"], ["cta", "ras-meio"]]],
    ["ras-licao-casa", "Lição de casa", "Foto colada, passos em papel e frase para a família.", "reforco", "metodo", [["cover", "ras-foto"], ["step", "ras-meio"], ["step", "ras-passo"], ["compare", "ras-lados"], ["cta", "ras-frase"]]],
  ],
  single: [
    ["ras-frase-tiras", "Frase em tiras", "Uma frase grande colada no centro.", "concursos", "engajamento", [["quote", "ras-frase"]]],
    ["ras-frase-pessoa", "Frase e pessoa", "Frase em tiras com pessoa recortada.", "exatas", "engajamento", [["quote", "ras-capa"]]],
    ["ras-lista-tiras", "Lista em tiras", "Checklist com cada item no seu papel.", "enem", "checklist", [["list", "ras-lista"]]],
    ["ras-dois-papeis", "Dois papéis", "O erro num papel escuro e o acerto num claro.", "enem", "correcao", [["compare", "ras-lados"]]],
  ],
  story: [
    ["story-ras-capa", "Story em tiras", "Chamada em papel rasgado com pessoa.", "enem", "engajamento", [["cover", "ras-capa"]]],
    ["story-ras-foto", "Story foto colada", "Foto do dia presa com fita.", "reforco", "bastidores", [["image", "ras-foto"]]],
    ["story-ras-passo", "Story passo", "Um passo da rotina em papel rasgado.", "concursos", "metodo", [["step", "ras-passo"]]],
  ],
};

/** Mural: fotos em mosaico, fundo escuro e título grosso. */
const MURAL: Record<TemplateFormatKind, Spec[]> = {
  carousel: [
    ["mur-curso-novo", "Curso novo", "Mosaico na capa, página de site e lista com miniaturas.", "cursos", "metodo", [["cover", "mur-mosaico"], ["step", "mur-pagina"], ["step", "mur-caderno"], ["list", "mur-lista"], ["cta", "mur-frase"]]],
    ["mur-mesa-estudo", "Mesa de estudo", "Foto com rótulos, folha de fichário e comparação.", "concursos", "metodo", [["cover", "mur-rotulo"], ["step", "mur-caderno"], ["step", "mur-pagina"], ["compare", "mur-lados"], ["cta", "mur-mosaico"]]],
    ["mur-repertorio", "Repertório vivo", "Frase na capa, lista com fotos e páginas de fichário.", "enem", "repertorio", [["cover", "mur-frase"], ["list", "mur-lista"], ["step", "mur-caderno"], ["image", "mur-rotulo"], ["cta", "mur-mosaico"]]],
    ["mur-aula-exatas", "Aula de exatas", "Folha de fichário, comparação e chamada no mosaico.", "exatas", "correcao", [["cover", "mur-mosaico"], ["compare", "mur-lados"], ["step", "mur-caderno"], ["step", "mur-pagina"], ["cta", "mur-rotulo"]]],
    ["mur-ingles-mundo", "Inglês no mundo", "Mosaico de lugares, troca de frases e lista.", "idiomas", "repertorio", [["cover", "mur-mosaico"], ["compare", "mur-lados"], ["list", "mur-lista"], ["quote", "mur-frase"], ["cta", "mur-caderno"]]],
  ],
  single: [
    ["mur-frase-fotos", "Frase e fotos", "Frase enorme com uma tira de fotos.", "reforco", "engajamento", [["quote", "mur-frase"]]],
    ["mur-foto-rotulo", "Foto com rótulos", "Foto na página inteira e título em caixas.", "cursos", "bastidores", [["image", "mur-rotulo"]]],
    ["mur-lista-fotos", "Lista com fotos", "Cada item com uma foto pequena.", "concursos", "checklist", [["list", "mur-lista"]]],
  ],
  story: [
    ["story-mur-mosaico", "Story mosaico", "Chamada sobre uma parede de fotos.", "idiomas", "engajamento", [["cover", "mur-mosaico"]]],
    ["story-mur-rotulo", "Story rótulos", "Foto com título em caixas de cor.", "concursos", "bastidores", [["image", "mur-rotulo"]]],
    ["story-mur-caderno", "Story fichário", "Um passo escrito na folha pautada.", "exatas", "metodo", [["step", "mur-caderno"]]],
  ],
};

/** Respiro: margens largas e um destaque por página. As páginas alternam foto, objeto, papel e só texto. */
const RESPIRO: Record<TemplateFormatKind, Spec[]> = {
  carousel: [
    ["res-calma-guia", "Guia com calma", "Um objeto na capa, páginas de texto e convite no centro.", "estetica", "metodo", [["cover", "res-objeto"], ["step", "res-texto"], ["step", "res-folha"], ["quote", "res-frase"], ["cta", "res-convite"]]],
    ["res-cartao-conversa", "Conversa no cartão", "Cartão de papel sobre a foto e lista com folga.", "contabilidade", "checklist", [["cover", "res-cartao"], ["step", "res-texto"], ["compare", "res-lados"], ["list", "res-lista"], ["cta", "res-moldura"]]],
    ["res-arco-retrato", "Retrato em arco", "Foto em arco na capa, frase e folha com clipe.", "psicologia", "engajamento", [["cover", "res-arco"], ["quote", "res-frase"], ["step", "res-folha"], ["step", "res-texto"], ["cta", "res-cartao"]]],
    ["res-galeria-obra", "Galeria de projeto", "Fotos dentro da margem, como em portfólio.", "arquitetura", "bastidores", [["image", "res-janela"], ["step", "res-texto"], ["image", "res-foto"], ["compare", "res-lados"], ["cta", "res-convite"]]],
    ["res-trio-essencial", "Três essenciais", "Três quadros na capa e um item por página.", "moda", "repertorio", [["cover", "res-trio"], ["step", "res-folha"], ["image", "res-arco"], ["list", "res-lista"], ["cta", "res-objeto"]]],
    ["res-passe-partout", "Passe-partout", "Moldura de cor, papel e um objeto pequeno.", "advocacia", "correcao", [["cover", "res-moldura"], ["compare", "res-lados"], ["step", "res-texto"], ["list", "res-folha"], ["cta", "res-frase"]]],
    ["res-mesa-leve", "Mesa leve", "Foto limpa na capa, lista e comparação.", "nutricao", "checklist", [["cover", "res-foto"], ["list", "res-lista"], ["step", "res-texto"], ["compare", "res-lados"], ["cta", "res-arco"]]],
    ["res-receita-curta", "Receita curta", "Foto e título, passos em folha e convite.", "confeitaria", "metodo", [["cover", "res-janela"], ["step", "res-folha"], ["step", "res-texto"], ["quote", "res-moldura"], ["cta", "res-convite"]]],
    ["res-treino-direto", "Treino direto", "Frase na capa e passos sem distração.", "fitness", "metodo", [["cover", "res-frase"], ["step", "res-texto"], ["step", "res-trio"], ["list", "res-lista"], ["cta", "res-objeto"]]],
    ["res-diario-criador", "Diário de criação", "Folha com clipe na capa, foto e lista.", "creator", "bastidores", [["cover", "res-folha"], ["image", "res-janela"], ["step", "res-texto"], ["list", "res-lista"], ["cta", "res-cartao"]]],
    ["res-aula-leve", "Aula leve", "Objeto na capa, comparação e frase para salvar.", "idiomas", "correcao", [["cover", "res-objeto"], ["compare", "res-lados"], ["step", "res-folha"], ["quote", "res-frase"], ["cta", "res-convite"]]],
    ["res-cuidado-pet", "Cuidado do dia", "Foto em arco, lista e texto com folga.", "pet", "checklist", [["cover", "res-arco"], ["step", "res-texto"], ["list", "res-lista"], ["image", "res-foto"], ["cta", "res-moldura"]]],
  ],
  single: [
    ["res-frase-so", "Só a frase", "Uma frase numa página de cor.", "psicologia", "engajamento", [["quote", "res-frase"]]],
    ["res-frase-cartao", "Frase no cartão", "Uma frase em cartão sobre a foto.", "moda", "engajamento", [["quote", "res-cartao"]]],
    ["res-foto-margem", "Foto com margem", "Foto e legenda como em portfólio.", "arquitetura", "bastidores", [["image", "res-janela"]]],
    ["res-lista-limpa", "Lista limpa", "Checklist curto com fios finos.", "nutricao", "checklist", [["list", "res-lista"]]],
    ["res-dois-cartoes", "Dois cartões", "Comparação em dois cartões.", "contabilidade", "correcao", [["compare", "res-lados"]]],
    ["res-convite-redondo", "Convite com retrato", "Retrato redondo, chamada e botão.", "estetica", "engajamento", [["cta", "res-convite"]]],
  ],
  story: [
    ["story-res-objeto", "Story objeto", "Título e um objeto, com espaço em volta.", "confeitaria", "engajamento", [["cover", "res-objeto"]]],
    ["story-res-cartao", "Story cartão", "Frase em cartão sobre a foto.", "creator", "engajamento", [["quote", "res-cartao"]]],
    ["story-res-arco", "Story retrato", "Foto em arco com título embaixo.", "pet", "bastidores", [["image", "res-arco"]]],
    ["story-res-lista", "Story lista limpa", "Lista curta com folga.", "fitness", "checklist", [["list", "res-lista"]]],
    ["story-res-frase", "Story só a frase", "Uma frase numa página de cor.", "advocacia", "engajamento", [["quote", "res-frase"]]],
    ["story-res-convite", "Story convite com retrato", "Retrato redondo, chamada e botão.", "idiomas", "metodo", [["cta", "res-convite"]]],
  ],
};

/** Cena: foto do nicho na página inteira, uma por página. */
const CENA: Record<TemplateFormatKind, Spec[]> = {
  carousel: [
    ["cena-moda-look", "Editorial de moda", "Foto cheia na capa, coluna lateral e frase.", "moda", "repertorio", [["cover", "cena-abertura"], ["step", "cena-coluna"], ["list", "cena-lista"], ["quote", "cena-frase"], ["cta", "cena-ficha"]]],
    ["cena-prato-dia", "Mesa posta", "Título no alto da foto, lista e ficha de papel.", "nutricao", "checklist", [["cover", "cena-ceu"], ["list", "cena-ficha"], ["step", "cena-numero"], ["compare", "cena-comparar"], ["cta", "cena-faixa"]]],
    ["cena-obra-pronta", "Projeto entregue", "Cartaz de filme na capa e passos sobre a foto.", "arquitetura", "bastidores", [["image", "cena-filme"], ["step", "cena-coluna"], ["step", "cena-faixa"], ["image", "cena-legenda"], ["cta", "cena-abertura"]]],
    ["cena-treino-serie", "Série de treino", "Passo a passo com número grande sobre a foto.", "fitness", "metodo", [["cover", "cena-abertura"], ["step", "cena-numero"], ["step", "cena-coluna"], ["step", "cena-numero"], ["cta", "cena-frase"]]],
    ["cena-pele-rotina", "Ritual de cuidado", "Meia foto, meia cor e lista em ficha.", "estetica", "metodo", [["cover", "cena-faixa"], ["step", "cena-ficha"], ["step", "cena-coluna"], ["list", "cena-lista"], ["cta", "cena-filme"]]],
    ["cena-forno-aberto", "Direto da cozinha", "Legendas em tarja e passos na foto.", "confeitaria", "bastidores", [["image", "cena-legenda"], ["step", "cena-numero"], ["step", "cena-faixa"], ["list", "cena-ficha"], ["cta", "cena-ceu"]]],
    ["cena-escuta-pausa", "Pausa do dia", "Frase cheia na capa e texto em coluna.", "psicologia", "engajamento", [["cover", "cena-frase"], ["step", "cena-coluna"], ["compare", "cena-comparar"], ["quote", "cena-filme"], ["cta", "cena-ficha"]]],
    ["cena-caso-guia", "Guia do escritório", "Cartaz sóbrio, comparação e lista.", "advocacia", "correcao", [["cover", "cena-filme"], ["compare", "cena-comparar"], ["step", "cena-ficha"], ["list", "cena-lista"], ["cta", "cena-abertura"]]],
    ["cena-passeio-dia", "Dia de passeio", "Título no céu da foto e legendas.", "pet", "checklist", [["cover", "cena-ceu"], ["image", "cena-legenda"], ["list", "cena-ficha"], ["step", "cena-faixa"], ["cta", "cena-abertura"]]],
    ["cena-set-gravacao", "Por trás da câmera", "Capa com foto cheia, passos e lista.", "creator", "bastidores", [["cover", "cena-abertura"], ["step", "cena-faixa"], ["step", "cena-numero"], ["list", "cena-lista"], ["cta", "cena-coluna"]]],
  ],
  single: [
    ["cena-frase-cheia", "Frase na foto", "Uma frase ocupando a foto inteira.", "psicologia", "engajamento", [["quote", "cena-frase"]]],
    ["cena-frase-cartaz", "Frase de cartaz", "Uma frase centralizada como cartaz de filme.", "moda", "engajamento", [["quote", "cena-filme"]]],
    ["cena-foto-legenda", "Foto com legenda", "Foto do dia com legenda em tarja.", "pet", "bastidores", [["image", "cena-legenda"]]],
    ["cena-lista-foto", "Lista na foto", "Checklist rápido sobre a foto.", "contabilidade", "checklist", [["list", "cena-lista"]]],
    ["cena-dois-lados", "Dois lados na foto", "Comparação em dois quadros.", "idiomas", "correcao", [["compare", "cena-comparar"]]],
    ["cena-convite", "Convite na foto", "Convite com botão sobre a foto.", "estetica", "engajamento", [["cta", "cena-abertura"]]],
  ],
  story: [
    ["story-cena-abertura", "Story foto cheia", "Chamada grande no pé da foto.", "arquitetura", "engajamento", [["cover", "cena-abertura"]]],
    ["story-cena-frase", "Story frase", "Frase do dia ocupando a foto.", "fitness", "engajamento", [["quote", "cena-frase"]]],
    ["story-cena-legenda", "Story legenda", "Bastidor com legenda em tarja.", "confeitaria", "bastidores", [["image", "cena-legenda"]]],
    ["story-cena-lista", "Story lista", "Lista do dia sobre a foto.", "nutricao", "checklist", [["list", "cena-lista"]]],
    ["story-cena-passo", "Story passo", "Um passo em coluna ao lado da foto.", "creator", "metodo", [["step", "cena-coluna"]]],
    ["story-cena-convite", "Story convite", "Convite em ficha de papel.", "advocacia", "metodo", [["cta", "cena-ficha"]]],
  ],
};

/** Revista: capa de banca e páginas internas, com a cor de capa e as fontes do nicho. */
const REVISTA: Record<TemplateFormatKind, Spec[]> = {
  carousel: [
    ["rev-banca-estilo", "Edição especial", "Capa de banca, sumário e matéria com letra capitular.", "moda", "repertorio", [["cover", "rev-banca"], ["list", "rev-sumario"], ["step", "rev-materia"], ["quote", "rev-citacao"], ["cta", "rev-contracapa"]]],
    ["rev-prato-semana", "Edição da semana", "Capa com o nome da revista, lista de serviço e coluna.", "nutricao", "checklist", [["cover", "rev-banca"], ["list", "rev-servico"], ["step", "rev-coluna"], ["compare", "rev-confronto"], ["cta", "rev-foto"]]],
    ["rev-projeto-capa", "Revista de projeto", "Capa branca com foto, abertura de matéria e contracapa.", "arquitetura", "bastidores", [["image", "rev-moldura"], ["step", "rev-abertura"], ["step", "rev-materia"], ["list", "rev-sumario"], ["cta", "rev-contracapa"]]],
    ["rev-pele-guia", "Guia de beleza", "Capa branca, passo em página de matéria e frase.", "estetica", "metodo", [["cover", "rev-moldura"], ["step", "rev-materia"], ["step", "rev-abertura"], ["quote", "rev-foto"], ["cta", "rev-titulo"]]],
    ["rev-dossie-capa", "Dossiê da edição", "Capa só de letra, comparação lado a lado e coluna.", "advocacia", "correcao", [["cover", "rev-titulo"], ["compare", "rev-confronto"], ["step", "rev-coluna"], ["list", "rev-sumario"], ["cta", "rev-contracapa"]]],
    ["rev-treino-edicao", "Edição de treino", "Título de banca condensado, passos com número grande.", "fitness", "metodo", [["cover", "rev-banca"], ["step", "rev-abertura"], ["step", "rev-materia"], ["list", "rev-servico"], ["cta", "rev-titulo"]]],
    ["rev-conversa-coluna", "Coluna da semana", "Capa de letra, coluna assinada e citação de página inteira.", "psicologia", "engajamento", [["cover", "rev-titulo"], ["step", "rev-coluna"], ["step", "rev-materia"], ["quote", "rev-citacao"], ["cta", "rev-banca"]]],
    ["rev-forno-edicao", "Caderno de receitas", "Foto na página inteira, serviço e abertura de matéria.", "confeitaria", "bastidores", [["image", "rev-foto"], ["list", "rev-servico"], ["step", "rev-abertura"], ["quote", "rev-citacao"], ["cta", "rev-contracapa"]]],
    ["rev-caixa-mes", "Edição de fechamento", "Capa branca, sumário do mês e comparação.", "contabilidade", "correcao", [["cover", "rev-moldura"], ["list", "rev-sumario"], ["compare", "rev-confronto"], ["step", "rev-materia"], ["cta", "rev-banca"]]],
    ["rev-tutor-edicao", "Revista do tutor", "Capa de banca, coluna e lista de cuidados.", "pet", "checklist", [["cover", "rev-banca"], ["step", "rev-coluna"], ["list", "rev-servico"], ["step", "rev-abertura"], ["cta", "rev-foto"]]],
  ],
  single: [
    ["rev-frase-citacao", "Citação de página", "Uma frase entre aspas gigantes.", "psicologia", "engajamento", [["quote", "rev-citacao"]]],
    ["rev-frase-capa", "Frase de capa", "Uma frase enchendo a capa da revista.", "creator", "engajamento", [["quote", "rev-titulo"]]],
    ["rev-frase-foto", "Frase na foto", "Uma frase no quadro de legenda sobre a foto.", "estetica", "engajamento", [["quote", "rev-foto"]]],
    ["rev-lista-sumario", "Lista em sumário", "Checklist como sumário numerado.", "idiomas", "checklist", [["list", "rev-sumario"]]],
    ["rev-lista-servico", "Lista de serviço", "Checklist com o objeto na coluna de cor.", "confeitaria", "checklist", [["list", "rev-servico"]]],
    ["rev-comparacao", "Duas páginas", "Comparação em página dupla.", "fitness", "correcao", [["compare", "rev-confronto"]]],
  ],
  story: [
    ["story-rev-banca", "Story capa de banca", "Capa de revista com o objeto sobre o título.", "moda", "engajamento", [["cover", "rev-banca"]]],
    ["story-rev-foto", "Story foto de capa", "Foto na página inteira com legenda.", "pet", "bastidores", [["image", "rev-foto"]]],
    ["story-rev-sumario", "Story sumário", "Lista do dia como sumário.", "contabilidade", "checklist", [["list", "rev-sumario"]]],
    ["story-rev-materia", "Story matéria", "Um passo em página de matéria.", "arquitetura", "metodo", [["step", "rev-materia"]]],
    ["story-rev-citacao", "Story citação", "Frase do dia entre aspas.", "advocacia", "engajamento", [["quote", "rev-citacao"]]],
    ["story-rev-contracapa", "Story contracapa", "Convite com botão e objeto.", "idiomas", "metodo", [["cta", "rev-contracapa"]]],
  ],
};

/** Tiragem: cartaz impresso em poucas tintas, com o par de cores e as fontes do nicho. */
const TIRAGEM: Record<TemplateFormatKind, Spec[]> = {
  carousel: [
    ["tir-cartaz-guia", "Cartaz e pranchas", "Objeto gigante na capa, numerais e prancha de manual.", "creator", "metodo", [["cover", "tir-cartaz"], ["step", "tir-numero"], ["step", "tir-ficha"], ["step", "tir-numero"], ["cta", "tir-corte"]]],
    ["tir-prova-ideias", "Prova de cor", "Quatro combinações de tinta na capa e faixas de cor.", "moda", "repertorio", [["cover", "tir-prova"], ["list", "tir-faixas"], ["step", "tir-ficha"], ["quote", "tir-sol"], ["cta", "tir-modulos"]]],
    ["tir-negativo-erros", "Positivo e negativo", "Comparação partida ao meio e folheto dobrado.", "contabilidade", "correcao", [["cover", "tir-corte"], ["compare", "tir-negativo"], ["step", "tir-numero"], ["list", "tir-bula"], ["cta", "tir-cartaz"]]],
    ["tir-lambe-conversa", "Muro de cartazes", "Lambe-lambe na capa e frase em disco impresso.", "psicologia", "engajamento", [["cover", "tir-lambe"], ["step", "tir-bula"], ["compare", "tir-faixas"], ["quote", "tir-sol"], ["cta", "tir-prova"]]],
    ["tir-manual-obra", "Manual do projeto", "Pranchas de figura e folheto com a lista.", "arquitetura", "bastidores", [["cover", "tir-modulos"], ["step", "tir-ficha"], ["step", "tir-numero"], ["list", "tir-bula"], ["cta", "tir-cliche"]]],
    ["tir-foto-bastidor", "Foto em retícula", "Foto em duas tintas na capa e módulos de cor.", "confeitaria", "bastidores", [["image", "tir-cliche"], ["list", "tir-modulos"], ["step", "tir-ficha"], ["quote", "tir-lambe"], ["cta", "tir-corte"]]],
    ["tir-disco-semana", "Disco da semana", "Disco de tinta na capa e lista em faixas.", "nutricao", "checklist", [["cover", "tir-sol"], ["list", "tir-faixas"], ["step", "tir-bula"], ["compare", "tir-negativo"], ["cta", "tir-modulos"]]],
    ["tir-treino-cartaz", "Cartaz de treino", "Capa na cor de destaque, módulos e numerais.", "fitness", "metodo", [["cover", "tir-corte"], ["step", "tir-numero"], ["list", "tir-modulos"], ["compare", "tir-negativo"], ["cta", "tir-lambe"]]],
    ["tir-folheto-direitos", "Folheto de bolso", "Folheto dobrado, prancha e comparação em faixas.", "advocacia", "repertorio", [["cover", "tir-cartaz"], ["list", "tir-bula"], ["compare", "tir-faixas"], ["step", "tir-ficha"], ["cta", "tir-sol"]]],
    ["tir-rotina-frasco", "Rotina impressa", "Prova de cor, numerais e folheto da rotina.", "estetica", "checklist", [["cover", "tir-prova"], ["step", "tir-numero"], ["list", "tir-bula"], ["quote", "tir-lambe"], ["cta", "tir-cartaz"]]],
  ],
  single: [
    ["tir-frase-lambe", "Frase no lambe", "Uma frase no cartaz colado por cima.", "psicologia", "engajamento", [["quote", "tir-lambe"]]],
    ["tir-frase-disco", "Frase no disco impresso", "Uma frase enorme sobre o disco de tinta.", "nutricao", "engajamento", [["quote", "tir-sol"]]],
    ["tir-frase-corte", "Frase fora da página", "Frase no fundo de cor com o objeto cortado.", "fitness", "engajamento", [["quote", "tir-corte"]]],
    ["tir-lista-faixas", "Lista em faixas", "Checklist em faixas de cor de ponta a ponta.", "pet", "checklist", [["list", "tir-faixas"]]],
    ["tir-lista-modulos", "Lista em módulos", "Quatro itens em blocos de cor.", "arquitetura", "checklist", [["list", "tir-modulos"]]],
    ["tir-comparacao", "Um lado e o outro", "Comparação em positivo e negativo.", "idiomas", "correcao", [["compare", "tir-negativo"]]],
  ],
  story: [
    ["story-tir-cartaz", "Story cartaz impresso", "Objeto gigante em retícula com a manchete.", "idiomas", "engajamento", [["cover", "tir-cartaz"]]],
    ["story-tir-prova", "Story prova de cor", "Quatro combinações de tinta e uma chamada.", "estetica", "bastidores", [["cover", "tir-prova"]]],
    ["story-tir-foto", "Story foto em retícula", "Foto do dia em duas tintas.", "moda", "bastidores", [["image", "tir-cliche"]]],
    ["story-tir-lambe", "Story lambe-lambe", "Frase no muro de cartazes.", "advocacia", "engajamento", [["quote", "tir-lambe"]]],
    ["story-tir-faixas", "Story em faixas", "Lista do dia em faixas de cor.", "confeitaria", "checklist", [["list", "tir-faixas"]]],
    ["story-tir-corte", "Story convite", "Convite com botão e objeto cortado pela borda.", "pet", "metodo", [["cta", "tir-corte"]]],
  ],
};

/** Ensaio: a versão adulta da Mesa Criativa, com paleta e fontes do nicho. */
const ENSAIO: Record<TemplateFormatKind, Spec[]> = {
  carousel: [
    ["ens-cracha-guia", "Credencial e passo a passo", "Crachá com foto na capa, página de livro e fichário nos passos.", "creator", "metodo", [["cover", "ens-cracha"], ["step", "ens-paragrafo"], ["step", "ens-notas"], ["step", "ens-folha"], ["cta", "ens-cartaz"]]],
    ["ens-pedestal-rotina", "Peça no pedestal", "Objeto no pedestal, índice da rotina e disco de cor.", "estetica", "checklist", [["cover", "ens-pedestal"], ["list", "ens-lista"], ["step", "ens-folha"], ["quote", "ens-circulo"], ["cta", "ens-envelope"]]],
    ["ens-recibo-contas", "Recibo aberto", "Folha com clipe, recibo da comparação e agenda do mês.", "contabilidade", "correcao", [["cover", "ens-selo"], ["step", "ens-notas"], ["compare", "ens-comanda"], ["list", "ens-agenda"], ["cta", "ens-pedestal"]]],
    ["ens-capa-aula", "Capa de revista", "Foto na página inteira, duas metades e tiras de papel.", "idiomas", "repertorio", [["cover", "ens-capa"], ["compare", "ens-metades"], ["step", "ens-circulo"], ["quote", "ens-recortes"], ["cta", "ens-cartaz"]]],
    ["ens-carta-pausa", "Carta sem pressa", "Envelope na capa, folha com clipe e selo postal.", "psicologia", "engajamento", [["cover", "ens-envelope"], ["step", "ens-notas"], ["step", "ens-paragrafo"], ["quote", "ens-selo"], ["cta", "ens-circulo"]]],
    ["ens-guarda-roupa", "Editorial de estilo", "Foto grande, índice de peças e duas metades.", "moda", "bastidores", [["image", "ens-capa"], ["list", "ens-lista"], ["compare", "ens-metades"], ["quote", "ens-circulo"], ["cta", "ens-selo"]]],
    ["ens-prancha-projeto", "Prancha de projeto", "Selo na capa, fichário aberto e recibo de materiais.", "arquitetura", "bastidores", [["cover", "ens-selo"], ["step", "ens-folha"], ["step", "ens-pedestal"], ["list", "ens-comanda"], ["cta", "ens-capa"]]],
    ["ens-dossie-guia", "Dossiê", "Crachá, comparação em fichário e lista com clipe.", "advocacia", "repertorio", [["cover", "ens-recortes"], ["compare", "ens-folha"], ["list", "ens-notas"], ["step", "ens-paragrafo"], ["cta", "ens-cracha"]]],
    ["ens-placar-treino", "Placar do treino", "Cartaz condensado, agenda da semana e recibo.", "fitness", "metodo", [["cover", "ens-cartaz"], ["list", "ens-agenda"], ["step", "ens-circulo"], ["compare", "ens-comanda"], ["cta", "ens-pedestal"]]],
    ["ens-balcao-receita", "Balcão de confeitaria", "Bolo na capa, recibo do pedido e envelope no fim.", "confeitaria", "bastidores", [["cover", "ens-capa"], ["list", "ens-comanda"], ["step", "ens-folha"], ["image", "ens-selo"], ["cta", "ens-envelope"]]],
    ["ens-feira-semana", "Feira da semana", "Tiras de papel, índice e página de livro.", "nutricao", "checklist", [["cover", "ens-recortes"], ["list", "ens-lista"], ["step", "ens-paragrafo"], ["compare", "ens-metades"], ["cta", "ens-circulo"]]],
    ["ens-passeio-cuidados", "Caderno de cuidados", "Folha com clipe, agenda e crachá no convite.", "pet", "checklist", [["cover", "ens-pedestal"], ["step", "ens-notas"], ["list", "ens-agenda"], ["step", "ens-folha"], ["cta", "ens-cracha"]]],
  ],
  single: [
    ["ens-frase-tiras", "Frase em tiras", "Uma frase em tiras de papel recortadas.", "advocacia", "engajamento", [["quote", "ens-recortes"]]],
    ["ens-frase-disco", "Frase no disco", "Uma frase maior que o disco de cor.", "estetica", "engajamento", [["quote", "ens-circulo"]]],
    ["ens-frase-cartao", "Frase no cartão", "Um lembrete saindo do envelope.", "psicologia", "engajamento", [["quote", "ens-envelope"]]],
    ["ens-frase-cartaz", "Frase em cartaz", "Frase enorme na cor de destaque.", "fitness", "engajamento", [["quote", "ens-cartaz"]]],
    ["ens-lista-recibo", "Lista no recibo", "Checklist como recibo de balcão.", "confeitaria", "checklist", [["list", "ens-comanda"]]],
    ["ens-lista-indice", "Lista em índice", "Checklist como índice de revista.", "arquitetura", "checklist", [["list", "ens-lista"]]],
  ],
  story: [
    ["story-ens-capa", "Story capa", "Foto na página inteira com manchete.", "moda", "bastidores", [["image", "ens-capa"]]],
    ["story-ens-cracha", "Story credencial", "Apresentação com crachá e cordão.", "creator", "bastidores", [["cover", "ens-cracha"]]],
    ["story-ens-pedestal", "Story pedestal", "Chamada com o objeto no pedestal.", "estetica", "engajamento", [["cover", "ens-pedestal"]]],
    ["story-ens-agenda", "Story agenda", "Lista do dia na página de agenda.", "contabilidade", "checklist", [["list", "ens-agenda"]]],
    ["story-ens-selo", "Story selo", "Foto do dia num selo postal.", "pet", "bastidores", [["image", "ens-selo"]]],
    ["story-ens-cartaz", "Story cartaz", "Convite com botão e objetos no rodapé.", "idiomas", "metodo", [["cta", "ens-cartaz"]]],
  ],
};

/** Ateliê e Anos 70 têm paletas próprias: o nicho troca textos e objetos, e as cores do pacote ficam. */
type PackSpec = [...Spec, palette: string];
const COSTURA: Record<TemplateFormatKind, PackSpec[]> = {
  carousel: [
    ["cos-remendo-guia", "Remendo e fita métrica", "Estrela de jeans na capa e passos com fita métrica.", "creator", "metodo", [["cover", "cos-estrela"], ["step", "cos-regua"], ["step", "cos-etiqueta"], ["list", "cos-botoes"], ["cta", "cos-tag"]], "cos_rosa"],
    ["cos-colcha-dicas", "Colcha de dicas", "Retalhos na capa, varal de recados e frase no bastidor.", "pet", "checklist", [["cover", "cos-retalhos"], ["list", "cos-varal"], ["step", "cos-regua"], ["quote", "cos-bastidor"], ["cta", "cos-tag"]], "cos_jeans"],
    ["cos-ziper-troca", "Abre e fecha", "Etiqueta na capa e comparação separada por zíper.", "moda", "correcao", [["cover", "cos-etiqueta"], ["compare", "cos-ziper"], ["step", "cos-regua"], ["list", "cos-botoes"], ["cta", "cos-estrela"]], "cos_caramelo"],
    ["cos-varal-bastidores", "Varal de bastidores", "Foto no varal, bastidor bordado e colcha no fim.", "confeitaria", "bastidores", [["image", "cos-varal"], ["step", "cos-bastidor"], ["step", "cos-etiqueta"], ["list", "cos-botoes"], ["cta", "cos-retalhos"]], "cos_oliva"],
    ["cos-tag-lancamento", "Tag de lançamento", "Tag pendurada, zíper e lista de botões.", "estetica", "repertorio", [["cover", "cos-tag"], ["compare", "cos-ziper"], ["list", "cos-varal"], ["quote", "cos-bastidor"], ["cta", "cos-estrela"]], "cos_rosa"],
  ],
  single: [
    ["cos-frase-bastidor", "Frase bordada", "Uma frase no bastidor de madeira.", "psicologia", "engajamento", [["quote", "cos-bastidor"]], "cos_jeans"],
    ["cos-frase-etiqueta", "Frase na etiqueta", "Um lembrete em etiqueta costurada no jeans.", "fitness", "engajamento", [["quote", "cos-etiqueta"]], "cos_caramelo"],
    ["cos-lista-botoes", "Lista de botões", "Checklist com um botão por item.", "nutricao", "checklist", [["list", "cos-botoes"]], "cos_oliva"],
  ],
  story: [
    ["story-cos-estrela", "Story remendo", "Chamada dentro da estrela de jeans.", "moda", "engajamento", [["cover", "cos-estrela"]], "cos_oliva"],
    ["story-cos-varal", "Story varal", "Foto do dia presa no varal.", "arquitetura", "bastidores", [["image", "cos-varal"]], "cos_caramelo"],
    ["story-cos-tag", "Story tag", "Convite na tag com botão.", "idiomas", "metodo", [["cta", "cos-tag"]], "cos_jeans"],
  ],
};
const SETENTA: Record<TemplateFormatKind, PackSpec[]> = {
  carousel: [
    ["set-arcos-guia", "Arcos e listras", "Arco de listras na capa e passos com número gigante.", "arquitetura", "metodo", [["cover", "set-arcos"], ["step", "set-faixas"], ["step", "set-rotulo"], ["list", "set-cardapio"], ["cta", "set-letreiro"]], "set_laranja"],
    ["set-sol-rotina", "Bom dia, sol", "Raios de sol, disco e cardápio da rotina.", "fitness", "checklist", [["cover", "set-raios"], ["list", "set-cardapio"], ["step", "set-disco"], ["quote", "set-letreiro"], ["cta", "set-arcos"]], "set_noite"],
    ["set-lado-a-lado-b", "Lado A, lado B", "Capa de disco e comparação em fitas cassete.", "idiomas", "correcao", [["cover", "set-disco"], ["compare", "set-cassete"], ["step", "set-faixas"], ["list", "set-cardapio"], ["cta", "set-raios"]], "set_petroleo"],
    ["set-tv-bastidores", "Na televisão", "Foto na tela da TV antiga e rótulo em blocos.", "creator", "bastidores", [["image", "set-tv"], ["step", "set-rotulo"], ["step", "set-disco"], ["quote", "set-faixas"], ["cta", "set-letreiro"]], "set_oliva"],
    ["set-rotulo-classico", "Rótulo clássico", "Blocos de rótulo, cassetes e cardápio.", "contabilidade", "repertorio", [["cover", "set-rotulo"], ["compare", "set-cassete"], ["list", "set-cardapio"], ["step", "set-faixas"], ["cta", "set-arcos"]], "set_laranja"],
  ],
  single: [
    ["set-frase-letreiro", "Frase no letreiro", "Uma frase curta na placa de estrada.", "advocacia", "engajamento", [["quote", "set-letreiro"]], "set_petroleo"],
    ["set-frase-sol", "Frase com raios", "Uma frase de contorno sobre raios de sol.", "psicologia", "engajamento", [["quote", "set-raios"]], "set_laranja"],
    ["set-lista-cardapio", "Lista no cardápio", "Checklist como cardápio de lanchonete.", "confeitaria", "checklist", [["list", "set-cardapio"]], "set_oliva"],
  ],
  story: [
    ["story-set-arcos", "Story arcos", "Chamada com arco de listras.", "estetica", "engajamento", [["cover", "set-arcos"]], "set_laranja"],
    ["story-set-tv", "Story televisão", "Foto do dia na TV antiga.", "pet", "bastidores", [["image", "set-tv"]], "set_noite"],
    ["story-set-cardapio", "Story cardápio", "Lista do dia como cardápio.", "nutricao", "checklist", [["list", "set-cardapio"]], "set_petroleo"],
  ],
};

/** Nos pacotes a partir da Revista, toda página leva o nome da seção, e a capa do carrossel tem a chamada para passar. */
const magazine = (b: StudioBlockJson, format: TemplateFormatKind): StudioBlockJson =>
  ({ ...b, props: { ...b.props, eyebrow: "…", ...(b.type === "socialCover" && format === "carousel" ? { cta: "…" } : {}) } });

const build = (format: TemplateFormatKind, family: StyleFamily = "mesa") => ([id, name, description, niche, category, pages, palette]: Spec | PackSpec): StarterTemplate => {
  let step = 0;
  return templateForNiche(
    {
      id, name, description, format, category, madeFor: niche,
      aspect: format === "story" ? "story" : "carousel",
      family,
      paletteId: palette ?? "mesa_creator",
      layouts: pages.map(([, layout]) => layout),
      blocks: pages.map(([kind]) => page(kind, kind === "step" ? ++step : 0)).map(b => (family === "revista" || family === "cena" ? magazine(b, format) : ["respiro", "letra", "rasgo", "mural"].includes(family) ? magazine(b, "single") : b)),
    },
    nicheById(niche)!,
  );
};

/** Ideia em Cena: cada modelo é uma história de `ideias.ts`, com uma cena por página. */
type IdeaSpec = [id: string, name: string, description: string, niche: string, category: TemplateCategory, idea: IdeaId, pages: Array<[kind: Page, layout: string, scene: number]>, phrase?: number];
const IDEIA: Record<TemplateFormatKind, IdeaSpec[]> = {
  carousel: [
    ["ide-degrau", "O degrau que falta", "A bola cai no vão da escada, alguém repõe o degrau e ela sobe.", "exatas", "metodo", "escada", [["cover", "ide-palco", 1], ["step", "ide-pe", 2], ["step", "ide-claro", 3], ["step", "ide-legenda", 4], ["list", "ide-lista", 4], ["cta", "ide-palco", 5]]],
    ["ide-marca-texto", "O marca-texto", "O amarelo toma a página e vai sumindo até sobrar uma linha.", "enem", "metodo", "marca", [["cover", "ide-tinta", 1], ["step", "ide-claro", 2], ["step", "ide-pe", 3], ["step", "ide-claro", 4], ["list", "ide-lista", 4], ["cta", "ide-claro", 5]]],
    ["ide-torre", "A torre de papel", "A cadeira no alto da pilha desce quando a pilha vira escada.", "concursos", "checklist", "torre", [["cover", "ide-palco", 1], ["step", "ide-claro", 2], ["step", "ide-legenda", 3], ["list", "ide-lista", 3], ["step", "ide-pe", 4], ["cta", "ide-palco", 5]]],
    ["ide-gaiola", "A frase presa", "O balão de fala sai da gaiola e encontra resposta.", "idiomas", "engajamento", "gaiola", [["cover", "ide-palco", 1], ["step", "ide-pe", 2], ["step", "ide-claro", 3], ["step", "ide-legenda", 4], ["list", "ide-lista", 4], ["cta", "ide-palco", 5]]],
    ["ide-novelo", "O novelo", "Um nó de corda se desfaz até virar uma linha reta.", "cursos", "metodo", "novelo", [["cover", "ide-palco", 1], ["step", "ide-claro", 2], ["step", "ide-legenda", 3], ["step", "ide-claro", 4], ["list", "ide-lista", 4], ["cta", "ide-palco", 5]]],
    ["ide-relogio", "A fatia do relógio", "O relógio vira bolo e a semana cabe em fatias.", "reforco", "checklist", "relogio", [["cover", "ide-palco", 1], ["step", "ide-claro", 2], ["step", "ide-legenda", 3], ["step", "ide-pe", 4], ["list", "ide-lista", 4], ["cta", "ide-palco", 5]]],
    ["ide-aviao", "Do rascunho ao avião", "A folha amassada é aberta, dobrada de novo e voa.", "enem", "engajamento", "papel", [["cover", "ide-palco", 1], ["step", "ide-pe", 2], ["step", "ide-claro", 3], ["list", "ide-lista", 3], ["step", "ide-legenda", 4], ["cta", "ide-palco", 5]]],
    ["ide-fosforo", "A fila de fósforos", "Um fósforo sai da fila e o fogo para nele.", "psicologia", "engajamento", "fosforo", [["cover", "ide-palco", 1], ["step", "ide-pe", 2], ["step", "ide-legenda", 3], ["step", "ide-claro", 4], ["list", "ide-lista", 4], ["cta", "ide-palco", 5]]],
  ],
  single: [
    ["ide-lupa", "Chegue mais perto", "Lupa sobre o texto e a linha que passou batida.", "enem", "correcao", "lupa", [["cover", "ide-palco", 1]]],
    ["ide-chaves", "Chaves demais", "Um monte de chaves e uma fechadura só.", "exatas", "correcao", "chaves", [["cover", "ide-palco", 1]]],
    ["ide-tijolos", "Mais um tijolo", "A parede que cresce um tijolo por vez.", "concursos", "engajamento", "tijolos", [["cover", "ide-palco", 1]]],
    ["ide-cadeiras", "Cadeiras vazias", "Fileiras vazias e uma pessoa que ficou.", "cursos", "engajamento", "cadeiras", [["cover", "ide-palco", 1]]],
    ["ide-virada-escada", "Antes e depois da escada", "A escada sem o degrau e a escada inteira.", "reforco", "correcao", "escada", [["compare", "ide-virada", 1]]],
    ["ide-virada-novelo", "Antes e depois do nó", "A corda embolada e a corda em ordem.", "arquitetura", "correcao", "novelo", [["compare", "ide-virada", 1]]],
    ["ide-frase-tinta", "Tudo pintado", "Página inteira marcada e uma frase no espaço limpo.", "creator", "engajamento", "marca", [["quote", "ide-tinta", 1]]],
    ["ide-frase-aviao", "O que voou", "O avião sobre as tentativas amassadas.", "confeitaria", "engajamento", "papel", [["quote", "ide-cheio", 5]]],
  ],
  story: [
    ["story-ide-gaiola", "Story porta aberta", "A gaiola aberta e uma frase para soltar.", "idiomas", "engajamento", "gaiola", [["quote", "ide-palco", 2]], 1],
    ["story-ide-torre", "Story parte um", "Só a primeira parte da pilha, para hoje.", "concursos", "metodo", "torre", [["quote", "ide-claro", 3]], 1],
    ["story-ide-relogio", "Story fatia do dia", "Uma fatia de tempo servida no prato.", "fitness", "engajamento", "relogio", [["quote", "ide-palco", 3]], 0],
    ["story-ide-fosforo", "Story pausa", "O fósforo que saiu da fila.", "psicologia", "engajamento", "fosforo", [["quote", "ide-pe", 3]], 0],
    ["story-ide-livro", "Story livro pintado", "O livro todo amarelo e a chamada do post.", "enem", "engajamento", "marca", [["cover", "ide-claro", 1]]],
    ["story-ide-novelo", "Story ponta solta", "Um nó com a ponta para puxar.", "cursos", "metodo", "novelo", [["quote", "ide-cheio", 2]], 1],
    ["story-ide-tijolos", "Story de hoje", "O tijolo do dia, colocado no lugar.", "fitness", "engajamento", "tijolos", [["quote", "ide-palco", 1]]],
    ["story-ide-virada", "Story antes e depois", "O papel amassado e o papel que voou.", "enem", "correcao", "papel", [["compare", "ide-virada", 1]]],
  ],
};
/** Mão de Gente: cada modelo saiu da leitura de uma referência de 2027. */
const GENTE: Record<TemplateFormatKind, IdeaSpec[]> = {
  carousel: [
    ["mao-pulseira", "Do solto ao fio", "Miçangas soltas voltam para o fio e viram pulseira.", "moda", "engajamento", "micanga", [["cover", "mao-cobre", 1], ["step", "mao-pe", 2], ["step", "mao-moldura", 3], ["step", "mao-palco", 4], ["list", "mao-lista", 2], ["cta", "mao-explosao", 5]]],
    ["mao-estrela", "A original e as cópias", "Uma estrela cromada entre cópias de barro que vão murchando.", "creator", "engajamento", "cromo", [["cover", "mao-cobre", 1], ["step", "mao-foco", 2], ["step", "mao-pe", 3], ["step", "mao-palco", 4], ["list", "mao-lista", 4], ["cta", "mao-explosao", 5]]],
    ["mao-abas", "Abas demais", "Uma fila de janelas se fecha até sobrar uma linha.", "enem", "metodo", "abas", [["cover", "mao-cobre", 1], ["step", "mao-pe", 2], ["step", "mao-moldura", 3], ["step", "mao-palco", 4], ["list", "mao-lista", 4], ["cta", "mao-palco", 5]]],
    ["mao-loja", "A porta da loja", "A porta de aço sobe, a placa aparece e a loja abre.", "geral", "metodo", "vitrine", [["cover", "mao-cobre", 1], ["step", "mao-pe", 2], ["step", "mao-palco", 3], ["step", "mao-pe", 4], ["list", "mao-lista", 5], ["cta", "mao-palco", 5]]],
  ],
  single: [
    ["mao-copiar-colar", "Copiar, colar ou criar", "Menu aberto sobre a estrela, com a opção certa escolhida.", "creator", "engajamento", "cromo", [["quote", "mao-copia", 1]]],
    ["mao-frase-gasta", "Frase com tinta gasta", "Uma frase em degraus, com cara de carimbo antigo.", "confeitaria", "engajamento", "micanga", [["quote", "mao-tinta", 5]]],
    ["mao-aberto-fechado", "Fechado e aberto", "A mesma loja em dois estados, lado a lado.", "arquitetura", "correcao", "vitrine", [["compare", "mao-antes", 1]]],
  ],
  story: [
    ["story-mao-pulseira", "Story pulseira", "A palavra em miçangas e a pulseira pronta.", "moda", "engajamento", "micanga", [["quote", "mao-fio", 5]], 1],
    ["story-mao-abas", "Story abas", "Menu aberto sobre a fila de janelas.", "concursos", "engajamento", "abas", [["quote", "mao-copia", 1]]],
    ["story-mao-loja", "Story loja aberta", "Título que enche a tela e a loja com a luz acesa.", "geral", "repertorio", "vitrine", [["quote", "mao-cobre", 5]]],
  ],
};
const GENTE_FOTO: Record<TemplateFormatKind, PackSpec[]> = {
  carousel: [
    ["mao-retrato", "Foto com miçangas", "Sua foto na capa com uma palavra em miçangas, depois um cartão por página.", "fitness", "bastidores", [["cover", "mao-micanga"], ["step", "mao-cartao"], ["quote", "mao-micanga"], ["list", "mao-lista"], ["cta", "mao-cartao"]], "gen_vermelhao"],
  ],
  single: [
    ["mao-foto-micanga", "Palavra na foto", "Uma foto sua, luz vazada e uma palavra em miçangas.", "confeitaria", "engajamento", [["cover", "mao-micanga"]], "gen_chiclete"],
    ["mao-foto-cartao", "Foto com cartão", "Foto na página inteira com um cartão pequeno e uma etiqueta costurada.", "arquitetura", "repertorio", [["quote", "mao-cartao"]], "gen_toldo"],
  ],
  story: [
    ["story-mao-foto", "Story foto e miçangas", "Foto na tela inteira com a palavra em miçangas.", "pet", "bastidores", [["quote", "mao-micanga"]], "gen_cobalto"],
  ],
};
const DENTRO: Record<TemplateFormatKind, IdeaSpec[]> = {
  carousel: [
    ["dnt-bonecas", "Uma dentro da outra", "Bonecas de encaixe se abrem até a menor, com uma palavra correndo em volta.", "psicologia", "engajamento", "boneca", [["cover", "dnt-fita", 1], ["step", "dnt-pe", 2], ["step", "dnt-recados", 3], ["step", "dnt-carimbo", 4], ["list", "dnt-lista", 3], ["cta", "dnt-palco", 5]]],
    ["dnt-travesseiro", "O peso no travesseiro", "As pedras saem de cima do travesseiro, uma a uma.", "psicologia", "engajamento", "trav", [["cover", "dnt-palco", 1], ["step", "dnt-pe", 2], ["step", "dnt-palco", 3], ["step", "dnt-pe", 4], ["list", "dnt-lista", 2], ["cta", "dnt-palco", 5]]],
    ["dnt-fio", "O fio da cabeça", "O nó sai de dentro da cabeça e vira uma linha.", "psicologia", "metodo", "cabeca", [["cover", "dnt-aspas", 1], ["step", "dnt-pe", 2], ["step", "dnt-carimbo", 3], ["step", "dnt-pe", 4], ["list", "dnt-lista", 4], ["cta", "dnt-palco", 5]]],
    ["dnt-porta", "Muro ou porta", "Um muro ganha porta, e a porta se abre.", "psicologia", "metodo", "porta", [["cover", "dnt-palco", 1], ["step", "dnt-pe", 2], ["step", "dnt-palco", 3], ["step", "dnt-pe", 4], ["list", "dnt-lista", 3], ["cta", "dnt-palco", 5]]],
  ],
  single: [
    ["dnt-e-se", "E se?", "A mesma pergunta em cascata e a cabeça com o nó.", "psicologia", "engajamento", "cabeca", [["quote", "dnt-cascata", 1]]],
    ["dnt-tres-recados", "O que tem dentro", "Três bonecas e um recado para cada uma.", "psicologia", "engajamento", "boneca", [["quote", "dnt-recados", 3]], 1],
    ["dnt-fora-dentro", "Por fora, por dentro", "A mesma reação partida ao meio, em duas tintas e em cor.", "psicologia", "correcao", "boneca", [["compare", "dnt-metade", 1]]],
    ["dnt-muro-porta", "O não com porta", "O muro de um lado e a porta aberta do outro.", "psicologia", "correcao", "porta", [["compare", "dnt-metade", 1]]],
  ],
  story: [
    ["story-dnt-fita", "Story fita", "Uma palavra em volta das bonecas.", "psicologia", "engajamento", "boneca", [["quote", "dnt-fita", 1]]],
    ["story-dnt-peso", "Story peso", "A pedra com etiqueta: de quem é?", "psicologia", "engajamento", "trav", [["quote", "dnt-palco", 2]], 1],
    ["story-dnt-gaveta", "Story e se?", "A pergunta em cascata, no formato de story.", "psicologia", "metodo", "cabeca", [["quote", "dnt-cascata", 2]], 1],
    ["story-dnt-porta", "Story porta", "A porta aberta e uma frase sobre limite.", "psicologia", "engajamento", "porta", [["quote", "dnt-pe", 4]]],
  ],
};
/** Modelos do Por Dentro que giram em torno da foto da pessoa. */
const DENTRO_FOTO: Record<TemplateFormatKind, PackSpec[]> = {
  carousel: [
    ["dnt-retrato", "Quem atende", "Sua foto na capa com a frase espalhada, depois dentro de um perfil.", "psicologia", "bastidores", [["cover", "dnt-foto"], ["step", "dnt-perfil"], ["quote", "dnt-foto"], ["list", "dnt-lista"], ["cta", "dnt-perfil"]], "den_oliva"],
  ],
  single: [
    ["dnt-foto-frase", "Foto com frase espalhada", "Uma foto sua e a frase de margem a margem.", "psicologia", "engajamento", [["quote", "dnt-foto"]], "den_oliva"],
    ["dnt-foto-cabeca", "Foto dentro da cabeça", "Um perfil recortado com a sua foto dentro.", "arquitetura", "engajamento", [["cover", "dnt-perfil"]], "den_oliva"],
  ],
  story: [
    ["story-dnt-foto", "Story foto e frase", "Foto na tela inteira com as palavras espalhadas.", "nutricao", "bastidores", [["quote", "dnt-foto"]], "den_oliva"],
  ],
};
const buildIdea = (format: TemplateFormatKind, family: StyleFamily = "ideia") => ([id, name, description, niche, category, idea, pages, phrase]: IdeaSpec): StarterTemplate =>
  templateForNiche(
    {
      id, name, description, format, category, madeFor: niche, family,
      aspect: format === "story" ? "story" : "carousel",
      paletteId: "",
      layouts: pages.map(([, layout]) => layout),
      // Dia Bom, Achados, Exposição e Meia Voz numeram os passos a partir do 1.
      blocks: pages.map(([kind], i) => page(kind, (family === "dia" || family === "achado" || family === "museu" || family === "meia") && kind === "step" ? pages.slice(0, i + 1).filter(p => p[0] === "step").length : 0)),
      idea: { id: idea, scenes: pages.map(([, , scene]) => scene), ...(["ide-virada", "dnt-metade", "mao-antes"].includes(pages[0]![1]) ? { turn: ["escada", "boneca", "vitrine"].includes(idea) ? 5 : 4 } : {}), ...(phrase ? { phrase } : {}) },
    },
    nicheById(niche)!,
  );

/** Meia Voz: minimalista, um tom de cor por post e uma palavra enorme embaixo de uma linha fina. */
const MEIA: Record<TemplateFormatKind, IdeaSpec[]> = {
  carousel: [
    ["mei-sussurro-serie", "Fale mais baixo", "Uma pessoa, um tom de cor e uma palavra enorme.", "creator", "correcao", "sussurro", [["cover", "mei-cabeca", 1], ["step", "mei-foto", 2], ["step", "mei-cena", 3], ["compare", "mei-par", 1], ["step", "mei-foto", 4], ["cta", "mei-quieta", 5]]],
    ["mei-folga-serie", "O espaço vazio", "A frase no céu de um pátio visto do chão.", "psicologia", "metodo", "folga", [["cover", "mei-vao", 1], ["step", "mei-foto", 2], ["step", "mei-cena", 3], ["quote", "mei-quieta", 2], ["step", "mei-foto", 4], ["cta", "mei-vao", 5]]],
    ["mei-basta-serie", "O suficiente", "Uma foto inteira no tom do post e uma lista com fios.", "advocacia", "metodo", "basta", [["cover", "mei-cena", 1], ["step", "mei-foto", 2], ["list", "mei-lista", 1], ["step", "mei-cena", 3], ["step", "mei-foto", 4], ["cta", "mei-quieta", 5]]],
    ["mei-angulo-serie", "Vire a foto", "A foto deitada para olhar o assunto de outro lado.", "fitness", "repertorio", "angulo", [["cover", "mei-foto", 1], ["step", "mei-foto", 2], ["step", "mei-foto", 3], ["compare", "mei-par", 1], ["step", "mei-cena", 4], ["cta", "mei-cabeca", 5]]],
    ["mei-alicerce-serie", "O que sustenta", "Uma passagem em arco e um objeto no fim dela.", "arquitetura", "repertorio", "alicerce", [["cover", "mei-vao", 1], ["step", "mei-foto", 2], ["step", "mei-cena", 3], ["list", "mei-lista", 1], ["step", "mei-foto", 4], ["cta", "mei-vao", 5]]],
    ["mei-umso-serie", "Uma coisa só", "Um objeto, uma linha e o resto em silêncio.", "moda", "repertorio", "umso", [["cover", "mei-quieta", 1], ["step", "mei-cena", 2], ["step", "mei-foto", 3], ["quote", "mei-vao", 2], ["step", "mei-cena", 4], ["cta", "mei-quieta", 5]]],
    ["mei-demora-serie", "Sem pressa", "Um sofá na relva e tempo de sobra na página.", "nutricao", "metodo", "demora", [["cover", "mei-quieta", 1], ["step", "mei-foto", 2], ["step", "mei-cena", 3], ["compare", "mei-par", 1], ["step", "mei-foto", 4], ["cta", "mei-quieta", 5]]],
    ["mei-limpo-serie", "Tire o excesso", "Do cheio ao limpo, uma página de cada vez.", "estetica", "correcao", "limpo", [["cover", "mei-cabeca", 1], ["compare", "mei-par", 1], ["step", "mei-foto", 2], ["step", "mei-cena", 3], ["list", "mei-lista", 1], ["cta", "mei-cabeca", 5]]],
  ],
  single: [
    ["mei-pessoa", "Pessoa na palavra", "A cabeça cobre o pé da palavra.", "moda", "engajamento", "umso", [["cover", "mei-cabeca", 1]]],
    ["mei-patio", "Texto no céu", "A frase no vazio de um pátio.", "arquitetura", "engajamento", "folga", [["quote", "mei-vao", 1]]],
    ["mei-deitada", "Foto deitada", "Uma dica com a foto virada de lado.", "cursos", "metodo", "angulo", [["step", "mei-foto", 3]]],
    ["mei-par", "Dois arcos", "A mesma foto apagada e inteira.", "contabilidade", "correcao", "limpo", [["compare", "mei-par", 1]]],
    ["mei-lista", "Lista com fios", "Cinco linhas finas e muito espaço.", "enem", "metodo", "basta", [["list", "mei-lista", 1]]],
    ["mei-coisa", "Uma coisa só", "Um objeto no pé da página.", "confeitaria", "engajamento", "sussurro", [["cover", "mei-quieta", 1]]],
  ],
  story: [
    ["story-mei-pessoa", "Story pessoa na palavra", "A cabeça cobre o pé da palavra.", "estetica", "engajamento", "sussurro", [["cover", "mei-cabeca", 1]]],
    ["story-mei-arco", "Story passagem", "A frase no fundo de um arco.", "advocacia", "engajamento", "alicerce", [["quote", "mei-vao", 1]]],
    ["story-mei-cena", "Story foto inteira", "Uma dica sobre a foto no tom do post.", "pet", "metodo", "folga", [["step", "mei-cena", 2]]],
    ["story-mei-sofa", "Story sem pressa", "Um sofá na relva e uma frase.", "psicologia", "engajamento", "demora", [["quote", "mei-quieta", 1]]],
    ["story-mei-lista", "Story lista com fios", "Cinco linhas finas e muito espaço.", "nutricao", "metodo", "limpo", [["list", "mei-lista", 1]]],
    ["story-mei-escada", "Story escada", "Convite no vazio de uma escada.", "idiomas", "engajamento", "umso", [["cta", "mei-vao", 5]]],
  ],
};

/** Exposição: uma coisa comum em tamanho de estátua, e o post é a visita. */
const MUSEU: Record<TemplateFormatKind, IdeaSpec[]> = {
  carousel: [
    ["mus-acervo-serie", "O que você repete", "Um objeto comum do nicho, em tamanho de estátua.", "creator", "repertorio", "acervo", [["cover", "mus-sala", 1], ["step", "mus-parede", 2], ["step", "mus-catalogo", 3], ["step", "mus-parede", 4], ["compare", "mus-duas", 1], ["cta", "mus-ingresso", 5]]],
    ["mus-redoma-serie", "Tire do vidro", "Uma ideia protegida demais, embaixo da redoma.", "nutricao", "correcao", "redoma", [["cover", "mus-sala", 1], ["step", "mus-catalogo", 2], ["step", "mus-parede", 3], ["quote", "mus-frase", 1], ["step", "mus-catalogo", 4], ["cta", "mus-ingresso", 5]]],
    ["mus-emenda-serie", "Consertado com ouro", "Um vaso colado à vista e o que fazer depois do erro.", "advocacia", "correcao", "emenda", [["cover", "mus-sala", 1], ["step", "mus-parede", 2], ["step", "mus-catalogo", 3], ["step", "mus-parede", 4], ["compare", "mus-duas", 1], ["cta", "mus-ingresso", 5]]],
    ["mus-vago-serie", "Pedestal vazio", "Todo mundo olha para um lugar que ainda é seu.", "arquitetura", "engajamento", "vago", [["cover", "mus-sala", 1], ["quote", "mus-frase", 2], ["step", "mus-parede", 2], ["step", "mus-catalogo", 3], ["step", "mus-parede", 4], ["cta", "mus-ingresso", 5]]],
    ["mus-visita-serie", "Audioguia", "Como explicar para quem chega pela primeira vez.", "idiomas", "metodo", "visita", [["cover", "mus-sala", 1], ["step", "mus-catalogo", 2], ["step", "mus-parede", 3], ["step", "mus-parede", 4], ["list", "mus-salas", 1], ["cta", "mus-ingresso", 5]]],
    ["mus-rascunho-serie", "Estudo número um", "A folha amassada que virou peça principal.", "contabilidade", "metodo", "rascunho", [["cover", "mus-sala", 1], ["step", "mus-parede", 2], ["step", "mus-catalogo", 3], ["step", "mus-parede", 4], ["compare", "mus-duas", 1], ["cta", "mus-ingresso", 5]]],
    ["mus-detalhe-serie", "Miudeza gigante", "Um clipe do tamanho de uma estátua.", "estetica", "repertorio", "detalhe", [["cover", "mus-sala", 1], ["step", "mus-catalogo", 2], ["step", "mus-parede", 3], ["quote", "mus-frase", 1], ["step", "mus-parede", 4], ["cta", "mus-ingresso", 5]]],
    ["mus-calma-serie", "O banco da sala", "Uma visita sem pressa.", "psicologia", "metodo", "calma", [["cover", "mus-sala", 1], ["step", "mus-parede", 2], ["step", "mus-catalogo", 3], ["list", "mus-salas", 1], ["step", "mus-parede", 4], ["cta", "mus-ingresso", 5]]],
  ],
  single: [
    ["mus-peca", "Peça da semana", "O objeto do nicho em cima do pedestal.", "fitness", "engajamento", "acervo", [["cover", "mus-sala", 1]]],
    ["mus-vazio", "Lugar reservado", "Um pedestal vazio e uma provocação.", "moda", "engajamento", "vago", [["quote", "mus-sala", 1]]],
    ["mus-parede", "Texto de parede", "Uma frase do tamanho da sala.", "exatas", "engajamento", "rascunho", [["quote", "mus-frase", 1]]],
    ["mus-ficha", "Ficha de catálogo", "Uma dica com a peça em destaque.", "confeitaria", "metodo", "detalhe", [["step", "mus-catalogo", 3]]],
    ["mus-par", "Duas peças", "O que cansa e o que resolve, lado a lado.", "cursos", "correcao", "redoma", [["compare", "mus-duas", 1]]],
    ["mus-mapa", "Planta das salas", "Uma lista em placa de museu.", "enem", "metodo", "visita", [["list", "mus-salas", 1]]],
  ],
  story: [
    ["story-mus-sala", "Story sala do museu", "Peça gigante e público pequeno.", "pet", "repertorio", "acervo", [["cover", "mus-sala", 1]]],
    ["story-mus-vaso", "Story emenda de ouro", "Um vaso colado e uma frase.", "manifesto", "engajamento", "emenda", [["quote", "mus-sala", 1]]],
    ["story-mus-frase", "Story texto de parede", "Uma frase para uma pessoa só ler.", "concursos", "engajamento", "calma", [["quote", "mus-frase", 1]]],
    ["story-mus-ficha", "Story ficha de catálogo", "Uma dica com a peça em destaque.", "reforco", "metodo", "visita", [["step", "mus-catalogo", 2]]],
    ["story-mus-mapa", "Story planta das salas", "Uma lista em placa de museu.", "creator", "metodo", "detalhe", [["list", "mus-salas", 1]]],
    ["story-mus-ingresso", "Story ingresso", "Convite com ingresso para destacar.", "arquitetura", "engajamento", "vago", [["cta", "mus-ingresso", 5]]],
  ],
};

/** Achados: posts de indicação, com objeto no campo por fora e janelas abraçadas por dentro. */
const ACHADO: Record<TemplateFormatKind, IdeaSpec[]> = {
  carousel: [
    ["ach-sites-serie", "Três sites", "Indicações de verdade para cada nicho.", "creator", "repertorio", "sites", [["cover", "ach-campo", 1], ["step", "ach-janela", 2], ["step", "ach-janela", 3], ["step", "ach-janela", 4], ["cta", "ach-salve", 5]]],
    ["ach-salvos-serie", "Você salvou e nunca abriu", "Uma faxina na pasta de salvos.", "geral", "metodo", "salvos", [["cover", "ach-campo", 1], ["step", "ach-vitrine", 2], ["step", "ach-janela", 3], ["step", "ach-janela", 4], ["compare", "ach-duas", 1], ["cta", "ach-salve", 5]]],
    ["ach-indico-serie", "Eu indico", "Como indicar alguém do jeito certo.", "pet", "engajamento", "indico", [["cover", "ach-campo", 1], ["step", "ach-janela", 2], ["step", "ach-vitrine", 3], ["compare", "ach-duas", 1], ["step", "ach-janela", 4], ["cta", "ach-salve", 5]]],
    ["ach-menos-serie", "Faça menos", "Um sofá no campo e três coisas para cortar.", "psicologia", "repertorio", "menos", [["cover", "ach-campo", 1], ["step", "ach-janela", 2], ["step", "ach-janela", 3], ["quote", "ach-foto", 1], ["step", "ach-vitrine", 4], ["cta", "ach-salve", 5]]],
    ["ach-ferramenta-serie", "A ferramenta que se usa", "Escolher pouco e usar bem.", "exatas", "metodo", "ferramenta", [["cover", "ach-campo", 1], ["step", "ach-vitrine", 2], ["step", "ach-janela", 3], ["list", "ach-lista", 1], ["step", "ach-janela", 4], ["cta", "ach-salve", 5]]],
    ["ach-antes-serie", "Antes de dizer sim", "Três perguntas na porta de entrada.", "advocacia", "correcao", "antes", [["cover", "ach-campo", 1], ["step", "ach-janela", 2], ["step", "ach-vitrine", 3], ["step", "ach-janela", 4], ["compare", "ach-duas", 1], ["cta", "ach-salve", 5]]],
    ["ach-degraca-serie", "Não custa nada", "O que muda a semana sem gastar.", "enem", "metodo", "degraca", [["cover", "ach-campo", 1], ["step", "ach-janela", 2], ["step", "ach-vitrine", 3], ["step", "ach-janela", 4], ["list", "ach-lista", 1], ["cta", "ach-salve", 5]]],
    ["ach-costume-serie", "Vira costume", "Regar todo dia, um pouco.", "nutricao", "metodo", "costume", [["cover", "ach-campo", 1], ["step", "ach-vitrine", 2], ["step", "ach-janela", 3], ["step", "ach-janela", 4], ["compare", "ach-duas", 1], ["cta", "ach-salve", 5]]],
  ],
  single: [
    ["ach-achado", "Achado da semana", "Uma indicação em uma janela.", "arquitetura", "repertorio", "sites", [["step", "ach-janela", 2]]],
    ["ach-porta", "Porta no campo", "Título aberto e uma porta no meio do nada.", "contabilidade", "correcao", "antes", [["cover", "ach-campo", 1]]],
    ["ach-orelhao", "Orelhão no campo", "Uma indicação que chama atenção.", "confeitaria", "engajamento", "indico", [["cover", "ach-campo", 1]]],
    ["ach-pausa", "Hoje é sofá", "Uma frase de descanso com o sofá na relva.", "estetica", "engajamento", "menos", [["quote", "ach-campo", 1]]],
    ["ach-pontos", "Foto em pontos", "A foto do nicho se desfaz em retícula.", "moda", "engajamento", "costume", [["quote", "ach-foto", 1]]],
    ["ach-troca", "Duas janelas", "O que cansa e o que resolve.", "cursos", "correcao", "ferramenta", [["compare", "ach-duas", 1]]],
  ],
  story: [
    ["story-ach-sites", "Story três sites", "Capa de indicação com o computador no campo.", "concursos", "repertorio", "sites", [["cover", "ach-campo", 1]]],
    ["story-ach-janela", "Story achado", "Uma indicação em uma janela.", "idiomas", "repertorio", "sites", [["step", "ach-janela", 2]]],
    ["story-ach-foto", "Story foto em pontos", "Foto inteira e frase larga.", "fitness", "engajamento", "costume", [["quote", "ach-foto", 2]]],
    ["story-ach-lista", "Story lista riscada", "Números com volta de pincel.", "reforco", "metodo", "degraca", [["list", "ach-lista", 1]]],
    ["story-ach-objeto", "Story objeto no céu", "O objeto da história em um cartão.", "manifesto", "metodo", "ferramenta", [["step", "ach-vitrine", 3]]],
    ["story-ach-salve", "Story salve este", "Marcador de página e convite.", "creator", "engajamento", "salvos", [["cta", "ach-salve", 5]]],
  ],
};

/** Mesma Tecla: a palavra e o personagem se repetem para falar de repetição. */
const TECLA: Record<TemplateFormatKind, IdeaSpec[]> = {
  carousel: [
    ["tec-repete-serie", "Repete, repete, repete", "A mesma ideia dita até virar marca.", "creator", "repertorio", "repete", [["cover", "tec-moldura", 1], ["step", "tec-grade", 2], ["step", "tec-biscoito", 3], ["step", "tec-fila", 4], ["compare", "tec-dois", 1], ["cta", "tec-volta", 5]]],
    ["tec-igual-serie", "Todo mundo igual", "Um diferente no meio da fila.", "contabilidade", "correcao", "igual", [["cover", "tec-fila", 1], ["step", "tec-biscoito", 2], ["step", "tec-grade", 3], ["compare", "tec-dois", 1], ["step", "tec-eco", 4], ["cta", "tec-volta", 5]]],
    ["tec-maisuma-serie", "Mais uma vez", "Como o difícil vira costume.", "pet", "metodo", "maisuma", [["cover", "tec-moldura", 1], ["step", "tec-biscoito", 2], ["step", "tec-grade", 3], ["list", "tec-lista", 1], ["step", "tec-fila", 4], ["cta", "tec-volta", 5]]],
    ["tec-amanha-serie", "Amanhã eu faço", "A desculpa que tem agenda própria.", "idiomas", "correcao", "amanha", [["cover", "tec-dupla", 1], ["step", "tec-grade", 2], ["step", "tec-biscoito", 3], ["step", "tec-eco", 4], ["compare", "tec-dois", 1], ["cta", "tec-volta", 5]]],
    ["tec-porque-serie", "A pergunta de sempre", "Dúvida repetida vira conteúdo.", "psicologia", "engajamento", "porque", [["cover", "tec-dupla", 1], ["step", "tec-eco", 2], ["step", "tec-grade", 3], ["step", "tec-biscoito", 4], ["list", "tec-lista", 1], ["cta", "tec-volta", 5]]],
    ["tec-tododia-serie", "Um pouco por dia", "Rotina pequena que aguenta quarta-feira.", "nutricao", "metodo", "tododia", [["cover", "tec-moldura", 1], ["step", "tec-grade", 2], ["step", "tec-fila", 3], ["list", "tec-lista", 1], ["step", "tec-biscoito", 4], ["cta", "tec-volta", 5]]],
    ["tec-denovo-serie", "De novo, não", "O mesmo erro no mesmo lugar.", "concursos", "correcao", "denovo", [["cover", "tec-dupla", 1], ["step", "tec-fila", 2], ["step", "tec-grade", 3], ["compare", "tec-dois", 1], ["step", "tec-biscoito", 4], ["cta", "tec-volta", 5]]],
    ["tec-voltei-serie", "Cliente que volta", "O motivo da segunda visita.", "confeitaria", "bastidores", "voltei", [["cover", "tec-moldura", 1], ["step", "tec-eco", 2], ["step", "tec-grade", 3], ["step", "tec-biscoito", 4], ["compare", "tec-dois", 1], ["cta", "tec-volta", 5]]],
  ],
  single: [
    ["tec-quadro", "Quadro na parede", "Moldura dourada com a palavra em três adesivos.", "moda", "engajamento", "voltei", [["cover", "tec-moldura", 1]]],
    ["tec-medo", "Sem medo de repetir", "Título em adesivo e personagem em par.", "geral", "engajamento", "repete", [["quote", "tec-dupla", 1]]],
    ["tec-diferente", "O diferente da fila", "Uma fila igual e um fora do padrão.", "arquitetura", "correcao", "igual", [["quote", "tec-fila", 1]]],
    ["tec-agenda", "Amanhã ou terça", "Duas agendas para a mesma tarefa.", "enem", "correcao", "amanha", [["compare", "tec-dois", 1]]],
    ["tec-eco", "Palavra em eco", "A palavra enche a página atrás do bicho.", "fitness", "engajamento", "maisuma", [["quote", "tec-eco", 1]]],
    ["tec-recado", "Recado no guardanapo", "Cartão ondulado com tarjas tracejadas.", "reforco", "repertorio", "tododia", [["step", "tec-biscoito", 3]]],
  ],
  story: [
    ["story-tec-quadro", "Story quadro", "Moldura dourada e três adesivos.", "estetica", "engajamento", "tododia", [["cover", "tec-moldura", 1]]],
    ["story-tec-par", "Story em par", "Título em adesivo e personagem em dobro.", "advocacia", "correcao", "denovo", [["quote", "tec-dupla", 1]]],
    ["story-tec-fila", "Story fila", "Muitos iguais e um diferente.", "creator", "engajamento", "igual", [["quote", "tec-fila", 1]]],
    ["story-tec-recado", "Story recado", "Cartão ondulado sobre papel amassado.", "exatas", "metodo", "porque", [["step", "tec-biscoito", 3]]],
    ["story-tec-lista", "Story lista", "Itens numerados em selos ondulados.", "cursos", "metodo", "maisuma", [["list", "tec-lista", 1]]],
    ["story-tec-volta", "Story volte sempre", "Personagem grande e um convite.", "confeitaria", "engajamento", "voltei", [["cta", "tec-volta", 5]]],
  ],
};

/** Natureza-morta: um objeto numa mesa de estúdio conta a história e volta em cada página com outro tratamento. */
const NATUREZA: Record<TemplateFormatKind, IdeaSpec[]> = {
  carousel: [
    ["nat-pavio-serie", "Queimando pelas pontas", "A vela que acaba antes da semana.", "psicologia", "correcao", "pavio", [["cover", "nat-mesa", 1], ["step", "nat-perto", 2], ["step", "nat-folhas", 3], ["step", "nat-tinta", 4], ["compare", "nat-dois", 1], ["cta", "nat-restos", 5]]],
    ["nat-ratoeira-serie", "Bom demais", "A oferta com mola e as perguntas certas.", "advocacia", "correcao", "ratoeira", [["cover", "nat-mesa", 1], ["step", "nat-perto", 2], ["step", "nat-folhas", 3], ["compare", "nat-dois", 1], ["step", "nat-tinta", 4], ["cta", "nat-restos", 5]]],
    ["nat-castelo-serie", "Castelo de cartas", "O que está alto e sem base.", "contabilidade", "metodo", "castelo", [["cover", "nat-mesa", 1], ["step", "nat-tinta", 2], ["step", "nat-folhas", 3], ["list", "nat-lista", 1], ["step", "nat-perto", 4], ["cta", "nat-restos", 5]]],
    ["nat-gelo-serie", "Depois eu vejo", "O preço de adiar, em gotas.", "idiomas", "engajamento", "gelo", [["cover", "nat-mesa", 1], ["step", "nat-perto", 2], ["step", "nat-folhas", 3], ["step", "nat-tinta", 4], ["compare", "nat-dois", 1], ["cta", "nat-restos", 5]]],
    ["nat-doce-serie", "Doce e rápido", "Recompensa curta e o que fica no palito.", "creator", "repertorio", "pirulito", [["cover", "nat-mesa", 1], ["step", "nat-tinta", 2], ["step", "nat-folhas", 3], ["compare", "nat-dois", 1], ["step", "nat-perto", 4], ["cta", "nat-restos", 5]]],
    ["nat-lapis-serie", "Quase pronto", "Tanto ajuste que o lápis acabou.", "arquitetura", "correcao", "toco", [["cover", "nat-mesa", 1], ["step", "nat-perto", 2], ["step", "nat-folhas", 3], ["list", "nat-lista", 1], ["step", "nat-tinta", 4], ["cta", "nat-restos", 5]]],
    ["nat-ovo-serie", "Vai com calma", "O que é novo e pede cuidado.", "geral", "metodo", "ovo", [["cover", "nat-mesa", 1], ["step", "nat-tinta", 2], ["step", "nat-folhas", 3], ["compare", "nat-dois", 1], ["step", "nat-perto", 4], ["cta", "nat-restos", 5]]],
    ["nat-telefone-serie", "Ninguém atende", "O silêncio que responde por você.", "moda", "engajamento", "telefone", [["cover", "nat-mesa", 1], ["step", "nat-perto", 2], ["step", "nat-folhas", 3], ["compare", "nat-dois", 1], ["list", "nat-lista", 1], ["cta", "nat-restos", 5]]],
  ],
  single: [
    ["nat-vela", "Vela na mesa", "Cena de estúdio com título em massinha.", "psicologia", "engajamento", "pavio", [["cover", "nat-mesa", 1]]],
    ["nat-isca", "Isca em uma cor", "Ratoeira em duas tintas e frase com fio.", "contabilidade", "correcao", "ratoeira", [["quote", "nat-tinta", 1]]],
    ["nat-cartas", "Dois tempos do castelo", "O castelo caído e o castelo de pé.", "arquitetura", "correcao", "castelo", [["compare", "nat-dois", 1]]],
    ["nat-palito", "Palito de perto", "Doce enorme no escuro e frase solta.", "nutricao", "engajamento", "pirulito", [["quote", "nat-perto", 1]]],
    ["nat-toco", "Folhas e lápis", "Um texto em folhas empilhadas.", "enem", "repertorio", "toco", [["step", "nat-folhas", 3]]],
    ["nat-gancho", "Telefone na mesa", "O telefone que toca sozinho.", "creator", "engajamento", "telefone", [["cover", "nat-mesa", 1]]],
  ],
  story: [
    ["story-nat-vela", "Story vela", "Mesa, vela e um recado.", "psicologia", "engajamento", "pavio", [["cover", "nat-mesa", 1]]],
    ["story-nat-gelo", "Story gelo", "Frase com fio e gelo em uma cor.", "fitness", "engajamento", "gelo", [["quote", "nat-tinta", 1]]],
    ["story-nat-ovo", "Story ovo", "Folhas empilhadas com um cuidado.", "pet", "metodo", "ovo", [["step", "nat-folhas", 3]]],
    ["story-nat-isca", "Story isca", "Ratoeira de perto e frase solta.", "advocacia", "correcao", "ratoeira", [["quote", "nat-perto", 1]]],
    ["story-nat-lapis", "Story lápis", "Apontando e escrevendo, lado a lado.", "concursos", "correcao", "toco", [["compare", "nat-dois", 1]]],
    ["story-nat-convite", "Story convite", "O que sobrou do doce e uma chamada.", "confeitaria", "engajamento", "pirulito", [["cta", "nat-restos", 5]]],
  ],
};

/** Muito Prazer: apresentação pessoal, com personagem montável que atravessa as páginas. */
const PRAZER: Record<TemplateFormatKind, IdeaSpec[]> = {
  carousel: [
    ["prz-oi-serie", "Muito prazer", "Quem é você, em seis páginas que emendam.", "creator", "bastidores", "oi", [["cover", "prz-oi", 1], ["step", "prz-outra", 2], ["step", "prz-foto", 3], ["step", "prz-bichos", 4], ["list", "prz-lista", 1], ["cta", "prz-tchau", 5]]],
    ["prz-equipe-serie", "Conheça a equipe", "Os bichos da casa com cargo e crachá.", "pet", "bastidores", "equipe", [["cover", "prz-oi", 1], ["step", "prz-outra", 2], ["step", "prz-bichos", 3], ["compare", "prz-dois", 1], ["step", "prz-contorno", 4], ["cta", "prz-tchau", 5]]],
    ["prz-rotina-serie", "Um dia comigo", "Do primeiro café ao fim do expediente.", "arquitetura", "bastidores", "rotina", [["cover", "prz-oi", 1], ["step", "prz-outra", 2], ["step", "prz-contorno", 3], ["compare", "prz-dois", 1], ["step", "prz-foto", 4], ["cta", "prz-tchau", 5]]],
    ["prz-comeco-serie", "Como eu comecei", "Tropeço, virada e o que ficou.", "confeitaria", "bastidores", "comeco", [["cover", "prz-oi", 1], ["step", "prz-outra", 2], ["step", "prz-lapis", 3], ["step", "prz-foto", 4], ["compare", "prz-dois", 1], ["cta", "prz-lapis", 5]]],
    ["prz-achismo-serie", "O que acham que eu faço", "Três achismos desfeitos com humor.", "psicologia", "correcao", "achismo", [["cover", "prz-oi", 1], ["step", "prz-outra", 2], ["step", "prz-lapis", 3], ["step", "prz-contorno", 4], ["compare", "prz-dois", 1], ["cta", "prz-tchau", 5]]],
    ["prz-jogo-serie", "Duas verdades e uma mentira", "Jogo para a pessoa votar nos comentários.", "geral", "engajamento", "jogo", [["cover", "prz-oi", 1], ["step", "prz-outra", 2], ["step", "prz-lapis", 3], ["step", "prz-contorno", 4], ["compare", "prz-dois", 1], ["cta", "prz-inteiro", 5]]],
    ["prz-combinado-serie", "Trabalhar comigo", "O caminho do primeiro oi até a entrega.", "contabilidade", "metodo", "combinado", [["cover", "prz-oi", 1], ["step", "prz-outra", 2], ["step", "prz-lapis", 3], ["list", "prz-lista", 1], ["step", "prz-foto", 4], ["cta", "prz-tchau", 5]]],
    ["prz-motivo-serie", "Por que eu faço isso", "O que move o seu trabalho, dito de perto.", "reforco", "bastidores", "motivo", [["cover", "prz-oi", 1], ["step", "prz-outra", 2], ["step", "prz-contorno", 3], ["step", "prz-foto", 4], ["list", "prz-lista", 1], ["cta", "prz-inteiro", 5]]],
  ],
  single: [
    ["prz-ola", "Prazer, sou eu", "O personagem acena e você se apresenta.", "creator", "bastidores", "oi", [["cover", "prz-inteiro", 1]]],
    ["prz-cargos", "Cargos da equipe", "Cachorro e gato com seta e função.", "pet", "bastidores", "equipe", [["cover", "prz-bichos", 1]]],
    ["prz-retrato", "Eu, sem filtro", "Foto sua em polaroide com clipe.", "psicologia", "bastidores", "comeco", [["quote", "prz-foto", 1]]],
    ["prz-balao", "O que acham e o que é", "Dois balões e o personagem no meio.", "contabilidade", "correcao", "achismo", [["compare", "prz-dois", 1]]],
    ["prz-riscado", "Recado riscado", "Mão gigante com lápis e uma frase.", "enem", "engajamento", "combinado", [["quote", "prz-lapis", 1]]],
    ["prz-de-perto", "De perto", "Foto recortada com contorno e estrelas.", "moda", "bastidores", "motivo", [["cover", "prz-contorno", 1]]],
  ],
  story: [
    ["story-prz-oi", "Story oi", "O personagem acenando na tela inteira.", "creator", "bastidores", "oi", [["quote", "prz-inteiro", 1]]],
    ["story-prz-equipe", "Story equipe", "Os bichos e os cargos.", "pet", "bastidores", "equipe", [["quote", "prz-bichos", 1]]],
    ["story-prz-dia", "Story do dia", "Polaroide e um recado curto.", "geral", "bastidores", "rotina", [["quote", "prz-foto", 1]]],
    ["story-prz-jogo", "Story jogo", "Convite para votar.", "fitness", "engajamento", "jogo", [["quote", "prz-contorno", 1]]],
    ["story-prz-achismo", "Story achismo", "Dois balões sobre o seu trabalho.", "estetica", "correcao", "achismo", [["compare", "prz-dois", 1]]],
    ["story-prz-convite", "Story convite", "Chamada para conversar no direct.", "idiomas", "engajamento", "combinado", [["cta", "prz-tchau", 5]]],
  ],
};

/** Preço Bom: promoção e varejo, com a manchete em placa e o preço em etiqueta. */
const PRECO: Record<TemplateFormatKind, IdeaSpec[]> = {
  carousel: [
    ["pre-liquida-serie", "Queima de estoque", "Placa em fuga, produto por cima e preço em etiqueta.", "moda", "engajamento", "liquida", [["cover", "pre-campanha", 1], ["step", "pre-produto", 2], ["step", "pre-fala", 3], ["list", "pre-lista", 1], ["step", "pre-parede", 4], ["cta", "pre-loja", 5]]],
    ["pre-chegada-serie", "Acabou de chegar", "Novidade na loja, da caixa para a prateleira.", "confeitaria", "engajamento", "chegada", [["cover", "pre-campanha", 1], ["step", "pre-produto", 2], ["step", "pre-parede", 3], ["compare", "pre-dois", 1], ["step", "pre-fala", 4], ["cta", "pre-loja", 5]]],
    ["pre-combo-serie", "Leve três, pague duas", "Kit com a conta feita, para quem compra junto.", "pet", "engajamento", "combo", [["cover", "pre-campanha", 1], ["step", "pre-produto", 2], ["step", "pre-fala", 3], ["compare", "pre-dois", 1], ["step", "pre-cupom", 4], ["cta", "pre-parede", 5]]],
    ["pre-entrega-serie", "Frete grátis", "Prazo, embalagem e entrega, sem letra miúda.", "geral", "metodo", "entrega", [["cover", "pre-parede", 1], ["step", "pre-cupom", 2], ["step", "pre-fala", 3], ["list", "pre-lista", 1], ["step", "pre-produto", 4], ["cta", "pre-loja", 5]]],
    ["pre-ultimas-serie", "Últimas unidades", "Aviso honesto de estoque no fim.", "fitness", "engajamento", "ultimas", [["cover", "pre-campanha", 1], ["step", "pre-produto", 2], ["step", "pre-parede", 3], ["compare", "pre-dois", 1], ["step", "pre-fala", 4], ["cta", "pre-cupom", 5]]],
    ["pre-cupom-serie", "Seu cupom chegou", "Cupom com picote e a regra na cara.", "cursos", "engajamento", "cupom", [["cover", "pre-cupom", 1], ["step", "pre-produto", 2], ["step", "pre-fala", 3], ["list", "pre-lista", 1], ["step", "pre-parede", 4], ["cta", "pre-campanha", 5]]],
    ["pre-valor-serie", "O que tem no preço", "Explica o valor antes de falar de desconto.", "arquitetura", "metodo", "valor", [["cover", "pre-fala", 1], ["step", "pre-produto", 2], ["step", "pre-parede", 3], ["compare", "pre-dois", 1], ["step", "pre-cupom", 4], ["cta", "pre-loja", 5]]],
    ["pre-volte-serie", "Cliente da casa", "Agradece, premia a volta e pede indicação.", "estetica", "engajamento", "volte", [["cover", "pre-campanha", 1], ["step", "pre-cupom", 2], ["step", "pre-parede", 3], ["list", "pre-lista", 1], ["step", "pre-fala", 4], ["cta", "pre-loja", 5]]],
  ],
  single: [
    ["pre-oferta", "Oferta da semana", "Produto, preço antigo riscado e preço novo em etiqueta.", "moda", "engajamento", "liquida", [["step", "pre-produto", 2]]],
    ["pre-novidade", "Novidade na loja", "Fachada com toldo e o produto no balcão.", "confeitaria", "engajamento", "chegada", [["cover", "pre-loja", 1]]],
    ["pre-cupom-post", "Cupom de desconto", "Cupom grande com picote, pronto para trocar o código.", "geral", "engajamento", "cupom", [["cover", "pre-cupom", 1]]],
    ["pre-aviso", "Aviso em placa", "Só letra, em fuga, enchendo a página.", "fitness", "engajamento", "ultimas", [["quote", "pre-parede", 1]]],
    ["pre-pessoa", "Pessoa e placa", "Alguém embaixo da frase e o texto ao lado.", "creator", "engajamento", "valor", [["quote", "pre-fala", 1]]],
    ["pre-dois-avisos", "Dois avisos", "O jeito vago e o jeito claro de anunciar.", "concursos", "correcao", "liquida", [["compare", "pre-dois", 1]]],
  ],
  story: [
    ["story-pre-oferta", "Story oferta", "Produto e etiqueta de preço na tela inteira.", "moda", "engajamento", "liquida", [["step", "pre-produto", 2]]],
    ["story-pre-chegou", "Story chegou", "Campanha com pessoa, placa e produto.", "creator", "engajamento", "chegada", [["quote", "pre-campanha", 1]]],
    ["story-pre-cupom", "Story cupom", "Cupom com picote e condição.", "confeitaria", "engajamento", "cupom", [["quote", "pre-cupom", 1]]],
    ["story-pre-entrega", "Story entrega", "Placa inteira com o prazo embaixo.", "pet", "bastidores", "entrega", [["quote", "pre-parede", 1]]],
    ["story-pre-loja", "Story loja aberta", "Toldo, frase e produto no balcão.", "geral", "bastidores", "volte", [["quote", "pre-loja", 1]]],
    ["story-pre-ultimas", "Story últimas", "Aviso de estoque com a pessoa embaixo da placa.", "fitness", "engajamento", "ultimas", [["quote", "pre-fala", 1]], 1],
  ],
};

/** Dia Bom: lifestyle, com a palavra por trás de quem está na foto. */
const DIA: Record<TemplateFormatKind, IdeaSpec[]> = {
  carousel: [
    ["dia-cafezinho-serie", "Primeiro o café", "A palavra passa por trás da xícara e o dia começa devagar.", "contabilidade", "metodo", "cafezinho", [["cover", "dia-foto", 1], ["step", "dia-objeto", 2], ["step", "dia-tela", 3], ["list", "dia-lista", 1], ["step", "dia-texto", 4], ["cta", "dia-janela", 5]]],
    ["dia-rua-serie", "Lá fora", "Parede de sol, palavra enorme e uma pessoa na frente dela.", "moda", "engajamento", "rua", [["cover", "dia-foto", 1], ["step", "dia-tela", 2], ["step", "dia-objeto", 3], ["compare", "dia-dois", 1], ["step", "dia-pilha", 4], ["cta", "dia-linha", 5]]],
    ["dia-folego-serie", "Pausa para respirar", "Um minuto de calma, com a palavra no horizonte.", "psicologia", "metodo", "folego", [["cover", "dia-foto", 1], ["step", "dia-texto", 2], ["step", "dia-objeto", 3], ["list", "dia-lista", 1], ["step", "dia-tela", 4], ["cta", "dia-janela", 5]]],
    ["dia-ceu-serie", "Vá com confiança", "Céu aberto e uma chegada tranquila.", "advocacia", "metodo", "ceu", [["cover", "dia-linha", 1], ["step", "dia-tela", 2], ["step", "dia-texto", 3], ["compare", "dia-dois", 1], ["step", "dia-objeto", 4], ["cta", "dia-foto", 5]]],
    ["dia-domingo-serie", "Hoje é folga", "Cadeira na beira do mar e nenhuma notificação.", "fitness", "engajamento", "domingo", [["cover", "dia-foto", 1], ["step", "dia-tela", 2], ["step", "dia-texto", 3], ["list", "dia-lista", 1], ["step", "dia-janela", 4], ["cta", "dia-foto", 5]]],
    ["dia-juntas-serie", "Melhor em dupla", "Duas pessoas, uma palavra e muita cor.", "creator", "engajamento", "juntas", [["cover", "dia-janela", 1], ["step", "dia-tela", 2], ["step", "dia-objeto", 3], ["compare", "dia-dois", 1], ["step", "dia-pilha", 4], ["cta", "dia-foto", 5]]],
    ["dia-offline-serie", "Chega de barulho", "Jornal na cara e a palavra por trás.", "enem", "metodo", "offline", [["cover", "dia-foto", 1], ["step", "dia-objeto", 2], ["step", "dia-texto", 3], ["list", "dia-lista", 1], ["step", "dia-tela", 4], ["cta", "dia-linha", 5]]],
    ["dia-espelho-serie", "Olhe com carinho", "Rotina curta de cuidado, na luz da janela.", "estetica", "metodo", "espelho", [["cover", "dia-janela", 1], ["step", "dia-texto", 2], ["step", "dia-objeto", 3], ["compare", "dia-dois", 1], ["step", "dia-tela", 4], ["cta", "dia-foto", 5]]],
  ],
  single: [
    ["dia-rua-frase", "Palavra e sol", "A palavra atrás de quem senta no sol.", "moda", "engajamento", "rua", [["quote", "dia-foto", 1]]],
    ["dia-folego-frase", "Um minuto", "Foto calma e uma frase curta.", "psicologia", "engajamento", "folego", [["quote", "dia-foto", 1]], 1],
    ["dia-ceu-frase", "Contorno na frente", "A letra passa por trás e o contorno volta na frente.", "advocacia", "engajamento", "ceu", [["quote", "dia-linha", 1]]],
    ["dia-juntas-frase", "Marque a sua dupla", "Foto em janela, com as pessoas saindo da moldura.", "creator", "engajamento", "juntas", [["quote", "dia-janela", 1]]],
    ["dia-espelho-frase", "Frase empilhada", "Só letra: bloco, cursiva e emojis.", "estetica", "engajamento", "espelho", [["quote", "dia-pilha", 1]]],
    ["dia-offline-antes", "Dois jeitos", "O mesmo dia, de um jeito e de outro.", "concursos", "correcao", "offline", [["compare", "dia-dois", 1]]],
  ],
  story: [
    ["story-dia-cafe", "Story do café", "A palavra atrás da xícara.", "confeitaria", "engajamento", "cafezinho", [["quote", "dia-foto", 1]]],
    ["story-dia-rua", "Story na rua", "Cor na parede e palavra enorme.", "moda", "bastidores", "rua", [["quote", "dia-linha", 1]], 1],
    ["story-dia-domingo", "Story de folga", "Mar, cadeira e uma frase.", "fitness", "bastidores", "domingo", [["quote", "dia-foto", 1]]],
    ["story-dia-juntas", "Story em dupla", "Janela com as duas saindo da moldura.", "creator", "engajamento", "juntas", [["quote", "dia-janela", 1]], 1],
    ["story-dia-espelho", "Story com carinho", "Pessoa recortada na cor e palavra por trás.", "estetica", "engajamento", "espelho", [["quote", "dia-tela", 1]]],
    ["story-dia-folego", "Story respiro", "Bloco e cursiva empilhados.", "psicologia", "engajamento", "folego", [["quote", "dia-pilha", 1]], 1],
  ],
};

/** Voz Alta: a frase é a personagem e a pessoa é o palco. */
const VOZ: Record<TemplateFormatKind, IdeaSpec[]> = {
  carousel: [
    ["voz-fala-serie", "Fale alto", "A frase em bloco cobre o rosto e vira a imagem.", "creator", "metodo", "fala", [["cover", "voz-rosto", 1], ["step", "voz-tela", 2], ["step", "voz-parede", 3], ["compare", "voz-dois", 1], ["step", "voz-desenho", 4], ["cta", "voz-rosto", 5]]],
    ["voz-aceso-serie", "Ideia acesa", "Palavras em neon acendem sobre o corpo, no escuro.", "psicologia", "engajamento", "aceso", [["cover", "voz-neon", 1], ["step", "voz-parede", 2], ["step", "voz-desenho", 3], ["list", "voz-lista", 1], ["step", "voz-volta", 4], ["cta", "voz-neon", 5]]],
    ["voz-colo-serie", "Letra que abraça", "Letra gorda em volta de uma risada.", "confeitaria", "engajamento", "colo", [["cover", "voz-abraco", 1], ["step", "voz-abraca", 2], ["step", "voz-desenho", 3], ["compare", "voz-dois", 1], ["step", "voz-tela", 4], ["cta", "voz-abraco", 5]]],
    ["voz-tamanho-serie", "Palavra gigante", "Uma palavra enorme passa por cima do retrato.", "arquitetura", "metodo", "tamanho", [["cover", "voz-gigante", 1], ["step", "voz-tela", 2], ["step", "voz-desenho", 3], ["list", "voz-lista", 1], ["step", "voz-parede", 4], ["cta", "voz-gigante", 5]]],
    ["voz-eco-serie", "Diga de novo", "Voz de estúdio e uma ideia repetida de vários jeitos.", "idiomas", "metodo", "eco", [["cover", "voz-rosto", 1], ["step", "voz-parede", 2], ["step", "voz-tela", 3], ["compare", "voz-dois", 1], ["step", "voz-desenho", 4], ["cta", "voz-rosto", 5]]],
    ["voz-agora-serie", "A hora é agora", "A frase dá a volta na pessoa que olha o relógio.", "contabilidade", "metodo", "agora", [["cover", "voz-volta", 1], ["step", "voz-desenho", 2], ["step", "voz-parede", 3], ["list", "voz-lista", 1], ["step", "voz-abraca", 4], ["cta", "voz-volta", 5]]],
    ["voz-ginga-serie", "Do seu jeito", "Texto que acompanha a silhueta, com pose de gala.", "moda", "engajamento", "ginga", [["cover", "voz-volta", 1], ["step", "voz-abraca", 2], ["step", "voz-tela", 3], ["compare", "voz-dois", 1], ["step", "voz-desenho", 4], ["cta", "voz-volta", 5]]],
    ["voz-salto-serie", "Vai com medo", "Palavras acesas no corpo de quem se prepara para ir.", "fitness", "engajamento", "salto", [["cover", "voz-neon", 1], ["step", "voz-parede", 2], ["step", "voz-desenho", 3], ["list", "voz-lista", 1], ["step", "voz-tela", 4], ["cta", "voz-neon", 5]]],
  ],
  single: [
    ["voz-fala-frase", "Rosto e frase", "Bloco pesado e linha à mão sobre o retrato.", "creator", "engajamento", "fala", [["quote", "voz-rosto", 1]]],
    ["voz-aceso-frase", "Letreiro no escuro", "Palavras em neon sobre o corpo.", "moda", "engajamento", "aceso", [["quote", "voz-neon", 1]]],
    ["voz-agora-frase", "Volta na silhueta", "O apoio anda pelo contorno da pessoa.", "concursos", "engajamento", "agora", [["quote", "voz-volta", 1]]],
    ["voz-colo-frase", "Risada abraçada", "Letra gorda em volta do rosto.", "nutricao", "engajamento", "colo", [["quote", "voz-abraco", 1]]],
    ["voz-tamanho-frase", "Uma palavra só", "A palavra enorme por cima do retrato, em cartão de cor.", "estetica", "engajamento", "tamanho", [["quote", "voz-gigante", 1]]],
    ["voz-eco-antes", "Baixo e alto", "Um lado sussurra e o outro grita.", "advocacia", "correcao", "eco", [["compare", "voz-dois", 1]]],
  ],
  story: [
    ["story-voz-fala", "Story em bloco", "A frase cobre o rosto.", "creator", "engajamento", "fala", [["quote", "voz-rosto", 1]], 1],
    ["story-voz-aceso", "Story aceso", "Palavras em neon no escuro.", "psicologia", "engajamento", "aceso", [["quote", "voz-neon", 1]], 1],
    ["story-voz-colo", "Story abraço", "Letra gorda em volta da risada.", "confeitaria", "engajamento", "colo", [["quote", "voz-abraco", 1]], 1],
    ["story-voz-ginga", "Story silhueta", "O texto acompanha o contorno da pessoa.", "moda", "engajamento", "ginga", [["quote", "voz-volta", 1]]],
    ["story-voz-tamanho", "Story gigante", "Uma palavra enorme num cartão de cor.", "arquitetura", "engajamento", "tamanho", [["quote", "voz-gigante", 1]], 1],
    ["story-voz-salto", "Story desenho", "Frase em arco e um desenho grande.", "fitness", "engajamento", "salto", [["quote", "voz-desenho", 1]]],
  ],
};

/** Figurinha: o gesto da pessoa é a piada e a frase vem colada por cima. */
const FIGURA: Record<TemplateFormatKind, IdeaSpec[]> = {
  carousel: [
    ["fig-esconde-serie", "Atrás do livro", "A pessoa se esconde atrás de um livro e a frase entrega.", "creator", "engajamento", "esconde", [["cover", "fig-capa", 1], ["step", "fig-recado", 2], ["step", "fig-feed", 3], ["compare", "fig-dois", 1], ["step", "fig-perto", 4], ["cta", "fig-capa", 5]]],
    ["fig-deboche-serie", "Óculos e segue", "Deboche elegante para falar de crítica e opinião.", "moda", "engajamento", "deboche", [["cover", "fig-perto", 1], ["step", "fig-feed", 2], ["step", "fig-recado", 3], ["list", "fig-lista", 1], ["step", "fig-cartela", 4], ["cta", "fig-capa", 5]]],
    ["fig-pedaco-serie", "Uma fatia por vez", "Um projeto grande cortado em pedaços, com melancia.", "nutricao", "metodo", "pedaco", [["cover", "fig-capa", 1], ["step", "fig-feed", 2], ["step", "fig-recado", 3], ["compare", "fig-dois", 1], ["step", "fig-cartela", 4], ["cta", "fig-capa", 5]]],
    ["fig-segredo-serie", "Só entre nós", "Uma piscada e um segredo que é o básico bem feito.", "estetica", "metodo", "segredo", [["cover", "fig-perto", 1], ["step", "fig-recado", 2], ["step", "fig-feed", 3], ["list", "fig-lista", 1], ["step", "fig-cartela", 4], ["cta", "fig-capa", 5]]],
    ["fig-susto-serie", "Respira", "Do susto à lista curta do que fazer hoje.", "concursos", "metodo", "susto", [["cover", "fig-capa", 1], ["step", "fig-recado", 2], ["step", "fig-feed", 3], ["list", "fig-lista", 1], ["step", "fig-perto", 4], ["cta", "fig-capa", 5]]],
    ["fig-extra-serie", "Extra, extra", "A manchete e o que está no terceiro parágrafo.", "advocacia", "metodo", "extra", [["cover", "fig-capa", 1], ["step", "fig-recado", 2], ["step", "fig-feed", 3], ["compare", "fig-dois", 1], ["step", "fig-cartela", 4], ["cta", "fig-capa", 5]]],
    ["fig-trono-serie", "Pausa no trono", "Descanso marcado na agenda, em pose de festa.", "psicologia", "engajamento", "trono", [["cover", "fig-capa", 1], ["step", "fig-feed", 2], ["step", "fig-recado", 3], ["compare", "fig-dois", 1], ["step", "fig-cartela", 4], ["cta", "fig-capa", 5]]],
    ["fig-festa-serie", "Coma o bolo antes", "Comemorar as pequenas vitórias, com lista.", "confeitaria", "bastidores", "festa", [["cover", "fig-perto", 1], ["step", "fig-cartela", 2], ["step", "fig-feed", 3], ["list", "fig-lista", 1], ["step", "fig-recado", 4], ["cta", "fig-capa", 5]]],
  ],
  single: [
    ["fig-susto-frase", "Surtar cansa", "Careta e frase em adesivos.", "enem", "engajamento", "susto", [["quote", "fig-capa", 1]]],
    ["fig-deboche-frase", "Print e segue", "Rosto de perto e um recado colado.", "creator", "engajamento", "deboche", [["quote", "fig-perto", 1]]],
    ["fig-segredo-frase", "Post no feed", "Ícones do feed, objeto do nicho em figurinha e recado.", "estetica", "engajamento", "segredo", [["quote", "fig-feed", 1]]],
    ["fig-pedaco-frase", "Cartela de adesivos", "Folha de adesivos com os objetos do nicho.", "confeitaria", "engajamento", "pedaco", [["quote", "fig-cartela", 1]]],
    ["fig-extra-antes", "Certo e errado", "Dois papéis inclinados, com xis e certo.", "advocacia", "correcao", "extra", [["compare", "fig-dois", 1]]],
    ["fig-esconde-frase", "Desenho e recado", "Um desenho enorme e a frase em adesivos.", "creator", "engajamento", "esconde", [["quote", "fig-recado", 1]]],
  ],
  story: [
    ["story-fig-trono", "Story pausa", "Pose de festa e uma pergunta.", "psicologia", "engajamento", "trono", [["quote", "fig-capa", 1]]],
    ["story-fig-festa", "Story tem bolo", "Rosto de perto e uma vitória para contar.", "confeitaria", "engajamento", "festa", [["quote", "fig-perto", 1]], 1],
    ["story-fig-esconde", "Story atrás do livro", "A pessoa escondida e a frase colada.", "creator", "engajamento", "esconde", [["quote", "fig-capa", 1]]],
    ["story-fig-extra", "Story extra", "Ícones, objeto do nicho e recado inclinado.", "advocacia", "engajamento", "extra", [["quote", "fig-feed", 1]], 1],
    ["story-fig-pedaco", "Story cartela", "Folha de adesivos na tela inteira.", "nutricao", "engajamento", "pedaco", [["quote", "fig-cartela", 1]], 1],
    ["story-fig-susto", "Story megafone", "Um desenho enorme e um recado curto.", "concursos", "engajamento", "susto", [["quote", "fig-recado", 1]], 1],
  ],
};

/** Metáfora: um objeto em preto e branco mostra o problema e muda de estado até resolver. */
const METAFORA: Record<TemplateFormatKind, IdeaSpec[]> = {
  carousel: [
    ["mtf-outdoor-serie", "O outdoor que ninguém lê", "A frase no painel de um outdoor, da pressa ao recado claro.", "creator", "metodo", "outdoor", [["cover", "mtf-outdoor", 1], ["step", "mtf-passo-outdoor", 2], ["step", "mtf-fala", 3], ["compare", "mtf-outdoor-dois", 1], ["step", "mtf-passo-regador", 4], ["cta", "mtf-outdoor", 5]]],
    ["mtf-cartola-serie", "O coelho não vem sozinho", "Uma cartola vazia, a rotina e o objeto do nicho saindo no fim.", "cursos", "bastidores", "cartola", [["cover", "mtf-cartola", 1], ["step", "mtf-passo-cartola", 2], ["step", "mtf-passo-regador", 3], ["list", "mtf-pastas", 1], ["step", "mtf-fala", 4], ["cta", "mtf-cartola", 5]]],
    ["mtf-maquina-serie", "Escreva como quem fala", "A frase na folha da máquina de escrever, passo a passo.", "enem", "metodo", "maquina", [["cover", "mtf-maquina", 1], ["step", "mtf-passo-maquina", 2], ["step", "mtf-fala", 3], ["list", "mtf-pastas", 1], ["step", "mtf-passo-domino", 4], ["cta", "mtf-maquina", 5]]],
    ["mtf-monitor-serie", "Quem procura acha você?", "A dúvida do cliente numa tela de tubo com busca.", "advocacia", "metodo", "monitor", [["cover", "mtf-monitor", 1], ["step", "mtf-passo-monitor", 2], ["step", "mtf-fala", 3], ["list", "mtf-pastas", 1], ["step", "mtf-passo-regador", 4], ["cta", "mtf-monitor", 5]]],
    ["mtf-balde-serie", "Encher mais não conserta o furo", "Um balde que vaza e termina cheio.", "contabilidade", "correcao", "balde", [["cover", "mtf-balde", 1], ["step", "mtf-passo-balde", 2], ["step", "mtf-fala", 3], ["compare", "mtf-balde-dois", 1], ["step", "mtf-passo-domino", 4], ["cta", "mtf-balde", 5]]],
    ["mtf-latas-serie", "Você fala. Alguém escuta?", "Telefone de lata com o barbante frouxo e depois esticado.", "psicologia", "engajamento", "latas", [["cover", "mtf-latas", 1], ["step", "mtf-passo-latas", 2], ["step", "mtf-fala", 3], ["compare", "mtf-latas-dois", 1], ["step", "mtf-passo-latas-firme", 4], ["cta", "mtf-latas", 5]]],
    ["mtf-anzol-serie", "Anzol sem isca", "Um anzol vazio, a isca certa e o objeto do nicho preso no fim.", "confeitaria", "metodo", "anzol", [["cover", "mtf-anzol", 1], ["step", "mtf-fala", 2], ["step", "mtf-passo-anzol", 3], ["list", "mtf-pastas", 1], ["step", "mtf-passo-regador", 4], ["cta", "mtf-anzol", 5]]],
    ["mtf-pedra-serie", "Ideia parada pesa", "Uma pedra enorme que vira pedaços que dá para carregar.", "fitness", "metodo", "pedra", [["cover", "mtf-pedra", 1], ["step", "mtf-passo-pedra", 2], ["step", "mtf-fala", 3], ["compare", "mtf-pedra-dois", 1], ["step", "mtf-passo-domino", 4], ["cta", "mtf-pedra", 5]]],
  ],
  single: [
    ["mtf-outdoor-frase", "Recado no outdoor", "Uma frase no painel do outdoor.", "arquitetura", "engajamento", "outdoor", [["quote", "mtf-outdoor", 1]]],
    ["mtf-balde-frase", "Mais água ou menos furo?", "O balde vazando e uma frase.", "contabilidade", "engajamento", "balde", [["quote", "mtf-balde", 1]]],
    ["mtf-cartola-frase", "Não é mágica", "A cartola, a varinha e uma frase sobre trabalho.", "confeitaria", "bastidores", "cartola", [["quote", "mtf-cartola", 1]]],
    ["mtf-pedra-frase", "Peso demais", "A pedra enorme e uma frase de alívio.", "psicologia", "engajamento", "pedra", [["quote", "mtf-pedra", 1]]],
    ["mtf-latas-antes", "O fio da conversa", "As latas com o fio frouxo e com o fio esticado.", "idiomas", "correcao", "latas", [["compare", "mtf-latas-dois", 1]]],
    ["mtf-maquina-frase", "Leia em voz alta", "Uma frase na folha da máquina de escrever.", "enem", "engajamento", "maquina", [["quote", "mtf-maquina", 1]]],
  ],
  story: [
    ["story-mtf-monitor", "Story busca", "A pergunta do cliente na tela de tubo.", "advocacia", "engajamento", "monitor", [["quote", "mtf-monitor", 1]]],
    ["story-mtf-anzol", "Story isca", "O anzol descendo do alto da tela.", "creator", "engajamento", "anzol", [["quote", "mtf-anzol", 1]]],
    ["story-mtf-outdoor", "Story outdoor", "Frase no painel com espaço para a caixinha.", "moda", "engajamento", "outdoor", [["quote", "mtf-outdoor", 1]], 1],
    ["story-mtf-latas", "Story alguém escuta?", "O telefone de lata e uma pergunta.", "psicologia", "engajamento", "latas", [["quote", "mtf-latas", 1]]],
    ["story-mtf-balde", "Story onde vaza?", "O balde furado e uma pergunta para responder.", "fitness", "engajamento", "balde", [["quote", "mtf-balde", 1]], 1],
    ["story-mtf-fala", "Story só etiquetas", "Frase inteira em etiquetas sobre preto.", "cursos", "engajamento", "pedra", [["quote", "mtf-fala", 1]], 1],
  ],
};

/** Interferência: retrato e ilustração. O desenho muda de estado de página em página. */
const INTERF: Record<TemplateFormatKind, IdeaSpec[]> = {
  carousel: [
    ["itf-cobra-serie", "A cobra do aperto", "Uma cobra aperta o pescoço, afrouxa e vira borboleta.", "psicologia", "engajamento", "cobra", [["cover", "itf-cobra", 1], ["step", "itf-cobra-sai", 2], ["step", "itf-cobra-so", 3], ["compare", "itf-dupla", 1], ["step", "itf-meio", 4], ["cta", "itf-cobra", 5]]],
    ["itf-zap-serie", "Informação que dá choque", "Raios nos olhos na capa; no fim, só a faísca que importa.", "creator", "metodo", "zap", [["cover", "itf-zap", 1], ["step", "itf-zap-sai", 2], ["step", "itf-zap-so", 3], ["list", "itf-lista", 1], ["step", "itf-meio", 4], ["cta", "itf-zap", 5]]],
    ["itf-derrete-serie", "O dia que derreteu", "Um relógio escorre pela cabeça e volta a ter borda.", "concursos", "metodo", "derrete", [["cover", "itf-derrete", 1], ["step", "itf-derrete-sai", 2], ["step", "itf-derrete-so", 3], ["compare", "itf-dupla", 1], ["step", "itf-meio", 4], ["cta", "itf-derrete", 5]]],
    ["itf-riso-serie", "Rindo ou segurando", "Lágrimas desenhadas num retrato que ri.", "psicologia", "engajamento", "riso", [["cover", "itf-riso", 1], ["step", "itf-riso-sai", 2], ["step", "itf-riso-so", 3], ["list", "itf-lista", 1], ["step", "itf-meio", 4], ["cta", "itf-riso", 5]]],
    ["itf-brilha-serie", "Pare de pedir licença", "Raios de sol atrás da cabeça e uma coroa no fim.", "estetica", "engajamento", "brilha", [["cover", "itf-brilha", 1], ["step", "itf-brilha-sai", 2], ["step", "itf-brilha-so", 3], ["compare", "itf-dupla", 1], ["step", "itf-meio", 4], ["cta", "itf-brilha", 5]]],
    ["itf-fumaca-serie", "Cabeça cheia", "Fumaça sai da cabeça até sobrar uma flor.", "reforco", "metodo", "fumaca", [["cover", "itf-fumaca", 1], ["step", "itf-fumaca-sai", 2], ["step", "itf-fumaca-so", 3], ["list", "itf-lista", 1], ["step", "itf-meio", 4], ["cta", "itf-fumaca", 5]]],
    ["itf-recado-serie", "O que você disse voou", "Pássaros saem da boca e pousam em outro lugar.", "idiomas", "metodo", "recado", [["cover", "itf-recado", 1], ["step", "itf-recado-sai", 2], ["step", "itf-recado-so", 3], ["compare", "itf-dupla", 1], ["step", "itf-meio", 4], ["cta", "itf-recado", 5]]],
    ["itf-santo-serie", "Ninguém é santo", "Tarja nos olhos, auréola a pincel e a verdade aparecendo.", "moda", "bastidores", "santo", [["cover", "itf-santo", 1], ["step", "itf-santo-sai", 2], ["step", "itf-santo-so", 3], ["list", "itf-lista", 1], ["step", "itf-meio", 4], ["cta", "itf-santo", 5]]],
  ],
  single: [
    ["itf-cobra-frase", "Nem todo aperto", "Retrato com a cobra no pescoço e uma frase.", "contabilidade", "engajamento", "cobra", [["quote", "itf-cobra", 1]]],
    ["itf-santo-frase", "Frase na tarja", "A frase escrita na tarja que cobre os olhos.", "moda", "engajamento", "santo", [["quote", "itf-faixa", 1]]],
    ["itf-brilha-frase", "Presença", "Retrato com raios de sol e uma frase de coragem.", "estetica", "engajamento", "brilha", [["quote", "itf-brilha", 1]], 1],
    ["itf-derrete-frase", "O tempo escorre", "O relógio derretido sozinho na página.", "concursos", "engajamento", "derrete", [["quote", "itf-derrete-so", 1]]],
    ["itf-riso-frase", "Os dois lados do riso", "O mesmo rosto com nuvem e com sol.", "psicologia", "correcao", "riso", [["compare", "itf-dupla", 1]]],
    ["itf-recado-frase", "Já está voando", "Pássaros saindo da boca e uma frase.", "idiomas", "engajamento", "recado", [["quote", "itf-recado", 1]]],
  ],
  story: [
    ["story-itf-zap", "Story choque", "Raios nos olhos e uma pergunta.", "creator", "engajamento", "zap", [["quote", "itf-zap", 1]]],
    ["story-itf-fumaca", "Story cabeça cheia", "Fumaça saindo da cabeça na tela toda.", "psicologia", "engajamento", "fumaca", [["quote", "itf-fumaca", 1]]],
    ["story-itf-santo", "Story ninguém é santo", "Tarja, auréola e uma confissão.", "creator", "engajamento", "santo", [["quote", "itf-santo", 1]], 1],
    ["story-itf-cobra", "Story aperto", "A cobra sozinha e a frase.", "fitness", "engajamento", "cobra", [["quote", "itf-cobra-so", 1]], 1],
    ["story-itf-riso", "Story está rindo?", "Lágrimas desenhadas no retrato que ri.", "psicologia", "engajamento", "riso", [["quote", "itf-riso", 1]]],
    ["story-itf-derrete", "Story relógio", "O relógio escorrendo pela cabeça.", "concursos", "engajamento", "derrete", [["quote", "itf-derrete", 1]], 1],
  ],
};

/** Traço Vivo: letra desenhada e caneta por cima da foto. Cada composição saiu da leitura de uma referência. */
const TRACO: Record<TemplateFormatKind, Spec[]> = {
  carousel: [
    ["tra-contorno", "Contorno a giz", "Foto em preto e branco com a roupa riscada, seta, objeto e lista.", "idiomas", "metodo", [["cover", "tra-foto"], ["step", "tra-objeto"], ["step", "tra-passo"], ["quote", "tra-balao"], ["list", "tra-lista"], ["cta", "tra-convite"]]],
    ["tra-frase-grande", "Frase a pincel", "A frase toma a capa em pincel seco; depois, passos com a pessoa contornada.", "fitness", "metodo", [["cover", "tra-letra"], ["step", "tra-passo"], ["step", "tra-meia"], ["step", "tra-passo"], ["cta", "tra-foto"]]],
    ["tra-metade", "Metade letra, metade foto", "Cor em cima, foto riscada embaixo e uma seta ligando as duas.", "pet", "bastidores", [["cover", "tra-meia"], ["step", "tra-objeto"], ["step", "tra-meia"], ["list", "tra-lista"], ["cta", "tra-convite"]]],
    ["tra-pensamento", "Pensamento em volta", "A frase dá a volta na pessoa, e o resto vira conversa.", "psicologia", "engajamento", [["cover", "tra-volta"], ["step", "tra-passo"], ["quote", "tra-mista"], ["compare", "tra-dupla"], ["cta", "tra-foto"]]],
    ["tra-recado", "Recado na porta", "Recado à mão numa placa, com objetos e passos.", "confeitaria", "metodo", [["cover", "tra-placa"], ["step", "tra-objeto"], ["step", "tra-passo"], ["list", "tra-lista"], ["cta", "tra-placa"]]],
    ["tra-livro", "Capa desenhada", "O título na capa de um livro e uma ideia por página.", "enem", "repertorio", [["cover", "tra-capa"], ["step", "tra-objeto"], ["step", "tra-meia"], ["list", "tra-lista"], ["cta", "tra-convite"]]],
    ["tra-certo-errado", "Certo e errado riscados", "Dois lados com xis e certo desenhados, e a foto que explica.", "advocacia", "correcao", [["cover", "tra-foto"], ["compare", "tra-dupla"], ["step", "tra-passo"], ["compare", "tra-dupla"], ["cta", "tra-letra"]]],
    ["tra-reta-e-mao", "Reta e à mão", "Letra limpa com uma palavra desenhada por cima do retrato.", "moda", "bastidores", [["cover", "tra-mista"], ["step", "tra-meia"], ["image", "tra-foto"], ["quote", "tra-mista"], ["cta", "tra-convite"]]],
    ["tra-balao-fala", "Fala riscada", "Balões desenhados sobre a foto para as frases que você mais ouve.", "contabilidade", "engajamento", [["cover", "tra-balao"], ["step", "tra-objeto"], ["quote", "tra-balao"], ["compare", "tra-dupla"], ["cta", "tra-foto"]]],
    ["tra-diario", "Diário de quem cria", "Capa a giz, página de letra solta e lista para salvar.", "creator", "checklist", [["cover", "tra-foto"], ["quote", "tra-letra"], ["step", "tra-objeto"], ["list", "tra-lista"], ["cta", "tra-convite"]]],
  ],
  single: [
    ["tra-frase-pincel", "Frase solta a pincel", "Uma frase curta em pincel seco, sobre cor.", "manifesto", "engajamento", [["quote", "tra-letra"]]],
    ["tra-retrato-giz", "Retrato a giz", "Retrato em preto e branco contornado, com a frase no alto.", "advocacia", "engajamento", [["quote", "tra-foto"]]],
    ["tra-frase-volta", "Frase em volta", "A frase em cursiva dando a volta na pessoa.", "psicologia", "engajamento", [["quote", "tra-volta"]]],
    ["tra-lista-giz", "Lista a giz", "Itens com certos riscados, para salvar.", "nutricao", "checklist", [["list", "tra-lista"]]],
    ["tra-dois-lados", "Xis e certo", "Os dois lados da questão com rabisco.", "contabilidade", "correcao", [["compare", "tra-dupla"]]],
    ["tra-palavra-mao", "Palavra à mão", "Frase limpa com a palavra forte desenhada.", "estetica", "engajamento", [["quote", "tra-mista"]]],
  ],
  story: [
    ["story-tra-foto", "Story foto riscada", "A foto na tela toda com contorno a giz.", "moda", "engajamento", [["cover", "tra-foto"]]],
    ["story-tra-letra", "Story a pincel", "A frase enorme em pincel seco.", "creator", "engajamento", [["quote", "tra-letra"]]],
    ["story-tra-balao", "Story fala riscada", "Balão desenhado sobre a foto.", "pet", "engajamento", [["quote", "tra-balao"]]],
    ["story-tra-volta", "Story frase em volta", "A frase em volta da pessoa.", "cursos", "engajamento", [["quote", "tra-volta"]]],
    ["story-tra-lista", "Story lista a giz", "Lista do dia com certos riscados.", "fitness", "checklist", [["list", "tra-lista"]]],
    ["story-tra-convite", "Story convite riscado", "Convite com seta e a pessoa contornada.", "confeitaria", "metodo", [["cta", "tra-convite"]]],
  ],
};

/** Entrelinhas: cada composição saiu da leitura de uma referência (palavra atrás do objeto, placa, moldura, selo, caderno, lembrete…). */
const ENTRE: Record<TemplateFormatKind, Spec[]> = {
  carousel: [
    ["ent-palavra", "Palavra atrás", "A palavra forte passa por trás da pessoa; depois, caderno e lista.", "creator", "metodo", [["cover", "ent-atras"], ["step", "ent-caderno"], ["step", "ent-ficha"], ["step", "ent-caderno"], ["list", "ent-lista"], ["cta", "ent-cafe"]]],
    ["ent-campo-aberto", "Campo aberto", "A palavra nasce atrás do morro e a relva passa na frente do objeto.", "nutricao", "metodo", [["cover", "ent-campo"], ["step", "ent-ficha"], ["step", "ent-campo"], ["list", "ent-lista"], ["cta", "ent-campo"]]],
    ["ent-placa-rua", "Placa na porta", "A chamada numa placa pendurada e os passos no caderno.", "confeitaria", "metodo", [["cover", "ent-placa"], ["step", "ent-caderno"], ["step", "ent-caderno"], ["quote", "ent-moldura"], ["cta", "ent-placa"]]],
    ["ent-exposicao", "Exposição", "Duas fotos emolduradas, a frase no vão e um quadro por ideia.", "arquitetura", "repertorio", [["cover", "ent-galeria"], ["step", "ent-moldura"], ["image", "ent-galeria"], ["compare", "ent-antes"], ["cta", "ent-moldura"]]],
    ["ent-selo-carta", "Selo no edredom", "Foto em selo sobre tecido e fichas com foto presa.", "moda", "bastidores", [["cover", "ent-selo"], ["step", "ent-ficha"], ["step", "ent-ficha"], ["image", "ent-selo"], ["cta", "ent-cafe"]]],
    ["ent-lembrete-dia", "Lembrete do dia", "Um lembrete de celular atrás da fruteira e a rotina em lista.", "psicologia", "engajamento", [["cover", "ent-lembrete"], ["step", "ent-caderno"], ["quote", "ent-mesa"], ["list", "ent-lista"], ["cta", "ent-selecao"]]],
    ["ent-selecionado", "Selecionar tudo", "Uma palavra marcada com a barra de ações, dois lados e a conversa.", "advocacia", "correcao", [["cover", "ent-selecao"], ["compare", "ent-antes"], ["step", "ent-ficha"], ["list", "ent-lista"], ["cta", "ent-selecao"]]],
    ["ent-fita-continua", "Fita contínua", "Uma fita atravessa as páginas e amarra um passo no outro.", "estetica", "metodo", [["cover", "ent-fita"], ["step", "ent-fita"], ["step", "ent-fita"], ["cta", "ent-fita"]]],
    ["ent-resumo-mes", "Resumo em etiquetas", "Pessoa no centro com etiquetas e busca, depois a lista do mês.", "pet", "bastidores", [["cover", "ent-etiquetas"], ["image", "ent-galeria"], ["step", "ent-caderno"], ["list", "ent-lista"], ["cta", "ent-etiquetas"]]],
    ["ent-noite", "Conversa à noite", "Luz de abajur na capa e na frase do meio, com tom de conversa.", "cursos", "engajamento", [["cover", "ent-mesa"], ["step", "ent-ficha"], ["compare", "ent-antes"], ["quote", "ent-mesa"], ["cta", "ent-lembrete"]]],
  ],
  single: [
    ["ent-frase-moldura", "Frase emoldurada", "Uma frase numa moldura dourada, sobre tecido.", "psicologia", "engajamento", [["quote", "ent-moldura"]]],
    ["ent-frase-xicara", "Pausa para o café", "A palavra atrás da xícara, sobre dois livros.", "concursos", "engajamento", [["quote", "ent-cafe"]]],
    ["ent-lista-caderno", "Lista no caderno", "Itens para salvar na página do caderno.", "contabilidade", "checklist", [["list", "ent-lista"]]],
    ["ent-dois-quadros", "Dois quadros", "Os dois lados da questão, um em cada quadro.", "idiomas", "correcao", [["compare", "ent-antes"]]],
    ["ent-foto-selo", "Foto em selo", "A sua foto num selo, com capital de floreio.", "confeitaria", "bastidores", [["image", "ent-selo"]]],
    ["ent-frase-campo", "Frase no campo", "A palavra atrás do morro, com o objeto na relva.", "fitness", "engajamento", [["quote", "ent-campo"]]],
  ],
  story: [
    ["story-ent-atras", "Story palavra atrás", "A palavra enorme atrás da pessoa.", "moda", "engajamento", [["cover", "ent-atras"]]],
    ["story-ent-lembrete", "Story lembrete", "O lembrete de celular e o objeto na frente.", "psicologia", "engajamento", [["quote", "ent-lembrete"]]],
    ["story-ent-placa", "Story placa", "Convite escrito na placa.", "estetica", "metodo", [["cta", "ent-placa"]]],
    ["story-ent-mesa", "Story à noite", "Frase no escuro com o abajur aceso.", "enem", "engajamento", [["quote", "ent-mesa"]]],
    ["story-ent-campo", "Story no campo", "A palavra atrás do morro na tela inteira.", "pet", "engajamento", [["quote", "ent-campo"]]],
    ["story-ent-lista", "Story caderno", "Lista do dia no caderno.", "nutricao", "checklist", [["list", "ent-lista"]]],
  ],
};

/** Palavra de Ordem: cada modelo é o cartaz de uma causa; em outro nicho, a mesma composição recebe os textos dele. */
type CauseSpec = [id: string, name: string, description: string, cause: string, category: TemplateCategory, palette: string, typeSet: string, pages: Array<[kind: Page, layout: string]>];
const ORDEM: Record<TemplateFormatKind, CauseSpec[]> = {
  carousel: [
    ["ord-escala", "Vida além do trabalho", "Letra em bojo com arame na capa, os dois lados da página e a pauta numerada.", "trabalho", "manifesto", "ord_rubro", "ordem", [["cover", "ord-bojo"], ["step", "ord-passo"], ["step", "ord-passo"], ["compare", "ord-versus"], ["list", "ord-lista"], ["cta", "ord-chamada"]]],
    ["ord-casa", "Casa não é luxo", "Funil de letras em papel gasto com a casa em xilogravura.", "moradia", "manifesto", "ord_papel", "mutirao", [["cover", "ord-trem"], ["step", "ord-passo"], ["step", "ord-passo"], ["quote", "ord-gotica"], ["list", "ord-lista"], ["cta", "ord-capa"]]],
    ["ord-floresta", "Floresta em pé", "Bandeira limão sobre foto em duas tintas.", "clima", "manifesto", "ord_mata", "lambelambe", [["cover", "ord-bandeira"], ["step", "ord-passo"], ["compare", "ord-versus"], ["quote", "ord-frase"], ["list", "ord-lista"], ["cta", "ord-arco"]]],
    ["ord-terra", "Da terra para a mesa", "Frase em arco sobre o trigo, pauta e convite.", "comida", "manifesto", "ord_sol", "ordem", [["cover", "ord-arco"], ["step", "ord-passo"], ["step", "ord-passo"], ["compare", "ord-versus"], ["list", "ord-lista"], ["cta", "ord-trem"]]],
    ["ord-catraca", "Cidade sem catraca", "Letra que avança na capa, com o ônibus no pé.", "transporte", "manifesto", "ord_rubro", "passeata", [["cover", "ord-perspectiva"], ["step", "ord-passo"], ["step", "ord-passo"], ["list", "ord-ato"], ["quote", "ord-frase"], ["cta", "ord-bojo"]]],
    ["ord-sus", "Saúde é de todos", "Letras rasgadas enchendo a capa e o coração na frente.", "saude", "manifesto", "ord_papel", "ordem", [["cover", "ord-capa"], ["step", "ord-passo"], ["step", "ord-passo"], ["compare", "ord-versus"], ["list", "ord-lista"], ["cta", "ord-chamada"]]],
    ["ord-escola", "Povo de pé", "Funil com o livro na frente e a página partida em dois.", "educacao", "manifesto", "ord_sol", "passeata", [["cover", "ord-trem"], ["step", "ord-passo"], ["compare", "ord-versus"], ["list", "ord-lista"], ["quote", "ord-gotica"], ["cta", "ord-arco"]]],
    ["ord-marcha", "Vivas e livres", "Arco de letras sobre a rosa, em roxo e lilás.", "mulheres", "manifesto", "ord_lilas", "barricada", [["cover", "ord-arco"], ["step", "ord-passo"], ["compare", "ord-versus"], ["list", "ord-ato"], ["quote", "ord-frase"], ["cta", "ord-chamada"]]],
    ["ord-cabeca", "De cabeça erguida", "Punho em xilogravura, letra larga e leitura direta.", "antirracismo", "manifesto", "ord_sol", "barricada", [["cover", "ord-capa"], ["step", "ord-passo"], ["step", "ord-passo"], ["compare", "ord-versus"], ["list", "ord-lista"], ["cta", "ord-perspectiva"]]],
    ["ord-roteiro", "Roteiro de organização", "Do convite ao ato, em três passos e uma lista para levar.", "organizar", "manifesto", "ord_rubro", "lambelambe", [["cover", "ord-chamada"], ["step", "ord-passo"], ["step", "ord-passo"], ["step", "ord-passo"], ["list", "ord-ato"], ["cta", "ord-bojo"]]],
  ],
  single: [
    ["ord-espinho", "Letra de espinho", "Linhas góticas tortas presas com fita transparente.", "democracia", "manifesto", "ord_rubro", "cordel", [["quote", "ord-gotica"]]],
    ["ord-onda", "Frase em onda", "Uma frase ondulando na página com fumaça de cor.", "organizar", "manifesto", "ord_rubro", "passeata", [["quote", "ord-frase"]]],
    ["ord-pauta", "Pauta numerada", "Quatro pontos para salvar e cobrar.", "transporte", "manifesto", "ord_papel", "lambelambe", [["list", "ord-lista"]]],
    ["ord-lados", "De que lado", "A mesma questão por dois lados, em duas cores.", "comida", "manifesto", "ord_mata", "ordem", [["compare", "ord-versus"]]],
    ["ord-faixa", "Faixa na foto", "Frase em bandeira sobre foto em duas tintas.", "democracia", "manifesto", "ord_rubro", "lambelambe", [["cover", "ord-bandeira"]]],
    ["ord-convoca", "Cartaz de encontro", "Chamada torta, moldura de arame e blocos de informação.", "organizar", "manifesto", "ord_lilas", "mutirao", [["list", "ord-ato"]]],
  ],
  story: [
    ["story-ord-bojo", "Story bojo", "Frase inteira em bojo com arame por cima.", "saude", "manifesto", "ord_rubro", "ordem", [["quote", "ord-bojo"]]],
    ["story-ord-avanca", "Story letra que avança", "Linhas que crescem até o objeto no pé.", "trabalho", "manifesto", "ord_sol", "passeata", [["quote", "ord-perspectiva"]]],
    ["story-ord-faixa", "Story faixa na foto", "Foto em duas tintas e frase em bandeira.", "moradia", "manifesto", "ord_rubro", "lambelambe", [["quote", "ord-bandeira"]]],
    ["story-ord-ato", "Story convocação", "Cartaz de encontro na tela inteira.", "organizar", "manifesto", "ord_rubro", "mutirao", [["list", "ord-ato"]]],
    ["story-ord-arco", "Story arco", "Frase em arco sobre o objeto.", "mulheres", "manifesto", "ord_lilas", "barricada", [["quote", "ord-arco"]]],
    ["story-ord-chamada", "Story chamada", "O objeto anuncia e o convite fecha.", "clima", "manifesto", "ord_mata", "ordem", [["cta", "ord-chamada"]]],
  ],
};
const buildCause = (format: TemplateFormatKind) => ([id, name, description, cause, category, paletteId, typeSet, pages]: CauseSpec): StarterTemplate => {
  let step = 0;
  return templateForNiche(
    {
      id, name, description, format, category, madeFor: "manifesto", family: "ordem", paletteId,
      aspect: format === "story" ? "story" : "carousel",
      layouts: pages.map(([, layout]) => layout),
      blocks: pages.map(([kind]) => page(kind, kind === "step" ? ++step : 0)),
      cause: { id: cause, paletteId, typeSet },
    },
    nicheById("manifesto")!,
  );
};

/** Função porque `starterTemplates.ts` e este arquivo trocam tipos e a biblioteca é montada lá. */
export function mesaTemplates(): StarterTemplate[] {
  const pack = (family: StyleFamily, specs: Record<TemplateFormatKind, Array<Spec | PackSpec>>) =>
    (["carousel", "single", "story"] as const).flatMap(format => specs[format].map(build(format, family)));
  return [
    ...(["carousel", "single", "story"] as const).flatMap(format => MEIA[format].map(buildIdea(format, "meia"))),
    ...(["carousel", "single", "story"] as const).flatMap(format => MUSEU[format].map(buildIdea(format, "museu"))),
    ...(["carousel", "single", "story"] as const).flatMap(format => ACHADO[format].map(buildIdea(format, "achado"))),
    ...(["carousel", "single", "story"] as const).flatMap(format => TECLA[format].map(buildIdea(format, "tecla"))),
    ...(["carousel", "single", "story"] as const).flatMap(format => NATUREZA[format].map(buildIdea(format, "natureza"))),
    ...(["carousel", "single", "story"] as const).flatMap(format => PRAZER[format].map(buildIdea(format, "prazer"))),
    ...(["carousel", "single", "story"] as const).flatMap(format => PRECO[format].map(buildIdea(format, "preco"))),
    ...(["carousel", "single", "story"] as const).flatMap(format => DIA[format].map(buildIdea(format, "dia"))),
    ...(["carousel", "single", "story"] as const).flatMap(format => VOZ[format].map(buildIdea(format, "voz"))),
    ...(["carousel", "single", "story"] as const).flatMap(format => FIGURA[format].map(buildIdea(format, "figura"))),
    ...(["carousel", "single", "story"] as const).flatMap(format => METAFORA[format].map(buildIdea(format, "metafora"))),
    ...(["carousel", "single", "story"] as const).flatMap(format => INTERF[format].map(buildIdea(format, "interf"))),
    ...pack("traco", TRACO),
    ...pack("entre", ENTRE),
    ...(["carousel", "single", "story"] as const).flatMap(format => ORDEM[format].map(buildCause(format))),
    ...(["carousel", "single", "story"] as const).flatMap(format => [...GENTE[format].map(buildIdea(format, "gente")), ...GENTE_FOTO[format].map(build(format, "gente"))]),
    ...(["carousel", "single", "story"] as const).flatMap(format => [...DENTRO[format].map(buildIdea(format, "dentro")), ...DENTRO_FOTO[format].map(build(format, "dentro"))]),
    ...(["carousel", "single", "story"] as const).flatMap(format => IDEIA[format].map(buildIdea(format))),
    ...pack("letra", LETRA),
    ...pack("rasgo", RASGO),
    ...pack("mural", MURAL),
    ...pack("respiro", RESPIRO),
    ...pack("cena", CENA),
    ...pack("revista", REVISTA),
    ...pack("tiragem", TIRAGEM),
    ...pack("ensaio", ENSAIO),
    ...CAROUSELS.map(build("carousel")), ...SINGLES.map(build("single")), ...STORIES.map(build("story")),
    ...pack("costura", COSTURA), ...pack("setenta", SETENTA),
  ];
}
