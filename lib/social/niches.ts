import { ideaById, ideaCover, ideaLook, ideaTexts } from "./ideias";
import { NO_PRICE, NO_PRICE_MARK } from "./ideiasPreco";
import type { SlideLook } from "./canvas";
import { cutsAndScenes } from "./cutouts";
import { NICHE_OBJECTS } from "./nicheObjects";
import { isSignedScene, scenesOf } from "./scenePhotos";
import type { StarterTemplate } from "./starterTemplates";
import type { StudioBlockJson } from "./studioTypes";
import { TYPE_SETS } from "./typeSets";
import { causeTexts, MANIFESTO_TEXTS, MANIFESTO_VOICE } from "./manifestos";

/**
 * Nichos: tudo o que muda quando o mesmo modelo é refeito para outra profissão. Textos de exemplo,
 * objetos desenhados, combinação de fontes e paleta. O desenho das páginas não muda, então um pacote
 * novo já nasce servindo a todos os nichos (`templateForNiche`).
 */
export type NicheKit = {
  id: string;
  label: string;
  /** Rótulo curto que aparece no alto das páginas. */
  tag: string;
  paletteId: string;
  typeSet: string;
  /** Ids de `nicheObjects.ts`, do mais ao menos representativo. */
  objects: string[];
  /** Nicho da lista cujas fotos de exemplo servem a este. Vazio = as do próprio nicho. */
  photosFrom?: string;
  covers: Array<[title: string, subtitle: string]>;
  steps: Array<[title: string, body: string, tip: string]>;
  compares: Array<[title: string, wrongLabel: string, wrong: string, rightLabel: string, right: string, note: string]>;
  lists: Array<[title: string, items: string[], note: string]>;
  quotes: Array<[quote: string, author: string]>;
  images: Array<[title: string, caption: string]>;
  ctas: Array<[title: string, body: string, button: string]>;
};

export const GENERAL_NICHE: NicheKit = {
  id: "geral", label: "Qualquer assunto", tag: "Dica da semana", paletteId: "mesa_creator", typeSet: "neo", objects: ["cafe", "lapis", "celular", "coracao"],
  covers: [["O que ninguém te conta antes de começar", "Três coisas que eu queria ter ouvido"], ["Um jeito mais simples de fazer isso", "Passo a passo para salvar"], ["Pare de complicar o básico", "Comece por aqui"], ["Coisas que facilitam a minha rotina", "A última é a minha favorita"]],
  steps: [["Comece pequeno", "Escolha uma parte só e termine antes de abrir a próxima.", "Dez minutos já contam"], ["Anote o que funcionou", "Um registro curto evita recomeçar do zero toda semana.", "Vale até no bloco de notas"], ["Peça uma segunda opinião", "Quem olha de fora enxerga o que você já não vê.", "Mostre antes de ficar pronto"], ["Repita com calma", "A segunda vez sai mais rápida e mais bonita.", "Constância vence pressa"]],
  compares: [["O que muda na prática", "Antes", "Fazer tudo de uma vez e cansar na metade.", "Depois", "Uma etapa por dia, com começo e fim.", "Salve para lembrar"], ["Troque a pressa por método", "Assim não", "Decidir no susto, sem olhar o que já existe.", "Assim sim", "Olhar, comparar e só então escolher.", "Funciona em qualquer projeto"]],
  lists: [["Antes de começar, confira", ["Defina o objetivo em uma frase", "Separe o que já está pronto", "Escolha um prazo possível", "Combine quem ajuda"], "Salve esta lista"], ["Minha rotina em quatro passos", ["Planejar na segunda", "Fazer na terça", "Revisar na quinta", "Descansar no sábado"], "Adapte à sua semana"]],
  quotes: [["Feito com calma também é feito", "Anote e volte sempre"], ["O simples bem feito encanta", "Um lembrete para hoje"], ["Você não precisa saber tudo para começar", "Só o próximo passo"]],
  images: [["Bastidores de hoje", "Um pedaço do dia por aqui"], ["Como tudo começa", "Mesa cheia e café quente"]],
  ctas: [["Qual dessas você vai testar?", "Conte nos comentários e marque quem precisa ver.", "Salve para depois"], ["Vamos conversar?", "Me chame no direct e conte o que você precisa.", "Mandar mensagem"]],
};

