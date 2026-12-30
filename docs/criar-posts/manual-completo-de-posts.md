# Manual completo: como criar posts editáveis no nível do izibizi

Para agentes de IA e para quem os orienta. Vai do conceito à revisão, com o código.

**Os arquivos deste pacote**

| Arquivo | Para que serve |
|---|---|
| `manual-completo-de-posts.md` | este manual. Leia primeiro, inteiro |
| `antes-e-depois.webp` | uma entrega real refeita |
| `editor-exemplo/` | um editor pequeno e funcionando, sem dependências. Abra `index.html` no navegador. É a prova em código do que o manual descreve |
| `exemplo-izibizi-layout.ts.txt` | um desenho de página escrito com as peças reais do izibizi, para quem trabalha no repositório |
| `social-media-e-design.md` | função do post, formatos, texto, direitos de imagem, lista de crítica |
| `como-criar-posts-para-qualquer-nicho.md` | o kit de textos por profissão |

**Qual caminho seguir**

- Trabalha no repositório do izibizi: leia tudo e siga a parte 7.
- Vai criar posts em HTML ou em outro produto: parta do código de `editor-exemplo/` e siga as partes 1 a 6.
- Só gera imagem: siga as partes 1, 2 e 6, crie a cena sem texto nenhum e escreva o texto por cima em outra ferramenta. Uma imagem única não é um post editável.

---

## Comece por aqui: sete entregas reais e o que faltou nelas

Estes casos são entregas de outros agentes no izibizi, avaliadas página por página. O código funcionava. O que faltou foi **ideia** e **composição**. Se a sua entrega se parece com alguma delas, volte para a ideia, não para o ajuste fino.

### O defeito que causa os outros

Todas seguiram a mesma ordem: escolher um estilo, montar cinco páginas padrão (capa, frase, lista de dois itens, comparação e pergunta) e encaixar nelas frases e fotos do nicho. Por isso o estilo muda e o post é sempre o mesmo. A ordem certa é a contrária: **primeiro a história, depois as páginas que ela pede.**

### Antes e depois

![Antes e depois](antes-e-depois.webp)

O assunto e a paleta são os mesmos. O que mudou:

| Antes | Depois |
|---|---|
| Cinco assuntos: termos jurídicos, dúvida, via do contrato, acordo, contato | Um só: o acordo que ficou na voz |
| Homem de chapéu, cabeça de esfera, mão assinando, juiz | Um telefone, que sai do gancho e volta |
| "Dúvida não é detalhe. Pergunte sempre" | "Eu não falei isso" |
| Amarelo é enfeite | Amarelo é o que foi só falado. Azul é o que ficou escrito |
| Metade de baixo vazia em três páginas | Objeto ou mensagem ocupa a página até o pé |
| Mesma frase duas vezes na página 3 | Cada frase faz a história andar |

A melhor frase já existia: "Ficou tudo combinado no telefone". Estava em letra pequena, numa coluna da página 4. **Antes de criar do zero, procure no texto a frase que já é uma cena e promova essa frase a capa.** O post refeito está em `editor-exemplo/telefone.html`, todo editável, e o código em `post-telefone.js`.

### Caso a caso

**Caderninho (nutrição)**
- A foto contradiz a frase: "Qual fruta não falta na sua casa?" aparece com uma mulher comendo torta de creme. "Deixe a água à vista" aparece com melancia e nenhuma água.
- A mesma dupla aparece nas páginas 1 e 4, e a mesma mulher nas páginas 2 e 5.
- "Aprenda a perceber" e "Lembre disso hoje" não dizem nada.
- *Outra ideia:* "Vontade tem nome. Fome aceita arroz e feijão." Protagonista: o pirulito inteiro, que depois aparece quebrado (`naturezas/doce` e `doce-fim`), contra a marmita (`objetos/marmita`).

**Pregão (nutrição)**
- Usa as três fotos do Caderninho e repete frases dele. Trocar fonte e fundo não faz um pacote novo.
- A moldura com alças imita uma seleção de editor e não tem relação com comida.
- Na página 4, dois bilhetes pequenos no alto e mais da metade da página vazia.
- "Menos desperdício" está numa lista de passos, mas não é um passo.
- *Outra ideia:* a lista de compras é a página. Itens enormes, e os que já estão na geladeira aparecem riscados. No fim sobram dois.

**Quintal (saúde emocional)**
- Duas fotos não mostram nada: um borrão cinza na página 2 e um degradê na página 4. Foto que precisa de explicação sai.
- "Leia de novo" manda reler uma frase em vez de completá-la.
- As páginas 2, 4 e 5 têm um bloco vazio grande que não destaca nada.
- *Outra ideia:* "Eu dou conta" com uma vela acesa. A cada página a frase se repete e a vela diminui, até o toco (`naturezas/vela` e `vela-fim`).

