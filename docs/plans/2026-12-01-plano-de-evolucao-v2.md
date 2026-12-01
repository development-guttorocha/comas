# Dot Comas — Plano de Evolução v2 (Do MVP ao Produto Completo)

Revisão de **1º de dezembro de 2026** (baseada na auditoria completa de `main` em `1c5f144`). Evolui o plano anterior ([`2026-11-28-plano-de-evolucao-do-comas.md`](./2026-11-28-plano-de-evolucao-do-comas.md)) incorporando a auditoria real de bugs em produção, o mapeamento de módulos reaproveitáveis do projeto original (`*.local.*`), a expansão prioritária de modelos e base visual, a arquitetura Mobile App-First e a ativação completa de Zernio + Google Calendar.

## Decisões de produto e prioridade confirmadas

- **Ordem de execução das 5 entregas:**
  1. **Entrega 1 — Explosão de Modelos de Post, Base Visual & Recorte** *(+ conexão da Identidade ao Canvas)*
  2. **Entrega 2 — Polimento Visual Unificado & Revolução Mobile App-First**
  3. **Entrega 3 — Integrações Ativas (Instagram via Zernio + Google Calendar G02/G03), Documentos Completos & Tela Início**
  4. **Entrega 4 — Superpoderes do Projeto Original, Inteligência Editorial & Limpeza do Legado**
  5. **Entrega 5 — Estabilização Completa, Performance & Fechamento de Bugs P0 Restantes**
  *(Pré-requisitos pontuais que desbloqueiam uma entrega anterior — como ligar a Identidade ao Canvas na Entrega 1 e ampliar o limite de upload Zernio para 25 MB na Entrega 3 — entram junto da respectiva entrega.)*
- **Busca ao vivo de fotos na Biblioteca:** **Openverse (CC0, sem chave, funcionando imediatamente)** + **Unsplash e Pexels** (configuráveis em `/admin/chaves`), sempre com espelhamento automático para Vercel Blob / Supabase Storage ao inserir na arte.
- **Instagram (Zernio) e Google Calendar:** **Ativos em uso real** — entram completos na Entrega 3.

---

## 1. Diagnóstico do estado atual (`1c5f144`)

O MVP já entrega criação no Estúdio com canvas em 3 camadas, roteiro editável, geração com IA (texto, áudio, foto de redação e link), Calendário em grade mensal/semanal, Documentos com BlockNote e lixeira de 30 dias, Estúdio de Vídeo em tela cheia, remoção de fundo local no navegador e backend pronto de Google OAuth e Zernio.

A auditoria do código identificou **4 bloqueadores principais**:

1. **Catálogo criativo reduzido:** apenas **6 modelos prontos** (`lib/social/starterTemplates.ts`, todos Carrossel 4:5 — 0 Stories, 0 Post Único), **5 paletas** (`lib/social/presets.ts`) e **23 recursos visuais** (`content/social/studio-resources.json`: 12 ícones em `.webp` sem recoloração, 6 ilustrações e 5 fotos).
2. **Mobile em lógica de site responsivo adaptado:** navegação por hambúrguer + ações principais presas em `⋯` (menu `TopActions` não fecha ao clicar em botões), telas **Meus posts** e **Vídeos** redesenhadas como *landing pages* com heros decorativos empurrando o acervo 2–3 telas para baixo, cards gigantes em coluna única, calendário sem mini-mês no mobile e drag-and-drop HTML5 quebrado no touch.
3. **Integrações e identidade desconectadas:**
   - **Zernio:** backend completo (`app/api/social/zernio/**`), mas zero botões na UI, limite de 4 MB (`lib/social/zernio/contracts.ts`) que rejeita carrosséis PNG, e página `app/(pt)/admin/integracoes/zernio/page.tsx` fora do `AdminShell`.
   - **Google Calendar:** apenas conecta e lista calendários (escopo somente leitura `calendar.calendarlist.readonly`; faltam G02 envio/remarcação e G03 leitura de compromissos externos).
   - **Identidade (`/admin/marca`):** edita paleta, tipografia, numeração e rodapé, mas o Estúdio lê apenas `theme.handle`.
   - **3 sistemas de cor conflitantes:** espresso Dot Comas (`#190701`), rosa legado (`#d9266f`, `#a61853`) e roxo legado (`#5440bb`, `#5b46e5`).