export const NICHES: readonly NicheKit[] = [
  {
    id: "creator", label: "Creator & social media", tag: "Bastidores", paletteId: "mesa_creator", typeSet: "neo", objects: ["camera", "celular", "cafe", "coracao"],
    covers: [["Cinco ideias de post para hoje", "Para quando a criatividade some"], ["Como eu gravo tudo em uma manhã", "O roteiro que uso toda semana"], ["Seu conteúdo não é chato", "Só falta um bom começo"], ["O que postar quando nada acontece", "Ideias que cabem no seu dia"]],
    steps: [["Abra com a melhor parte", "Mostre o resultado nos primeiros segundos e explique depois.", "Corte o oi, gente"], ["Grave em blocos", "Separe um dia para gravar e outro para editar.", "Troque só a blusa"], ["Escreva como você fala", "Leia a legenda em voz alta antes de publicar.", "Travou? Encurte"], ["Responda com vídeo", "Cada boa pergunta dos comentários vira um post novo.", "Guarde as perguntas"]],
    compares: [["A mesma ideia, outro começo", "Sem graça", "Oi, gente, hoje eu vim falar sobre organização.", "Dá vontade de ver", "Minha mesa estava assim há dez minutos.", "Mostre antes de explicar"], ["Legenda que conversa", "Distante", "Confira nosso novo conteúdo no perfil.", "Próxima", "Testei por um mês e mudei de ideia.", "Conte algo só seu"]],
    lists: [["Antes de publicar, confira", ["A capa se lê no celular", "O começo prende em três segundos", "A legenda tem uma pergunta", "O áudio está limpo"], "Salve para o próximo post"], ["Minha semana de conteúdo", ["Escolher três temas", "Gravar tudo de uma vez", "Editar com calma", "Responder comentários"], "Uma tarefa por dia"]],
    quotes: [["Poste antes de achar perfeito", "Lembrete para hoje"], ["Constância é um jeito de carinho", "Com quem te acompanha"], ["Seu jeito é o seu formato", "Cole na parede"]],
    images: [["Bastidores da gravação", "Três luzes, um tripé e muito café"], ["Um dia de creator", "A parte que não aparece no feed"]],
    ctas: [["Qual ideia vai virar post?", "Conte nos comentários que eu ajudo com o título.", "Salve para gravar"], ["Quer um calendário assim?", "Me chame no direct e conte sobre o seu perfil.", "Quero organizar"]],
  },
  {
    id: "contabilidade", label: "Contabilidade & finanças", tag: "Finanças sem susto", paletteId: "mesa_contabil", typeSet: "autoral", objects: ["calculadora", "moedas", "pasta", "cafe"],
    covers: [["Seu preço paga todas as contas?", "O que entra antes do lucro"], ["Abriu empresa? Comece por aqui", "O básico do primeiro mês"], ["Para onde vai o seu dinheiro", "Um jeito simples de descobrir"], ["Misturar contas sai caro", "Separe a pessoa da empresa"]],
    steps: [["Separe as contas", "Uma conta para a empresa e outra para você, desde o primeiro dia.", "Defina seu pró-labore"], ["Anote toda saída", "Gasto pequeno e repetido pesa mais do que parece.", "Vale planilha ou caderno"], ["Guarde os comprovantes", "Uma pasta por mês evita correria na hora de declarar.", "Fotografe na hora"], ["Olhe o caixa toda semana", "Quinze minutos na sexta mostram o mês antes de ele acabar.", "Marque na agenda"]],
    compares: [["Faturar não é lucrar", "Só o que entra", "Vendi bastante, então sobrou bastante.", "O que fica", "Vendi, paguei custos e impostos e vi a sobra.", "Olhe a última linha"], ["Preço com conta feita", "No chute", "Cobro parecido com o concorrente.", "Na ponta do lápis", "Somo custo, tempo, imposto e margem.", "Revise a cada semestre"]],
    lists: [["Fechamento do mês", ["Conferir o extrato", "Emitir as notas pendentes", "Separar os impostos", "Pagar o seu pró-labore"], "Salve para o dia 30"], ["O que mandar para a contabilidade", ["Notas emitidas", "Notas recebidas", "Extratos do banco", "Folha e recibos"], "Tudo em uma pasta só"]],
    quotes: [["Planilha em dia, cabeça tranquila", "Fechamento do mês"], ["Lucro é o que fica, não o que entra", "Anote no caixa"], ["Imposto não combina com surpresa", "Planeje antes"]],
    images: [["Dia de fechamento", "Café, calculadora e uma pasta por mês"], ["Mesa de quem faz conta", "Tudo no lugar para o fim do mês"]],
    ctas: [["Qual conta você nunca fez?", "Escreva nos comentários e eu explico no próximo post.", "Salve para o fechamento"], ["Vamos olhar seus números?", "Agende uma conversa e traga suas dúvidas.", "Agendar conversa"]],
  },
  {
    id: "idiomas", label: "Inglês & idiomas", tag: "Inglês de verdade", paletteId: "mesa_idiomas", typeSet: "bordado", objects: ["fone", "fala", "livro", "cafe"],
    covers: [["Pare de traduzir palavra por palavra", "Aprenda em blocos"], ["Inglês para usar no café", "Frases que você fala hoje"], ["Aprenda com a sua playlist", "Um método para músicas"], ["Seu sotaque não é um erro", "O que importa para ser entendido"]],
    steps: [["Escute antes de ler", "Ouça uma vez sem legenda e anote só o que reconhecer.", "Uma música já serve"], ["Repita em voz alta", "Imite o ritmo da frase inteira, não cada palavra.", "Grave e compare"], ["Guarde em blocos", "Anote make a decision, não só decision.", "Blocos saem mais rápido"], ["Use no mesmo dia", "Escreva uma frase sua com o que acabou de aprender.", "Mande para um amigo"]],
    compares: [["I have 20 years?", "Ao pé da letra", "I have twenty years.", "Como se diz", "I am twenty years old.", "Em inglês, idade usa to be"], ["Depende de quê?", "Quase lá", "It depends of the day.", "Assim soa natural", "It depends on the day.", "Guarde: depend on"]],
    lists: [["Seu treino de 15 minutos", ["Ouvir uma música curta", "Anotar três expressões", "Repetir em voz alta", "Escrever uma frase sua"], "Todo dia, sem pressa"], ["Para pedir um café", ["Can I get a latte, please?", "For here or to go?", "How much is it?", "Have a good one!"], "Treine em voz alta"]],
    quotes: [["Fale antes de se sentir pronto", "Speak up"], ["Errar também é praticar", "One step at a time"], ["Todo mundo tem sotaque, até os nativos", "Pode falar"]],
    images: [["Estudo da semana", "Fone, caderno e uma música nova"], ["Aula com café", "Conversa boa também ensina"]],
    ctas: [["Qual música vamos estudar?", "Deixe a sua sugestão nos comentários.", "Salve o método"], ["Quer destravar a fala?", "Me chame para uma aula experimental.", "Quero praticar"]],
  },
  {
    id: "estetica", label: "Estética & skincare", tag: "Pele em dia", paletteId: "mesa_estetica", typeSet: "vogue", objects: ["serum", "creme", "batom", "presente"],
    covers: [["Sua rotina de pele em três passos", "O essencial, sem exagero"], ["Protetor não é só para o verão", "Um hábito para o ano todo"], ["A ordem certa dos produtos", "Do mais leve ao mais denso"], ["Menos produto, mais constância", "Por onde começar"]],
    steps: [["Limpe sem agredir", "Escolha um limpador suave e enxágue com água morna.", "Seque sem esfregar"], ["Hidrate todos os dias", "Pele oleosa também precisa de hidratação.", "Prefira textura leve"], ["Proteja e reaplique", "O protetor fecha a rotina da manhã.", "Leve um na bolsa"], ["Uma novidade por vez", "Assim fica fácil saber como a pele reage.", "Teste em área pequena"]],
    compares: [["Cuidado sem exagero", "Demais", "Dez produtos novos na mesma semana.", "Na medida", "Limpar, hidratar e proteger todo dia.", "Na dúvida, avalie com um profissional"], ["Na hora de remover", "Com pressa", "Dormir de maquiagem só hoje.", "Com carinho", "Tirar tudo antes de deitar.", "Dois minutos bastam"]],
    lists: [["Rotina da manhã", ["Limpar com suavidade", "Aplicar o sérum", "Hidratar o rosto", "Passar o protetor"], "Salve no espelho"], ["Antes do seu procedimento", ["Conte suas alergias", "Leve a lista de remédios", "Evite sol na véspera", "Tire todas as dúvidas"], "Avaliação vem primeiro"]],
    quotes: [["Pele bonita é pele cuidada", "Sem filtro"], ["Autocuidado também é pausa", "Reserve dez minutos"], ["Constância vale mais que promessa", "Um dia de cada vez"]],
    images: [["Detalhes da cabine", "Tudo pronto para receber você"], ["Prateleira da semana", "Os queridinhos da rotina"]],
    ctas: [["Qual passo você sempre pula?", "Conte aqui sem culpa.", "Salve a rotina"], ["Vamos avaliar a sua pele?", "Agende um horário e receba um plano para você.", "Agendar avaliação"]],
  },
  {
    id: "psicologia", label: "Psicologia & terapia", tag: "Um minuto para você", paletteId: "mesa_psico", typeSet: "autoral", objects: ["coracao", "vaso", "fala", "cafe"],
    covers: [["Descansar não precisa de motivo", "Uma conversa sobre culpa"], ["Dizer não também é cuidado", "Limites sem briga"], ["O que você sente tem nome?", "Um exercício para hoje"], ["Você não precisa dar conta de tudo", "Leia com calma"]],
    steps: [["Dê nome ao que sente", "Cansaço, raiva e tristeza pedem cuidados diferentes.", "Escreva em uma linha"], ["Respire antes de responder", "Uma pausa curta muda o tom da conversa.", "Conte até quatro"], ["Combine limites", "Diga o que você pode e o que não pode agora.", "Frases curtas ajudam"], ["Procure companhia", "Dividir o peso com alguém de confiança também é força.", "Terapia é uma opção"]],
    compares: [["Como você fala com você?", "Com dureza", "Eu deveria dar conta disso.", "Com cuidado", "Hoje foi difícil e eu fiz o que pude.", "Fale como falaria com um amigo"], ["Um não sem culpa", "No automático", "Tudo bem, eu dou um jeito.", "Com limite", "Hoje não consigo. Posso na quinta?", "Limite também é afeto"]],
    lists: [["Quando o dia pesar", ["Beba um copo de água", "Saia do celular por dez minutos", "Conte para alguém", "Faça só o essencial"], "Salve para um dia difícil"], ["Perguntas para o fim do dia", ["O que me fez bem?", "O que me cansou?", "Do que eu precisei?", "O que fica para amanhã?"], "Sem resposta certa"]],
    quotes: [["Sentir não é exagero", "Guarde este lembrete"], ["Nem todo dia precisa render", "Descanse"], ["Cuidar de si não é egoísmo", "Leia de novo"]],
    images: [["O cantinho da escuta", "Uma poltrona, uma planta e tempo"], ["Pausa da tarde", "Chá quente e celular longe"]],
    ctas: [["Como você está hoje?", "Se quiser, responda com uma palavra.", "Salve este lembrete"], ["Quer começar a terapia?", "Me escreva para saber como funciona a primeira conversa.", "Tirar dúvidas"]],
  },
  {
    id: "nutricao", label: "Nutrição", tag: "Comer sem culpa", paletteId: "mesa_nutri", typeSet: "retro", objects: ["maca", "salada", "garrafa", "batedor"],
    covers: [["Comer bem cabe na sua rotina", "Sem dieta da moda"], ["Marmita da semana sem drama", "Uma hora no domingo"], ["Fome ou vontade de comer?", "Aprenda a perceber"], ["Seu prato pode ser colorido", "E continuar gostoso"]],
    steps: [["Comece pelo que já tem", "Olhe a geladeira antes de fazer a lista.", "Menos desperdício"], ["Monte o prato em partes", "Vegetais, uma proteína e um acompanhamento que você goste.", "Varie as cores"], ["Deixe a água à vista", "Garrafa na mesa lembra mais do que aplicativo.", "Encha pela manhã"], ["Coma sem tela", "Prestar atenção ajuda a perceber a saciedade.", "Uma refeição por dia"]],
    compares: [["Troque a regra pela escolha", "Proibido", "Nunca mais como pão.", "Possível", "Como pão e capricho no resto do prato.", "Seu plano é individual"], ["Lanche da tarde", "No improviso", "O que tiver na gaveta, com pressa.", "Planejado", "Fruta, castanhas e cinco minutos de pausa.", "Deixe pronto de manhã"]],
    lists: [["Lista de feira da semana", ["Três frutas da estação", "Folhas para dois dias", "Legumes para assar", "Uma proteína para congelar"], "Salve antes da feira"], ["Marmita em uma hora", ["Assar os legumes", "Cozinhar os grãos", "Grelhar a proteína", "Montar os potes"], "Congele a metade"]],
    quotes: [["Comida também é memória", "Aproveite o almoço"], ["Nenhum prato precisa de culpa", "Coma com calma"], ["Saúde não cabe só na balança", "Lembre disso hoje"]],
    images: [["O prato de hoje", "Colorido, simples e feito em casa"], ["Domingo de cozinha", "Quatro potes para a semana"]],
    ctas: [["Qual fruta não falta na sua casa?", "Responda nos comentários.", "Salve a lista"], ["Vamos montar o seu plano?", "Agende uma consulta e conte a sua rotina.", "Agendar consulta"]],
  },
  {
    id: "arquitetura", label: "Arquitetura & interiores", tag: "Projeto da semana", paletteId: "mesa_arquitetura", typeSet: "vogue", objects: ["casa", "esquadro", "vaso", "lapis"],
    covers: [["Antes de quebrar a parede", "O que decidir primeiro"], ["Sua sala parece menor do que é", "Três ajustes de luz e cor"], ["Reforma sem surpresa", "Um roteiro para começar"], ["A luz muda tudo", "Como escolher cada lâmpada"]],
    steps: [["Meça duas vezes", "Portas, janelas e tomadas entram no desenho.", "Fotografe com a trena"], ["Defina o uso da casa", "Quem mora, quem visita e o que acontece em cada cômodo.", "Liste os incômodos"], ["Planeje a luz", "Combine luz geral, de apoio e de destaque.", "Teste à noite"], ["Reserve uma folga", "Obra tem imprevisto, então o orçamento precisa de respiro.", "Combine por escrito"]],
    compares: [["Escolha de tapete", "Pequeno demais", "O tapete flutua no meio da sala.", "Na medida", "Os pés do sofá ficam em cima dele.", "Meça com fita crepe"], ["Ordem da reforma", "Pelo fim", "Comprar os móveis antes do projeto.", "Pelo começo", "Medir, projetar e só então comprar.", "Evita troca e frete"]],
    lists: [["Antes de chamar a obra", ["Medidas de todos os cômodos", "Fotos com luz do dia", "Referências que você gosta", "Quanto pretende investir"], "Salve para a reunião"], ["Sala mais acolhedora", ["Luz quente nos cantos", "Cortina até o chão", "Uma planta grande", "Texturas no sofá"], "Comece por um item"]],
    quotes: [["Casa boa é casa que se usa", "Projeto com vida"], ["O vazio também é projeto", "Deixe a sala respirar"], ["Primeiro a rotina, depois o revestimento", "Ordem do projeto"]],
    images: [["Da planta para a vida", "O estudo que virou sala"], ["Mesa de amostras", "Madeira, pedra e tecido lado a lado"]],
    ctas: [["Qual cômodo te incomoda?", "Conte nos comentários o que não funciona.", "Salve para a reforma"], ["Vamos projetar juntos?", "Envie as medidas e marque uma conversa.", "Começar projeto"]],
  },
  {
    id: "advocacia", label: "Advocacia & direito", tag: "Direito descomplicado", paletteId: "mesa_direito", typeSet: "vogue", objects: ["balanca", "pasta", "livro", "cafe"],
    covers: [["Leia isto antes de assinar", "O que olhar em um contrato"], ["Combinado por mensagem vale?", "Entenda em um minuto"], ["Guarde tudo por escrito", "Um hábito que evita dor de cabeça"], ["Termos jurídicos sem enrolação", "Glossário para salvar"]],
    steps: [["Leia as partes", "Confira nomes, documentos e endereços de quem assina.", "Compare com o RG"], ["Procure os prazos", "Veja quando começa, quando termina e como renova.", "Anote na agenda"], ["Entenda a multa", "Saiba quanto custa sair antes do fim.", "Pergunte por escrito"], ["Guarde a sua via", "Contrato assinado precisa ficar com as duas partes.", "Salve em PDF"]],
    compares: [["Cláusula que se entende", "Vaga", "O serviço será entregue em breve.", "Clara", "O serviço será entregue em 15 dias úteis.", "Clareza evita conflito"], ["Na hora do acordo", "Só na conversa", "Ficou tudo combinado no telefone.", "Registrado", "Enviei um resumo e a outra parte confirmou.", "Cada caso pede análise"]],
    lists: [["Antes de assinar, confira", ["Nome e dados das partes", "Valor e forma de pagamento", "Prazo e renovação", "Multa e rescisão"], "Conteúdo informativo"], ["Documentos para a consulta", ["Contrato ou proposta", "Conversas salvas", "Comprovantes de pagamento", "Linha do tempo dos fatos"], "Leve tudo organizado"]],
    quotes: [["Contrato bom é o que se entende", "Leia antes de assinar"], ["Prevenir custa menos que litigar", "Consulte antes"], ["Dúvida não é detalhe", "Pergunte sempre"]],
    images: [["Bastidores do escritório", "Leitura atenta, linha por linha"], ["Dia de audiência", "Pasta pronta e café na mão"]],
    ctas: [["Qual termo você quer entender?", "Deixe nos comentários para o próximo post.", "Salve o checklist"], ["Ficou com dúvida?", "Procure orientação para o seu caso.", "Falar com o escritório"]],
  },
  {
    id: "fitness", label: "Fitness & personal", tag: "Treino do dia", paletteId: "mesa_fitness", typeSet: "forte", objects: ["halter", "garrafa", "fone", "maca"],
    covers: [["Treino curto também conta", "Vinte minutos bem usados"], ["Voltei a treinar, e agora?", "Um recomeço sem pressa"], ["Pare de pular o aquecimento", "Cinco minutos que ajudam"], ["Sem academia? Sem problema", "Treino para fazer em casa"]],
    steps: [["Aqueça primeiro", "Movimente as articulações que vão trabalhar no treino.", "Comece leve"], ["Aprenda o movimento", "Domine a técnica antes de aumentar a carga.", "Filme uma série"], ["Aumente aos poucos", "Uma repetição a mais já é progresso.", "Anote as cargas"], ["Durma para evoluir", "O descanso faz parte do treino.", "Deixe a roupa separada"]],
    compares: [["Carga não é tudo", "Pressa", "Muito peso e metade do movimento.", "Técnica", "Peso possível e movimento completo.", "Peça uma avaliação"], ["Semana possível", "Tudo ou nada", "Treinar sete dias e parar no oitavo.", "Consistente", "Três treinos que cabem na agenda.", "Marque os dias"]],
    lists: [["Treino rápido em casa", ["Agachamento, 12 vezes", "Flexão com apoio, 8 vezes", "Prancha, 20 segundos", "Descanso de um minuto"], "Adapte ao seu nível"], ["Mochila pronta", ["Garrafa cheia", "Toalha pequena", "Fone carregado", "Lanche simples"], "Arrume na véspera"]],
    quotes: [["Feito é melhor que perfeito", "Bora treinar"], ["Um treino por vez", "Sem desculpa e sem culpa"], ["Força também se aprende", "Volte amanhã"]],
    images: [["Antes do primeiro peso", "Aquecimento é parte do treino"], ["Segunda às seis", "Playlist alta e garrafa cheia"]],
    ctas: [["Qual treino você vai fazer?", "Conte aqui e marque a sua dupla.", "Salve o treino"], ["Quer um plano para você?", "Me chame e conte a sua rotina.", "Começar agora"]],
  },
  {
    id: "confeitaria", label: "Confeitaria & culinária", tag: "Direto do forno", paletteId: "mesa_doce", typeSet: "doce", objects: ["cupcake", "batedor", "presente", "cafe"],
    covers: [["O segredo do bolo fofinho", "Está na ordem dos ingredientes"], ["Brigadeiro no ponto certo", "Como saber a hora de parar"], ["Sua festa começa pelo bolo", "Como escolher o tamanho"], ["Doce para vender sem sufoco", "Organize a sua semana"]],
    steps: [["Separe tudo antes", "Ingredientes medidos evitam erro no meio da massa.", "Use a balança"], ["Respeite a temperatura", "Ovos e manteiga fora da geladeira se misturam melhor.", "Trinta minutos antes"], ["Não abra o forno", "Espere a massa firmar para espiar.", "Olhe pelo vidro"], ["Espere esfriar", "Cobertura em bolo quente escorre.", "Paciência é ingrediente"]],
    compares: [["Massa que cresce", "Batida demais", "Misturar a farinha por muito tempo.", "No ponto", "Parar assim que a farinha some.", "Menos é mais fofo"], ["Encomenda sem confusão", "No improviso", "Anotar o pedido em um papel solto.", "Combinado", "Confirmar data, sabor, tamanho e sinal.", "Peça tudo por escrito"]],
    lists: [["Para encomendar o seu bolo", ["Data e horário da festa", "Número de convidados", "Sabor da massa e do recheio", "Tema ou cores"], "Mande pelo direct"], ["Kit básico de confeitaria", ["Balança de cozinha", "Espátula de silicone", "Fouet firme", "Papel manteiga"], "Comece com quatro itens"]],
    quotes: [["Todo dia merece sobremesa", "Fatia generosa"], ["Bolo é abraço em fatias", "Feito à mão"], ["Receita boa se divide", "Mande para alguém"]],
    images: [["Saiu do forno agora", "Dá para sentir o cheiro daí?"], ["Detalhes do recheio", "Camada por camada"]],
    ctas: [["Qual sabor é o seu?", "Vote nos comentários.", "Salve a receita"], ["Vamos adoçar a sua festa?", "Envie a data e eu mando o cardápio.", "Fazer encomenda"]],
  },
  {
    id: "moda", label: "Moda & imagem", tag: "Estilo na prática", paletteId: "mesa_moda", typeSet: "retro", objects: ["cabide", "bolsa", "batom", "camera"],
    covers: [["Seu armário já tem dez looks", "Só falta combinar"], ["Uma camisa, três jeitos", "Do trabalho ao jantar"], ["Compre menos e use mais", "O teste das três combinações"], ["O look que resolve a segunda", "Fórmula pronta para salvar"]],
    steps: [["Tire tudo do armário", "Ver as peças juntas mostra o que se repete.", "Separe em três pilhas"], ["Escolha uma cor base", "Peças do mesmo tom combinam sem esforço.", "Comece pelo neutro"], ["Ajuste o caimento", "Uma barra feita muda a peça inteira.", "Prove com o sapato"], ["Fotografe o que deu certo", "Seu álbum de looks salva a manhã corrida.", "Crie uma pasta"]],
    compares: [["Na hora da compra", "Por impulso", "Está barato, então vou levar.", "Com intenção", "Combina com três peças que já tenho.", "Espere um dia"], ["Proporção do look", "Tudo largo", "Volume em cima e embaixo ao mesmo tempo.", "Equilibrado", "Uma peça ampla e outra mais ajustada.", "Regra que pode quebrar"]],
    lists: [["Peças que trabalham muito", ["Camisa branca", "Calça de alfaiataria", "Jeans reto", "Terceira peça leve"], "Salve antes das compras"], ["Mala de fim de semana", ["Duas partes de baixo", "Três de cima", "Um casaco", "Um sapato confortável"], "Tudo combina com tudo"]],
    quotes: [["Estilo é repetir com intenção", "Use de novo"], ["Vista-se para o seu dia", "Não para a foto"], ["O melhor look é o que te deixa à vontade", "Anote no espelho"]],
    images: [["Provador da semana", "A mesma calça em três versões"], ["Detalhes que mudam o look", "Cinto, bolsa e batom"]],
    ctas: [["Qual peça você nunca usa?", "Conte aqui e eu sugiro uma combinação.", "Salve os looks"], ["Vamos abrir o seu armário?", "Agende a sua consultoria.", "Quero agendar"]],
  },
  {
    id: "pet", label: "Pet & veterinária", tag: "Papo de tutor", paletteId: "mesa_pet", typeSet: "doce", objects: ["patinha", "osso", "coracao", "casa"],
    covers: [["Seu cachorro está entediado?", "Sinais que passam batido"], ["Primeira semana com o filhote", "Um guia para respirar"], ["Banho sem drama", "Prepare o pet antes da água"], ["Passeio bom tem cheiro", "Deixe ele farejar"]],
    steps: [["Prepare um cantinho", "Cama, água e brinquedo longe do barulho.", "Mesmo lugar todo dia"], ["Crie horários", "Rotina de comida e passeio deixa o pet mais seguro.", "Comece aos poucos"], ["Recompense na hora", "O carinho precisa vir logo depois do acerto.", "Petisco pequeno"], ["Marque o check-up", "Consulta de rotina ajuda a cuidar antes do problema.", "Leve a carteirinha"]],
    compares: [["Quando ele late demais", "No susto", "Gritar para ele parar.", "Com calma", "Descobrir o motivo e redirecionar.", "Constância ajuda"], ["Passeio de verdade", "Com pressa", "Uma volta rápida, puxando a guia.", "No ritmo dele", "Menos distância e mais tempo para cheirar.", "Leve água"]],
    lists: [["Enxoval do filhote", ["Cama lavável", "Pote de água pesado", "Brinquedo para morder", "Coleira com identificação"], "Salve antes da chegada"], ["Antes da viagem", ["Carteira de vacinas", "Ração para todos os dias", "Água e pote dobrável", "Paradas no caminho"], "Pergunte ao veterinário"]],
    quotes: [["Quem tem pet nunca almoça só", "Olhar pidão incluso"], ["Casa com pelo é casa com amor", "E com aspirador"], ["Amor de pet se aprende no chão", "Sente e brinque"]],
    images: [["Paciente do dia", "Muito corajoso e muito fofo"], ["Hora do passeio", "Guia na mão, rabo abanando"]],
    ctas: [["Qual é o nome do seu pet?", "Apresente ele nos comentários.", "Salve as dicas"], ["Hora do check-up?", "Agende a consulta do seu melhor amigo.", "Agendar consulta"]],
  },
  {
    id: "enem", label: "ENEM & redação", tag: "Rumo à redação", paletteId: "mesa_creator", typeSet: "forte", objects: ["lapis", "livro", "cafe", "fala"], photosFrom: "estudo",
    covers: [["Sua tese está escondida no texto", "Três ajustes de clareza"], ["Repertório bom conversa com o tema", "Como usar sem decorar"], ["Travou na introdução?", "Três saídas para começar"], ["A redação começa antes da caneta", "Os dez minutos de projeto"]],
    steps: [["Leia o tema duas vezes", "Marque o recorte: quem, onde e qual é o problema.", "Tema não é assunto"], ["Escreva a tese em uma linha", "Se não cabe em uma frase, a ideia ainda não está pronta.", "Responda ao tema"], ["Escolha dois argumentos", "Cada um ganha um parágrafo, com causa ou consequência.", "Um por parágrafo"], ["Feche com uma proposta", "Diga quem faz, o que faz, como faz e com qual efeito.", "Detalhe um elemento"]],
    compares: [["Como abrir o parágrafo", "Vago", "Desde sempre isso é um problema na sociedade.", "Direto", "A falta de creches afasta mães do trabalho.", "Comece pela ideia"], ["Repertório que funciona", "Solto", "Citar um filme e mudar de assunto.", "Amarrado", "Citar o filme e explicar a ligação com o tema.", "Explique a ponte"]],
    lists: [["Antes de passar a limpo", ["A tese responde ao tema?", "Cada parágrafo tem uma ideia?", "Os conectivos variam?", "A proposta diz quem faz?"], "Salve para o treino"], ["Semana de redação", ["Segunda: ler o tema", "Terça: fazer o projeto", "Quinta: escrever inteira", "Sábado: reescrever"], "Um texto por semana"]],
    quotes: [["Quem reescreve aprende duas vezes", "Volte ao texto"], ["Ninguém nasce sabendo argumentar", "Treine em voz alta"], ["Escreva feio, mas escreva até o fim", "Depois a gente arruma"]],
    images: [["Mesa de correção", "Caneta na mão e café do lado"], ["Dia de reescrita", "O segundo texto sempre conta mais"]],
    ctas: [["Qual tema te trava?", "Escreva nos comentários e eu respondo em vídeo.", "Salve o roteiro"], ["Quer sua redação corrigida?", "Me chame e veja como funciona a correção comentada.", "Enviar redação"]],
  },
  {
    id: "exatas", label: "Matemática & exatas", tag: "Exatas sem medo", paletteId: "mesa_arquitetura", typeSet: "neo", objects: ["calculadora", "esquadro", "lapis", "celular"], photosFrom: "estudo",
    covers: [["Você não é ruim em matemática", "Só pulou uma etapa"], ["Pare de decorar fórmula", "Entenda de onde ela vem"], ["O erro está na segunda linha", "Como revisar a sua conta"], ["Física começa pelo desenho", "Antes de qualquer fórmula"]],
    steps: [["Desenhe o problema", "Um esboço mostra o que você tem e o que falta achar.", "Não precisa ser bonito"], ["Anote os dados", "Escreva cada valor com a unidade ao lado.", "Unidade evita erro"], ["Escolha o caminho", "Qual relação liga o que você tem ao que você quer?", "Só depois a fórmula"], ["Confira o resultado", "O tamanho faz sentido? A unidade está certa?", "Troque na conta"]],
    compares: [["O quadrado da soma", "Quase", "(a + b)² = a² + b²", "Agora sim", "(a + b)² = a² + 2ab + b²", "Teste com a = 1 e b = 2"], ["Menos com menos", "Confunde", "Achar que −2 − 3 dá +5.", "Esclarece", "−2 − 3 = −5, mas −2 × −3 = 6.", "Somar não é multiplicar"]],
    lists: [["Conta errada? Confira", ["O sinal de cada termo", "A ordem das operações", "As unidades de medida", "A pergunta do enunciado"], "Salve para a prova"], ["Estudo que rende", ["Refazer sem olhar", "Explicar em voz alta", "Separar os erros", "Voltar depois de dois dias"], "Pouco e sempre"]],
    quotes: [["Errar a conta também ensina a conta", "Guarde o rascunho"], ["Entender vem antes de acelerar", "Uma linha por vez"], ["Fórmula é atalho, não ponto de partida", "Comece pela ideia"]],
    images: [["Quadro de hoje", "Função afim, do gráfico para a conta"], ["Rascunho também é aula", "Olhe o caminho, não só o resultado"]],
    ctas: [["Qual conteúdo te assusta?", "Conte nos comentários e ele vira aula.", "Salve o passo a passo"], ["Bora destravar exatas?", "Me chame para uma aula e traga a sua lista.", "Quero aula"]],
  },
  {
    id: "concursos", label: "Concursos públicos", tag: "Diário do edital", paletteId: "mesa_direito", typeSet: "gestao", objects: ["pasta", "livro", "cafe", "lapis"], photosFrom: "estudo",
    covers: [["Edital aberto e agora?", "O que ler primeiro"], ["Estudar com trabalho é possível", "Um plano que cabe na semana"], ["Revisar vale mais que avançar", "Quando voltar à matéria"], ["Errou a questão? Ótimo", "Monte o seu caderno de erros"]],
    steps: [["Leia o edital inteiro", "Anote as matérias, os pesos e o tipo de prova.", "Marque as datas"], ["Separe por peso", "Comece pelo que vale mais e pelo que você menos domina.", "Dois blocos por dia"], ["Resolva questões da banca", "Cada banca tem um jeito próprio de perguntar.", "Leia o comentário"], ["Marque a revisão", "Volte ao assunto antes de esquecer dele.", "Ponha na agenda"]],
    compares: [["Seu tempo de estudo", "Cansa", "Ler quatro horas seguidas no domingo.", "Rende", "Quarenta minutos por dia, com questões.", "Constância conta"], ["Na hora da lei", "Decoreba", "Reler o artigo até grudar.", "Com sentido", "Ler, explicar e resolver uma questão.", "Lei seca com prática"]],
    lists: [["Na semana da prova", ["Confirmar o local", "Separar o documento", "Revisar o caderno de erros", "Dormir no horário"], "Salve esta lista"], ["Seu caderno de erros", ["O assunto da questão", "Por que você errou", "A regra em uma linha", "A data de refazer"], "Comece hoje"]],
    quotes: [["Constância passa na frente da pressa", "Mais um dia"], ["Hoje foi pouco, mas foi", "Conta do mesmo jeito"], ["O edital assusta menos em pedaços", "Um tópico por vez"]],
    images: [["Plantão de dúvidas", "Lei aberta e caderno do lado"], ["Rotina de quem trabalha", "Estudo antes do expediente"]],
    ctas: [["Qual matéria você adia?", "Conte nos comentários, sem vergonha.", "Salve o plano"], ["Quer um plano de estudos?", "Me conte o seu edital e as horas que você tem.", "Montar meu plano"]],
  },
  {
    id: "reforco", label: "Escola & reforço", tag: "Conversa com a família", paletteId: "mesa_doce", typeSet: "autoral", objects: ["livro", "lapis", "fala", "casa"], photosFrom: "estudo",
    covers: [["Lição de casa sem briga", "Um combinado que funciona"], ["Nota baixa pede conversa", "O que perguntar primeiro"], ["Ler junto ainda importa", "Mesmo com filhos grandes"], ["Como apoiar sem fazer por ele", "O papel da família no estudo"]],
    steps: [["Combine um horário", "Melhor pouco tempo todo dia do que a tarde inteira na véspera.", "Escolham juntos"], ["Prepare o lugar", "Mesa livre, boa luz e celular em outro cômodo.", "Vale a mesa da sala"], ["Pergunte antes de ajudar", "O que você já entendeu? Onde travou?", "Escute até o fim"], ["Valorize o caminho", "Comente o esforço e a estratégia, não só a nota.", "Seja específico"]],
    compares: [["Na hora da nota", "Fecha a porta", "Por que você não tirou dez?", "Abre a conversa", "O que foi mais difícil nessa prova?", "Curiosidade ajuda"], ["Quando ele trava", "Resolve por ele", "Deixa que eu faço esta.", "Resolve com ele", "Me explica o que a questão pede.", "Dê um tempo"]],
    lists: [["Mochila da semana", ["Agenda conferida", "Material do dia", "Um livro para ler", "Bilhetes assinados"], "Deixe pronta à noite"], ["Perguntas melhores que como foi", ["O que te fez rir hoje?", "O que foi difícil?", "Quem você ajudou?", "O que quer aprender?"], "Tente no jantar"]],
    quotes: [["Aprender leva o tempo de cada um", "Sem comparação"], ["Perguntar também é saber", "Mão levantada"], ["Leitura começa no colo e segue na mesa", "Leiam juntos"]],
    images: [["Uma tarde no reforço", "Caderno aberto e dúvida na mesa"], ["Leitura da semana", "Cada um escolheu o seu livro"]],
    ctas: [["Como é o estudo na sua casa?", "Conte o que já funcionou por aí.", "Salve o combinado"], ["Vamos conversar sobre a escola?", "Marque uma visita e traga as suas perguntas.", "Agendar visita"]],
  },
  {
    id: "cursos", label: "Cursos online & mentoria", tag: "Aula aberta", paletteId: "mesa_contabil", typeSet: "vinil", objects: ["celular", "fone", "camera", "cafe"], photosFrom: "estudo",
    covers: [["Seu curso não precisa de cem aulas", "Precisa de um caminho"], ["Comece antes de se sentir pronto", "Sua primeira turma pequena"], ["Por que o aluno some no meio?", "O que ajustar nas aulas"], ["Aula boa cabe em dez minutos", "Um roteiro para gravar"]],
    steps: [["Escolha uma transformação", "O que a pessoa vai conseguir fazer quando terminar?", "Escreva em uma frase"], ["Desenhe o caminho", "Liste as etapas e tire o que não ajuda a chegar lá.", "Menos módulos"], ["Grave a primeira aula", "Mostre um exemplo, explique e proponha uma tarefa.", "Celular já serve"], ["Escute a turma", "As dúvidas da primeira turma melhoram a segunda.", "Anote tudo"]],
    compares: [["Promessa do seu curso", "Genérica", "Aprenda tudo sobre fotografia.", "Clara", "Fotografe seus produtos com o celular.", "Diga o que a pessoa faz"], ["Na hora de gravar", "Palestra", "Uma hora falando sem parar.", "Aula", "Dez minutos e uma tarefa para fazer.", "Prática primeiro"]],
    lists: [["Antes de abrir a turma", ["A promessa em uma frase", "O caminho das aulas", "Um canal para dúvidas", "A data do primeiro encontro"], "Salve para o lançamento"], ["Roteiro de uma aula", ["O problema de hoje", "Um exemplo real", "O passo a passo", "A tarefa do aluno"], "Use em toda aula"]],
    quotes: [["Quem ensina organiza o próprio saber", "Comece pequeno"], ["Conteúdo informa, prática transforma", "Peça uma tarefa"], ["Sua primeira turma também ensina você", "Escute"]],
    images: [["Dia de gravação", "Luz, roteiro e uma ideia por vez"], ["Bastidores da aula", "O que fica fora do vídeo"]],
    ctas: [["O que você ensinaria?", "Conte a sua ideia de aula nos comentários.", "Salve o roteiro"], ["Vagas para a próxima turma", "Me chame para saber as datas e como funciona.", "Quero participar"]],
  },
  {
    id: "manifesto", label: "Manifesto & causas", tag: "Junto a gente pode", paletteId: "mesa_moda", typeSet: "forte", photosFrom: "manifesto",
    ...MANIFESTO_TEXTS,
  },
];