**Frequência (criação de conteúdo)**
- Raio, estrela e onda de som preenchem o vazio. Tire os três e a página não perde sentido.
- O pintor da página 5 é escuro sobre fundo escuro e some.
- O homem com adesivos no rosto não prova "Constância é um jeito de carinho".
- *Outra ideia:* a tipografia é a cena. A capa mostra a abertura chata em letra gigante, "Oi, gente, hoje eu vim falar sobre", toda riscada. Sobra "Minha mesa estava assim há dez minutos", que já estava na página 4.

**Corte (estética)**
- Uma nobre de gola alta para falar de protetor solar poderia ter graça, mas o texto não percebe que ela está ali.
- Círculo, barra e bloco azul não têm função e mudam de lugar sem motivo.
- A lista ocupa o terço de cima. O resto está vazio.
- *Outra ideia:* assumir a personagem. "Ela nunca tomou sol sem proteção": a gola, o leque e a sombra viram a rotina de hoje, item por item.

**Crônica (direito)**: é o caso do antes e depois.
- A faixa "Glossário para salvar" passa por cima do corpo do homem.
- O manto do juiz, escuro, se perde no azul.

**Extras (listas e peças soltas)**
- "Um corte limpo vale mais" com uma pilha de livros: nem o assunto nem o objeto falam de corte.
- "Roteiro de resposta rápida" tem quatro itens pequenos e espaços que parecem falha. Em lista, o item é o conteúdo: letra de 44 a 52 px, ocupando a página.
- "Menos ruído." com a etiqueta "NOTA" sozinha embaixo: sobrou uma peça do modelo sem texto.
- Faixa amarela em linhas alternadas diz que duas valem mais. Se não valem, tire.

### Pessoa cortada em linha reta

Aparece em quase todas. As fotos `dupla-bolo`, `mordida`, `melancia` e `adesivos` já vêm cortadas na lateral e na base. Soltas no meio da página, mostram o corte. O contorno branco ou neon chama mais atenção para ele.

- Encoste o lado cortado na borda da página e a base no pé dela, ou esconda a base atrás de um bloco que já exista na composição.
- `lib/social/cutouts.ts` tem a lista (`CUT_AT_SIDE`). `wholeCutSrc(c)` devolve um recorte inteiro no lugar.
- Se a pessoa só enfeita, tire. Um objeto que conta a história vale mais que um rosto expressivo.

### As duas portas: só siga com todas as respostas "sim"

**Porta 1, antes do código (ideia)**
1. A história cabe em uma frase com começo, virada e fim?
2. Existe um protagonista, e ele termina diferente de como começou?
3. Troque a foto por outra qualquer do nicho. A frase perde sentido?
4. Cada frase só funciona neste post? "Pergunte sempre" cabe em qualquer um, então sai.
5. Alguma frase é algo que o público diria ou ouviria de verdade?

**Porta 2, depois de gerar as imagens (visual)**
1. Cubra os textos. Ainda dá para saber do que o post fala?
2. O conteúdo ocupa a página? Vazio com mais de um terço da altura só fica se destacar algo.
3. O apoio tem de 38 a 48 px e se lê com a página a 25% do tamanho?
4. Todo enfeite faz falta? Tire um por um. Se nada mudou, ele não volta.
5. Cada pessoa, foto e frase aparece uma vez só, fora o protagonista?
6. Ponha as páginas ao lado do último pacote. Tirando cor e fonte, os desenhos são outros?

---

## 0. As dez regras que mais mudam o resultado

1. **Ideia antes de desenho.** Uma frase com tensão e uma cena que prova a frase. Sem cena, troque a frase.
2. **Um protagonista que muda de estado.** O mesmo objeto atravessa as páginas e termina diferente de como começou.
3. **O post é dado, não imagem.** Uma lista de peças em JSON. A tela e o PNG são desenhados a partir dela.
4. **Cada texto é uma peça de texto.** Nunca texto dentro da imagem. Título de três linhas são três peças ligadas pelo mesmo papel.
5. **Toda peça tem papel.** `titulo`, `texto`, `foto`, `enfeite`. É o papel que permite trocar nicho, desenho e formato sem perder o que a pessoa editou.
6. **Meça antes de posicionar.** Largura e altura saem da fonte real, nunca de "uns 20 caracteres por linha".
7. **O texto vem primeiro e a imagem ocupa o que sobrar.** Nunca o contrário.
8. **Cor é função, não valor.** "Legível", "vivo", "fundo". O programa resolve o hexadecimal e garante contraste de 4,5.
9. **Um destaque por página e margem larga.** Cerca de 112 a 120 px em 1080.
10. **Olhe a imagem.** Gere cada página, veja, corrija e gere de novo. Código que compila não é post pronto.

---

## 1. O processo, na ordem