4. **Confiabilidade e módulos parados do projeto original:**
   - Bugs ativos: C01 (resposta atrasada sobrescreve edição), C02 (autosave falha em silêncio e entra em loop de 1,6s), C03 (falha do Supabase retorna `STARTER_POSTS`; `AdminReelsGallery` recria `reel_demo_clareza`), C04 (exclusão de mídia ignora posts na lixeira e Documentos), C05 (desync Roteiro ↔ Canvas), thumbnails HTTP 400 na timeline de Vídeos (`/_next/image` sem `remotePatterns`), `MuapiGeneratorDialog` enviando modelo de imagem em "Clipe IA", listener Spacebar 60fps em `ReelStudio`, e chamadas a `/api/admin/reel-tracks/*` (`.local.ts`, 404 em produção).
   - Módulos valiosos do projeto original parados em `*.local.*` ou parcialmente ligados (`CropDialog`, `ChartEditor`/`FlowEditor`/`ComparisonEditor`/`PanelEditor`, `lib/material/extract.ts`, `lib/caseDraft/fidelity.ts`, `AiProposal`, `CaseVersions`, `lib/media/captions.ts`, `lib/reel/freeToUse.ts` + `analyze.ts`, `AdminPending`).

---

## 2. Roadmap Detalhado em 5 Entregas

### Entrega 1 — Explosão de Modelos de Post, Base Visual & Recorte

**Objetivo:** Tornar o Estúdio completo para criação recorrente com grande variedade de modelos, ícones recoloríveis, ilustrações, fotos curadas + busca ao vivo e recorte interativo.

- [ ] **1.1 Conectar Identidade (`/admin/marca`) ao Canvas:**
  - Expor paleta dinâmica `"Minha Marca"` derivada de `SocialTheme` em `lib/social/canvas.ts` e `components/admin/studio/AdminStudioEditor.tsx`.
  - Respeitar `displayFont`, `showSlideNumbers` e `showFooterHandle` em `components/social/CanvasSlideView.tsx`.
  - Trocar a prévia legada (`SlideCanvas`) de `components/admin/AdminSocialBrand.tsx` por `CanvasSlideView`.
- [ ] **1.2 Expandir Modelos Prontos (6 → 32+) em `lib/social/starterTemplates.ts`:**
  - **16 Carrosséis 4:5 (4–7 páginas):** Repertório & Banca, Erro × Acerto (Mesa de Correção), Passo a Passo de Estudo, Checklist Salvável, Mito × Verdade, Anatomia de um Parágrafo, Guia de Conectivos/Vocabulário, Análise de Obra/Filme/Livro, Linha do Tempo Histórica, Dados & Estatísticas, Comparativo de Bancas (ENEM × FUVEST × VUNESP × UERJ), Dicionário/Conceito-Chave, Mini-Aula em 5 Telas, Sinais de Alerta, Bastidores/Narrativa Pessoal, Convite & Discussão.
  - **8 Posts Únicos 4:5:** Citação Editorial, Post-it da Prô, Tarja Manifesto, Mini-Dica em 1 Card, Erro × Acerto Rápido, Aviso/Cronograma de Prova, Lembrete Acolhedor, Termo do Dia.
  - **8 Stories 9:16:** Caixinha de Perguntas, Quiz/Enquete de Norma-Padrão, Dica Relâmpago (3 telas), Divulgação de Novo Post, Bastidores com Foto + Tarja, Checklist do Dia, Contagem Regressiva, Convite para DM/Aula.
  - Filtros rápidos por formato (`Carrossel` · `Post único` · `Stories`) e objetivo editorial.