export const ALL_NICHES = [GENERAL_NICHE, ...NICHES];
export const nicheById = (id: string | undefined | null): NicheKit | undefined => (id ? ALL_NICHES.find(n => n.id === id) : undefined);

/** No Ensaio, cada paleta da Mesa Criativa tem uma irmã mais fechada, com a sua combinação de fontes. */
const ENSAIO_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "ens_creator", typeSet: "diario" },
  mesa_contabil: { paletteId: "ens_gestao", typeSet: "gestao" },
  mesa_idiomas: { paletteId: "ens_vinil", typeSet: "vinil" },
  mesa_estetica: { paletteId: "ens_clinica", typeSet: "clinica" },
  mesa_psico: { paletteId: "ens_ponto", typeSet: "ponto" },
  mesa_nutri: { paletteId: "ens_feira", typeSet: "feira" },
  mesa_arquitetura: { paletteId: "ens_maquete", typeSet: "maquete" },
  mesa_direito: { paletteId: "ens_cartorio", typeSet: "cartorio" },
  mesa_fitness: { paletteId: "ens_quadra", typeSet: "quadra" },
  mesa_doce: { paletteId: "ens_vitrine", typeSet: "vitrine" },
  mesa_moda: { paletteId: "ens_romance", typeSet: "romance" },
  mesa_pet: { paletteId: "ens_passeio", typeSet: "passeio" },
};

