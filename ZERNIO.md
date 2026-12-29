# Integração do izibizi com a Zernio

O izibizi mantém a edição e o calendário editorial, e a Zernio executa a publicação. O MVP usa REST com `fetch` no servidor. O SDK oficial `@zernio/node` usa o mesmo contrato e pode substituir o adaptador. A [integração MCP do Codex](https://zernio.com/codex) usa as permissões concedidas ao assistente e tem um fluxo próprio de OAuth.

## Ativação

Cada espaço do izibizi tem a própria chave, perfil e conta do Instagram, salvos nas Conexões dele, e só agenda os próprios posts. `ZERNIO_APP_ORIGIN`, `ZERNIO_CONNECT_ENABLED` e `ZERNIO_SCHEDULING_ENABLED` são do deploy e valem para todos os espaços. Um espaço novo não usa a chave da Vercel: ela fica só para o espaço principal.

1. Aplique `supabase/social_zernio.sql` depois dos schemas do Estúdio e da lixeira. Use o armazenamento Supabase já associado ao izibizi. O calendário local continua disponível sem a integração.
2. Configure `ZERNIO_API_KEY` como segredo server-side (nas variáveis da Vercel ou em Conexões, `/admin/chaves`). `ZERNIO_PROFILE_ID` é opcional: sem ele o izibizi usa o perfil padrão que a chave enxerga (`GET /v1/profiles`). Restrinja a chave ao perfil e aos recursos necessários. `ZERNIO_APP_ORIGIN` é opcional na Vercel: sem ele vale o domínio de produção do projeto.
3. Com autorização do proprietário, habilite `ZERNIO_CONNECT_ENABLED=true` e abra `/admin/integracoes/zernio` com uma conta que seja dona do espaço. O Instagram precisa ser Business ou Creator. O botão inicia consentimento para publicação. O callback verifica o estado e consulta a API para confirmar a conta. A reconexão de contas existentes pode ser administrada no dashboard da Zernio.
4. Determine se o workspace permite escritas na API sem violar a restrição de custo. Com uma única conta do Instagram conectada, ela é usada automaticamente; com mais de uma, configure `ZERNIO_INSTAGRAM_ACCOUNT_ID`. Use `ZERNIO_SCHEDULING_ENABLED=true` somente após autorizar as escritas. O padrão dos dois controles é desativado.
5. Para receber eventos, configure `ZERNIO_WEBHOOK_SECRET` no servidor e o mesmo valor na assinatura da Zernio, limitado ao perfil. O destino é `/api/social/zernio/webhook` para o espaço principal e `/api/social/zernio/webhook?espaco=<id>` para os outros, cada um com o `ZERNIO_WEBHOOK_SECRET` salvo nas Conexões do próprio espaço. Eventos usados são `post.scheduled`, `post.published`, `post.partial`, `post.failed` e `post.cancelled`. A rota responde 204 após persistir a projeção.

[Conexão de contas](https://docs.zernio.com/guides/connecting-accounts) · [Chaves com escopo](https://docs.zernio.com/multi-tenant#scoped-api-keys) · [Webhooks](https://docs.zernio.com/webhooks) · [Limites e escritas](https://docs.zernio.com/guides/rate-limits)

## Contratos para o Estúdio e o calendário

Integração sob `/api/social/zernio` com sessão de quem é dono do espaço ativo. As mutações de navegador exigem a origem canônica. O webhook usa autenticação por assinatura própria.

| Método e caminho | Contrato |
| --- | --- |
| GET `/accounts` | `state` é `unconfigured`, `disconnected` ou `connected`. Retorna IDs e nomes de usuário, `canConnect` e `canSchedule`. |
| POST `/connect` | Inicia o consentimento. Retorna `authUrl` de destino validado. |
| GET `/connect/callback` | Confirma conta e permissão de publicação após validar cookie de estado. |
| POST `/schedules` | Multipart com `id` UUID estável, `studioPostId` persistido, `accountId`, `caption`, `confirm=schedule` (com `scheduledFor` ISO com fuso) ou `confirm=publish_now` (`scheduledFor` opcional para registro local) e 1–20 campos `images` PNG/JPEG na ordem do carrossel. |
| GET `/schedules?from=…&until=…` | Intervalo UTC semiaberto de até 62 dias. Devolve até 200 agendamentos e `truncated`. Intervalos menores podem ser consultados quando houver truncamento. |
| GET `/schedules/{id}` | Consulta a projeção local por ID de operação. |
| POST `/schedules/{id}/refresh` | Reconcilia via REST e devolve a projeção. Use quando o envio tiver resultado incerto ou a atualização estiver atrasada. |

A projeção contém `id`, `studioPostId`, `accountId`, `scheduledFor`, `status` e `statusUpdatedAt` (e `platformPostUrl` quando a publicação imediata já devolve o link do Instagram). O calendário pode associar a operação pelo UUID e o Estúdio pelo `studioPostId`. O calendário deve manter seus dados locais e apresentar o estado da entrega à parte. Se a integração estiver desconectada, desativada ou indisponível, o fluxo editorial e a exportação continuam disponíveis.

O Estúdio já captura as páginas finais para PNG/ZIP. Para conectar a interface depois de estabilizar a outra frente, use os arquivos capturados e comprima em JPEG quando necessário para caber no limite. Peça confirmação explícita de conta, horário (ou envio imediato) e conteúdo. No agendamento (`confirm=schedule`), o servidor exige pelo menos 10 minutos de antecedência; na publicação imediata (`confirm=publish_now`), o envio usa `publishNow: true` com timeout estendido e trata `status: "failed"` em respostas `207` como falha terminal. O cliente deve preservar a operação original ao repetir a mesma solicitação. Uma tentativa de resultado incerto deve ser reconciliada antes de criar outra operação.

[Criação e agendamento](https://docs.zernio.com/posts/create-post) · [Idempotência](https://docs.zernio.com/guides/idempotency) · [Mídia para Instagram](https://docs.zernio.com/platforms/instagram/media)

## Dados e operação

O Supabase guarda IDs, horários, estado e uma impressão do payload para conferir reenvios. Webhooks guardam apenas o ID do evento, destino e transição. A Zernio recebe os arquivos finais e a legenda. O envio valida e reencoda imagens para remover metadados. A retenção no fornecedor depende da configuração de privacidade do perfil. Os logs do izibizi usam códigos próprios, sem conteúdo editorial ou segredos.

A API devolve `402 provider_billing_required` quando a Zernio exige faturamento e preserva `Retry-After` nas respostas aplicáveis. Em falha ambígua, `externalId` permite buscar a operação e `Idempotency-Key` protege contra duplicação no intervalo documentado. O izibizi encerra reenvios automáticos fora de uma margem conservadora de 23 horas. Trate `pending_confirmation` como uma operação que ainda precisa ser consultada após erro de envio. Para falhas de webhook, a consulta manual é o caminho de recuperação. Analytics, reagendamento, cancelamento e envio em lote são extensões do contrato.

[Retenção na Zernio](https://docs.zernio.com/security/zero-content-retention) · [Ciclo de vida](https://docs.zernio.com/guides/post-lifecycle) · [Preços](https://docs.zernio.com/pricing/social)
