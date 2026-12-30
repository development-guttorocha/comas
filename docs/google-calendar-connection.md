# Conexão e espelhamento com Google Calendar

Esta integração conecta a conta Google do espaço, permite escolher um calendário editável, exibe compromissos externos no calendário editorial e espelha automaticamente os posts agendados no Izibizi para a agenda do Google conectada. O calendário editorial próprio do Izibizi permanece independente e nunca perde agendamentos locais se o Google falhar.

## Regras de espelhamento

1. **Agendar / criar post com data** (`PATCH /api/social/calendar`, usado no Calendário editorial e ao agendar/publicar pelo Estúdio): cria um evento de dia inteiro (`[izibizi] <título>`) na agenda selecionada com `extendedProperties.private.comasPostId = <postId>` e grava o vínculo em `google_event_links`.
2. **Reagendar / recarregar (idempotência):** atualiza o mesmo evento via `PATCH` usando o `eventId` vinculado. Se o vínculo local não existir (ex.: perda temporária ou retry concorrente), busca primeiro por `privateExtendedProperty=comasPostId=<postId>` antes de criar, evitando duplicação. Se o evento tiver sido excluído manualmente no Google (`404` ou `410`), recria o evento limpo.
3. **Trocar o calendário escolhido:** ao reagendar um post cujo evento anterior estava em outro calendário, cria/atualiza no novo calendário e remove o evento antigo do calendário anterior.
4. **Remover a data (`plannedDate: null`) ou enviar o post para a lixeira (`DELETE /api/social/posts`):** **remove** o evento espelhado correspondente na agenda do Google e apaga o vínculo local (também limpa eventual evento órfão encontrado por `comasPostId`). Ao restaurar um post da lixeira que ainda tem `plannedDate`, o evento é recriado automaticamente.
5. **Token expirado/revogado, falta de escopo ou indisponibilidade do Google:** o agendamento (ou remoção de data) é **sempre preservado localmente no Izibizi**; a API retorna `googleSync` com status `error`, `needsReconnect` quando aplicável e mensagem acionável indicando reconexão em `/admin/integracoes/google`.

## Ativação e escopos OAuth

1. Aplicar `supabase/comas_google_calendar_connections.sql` antes de publicar o código. A tabela usa RLS, não expõe acesso direto a usuários e guarda apenas o refresh token criptografado (AES-256-GCM).
2. No Google Cloud, habilitar a **Google Calendar API**, configurar a tela de consentimento e criar um cliente OAuth do tipo **Aplicativo web**. Cadastrar exatamente a URI de retorno usada pelo ambiente, terminando em `/api/social/google/callback`. Se o aplicativo OAuth estiver em modo *Testing*, adicionar a conta Google de teste em *Test users*.
3. Configurar `GOOGLE_OAUTH_CLIENT_ID` e `GOOGLE_OAUTH_CLIENT_SECRET` nas variáveis da Vercel ou em Conexões (`/admin/chaves`). Na Vercel, `GOOGLE_OAUTH_REDIRECT_URI` é opcional (vale `https://<domínio de produção>/api/social/google/callback`) e `GOOGLE_CALENDAR_TOKEN_KEY` também (sem ela, a chave que cifra o token deriva do segredo de sessão; se esse segredo mudar, basta reconectar). Se definida, ela deve ser uma chave aleatória de 32 bytes em base64url, mantida estável. Nunca registrar os valores no repositório, no navegador ou em logs.
4. O fluxo usa código de autorização no servidor, `state` vinculado à sessão por cookie HttpOnly com validade de dez minutos, `access_type=offline`, `prompt=consent` e os escopos:
   - `https://www.googleapis.com/auth/calendar.calendarlist.readonly` (listar calendários editáveis)
   - `https://www.googleapis.com/auth/calendar.events` (ler compromissos externos e criar/atualizar/remover eventos espelhados)
   O callback valida que ambos os escopos foram concedidos (`GoogleScopeError` caso falte escrita).
5. A conta pode revogar o acesso no Google; o Izibizi também tenta revogar o token ao desconectar e sempre remove a cópia local.

Referências oficiais: [OAuth para aplicativos web](https://developers.google.com/identity/protocols/oauth2/web-server), [escopos da Calendar API](https://developers.google.com/workspace/calendar/api/auth) e [Calendar API Events](https://developers.google.com/workspace/calendar/api/v3/reference/events).