/** Na Tiragem, cada nicho tem o seu par de tintas; as fontes de cartaz se repetem a cada dois nichos. */
const TIRAGEM_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "tir_creator", typeSet: "prelo" },
  mesa_contabil: { paletteId: "tir_caixa", typeSet: "linotipo" },
  mesa_idiomas: { paletteId: "tir_fone", typeSet: "sanfona" },
  mesa_estetica: { paletteId: "tir_frasco", typeSet: "linotipo" },
  mesa_psico: { paletteId: "tir_poltrona", typeSet: "letreiro" },
  mesa_nutri: { paletteId: "tir_horta", typeSet: "lambe" },
  mesa_arquitetura: { paletteId: "tir_canteiro", typeSet: "estencil" },
  mesa_direito: { paletteId: "tir_autos", typeSet: "letreiro" },
  mesa_fitness: { paletteId: "tir_ringue", typeSet: "estencil" },
  mesa_doce: { paletteId: "tir_forno", typeSet: "lambe" },
  mesa_moda: { paletteId: "tir_vitrine", typeSet: "sanfona" },
  mesa_pet: { paletteId: "tir_coleira", typeSet: "prelo" },
};

/** Na Revista, cada nicho tem a cor da sua capa; o título de banca se repete a cada dois nichos. */
const REVISTA_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "rev_creator", typeSet: "tabloide" },
  mesa_contabil: { paletteId: "rev_contabil", typeSet: "gazeta" },
  mesa_idiomas: { paletteId: "rev_idiomas", typeSet: "galeria" },
  mesa_estetica: { paletteId: "rev_estetica", typeSet: "capa" },
  mesa_psico: { paletteId: "rev_psico", typeSet: "resenha" },
  mesa_nutri: { paletteId: "rev_nutri", typeSet: "almanaque" },
  mesa_arquitetura: { paletteId: "rev_obra", typeSet: "galeria" },
  mesa_direito: { paletteId: "rev_forum", typeSet: "gazeta" },
  mesa_fitness: { paletteId: "rev_arena", typeSet: "tabloide" },
  mesa_doce: { paletteId: "rev_doce", typeSet: "almanaque" },
  mesa_moda: { paletteId: "rev_estilo", typeSet: "capa" },
  mesa_pet: { paletteId: "rev_passeio", typeSet: "resenha" },
};