1. **Entenda o pedido.** Público, função (atrair, conectar ou vender), formato, marca. Suponha o que não muda o rumo e diga o que supôs.
2. **Analise cada referência** em quatro linhas: o que ela faz, por que funciona, o que aproveitar, o que falta na ferramenta para chegar lá.
3. **Escreva três ideias** e fique com a de melhor cena.
4. **Faça o roteiro** página a página: texto, cena e estado do protagonista.
5. **Liste os recursos que faltam** e crie-os antes do layout: o objeto, a máscara, o tratamento de foto. É aqui que muita gente desiste e troca a ideia por um retângulo com texto.
6. **Escolha a direção:** duas fontes, uma paleta, a regra da cor, o tratamento da imagem.
7. **Programe os desenhos de página** como funções puras.
8. **Gere todas as páginas e olhe.** Corrija. Repita até passar na parte 6.
9. **Troque o nicho, o formato e a paleta** e olhe de novo.
10. **Edite como uma pessoa editaria:** escreva um título longo, arraste, troque a foto, desfaça, baixe o PNG e abra o arquivo baixado.

### Como sai uma ideia

| Passo | Exemplo do pacote |
|---|---|
| Tensão que o público vive | Cresceu, mas qualquer semana fraca preocupa |
| Objeto que é essa tensão | castelo de cartas: alto e sem base |
| Mudança de estado | de pé, torto, no chão, só a base, de pé de novo |
| Função da cor | o vermelho só existe nas cartas e na palavra que importa; quando tudo cai, a página fica escura |
| Teste da troca | com outra foto a frase perde sentido? Se não, a ideia está fraca |

### O roteiro vira dados

```js
["capa",  { titulo: "Cresceu rápido demais", texto: "Agora qualquer semana fraca preocupa." }],
["torto", { titulo: "Toda semana, uma carta nova", texto: "Mais um canal, mais um formato, mais uma promessa. Nada embaixo segurando." }],
["queda", { titulo: "Bastou um sopro", texto: "Duas semanas sem postar e ninguém lembrava o que você fazia." }],
```

Outro nicho usa a mesma história com outra situação. Em confeitaria, a capa vira "Agenda cheia também desmorona". Trocar só a cor não é adaptar.

**Tamanho dos textos:** capa até 40 letras; título interno até 28; apoio até 90; item de lista até 35; botão até 20 e no máximo 30. Ideal de até 45 palavras por página. Acima de 52, divida em duas.

---

## 2. Regras visuais, com números

Medidas para arte de 1080 px de largura.

### Espaço

| O quê | Retrato 1080×1350 | Quadrado 1080×1080 | Story 1080×1920 |
|---|---|---|---|
| Margem lateral | 112 a 120 | 112 | 112 |
| Começo do conteúdo | 110 a 180 | 90 | 270 a 300 |
| Fim do conteúdo | 90 a 120 do pé | 84 do pé | 310 a 330 do pé |

- Só a palavra gigante, uma foto ou um objeto podem passar da margem, por decisão.
- Cor, foto e objeto podem ocupar a faixa do topo e do pé do story. Texto não: a interface do Instagram cobre.
- Fundo que sangra vai até a borda de verdade. Nada parado a 10 px dela.
- Intervalos: 26 a 44 px dentro do título, 44 a 64 entre título e apoio, 56 ou mais entre blocos. Use os mesmos em todas as páginas.

### Letra

- **Duas famílias** com contraste claro: uma de cartaz e uma de leitura. Uma terceira só como acento.
- **A fonte vem do tema.** No exemplo, a Bodoni lembra naipe de baralho. Inter, Poppins e Montserrat em tudo deixam a peça sem voz.
- **Título** de 100 a 180 px. **Palavra gigante** até encher a largura. **Apoio** de 38 a 48. **Mínimo** de 28 a 30, incluindo o @ e a numeração.
- **Contraste dentro da frase:** o começo pequeno e fino, uma palavra enorme. Escolha a palavra que carrega o sentido: longa, perto do fim, nunca artigo ou preposição.
- **Entrelinha:** 1 a 1,1 em título grande, 1,3 a 1,4 em texto. **Entreletra:** de −0,02 a −0,05 em corpo grande, perto de zero em texto.
- **Quebra:** nunca termine linha em "de", "a", "que", "sem". Nunca deixe palavra sozinha no fim. "R$ 40" não se separa.
- No quadrado a letra não pode encolher na mesma proporção da página, senão some no celular.

### Cor

- Três cores com trabalho: fundo, tinta e destaque. Uma quarta só com motivo.
- O destaque aparece em um lugar por página, na palavra ou no objeto que importa.
- Tire a paleta do objeto ou da foto. É o que faz a peça parecer uma coisa só.
- Contraste de 4,5 em todo texto. Aceite 3 só em letreiro desenhado muito grande.
- Texto sobre foto pede um véu da cor do fundo por baixo ou um pedaço calmo da foto.

### Imagem e profundidade

- **Recorte vale mais que foto em retângulo.** Pessoa ou objeto solto entra na composição.
- **Cobrir de propósito:** o objeto passa na frente do pé da palavra, entre 10% e 16% da altura dela. A palavra continua legível e a página ganha profundidade.
- **Corte com sentido:** no exemplo, a lista "O que segura em pé" mostra só a fileira de baixo do castelo.
- Rosto livre de texto. Meça olhos, boca e queixo se algo for desenhado sobre o retrato.
- Sombra só onde há objeto com volume, e com a luz sempre do mesmo lado.
- Foto de pele, comida ou produto não recebe duas cores fortes. Para unificar, use um tom só, leve.

