# Conexão Google Calendar

Esta entrega conecta a conta Google e guarda a escolha de um calendário editável. Ela não cria nem lê eventos. O calendário editorial próprio do Comas continua independente.

## Ativação futura

1. Aplicar `supabase/comas_google_calendar_connections.sql` antes de publicar o código. A tabela usa RLS, não expõe acesso direto a usuários e guarda apenas o refresh token criptografado.
2. No Google Cloud, habilitar a Calendar API, configurar a tela de consentimento e criar um cliente OAuth do tipo **Aplicativo web**. Cadastrar exatamente a URI de retorno usada pelo ambiente, terminando em `/api/social/google/callback`.
3. Configurar `GOOGLE_OAUTH_CLIENT_ID` e `GOOGLE_OAUTH_CLIENT_SECRET` nas variáveis da Vercel ou em Conexões (`/admin/chaves`). Na Vercel, `GOOGLE_OAUTH_REDIRECT_URI` é opcional (vale `https://<domínio de produção>/api/social/google/callback`) e `GOOGLE_CALENDAR_TOKEN_KEY` também (sem ela, a chave que cifra o token deriva do segredo de sessão; se esse segredo mudar, basta reconectar). Se definida, ela deve ser uma chave aleatória de 32 bytes em base64url, mantida estável. Nunca registrar os valores no repositório, no navegador ou em logs.
4. Testar com uma conta autorizada no consentimento Google. Conectar, escolher um calendário, recarregar, cancelar um novo consentimento e desconectar. Validar também sessão expirada e indisponibilidade temporária do Google.

O fluxo usa código de autorização no servidor, `state` vinculado à sessão por cookie HttpOnly com validade de dez minutos, acesso offline e o escopo `calendar.calendarlist.readonly`. O escopo de eventos será solicitado de forma incremental quando a entrega de envio de pautas estiver pronta. A conta pode revogar o acesso no Google; o Comas também tenta revogar o token ao desconectar e sempre remove a cópia local.

Referências oficiais: [OAuth para aplicativos web](https://developers.google.com/identity/protocols/oauth2/web-server), [escopos da Calendar API](https://developers.google.com/workspace/calendar/api/auth) e [CalendarList.list](https://developers.google.com/workspace/calendar/api/v3/reference/calendarList/list).