/** Na Cena a foto já traz a cor: a paleta é a do Ensaio, com fontes que seguram título por cima de foto. */
const CENA_TYPE: Record<string, string> = {
  mesa_creator: "galeria", mesa_contabil: "gazeta", mesa_idiomas: "prelo", mesa_estetica: "capa", mesa_psico: "resenha", mesa_nutri: "almanaque",
  mesa_arquitetura: "clinica", mesa_direito: "cartorio", mesa_fitness: "tabloide", mesa_doce: "vitrine", mesa_moda: "linotipo", mesa_pet: "passeio",
};

/** Respiro: fundo claro e quieto em todos os nichos; a personalidade fica nas fontes e em uma cor fechada. */
const RESPIRO_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "res_creator", typeSet: "diario" },
  mesa_contabil: { paletteId: "res_contabil", typeSet: "gestao" },
  mesa_idiomas: { paletteId: "res_idiomas", typeSet: "passeio" },
  mesa_estetica: { paletteId: "res_estetica", typeSet: "clinica" },
  mesa_psico: { paletteId: "res_psico", typeSet: "resenha" },
  mesa_nutri: { paletteId: "res_nutri", typeSet: "feira" },
  mesa_arquitetura: { paletteId: "res_arquitetura", typeSet: "maquete" },
  mesa_direito: { paletteId: "res_direito", typeSet: "cartorio" },
  mesa_fitness: { paletteId: "res_fitness", typeSet: "sanfona" },
  mesa_doce: { paletteId: "res_doce", typeSet: "vitrine" },
  mesa_moda: { paletteId: "res_moda", typeSet: "romance" },
  mesa_pet: { paletteId: "res_pet", typeSet: "almanaque" },
};

/** Letra à Mão, Papel Rasgado e Mural: poucas paletas fortes, cada uma com duas letras possíveis. */
const LETRA_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "let_verde", typeSet: "caneta" },
  mesa_contabil: { paletteId: "let_laranja", typeSet: "pincel" },
  mesa_idiomas: { paletteId: "let_coral", typeSet: "pincel" },
  mesa_estetica: { paletteId: "let_coral", typeSet: "caneta" },
  mesa_psico: { paletteId: "let_azul", typeSet: "caneta" },
  mesa_nutri: { paletteId: "let_lima", typeSet: "pincel" },
  mesa_arquitetura: { paletteId: "let_azul", typeSet: "pincel" },
  mesa_direito: { paletteId: "let_grafite", typeSet: "caneta" },
  mesa_fitness: { paletteId: "let_grafite", typeSet: "pincel" },
  mesa_doce: { paletteId: "let_lima", typeSet: "caneta" },
  mesa_moda: { paletteId: "let_laranja", typeSet: "caneta" },
  mesa_pet: { paletteId: "let_verde", typeSet: "pincel" },
};

/** Papel Rasgado: uma cor de tinta por nicho. */
const RASGO_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "ras_vermelho", typeSet: "faixa" },
  mesa_contabil: { paletteId: "ras_verde", typeSet: "estopa" },
  mesa_idiomas: { paletteId: "ras_laranja", typeSet: "estopa" },
  mesa_estetica: { paletteId: "ras_magenta", typeSet: "faixa" },
  mesa_psico: { paletteId: "ras_petroleo", typeSet: "estopa" },
  mesa_nutri: { paletteId: "ras_verde", typeSet: "faixa" },
  mesa_arquitetura: { paletteId: "ras_azul", typeSet: "faixa" },
  mesa_direito: { paletteId: "ras_petroleo", typeSet: "faixa" },
  mesa_fitness: { paletteId: "ras_azul", typeSet: "estopa" },
  mesa_doce: { paletteId: "ras_magenta", typeSet: "estopa" },
  mesa_moda: { paletteId: "ras_vermelho", typeSet: "estopa" },
  mesa_pet: { paletteId: "ras_laranja", typeSet: "faixa" },
};

/** Mural: o fundo é sempre escuro, muda a cor de destaque. */
const MURAL_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "mur_brasa", typeSet: "baixa" },
  mesa_contabil: { paletteId: "mur_ceu", typeSet: "legenda" },
  mesa_idiomas: { paletteId: "mur_chiclete", typeSet: "baixa" },
  mesa_estetica: { paletteId: "mur_chiclete", typeSet: "legenda" },
  mesa_psico: { paletteId: "mur_ceu", typeSet: "baixa" },
  mesa_nutri: { paletteId: "mur_lima", typeSet: "legenda" },
  mesa_arquitetura: { paletteId: "mur_lima", typeSet: "baixa" },
  mesa_direito: { paletteId: "mur_ceu", typeSet: "legenda" },
  mesa_fitness: { paletteId: "mur_brasa", typeSet: "legenda" },
  mesa_doce: { paletteId: "mur_chiclete", typeSet: "legenda" },
  mesa_moda: { paletteId: "mur_brasa", typeSet: "baixa" },
  mesa_pet: { paletteId: "mur_lima", typeSet: "legenda" },
};

/** Palavra de Ordem: cinco pares de cor e seis letras de cartaz. No nicho de manifesto cada modelo traz a cor da sua causa. */
const ORDEM_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "ord_sol", typeSet: "passeata" },
  mesa_contabil: { paletteId: "ord_papel", typeSet: "lambelambe" },
  mesa_idiomas: { paletteId: "ord_lilas", typeSet: "passeata" },
  mesa_estetica: { paletteId: "ord_lilas", typeSet: "ordem" },
  mesa_psico: { paletteId: "ord_mata", typeSet: "ordem" },
  mesa_nutri: { paletteId: "ord_mata", typeSet: "passeata" },
  mesa_arquitetura: { paletteId: "ord_papel", typeSet: "mutirao" },
  mesa_direito: { paletteId: "ord_rubro", typeSet: "lambelambe" },
  mesa_fitness: { paletteId: "ord_sol", typeSet: "barricada" },
  mesa_doce: { paletteId: "ord_papel", typeSet: "ordem" },
  mesa_moda: { paletteId: "ord_rubro", typeSet: "ordem" },
  mesa_pet: { paletteId: "ord_sol", typeSet: "ordem" },
};