### O que deixa a peça com cara de amador

Estrela, rabisco, bolha e papel rasgado sem função. Adesivo com contorno branco. Cartão arredondado atrás de todo texto. Degradê roxo. Tudo centralizado em todas as páginas. Ícone genérico no lugar de cena. A mesma composição seis vezes com outra cor. Três destaques disputando a página.

**Variedade é composição.** Em seis páginas, use pelo menos quatro desenhos diferentes, ligados por fonte, cor e protagonista.

---

## 3. Como o post é montado por dentro

```
conteúdo  →  desenho da página  →  peças  →  tela, miniatura e PNG
(textos)     (função pura)         (JSON)     (uma função só)
                                     ↑
                                   a pessoa edita aqui
```

### 3.1 O dado

```js
{
  formato: "retrato", paleta: "baralho", arroba: "@seuperfil",
  paginas: [{
    id: "p1", layout: "capa",
    conteudo: { titulo: "Cresceu rápido demais", texto: "Agora qualquer…" },   // o que se diz
    fundo: "papel",
    elementos: [                                                               // o que se vê, de trás para a frente
      { id: "p1/titulo.texto..0", tipo: "texto",  papel: "titulo", parte: 0, x, y, w, h, giro: 0,
        texto: "Cresceu rápido", fonte: "cartaz", peso: 500, italico: true, tamanho: 122, cor: "legivel" },
      { id: "p1/titulo.texto..1", tipo: "texto",  papel: "titulo", parte: 1, texto: "demais", cor: "vivo", … },
      { id: "p1/foto.imagem.cartas.0", tipo: "imagem", papel: "foto", src: "cartas", cobre: "titulo", … },
    ],
    apagados: []                                                               // peças do desenho que a pessoa tirou
  }]
}
```

**São três camadas separadas de propósito:**

| Camada | Guarda | Muda quando |
|---|---|---|
| Conteúdo | o texto por papel | troca o nicho ou a pessoa escreve |
| Composição | o desenho e as peças | troca o layout ou o formato |
| Estilo | paleta, fontes, tratamento | troca a marca ou a pessoa pinta |

Se o texto só existir dentro das peças, trocar de layout perde o texto. Se a cor for um hexadecimal na peça, trocar a paleta não faz nada.

### 3.2 Cor por função

```js
cor("legivel", paleta, corAtras)  // tinta, papel, branco ou preto: o que se lê melhor ali
cor("vivo",    paleta, corAtras)  // o destaque, se tiver contraste de 4,5; senão, a legível
```

`corAtras` é a última forma opaca embaixo do centro da peça, ou o fundo da página. Por isso o mesmo título fica claro na página escura sem nenhuma regra especial.

### 3.3 Medir a letra

```js
largura(texto, estilo)  // em corpos: 3.2 significa 3,2 vezes o tamanho da letra
metrica(estilo)         // sobe, desce, cap (maiúscula), rabo (g, p, q)
```

- Tamanho de uma linha que enche a largura: `min(máximo, (w × 0,985) / largura)`.
- **Posicione pela tinta, não pela caixa.** A caixa do CSS tem um vazio em cima que muda de fonte para fonte. Para o alto da maiúscula cair em `topo`: `y = topo − (sobe − cap) × tamanho`. Sem essa conta, os espaços parecem tortos mesmo com os números certos.
- Espere a fonte carregar (`FontFace.load()`) antes de medir. Medida feita com a fonte reserva quebra tudo depois.
- Para quebrar o título, teste todas as quebras e dê nota: linhas parecidas ganham, linha terminada em preposição perde.

### 3.4 O desenho da página é uma função pura

Entra conteúdo e formato, saem peças. Sem tela, sem estado, sem acaso. Esta é a página escura do exemplo:

```js
registrar("queda", {
  nome: "Luz apagada", serve: ["passo", "fecho"],
  montar(c, a) {                                   // c: conteúdo   a: área útil deste formato
    const q = a.formato === "quadrado", chao = a.base - (q ? 56 : 80);
    const t = titulo("titulo", c.titulo, { x: a.x, w: a.w, topo: a.topo, alto: q ? 260 : 400 }, { max: q ? 128 : 176, linhas: 3, cor: "legivel" });
    const s = leitura("texto", c.texto, { x: a.x, y: t.fim + (q ? 40 : 60), w: a.w * 0.86, h: 280 }, { tamanho: q ? 40 : 44, cor: "legivel" });
    // O objeto ocupa a altura que o texto deixou.
    const w = Math.min((chao - (s.y + s.h) - 24) * CAIDAS, a.W * 1.04);
    return { fundo: "escuro", elementos: [...t.els, s,
      objeto("cartas", "caidas", CAIDAS, { cx: a.W * (q ? 0.6 : 0.52), base: chao, w }), ...assinatura(a, { cor: "legivel" })] };
  },
});
```

