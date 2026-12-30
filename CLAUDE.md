@AGENTS.md

<!-- VERCEL BEST PRACTICES START -->
## Best practices for developing on Vercel

These defaults are optimized for AI coding agents (and humans) working on apps that deploy to Vercel.

- Treat Vercel Functions as stateless + ephemeral (no durable RAM/FS, no background daemons), use Blob or marketplace integrations for preserving state
- Edge Functions (standalone) are deprecated; prefer Vercel Functions
- Don't start new projects on Vercel KV/Postgres (both discontinued); use Marketplace Redis/Postgres instead
- Store secrets in Vercel Env Variables; not in git or `NEXT_PUBLIC_*`
- Provision Marketplace native integrations with `vercel integration add` (CI/agent-friendly)
- Sync env + project settings with `vercel env pull` / `vercel pull` when you need local/offline parity
- Use `waitUntil` for post-response work; avoid the deprecated Function `context` parameter
- Set Function regions near your primary data source; avoid cross-region DB/service roundtrips
- Tune Fluid Compute knobs (e.g., `maxDuration`, memory/CPU) for long I/O-heavy calls (LLMs, APIs)
- Use Runtime Cache for fast **regional** caching + tag invalidation (don't treat it as global KV)
- Use Cron Jobs for schedules; cron runs in UTC and triggers your production URL via HTTP GET
- Use Vercel Blob for uploads/media; Use Edge Config for small, globally-read config
- If Enable Deployment Protection is enabled, use a bypass secret to directly access them
- Add OpenTelemetry via `@vercel/otel` on Node; don't expect OTEL support on the Edge runtime
- Enable Web Analytics + Speed Insights early
- Use AI Gateway for model routing, set AI_GATEWAY_API_KEY, using a model string (e.g. 'anthropic/claude-sonnet-4.6'), Gateway is already default in AI SDK
  needed. Always curl https://ai-gateway.vercel.sh/v1/models first; never trust model IDs from memory
- For durable agent loops or untrusted code: use Workflow (pause/resume/state) + Sandbox; use Vercel MCP for secure infra access
<!-- VERCEL BEST PRACTICES END -->

## Checks before saying a change is done

- `npm run check` runs the type check, the unit tests (`lib/**/*.test.ts`, Node test runner) and `scripts/check-admin.mjs` (pages, uploads and API routes against the running dev server).
- After changing the admin, uploads, API routes, case pages or the reel, run the `testador` agent (`.claude/agents/testador.md`) with what changed and the flow to try, and report its result. Do not report a change as done while a check fails.
- Admin routes read uploads only through `readForm` in `lib/admin/form.ts`, never `request.formData()`: every admin route passes through `proxy.ts`, which cuts bodies past `experimental.proxyClientMaxBodySize` in `next.config.ts` (keep it equal to `UPLOAD_LIMIT_MB`).

## Biblioteca de objetos do editor

- Todo objeto entra sozinho em Adicionar > Objetos e na busca do editor. `scripts/biblioteca/gerar.ts` roda em `npm run dev`, `npm test`, `npm run build` e à mão com `npm run biblioteca`, e grava `content/social/biblioteca.json` (não edite; faça commit dele).
- Objeto novo em imagem: um `.webp` com fundo transparente em `public/studio-resources/<pasta>/`. Pasta nova vira um grupo novo. Imagem sem transparência fica de fora e o comando avisa quais foram.
- Foto ou recorte do Pexels e do Unsplash (campo `source` em `studio-resources.json`, ou item de `content/social/recortes.json`) entra só nos modelos, nunca solto na busca ou em Objetos: a licença não permite oferecer a foto avulsa.
- Personagem de pintura antiga: `public/studio-resources/pinturas/` e `content/social/pinturas.json` (autor, obra, link e nichos). Só obra que o museu marca como domínio público (CC0); essas podem aparecer soltas em Objetos.
- Forma, texto ou tratamento de foto novo que um modelo usa: entra pela varredura dos modelos (`lib/social/libraryScan.ts`) se ainda não estiver em `ELEMENT_PRESETS`.
- O nome sai do arquivo. Para um nome melhor em português, use `content/social/biblioteca-nomes.json`.
- O menu Adicionar é organizado pelo que a coisa é (Fotos, Objetos, Ilustrações, Ícones, Formas e traços, Papel e texturas, Etiquetas e balões), nunca pelo pacote de onde ela veio. Item novo de `ELEMENT_PRESETS` entra em um grupo, e só em um, de `ELEMENT_DOCK_GROUPS`; o teste `addCatalog.test.ts` cobra. Letras com efeito têm a categoria `letras` e aparecem na ferramenta Texto. A busca e o menu leem a mesma lista (`lib/social/addCatalog.ts`).

## Melhores modelos por nicho

- A tela Modelos, o Início e Meus posts mostram primeiro o que serve ao nicho escolhido. A ordem é curadoria, em `lib/social/nicheRanking.ts` (`BEST_PACKS`). Pacote novo: olhe as capas em cada nicho e ponha o pacote nos nichos em que ele fica entre os melhores; fora da lista ele só aparece em "Outros estilos".
- O nicho informado na spec de um modelo (`mesaTemplates.ts`) vira `madeFor`: nesse nicho, ele abre o pacote.

## Criar posts e pacotes

- Para criar, refazer ou criticar posts, modelos e pacotes, use o agente `criador-de-posts` (`.claude/agents/criador-de-posts.md`). Ele segue `docs/criar-posts/manual-completo-de-posts.md`: história antes de layout, cena que prova a frase, páginas ocupadas e tudo editável.
- Ao aprender uma regra nova com um pacote, some-a ao manual.

## Landing pages

- Para criar ou refazer uma landing, use o agente `landing` (`.claude/agents/landing.md`). Ele segue a skill `.claude/skills/landing-page-design` (instalada com `npx skills add elayadesign/ai-design-skills@landing-page-design`), com a tipografia e as cores da Colagem Editorial vencendo as regras visuais da skill.

## Skills de design e redes sociais

Skills de terceiros em `.claude/skills/` (origem e commit em `skills-lock.json`). São guias de ofício, não regras do produto: o pedido do Gutto, a marca do espaço e as convenções de `lib/social/` vencem.

- **Desenho do post:** `graphic-design-basics` (composição, hierarquia, tipografia, cor) e `social-media-graphic` (medidas e zonas seguras por rede). Use ao criar ou criticar modelos do Estúdio.
- **Texto e ideias:** `hook-generator`, `post-formatter`, `post-writer`, `content-matrix`, `niche-research`, `quote-post`, `post-scorer`, `pinned-comment`, `reels-scripting`, `newsletter-voice`, `voice-builder`.
- **LinkedIn e imagem por prompt:** `graphic-designer`, `gemini-carousel`, `gemini-infographic`, `youtube-thumbnail`, `profile-optimizer`, `analytics-dashboard`.

Ao usar aqui:

- Escreva em português do Brasil. As skills pedem inglês britânico e pensam no LinkedIn; o izibizi é para Instagram (1080×1350, 1080×1080 e 1080×1920).
- Um carrossel, post ou modelo do izibizi é código em `lib/social/`, editável no Estúdio. Só use `gemini-*` ou o caminho de imagem por IA quando o pedido for um prompt ou uma imagem solta.
- Não siga os estilos prontos delas (fundo escuro `#1a1a2e`, Inter, gradiente roxo, tons de azul): cada modelo parte de uma ideia e do visual do pacote.
- "CRITICAL: Auto-start" não se aplica: não abra o questionário da skill se o pedido já traz o que é preciso.
- `voice-builder` grava `about-me.md` e `voice.md` na raiz, e outras skills gravam em `outputs/`. Não faça commit desses arquivos. Apify e Gemini custam e exigem chave: só com o ok do Gutto.
- `graphic-design-basics` se chama `graphic-designer` na origem (`aicodedecode/awesome-muse-skills`); foi renomeada porque o pacote do charlie947 tem outra com o mesmo nome. Depois de um `npx skills update`, confira se as duas continuam separadas.
