# Comas × FigCraft: migração gradual do motor do Estúdio para Rust/WASM

Status: estratégia incremental, **não** requer trocar a aplicação, iniciar um segundo serviço de produção ou reescrever o Canvas.

## Base verificada

- Fonte FigCraft v0.17.0 inspecionada em `/Users/gustavorocha/Documents/Codex/2026-11-10/referenced-chatgpt-conversation-this-is-an/work/figcraft-0.17.0` no Mac do proprietário.
- Referências reais: `crates/engine/src/canvas/tools/drag.rs`, `crates/engine/src/cmd/arrange.rs`,
  `crates/engine/src/selection_behaviour_tests.rs`, `crates/ui-egui/src/panels/layers.rs`.
- FigCraft usa seleção múltipla com Shift + clique, seleção por área, transformação de grupo e reordenação de camadas.
- Licenças da cópia consultada: MIT e Apache-2.0; código copiado/portado futuramente exige respeitar aviso de copyright, licença e atribuição/NOTICE aplicáveis. Esta fase adapta apenas comportamento e padrões de UX, sem copiar código Rust.
- Comas atual: Next.js + React, persistência Supabase, `StudioCanvas` JSON, renderização pelo componente `CanvasSlideView`.

## Decisão de arquitetura

1. Manter **React** para interações, acessibilidade e responsividade da interface.
2. Manter **Next.js/Node.js** como backend de autenticação, mídia, calendário, posts e integrações.
3. Introduzir crate **Rust puro** para operações determinísticas do Canvas, inicialmente sem servidor, com a mesma lógica compilada para **WebAssembly** no navegador. Em tarefas realmente server-side, avaliar Rust como worker separado apenas quando houver benefício mensurável.
4. Continuar usando o mesmo formato JSON `StudioCanvas`; não migrar o banco nem converter documentos existentes.
5. Salvar um único passo no histórico por gesto/transformação concluído; drag mostra preview rápido sem criar centenas de entradas de Undo.
6. Suporte a mobile como critério de aceite: mouse, touch, ponteiro e teclado, sem depender de Shift no telefone.

## Etapas e critérios de migração

### Fase 0: interface e contrato em TypeScript — branch `codex/selection-multipla-estudio`

- Painel **Camadas** para selecionar objetos sobrepostos e trocar a ordem deles.
- Shift + clique no computador; modo **Selecionar vários** no celular e no Canvas.
- Grupo com caixa visual, movimentação conjunta e escala proporcional; alteração de tamanho de fonte e dimensões conforme proporção.
- Controles de avanço/recuo no empilhamento e atalhos tradicionais; operações no histórico existente.
- Testes unitários de bounds, transformações e ordenação.

### Fase 1: `comas-canvas-core` em Rust sem acoplamento à UI

- Implementar tipos serializáveis para `CanvasElement`, `Bounds`, seleção e comandos determinísticos:
  `selection.bounds`, `transform.move`, `transform.scale`, `layers.reorder`.
- Testar em `cargo test` com fixtures JSON importadas dos testes de TypeScript. Verificar igualdade geométrica e regras de proteção de limites e de tipos.
- O core não lê credenciais, acessa Supabase, emite rede ou modifica arquivos de projetos.

### Fase 2: binding WASM e feature flag

- Empacotar com `wasm-bindgen`/ferramenta equivalente, carregando sob demanda na tela do Estúdio.
- Adaptador TypeScript chama WASM e mantém fallback para o motor TypeScript em caso de ausência de WASM ou falha de carregamento.
- Rodar fixtures e testes de paridade em CI e perfis mobile/desktop; medir latência, tamanho baixado e memória antes de habilitar por padrão.
- Habilitar progressivamente, preservando rollback imediato por flag.

### Fase 3: operações avançadas

- Alinhamento, distribuição, bloqueio e agrupamento permanente, rotação conjunta e selecionar por área.
- Gradualmente avaliar o motor de vetores do FigCraft para tarefas de precisão e renderização, respeitando o formato e a licença.

## Limites e não objetivos nesta fase

- Não iniciar servidor Rust ou pagar hospedagem extra.
- Não importar a UI egui do FigCraft para dentro do React.
- Não alterar o modelo de persistência no Supabase.
- Não habilitar ferramentas ainda não validadas em produção.
- Sem perder edição individual, Undo, exportação de arte ou acesso touch.