**A ordem interna é sempre esta:** título medido, apoio abaixo do fim real do título, botão preso ao pé, imagem no espaço que sobrou. Uma imagem de tamanho fixo cobre o texto assim que alguém escreve um título maior. Foi o que aconteceu na primeira versão desta mesma página.

**Outras regras do desenho:**
- Declare para quais tipos de página o desenho serve (`serve`).
- Trate retrato, quadrado e story dentro da mesma função, com medidas próprias.
- Campo vazio some da página. Não deixe caixa nem "seu texto aqui".
- A caixa do objeto tem a proporção do arquivo, já aparado. Sobra transparente atrapalha o alinhamento e o clique.
- Quem cobre texto de propósito declara isso (`cobre: "titulo"`), para a revisão saber que não é erro.

---

## 4. Como fazer tudo ser editável

### 4.1 O princípio

A pessoa mexe no dado e a tela é redesenhada. Ninguém altera o HTML da arte à mão, e nenhuma informação vive só na tela.

```
clique ou tecla → mudar(dado) → guarda o passo de desfazer → redesenha
```

### 4.2 O que cada peça precisa permitir

| Peça | Edição mínima |
|---|---|
| Todas | mover, redimensionar, girar, travar, duplicar, excluir, mudar a ordem, setas do teclado |
| Texto | escrever na própria arte, fonte, tamanho, cor, alinhamento, itálico |
| Imagem | trocar o arquivo, espelhar, enquadrar, tratamento de cor |
| Forma | cor, cantos, contorno |
| Página | trocar o desenho, duplicar, excluir, reordenar |
| Post | nicho, formato, paleta, baixar |

Uma ilustração só é editável se for feita de partes: cada traço com seus pontos e uma cor por função. Um PNG colado não é.

### 4.3 A parte difícil: não perder a edição

É aqui que quase todo editor falha. A pessoa pinta o título, troca o desenho e a cor some. O mecanismo tem quatro peças:

1. **Endereço fixo.** O id nasce de `papel + tipo + nome + parte`. Remontar a página gera os mesmos ids, e a seleção continua no lugar.
2. **Anotar o que é da pessoa.** Toda mudança passa por uma função que guarda em `meu` só o que ela mexeu.

   ```js
   const mexer = (el, muda) => ({ ...el, ...muda, meu: { ...el.meu, ...muda } });
   ```

3. **O texto volta para o conteúdo.** `sincronizar` junta as linhas do título e grava em `conteudo.titulo`.
4. **Remontar com cuidado.** `remontar` monta a página nova e devolve as edições à peça do mesmo papel.

| O que a pessoa fez | Trocou o desenho | Trocou o formato | Trocou o nicho |
|---|---|---|---|
| Escreveu um texto | fica | fica | entra o texto do nicho |
| Mudou cor, fonte, foto | fica | fica | fica |
| Moveu ou redimensionou | vale o lugar do desenho novo | vale o lugar novo | fica |
| Apagou uma peça do desenho | recomeça | continua apagada | continua apagada |
| Pôs uma peça livre | fica | fica, na proporção | fica |

Trocar o nicho substitui também o que a pessoa escreveu. Num produto de verdade, avise antes ou ofereça desfazer.

### 4.4 Interação, com os detalhes que quebram

- **Escala.** A arte tem sempre 1080 px. A tela mostra com `transform: scale(z)`, e todo movimento do mouse é dividido por `z`.
- **Arrastar.** Guarde a posição inicial e some a diferença total. Somar passo a passo acumula erro. Só comece depois de 3 px, senão todo clique vira arrasto.
- **Linhas de alinhamento.** A peça gruda a 6 px de tela do centro, das margens e das bordas das outras. Ctrl solta.
- **Escrever na arte.** Um campo transparente por cima, com a mesma fonte, tamanho e cor. A letra desenhada some enquanto ele está aberto.
- **Abrir o texto.** Clique numa peça já escolhida. Não use `dblclick`: a arte foi redesenhada entre os dois cliques e o evento não chega. Esse erro apareceu no teste deste exemplo.
- **Título em linhas.** Ao fechar o campo, junte as partes e quebre o título inteiro de novo.
- **Texto comprido.** Primeiro quebra em mais linhas, depois encolhe até o mínimo. Nunca vaza e nunca é cortado.
- **Desfazer.** Um arrasto inteiro é um passo. Uma digitação seguida também. Guarde até 60 passos.
- **Alças e guias** ficam em outra camada, nunca dentro da arte. Assim não saem no PNG.

### 4.5 Baixar o PNG

- **Uma função só** desenha editor, miniatura e PNG. Duas versões do desenho sempre acabam diferentes.
- Desenhe a página de novo, em tamanho cheio, sem seleção.
- Espere as fontes de cada peso usado e o `decode()` de cada imagem.
- Embuta fonte e imagem no arquivo. Imagem de outro site sem permissão (CORS) trava a exportação.
- Abra o PNG baixado e compare com a tela. O izibizi usa a biblioteca `modern-screenshot`; o exemplo faz sem biblioteca, com SVG, e foi testado só no Chromium.