- [ ] **1.3 Expandir Layouts de Slide (15 → 24+), Famílias (3 → 4) e Paletas (5 → 10+):**
  - Novos layouts em `lib/social/canvas.ts`: *Grande Número / Estatística*, *Linha do Tempo*, *Grade 2×2*, *Foto Full-Bleed com gradiente*, *Split 50/50*, *Ficha de Obra*, *Quiz A/B*.
  - Nova 4ª família visual (*Jornal / Revista*), **10 paletas curadas**, **"Salvar como Meu Modelo"** (M01/M02) e **"Adaptar para Story 9:16"** (T04).
- [ ] **1.4 Ícones Vetoriais Recoloríveis (12 WebP → 150+ SVG em PT-BR):**
  - Migrar ícones em `lib/social/resources.ts`, `content/social/studio-resources.json` e `components/admin/studio/StudioResourceLibrary.tsx` para SVG vetorial tintável (Lucide / Iconify sob MIT/ISC/CC0).
  - Persistir cor editável no elemento para recolorir com qualquer token da paleta/marca (R02).
- [ ] **1.5 Ilustrações, Grafismos & Fotos (Curado + Busca ao Vivo Openverse + Unsplash/Pexels):**
  - Ampliar catálogo local para **50+ ilustrações CC0** (Open Doodles, Open Peeps, CocoMaterial) + **40+ grafismos editoriais recoloríveis** (setas à mão, sublinhados, grifos, fitas adesivas, selos, molduras de caderno) + **60+ fotos e texturas curadas**.
  - Criar proxy server-side `/api/social/stock` integrando **Openverse (CC0, sem chave)** + **Unsplash e Pexels** (chaves configuráveis em `/admin/chaves`, com fallback limpo para Openverse), atribuição automática e espelhamento no Vercel Blob / Supabase Storage ao inserir na arte (garantindo exportação PNG sem erro de CORS).
- [ ] **1.6 Favoritos, Recentes e Coleções de Campanha:**
  - Persistir favoritos e coleções (ex.: *"Vestibular"*, *"Reta Final"*) no Supabase (U04/R03), acessíveis tanto na Biblioteca quanto no painel do Estúdio.
- [ ] **1.7 *(Projeto Original)* Recorte Interativo de Imagem (`CropDialog`):**
  - Ligar `useCropper()` (`components/admin/CropDialog.tsx` + `lib/mediaCrop.ts`) no inspetor de fotos do Estúdio e de Reels (proporções 4:5, 9:16, 1:1 e livre) e aplicar o recorte em `CanvasSlideView.tsx`, `compileDoc.ts` e exportação PNG/ZIP.

---

### Entrega 2 — Polimento Visual Unificado & Revolução Mobile App-First

**Objetivo:** Eliminar a aparência de "responsivo adaptado", unificar o visual Dot Comas e colocar o foco total nas tarefas principais com ergonomia nativa de aplicativo.

- [ ] **2.1 Unificação Visual Dot Comas:**
  - Consolidar 100% dos estilos nos tokens de `components/admin/admin.module.css` (`#F7F5F3` / `#FFFFFF` / `#190701`), removendo todos os hexadecimais legados rosa/roxo de `studioEditor.module.css`, `reelsGallery.module.css`, `documents.module.css`, `editorialCalendar.module.css` e `videoFullscreen.module.css`.
  - Corrigir ícone duplicado entre `Meus posts` e `Documentos` em `AdminShell.tsx`.
  - Corrigir `TopActions` para fechar automaticamente após acionar qualquer botão.
  - Remover **"Modo formulário"** (`/admin/carrosseis`) da navegação principal, convertendo posts legados suavemente ao abrir no Estúdio.
