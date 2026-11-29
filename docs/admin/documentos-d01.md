# D01 · Documentos do Comas

O menu **Documentos** abre a lista do espaço admin, com os documentos recentes primeiro. **Novo documento** reserva um documento editável no banco. O editor reutiliza os blocos de escrita do editor de cases e aceita títulos, parágrafos formatados, links, listas com ou sem numeração e imagens.

O botão **Salvar** envia a edição atual. Se a autora editar durante a gravação, o editor termina de salvar a edição mais recente antes de indicar **Salvo**. Se a resposta se perder, **Tentar novamente** confirma a mesma gravação antes de enviar novas edições. Ao sair com alterações pendentes, é possível salvar ou guardar uma cópia neste navegador, por documento e conta. Ao reabrir, a autora pode recuperar ou descartar essa cópia. Uma revisão concorrente exige reabrir a versão salva antes de reaplicar a cópia.

## Dados e ativação

- Aplicar `supabase/comas_documents.sql` no Supabase de teste, validar o percurso abaixo e então aplicar a mesma migração no ambiente de destino antes de ativar a versão correspondente do código. A migração cria a tabela e o índice de Documentos. Cases e posts existentes seguem seus fluxos e dispensam migração de dados.
- O espaço usa as contas autorizadas do admin do Comas, que hoje compartilham um único acervo. A API autoriza cada gravação pelo cookie de sessão e pela origem do pedido. As páginas revalidam a sessão antes da leitura. No banco, apenas o servidor acessa a tabela com `service_role`, e as roles `anon` e `authenticated` ficam sem acesso direto.
- Imagens PNG, JPEG, GIF e WebP de até 512 KB podem ser incluídas no próprio documento. Elas são privadas e seguem o registro que as contém. Retirar uma imagem e salvar retira seu conteúdo da versão persistida. Imagens incluídas por URL dependem da fonte externa. Cada gravação aceita até 3 MB.
- Se o banco estiver indisponível ou a tabela estiver ausente, a lista e o detalhe mostram erro com opção de tentar novamente. A criação usa o mesmo identificador nas novas tentativas enquanto a lista está aberta.

## Percurso de revisão

1. Entre com uma conta admin e abra **Documentos** no menu.
2. Crie **Plano editorial de dezembro**. Cole um texto com título, link, trecho em negrito e lista. Insira uma imagem pelo menu `/` ou pela área de transferência.
3. Salve, volte à lista e reabra o documento. Confira a ordem dos blocos, o link, a formatação e a imagem.
4. Induza uma falha na gravação, continue editando e use **Tentar novamente**. Reabra o documento para confirmar a última edição.
5. Edite, saia por um link interno usando **Guardar cópia e sair** e reabra. Use **Recuperar**, confira o conteúdo e salve.

## Verificação local

A migração foi executada duas vezes em PostgreSQL local (PGlite). As permissões foram verificadas com `anon`, `authenticated` e `service_role`. O percurso funcional no Chromium usou as rotas reais do Next.js com um adaptador local para as operações do PostgREST. Foram verificadas criação sem duplicatas, reabertura com conteúdo rico, edição durante gravação, perda da resposta após a gravação, recuperação ao sair e conflito entre duas contas admin. O registro de post usado como referência permaneceu idêntico. A validação visual com o CSS completo ficou pendente por uma restrição do Chromium no sandbox.