---

## 5. O front do editor

- **Cada região tem um assunto.** Em cima, arquivo e saída. À esquerda, ferramentas. À direita, o que está selecionado. Embaixo, as páginas e os textos do post. Recurso novo entra na região do assunto dele.
- **O painel mostra só o que serve à peça escolhida.** Sem seleção, mostra a página: trocar desenho, adicionar.
- **O menu Adicionar é organizado pelo que a coisa é** (fotos, objetos, formas), não pelo pacote de onde veio.
- **Nome de gente, em português:** "Para a frente", "Travar", "Preto e branco". Nunca o nome da propriedade.
- **Cor aparece como função da paleta**, e depois como cor livre.
- **A interface é neutra** para não disputar com a arte.
- **Acessível:** nome em todo botão, foco visível, teclado, alvo de 36 px ou mais.
- **Celular:** a arte em cima e o painel embaixo, com rolagem própria. Sem rolagem lateral.

---

## 6. Revisão: quando está pronto

### 6.1 O que o programa confere sozinho

Escreva esta checagem e rode em todas as combinações, não só na que está na tela.

- contraste de 4,5 em todo texto, em todas as paletas;
- nenhuma letra abaixo de 28 px;
- texto longe da borda e fora da faixa coberta do story;
- texto não encosta em texto;
- texto não cruza com imagem, salvo quando a peça declara que cobre;
- texto comprido de propósito não vaza;
- até 45 palavras por página;
- o que a pessoa editou sobrevive à troca de desenho, nicho e formato.

`revisar()`, em `motor.js`, faz as sete primeiras. `testes.mjs` roda tudo com um navegador de verdade.

### 6.2 O que só se vê olhando

Gere uma folha com todas as páginas lado a lado e cada página em 360 px de largura. Responda:

1. Dá para entender a capa em dois segundos?
2. A imagem prova a frase ou só acompanha?
3. Qual é o destaque? Se houver dois, corte um.
4. As páginas parecem do mesmo post e têm composições diferentes?
5. O protagonista muda de estado?
6. Algum vazio parece esquecimento? Algum bloco parece espremido?
7. As quebras de linha soam naturais em voz alta?
8. Com outro nicho e com o título mais longo, continua bonito?
9. Uma pessoa exigente publicaria isto com o nome dela?

Qualquer "não" volta para o desenho. **Conte com três ou quatro rodadas.** Só a primeira versão do exemplo tinha carta cobrindo texto, botão com pouco contraste, palavra sozinha na linha e a página escura saindo clara na paleta noturna. Tudo foi achado gerando e olhando.

### 6.3 Defeito, causa e conserto

| O que se vê | Causa provável | Conserto |
|---|---|---|
| Texto por cima do objeto | tamanho fixo na imagem | calcule a imagem depois do texto |
| Espaços tortos com números certos | posicionou a caixa, não a tinta | use a altura da maiúscula |
| Título miúdo com texto longo | encolheu sem quebrar | permita mais linhas antes de encolher |
| PNG com outra fonte | exportou antes de carregar | carregue cada peso e embuta |
| Tela certa e PNG errado | duas funções de desenho | uma só |
| Edição some ao trocar o layout | não há papel nem registro da mudança | parte 4.3 |
| Paleta nova deixa texto ilegível | hexadecimal na peça | cor por função |
| Todas as páginas iguais | um layout com variações de cor | quatro composições ou mais |
| Bonito e genérico | começou pelo visual | volte à parte 1 e troque frase e cena |
| Cara de infantil | enfeite sem função, letra redonda | tire tudo que não participa da ideia |
| Desfazer volta um pixel por vez | um passo por movimento | agrupe por gesto |

---

## 7. No repositório do izibizi

Leia antes `CLAUDE.md` e `AGENTS.md`. O Next.js dali difere do que você conhece: consulte `node_modules/next/dist/docs/`.

### 7.1 Do exemplo para o código real

| Exemplo | izibizi | Onde |
|---|---|---|
| `peca`, `linha`, `leitura` | `textEl`, `shapeEl`, `imageEl`; `line`, `read` | `lib/social/canvas.ts`, `entreLayouts.ts` |
| `titulo` | `tightHeadline`, `breakLines` | `ensaioLayouts.ts`, `entreLayouts.ts` |
| `gigante` | `giantOf` | `entreLayouts.ts` |
| `largura`, `metrica` | `measuredWidth`, `lineMetrics` | `fontMetrics.ts` |
| `"legivel"`, `"vivo"` | `contrast`, `pop` (e `twist`, `paper`) | `resolveColor` em `canvas.ts` |
| `montar`, `remontar` | `buildSlide`, `rebuildSlide` | `canvas.ts` |
| `sincronizar`, `meu` | `syncContent`, `edited` | `canvas.ts` |
| `LAYOUTS` | `LayoutDef[]` por família | `<pacote>Layouts.ts` |
| `NICHOS` | `NicheKit`, `nicheStyle`, `templateForNiche` | `niches.ts`, `starterTemplates.ts` |
| `desenharPagina` | `CanvasSlideView`, `CanvasImageArt` | `components/social/` |
| editor e painel | `AdminStudioEditor`, `inspector/*` | `components/admin/studio/` |
| linhas de alinhamento | `snapTargets`, `snapMove` | `snapping.ts` |
| `revisar` | `studioReview.ts` e `canvas.test.ts` | `lib/social/` |