/** Meia Voz: o tom do post e a letra que combinam com o nicho. */
const MEIA_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "mei_ceu", typeSet: "mei_sussurro" },
  mesa_contabil: { paletteId: "mei_pedra", typeSet: "mei_angulo" },
  mesa_idiomas: { paletteId: "mei_ceu", typeSet: "mei_folga" },
  mesa_estetica: { paletteId: "mei_argila", typeSet: "mei_umso" },
  mesa_psico: { paletteId: "mei_areia", typeSet: "mei_limpo" },
  mesa_nutri: { paletteId: "mei_oliva", typeSet: "mei_demora" },
  mesa_arquitetura: { paletteId: "mei_pedra", typeSet: "mei_alicerce" },
  mesa_direito: { paletteId: "mei_noite", typeSet: "mei_basta" },
  mesa_fitness: { paletteId: "mei_cacau", typeSet: "mei_angulo" },
  mesa_doce: { paletteId: "mei_argila", typeSet: "mei_folga" },
  mesa_moda: { paletteId: "mei_areia", typeSet: "mei_umso" },
  mesa_pet: { paletteId: "mei_musgo", typeSet: "mei_sussurro" },
};
/** Exposição: a cor da palavra e a letra que combinam com o nicho. */
const MUSEU_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "mus_azul", typeSet: "mus_acervo" },
  mesa_contabil: { paletteId: "mus_amarelo", typeSet: "mus_rascunho" },
  mesa_idiomas: { paletteId: "mus_laranja", typeSet: "mus_visita" },
  mesa_estetica: { paletteId: "mus_rosa", typeSet: "mus_detalhe" },
  mesa_psico: { paletteId: "mus_grafite", typeSet: "mus_calma" },
  mesa_nutri: { paletteId: "mus_verde", typeSet: "mus_redoma" },
  mesa_arquitetura: { paletteId: "mus_petroleo", typeSet: "mus_vago" },
  mesa_direito: { paletteId: "mus_vinho", typeSet: "mus_emenda" },
  mesa_fitness: { paletteId: "mus_laranja", typeSet: "mus_acervo" },
  mesa_doce: { paletteId: "mus_rosa", typeSet: "mus_emenda" },
  mesa_moda: { paletteId: "mus_amarelo", typeSet: "mus_redoma" },
  mesa_pet: { paletteId: "mus_petroleo", typeSet: "mus_visita" },
};
/** Achados: o risco vivo e o céu que combinam com o nicho. */
const ACHADO_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "ach_limao", typeSet: "ach_sites" },
  mesa_contabil: { paletteId: "ach_verde", typeSet: "ach_salvos" },
  mesa_idiomas: { paletteId: "ach_laranja", typeSet: "ach_indico" },
  mesa_estetica: { paletteId: "ach_rosa", typeSet: "ach_menos" },
  mesa_psico: { paletteId: "ach_lilas", typeSet: "ach_menos" },
  mesa_nutri: { paletteId: "ach_verde", typeSet: "ach_costume" },
  mesa_arquitetura: { paletteId: "ach_coral", typeSet: "ach_antes" },
  mesa_direito: { paletteId: "ach_amarelo", typeSet: "ach_salvos" },
  mesa_fitness: { paletteId: "ach_limao", typeSet: "ach_ferramenta" },
  mesa_doce: { paletteId: "ach_rosa", typeSet: "ach_costume" },
  mesa_moda: { paletteId: "ach_coral", typeSet: "ach_sites" },
  mesa_pet: { paletteId: "ach_amarelo", typeSet: "ach_indico" },
};
/** Mesma Tecla: papel branco e a cor viva do nicho. */
const TECLA_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "tec_limao", typeSet: "tec_repete" },
  mesa_contabil: { paletteId: "tec_verde", typeSet: "tec_dia" },
  mesa_idiomas: { paletteId: "tec_laranja", typeSet: "tec_mais" },
  mesa_estetica: { paletteId: "tec_rosa", typeSet: "tec_voltei" },
  mesa_psico: { paletteId: "tec_violeta", typeSet: "tec_amanha" },
  mesa_nutri: { paletteId: "tec_verde", typeSet: "tec_repete" },
  mesa_arquitetura: { paletteId: "tec_laranja", typeSet: "tec_igual" },
  mesa_direito: { paletteId: "tec_azul", typeSet: "tec_dia" },
  mesa_fitness: { paletteId: "tec_vermelho", typeSet: "tec_denovo" },
  mesa_doce: { paletteId: "tec_rosa", typeSet: "tec_porque" },
  mesa_moda: { paletteId: "tec_violeta", typeSet: "tec_voltei" },
  mesa_pet: { paletteId: "tec_amarelo", typeSet: "tec_mais" },
};
/** Natureza-morta: a combinação de fontes escolhe o objeto da página. */
const NATUREZA_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "nat_azul", typeSet: "nat_telefone" },
  mesa_contabil: { paletteId: "nat_verde", typeSet: "nat_castelo" },
  mesa_idiomas: { paletteId: "nat_petroleo", typeSet: "nat_gelo" },
  mesa_estetica: { paletteId: "nat_cereja", typeSet: "nat_pirulito" },
  mesa_psico: { paletteId: "nat_ameixa", typeSet: "nat_pavio" },
  mesa_nutri: { paletteId: "nat_barro", typeSet: "nat_ovo" },
  mesa_arquitetura: { paletteId: "nat_ocre", typeSet: "nat_castelo" },
  mesa_direito: { paletteId: "nat_grafite", typeSet: "nat_ratoeira" },
  mesa_fitness: { paletteId: "nat_azul", typeSet: "nat_pavio" },
  mesa_doce: { paletteId: "nat_cereja", typeSet: "nat_pirulito" },
  mesa_moda: { paletteId: "nat_barro", typeSet: "nat_ovo" },
  mesa_pet: { paletteId: "nat_petroleo", typeSet: "nat_gelo" },
};
/** Muito Prazer, para páginas soltas: os modelos prontos seguem a cor da própria história. */
const PRAZER_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "prz_lilas", typeSet: "prz_oi" },
  mesa_contabil: { paletteId: "prz_menta", typeSet: "prz_comeco" },
  mesa_idiomas: { paletteId: "prz_ceu", typeSet: "prz_mitos" },
  mesa_estetica: { paletteId: "prz_rosa", typeSet: "prz_dia" },
  mesa_psico: { paletteId: "prz_areia", typeSet: "prz_comeco" },
  mesa_nutri: { paletteId: "prz_limao", typeSet: "prz_equipe" },
  mesa_arquitetura: { paletteId: "prz_areia", typeSet: "prz_dia" },
  mesa_direito: { paletteId: "prz_ceu", typeSet: "prz_comeco" },
  mesa_fitness: { paletteId: "prz_coral", typeSet: "prz_jogo" },
  mesa_doce: { paletteId: "prz_rosa", typeSet: "prz_equipe" },
  mesa_moda: { paletteId: "prz_lilas", typeSet: "prz_dia" },
  mesa_pet: { paletteId: "prz_gema", typeSet: "prz_oi" },
};

/** Preço Bom, para páginas soltas: os modelos prontos seguem a cor da própria história. */
const PRECO_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "preco_uva", typeSet: "preco_liquida" },
  mesa_contabil: { paletteId: "preco_ceu", typeSet: "preco_entrega" },
  mesa_idiomas: { paletteId: "preco_limao", typeSet: "preco_chegada" },
  mesa_estetica: { paletteId: "preco_chiclete", typeSet: "preco_combo" },
  mesa_psico: { paletteId: "preco_hortela", typeSet: "preco_cupom" },
  mesa_nutri: { paletteId: "preco_hortela", typeSet: "preco_liquida" },
  mesa_arquitetura: { paletteId: "preco_laranja", typeSet: "preco_entrega" },
  mesa_direito: { paletteId: "preco_ceu", typeSet: "preco_entrega" },
  mesa_fitness: { paletteId: "preco_tomate", typeSet: "preco_ultimas" },
  mesa_doce: { paletteId: "preco_chiclete", typeSet: "preco_volte" },
  mesa_moda: { paletteId: "preco_uva", typeSet: "preco_chegada" },
  mesa_pet: { paletteId: "preco_manga", typeSet: "preco_valor" },
};

/** Dia Bom, para páginas soltas: os modelos prontos seguem a cor da própria história. */
const DIA_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "dia_chiclete", typeSet: "vitrola_pop" },
  mesa_contabil: { paletteId: "dia_papel", typeSet: "banca" },
  mesa_idiomas: { paletteId: "dia_sol", typeSet: "calcada" },
  mesa_estetica: { paletteId: "dia_oliva", typeSet: "camarim" },
  mesa_psico: { paletteId: "dia_folha", typeSet: "varanda" },
  mesa_nutri: { paletteId: "dia_oliva", typeSet: "padaria" },
  mesa_arquitetura: { paletteId: "dia_mar", typeSet: "maresia" },
  mesa_direito: { paletteId: "dia_ceu", typeSet: "domingo_cedo" },
  mesa_fitness: { paletteId: "dia_sol", typeSet: "calcada" },
  mesa_doce: { paletteId: "dia_cafe", typeSet: "padaria" },
  mesa_moda: { paletteId: "dia_chiclete", typeSet: "vitrola_pop" },
  mesa_pet: { paletteId: "dia_ceu", typeSet: "domingo_cedo" },
};

/** Voz Alta, para páginas soltas: os modelos prontos seguem a cor da própria história. */
const VOZ_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "voz_rubi", typeSet: "vitrine_voz" },
  mesa_contabil: { paletteId: "voz_ciano", typeSet: "radio_voz" },
  mesa_idiomas: { paletteId: "voz_limao", typeSet: "megafone" },
  mesa_estetica: { paletteId: "voz_rosa", typeSet: "recado_voz" },
  mesa_psico: { paletteId: "voz_lilas", typeSet: "cursiva_voz" },
  mesa_nutri: { paletteId: "voz_brasa", typeSet: "chiclete_voz" },
  mesa_arquitetura: { paletteId: "voz_laranja", typeSet: "megafone" },
  mesa_direito: { paletteId: "voz_neon", typeSet: "giz_neon" },
  mesa_fitness: { paletteId: "voz_limao", typeSet: "muro_voz" },
  mesa_doce: { paletteId: "voz_rosa", typeSet: "chiclete_voz" },
  mesa_moda: { paletteId: "voz_lilas", typeSet: "cursiva_voz" },
  mesa_pet: { paletteId: "voz_laranja", typeSet: "vitrine_voz" },
};

/** Figurinha, para páginas soltas: os modelos prontos seguem a cor da própria história. */
const FIGURA_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "fig_chiclete", typeSet: "adesivo" },
  mesa_contabil: { paletteId: "fig_menta", typeSet: "vitrola" },
  mesa_idiomas: { paletteId: "fig_ceu", typeSet: "brinde" },
  mesa_estetica: { paletteId: "fig_lilas", typeSet: "estica" },
  mesa_psico: { paletteId: "fig_lilas", typeSet: "docinho" },
  mesa_nutri: { paletteId: "fig_limao", typeSet: "docinho" },
  mesa_arquitetura: { paletteId: "fig_manga", typeSet: "estica" },
  mesa_direito: { paletteId: "fig_ceu", typeSet: "vitrola" },
  mesa_fitness: { paletteId: "fig_tomate", typeSet: "vitrola" },
  mesa_doce: { paletteId: "fig_cereja", typeSet: "docinho" },
  mesa_moda: { paletteId: "fig_chiclete", typeSet: "estica" },
  mesa_pet: { paletteId: "fig_manga", typeSet: "brinde" },
};

