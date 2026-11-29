# Comas: editor rápido + Concat avançado (prova de conceito)

**Status:** conector experimental funcional via CLI local e API MCP do Concat.
**Não disponível ainda como editor avançado integrado ao navegador.**
Fonte: [jub0t/Concat](https://github.com/jub0t/Concat). Release validada: Concat 0.2.13.

## Decisão de produto

Dois modos de editar vídeo podem coexistir, com o **mesmo vídeo original preservado no Comas**:

| Editor rápido (atual) | Editor avançado (Concat) |
| --- | --- |
| Next.js, React e GSAP, cenas musicais em `ReelDoc` | Rust, Slint e pipeline nativo de vídeo |
| Criar e personalizar demoreels com IA e templates | Timeline multifaixa, cortes, transformações, keyframes, áudio e exportação |
| Preview imediato em navegador, mobile e desktop | Editor nativo separado, inicialmente desktop; no futuro serviço dedicado se viável |
| Fonte da verdade do projeto rápido | **Cópia derivada** e independente, não sobrescreve o projeto de origem |

A experiência desejada na UI é **Editar → Rápido | Avançado**. A entrada no avançado
não deve descartar nem alterar o Reel original; deve gerar uma nova revisão/arquivo.
**Não expor o seletor na UI antes de integrar a preparação dos arquivos e o motor de modo funcional.**



## Issue #20 — Transferência utilizável via ZIP (entrega incremental)

O Comas pode oferecer um caminho de ida e volta **sem hospedar o motor Rust**:

1. No admin do vídeo, expandir **Editor avançado (Concat) · Transferir uma cópia**.
2. **Baixar pacote para o Concat**. O navegador recolhe todas as mídias locais e
   mídias remotas permitidas (Vercel Blob/Supabase com CORS), incluindo a música;
   um ZIP contém `reel.json`, `concat-plan.json`, trilha, mídias e `manifest.json`.
   Se alguma mídia não puder ser acessada, o site mostra quais faltam e **solicita
   confirmação** antes de baixar um pacote parcial.
3. No Mac/PC com Concat autorizado e Comas instalado, na pasta do repo:

   ```sh
   CONCAT_BIN="/Applications/Concat.app/Contents/MacOS/concat" \
     npm run video:concat:import -- \
     --bundle "$HOME/Downloads/comas-meu-reel-concat.zip" \
     --out "$HOME/Documents/Comas - Concat"
   ```

   O importador valida nomes dos arquivos, tipos, tamanho, limite e versão,
   extrai apenas dados/mídias, cria **nova cópia** do projeto Concat, guardando
   os arquivos em `.comas-bundles` até a edição terminar.
4. Editar e exportar MP4 no Concat. Voltar ao mesmo Reel no Comas e escolher
   o MP4 em **Trazer o vídeo exportado de volta** (limite: 50 MB).
5. O arquivo é salvo pela API de mídia existente, e uma referência com nome,
   data, tamanho e URL é persistida em `ReelDoc.advancedRenders`, dentro do
   JSON do post no Supabase. A edição rápida permanece intocada e editável.

**Limites honestos:** não há ainda UI nativa web do Concat, sincronização
bidirecional de todos os objetos ou download automático pelo navegador do
programa Concat. O importador local precisa de Node.js, do repo Comas e de
um executável Concat confiável. Caminhos de mídia locais referenciados pelo
projeto devem continuar acessíveis. O ZIP máximo contém cerca de 125 MB
de mídias; cada arquivo no máximo 32 MB. O resultado MP4 tem limite 50 MB.
Nenhum binário AGPL, FFmpeg ou Whisper foi incorporado ao deploy Next.js.

**Segurança e regressão:** media remoto somente de origens permitidas;
não salvar tokens de URL no pacote; bloquear `../`, protocolos perigosos,
entradas ZIP inesperadas e mídias gigantes. Testes de ZIP sem vazamento,
extração e importação real por MCP, TypeScript/lint/build e QA desktop/mobile.
A opção de transferir é secundária e não interfere no Editor rápido.

## O que foi realmente testado

- Baixado release oficial macOS x86_64 v0.2.13 e verificado SHA-256 conforme o release;
  inspecionado código-fonte do mesmo repositório.
- Concat instalado apenas numa pasta **de laboratório isolada**, sem modificar a instalação
  do Comas ou o /Applications do Mac.
- `concat --version` e `concat --schema` executaram.
- `concat --mcp headless` serviu 50 ferramentas. Testadas `project_create`,
  `project_open`, `media_import`, `clip_add`, `title_add`, `clip_trim`,
  `edit_undo`, `project_save`, `export_start`, `export_status`.
- Projeto vertical 1080×1920 com imagem, dois textos editáveis e trilha M4A gerado a partir
  de Reel JSON de teste. Exportação MP4 360×640 a 15 fps comprovada, com cerca de 6 segundos.
- Adaptador existente: `lib/reel/concatBridge.ts` traduz beats para segundos, ordem,
  texto, formato, imagens e áudio em um plano determinístico. CLI:
  `scripts/concat/import-reel.mjs`.
- Conversão real do Reel Plenno para Concat: **seis títulos editáveis e áudio**, mas as
  imagens de `/cases/plenno/` não estão presentes no `public/` deste checkout. O programa
  emitiu avisos e não inventou ativos.

## Executar a prova local

Requer uma instalação oficial do Concat cuja execução seja autorizada pelo macOS.
Não redistribuímos o executável ou o código do Concat dentro do repositório.

```sh
# Inspeção sem abrir o motor e sem criar arquivos
npm run video:concat:import -- --reel content/cases/plenno/reel.json --dry-run

# Transferência real para um NOVO projeto editável (sem sobrescrever o Reel original)
CONCAT_BIN="/Applications/Concat.app/Contents/MacOS/concat" \
  npm run video:concat:import -- \
  --reel content/cases/plenno/reel.json \
  --root "$PWD" \
  --out "$HOME/Documents/Comas - Concat"
```

O importador cria uma pasta Concat nova, com arquivo `project.concat` e dados auxiliares.
Não sobrescreve projetos existentes e não grava no banco do Comas. A mídia é procurada
apenas em arquivos locais dentro de `public/`; URLs externas ou caminhos fora dessa pasta
não são lidos. O progresso e limitações aparecem em JSON ao final.

## Fidelidade atual e o que ainda falta

| Conteúdo do Comas | Transferência para Concat |
| --- | --- |
| Cenas, tempo em beats, formato 9:16 ou 16:9 | Sim: timeline com segundos, proporção e 30 fps |
| Títulos, headings, números e listas | Sim: caixas de texto editáveis (com simplificações de layout) |
| Imagens presentes em `public/` | Sim: mídias e clipes independentes |
| Música local | Sim: arquivo M4A importado na trilha inferior e limitado à duração do Reel |
| Fontes, composição/grade e cores específicas | Parcial: estilo padrão, precisa de ajuste manual |
| GSAP, efeitos de entrada, mockups, animação por palavra | **Não**: recriar no Concat |
| Imagens remotas do portfólio ou Supabase | **Não**: ainda falta pacote de mídia/transferência |
| Editar no Concat e sincronizar de volta ao `ReelDoc` | **Não**: fluxo unilateral nesta fase |
| Edição avançada diretamente no navegador web | **Não**: Concat nativo exige binário/serviço Rust separado |

A experiência final de "Abrir no editor avançado" requer que o Comas entregue um **pacote
autocontido** com todas as mídias e metadados, e que uma integração local ou serviço autorizado
provisione o Concat. A Vercel não executa um programa macOS/Rust persistente nem acessa
automaticamente um programa local no computador do usuário.

## Licenças, privacidade e custo

- Concat: **AGPL-3.0-or-later** com possibilidade de licença comercial contratada à parte.
  Incorporar ou modificar o motor num serviço de rede ou produto fechado exige revisão
  jurídica das obrigações; não copiar código Rust para o Comas sem decisão de licença.
- O repositório do Concat cita também licenças de dependências e possíveis patentes de codecs.
- Não incluímos código AGPL, modelos, executáveis nem material protegido no PR. Somente
  um adaptador independente para a API pública.
- No macOS Intel de laboratório, o DMG oficial tinha assinatura ad hoc e **Gatekeeper
  rejeitou** a verificação de lançamento. O binário respondeu na CLI após conferência de
  hash, mas **não** foi desativada a proteção do sistema, nem instalada globalmente uma
  exceção. A instalação gráfica exigirá autorização do proprietário.
- O motor local não exige contratar serviço nem usar API paga. Um servidor Rust dedicado
  online, se escolhido depois, teria custo de infraestrutura e exigências de licença.
- Não expor MCP/JSON-RPC sem autenticação à internet. Projetos e arquivos devem ser isolados
  por usuário com limites de CPU, memória, duração, tamanho e autenticação.

## Próximas etapas sugeridas

1. Fazer pacote de transferência com mídias de Supabase/CMS, preservando licenças e referências,
   e validar fidelidade dos 13 tipos de cena contra o preview atual.
2. Criar **entrada explícita de Editor avançado** no Comas somente quando existir um caminho
   end-to-end para abrir o projeto Concat, com indicação das diferenças de fidelidade.
3. Testar formatos, áudio, fontes, transições, recursos, segurança e custo em desktop/mobile.
4. Se integração no navegador for indispensável, avaliar um trabalhador Rust dedicado com API
   autenticada, mantendo React como UI e **sem substituir o editor rápido**.
5. Avaliar a licença AGPL e os efeitos de uso remoto/distribuição antes de expor o motor em produção.

**Regra:** nenhum teste ou adoção do Concat pode modificar ou prejudicar o editor rápido,
os Reels já salvos, seus previews e sua reprodução pública.