Diferença importante: o izibizi não guarda a lista do que foi mexido. Ele marca a peça como `edited` e, na remontagem, compara com a página que o layout original criaria.

### 7.2 Convenções

- Formatos: `carousel`, `portrait`, `square`, `story`.
- Papéis: `eyebrow`, `title`, `subtitle`, `body`, `quote`, `items`, `wrong`, `right`, `cta`, `image`, entre outros. Mais `chrome` (@ e numeração, com `{{handle}}` e `{{counter}}`), `decor` e `free`.
- Em layout novo, texto usa `contrast`, `pop` ou `paper`. Nunca `primary` ou `accent` direto: o teste roda toda paleta em todo layout.
- **Quadrado:** a página é montada numa folha de 1350 de lado e reduzida para 1080. A letra precisa ser maior no layout, e todo campo novo em px entra em `scaleElement`.
- `<pacote>Layouts.ts` exporta **função**, não constante, porque ele e `canvas.ts` se importam.
- A ordem das peças é a ordem das camadas. Só a primeira imagem de página inteira vai para o fundo.
- Fonte nova precisa das medidas em `fontMetrics.ts`. Letreiro deformado precisa dos contornos (`scripts/fontes-cartaz/contornos.py`).
- Duas fontes da mesma família na mesma combinação usam a mesma lista de pesos, senão só a primeira carrega.
- Foto do Pexels ou Unsplash entra só dentro de modelo, nunca solta na busca. Pintura, só de museu em domínio público.

### 7.3 Somar um pacote, passo a passo

1. **Analise as referências** e escreva a tabela: o que fazem, o que falta no editor.
2. **Crie o recurso que falta** (tipo de peça, tratamento, máscara). Ele precisa de campo no modelo, desenho em `CanvasSlideView` ou `CanvasImageArt`, controle no inspector, item no menu Adicionar e teste. A cada pacote a ferramenta fica melhor.
3. **Crie os objetos.** Cenas 3D em `scripts/cenas-3d/*.py`, convertidas com `pecas-webp.py`: fundo transparente, peça aparada, proporção anotada no código. Peça muito fina precisa de folga transparente. Faça o "antes" e o "depois" de cada objeto.
4. **Escreva as histórias** em `ideias<Pacote>.ts`: cenas, quatro momentos, frases, comparação, palavra e capa para cada nicho.
5. **Desenhe as páginas** em `<pacote>Layouts.ts`: de cinco a oito composições. Bons exemplos para ler: `meiaLayouts.ts`, `museuLayouts.ts` e `entreLayouts.ts`.
6. **Monte os modelos** em `mesaTemplates.ts`: carrosséis, posts únicos e stories. Os pacotes recentes têm 20.
7. **Registre** em:
   - `canvas.ts`: família, layouts, itens do menu;
   - `presets.ts`: paletas (com `surface` clara quando `primary` é escura);
   - `typeSets.ts` e `fontMetrics.ts`: fontes;
   - `ideias.ts`, `niches.ts`, `nicheRanking.ts`: histórias, nichos e ordem (no máximo dez pacotes por nicho);
   - `studioStyle.ts`, `familyPreview.ts`: estilo atual e prévia;
   - `libraryScan.ts`, `addCatalog.ts`: biblioteca e menu.
8. Rode `npm run biblioteca`, faça commit do `biblioteca.json` e confira o diff: peça nova pode apagar outra.
9. **Teste** como na parte 7.4 e abra um PR por pacote.

O commit do pacote Meia Voz (PR 145) mostra todos esses arquivos mudando juntos.

`exemplo-izibizi-layout.ts.txt` traz uma capa completa com essas funções. Ela passou na checagem de tipos e no contraste de todas as paletas, em retrato, quadrado e story. Serve para estudo e não está registrada na biblioteca.

### 7.4 Testar

- `npm run check` roda tipos, testes e as checagens do admin (com o servidor aberto).
- Olhe o código de saída do `tsc`. Filtrar a saída com `grep` já escondeu um erro que derrubou uma publicação.
- Gere imagem de cada layout em cada formato, com texto curto e longo, em pelo menos três nichos.
- No editor: digite um título longo, **tire a seleção**, baixe e abra o PNG. Um corte só aparecia assim.
- Mudou editor, envio de foto ou API: rode também o agente `testador`.

---

## 8. Como orientar outros agentes

As três primeiras linhas saem das sete entregas do começo deste manual. As outras são defeitos que já apareceram na criação dos pacotes:

| O agente faz | Peça assim |
|---|---|
| Preenche um modelo de cinco páginas com frases do nicho | "Escreva a história em uma frase com começo, virada e fim. Depois diga que página ela pede" |
| Põe uma pessoa bonita que não prova nada | "Diga por que esta foto e não outra. Se servir em outro post, troque" |
| Deixa a página vazia e completa com enfeite | "O conteúdo principal ocupa a página. Tire tudo que não faz falta" |
| Começa pelo layout | "Antes de programar, me mostre três ideias com frase, cena e o que muda no objeto" |
| Desiste do recurso difícil | "Se faltar um objeto ou recurso, crie. Não troque a ideia por formas simples" |
| Entrega sem olhar | "Gere as imagens, olhe cada uma e liste os defeitos que corrigiu" |
| Faz uma página boa e cinco parecidas | "Pelo menos quatro composições diferentes" |
| Entrega HTML fixo | "O post é um JSON de peças. Prove trocando nicho, layout e formato sem perder a edição" |
| Testa só o texto que escreveu | "Teste com título de 80 letras e três nichos" |

**Mande sempre junto:** este pacote inteiro, de duas a cinco referências em imagem com o que você gosta em cada uma, a marca e um exemplo de entrega que você aprovou. Agente que não enxerga imagem não consegue fazer a parte 6.2. Nesse caso, a revisão visual é sua ou de outro agente.

### Pedido pronto: criar posts

```
Leia manual-completo-de-posts.md inteiro e abra os arquivos de editor-exemplo/ na ordem
motor.js, post.js, desenho.js, editor.js. Pule recursos.js: são só imagens e fontes.

Tarefa: criar um carrossel editável de 6 páginas.
Nicho e público:
O que vendo:
Função (atrair, conectar ou vender):
Marca (cores, fontes, tom):
Referências (anexas) e o que gosto em cada uma:
Fatos que podem ser usados:

Etapa 1. Mostre três ideias: frase, cena, objeto que muda, função da cor, fontes. Recomende uma e espere a minha escolha.
Etapa 2. Mostre o roteiro página a página.
Etapa 3. Programe no modelo do exemplo: conteúdo, desenho e peças separados, cor por função, texto medido.
  Use a estrutura do código, não a arte: outra história, outro objeto, outras fontes, outras composições.
Etapa 4. Gere as páginas em imagem, olhe uma por uma e corrija. Rode testes.mjs adaptado.
Etapa 5. Entregue as imagens, o editor funcionando, a legenda, o texto alternativo e a lista
  do que você corrigiu depois de olhar. Diga o que não testou.

Não invente dados. Não deixe texto dentro de imagem.
```

### Pedido pronto: novo pacote no izibizi

```
Leia CLAUDE.md, AGENTS.md e manual-completo-de-posts.md, a começar pelas sete entregas reais. Estude lib/social/meiaLayouts.ts,
ideiasMeia.ts e o commit do PR 145 como modelo de entrega.

Crie um pacote novo a partir das referências anexas, seguindo a parte 7.3.
Antes do código, mostre: a análise de cada referência, os recursos que faltam no editor,
as histórias e duas páginas de amostra em imagem. Espere o meu ok.
Entregue num PR em rascunho, com as folhas de prévia em retrato, quadrado e story,
o resultado de npm run check e o que ficou sem testar.
```

### Pedido pronto: revisar o trabalho de outro agente

```
Aplique as duas portas e a parte 6 do manual nestas imagens e neste código.
Para cada página: o defeito, a causa e o conserto exato. Comece pelo conceito
(a cena prova a frase?), depois hierarquia, espaço, letra e cor.
Teste a edição: título de 80 letras, outro nicho, outro formato, outro layout, desfazer e PNG.
Não elogie. Termine com as três mudanças que mais melhoram o resultado.
```

---

## 9. O editor de exemplo

Abra `editor-exemplo/index.html` e depois `telefone.html`. No primeiro são seis páginas, três nichos, três formatos e três paletas, tudo editável.

| Arquivo | Conteúdo |
|---|---|
| `motor.js` | modelo, cor, medida, peças, remontagem e revisão |
| `post.js` | a história, os seis desenhos de página e os textos dos nichos |
| `desenho.js` | a única função que vira imagem, e o PNG |
| `editor.js` | seleção, arrasto, escrita na arte, desfazer, painel |
| `testes.mjs` | confere as promessas deste manual (`node testes.mjs`, precisa do Playwright) |
| `telefone.html`, `post-telefone.js` | o caso refeito, no mesmo editor, com outra história e outros desenhos |
| `recursos.js` | imagens e fontes embutidas. Não precisa ler |

É um exemplo para aprender a estrutura, não uma versão do izibizi. Ficam de fora enquadramento de foto, máscaras, seleção de várias peças, texto que segue traço, páginas ligadas, salvar em servidor e mais. O castelo de cartas é um objeto do izibizi: use para estudar e crie os seus para publicar.