/** Metáfora: cor de anúncio e letra condensada. */
const METAFORA_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "mtf_magenta", typeSet: "manchete" },
  mesa_contabil: { paletteId: "mtf_turquesa", typeSet: "gancho" },
  mesa_idiomas: { paletteId: "mtf_gema", typeSet: "recreio" },
  mesa_estetica: { paletteId: "mtf_ardosia", typeSet: "tecla" },
  mesa_psico: { paletteId: "mtf_roxo", typeSet: "recreio" },
  mesa_nutri: { paletteId: "mtf_lima", typeSet: "gancho" },
  mesa_arquitetura: { paletteId: "mtf_cobalto", typeSet: "tubo" },
  mesa_direito: { paletteId: "mtf_ardosia", typeSet: "manchete" },
  mesa_fitness: { paletteId: "mtf_laranja", typeSet: "obrao" },
  mesa_doce: { paletteId: "mtf_laranja", typeSet: "recreio" },
  mesa_moda: { paletteId: "mtf_roxo", typeSet: "manchete" },
  mesa_pet: { paletteId: "mtf_gema", typeSet: "obrao" },
};

/** Interferência, para páginas soltas: os modelos prontos seguem a cor da própria história. */
const INTERF_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "itf_sol", typeSet: "abertura" },
  mesa_contabil: { paletteId: "itf_neblina", typeSet: "obra" },
  mesa_idiomas: { paletteId: "itf_ceu", typeSet: "fachada" },
  mesa_estetica: { paletteId: "itf_lilas", typeSet: "entrelinha" },
  mesa_psico: { paletteId: "itf_tomate", typeSet: "baixa" },
  mesa_nutri: { paletteId: "itf_mata", typeSet: "janela" },
  mesa_arquitetura: { paletteId: "itf_neblina", typeSet: "obra" },
  mesa_direito: { paletteId: "itf_pedra", typeSet: "sussurro" },
  mesa_fitness: { paletteId: "itf_tomate", typeSet: "baixa" },
  mesa_doce: { paletteId: "itf_chiclete", typeSet: "legenda" },
  mesa_moda: { paletteId: "itf_lilas", typeSet: "entrelinha" },
  mesa_pet: { paletteId: "itf_ceu", typeSet: "fachada" },
};

/** Traço Vivo: cor chapada da página e tom claro da letra desenhada. */
const TRACO_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "tra_uva", typeSet: "reticencia" },
  mesa_contabil: { paletteId: "tra_menta", typeSet: "travessao" },
  mesa_idiomas: { paletteId: "tra_salvia", typeSet: "reticencia" },
  mesa_estetica: { paletteId: "tra_rosa", typeSet: "travessao" },
  mesa_psico: { paletteId: "tra_salvia", typeSet: "travessao" },
  mesa_nutri: { paletteId: "tra_terra", typeSet: "reticencia" },
  mesa_arquitetura: { paletteId: "tra_cafe", typeSet: "entrelinha" },
  mesa_direito: { paletteId: "tra_pessego", typeSet: "entrelinha" },
  mesa_fitness: { paletteId: "tra_tinta", typeSet: "reticencia" },
  mesa_doce: { paletteId: "tra_rosa", typeSet: "reticencia" },
  mesa_moda: { paletteId: "tra_pessego", typeSet: "reticencia" },
  mesa_pet: { paletteId: "tra_terra", typeSet: "travessao" },
};

/** Entrelinhas: a cor tinge tecido, parede e fita; quatro serifas que trocam de reta para itálica. */
const ENTRE_LOOK: Record<string, { paletteId: string; typeSet: string }> = {
  mesa_creator: { paletteId: "ent_azul", typeSet: "reticencia" },
  mesa_contabil: { paletteId: "ent_petroleo", typeSet: "travessao" },
  mesa_idiomas: { paletteId: "ent_tijolo", typeSet: "reticencia" },
  mesa_estetica: { paletteId: "ent_rosa", typeSet: "parentese" },
  mesa_psico: { paletteId: "ent_musgo", typeSet: "entrelinha" },
  mesa_nutri: { paletteId: "ent_musgo", typeSet: "travessao" },
  mesa_arquitetura: { paletteId: "ent_cafe", typeSet: "entrelinha" },
  mesa_direito: { paletteId: "ent_vinho", typeSet: "travessao" },
  mesa_fitness: { paletteId: "ent_petroleo", typeSet: "reticencia" },
  mesa_doce: { paletteId: "ent_rosa", typeSet: "travessao" },
  mesa_moda: { paletteId: "ent_vinho", typeSet: "parentese" },
  mesa_pet: { paletteId: "ent_tijolo", typeSet: "entrelinha" },
};

/** Pacotes que mostram pessoa ou objeto recortado e cenas na mesma página. */
const CUT_FAMILIES = ["letra", "rasgo", "mural", "entre", "traco", "interf", "figura", "voz", "dia", "preco", "prazer"];

/** Paleta e fontes que o nicho usa nos pacotes que mudam de cara com ele; null nos que têm cara própria. */
export function nicheStyle(kit: NicheKit, family: string): { paletteId: string; typeSet: string } | null {
  if (family === "mesa") return { paletteId: kit.paletteId, typeSet: kit.typeSet };
  if (family === "ensaio") return ENSAIO_LOOK[kit.paletteId] ?? ENSAIO_LOOK.mesa_creator!;
  if (family === "letra") return LETRA_LOOK[kit.paletteId] ?? LETRA_LOOK.mesa_creator!;
  if (family === "rasgo") return RASGO_LOOK[kit.paletteId] ?? RASGO_LOOK.mesa_creator!;
  if (family === "mural") return MURAL_LOOK[kit.paletteId] ?? MURAL_LOOK.mesa_creator!;
  if (family === "respiro") return RESPIRO_LOOK[kit.paletteId] ?? RESPIRO_LOOK.mesa_creator!;
  if (family === "cena") return { paletteId: (ENSAIO_LOOK[kit.paletteId] ?? ENSAIO_LOOK.mesa_creator!).paletteId, typeSet: CENA_TYPE[kit.paletteId] ?? "galeria" };
  if (family === "revista") return REVISTA_LOOK[kit.paletteId] ?? REVISTA_LOOK.mesa_creator!;
  if (family === "meia") return MEIA_LOOK[kit.paletteId] ?? MEIA_LOOK.mesa_creator!;
  if (family === "museu") return MUSEU_LOOK[kit.paletteId] ?? MUSEU_LOOK.mesa_creator!;
  if (family === "achado") return ACHADO_LOOK[kit.paletteId] ?? ACHADO_LOOK.mesa_creator!;
  if (family === "tecla") return TECLA_LOOK[kit.paletteId] ?? TECLA_LOOK.mesa_creator!;
  if (family === "natureza") return NATUREZA_LOOK[kit.paletteId] ?? NATUREZA_LOOK.mesa_creator!;
  if (family === "prazer") return PRAZER_LOOK[kit.paletteId] ?? PRAZER_LOOK.mesa_creator!;
  if (family === "preco") return PRECO_LOOK[kit.paletteId] ?? PRECO_LOOK.mesa_creator!;
  if (family === "dia") return DIA_LOOK[kit.paletteId] ?? DIA_LOOK.mesa_creator!;
  if (family === "voz") return VOZ_LOOK[kit.paletteId] ?? VOZ_LOOK.mesa_creator!;
  if (family === "figura") return FIGURA_LOOK[kit.paletteId] ?? FIGURA_LOOK.mesa_creator!;
  if (family === "metafora") return METAFORA_LOOK[kit.paletteId] ?? METAFORA_LOOK.mesa_creator!;
  if (family === "interf") return INTERF_LOOK[kit.paletteId] ?? INTERF_LOOK.mesa_creator!;
  if (family === "traco") return TRACO_LOOK[kit.paletteId] ?? TRACO_LOOK.mesa_creator!;
  if (family === "entre") return ENTRE_LOOK[kit.paletteId] ?? ENTRE_LOOK.mesa_creator!;
  if (family === "ordem") return ORDEM_LOOK[kit.paletteId] ?? ORDEM_LOOK.mesa_creator!;
  if (family === "gente") return { paletteId: "gen_vermelhao", typeSet: "larga" };
  if (family === "dentro") return { paletteId: "den_oliva", typeSet: "vigilia" };
  if (family === "tiragem") return TIRAGEM_LOOK[kit.paletteId] ?? TIRAGEM_LOOK.mesa_creator!;
  return null;
}

/** Objetos, fontes e (no Respiro e na Cena) fotos do nicho para o canvas. As fontes só entram no pacote que foi desenhado para trocá-las. */
export function nicheLook(kit: NicheKit | null | undefined, family: string): SlideLook {
  if (family === "ideia") return { ...(kit ? { art: kit.objects.join(",") } : {}), ...ideaLook(ideaById("escada")) };
  const photos = CUT_FAMILIES.includes(family) ? cutsAndScenes(kit?.id, kit?.photosFrom).join(",") : family === "cena" || family === "respiro" || family === "dentro" || family === "gente" || family === "ordem" ? scenesOf(kit?.photosFrom ?? kit?.id).join(",") : "";
  if (!kit) return photos ? { photos } : {};
  const style = nicheStyle(kit, family);
  // Sem a marca, o post criado pela IA para um nicho regulado traria cifrão, porcentagem e cupom no desenho.
  const calm = family === "preco" && [kit.id, kit.photosFrom].some(id => id && (NO_PRICE.has(id) || id === "manifesto"));
  return { art: kit.objects.join(","), ...(style ? { typeSet: style.typeSet } : {}), ...(photos ? { photos: calm ? `${NO_PRICE_MARK},${photos}` : photos } : {}) };
}

const hashOf = (s: string) => [...s].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);

