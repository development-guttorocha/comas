# Comas — plano de produto e experiência

Revisão inicial de 28 de novembro de 2026, atualizada em 29 de novembro. Plano para execução futura por agentes de IA, em entregas pequenas com valor demonstrável.

## A experiência que queremos construir

A autora abre o Comas na segunda-feira, encontra uma pauta para a semana e escolhe uma ideia que guardou enquanto preparava uma aula. Abre o documento dessa ideia, seleciona um trecho e transforma o conteúdo em um carrossel. O Comas oferece composições adequadas ao conteúdo, já com a identidade dela. Ela ajusta a capa, encontra uma ilustração, recebe uma dica de legibilidade e prepara também um story. Coloca as duas peças no calendário. Na semana seguinte, reaproveita o que funcionou e começa com mais repertório disponível.

Essa é a proposta de produto que orienta este plano. O Comas deve conectar conhecimento da autora, decisões editoriais e produção visual. A criação precisa dar vontade de experimentar, com bons pontos de partida e liberdade para terminar a peça como ela imaginou.

O plano anterior dedicava a maior parte da atenção à segurança da edição. Esta revisão amplia a direção de produto e mantém os cartões úteis como suporte às jornadas propostas. São **37 cartões**, dos quais 20 ampliam esta revisão e 17 preservam o detalhamento anterior. Uma entrega pode ser selecionada individualmente. Os marcos representam experiências completas que surgem da combinação dessas entregas.

## Atualização de execução em 29 de novembro

O commit de produção confirmado nesta revisão é `26f7012`, que inclui o PR #27. As PRs #6 a #27 encontradas no repositório foram mescladas. O Calendário semanal com data planejada, os seis modelos e a primeira versão de Documentos já estão no produto. A coluna `planned_date` e a tabela `comas_documents` foram encontradas no banco de produção. Cada agente deve conferir a `main` e o deploy novamente antes de iniciar uma tarefa. [PR #10](https://github.com/development-guttorocha/comas/pull/10), [PR #17](https://github.com/development-guttorocha/comas/pull/17), [PR #27](https://github.com/development-guttorocha/comas/pull/27).

As novas questões de experiência foram separadas em entregas demonstráveis.

