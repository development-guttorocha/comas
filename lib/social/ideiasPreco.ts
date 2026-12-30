import type { Idea, Pair } from "./ideias";

/**
 * Histórias do pacote Preço Bom: vender no varejo sem gritaria vazia. Cada uma parte de uma situação de loja
 * (queima de estoque, chegada, combo, entrega, últimas peças, cupom, valor e volta do cliente).
 * `calm` são os textos dos nichos em que o conselho profissional restringe anúncio de preço e desconto;
 * `cause`, os do nicho de manifesto. Preço no corpo do passo, no formato "De R$ 89 por R$ 59. …", vira etiqueta no desenho.
 */
export const PRECO_IDEAS: readonly Idea[] = [
  {
    id: "liquida", paletteId: "preco_uva", typeSet: "preco_liquida", scenes: 0, cuts: ["oculos"], own: true, word: "oferta",
    beats: [
      ["O queridinho da casa", "De R$ 129,90 por R$ 79,90. Enquanto durar o estoque."],
      ["Leve sem susto", "Três vezes sem juros, troca em até sete dias e nota na mão."],
      ["Acaba no sábado", "Quando a última peça sair, o preço volta ao normal."],
      ["Garanta o seu", "Chame no direct e a gente separa."],
    ],
    phrases: [["Tudo com desconto", "Só até sábado"], ["Preço de saldão", "Peça boa, preço baixo"]],
    compare: ["O mesmo desconto, dois avisos", "Vago", "Promoção imperdível, corra!", "Claro", "40% nas jaquetas, até sábado às 18h."],
    calm: {
      beats: [
        ["O primeiro encontro", "Uma conversa para entender o seu caso, sem compromisso de seguir."],
        ["Venha sem susto", "Você sabe antes como funciona, quanto tempo leva e o que trazer."],
        ["Agenda aberta", "Os horários desta semana já estão no perfil."],
        ["Reserve o seu horário", "Chame no direct e a gente encontra um dia."],
      ],
      phrases: [["Agenda aberta", "Horários até sábado"], ["Venha conversar", "O primeiro passo é uma pergunta"]],
      compare: ["A mesma dúvida, dois começos", "Adiando", "Quando sobrar tempo eu vejo isso.", "Marcado", "Quinta às 18h, já está na agenda."],
    },
    cause: {
      beats: [["Saúde não é favor", "O SUS atende porque a lei obriga e porque muita gente lutou por isso."], ["Escola também não", "Creche, merenda e professor são dever do Estado, não brinde de campanha."], ["Moradia muito menos", "Casa vazia com gente na rua é escolha política."], ["Cobre o que é seu", "Procure o conselho do seu bairro e leve alguém."]],
      phrases: [["Direito não se vende", "Também não se troca por voto"], ["Não está à venda", "O que é público é de todo mundo"]],
      compare: ["O mesmo direito, dois nomes", "Favor", "Consegui uma vaga porque conheço alguém.", "Direito", "A vaga existe porque a lei garante."],
    },
  },
  {
    id: "chegada", paletteId: "preco_limao", typeSet: "preco_chegada", scenes: 0, cuts: ["lingua"], own: true, word: "novo",
    beats: [
      ["Olha quem chegou", "Por R$ 59,90. Primeira leva, com poucas unidades de cada."],
      ["Vale a espera", "Separamos as primeiras unidades para quem acompanha a gente por aqui."],
      ["Escolha o seu", "São quatro opções. A mais pedida costuma ir embora primeiro."],
      ["Venha ver de perto", "Marque quem estava esperando por isso."],
    ],
    phrases: [["Acabou de chegar", "Vem ver antes que alguém leve"], ["Novidade na loja", "Direto da caixa para você"]],
    compare: ["A mesma novidade, dois posts", "Morno", "Chegou produto novo, confira.", "Vivo", "Abrimos a caixa hoje. Só vieram doze."],
    calm: {
      beats: [
        ["Um jeito novo de atender", "Menos espera, mais conversa e retorno no mesmo dia."],
        ["Pensado para você", "O atendimento se adapta à sua rotina, e não o contrário."],
        ["Escolha o formato", "Presencial ou por vídeo, do jeito que ficar melhor."],
        ["Venha conhecer", "Marque quem estava procurando por isso."],
      ],
      phrases: [["Chegou por aqui", "Um jeito novo de cuidar disso"], ["Novidade na agenda", "Mais horários, mesma atenção"]],
      compare: ["A mesma novidade, dois posts", "Morno", "Agora temos um novo serviço.", "Vivo", "Você manda a dúvida e fala com a mesma pessoa até o fim."],
    },
    cause: {
      beats: [["Ninguém dá de graça", "Todo direito que você usa hoje começou com gente reunida."], ["Comece pelo bairro", "A linha de ônibus, a creche, a praça. O perto ensina a disputar o longe."], ["Leve uma pergunta", "Quem decide isso? Quando? Dá para assistir?"], ["Ocupe a cadeira", "Marque quem iria com você."]],
      phrases: [["Chegou a nossa hora", "De falar e de ser ouvido"], ["Tem reunião hoje", "A sua cadeira está guardada"]],
      compare: ["A mesma praça, dois jeitos", "De longe", "Alguém devia fazer alguma coisa.", "De perto", "Somos doze e temos reunião na quinta."],
    },
  },
  {
    id: "combo", paletteId: "preco_chiclete", typeSet: "preco_combo", scenes: 0, cuts: ["mangas"], own: true, word: "junto",
    beats: [
      ["Leve três, pague duas", "De R$ 90 por R$ 60. A mais barata sai de graça."],
      ["Monte o seu kit", "Misture cores e tamanhos. A conta fecha do mesmo jeito."],
      ["Um é presente", "Dois para você e um para quem lembrou de você."],
      ["Chame a sua dupla", "Dividir o kit também vale."],
    ],
    phrases: [["Leve três, pague duas", "Vale misturar"], ["Tudo no combo", "Junto sai mais em conta"]],
    compare: ["A mesma compra, duas contas", "Separado", "Três peças, três preços cheios.", "No kit", "Três peças pelo preço de duas."],
    calm: {
      beats: [
        ["Melhor em conjunto", "Quando os cuidados conversam entre si, você repete menos a mesma história."],
        ["Monte o seu plano", "Um passo por vez, na ordem que faz sentido para você."],
        ["Traga alguém", "Às vezes, quem vem junto ajuda a lembrar."],
        ["Chame a sua dupla", "Envie para quem começaria com você."],
      ],
      phrases: [["Melhor em dupla", "Traga alguém de confiança"], ["Tudo no mesmo lugar", "Menos ida e volta para você"]],
      compare: ["O mesmo cuidado, dois caminhos", "Separado", "Contar tudo de novo em cada lugar.", "Junto", "Uma conversa só, com todos na mesma página."],
    },
    cause: {
      beats: [["Sozinho é reclamação", "Junto vira reivindicação, com nome, data e resposta por escrito."], ["Divida a tarefa", "Uma pessoa escreve, outra chama, outra registra. Ninguém carrega tudo."], ["Some as causas", "Quem luta por creche e quem luta por salário usam o mesmo ônibus."], ["Chame mais um", "Envie para quem reclama com você."]],
      phrases: [["Juntos somos mais", "Traga alguém para a reunião"], ["Ninguém solta a mão", "De quem está ao lado"]],
      compare: ["A mesma queixa, dois tamanhos", "Sozinho", "Mandei uma mensagem e ninguém viu.", "Em grupo", "Duzentas assinaturas e uma audiência marcada."],
    },
  },
  {
    id: "entrega", paletteId: "preco_ceu", typeSet: "preco_entrega", scenes: 0, cuts: ["skate"], own: true, word: "voando",
    beats: [
      ["Frete grátis hoje", "Nas compras acima de R$ 99. Vale para a cidade inteira."],
      ["Pediu, saiu", "Pedido até as 14h sai no mesmo dia, com código para acompanhar."],
      ["Chega bem embalado", "Com proteção, recado escrito à mão e a troca explicada."],
      ["Receba em casa", "Mande o seu CEP e a gente diz o prazo."],
    ],
    phrases: [["Entrega em casa", "Pediu até as 14h, sai hoje"], ["Frete por nossa conta", "Só nesta semana"]],
    compare: ["O mesmo pacote, duas entregas", "Sem aviso", "Chega um dia desses.", "Com cuidado", "Sai hoje, chega quinta, com código."],
    calm: {
      beats: [
        ["Atendimento on-line", "Da sua casa, com hora marcada e a mesma atenção."],
        ["Mandou, respondemos", "Mensagem até as 14h tem resposta no mesmo dia."],
        ["Tudo por escrito", "Você recebe o resumo da conversa e os próximos passos."],
        ["Comece de casa", "Mande a sua dúvida e a gente explica como funciona."],
      ],
      phrases: [["Atendimento em casa", "Por vídeo, com hora marcada"], ["Comece de onde está", "A distância não atrapalha"]],
      compare: ["A mesma consulta, dois avisos", "Vago", "Atendo on-line, me chama.", "Claro", "Por vídeo, 50 minutos, com link um dia antes."],
    },
    cause: {
      beats: [["O pedido chega rápido", "Quem traz passou o dia sem banheiro, sem almoço e sem seguro."], ["Conta o que falta", "Ponto de apoio, seguro e taxa justa cabem na lei."], ["Sua parte ajuda", "Dê gorjeta, desça até a portaria e apoie a paralisação."], ["Respeite quem entrega", "Mande para quem pede todo dia."]],
      phrases: [["Entregador tem direito", "Rapidez não vale uma vida"], ["Desça até a portaria", "Dois minutos seus, menos um risco dele"]],
      compare: ["A mesma entrega, dois olhares", "Pressa", "Está demorando, vou reclamar.", "Respeito", "Está chovendo, pode vir com calma."],
    },
  },
  {
    id: "ultimas", paletteId: "preco_tomate", typeSet: "preco_ultimas", scenes: 0, cuts: ["relogio"], own: true, word: "agora",
    beats: [
      ["Restam oito peças", "Por R$ 49,90. Quando acabar, não tem reposição."],
      ["Reserva vale um dia", "A gente segura por 24 horas. Depois, vai para o próximo da lista."],
      ["Seu tamanho ainda tem", "Pergunte antes de desistir. Às vezes sobra justo o seu."],
      ["Corra com calma", "Mande o seu tamanho e a gente confere."],
    ],
    phrases: [["Últimas unidades", "Sem reposição desta vez"], ["Só até meia-noite", "Depois o preço volta"]],
    compare: ["O mesmo aviso, dois efeitos", "Pressão", "ÚLTIMA CHANCE!!!", "Verdade", "Sobraram oito, do P ao G."],
    calm: {
      beats: [
        ["Restam oito horários", "Para começar ainda neste mês, com tempo para cada pessoa."],
        ["Reserva vale um dia", "A gente segura o horário por 24 horas enquanto você confirma."],
        ["Lista de espera", "Se a agenda fechar, deixe o seu nome. Sempre abre uma vaga."],
        ["Venha com calma", "Diga o melhor período e a gente procura."],
      ],
      phrases: [["Últimos horários", "Agenda do mês quase cheia"], ["Vagas até sexta", "Depois, só no mês que vem"]],
      compare: ["O mesmo aviso, dois efeitos", "Pressão", "ÚLTIMA CHANCE!!!", "Verdade", "Sobraram oito horários até o fim do mês."],
    },
    cause: {
      beats: [["O rio já subiu", "Enchente e seca não são mais exceção no Brasil."], ["Quem paga primeiro", "É quem mora na encosta, na beira do rio e longe do hospital."], ["Tem o que fazer", "Floresta de pé, transporte público e obra de prevenção antes da chuva."], ["Cobre agora", "Pergunte qual é o plano da sua cidade para a chuva."]],
      phrases: [["O planeta não espera", "O prazo é agora"], ["Não tem reposição", "Floresta derrubada não volta na segunda"]],
      compare: ["A mesma chuva, duas cidades", "Depois", "Decretar emergência e lamentar.", "Antes", "Limpar o canal e tirar gente da área de risco."],
    },
  },
  {
    id: "cupom", paletteId: "preco_hortela", typeSet: "preco_cupom", scenes: 0, cuts: ["mensagem"], own: true, word: "cupom",
    beats: [
      ["Dez por cento seu", "Use o código OI10 na primeira compra."],
      ["Copie e cole", "O código entra na última tela, antes de pagar."],
      ["Vale um mês", "Um uso por pessoa, em qualquer produto da loja."],
      ["Use o seu cupom", "Salve este post para achar o código depois."],
    ],
    phrases: [["Seu cupom chegou", "Código OI10 na primeira compra"], ["Tem desconto aqui", "Copie o código e use hoje"]],
    compare: ["O mesmo cupom, duas regras", "Letra miúda", "Consulte condições no site.", "Na cara", "10% na primeira compra, por 30 dias."],
    calm: {
      beats: [
        ["Uma dúvida por nossa conta", "Escreva a palavra DÚVIDA no direct e conte o que precisa."],
        ["Copie e cole", "Mande a mesma frase para a gente e já começamos por ela."],
        ["Vale perguntar", "Pergunta simples evita problema grande."],
        ["Mande a sua dúvida", "Salve este post para lembrar de perguntar."],
      ],
      phrases: [["Sua vez de perguntar", "Escreva DÚVIDA no direct"], ["Tem resposta aqui", "Mande a pergunta como ela vier"]],
      compare: ["A mesma pergunta, dois convites", "Frio", "Dúvidas, entre em contato.", "Perto", "Escreva DÚVIDA e conte com as suas palavras."],
    },
    cause: {
      beats: [["Uma assinatura conta", "Projeto de iniciativa popular precisa de muita gente. Começa em uma."], ["Leia antes", "Veja quem propôs, o que muda e para quem."], ["Passe adiante", "Leve a lista ao trabalho, à escola e ao culto."], ["Assine hoje", "Salve para mostrar a quem ainda não leu."]],
      phrases: [["Sua voz tem peso", "Assine e passe adiante"], ["Falta o seu nome", "Na lista e na reunião"]],
      compare: ["A mesma lista, dois convites", "Frio", "Assine a petição, link na bio.", "Perto", "Li, entendi e trouxe a caneta."],
    },
  },
  {
    id: "valor", paletteId: "preco_manga", typeSet: "preco_valor", scenes: 0, cuts: ["duvida"], own: true, word: "vale",
    beats: [
      ["O que tem no preço", "Material, tempo, teste e alguém que responde se algo der errado."],
      ["Barato que volta", "Comprar duas vezes o mesmo sai mais caro do que escolher uma vez bem."],
      ["Pergunte antes", "Quanto dura? Tem conserto? Quem atende depois?"],
      ["Compare com calma", "Salve as três perguntas para a próxima compra."],
    ],
    phrases: [["Custa isso por quê?", "A gente abre a conta"], ["Preço não é valor", "Pergunte quanto dura"]],
    compare: ["O mesmo produto, duas contas", "Pelo preço", "Este é mais barato, vou levar.", "Pelo uso", "Este dura três anos, compensa."],
    calm: {
      beats: [["O que você contrata", "Estudo, tempo, escuta e alguém que responde quando algo muda."], ["Pressa sai caro", "Resolver mal hoje costuma trazer o mesmo assunto de volta."], ["Pergunte antes", "Qual é a formação? Como funciona? Quem acompanha depois?"], ["Escolha com calma", "Salve as três perguntas para a primeira conversa."]],
      phrases: [["O que vem junto?", "A gente explica cada etapa"], ["Escolha com calma", "Pergunte como funciona"]],
      compare: ["A mesma escolha, dois critérios", "Pela pressa", "Vou no primeiro que aparecer.", "Pelas perguntas", "Vou em quem explicou como trabalha."],
    },
    cause: {
      beats: [["O pão paga imposto", "Quem ganha pouco gasta tudo em consumo e paga imposto em tudo."], ["A fortuna quase não", "Lucro alto e herança grande costumam pagar bem menos."], ["Dá para mudar", "Cobrar mais de quem tem mais alivia quem vive de salário."], ["Refaça essa conta", "Mande para quem acha que só rico paga imposto."]],
      phrases: [["Quem paga a conta?", "Imposto pesa mais em quem ganha menos"], ["Imposto justo", "Quem tem mais paga mais"]],
      compare: ["O mesmo país, dois bolsos", "No mercado", "O imposto já vem dentro do preço do arroz.", "No topo", "A fatia paga costuma ser menor."],
    },
  },
  {
    id: "volte", paletteId: "preco_laranja", typeSet: "preco_volte", scenes: 0, cuts: ["bico"], own: true, word: "volte",
    beats: [
      ["Cliente da casa ganha", "A cada cinco compras, a sexta tem R$ 30 de crédito."],
      ["Indique e ganhe", "Quem chega pelo seu nome ganha, e você também."],
      ["A gente lembra", "Do seu tamanho, do seu gosto e do seu aniversário."],
      ["Volte sempre", "Conte aqui o que você quer ver na próxima vez."],
    ],
    phrases: [["Obrigado por voltar", "Tem mimo para quem é da casa"], ["Traga um amigo", "Os dois ganham"]],
    compare: ["A mesma venda, dois finais", "Tchau", "Pagou, entregou, acabou.", "Até logo", "Mensagem na semana seguinte: deu certo?"],
    calm: {
      beats: [
        ["Quem volta continua", "A conversa segue de onde parou, sem recontar tudo."],
        ["Obrigado por indicar", "Quando alguém chega pelo seu nome, a confiança já veio junto."],
        ["A gente lembra", "Da sua história, do seu tempo e do que ficou combinado."],
        ["Volte sempre", "Conte aqui sobre o que você quer ler na próxima vez."],
      ],
      phrases: [["Obrigado por confiar", "Seguimos juntos"], ["Conte para um amigo", "Pode ser o que ele procura"]],
      compare: ["O mesmo encontro, dois finais", "Tchau", "Acabou a consulta, acabou a conversa.", "Até logo", "Mensagem na semana seguinte: como ficou?"],
    },
    cause: {
      beats: [["Uma reunião não basta", "O que muda as coisas é a segunda, a terceira e a décima."], ["Descanse também", "Luta longa precisa de revezamento."], ["Conte o que venceu", "A faixa pintada, a vaga aberta, a linha que voltou."], ["Até a próxima", "Diga aqui qual pauta não pode faltar."]],
      phrases: [["Seguimos juntos", "A próxima reunião já tem data"], ["Obrigado por vir", "A luta fica mais leve com você"]],
      compare: ["A mesma pauta, dois ritmos", "Um dia", "Fui ao ato e nunca mais voltei.", "Todo mês", "Vou às reuniões e levo mais um."],
    },
  },
];