/** Na Ideia em Cena a história manda: o nicho entra na frase da capa, na lista e no botão. */
function ideaForNiche(template: StarterTemplate, spec: NonNullable<StarterTemplate["idea"]>, kit: NicheKit): StarterTemplate {
  const idea = ideaById(spec.id), texts = ideaTexts(idea, kit.id);
  const at = hashOf(template.id);
  let list = at;
  const blocks = template.blocks.map((block, i): StudioBlockJson => {
    const [title, body] = texts.beats[Math.min(Math.max(0, spec.scenes[i]! - 2), texts.beats.length - 1)]!;
    const [phrase, foot] = texts.phrases[(spec.phrase ?? 0) % texts.phrases.length]!;
    const [head, sub] = ideaCover(idea, kit.id);
    switch (block.type) {
      case "socialCover": return { ...block, props: { ...block.props, eyebrow: "", title: head, subtitle: sub, cta: "" } };
      case "socialStep": return { ...block, props: { ...block.props, eyebrow: "", title, body, tip: "" } };
      case "socialQuote": return { ...block, props: { ...block.props, eyebrow: "", quote: phrase, author: foot } };
      case "socialBeforeAfter": {
        const [t, wrongLabel, wrongText, rightLabel, rightText] = texts.compare;
        return { ...block, props: { ...block.props, eyebrow: "", title: t, wrongLabel, wrongText, rightLabel, rightText, note: "" } };
      }
      case "socialChecklist": {
        const [t, items, note] = kit.lists[list++ % kit.lists.length]!;
        return { ...block, props: { ...block.props, eyebrow: "", title: t, itemsJson: JSON.stringify(items), footerNote: note } };
      }
      case "socialCta": return { ...block, props: { ...block.props, eyebrow: "", title, body, buttonLabel: kit.ctas[at % kit.ctas.length]![2] } };
      default: return block;
    }
  });
  return { ...template, blocks, paletteId: idea.paletteId, look: { art: kit.objects.join(","), ...ideaLook(idea, spec.turn ? [...spec.scenes, spec.turn] : spec.scenes, { id: kit.id, seed: at }) } };
}

/**
 * O mesmo modelo com os textos, os objetos e (no Respiro, na Cena, na Revista, na Tiragem, no Ensaio e na Mesa Criativa) a paleta e as fontes do nicho.
 * Número de páginas, composição e campos vazios de propósito ficam iguais. No Respiro e na Cena, cada modelo começa por uma foto diferente do nicho.
 */
export function templateForNiche(template: StarterTemplate, base: NicheKit | null | undefined): StarterTemplate {
  if (!base) return template;
  if (template.idea) return ideaForNiche(template, template.idea, base);
  // No nicho de manifesto o modelo fala de uma causa só, com a cor e a letra dela.
  const cause = base.id === "manifesto" && template.cause ? causeTexts(template.cause.id) : null;
  const kit = cause ? { ...base, ...cause } : base;
  const start = hashOf(template.id);
  const used: Record<string, number> = {};
  const total = template.blocks.filter(b => b.type === "socialStep").length;
  const pick = <T,>(kind: string, list: readonly T[]): T => {
    const k = used[kind] ?? 0;
    used[kind] = k + 1;
    // Passos seguem a ordem do nicho: o começo só anda até onde todos ainda cabem em sequência.
    const from = kind === "step" ? start % Math.max(1, list.length - total + 1) : start;
    return list[(from + k) % list.length]!;
  };
  /** Campo que o modelo deixou vazio continua vazio: a composição conta com isso. */
  const fill = (props: Record<string, unknown>, values: Record<string, string>) => {
    const out = { ...props };
    for (const [key, value] of Object.entries(values)) if (String(props[key] ?? "").trim()) out[key] = value;
    return out;
  };
  const blocks = template.blocks.map((block): StudioBlockJson => {
    const props = (block.props ?? {}) as Record<string, unknown>;
    switch (block.type) {
      case "socialCover": {
        const [title, subtitle] = pick("cover", kit.covers);
        return { ...block, props: fill(props, { eyebrow: kit.tag, title, subtitle, cta: "Arraste para o lado" }) };
      }
      case "socialStep": {
        const [title, body, tip] = pick("step", kit.steps);
        return { ...block, props: fill(props, { eyebrow: kit.tag, title, body, tip }) };
      }
      case "socialBeforeAfter": {
        const [title, wrongLabel, wrongText, rightLabel, rightText, note] = pick("compare", kit.compares);
        return { ...block, props: fill(props, { eyebrow: kit.tag, title, wrongLabel, wrongText, rightLabel, rightText, note }) };
      }
      case "socialChecklist": {
        const [title, items, note] = pick("list", kit.lists);
        return { ...block, props: { ...fill(props, { eyebrow: kit.tag, title, footerNote: note }), itemsJson: JSON.stringify(items) } };
      }
      case "socialQuote": {
        const [quote, author] = pick("quote", kit.quotes);
        return { ...block, props: fill(props, { eyebrow: kit.tag, quote, author }) };
      }
      case "socialImage": {
        const [title, caption] = pick("image", kit.images);
        return { ...block, props: fill(props, { eyebrow: kit.tag, title, caption }) };
      }
      case "socialCta": {
        const [title, body, buttonLabel] = pick("cta", kit.ctas);
        return { ...block, props: fill(props, { eyebrow: kit.tag, title, body, buttonLabel }) };
      }
      default:
        return block;
    }
  });
  const style = cause ? template.cause! : nicheStyle(kit, template.family);
  const look = { ...nicheLook(kit, template.family), ...(cause ? { typeSet: template.cause!.typeSet } : {}) };
  if (cause && look.photos) {
    const ids = look.photos.split(","), own = ids.find(id => id.endsWith(`-${cause.scene}`));
    look.photos = [...new Set([...(own ? [own] : []), ...ids])].join(",");
  } else if (look.photos) {
    // Recortes, cenas autorais e cenas antigas giram cada um na sua lista, por modelo e por nicho: o pacote varia a capa e as autorais vêm antes.
    const turn = (ids: string[]) => { const k = ids.length ? (start + hashOf(kit.id)) % ids.length : 0; return [...ids.slice(k), ...ids.slice(0, k)]; };
    const ids = look.photos.split(",");
    look.photos = [...turn(ids.filter(id => !id.startsWith("cena-"))), ...turn(ids.filter(isSignedScene)), ...turn(ids.filter(id => id.startsWith("cena-") && !isSignedScene(id)))].join(",");
  }
  return { ...template, blocks, look, ...(style ? { paletteId: style.paletteId } : {}) };
}

/* ---------------------------------------------------------------- nicho escrito pela IA */

const text = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/[{}|]/g, "").replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Linhas válidas de uma lista de tuplas; completa com as do nicho geral quando vierem poucas. */
function rows<T extends readonly unknown[]>(raw: unknown, limits: number[], fallback: readonly T[]): T[] {
  const list = Array.isArray(raw) ? raw : [];
  const ok = list
    .map(row => (Array.isArray(row) ? limits.map((max, i) => text(row[i], max)) : []))
    .filter(row => row.length === limits.length && row.every(Boolean)) as unknown as T[];
  return ok.length ? ok.slice(0, 6) : [...fallback];
}

const MESA_PALETTES = ALL_NICHES.map(n => n.paletteId);

/** Confere o que veio da IA (ou do navegador) e devolve um nicho seguro de usar; null sem o mínimo. */
export function readNicheKit(raw: unknown, label: string): NicheKit | null {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>;
  const name = text(label, 60);
  if (!name) return null;
  const covers = rows<[string, string]>(v.covers, [60, 70], []);
  const steps = rows<[string, string, string]>(v.steps, [50, 140, 50], []);
  if (!covers.length || !steps.length) return null;
  const objects = (Array.isArray(v.objects) ? v.objects : []).filter((id): id is string => typeof id === "string" && NICHE_OBJECTS.some(o => o.id === id));
  const lists = (Array.isArray(v.lists) ? v.lists : []).flatMap((row): NicheKit["lists"] => {
    if (!Array.isArray(row) || !Array.isArray(row[1])) return [];
    const title = text(row[0], 50);
    const items = row[1].map(i => text(i, 60)).filter(Boolean).slice(0, 6);
    return title && items.length >= 3 ? [[title, items, text(row[2], 50) || "Salve para depois"]] : [];
  });
  return {
    id: `ia-${hashOf(name.toLowerCase()).toString(36)}`,
    label: name,
    tag: text(v.tag, 30) || name.slice(0, 30),
    paletteId: MESA_PALETTES.includes(String(v.paletteId)) ? String(v.paletteId) : MESA_PALETTES[hashOf(name) % MESA_PALETTES.length]!,
    typeSet: TYPE_SETS.some(t => t.id === v.typeSet) ? String(v.typeSet) : TYPE_SETS[hashOf(name) % TYPE_SETS.length]!.id,
    objects: objects.length ? objects.slice(0, 4) : GENERAL_NICHE.objects,
    photosFrom: ALL_NICHES.some(n => n.id === v.photosFrom) ? String(v.photosFrom) : GENERAL_NICHE.id,
    covers,
    steps,
    compares: rows<NicheKit["compares"][number]>(v.compares, [50, 24, 110, 24, 110, 50], GENERAL_NICHE.compares),
    lists: lists.length ? lists : GENERAL_NICHE.lists,
    quotes: rows<[string, string]>(v.quotes, [70, 40], GENERAL_NICHE.quotes),
    images: rows<[string, string]>(v.images, [40, 70], GENERAL_NICHE.images),
    ctas: rows<[string, string, string]>(v.ctas, [50, 110, 26], GENERAL_NICHE.ctas),
  };
}

/** Pedido à IA para escrever um nicho que não está na lista. */
export function nichePrompt(niche: string): string {
  return `Você escreve posts de Instagram em português do Brasil para profissionais. Crie os textos de exemplo de modelos de post para este nicho: "${text(niche, 60)}".

Responda só com um JSON neste formato:
{
  "tag": "rótulo de 2 a 3 palavras",
  "paletteId": "uma de: ${[...new Set(MESA_PALETTES)].join(", ")}",
  "typeSet": "uma de: ${TYPE_SETS.map(t => `${t.id} (${t.hint})`).join(", ")}",
  "objects": ["3 ou 4 ids desta lista que mais lembram o nicho: ${NICHE_OBJECTS.map(o => o.id).join(", ")}"],
  "photosFrom": "o nicho desta lista com fotos mais parecidas, ou geral: ${ALL_NICHES.map(n => n.id).join(", ")}",
  "covers": [["título de até 40 letras", "apoio de até 45 letras"], 4 no total],
  "steps": [["título de até 28 letras", "explicação de até 90 letras", "dica de até 28 letras"], 4 no total],
  "compares": [["título", "rótulo ruim", "exemplo ruim de até 60 letras", "rótulo bom", "exemplo bom de até 60 letras", "nota de até 30 letras"], 2 no total],
  "lists": [["título de até 30 letras", ["4 itens de até 35 letras"], "nota de até 28 letras"], 2 no total],
  "quotes": [["frase original de até 45 letras", "complemento de até 25 letras"], 3 no total],
  "images": [["título de até 28 letras", "legenda de até 45 letras"], 2 no total],
  "ctas": [["pergunta ou convite de até 32 letras", "apoio de até 70 letras", "botão de até 20 letras"], 2 no total]
}

Regras: linguagem natural e específica do dia a dia do nicho. Sem números, pesquisas ou fatos inventados, sem promessa de resultado, sem frase atribuída a pessoas reais, sem emoji e sem hashtag. Em saúde, direito e finanças, só orientação geral. ${MANIFESTO_VOICE}`;
}