- [ ] **2.2 Navegação Mobile de Aplicativo (`AdminShell.tsx`):**
  - Substituir menu hambúrguer + `⋯` por **Bottom Tab Bar fixa** (`Início` · `Posts` · **`+` Criar** central elevado · `Calendário` · `Mais`) respeitando `env(safe-area-inset-bottom)`.
  - Tocar em **`+`** abre um **Action Sheet** limpo: *Criar com IA · Escolher Modelo · Post em Branco · Capturar Ideia · Novo Vídeo · Novo Documento*.
- [ ] **2.3 Redesign de `Meus posts` e `Vídeos` (Workspace de Produto):**
  - Remover o formato *landing page* (heros decorativos e compositores permanentes ocupando o topo).
  - Primeira dobra focada: busca + chips de etapa editorial (*Todos · Rascunho · Revisão · Pronto*) → **trilho horizontal compacto** de modelos ("Ver todos") → **grade 2 colunas** densa dos posts/vídeos da autora com menu contextual por toque.
  - Mover "Criar com IA" (texto, microfone, foto de redação, link) para um **sheet/modal focado**.
- [ ] **2.4 Estúdio de Posts Mobile (Canvas Protagonista):**
  - Barra superior minimalista em 1 linha (`←` · Desfazer/Refazer · Salvar · Exportar/Agendar).
  - Palco ocupando ~70% da viewport com **swipe horizontal entre slides** e **pinch-to-zoom**.
  - **Pílula contextual flutuante** ao tocar em texto/foto (*Editar · A-/A+ · Cor · Grifar · Recortar · Tirar Fundo · Excluir*) para resolver 80% dos ajustes sem abrir painel.
  - Dock inferior confortável com 5 itens (*Modelos · Texto · Recursos · Estilo · Páginas*) + **Bottom Sheet com alça de arrastar** (`40%` / `85%`).
- [ ] **2.5 Mobile App-First em Calendário, Vídeos, Documentos e Fotos:**
  - **Calendário:** faixa semanal horizontal deslizável com indicadores de pauta + expansão para **Mini-Mês compacto** + agenda do dia + Bottom Sheet **`+ Planejar neste dia`**.
  - **Vídeos:** barra superior de 1 linha, player 9:16 proporcional, reordenação da timeline por toque/botões (substituindo Drag-and-Drop HTML5) e Bottom Sheet único sem colidir com o rodapé.
  - **Fotos:** grade **3 colunas** (estilo galeria mobile) + chips horizontais de filtro + FAB de upload/câmera.
  - **Documentos:** barra de formatação aderente sem perder seleção no iOS Safari (`onPointerDown`) e popover inline de link (substituindo `window.prompt()`).
- [ ] **2.6 PWA Instalável:** `manifest.webmanifest`, ícones, `theme-color: #f7f5f3`, `display: standalone` e `viewport-fit=cover`.

---

### Entrega 3 — Integrações Ativas (Zernio + Google Calendar), Documentos & Início

**Objetivo:** Ativar publicação/agendamento real no Instagram via Zernio, fechar a sincronização com o Google Calendar (G02/G03) e conectar toda a rotina editorial.

- [ ] **3.1 Instagram via Zernio 100% na Interface:**
  - Envolver `app/(pt)/admin/integracoes/zernio/page.tsx` em `AdminShell` e criar seção **Integrações** (Zernio + Google Calendar) dentro de **Conexões (`/admin/chaves`)**.
  - Elevar `MAX_FORM_BYTES` em `lib/social/zernio/contracts.ts` e `app/api/social/zernio/schedules/route.ts` de **4 MB → 25 MB** para suportar carrosséis PNG completos.
  - Adicionar ação **"Agendar no Instagram"** no Estúdio (escolha de conta, data/hora e prévia da legenda) e badges de status (*Agendado · Publicado · Falhou* + atualizar/cancelar) no **Calendário**.
