# Comas — arquitetura de experiência consistente entre Posts e Vídeos

Referência: [Issue #25](https://github.com/development-guttorocha/comas/issues/25).

## Princípio

**A arte/vídeo é protagonista.** A pessoa deve reconhecer o Estúdio do Comas,
independentemente do tipo de conteúdo, mas sem perder ferramentas específicas
da mídia. **Não** unificar os dois motores de renderização nem forçar layouts
e funcionalidades incompatíveis.

| Padrão comum | Estúdio de Posts | Estúdio de Vídeo |
| --- | --- | --- |
| Cabeçalho e salvamento | Nome, status, voltar, baixar | Nome/status na barra do admin, salvar e ações de vídeo |
| Dock contextual | Modelos, texto, elementos, camadas e mídia | Cenas, música, ajustes, IA e timeline |
| Palco central | Arte/canvas editável | Preview React/GSAP com play/pause/seek/loop |
| Painel contextual | Texto, propriedades e camadas | Inspetor da cena, trilha e configurações |
| Navegação inferior | Páginas e miniaturas | Timeline com clipes, transições, duração e waveform |
| Mobile | Dock inferior + bottom sheets | Dock inferior + bottom sheets |
| Alternância de edição | Ferramentas simples e avançadas | Rápida/detalhada sobre o mesmo ReelDoc |

## Decisão da primeira entrega

- Somente **Reels sociais** passam a usar o novo layout.
- O novo dock **aciona controles existentes**: Cenas abre o inspetor, Música
  abre seletor de trilha, Ajustes abre formato, cor, movimento e título,
  IA abre o diálogo já existente, Timeline recolhe/expande a navegação.
- Selecionar clipe na timeline abre seu inspetor; fechar um painel não altera
  a cena nem interrompe o player.
- A edição **Detalhada** continua disponível no seletor, usando o mesmo
  documento/salvamento, embora seu workspace interno ainda deva convergir
  visualmente em uma etapa seguinte.
- O layout antigo do editor de vídeo dos **cases de portfólio** foi preservado.
- O Estúdio de Posts não foi alterado.
- Nenhuma funcionalidade do Concat, Rust ou exportação de MP4 foi introduzida
  nesta etapa; o pacote ZIP Concat permanece apenas como opção técnica.

## Regressões obrigatórias

- Não perder seleção/ordenação de cenas, drag e trim, transições, waveform,
  sincronização em batidas, áudio, formato, IA, salvamento nem preview.
- Mobile 360×780, 390×844 e 412×915: sem rolagem horizontal, painel
  contextual com fechamento acessível, alvos do dock ≥44 CSS px.
- Desktop 1280×800, 1440×900, 1920×1080: preview e timeline não devem
  disputar indevidamente o espaço; o painel lateral não pode empurrar
  a timeline para fora do viewport.
- O teste manual no navegador deve incluir abrir/fechar cenas, música e
  ajustes; recolher/reabrir timeline e alternar rápida/detalhada.

## Próxima fatia

Convergir visualmente o modo Edição detalhada com o mesmo shell
(nav, preview, timeline, painel) sem simplificar seus controles. Reduzir a
duplicação de CSS entre os estúdios ao extrair componentes compartilháveis
em vez de transplantar o motor ou o modelo de dados de Posts para Vídeos.