/** Marca que segue nas fotos do modelo para a página trocar cifrão, porcentagem e cupom por desenhos neutros. */
export const NO_PRICE_MARK = "sem-preco";
/** Nichos que não anunciam preço nem desconto: os conselhos profissionais restringem. */
export const NO_PRICE = new Set(["advocacia", "psicologia", "nutricao", "contabilidade"]);

/** Capa de cada história em cada nicho: título e apoio. */
export const PRECO_COVERS: Record<string, Record<string, Pair>> = {
  liquida: {
    geral: ["Queima de estoque", "Até 40% OFF, só até sábado"], manifesto: ["Direito não é oferta", "Não se vende nem se troca"],
    creator: ["Pacote de posts", "20% OFF para fechar neste mês"], contabilidade: ["Organize suas contas", "Agenda aberta até sábado"],
    idiomas: ["Matrícula com desconto", "30% OFF até sábado"], estetica: ["Semana da pele", "Até 25% OFF, só até sábado"],
    psicologia: ["Agenda aberta", "Novos horários à noite"], nutricao: ["Coma sem culpa", "Agenda aberta até sábado"],
    arquitetura: ["Consultoria expressa", "Condição especial até sábado"], advocacia: ["Conheça seu direito", "Atendimento com hora marcada"],
    fitness: ["Plano de verão", "Matrícula grátis até sábado"], confeitaria: ["Festival de bolos", "Fatias a R$ 9,90 até sábado"],
    moda: ["Liquida geral", "Até 50% OFF, só até sábado"], pet: ["Banho em oferta", "20% OFF até sábado"],
    enem: ["Intensivo em oferta", "30% OFF até sábado"], exatas: ["Aulão com desconto", "Leve um amigo e pague metade"],
    concursos: ["Curso completo", "40% OFF até sábado"], reforco: ["Volta às aulas", "Matrícula com 20% OFF"], cursos: ["Turma com desconto", "Primeiro lote até sábado"],
  },
  chegada: {
    geral: ["Acabou de chegar", "Primeira leva, poucas unidades"], manifesto: ["Chegou a hora", "De ocupar o que é nosso"],
    creator: ["Novo pacote no ar", "Roteiro, gravação e legenda"], contabilidade: ["Novo prazo no ar", "Veja o que muda para você"],
    idiomas: ["Turma nova", "Conversação às terças"], estetica: ["Novo na clínica", "Limpeza com hidratação"],
    psicologia: ["Novo grupo aberto", "Encontros às quartas, à noite"], nutricao: ["Novo cardápio", "Receitas para a semana inteira"],
    arquitetura: ["Projeto novo", "Trinta metros bem usados"], advocacia: ["Mudou a lei", "Entenda em cinco páginas"],
    fitness: ["Aula nova", "Funcional às seis da manhã"], confeitaria: ["Saiu do forno", "Sabor novo na vitrine"],
    moda: ["Coleção nova", "Direto da caixa para a arara"], pet: ["Petisco novo", "Aprovado por quem entende"],
    enem: ["Turma nova", "Redação corrigida toda semana"], exatas: ["Aula nova no ar", "Função do começo ao fim"],
    concursos: ["Saiu o edital", "Veja por onde começar"], reforco: ["Turma da tarde", "Vagas para o fundamental"], cursos: ["Curso novo no ar", "Primeira aula liberada"],
  },
  combo: {
    geral: ["Leve três, pague duas", "Vale misturar cores"], manifesto: ["Juntos somos mais", "Traga alguém para a reunião"],
    creator: ["Foto mais vídeo", "Duas entregas, uma diária"], contabilidade: ["Conta e imposto juntos", "Um só lugar para resolver"],
    idiomas: ["Estude em dupla", "O segundo paga metade"], estetica: ["Rosto e colo", "Duas sessões em uma visita"],
    psicologia: ["Terapia de casal", "Um espaço para os dois"], nutricao: ["Prato em família", "Um plano para a casa toda"],
    arquitetura: ["Sala e cozinha", "Um projeto para os dois"], advocacia: ["Dúvida em família", "Tragam as perguntas juntos"],
    fitness: ["Treine em dupla", "O segundo paga metade"], confeitaria: ["Bolo mais docinhos", "O combo da festa"],
    moda: ["Look completo", "Três peças, preço de duas"], pet: ["Banho e tosa", "Juntos saem mais em conta"],
    enem: ["Redação mais questões", "Dois cursos, um preço"], exatas: ["Física mais matemática", "Duas aulas por semana"],
    concursos: ["Teoria mais questões", "Tudo no mesmo plano"], reforco: ["Irmãos juntos", "O segundo tem desconto"], cursos: ["Curso mais mentoria", "Aula gravada e encontro ao vivo"],
  },
  entrega: {
    geral: ["Frete grátis", "Pediu até as 14h, sai hoje"], manifesto: ["Entregador tem direito", "Rapidez não vale uma vida"],
    creator: ["Entrega em 48 horas", "Do roteiro ao post pronto"], contabilidade: ["Tudo on-line", "Sem pasta e sem fila"],
    idiomas: ["Aula em casa", "Por vídeo, ao vivo"], estetica: ["Kit em casa", "Frete grátis nesta semana"],
    psicologia: ["Sessão on-line", "Da sua casa, no seu tempo"], nutricao: ["Consulta on-line", "O plano chega no celular"],
    arquitetura: ["Projeto a distância", "Você mede, a gente desenha"], advocacia: ["Consulta on-line", "Documentos por link seguro"],
    fitness: ["Treino em casa", "Só precisa de um tapete"], confeitaria: ["Bolo em casa", "Pediu até as 14h, chega hoje"],
    moda: ["Prove em casa", "Frete grátis na primeira troca"], pet: ["Ração em casa", "Antes de o pote esvaziar"],
    enem: ["Correção em 48 horas", "Mande a foto da redação"], exatas: ["Dúvida resolvida", "Mande a foto da questão"],
    concursos: ["Material no celular", "Estude no caminho"], reforco: ["Aula em casa", "Professor vai até vocês"], cursos: ["Acesso imediato", "Pagou, já pode assistir"],
  },
  ultimas: {
    geral: ["Últimas unidades", "Sem reposição desta vez"], manifesto: ["O planeta não espera", "O prazo é agora"],
    creator: ["Últimas vagas", "Agenda do mês quase cheia"], contabilidade: ["Olha o prazo", "Declare antes da última semana"],
    idiomas: ["Últimas vagas", "Turma fecha com oito alunos"], estetica: ["Últimos horários", "Agenda do mês quase cheia"],
    psicologia: ["Últimos horários", "Para começar neste mês"], nutricao: ["Últimos horários", "Para começar neste mês"],
    arquitetura: ["Última vaga do mês", "Um projeto por vez"], advocacia: ["Olha o prazo", "Direito também tem data"],
    fitness: ["Últimas vagas", "Turma das sete quase cheia"], confeitaria: ["Últimas encomendas", "Para a ceia, só até quinta"],
    moda: ["Últimas peças", "Do P ao G, sem reposição"], pet: ["Últimos horários", "Banho antes do feriado"],
    enem: ["Últimas vagas", "Intensivo começa segunda"], exatas: ["Falta uma semana", "Revisão com prova antiga"],
    concursos: ["Inscrição até sexta", "Não deixe para o último dia"], reforco: ["Últimas vagas", "Recuperação começa segunda"], cursos: ["Lote um acabando", "Depois o preço sobe"],
  },
  cupom: {
    geral: ["Seu cupom chegou", "10% OFF na primeira compra"], manifesto: ["Sua voz tem peso", "Assine e passe adiante"],
    creator: ["Ganhe um roteiro", "Na primeira contratação"], contabilidade: ["Tire uma dúvida", "Escreva DÚVIDA no direct"],
    idiomas: ["Aula grátis", "Use o código OI10"], estetica: ["Ganhe um mimo", "Na primeira visita"],
    psicologia: ["Vale perguntar", "Escreva DÚVIDA no direct"], nutricao: ["Tire uma dúvida", "Escreva DÚVIDA no direct"],
    arquitetura: ["Ganhe a visita", "Ao fechar o projeto"], advocacia: ["Vale perguntar", "Escreva DÚVIDA no direct"],
    fitness: ["Aula grátis", "Venha experimentar na segunda"], confeitaria: ["Ganhe um docinho", "Na primeira encomenda"],
    moda: ["Cupom na sacola", "10% OFF na primeira compra"], pet: ["Mimo no banho", "Primeira visita ganha petisco"],
    enem: ["Redação grátis", "A primeira correção é nossa"], exatas: ["Aula grátis", "Use o código OI10"],
    concursos: ["Simulado grátis", "Baixe e faça no domingo"], reforco: ["Aula grátis", "Para conhecer a professora"], cursos: ["Cupom de estreia", "10% OFF no primeiro lote"],
  },
  valor: {
    geral: ["Custa isso por quê?", "A gente abre a conta"], manifesto: ["Quem paga a conta?", "Imposto pesa mais em quem ganha menos"],
    creator: ["Um post custa quanto?", "O que entra antes de gravar"], contabilidade: ["Lucro ou caixa?", "Dinheiro na conta engana"],
    idiomas: ["Fluente em um mês?", "O que cabe em trinta dias"], estetica: ["Creme caro funciona?", "Leia o rótulo, não a caixa"],
    psicologia: ["Terapia serve para mim?", "Perguntas para o primeiro encontro"], nutricao: ["Comer bem é caro?", "Compare a feira com o delivery"],
    arquitetura: ["Projeto é gasto?", "Refazer parede custa mais"], advocacia: ["Preciso de contrato?", "O que o papel evita"],
    fitness: ["Precisa de suplemento?", "Comece pelo que é de graça"], confeitaria: ["Bolo caro por quê?", "Manteiga, tempo e mão boa"],
    moda: ["Caro ou bem feito?", "Vire a peça do avesso"], pet: ["Ração boa rende?", "Compare pela porção do dia"],
    enem: ["Cursinho vale a pena?", "Depende do que falta em você"], exatas: ["Quanto é 20% de 80?", "A conta que a vitrine esconde"],
    concursos: ["Vale o investimento?", "Some tempo, material e prova"], reforco: ["Reforço resolve?", "Primeiro, descubra onde travou"], cursos: ["Seu curso vale quanto?", "Cobre pelo que a pessoa aprende"],
  },
  volte: {
    geral: ["Obrigado por voltar", "Tem mimo para quem é da casa"], manifesto: ["Seguimos juntos", "A próxima reunião já tem data"],
    creator: ["Cliente que volta", "Ganha prioridade na agenda"], contabilidade: ["Ano novo, conta nova", "Seguimos lado a lado"],
    idiomas: ["Continue falando", "Rematrícula com condição especial"], estetica: ["Volte para o retoque", "Marque com 30 dias"],
    psicologia: ["Retome quando puder", "A conversa continua de onde parou"], nutricao: ["Hora do retorno", "Vamos ajustar o plano juntos"],
    arquitetura: ["Um ano depois", "Voltamos para ver a casa viva"], advocacia: ["Obrigado pela confiança", "Seguimos à disposição"],
    fitness: ["Sentimos sua falta", "Volte na segunda, sem multa"], confeitaria: ["Mais um pedaço?", "Quinto bolo ganha docinhos"],
    moda: ["Cliente da casa", "Vê a coleção um dia antes"], pet: ["Volta, focinho", "Quinto banho por nossa conta"],
    enem: ["Traga um amigo", "Os dois ganham desconto"], exatas: ["Traga um amigo", "Estudar junto rende mais"],
    concursos: ["Tente de novo", "Aluno da casa paga metade"], reforco: ["Mais um ano juntos", "Rematrícula aberta"], cursos: ["Aluno da casa", "Tem condição na próxima turma"],
  },
};