- [ ] **3.2 Google Calendar Completo (G02 + G03):**
  - Atualizar escopo OAuth em `lib/social/googleCalendar/oauth.ts` para `calendar.events` (mantendo opt-in explícito e fluxo de reautorização).
  - **G02:** enviar pautas planejadas ao Google Calendar com vínculo `google_event_id` para remarcar sem duplicar e indicador de estado (*Salvo no Comas* / *Sincronizado com Google* / *Pendente*).
  - **G03:** ler compromissos externos do Google no período visível e exibi-los na grade do Comas com deduplicação.
  - Fechar popover de remarcação ao salvar, permitir criar post/ideia direto pelo dia e adicionar verificação CSRF (`sameOrigin`) em `app/api/social/calendar/route.ts`.
- [ ] **3.3 Nova Tela `Início / Hoje`:**
  - Baseada no padrão de `components/admin/AdminPending.tsx` + P01/P02: continuar último trabalho, pautas desta semana, captura rápida de ideia em 5 segundos e alertas acionáveis (chaves vencendo, Google/Zernio desconectado, agendamentos falhos).
- [ ] **3.4 Documentos Completos (D02 + D03):**
  - Ativar autosave (reaproveitando `lib/documents/save.ts`), substituir imagens base64 de 512 KB por `MediaPicker` (`source="social"`) / `/api/social/media`, adicionar busca por título/corpo, etiquetas, fixar no topo, exportação Markdown e botão **"Transformar trecho em Post"** (gera rascunho no Estúdio vinculado à origem).
- [ ] **3.5 Remoção de Fundo Integrada em Fotos:**
  - Expor atalho direto em `components/admin/AdminSocialMedia.tsx` e adicionar botão **"Salvar em Fotos"** em `components/admin/BackgroundRemoval.tsx`.

---

### Entrega 4 — Superpoderes do Projeto Original, Inteligência Editorial & Limpeza

**Objetivo:** Portar os melhores módulos estacionados do projeto original para nuvem (Supabase + Blob) e remover o peso morto do site de portfólio.

- [ ] **4.1 Blocos Visuais de Infográfico no Estúdio:**
  - Criar renderizadores em `CanvasSlideView.tsx` e `compileDoc.ts` para `ChartEditor`, `FlowEditor`, `ComparisonEditor` e `PanelEditor` (100% client-side, corrigindo o achatamento atual em que `CaseChart` vira slide vazio).
- [ ] **4.2 Base de Repertório + Anti-Alucinação + Revisão Não-Destrutiva:**
  - Portar `lib/material/extract.ts` (`.pptx`/`.docx` já rodam em Node puro na Vercel; substituir `pdf-text.swift` por lib JS para `.pdf`) para alimentar Documentos/Briefings.
  - Portar `lib/caseDraft/fidelity.ts` (verificação determinística de números e citações contra a fonte) e o padrão de revisão por bloco/slide de `components/admin/AiProposal.tsx`.
  - Levar o menu `/` visual em grade (`components/admin/editor/InsertMenu.tsx`) para Documentos.
- [ ] **4.3 Histórico de Versões (30 snapshots) & Auto-Legenda/Alt-Text IA:**
  - Portar `components/admin/CaseVersions.tsx` para tabela `comas_versions` no Supabase (Posts e Documentos).
  - Portar `lib/media/captions.ts` para `lib/social/media.ts`, gerando `alt` acessível (usado no Zernio) e busca semântica por conteúdo das fotos.
- [ ] **4.4 Biblioteca de Áudio em Produção & "Print/Canva → Post Editável":**
  - Reativar `lib/reel/freeToUse.ts` + upload de música/narração no Estúdio de Vídeo usando Web Audio API no navegador + `lib/reel/analyze.ts` (BPM) + Vercel Blob/Supabase (eliminando dependência de `afconvert`/`.local.ts`).
  - Evoluir `/admin/estudio/importar-layout` para aceitar **upload direto de print/imagem** via Vision LLM gerando o formato de `lib/screenDesign/studioImport.ts` na nuvem.
- [ ] **4.5 Dicas Inteligentes no Estúdio:**
  - Revisão determinística de legibilidade/contraste/estouro (**A01**) e alternativas de título com a voz da autora (**A02**).
