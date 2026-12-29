/**
 * Manifesto e causas: cada causa traz a própria sequência de textos, para o carrossel defender uma ideia só
 * do começo ao fim. Linha editorial do izibizi (decisão do Gutto, 29/12/2026): da esquerda à centro-esquerda,
 * por direitos e serviço público. Os textos defendem causas; não citam partido, candidato nem pessoa real,
 * e não trazem número nem acusação.
 */
type Cause = {
  id: string;
  tag: string;
  objects: string[];
  /** Cena de fundo da causa (`cena-manifesto-<n>`): 1 punhos, 2 bandeiras, 3 prédios, 4 trigal, 5 ônibus à noite. */
  scene: number;
  cover: [title: string, support: string];
  steps: Array<[title: string, body: string, tip: string]>;
  compare: [title: string, wrongLabel: string, wrong: string, rightLabel: string, right: string, note: string];
  list: [title: string, items: string[], note: string];
  quotes: Array<[quote: string, support: string]>;
  image: [title: string, caption: string];
  cta: [title: string, body: string, button: string];
};

export const CAUSES: readonly Cause[] = [
  {
    id: "trabalho", tag: "Pelo fim da escala 6x1", objects: ["punho", "marmita", "corrente"], scene: 5,
    cover: ["Viver não cabe na folga", "Um dia por semana não dá conta de casa, filho, estudo e descanso."],
    steps: [
      ["Folga não é favor", "Descanso é parte do trabalho. Sem ele, o corpo paga a conta que a empresa não vê.", "Descanso é direito"],
      ["Tempo também é salário", "Jornada menor sem corte no salário devolve horas de vida a quem trabalha.", "Sem perder salário"],
      ["Junto a gente muda", "Converse com a equipe, procure o sindicato e leve a pauta para fora da loja.", "Ninguém muda só"],
    ],
    compare: ["De que lado você está?", "Lucro", "Quem quer crescer trabalha todo dia e não reclama.", "Vida", "Quem trabalha também precisa dormir, estudar e ver a família.", "Vida além do trabalho"],
    list: ["A nossa pauta", ["Fim da escala 6x1", "Jornada menor, mesmo salário", "Escala avisada com antecedência", "Descanso de verdade"], "Leve para o seu trabalho"],
    quotes: [["Ninguém nasceu para bater ponto", "Vida além do trabalho"], ["Domingo é de quem trabalha", "Pelo fim da 6x1"]],
    image: ["Quem abre a cidade", "Sai antes do sol e volta depois dele"],
    cta: ["Bora virar essa escala", "Mande este post para quem trabalha com você.", "Compartilhe a pauta"],
  },
  {
    id: "moradia", tag: "Moradia é direito", objects: ["casa", "punho", "megafone"], scene: 3,
    cover: ["Casa não é luxo", "Morar com dignidade vem antes do lucro sobre a terra."],
    steps: [
      ["Aluguel não é destino", "Quando a casa leva quase todo o salário, sobra pouco para comida, remédio e futuro.", "Moradia popular já"],
      ["Prédio vazio, gente na rua", "Imóvel parado pode cumprir função social e virar moradia perto do trabalho.", "Função social"],
      ["Bairro se faz junto", "Luz, água, creche e ônibus fazem parte da casa tanto quanto a parede.", "Cidade para todos"],
    ],
    compare: ["Para quem é a cidade?", "Vitrine", "Prédio fechado esperando o preço subir.", "Moradia", "Porta aberta, conta que cabe e escola na esquina.", "Cidade para morar"],
    list: ["O que uma casa precisa ter", ["Aluguel que cabe no salário", "Água, luz e esgoto", "Ônibus perto", "Creche e posto no bairro"], "Casa é o começo"],
    quotes: [["Gente antes de vitrine", "Moradia é direito"], ["Quem constrói também quer morar", "Casa para quem trabalha"]],
    image: ["O bairro é nosso", "Cada janela é uma história"],
    cta: ["Morar é direito", "Procure o movimento por moradia do seu bairro.", "Conheça e participe"],
  },
  {
    id: "saude", tag: "Saúde é de todos", objects: ["coracao", "punho", "megafone"], scene: 1,
    cover: ["Defenda o SUS", "Quem cuida de todo mundo também precisa de cuidado."],
    steps: [
      ["Ele está onde você não vê", "Vacina, vigilância da comida, ambulância e transplante também são SUS.", "Está em todo lugar"],
      ["Fila se resolve com gente", "Posto cheio pede mais equipe, estrutura e verba, não catraca.", "Mais investimento"],
      ["Saúde não é mercadoria", "Dor não pode esperar o cartão passar. Cuidado é direito de quem precisa.", "Público e para todos"],
    ],
    compare: ["Cuidado ou negócio?", "Negócio", "Quem pode paga, quem não pode espera.", "Direito", "Quem precisa é atendido, com qualidade e perto de casa.", "Público e de qualidade"],
    list: ["Como defender o SUS", ["Use o posto do seu bairro", "Vá ao conselho de saúde", "Mantenha a vacina em dia", "Cobre verba e equipe"], "Salve e cobre"],
    quotes: [["Vida não tem preço", "Viva o SUS"], ["Cuidar é um ato coletivo", "Saúde para todos"]],
    image: ["Porta aberta", "Todo bairro merece um posto que funciona"],
    cta: ["O SUS é nosso", "Conte nos comentários quando ele cuidou de você.", "Conte a sua história"],
  },
  {
    id: "comida", tag: "Comida de verdade", objects: ["trigo", "marmita", "maca"], scene: 4,
    cover: ["Quem planta alimenta", "Comida no prato começa com terra na mão de quem trabalha nela."],
    steps: [
      ["Fome não é azar", "É escolha política. Onde há apoio a quem planta, há comida perto e barata.", "Fome tem solução"],
      ["Compre de quem cultiva", "Feira e cooperativa encurtam o caminho e deixam o dinheiro na região.", "Vá à feira"],
      ["Merenda é política", "Comida boa na escola garante refeição, aprendizado e renda no campo.", "Merenda de verdade"],
    ],
    compare: ["O que vai no prato?", "Pressa", "Pacote barato, corpo cansado e campo vazio.", "Raiz", "Feijão da região, preço justo e gente no campo.", "Comida de verdade"],
    list: ["Comida é direito", ["Apoio a quem planta", "Feira em todo bairro", "Merenda da região", "Cozinha solidária"], "Passe na feira"],
    quotes: [["Quem tem fome tem pressa", "Comida é direito"], ["Terra é para quem planta", "Do campo para a mesa"]],
    image: ["Da terra para a mesa", "O caminho curto alimenta melhor"],
    cta: ["Prato cheio é luta", "Ajude a cozinha solidária mais perto de você.", "Quero ajudar"],
  },
  {
    id: "clima", tag: "Justiça climática", objects: ["vaso", "tocha", "trigo"], scene: 4,
    cover: ["Não existe lucro em terra morta", "O calor chega primeiro em quem tem menos sombra."],
    steps: [
      ["O calor escolhe endereço", "Bairro sem árvore e sem esgoto sofre antes e se recupera depois.", "Justiça climática"],
      ["Floresta em pé é futuro", "Quem vive da mata sabe cuidar dela. Território protegido protege todo mundo.", "Proteja quem protege"],
      ["Cobre de quem decide", "Trocar o canudo ajuda. Mudar a regra muda o rio inteiro.", "Pense grande"],
    ],
    compare: ["Quem paga essa conta?", "Hoje", "Derruba, vende e deixa o estrago para o vizinho.", "Amanhã", "Planta, cuida e divide a sombra.", "O clima é de todos"],
    list: ["Cidade que respira", ["Árvore em rua de periferia", "Rio limpo e margem livre", "Transporte sem fumaça", "Plano para a chuva forte"], "Leve à prefeitura"],
    quotes: [["Sem mata não tem mesa", "Floresta em pé"], ["O planeta não é estoque", "Justiça climática"]],
    image: ["Ainda dá tempo", "Sombra é obra pública"],
    cta: ["Plante essa briga", "Marque quem precisa ouvir isto hoje.", "Espalhe a semente"],
  },
  {
    id: "transporte", tag: "Transporte público", objects: ["onibus", "megafone", "punho"], scene: 5,
    cover: ["A cidade é de quem anda nela", "Ônibus bom e barato é acesso a tudo o que a cidade tem."],
    steps: [
      ["Catraca separa", "Quando a passagem pesa, a cidade encolhe para quem mora longe.", "Tarifa zero"],
      ["Esperar também cansa", "Mais linhas e horários devolvem sono, estudo e tempo com a família.", "Mais ônibus na rua"],
      ["Longe não pode ser castigo", "Quem mora na ponta precisa chegar com segurança, de dia e de noite.", "Direito de ir e vir"],
    ],
    compare: ["Quem tem direito à cidade?", "Catraca", "Passa quem pode pagar todo dia.", "Caminho", "Todo mundo chega ao trabalho, à escola e ao parque.", "Cidade sem catraca"],
    list: ["Ônibus que respeita", ["Passagem que cabe no bolso", "Horário cumprido", "Ponto com luz e abrigo", "Linha de madrugada"], "Cobre da prefeitura"],
    quotes: [["Cidade sem catraca", "Tarifa zero"], ["Meu bairro também é centro", "Transporte para todos"]],
    image: ["Primeira viagem", "A cidade acorda dentro do ônibus"],
    cta: ["Suba nessa ideia", "Conte qual linha mais faz falta no seu bairro.", "Diga a sua linha"],
  },
  {
    id: "educacao", tag: "Escola pública", objects: ["livro", "lapis", "tocha"], scene: 2,
    cover: ["Livro aberto, povo de pé", "Escola pública forte muda a vida de uma rua inteira."],
    steps: [
      ["Escola é investimento", "Sala boa, merenda e biblioteca valem mais do que discurso em época de eleição.", "Verba para a escola"],
      ["Valorize quem ensina", "Professor respeitado, com salário e tempo para preparar aula, ensina melhor.", "Professor importa"],
      ["Universidade é lugar nosso", "Cota, bolsa e moradia estudantil abrem a porta e ajudam a ficar.", "Entrar e permanecer"],
    ],
    compare: ["Que escola a gente quer?", "Quartel", "Silêncio, medo e resposta decorada.", "Escola", "Pergunta, livro, quadra e liberdade para pensar.", "Pensar é liberdade"],
    list: ["Escola que a gente defende", ["Biblioteca aberta", "Professor valorizado", "Merenda boa", "Creche para quem precisa"], "Participe do conselho"],
    quotes: [["Quem lê não abaixa a cabeça", "Educação pública"], ["Lápis também é ferramenta de luta", "Escola para todos"]],
    image: ["A aula continua", "Aprender é um direito que não vence"],
    cta: ["Defenda a sua escola", "Marque um professor que abriu um caminho para você.", "Marque aqui"],
  },
  {
    id: "mulheres", tag: "Vivas e livres", objects: ["rosa", "megafone", "punho"], scene: 1,
    cover: ["Nenhuma a menos", "A gente quer viver sem medo, em casa, na rua e no trabalho."],
    steps: [
      ["Acredite nela", "Escutar sem julgar pode ser a primeira porta de saída. O Ligue 180 orienta.", "Ligue 180"],
      ["Cuidado é trabalho", "Casa, filho e doente dão trabalho. Quem cuida precisa de tempo, renda e divisão.", "Divida o cuidado"],
      ["Salário igual já", "Mesma função pede o mesmo salário. O resto é desculpa.", "Mesmo trabalho"],
    ],
    compare: ["O que muda a vida dela?", "Silêncio", "Em briga de casal ninguém mete a colher.", "Rede", "Se você ouviu, ajude a pedir socorro.", "Ligue 180"],
    list: ["Pela vida das mulheres", ["Rua com luz", "Creche em tempo integral", "Salário igual", "Rede de acolhimento"], "Salve o 180"],
    quotes: [["Meu corpo não é debate", "Livres e vivas"], ["Juntas a gente não cala", "Nenhuma a menos"]],
    image: ["Uma puxa a outra", "Rede é o que segura"],
    cta: ["Caminhe com a gente", "Envie para uma mulher que precisa saber disso.", "Envie para ela"],
  },
  {
    id: "antirracismo", tag: "Vidas negras importam", objects: ["punho", "bandeira", "livro"], scene: 1,
    cover: ["Racismo não é opinião", "É crime, é estrutura e se combate todos os dias."],
    steps: [
      ["Comece por ouvir", "Quem vive o racismo sabe dizer onde ele aparece. Escute antes de explicar.", "Escute mais"],
      ["Piada também machuca", "Interrompa na hora. O silêncio de quem está perto protege quem agride.", "Não deixe passar"],
      ["Abra espaço de verdade", "Contrate, promova, compre e leia pessoas negras o ano inteiro.", "O ano inteiro"],
    ],
    compare: ["Não basta dizer que não é", "Discurso", "Eu não vejo cor, trato todo mundo igual.", "Prática", "Vejo a desigualdade e ajo para mudar.", "Seja antirracista"],
    list: ["Antirracismo na prática", ["Leia autoras negras", "Denuncie, não normalize", "Defenda as cotas", "Reveja quem decide"], "Comece hoje"],
    quotes: [["Enquanto houver racismo não há paz", "Vidas negras importam"], ["Quilombo também é futuro", "Memória e luta"]],
    image: ["De cabeça erguida", "A história também é nossa"],
    cta: ["Seja antirracista", "Conte uma leitura que mudou o seu olhar.", "Deixe a sua dica"],
  },
  {
    id: "democracia", tag: "Democracia todo dia", objects: ["megafone", "bandeira", "punho"], scene: 2,
    cover: ["Ditadura nunca mais", "Memória é o que impede a história de se repetir."],
    steps: [
      ["Voto é só o começo", "Depois da eleição, acompanhe, cobre e vá às reuniões abertas da sua cidade.", "Fiscalize sempre"],
      ["Cheque antes de mandar", "Mentira corre porque alguém repassa. Pare um minuto e procure a fonte.", "Procure a fonte"],
      ["Rua é lugar de voz", "Protestar é direito. Vá em grupo, combine um ponto de encontro e leve água.", "Vá em grupo"],
    ],
    compare: ["Ordem para quem?", "Medo", "Cala a boca que alguém resolve por você.", "Voz", "Gente reunida decide melhor do que gente calada.", "Democracia todo dia"],
    list: ["Democracia se pratica", ["Vá à assembleia do bairro", "Participe do conselho", "Cheque antes de repassar", "Cobre quem foi eleito"], "Participe"],
    quotes: [["Sem medo de falar", "Democracia sempre"], ["O povo não é plateia", "Participe"]],
    image: ["A praça é do povo", "Todo mundo cabe na conversa"],
    cta: ["A gente decide junto", "Chame alguém para a próxima reunião do bairro.", "Convide alguém"],
  },
  {
    id: "organizar", tag: "Organizar a luta", objects: ["megafone", "punho", "bandeira"], scene: 1,
    cover: ["Sozinho cansa, junto muda", "Um roteiro curto para tirar a pauta do grupo e levar para a rua."],
    steps: [
      ["Escolha uma pauta", "Uma causa clara reúne mais gente do que dez reclamações.", "Uma de cada vez"],
      ["Chame pelo nome", "Convite pessoal funciona melhor do que aviso no grupo.", "Fale com três"],
      ["Divida as tarefas", "Quem escreve, quem liga, quem leva o som. Todo mundo tem um papel.", "Anote quem faz"],
    ],
    compare: ["Como a mudança acontece?", "Sozinho", "Reclamo em casa e nada sai do lugar.", "Junto", "Reunimos dez, depois vinte, e o assunto vira pauta.", "Junto muda"],
    list: ["Leve para o ato", ["Água e protetor", "Cartaz com letra grande", "Telefone de um amigo", "Documento no bolso"], "Vá em grupo"],
    quotes: [["Ninguém solta a mão de ninguém", "Junto a gente pode"], ["Quem se junta não se cala", "Organize-se"]],
    image: ["Gente faz diferença", "Toda mudança começou numa conversa"],
    cta: ["Vem com a gente", "Escreva a cidade e a causa que te move.", "Quero participar"],
  },
];