| Ordem sugerida | Entrega | Issue e relação com o plano |
| --- | --- | --- |
| 1 | Estúdio de Vídeo ocupar a janela inteira, com prévia e timeline no espaço útil | [#28](https://github.com/development-guttorocha/comas/issues/28), complemento de I03 e da issue #25 |
| 2 | Barra de edição visível nos Documentos | [#29](https://github.com/development-guttorocha/comas/issues/29), evolução de D01 |
| 3 | Lixeira de Documentos por 30 dias | [#30](https://github.com/development-guttorocha/comas/issues/30), fatia de D02 |
| 4 | Calendário com grade mensal e semanal, eventos editoriais e caixa “Sem data” | [#31](https://github.com/development-guttorocha/comas/issues/31), substitui a apresentação em lista de E02 e realiza E04 |
| 5 | Conectar conta Google e escolher calendário | [#32](https://github.com/development-guttorocha/comas/issues/32), G01 |
| 6 | Enviar pautas ao Google Calendar e acompanhar remarcações | [#33](https://github.com/development-guttorocha/comas/issues/33), G02, depende de G01 |
| 7 | Mostrar compromissos externos do Google no Comas | [#34](https://github.com/development-guttorocha/comas/issues/34), G03, depende da grade e de G01 |

As issues #29, #30 e #31 podem avançar em paralelo em worktrees separados. #32 exige a configuração OAuth adequada para ativação real, e #33 depende da conexão entregue por #32. #34 pode começar após #31 e #32, com a deduplicação dos eventos vinculados a #33 antes de encerrar o aceite. Cada integração deve mostrar à autora se o dado foi salvo no Comas, sincronizado com o Google ou está pendente.

Na primeira integração Google, a pauta planejada pode gerar um evento de dia inteiro após escolha explícita da autora. O vínculo entre post e evento permite remarcar sem duplicar. A leitura dos compromissos externos vem depois, com tratamento de falhas e mudanças incrementais. O Google documenta OAuth para aplicativos web, criação de eventos e sincronização por token. [OAuth](https://developers.google.com/identity/protocols/oauth2/web-server), [eventos](https://developers.google.com/workspace/calendar/api/v3/reference/events/insert), [sincronização](https://developers.google.com/workspace/calendar/api/guides/sync).

Na revisão de código, C01 e C04 continuam candidatos urgentes para reprodução e correção. A resposta de gravação ainda substitui o estado visível do editor, e a exclusão de mídia não consulta referências de posts restauráveis antes de remover o arquivo. Essa verificação deve preceder mudanças que ampliem o volume de documentos, posts e uploads. [Editor](https://github.com/development-guttorocha/comas/blob/main/components/admin/studio/AdminStudioEditor.tsx), [mídia](https://github.com/development-guttorocha/comas/blob/main/lib/social/media.ts).

## O que sabemos e o que vamos validar

A autora usa Canva, pede calendário de postagens, documentação editável, mais recursos visuais e dicas inteligentes. As cinco capturas enviadas mostram problemas na barra de ferramentas e na descoberta de comandos. Esses são insumos diretos desta revisão.

A leitura do código confirma que já existem criação por briefing, modelos e paletas, edição de roteiro e canvas, duplicação, exportação, lixeira de 30 dias, recursos gratuitos e caminhos para Reels. O editor de cases oferece uma base de edição por blocos reutilizável. A frequência de uso de cada função, os recursos favoritos no Canva e os motivos de abandono do Comas ainda precisam de observação. As prioridades deste documento são uma proposta de produto baseada nos pedidos recebidos.

Como referência de amplitude, o Canva reúne planejamento editorial, documentos visuais e recursos de marca. O calendário do Comas precisa ser um destino visível para organizar a produção, e os documentos precisam preservar material que a autora reencontre e reaproveite. [Calendário do Canva](https://www.canva.com/help/content-planner/), [Canva Docs](https://www.canva.com/en_gb/help/about-canva-docs/).

### Critérios para decidir o que construir

- **Motivo para abrir hoje.** A entrega ajuda a escolher a próxima publicação, guardar uma ideia ou terminar uma peça.
- **Qualidade percebida.** A autora consegue chegar a uma composição que gostaria de publicar, com liberdade de ajuste.
- **Valor acumulado.** Documentos, modelos próprios, identidade, recursos favoritos e histórico tornam a próxima criação mais fácil.
- **Continuidade.** Uma ideia pode virar documento, post, variação de formato e compromisso no calendário, com vínculos que permitem voltar à origem.
- **Confiança visível.** Salvar, desfazer, mover à lixeira e recuperar funcionam durante a jornada criativa.

## Como o produto se organiza

| Destino | Pergunta da autora | Conteúdo principal |
| --- | --- | --- |
| Início | “Por onde continuo?” | Trabalho recente, próxima pauta e captura rápida de ideia. |
| Calendário | “O que vou publicar?” | Semana, mês, pautas sem data, revisão e publicação registrada. |
| Estúdio | “Como esta ideia vai ficar?” | Posts e edição visual, com acesso ao roteiro, formatos e exportação. |
| Documentos | “Onde guardei isso?” | Referências, planos, textos longos e documentação da autora. |
| Biblioteca | “O que posso usar?” | Recursos gratuitos, uploads, coleções e favoritos. No editor, abre no contexto da arte. |
| Identidade | “Como manter a minha cara?” | Cores, tipografia, assinatura e modelos próprios. |

A navegação deve introduzir cada destino quando ele tiver uma primeira entrega utilizável. Nos destinos existentes, preservar os links salvos. Os nomes acima precisam ser conferidos com a autora em uma navegação curta.

## Marcos e entregas que cabem numa revisão

| Marco | Primeiro pedaço utilizável | Experiência que o conjunto entrega | Cartões |
| --- | --- | --- | --- |
| A · Um Estúdio agradável de usar | Barra com rótulos que cabem e comandos reconhecíveis | Criar, selecionar e ajustar uma arte sem disputar espaço com os painéis | I01–I03, U01, U02, C01–C02, T01–T02 |
| B · Algo bom para criar hoje | Uma coleção editorial com modelos completos | Escolher uma composição, aplicar a identidade e encontrar recursos adequados | T03, R01–R03, U04, M01–M02 |
| C · Uma semana planejada | Definir data e reencontrar o post naquele dia | Ver semana e mês, criar pela data e acompanhar o que foi publicado | E01–E04, P01–P02 |
| D · Conhecimento que vira conteúdo | Criar e reencontrar um documento | Guardar repertório, vincular um trecho a uma pauta e produzir com contexto | D01–D03 |
| E · Ajuda que chega na hora certa | Uma dica de texto que excede a área | Melhorar a peça com orientação concreta e preparar variações de campanha | A01–A03, T04, U03, U05 |
| F · Um acervo que rende mais | Guardar uma versão e um resultado observado | Recuperar uma direção criativa e orientar a próxima semana com o próprio acervo | V01–V02, L01 |

Ordem sugerida para começar a execução, mantendo valor de produto em cada rodada.

1. **I01 e I02**, acompanhados da correção de salvamento C01. Demonstrar o mesmo editor das capturas com ferramentas legíveis e uma edição preservada.
2. **T03 e R01**, com uma pequena coleção pronta para uso. A autora escolhe uma direção visual e termina uma capa.
3. **E01 e E02**, tornando o calendário acessível pelo menu. Planejar e produzir uma pauta em uma data real.
4. **D01 e D03**, entregando guardar um texto e convertê-lo em um rascunho vinculado. D02 amplia a organização em seguida.
5. **A01, T01 e T02**, para orientação concreta e mais controle visual. E04, P01 e P02 completam a rotina semanal.
6. Expandir recursos, formatos, campanhas, versões e aprendizado conforme os percursos anteriores forem usados.

R02 e R03, os demais cartões de confiabilidade e a documentação podem avançar por superfícies independentes. A sequência indica prioridade, sem estimar datas antes de conferir o estado atual do repositório.

## Revisão da interface indicada pelas capturas

As imagens foram tratadas como evidência visual. Elas mostram recortes, sem informar viewport, zoom ou estado completo da página. Os agentes devem reproduzir as condições antes de atribuir uma causa ao CSS.

| Evidência | Leitura do problema | Direção proposta | Entrega |
| --- | --- | --- | --- |
| Capturas 1 e 2, botão “Elementos” | O rótulo ultrapassa a largura aparente do botão. A coluna de oito cartões ocupa muita altura. | Uma barra compacta com ícones e rótulos contidos, selecionado visível e todas as ferramentas alcançáveis. Definir largura e tratamento de texto para o conjunto inteiro. | I01 |
| Capturas 3 e 4, desfazer e refazer | Os símbolos ficam muito pequenos e claros. O recorte pode mostrar estado desabilitado. | Ícones consistentes e reconhecíveis. Ativo com contraste suficiente e inativo com aparência distinta. Expor explicação e atalho quando disponíveis. | I02 |
| Captura 3, formato ao lado do histórico | Controles de formato e edição disputam a mesma faixa horizontal. | Agrupar formato, histórico e ações do documento. Preservar o espaço da arte conforme a largura disponível. | I03 |
| Captura 5, seta em botão redondo | O recorte não permite saber a função da seta. | Identificar no código qual painel ela controla e comunicar abrir ou recolher, com nome acessível e indicação visual do estado. | I03 |

### I01 · Uma barra de ferramentas legível

**Valor.** A autora reconhece as ferramentas sem ler rótulos espremidos. **Dependências.** Nenhuma. **Entrega pequena.** Redesenhar a barra existente, contendo “Elementos”, “Recursos” e os demais nomes. No celular, oferecer uma faixa navegável com indicação de continuidade e painel da ferramenta escolhida. Conferir a distinção entre uploads próprios e catálogo de recursos com os nomes usados pela interface.

**Aceite.** Todas as ferramentas ficam acessíveis a 390, 768 e 1440 px e com zoom de 200%. Texto, foco e seleção cabem nos respectivos controles. O foco percorre a barra em ordem e seleciona a ferramenta. A arte continua visível ao fechar o painel. Anexar comparação com os recortes 1 e 2.

### I02 · Desfazer e refazer que se reconhecem

**Valor.** Experimentar uma mudança visual sabendo como voltar. **Dependências.** Nenhuma. **Entrega pequena.** Substituir os glifos de texto por ícones consistentes com a interface e tratar ativo, foco e desabilitado. Associar Ctrl/Cmd+Z e o atalho de refazer ao contexto correto, respeitando a edição de texto.

**Aceite.** Depois de mover uma imagem, desfazer e refazer pelo botão e pelo teclado recuperam as posições. Enquanto digita, o atalho age no histórico de texto apropriado, uma vez por gesto. Controles ativos são reconhecíveis, inclusive em tela de baixo contraste. Documentar os atalhos implementados.

### I03 · Dar espaço à arte e explicar os painéis

**Valor.** Editar no notebook e no celular sem perder a peça de vista. **Dependências.** I01 e I02. **Entrega pequena.** Reorganizar o topo e o recolhimento dos painéis. Identificar a seta da captura 5, mostrar seu propósito e preservar o acesso a formato, histórico e exportação. No celular, o painel abre e fecha sem empurrar controles para fora da tela.

**Aceite.** Em cada largura de I01, abrir Recursos, fechar, trocar página e exportar. Manter página e seleção quando pertinente, devolver foco ao comando de abertura e impedir que o painel cubra a ação de fechar. Anexar captura da tela completa nos estados aberto e recolhido. Conferir também uma altura de 700 px.

## Documentos e repertório da autora

### D01 · Escrever e guardar um documento no Comas

**Valor.** Ter um lugar para planos, referências, materiais de aula e documentação, próximo da produção. **Dependências.** Nenhuma, aplicando as garantias de C01–C02 à persistência nova. **Entrega pequena.** Criar Documentos com lista, título e editor por blocos. Começar com títulos, parágrafos, listas, links e imagens. Reutilizar a base do editor de cases com uma configuração própria para documentação. Guardar os documentos em domínio próprio, com o mesmo limite de acesso do espaço de trabalho existente.

**Aceite.** Criar “Plano editorial de dezembro”, colar um texto com títulos e links, inserir uma imagem, sair e reabrir. Ordem, conteúdo e formatação persistem. Uma falha de gravação mantém a edição recuperável. Editar o documento preserva cases e posts existentes. Confirmar o isolamento entre espaços que já forem suportados pela autenticação.

### D02 · Encontrar, organizar e levar o documento consigo

**Valor.** Reencontrar o material depois que o acervo crescer. **Dependências.** D01. **Entrega pequena.** Busca por título e conteúdo textual, etiquetas e fixação de documentos. Oferecer exportação Markdown do conteúdo suportado e lixeira com recuperação. A imagem exportada deve ter referência utilizável e comportamento documentado.

**Aceite.** Entre dez documentos fictícios, encontrar um pelo termo que só aparece no corpo, fixá-lo e filtrar por etiqueta. Excluir e restaurar mantendo o conteúdo. Exportar e verificar a leitura em outro editor. Conteúdo excluído sai da busca ativa. Reutilizar a política de 30 dias com testes do ciclo de vida dos anexos.

### D03 · Transformar um trecho em pauta e post

**Valor.** Aproveitar o conhecimento já escrito sem reconstruir o briefing. **Dependências.** D01 e U03. **Entrega pequena.** Selecionar um trecho, escolher “Criar post deste trecho”, informar objetivo e formato e receber um rascunho editável. Guardar vínculo com o documento e o trecho utilizado. Oferecer também o caminho manual a partir da seleção.

**Aceite.** De um documento sobre redação, gerar uma pauta e um carrossel que indiquem sua origem. Voltar ao documento pelo post. Editar o original depois mantém rastreável qual conteúdo foi usado. A autora revisa antes de incorporar a proposta. Se o provedor falhar, o trecho e as escolhas continuam disponíveis.

## Biblioteca que ajuda a compor

### R01 · Uma coleção visual suficiente para terminar um post

**Valor.** Encontrar material adequado ao universo editorial da autora. **Dependências.** Nenhuma. **Entrega pequena.** Expandir o catálogo com uma primeira coleção curada sobre estudo, escrita e organização. Meta inicial de curadoria, sujeita a qualidade e licenças, de 100 ícones, 30 ilustrações e 30 fotos úteis. Incluir também elementos gráficos recorrentes, como grifos, setas e etiquetas, onde o modelo atual permitir edição. Organizar palavras-chave em português.

**Aceite.** Buscar “livro”, “escrita”, “tempo” e “estudo” encontra opções relevantes, com fonte e licença acessíveis. Selecionar uma opção, aplicar à arte, salvar e exportar sem perda. Documentar contagem real e cobertura das buscas. Evitar preencher a meta com variações quase idênticas.

### R02 · Escolher e recolorir ícones com liberdade

**Valor.** O recurso acompanha a identidade da autora. **Dependências.** R01. **Entrega pequena.** Ampliar a busca usando coleções de ícones aprovadas, com prévia, categoria e cor. Persistir a cor como atributo editável do recurso. A integração deve carregar o necessário e manter disponível o que já foi inserido se o catálogo remoto cair.

**Aceite.** Inserir um ícone, aplicar a cor da marca, salvar, reabrir e exportar. A cor permanece. Uma consulta indisponível informa a falha e conserva a composição. Verificar licença da coleção escolhida e tratamento seguro dos arquivos antes de disponibilizar sua inserção.

### R03 · Montar pastas de recursos para uma série

**Valor.** Separar referências e uploads de uma campanha e usá-los em várias peças. **Dependências.** R01, U04 e C04. **Entrega pequena.** Criar coleções pessoais com nome, itens de catálogo e uploads próprios, acessíveis tanto na Biblioteca quanto no painel do editor. Preservar os favoritos existentes.

**Aceite.** Criar a coleção “Vestibular”, adicionar um upload e dois recursos e usar um deles em dois posts. Remover da coleção conserva os usos. Se tentar excluir o arquivo original, aplicar a proteção de referências. Coleções e favoritos persistem no espaço da autora e os favoritos locais existentes têm um caminho de migração informado.

### Fontes candidatas e condições de integração

Iconify é um candidato para ampliar ícones e permite identificar coleções com seus metadados de licença. Aprovar cada coleção usada e registrar autoria e licença no catálogo do Comas. [Documentação do Iconify](https://iconify.design/docs/icons/icon-set-basics.html).

Open Doodles pode ampliar a coleção de ilustrações já existente, sob CC0. Para fotos, avaliar o Openverse, cuja API devolve metadados como autor, origem, licença e atribuição. Começar com resultados compatíveis com a política de reutilização do produto e preservar a procedência do item inserido. A disponibilidade e as condições de integração precisam ser verificadas na implementação. [Open Doodles](https://www.opendoodles.com/about), [API do Openverse](https://api.openverse.org/v1/).

A licença atual do unDraw restringe integrações e redistribuição em bibliotecas. Essa fonte exige outra autorização para compor um catálogo dentro do Comas. [Licença oficial do unDraw](https://undraw.co/license).

## Ferramentas criativas que dão autonomia

### T01 · Ajustar texto com prévia na própria arte

**Valor.** Dar hierarquia ao conteúdo e terminar a capa como imaginou. **Dependências.** C05. **Entrega pequena.** Selecionar um texto e ajustar tamanho, peso, alinhamento e espaçamento em um painel contextual. Oferecer estilos de título, apoio e corpo a partir das famílias já disponíveis, com edição individual e desfazer.

**Aceite.** Ajustar uma capa, trocar de página e voltar. Estilos persistem e coincidem com o PNG. O painel mostra o valor do texto selecionado. Testar texto longo e acentos. A autora consegue recuperar o estilo anterior em uma ação de desfazer.

### T02 · Posicionar imagem e elementos com precisão

**Valor.** Construir composições próprias. **Dependências.** I03 e C05. **Entrega pequena.** Tornar visíveis os controles já existentes e completar as lacunas de alinhamento ao centro, ordem de sobreposição e bloqueio de um elemento. Permitir recorte e ajuste da imagem no quadro, com prévia. Se o tamanho exceder uma PR, entregar primeiro alinhamento e camadas e depois recorte, cada um com fluxo completo.

**Aceite.** Alinhar título e foto, colocar um grifo atrás, bloquear a foto e mover só o título. Reabrir e exportar preservando a composição. No recorte, deslocar o enquadramento sem deformar a imagem. Uma lista de camadas permite selecionar algo coberto por outro elemento. Conferir toque e teclado.

### T03 · Escolher um modelo editorial e aplicar minha identidade

**Valor.** Começar com um resultado visual desejável. **Dependências.** Nenhuma. **Entrega pequena.** Curar seis conjuntos completos de carrossel, com capa, desenvolvimento e fechamento. Usar necessidades reais, como dica rápida, antes/depois, explicação, repertório, sequência de estudo e convite. Exibir miniaturas com conteúdo realista, quantidade de páginas e proporção. Aplicar cores, tipografia e assinatura configuradas na identidade, com prévia da troca.

**Aceite.** A autora escolhe um conjunto, substitui o texto e exporta uma sequência coerente. Uma identidade diferente se aplica a todas as páginas sem remover escolhas individuais feitas depois. Aplicar outro modelo em um post editado pede prévia e permite voltar atrás. M01 e M02 ampliam esta entrega com modelos próprios.

### T04 · Preparar uma versão para outro formato

**Valor.** Usar o mesmo trabalho no feed e nos stories. **Dependências.** T03, U05 e C05. **Entrega pequena.** Duplicar o post para outro formato com vínculo à origem e prévia da adaptação. Recompor tipografia e posições pelas regras de layout, sinalizar cortes e permitir ajuste antes de exportar. Começar pela conversão de carrossel 4:5 para story.

**Aceite.** Adaptar uma peça com texto e foto, corrigir uma página apontada pela prévia e baixar o conjunto. As duas versões permanecem independentes e encontráveis. A peça original continua acessível pelo vínculo. Confirmar legibilidade e enquadramento dos arquivos exportados.

## Dicas inteligentes e apoio editorial

### A01 · Receber uma dica concreta de legibilidade

**Valor.** Perceber um problema antes de publicar. **Dependências.** C05. **Entrega pequena.** Criar um painel discreto de revisão com regras determinísticas para texto que excede a área, fonte abaixo do tamanho recomendado e contraste insuficiente entre texto e fundo sólido conhecido. Para fundo fotográfico, indicar a limitação da análise. Cada dica aponta a página e o elemento. A autora pode ignorar ou aplicar uma correção com prévia e desfazer.

**Aceite.** Com casos controlados, identificar e navegar até os três problemas. A sugestão de encurtar texto exige escolha da autora. Corrigir elimina a ocorrência pertinente. Uma análise incerta deve apresentar essa condição. Revisar texto e imagens permanece possível com o painel fechado.

### A02 · Pedir alternativas que respeitem meu texto

**Valor.** Destravar uma capa ou legenda sem perder a voz da autora. **Dependências.** A01 e U03. **Entrega pequena.** Ao selecionar um título, pedir três alternativas segundo um objetivo escolhido, como clareza, concisão ou convite à leitura. Usar o texto selecionado e as orientações de voz da identidade como contexto visível. Comparar com o original e aplicar uma alternativa mediante escolha.

**Aceite.** Pedir alternativas, rejeitar todas e manter o texto. Escolher uma, desfazer e recuperar o original. Em falha do provedor, continuar editando. Uma alternativa que não caiba é sinalizada. A interface informa o conteúdo que será enviado à geração e preserva as fontes do post.

### A03 · Preparar uma pequena campanha a partir de uma ideia

**Valor.** Planejar uma sequência coerente sobre um tema. **Dependências.** D03, E02 e T04. **Entrega pequena.** Partir de um documento ou briefing e propor um carrossel, um story de apoio e uma legenda. Mostrar objetivo, papel de cada peça e datas sugeridas. A autora escolhe quais criar e confirma as datas. Começar com essa composição fixa antes de ampliar tipos de campanha.

**Aceite.** Selecionar apenas carrossel e story cria dois rascunhos vinculados ao mesmo tema, com datas confirmadas. Editar um preserva o outro. Falha parcial mostra o que foi criado e permite retomar os itens pendentes sem duplicar. Conteúdo factual volta às referências disponíveis ou fica marcado para conferência.

## Uma rotina que começa antes do canvas

### P01 · Guardar uma ideia em poucos segundos

**Valor.** Registrar uma inspiração enquanto está preparando aula ou lendo. **Dependências.** D01. **Entrega pequena.** Criar uma caixa de ideias com título ou nota curta e link opcional. Disponibilizar captura rápida no início e no calendário, escolhendo “deixar sem data” ou uma data de pauta. Reaproveitar a nota ao iniciar um post.

**Aceite.** No celular, guardar uma frase, sair e encontrá-la entre as ideias. Transformá-la em um post preserva sua origem e evita recaptura. Falha na gravação conserva a entrada e permite tentar novamente. Uma ideia pode existir sem data, documento longo ou imagem.

### P02 · Abrir o Comas e encontrar a próxima ação

**Valor.** Retomar trabalho e saber o que merece atenção hoje. **Dependências.** P01 e E02. **Entrega pequena.** Criar um início com “Continuar criando”, próximas pautas e captura de ideia. Cada item leva direto à tarefa. Mostrar pendências concretas, como uma peça para revisar, usando dados disponíveis.

**Aceite.** Com acervo existente, retomar o último post e abrir a pauta seguinte em uma ação cada. No primeiro acesso, criar uma ideia e um post por caminhos compreensíveis. Falha no calendário mantém o restante utilizável e explica como atualizar. A ordenação usa atividade real, sem popular a conta com exemplos que parecem trabalho da autora.

### E04 · Ver o mês e distribuir as pautas

**Valor.** Entender a cadência de publicação e evitar dias vazios por acaso. **Dependências.** E02. **Entrega pequena.** Acrescentar a visão mensal com miniaturas, título, etapa e acesso às pautas sem data. Criar pela célula do dia já leva a data ao rascunho. Remarcar por comando acessível e, no desktop, também por arrastar. A semana de E02 continua disponível.

**Aceite.** Planejar três posts de um mesmo tema, mover um para o mês seguinte e confirmar as datas após recarregar. Teclado e toque conseguem realizar a mesma remarcação. Um erro retorna o item à data confirmada. O calendário diferencia planejado de publicação registrada por E03 e dá acesso ao editor pelo item.

### L01 · Registrar resultados e reaproveitar o que funcionou

**Valor.** Planejar com base na experiência da própria autora. **Dependências.** E03 e E04. **Entrega pequena.** Em um post publicado, guardar uma observação e números inseridos manualmente, começando por alcance, salvamentos e respostas. Exibir uma revisão mensal simples e permitir duplicar uma peça a partir dela. Mostrar quais números faltam e quando foram registrados.

**Aceite.** Registrar e corrigir resultados de três posts, comparar o mesmo indicador e abrir o original. Ausência de dado aparece como pendência. A autora consegue registrar “gerou perguntas na aula” sem preencher números. O produto apresenta os dados observados com data, permitindo que a autora decida o que reutilizar.

## Contrato de execução para os agentes

Referência desta revisão, árvore local em 9c39b4e. Antes de executar, conferir o commit atual da branch de destino e o que já foi entregue. Ler o guia do repositório e as dependências do cartão escolhido. As referências abaixo indicam onde começar a investigação.

| Superfície | Pontos de entrada |
| --- | --- |
| Interface e edição, I e T | [Editor](../../components/admin/studio/AdminStudioEditor.tsx), [CSS](../../components/admin/studio/studioEditor.module.css), [Canvas](../../lib/social/canvas.ts), [renderização](../../components/social/CanvasSlideView.tsx) |
| Documentação, D | [Editor de cases](../../components/admin/CaseEditor.tsx), [editor por blocos](../../components/admin/editor/DocumentEditor.tsx), [conversão de blocos](../../lib/admin/editorConvert.ts) |
| Recursos, R | [Painel](../../components/admin/studio/StudioResourceLibrary.tsx), [catálogo](../../lib/social/resources.ts), [dados dos recursos](../../content/social/studio-resources.json), [mídia](../../lib/social/media.ts) |
| Dicas e campanhas, A | [Geração](../../lib/social/ai.ts), [API](../../app/api/social/generate), [modelo do documento](../../lib/social/studioTypes.ts), [identidade](../../components/admin/AdminSocialBrand.tsx) |
| Calendário e rotina, E e P | [Posts](../../components/admin/studio/AdminStudioList.tsx), [navegação](../../components/admin/AdminShell.tsx), [persistência](../../lib/social/store.ts), [modelo](../../lib/social/types.ts) |

Cada tarefa deve começar com uma situação da autora e terminar com essa situação demonstrada no caminho real da aplicação. Conferir a implementação antes de criar uma nova capacidade, pois alguns controles propostos podem já existir em outro painel. Incorporar o que houver e corrigir as lacunas.

Ao entregar um cartão, registrar o comportamento observado, arquivos alterados, decisões de produto assumidas, critérios demonstrados e limites restantes. Para interface, comparar desktop e celular com conteúdo longo e vazio, erro e carregamento. Cobrir teclado, foco e zoom quando houver controles novos. Para persistência, verificar leitura de registros antigos, falha de rede e recuperação. Nos casos de concorrência, expiração e geração parcial, usar testes que controlem essas condições.

Cada fatia precisa fechar um percurso utilizável. Por exemplo, a primeira versão de Documentos inclui criar, salvar e reabrir. A primeira versão de calendário inclui definir uma data e encontrar a pauta naquela data. O título da PR deve comunicar o comportamento entregue. Quando um cartão crescer, separar cenários completos e declarar o aceite de cada um antes de desenvolver.

Em mudanças de dados, documentar o padrão dos registros antigos, o limite de acesso, o ciclo de vida de anexos e a ordem de migração e ativação. Reutilizar as regras de salvamento, exclusão e recuperação validadas no núcleo do produto. Publicação e migração em produção seguem o destino autorizado para a tarefa selecionada.

Os cartões que alteram o mesmo trecho do editor devem ser integrados em sequência. Documentos, curadoria de recursos e calendário podem avançar por superfícies distintas após definir os contratos de dados compartilhados. A extração de componentes deve atender a uma entrega concreta, mantendo os fluxos existentes verificáveis.

Texto para delegar uma entrega.

> Execute o cartão **[ID]** do plano de produto do Comas em **[branch e commit]**. Confira as dependências e o comportamento existente. Comece pelo cenário da autora, implemente a menor entrega utilizável descrita e demonstre o aceite no fluxo normal. Registre testes, evidência de interface quando aplicável, compatibilidade com dados anteriores e decisões assumidas. A entrega termina em **[PR para revisão ou destino autorizado]**.

## Como verificar o valor com a autora

Fazer uma sessão inicial de 30 minutos antes do primeiro marco. Pedir que ela mostre uma criação recente no Canva, os recursos que procura repetidamente e como decide a pauta. Observar uma tarefa equivalente no Comas. Registrar o ponto em que ela precisa sair da aplicação, o motivo e o resultado que buscava. Essa observação refina a próxima fatia enquanto as correções evidentes de interface avançam.

| Experiência | Tarefa observável | Sinal para decidir a próxima entrega |
| --- | --- | --- |
| Criar algo que publicaria | Escolher modelo, ajustar capa e exportar com seus próprios textos | Qualidade percebida pela autora, conclusão e intervenção necessária. Comparar com a linha de base. |
| Planejar a semana | Distribuir três pautas e voltar para produzir uma delas | Capacidade de reencontrar a peça e uso do calendário na semana seguinte. |
| Reaproveitar repertório | Guardar um texto e criar um post a partir dele dias depois | Documento reencontrado, origem reconhecida e trabalho de reconstrução evitado. |
| Receber ajuda | Revisar uma arte com problema conhecido e avaliar uma sugestão | Dica compreendida, correção aceita ou motivo de rejeição. |
| Formar uma rotina | Acompanhar duas semanas de uso consentido | Retorno para continuar um trabalho e sequência planejada efetivamente concluída. |

Começar com observação e registro agregado. Metas quantitativas vêm depois da linha de base. Para cada marco, pedir uma avaliação concreta da autora sobre se publicaria a peça e se repetiria o percurso. Se uma tarefa essencial continuar exigindo ida a outra ferramenta, registrar a lacuna como candidata da rodada seguinte.

## Horizonte após validar as primeiras jornadas

As propostas abaixo ampliam o produto e precisam de descoberta e fatias próprias quando forem selecionadas.

- **Publicação conectada às redes.** Primeiro conectar uma conta e mostrar a capacidade autorizada. Depois publicar uma peça por ação explícita. Por fim, agendamento com fila, falhas recuperáveis e cancelamento. A implementação depende das APIs e permissões vigentes da rede escolhida.
- **Revisão com outra pessoa.** Primeiro comentários vinculados à página. Depois aprovação e solicitação de ajuste. Em seguida, acesso de colaborador com permissões delimitadas e histórico de decisão.
- **Produção em lote.** Primeiro preencher um modelo com três linhas de uma tabela revisável. Depois mapear colunas e pré-visualizar todas as peças. Por fim, exportar o lote e retomar falhas parciais.
- **Continuidade com materiais externos.** Primeiro importar uma imagem exportada do Canva e usá-la como referência ou elemento. Depois pesquisar importação de PDF e seus limites de edição. Mostrar no produto quais partes foram importadas como imagem e quais são editáveis.
- **Vídeo com a mesma identidade.** Primeiro um Reel curto a partir de uma peça já revisada, usando o caminho existente. Depois legenda, duração e revisão por trecho. Ampliar para sequências depois de observar a primeira exportação real.

## Cartões de continuidade e confiabilidade

Os 17 cartões seguintes mantêm IDs e aceites aproveitáveis do primeiro plano. Sua prioridade agora acompanha os marcos de produto acima. E01–E03 entregam a primeira experiência de calendário e M01–M02 entregam os modelos próprios. Esses cartões complementam as novas capacidades descritas nesta revisão.


### C01 · Preservar edições feitas durante um salvamento

**Problema.** Uma resposta referente ao título A pode chegar quando a autora já escreveu B. **Depende de:** nenhum. **Entrada:** [editor e rotina de salvamento](../../components/admin/studio/AdminStudioEditor.tsx).

**Entrega.** Vincular a confirmação à edição enviada. Se houve mudança posterior, manter o valor atual na tela e encaminhar a edição pendente para persistência. Incluir o botão de salvar e o salvamento automático no mesmo comportamento.

**Aceite e prova.** Em um post de teste, atrasar a gravação de A, digitar B e liberar a resposta de A. A tela mantém B, só indica conclusão após a confirmação de B e exibe B após recarregar. Repetir com uma alteração visual. Se o post for enviado à lixeira durante o salvamento, o retorno tardio preserva a exclusão. Anexar teste de regressão com controle da ordem das respostas.

### C02 · Mostrar falhas de salvamento e permitir nova tentativa

**Problema.** Uma edição pendente pode exibir “Salvando já…” inclusive após falha de rede. **Depende de:** C01. **Entrada:** [editor](../../components/admin/studio/AdminStudioEditor.tsx) e [proteção de saída](../../components/admin/useLeaveGuard.tsx).

**Entrega.** Exibir “Alterações pendentes”, “Salvando…”, “Salvo” ou “Falha ao salvar”, conforme a situação. Na falha recuperável, manter o conteúdo e oferecer “Tentar novamente”. Distinguir post indisponível e orientar a volta à lista. Informar se há cópia neste navegador somente após confirmação da gravação local.

**Aceite e prova.** Desconectar durante edição, observar o erro, continuar digitando, reconectar e repetir o envio. O post reaberto contém a última edição e a ação repetida mantém um único post. Confirmar que a mudança para erro é anunciada a quem usa leitor de tela e que sair com alteração pendente aciona a proteção existente.

### C03 · Distinguir galeria vazia de falha de carregamento

**Problema.** Uma galeria vazia ou preenchida com exemplos pode levar a autora a acreditar que seu acervo sumiu. **Depende de:** nenhum. **Entrada:** [armazenamento](../../lib/social/store.ts), [API de posts](../../app/api/social/posts) e [Meus posts](../../components/admin/studio/AdminStudioList.tsx).

**Entrega.** Propagar o resultado real do armazenamento configurado até a lista. Oferecer nova tentativa em falha, criação no primeiro acesso e limpeza do filtro em busca sem resultado. Preservar o modo local de desenvolvimento e os demais consumidores da API.

**Aceite e prova.** Com dados controlados, simular banco com zero posts, busca sem correspondência, resposta 5xx e recuperação. Cada tela oferece a ação apropriada. A falha do banco em ambiente configurado não mostra exemplos como posts da autora. Registrar como os clientes antigos interpretam a resposta.

### C04 · Proteger mídia necessária para restaurar posts

**Hipótese.** Um arquivo pode parecer livre enquanto um post na lixeira ainda o referencia. **Depende de:** nenhum. **Entrada:** [catálogo de mídia](../../lib/social/media.ts), [API de mídia](../../app/api/social/media) e [retenção da lixeira](../../supabase/social_post_trash.sql).

**Entrega.** Reproduzir com um upload de teste. Se confirmado, proteger na API a exclusão de arquivos próprios usados em posts ativos ou restauráveis. Na interface, explicar que ainda há um uso e oferecer remover a imagem pelo editor. Se o arquivo for compartilhado, a proteção vale enquanto houver qualquer referência válida. Reutilizar a regra de expiração da lixeira.

**Aceite e prova.** Usar um arquivo em dois posts, enviar ambos à lixeira, tentar excluí-lo da biblioteca e restaurar um dos posts. A imagem deve abrir e exportar. Simular expiração com relógio controlado e demonstrar que um arquivo realmente livre volta a poder ser excluído. Se a implementação atual já passar, entregar a evidência e a cobertura que faltava.

### C05 · Manter roteiro e canvas coerentes ao alternar a edição

**Hipótese.** Blocos pendentes podem prevalecer sobre uma alteração no canvas em sequências rápidas. **Depende de:** C01. **Entrada:** [editor](../../components/admin/studio/AdminStudioEditor.tsx), [compilação do roteiro](../../lib/social/compileDoc.ts) e [modelo do canvas](../../lib/social/canvas.ts).

**Entrega.** Usar primeiro um caso mínimo com duas páginas. Editar o título no roteiro, mover um elemento na arte e salvar. Inverter a ordem. Definir no cartão de execução quais campos são compartilhados entre os dois modos e quais pertencem só ao canvas. Corrigir a divergência reproduzida.

**Aceite e prova.** Reabrir o post nas duas sequências. O último título e a posição escolhida aparecem tanto na prévia quanto no PNG, e a página vizinha permanece íntegra. Um documento antigo sem canvas explícito continua abrindo. Se a hipótese não se reproduzir, anexar o caso verificado e encerrar a investigação sem reescrever o editor.


### U01 · Oferecer um post realmente em branco

**Depende de:** nenhum. **Entrada:** [criação de posts](../../components/admin/studio/AdminStudioList.tsx).

**Entrega.** Fazer “Criar em branco” abrir uma página editável vazia, com foco ou instrução para a primeira ação. Manter a criação guiada por exemplo acessível por uma ação com nome próprio. A orientação de interface deve ficar fora da arte exportável.

**Aceite e prova.** Criar, inserir um título, salvar e exportar. O arquivo contém apenas o conteúdo escolhido. Pelo caminho de exemplo, a autora recebe o conteúdo de partida anunciado. Verificar também a abertura de um post antigo.

### U02 · Tornar previsível o que será removido no celular e pelo teclado

**Depende de:** nenhum. **Entrada:** [controles do editor](../../components/admin/studio/AdminStudioEditor.tsx) e [lixeira](../../components/admin/studio/AdminStudioTrash.tsx).

**Entrega.** Revisar os controles existentes nos três contextos. Com uma imagem selecionada, oferecer “Remover imagem desta arte”. Na ação de página, identificar a arte pelo número e explicar o efeito na página única. Para o post inteiro, manter “Mover post para a lixeira” e informar o prazo de recuperação. Devolver o foco a uma ação útil após remover ou cancelar.

**Aceite e prova.** Em um carrossel com duas páginas e duas imagens na primeira, remover uma imagem, desfazer, remover uma arte, desfazer e mover o post à lixeira. Cada gesto afeta exatamente o item anunciado. Repetir o caso da última arte, a navegação só por teclado e o percurso a 390 px. A tecla de apagar enquanto se digita continua editando o texto.

### U03 · Recuperar um briefing após falha na geração

**Depende de:** nenhum. **Entrada:** [formulário de criação](../../components/admin/studio/AdminStudioList.tsx) e [endpoint de geração](../../app/api/social/generate).

**Entrega.** Entregar primeiro o fluxo de briefing por texto. Em caso de timeout ou provedor indisponível, conservar o texto e os formatos selecionados, explicar a falha e permitir tentar novamente ou continuar num rascunho manual. Usar o briefing como referência privada, sem publicá-lo automaticamente na arte.

**Aceite e prova.** Simular um timeout com dois formatos selecionados. A autora recupera o texto integral e as seleções. Um clique repetido não abre duas gerações simultâneas. No caminho manual, ela consegue editar e salvar sem depender do provedor.

### U04 · Reencontrar recursos visuais favoritos

**Depende de:** nenhum. **Entrada:** [painel Recursos](../../components/admin/studio/StudioResourceLibrary.tsx) e [catálogo de recursos](../../lib/social/resources.ts).

**Entrega.** Permitir favoritar e desfavoritar um item de qualquer categoria e filtrar os favoritos. Nesta fatia, persistir a preferência neste navegador e indicar esse alcance. Guardar identificadores estáveis e manter os créditos acessíveis.

**Aceite e prova.** Favoritar um ícone e uma ilustração, recarregar, encontrar os dois e inserir um deles. Remover o último favorito mostra como adicionar outros. Um item removido do catálogo deixa de aparecer sem quebrar a lista. A seleção de favoritos responde ao teclado.

### U05 · Saber o que foi baixado e repetir uma exportação que falhou

**Depende de:** C01. **Entrada:** [exportação no Estúdio](../../components/admin/studio/AdminStudioEditor.tsx) e [renderização das artes](../../components/social/CanvasSlideView.tsx).

**Entrega.** Identificar escopo e posição antes de baixar, por exemplo “Baixar arte 2 de 5” e “Baixar as 5 artes”. Exibir andamento e permitir nova tentativa em falha. Derivar o nome dos arquivos do título e da posição. Confirmar a entrega ao navegador após a geração do arquivo.

**Aceite e prova.** Abrir um ZIP de três artes e verificar ordem, dimensões e presença de um recurso inserido. Baixar a segunda isoladamente e comparar com a correspondente do ZIP. Simular falha ao renderizar a segunda página. A interface identifica a falha, conserva a edição e permite repetir. Exercitar carrossel e story.


A primeira versão do planejamento é interna ao Comas. A autora decide quando publicar na rede social e registra essa ação. Isso permite avaliar o uso do calendário antes de investir em integrações externas.

### E01 · Montar uma fila de revisão

**Depende de:** C03. **Entrada:** [modelo do post](../../lib/social/types.ts), [armazenamento](../../lib/social/store.ts) e [galeria](../../components/admin/studio/AdminStudioList.tsx).

**Entrega.** Na lista, permitir marcar uma peça como “Em produção”, “Para revisar” ou “Pronta” e filtrar por etapa. Persistir a etapa editorial por post, preservando o significado técnico de `status`. Para registros anteriores, adotar “Em produção” como valor inicial. Deixar essa convenção explícita na migração.

**Aceite e prova.** Mover uma peça para revisão, filtrar e reabrir a lista. A etapa persiste. Exportar um ZIP conserva a etapa escolhida. Uma falha ao atualizar desfaz a indicação otimista e permite tentar novamente. Verificar leitura de registros antigos e de posts na lixeira.

### E02 · Atribuir uma data e visualizar a semana

**Depende de:** E01. **Entrada:** [galeria](../../components/admin/studio/AdminStudioList.tsx) e [API de posts](../../app/api/social/posts).

**Entrega.** Permitir escolher, mudar e remover uma data de pauta. Exibir uma semana navegável em lista agrupada por dia, inclusive no celular, com acesso aos posts sem data. Tratar a pauta como data civil brasileira e preservar o dia escolhido ao trocar de fuso.

**Aceite e prova.** Agendar duas peças no mesmo dia, atravessar a virada de mês, remarcar uma delas e limpar a data da outra. Ambas continuam encontráveis. Um post na lixeira sai da agenda e, ao ser restaurado dentro do prazo, retorna à data escolhida. Conferir o mesmo dia em dois fusos do navegador.

### E03 · Registrar manualmente uma publicação

**Depende de:** E02. **Entrada:** [modelo](../../lib/social/types.ts) e [galeria](../../components/admin/studio/AdminStudioList.tsx).

**Entrega.** A partir da agenda, oferecer “Marcar como publicado”, registrar a data efetiva informada e permitir corrigir ou desfazer. Manter a data planejada para comparação. A publicação é uma decisão explícita de quem opera o Comas.

**Aceite e prova.** Marcar uma peça publicada no dia seguinte ao planejado e ver as duas datas. Repetir a ação mantém um único registro. Desfazer recupera a etapa anterior. Exportar o arquivo, sozinho, mantém inalterado o registro de publicação.


### V01 · Guardar uma versão nomeada de um post

**Depende de:** C01, C04 e C05. **Entrada:** [modelo do documento](../../lib/social/studioTypes.ts), [armazenamento](../../lib/social/store.ts) e [API de posts](../../app/api/social/posts).

**Entrega.** Permitir “Guardar versão” com nome sugerido e listar nome, data e miniatura. Registrar o conteúdo criativo confirmado naquele instante. Se houver edição pendente, aguardar a confirmação explicada por C01. Usar versões manuais nesta primeira entrega para tornar previsíveis volume e custo.

**Aceite e prova.** Guardar “Antes da revisão”, mudar título e arte e reabrir. A miniatura guardada continua representando a versão anterior. Vincular acesso e ciclo de vida das versões ao post. Mover à lixeira, restaurar e simular a purga num ambiente de teste. Comprovar a remoção das versões na purga. Incluir a mídia referenciada pelas versões na proteção de C04 antes de disponibilizar snapshots com uploads.

### V02 · Restaurar uma versão e poder voltar atrás

**Depende de:** V01 e C04. **Entrada:** [editor](../../components/admin/studio/AdminStudioEditor.tsx) e [armazenamento](../../lib/social/store.ts).

**Entrega.** Abrir uma prévia e restaurar o conteúdo criativo da versão escolhida. Guardar o estado atual antes da troca, preservando a etapa editorial, datas e identidade do post. Tratar uma edição concorrente como conflito e permitir recarregar antes de decidir.

**Aceite e prova.** Restaurar uma versão com duas artes depois de editar uma terceira. Reabrir e comparar roteiro, canvas, legenda e PNG. Recuperar a terceira arte pelo histórico. Se a restauração falhar no meio, o último estado confirmado continua disponível. Repetir a mesma requisição não duplica versões de segurança.

### M01 · Salvar uma arte como modelo pessoal

**Depende de:** C04 e C05. **Entrada:** [modelo do canvas](../../lib/social/canvas.ts), [editor](../../components/admin/studio/AdminStudioEditor.tsx) e [identidade visual](../../components/admin/AdminSocialBrand.tsx).

**Entrega.** Permitir salvar a composição da arte atual com nome e miniatura. Conservar posições, estilos e proporção. Substituir texto por campos editáveis e fotos da autora por marcadores de imagem. Exibir o resultado na prévia antes de confirmar. Começar com modelos de uma arte, vinculados à autora que os salvou.

**Aceite e prova.** Guardar uma composição com título, foto e elemento gráfico e reabri-la em “Meus modelos”. A prévia mantém a hierarquia, sem reutilizar foto ou texto privados do post de origem. Editar ou excluir o original preserva o modelo salvo. Em teste com duas identidades, a segunda só lista e abre os próprios modelos.

### M02 · Começar um novo post a partir de um modelo próprio

**Depende de:** M01 e U01. **Entrada:** [criação de posts](../../components/admin/studio/AdminStudioList.tsx) e [canvas](../../lib/social/canvas.ts).

**Entrega.** Oferecer “Usar modelo” na criação, abrir uma nova peça independente e conduzir o foco ao primeiro campo editável. Conservar a proporção do modelo e a possibilidade de inserir um recurso da biblioteca.

**Aceite e prova.** Criar dois posts pelo mesmo modelo, trocar texto e imagem em um deles e exportar. O segundo post e o modelo permanecem como foram criados. A prévia e o PNG do primeiro refletem as substituições. Uma conta sem modelos consegue descobrir como guardar a primeira arte.