- [ ] **4.6 Limpeza Estrutural do Legado de Portfólio:**
  - Remover os 59 arquivos `*.local.*`, as 4 Server Actions legadas ainda ativas (`app/actions/{careerKit,lead,salarySurvey,locale}.ts`), os ~80+ componentes públicos órfãos (`components/{pages,recursos,servicos,sobre,artigos,curriculo,home,cases,guide}/`), `AdminGallery.tsx`, `CaseDraftPanel.tsx`, `StudioSlideCanvas.tsx` e o vazamento de tema escuro de `app/design-tokens.css`.

---

### Entrega 5 — Estabilização Completa, Performance & Fechamento de Bugs P0

**Objetivo:** Garantir 100% de confiabilidade de dados, exportação fiel e zero erros silenciosos em produção.

- [ ] **5.1 Salvamento & Proteção de Edição (C01 + C02):**
  - Sequence/revision guard em `AdminStudioEditor.tsx` e `AdminSocialReels.tsx` (nenhuma resposta atrasada sobrescreve edição mais nova).
  - Estado explícito de erro de autosave com pausa do loop de 1,6s e botão **"Tentar novamente"**; `useLeaveGuard` e autosave em Vídeos e Identidade.
- [ ] **5.2 Armazenamento & Proteção de Mídia (C03 + C04):**
  - Propagar falhas reais do Supabase sem mascarar com `STARTER_POSTS`; remover auto-recriação de `reel_demo_clareza`.
  - Proteger mídia referenciada em posts ativos, posts na lixeira (30 dias) e Documentos; paginar listagem do Vercel Blob (>250 itens) e remover truncamento silencioso de 200 itens.
- [ ] **5.3 Sincronia, Performance & Exportação PNG/ZIP (C05 + U05):**
  - Sincronização consistente Roteiro ↔ Canvas (preservar elementos livres e limpar roles deletados).
  - Endpoint individual `GET /api/social/posts?id=...` ao abrir um editor (sem baixar todos os posts).
  - Renderizar palco de exportação offscreen apenas sob demanda; adicionar `crossOrigin="anonymous"`, aguardar `document.fonts.ready` e `img.decode()`, com progresso e retry em falha.
- [ ] **5.4 Bugs Críticos de Vídeos:**
  - Corrigir thumbnails HTTP 400 na timeline (`remotePatterns` em `next.config.ts` ou renderização direta).
  - Corrigir `MuapiGeneratorDialog.tsx` para trocar o modelo padrão ao abrir com `kindFilter="video"`.
  - Corrigir `useEffect` do Spacebar sem deps (vazamento 60fps em `ReelStudio.tsx`), fazer IA de Reels respeitar `seconds` e `personality`, e evitar colisão de ID em `convertToReel()`.
- [ ] **5.5 Segurança & Resiliência de APIs:**
  - Adicionar `export const maxDuration = 60` em `app/api/social/generate/route.ts` e `app/api/social/muapi/route.ts`.
  - Atualizar modelo padrão Anthropic em `lib/social/ai.ts`, endurecer guarda SSRF em `seed_url`, preservar briefing em timeout (U03), e corrigir estado de erro + bloqueio de delete em massa de `source: "post"` em Fotos.

---

## 3. Critérios de Aceite por Entrega

- **Qualidade técnica:** `npm run check:types`, `npm test` e `npm run build` verdes; zero chamadas a rotas `.local.*` em produção; zero erros 400/404/500 no console ou Network.
- **Viewports obrigatórios:** validar em **360×780**, **390×844**, **768×1024** e **1440×900** (zero rolagem horizontal, alvos táteis ≥ 44 px, conteúdo principal acima da dobra no mobile).
- **Jornadas reais:** criar a partir de modelo, aplicar identidade, inserir ícone recolorido + foto da busca ao vivo + recorte, exportar PNG/ZIP fiel, agendar via Zernio e sincronizar no Google Calendar.