const of = (id: string) => CAUSES.find(c => c.id === id)!;
const MIX = ["trabalho", "saude", "moradia", "democracia"].map(of);

/** Os textos do nicho "Manifesto e causas" quando o modelo não pede uma causa só. */
export const MANIFESTO_TEXTS = {
  objects: ["megafone", "punho", "marmita", "bandeira"],
  covers: MIX.map(c => c.cover),
  steps: [...of("organizar").steps, of("democracia").steps[0]!],
  compares: [of("organizar").compare, of("trabalho").compare],
  lists: [of("organizar").list, of("democracia").list],
  quotes: [of("organizar").quotes[1]!, of("democracia").quotes[1]!, of("saude").quotes[0]!],
  images: [of("organizar").image, of("democracia").image],
  ctas: [of("organizar").cta, of("democracia").cta],
};

/** O nicho com os textos e os objetos de uma causa só. */
export function causeTexts(id: string) {
  const c = CAUSES.find(x => x.id === id);
  if (!c) return null;
  return { scene: c.scene, tag: c.tag, objects: c.objects, covers: [c.cover], steps: c.steps, compares: [c.compare], lists: [c.list], quotes: c.quotes, images: [c.image], ctas: [c.cta] };
}

/** Linha editorial para o que a IA escreve sobre política e causas. */
export const MANIFESTO_VOICE = "Quando o assunto for política, causa social ou manifesto: escreva da esquerda à centro-esquerda, em defesa de direitos, serviço público, trabalho digno, igualdade e democracia. Defenda causas e propostas; não cite partido, candidato nem pessoa real, não acuse ninguém, não invente dado e não ofenda grupo nenhum. Se pedirem o ponto de vista da direita, escreva sobre o tema pela linha do izibizi.";
