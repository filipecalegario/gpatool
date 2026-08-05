# Substituição de ilustrações (/success) + "Baixar tudo" no histórico

Duas etapas independentes:

- **Etapa A** — substituir a ilustração de cada carrossel, disponível **somente** na tela da geração atual (`/success`).
- **Etapa B** — no histórico (Preferências), trocar a reabertura de `/success` por um botão **"Baixar tudo"** (pacote único), tornando conteúdos antigos somente-leitura.

## 1. Como funciona hoje (verificado no código)

**Geração** — `supabase/functions/generate-content/index.ts`, em fases (`phase2` → `phase2a` → `phase2c` → `phase2b`):

- Cada carrossel gera ilustração própria (`google/gemini-2.5-flash-image`) a partir de `carousel_image_prompts[0..3]` via `buildImagePrompt(prompt, imageStyle)`. Se falhar, cai no fallback e reutiliza a ilustração do blog.
- A composição final usa `composeFromTemplate({ layoutKey, illustration, texts, brandLogo... })` (`compose-blog-topo.ts`) com layouts fixos (`style1_carousel1..4` / `style2_...`).
- Saída: `generated-content/{user_id}/{interaction_id}/02-carrossel-N-4x5.png`, registrada em `interaction_files`.
- `interactions.metadata.composition_cache` guarda `layoutStyle`, `blog_title`, `blog_subtitle`, `slide2`, `s3p1`, `s3p2`, `slide4Sources`, `carousel_prompts[]`, `illustration_path`.
- **Estilo gráfico:** lido de `preferences.communication_style` (nome de coluna legado; hoje representa exclusivamente o estilo gráfico) e traduzido por `IMAGE_STYLES` em `prompts.ts` — Fotografia realista / Ilustração 3D / Desenho manual. O valor é copiado para `metadata.preferences`.
- **As ilustrações cruas dos carrosséis não são salvas.** Só existe `_illu.png` (do blog), apagada ao fim de `phase2b`.

**Fluxos que abrem `/success` hoje (dois):**

1. `src/routes/processing.tsx:80-82` — após a geração, grava `sessionStorage["gpa-links-{id}"]` e navega para `/success?id=...`. **Fluxo legítimo.**
2. `src/routes/preferences.tsx:149-176` (`openDownloads`) — para conteúdos antigos, gera signed URLs, grava o mesmo `sessionStorage` e navega para `/success?id=...`. **É este o direcionamento a remover.**

`/success` só valida `id` na search; qualquer URL colada com um `id` válido do próprio usuário abre a tela.

**ZIP:** não existe hoje. Nenhum arquivo `.zip` é gerado ou armazenado; `interaction_files` só contém docs e PNGs finais. Não há dependência de zip no projeto.

## 2. Etapa A — Substituir ilustração (somente geração atual)

**Pipeline (`index.ts`) — mudança mínima e aditiva:**

- Cada carrossel salva a ilustração **efetivamente usada** em `_illu_carousel1.png` … `_illu_carousel4.png`. Em caso de fallback, grava-se uma **cópia** dos bytes usados; o `_illu.png` do blog nunca é usado diretamente como arquivo corrente do carrossel 1.
- O ciclo de vida do `_illu.png` permanece inalterado.
- Caminhos registrados em `composition_cache.carousel_illustration_paths`.
- Esses arquivos **não** entram em `interaction_files` (são internos).

**Nova edge function `replace-illustration`:**

- `POST { interactionId, target: "carousel1|2|3|4", instruction }` → gera alternativa em `_alt/carousel{N}.png` (caminho fixo, sobrescreve tentativa anterior) e devolve signed URL. Não toca na imagem final.
- `POST { ..., action: "confirm" }` → recompõe **apenas** aquele `02-carrossel-N-4x5.png` com `composeFromTemplate` usando os mesmos `layoutKey`/textos/marca do cache, faz upsert no **mesmo `storage_path`**, sobrescreve `_illu_carousel{N}.png`, apaga a alternativa e devolve nova signed URL.
- `POST { ..., action: "discard" }` → apaga a alternativa.
- Autorização: confere que `interaction.user_id` é o chamador; nunca aceita caminho arbitrário de storage.
- Prompt da alternativa: `buildImagePrompt(carousel_prompts[N-1], IMAGE_STYLES[estiloGráficoDaInteração])`, com o estilo lido **exclusivamente** de `metadata.preferences` daquela interação — nunca das preferências atuais do usuário, que podem ter mudado após a geração original. A instrução do usuário entra como bloco adicional ("ajuste solicitado"), sem substituir a base nem o prefixo de estilo. Se o estilo não estiver no metadata (interação antiga), a substituição fica indisponível para aquela interação.

**Higiene de storage (regra fixa):**

- Uma ilustração corrente por carrossel, sempre sobrescrita na confirmação — sem versões acumuladas.
- Uma alternativa viva por carrossel, em caminho fixo; recusada nunca sobra.
- Fechar modal sem confirmar dispara `discard` (best-effort).
- A cada chamada, a função lista `_alt/` da pasta e remove órfãs com mais de 1 hora (queda de conexão, aba fechada, erro).
- Alternativas e ilustrações internas nunca entram em `interaction_files`.

**UI (`src/routes/success.tsx` + novos componentes):**

- `ReplaceIllustrationButton` (`RefreshCw`, "Substituir ilustração") ao lado do Baixar, só nos 4 nomes de carrossel.
- `InstructionDialog`: orientação + textarea + "Gerar alternativa" (spinner, botão travado).
- `CompareDialog`: **ilustração atual isolada** x **alternativa isolada** (nunca a imagem final composta), com "Substituir ilustração" e "Gerar novamente" (preserva o texto digitado). Fechar descarta.
- Ao confirmar: nova signed URL + cache-buster no item, regrava `sessionStorage`, toast de sucesso.
- Se a interação não tiver `_illu_carousel{N}.png` (conteúdo anterior à implementação), o botão fica **desabilitado** com aviso. Não se regenera a ilustração antiga.

## 3. Etapa B — "Baixar tudo" no histórico e fim da reabertura de /success

**Preferências (`src/routes/preferences.tsx`):**

- Remover `openDownloads` e o `navigate({ to: "/success" })`. Cada item do histórico passa a ter apenas **"Baixar tudo"**, com estado de carregamento por interação.
- O botão chama a nova função de empacotamento e dispara o download do ZIP (`gpa-conteudo-{data}.zip`), sem navegar para outra tela.
- Nenhuma prévia individual de imagem, nenhuma ação de geração ou substituição no histórico.

**Empacotamento — criado sob demanda, no clique:**

- Nada de ZIP pré-armazenado: evita duplicar storage e ficar desatualizado quando uma ilustração é substituída. O pacote é montado na hora, a partir do estado atual dos arquivos.
- Nova edge function `download-bundle` (`POST { interactionId }`): valida o dono, lê `interaction_files` daquela interação, baixa cada `storage_path` do bucket, monta o ZIP em memória e devolve o binário (ou uma signed URL de um objeto temporário, se o tamanho exigir).
- **Quais arquivos entram:** exclusivamente os registrados em `interaction_files`. Isso já exclui por construção `_illu.png`, `_illu_carousel{N}.png` e tudo em `_alt/`, que nunca são registrados.
- Filtro adicional de segurança, espelhando a UI: ignorar `dicas.txt` e qualquer nome iniciado por `_` ou sob `_alt/`.
- Se o ZIP for gravado temporariamente no bucket, é apagado logo após gerar a signed URL curta (ou coletado pela mesma rotina de limpeza de órfãos).

**Acesso a `/success` — restringir à geração atual:**

- `/success` só é a tela da geração atual quando existir o marcador `sessionStorage["gpa-fresh-{id}"]`, gravado por `processing.tsx` ao concluir a geração — controle de front-end, na própria aba.
- Sem esse marcador (URL colada, link antigo, nova sessão), a tela mostra um aviso curto — "Este conteúdo já foi concluído; baixe-o pelo histórico" — com link para Preferências, e o botão "Substituir ilustração" não é exibido nem habilitado.
- `replace-illustration` valida apenas que a interação pertence ao usuário autenticado. **Sem** verificação de janela por `interactions.updated_at` e **sem** token adicional: esse tipo de prazo bloquearia indevidamente quem permanece mais tempo na tela, recarrega a página, ou quando `updated_at` é alterado por outro processo.

## 4. Riscos e mitigação

- **Interações antigas** sem ilustrações persistidas: botão desabilitado + aviso; nada é regenerado nem comparado contra a imagem composta.
- **Tamanho do ZIP / limites da edge function:** poucos arquivos por interação (docs + ~6 PNGs). Se o limite de memória apertar, cair para a variante "grava ZIP temporário e devolve signed URL".
- **Perda de acesso ao histórico:** a Etapa B remove uma rota de visualização; por isso o "Baixar tudo" precisa estar funcionando antes de remover `openDownloads` (ordem da sequência abaixo).
- **Falso negativo no gate de /success:** recarregar a página ou demorar na tela deve continuar funcionando — o marcador fica em `sessionStorage` (sobrevive a reload na mesma aba), sem expiração por tempo e sem depender de datas do banco.
- **Gate apenas no cliente:** aceito por decisão de projeto. A proteção real continua sendo a checagem de propriedade no servidor, que impede qualquer usuário de alterar arquivos de outra pessoa.
- **Regressão no pipeline:** a mudança em `index.ts` é apenas gravação extra; texto, composição e o ciclo do `_illu.png` permanecem intactos.

## 5. Sequência de implementação

**Etapa A**
1. Persistir a ilustração usada por carrossel em `_illu_carousel{N}.png` (inclusive fallback) e registrar caminhos no `composition_cache`.
2. Criar `replace-illustration` com a ação "gerar alternativa" e testá-la isoladamente.
3. Adicionar "confirmar" (recomposição + upsert no mesmo `storage_path`) e comparar o PNG resultante com o original.
4. UI: botão (desabilitado em interações antigas) + modal de instrução.
5. UI: modal de comparação entre ilustrações isoladas, confirmação e atualização da prévia/download.

**Etapa B**
6. Criar `download-bundle` (ZIP sob demanda a partir de `interaction_files`) e validar o conteúdo do pacote.
7. Trocar o botão do histórico por "Baixar tudo" e remover `openDownloads`/navegação para `/success`.
8. Adicionar o gate de "geração atual" em `/success` (marcador `gpa-fresh-{id}` gravado por `processing.tsx`) e o aviso para acessos fora desse contexto.
9. Testes de ponta a ponta: geração nova → substituição nos 4 carrosséis → downloads individuais → histórico → "Baixar tudo" refletindo a imagem substituída.

**Publicação**

As Etapas A e B são desenvolvidas e testadas separadamente, mas **a publicação acontece uma única vez, ao final**. A Etapa A não é publicada isoladamente. Só publicar depois de validar em conjunto: substituição de ilustrações na geração atual, persistência das ilustrações isoladas, gate da `/success` pelo marcador, remoção da reabertura de conteúdos antigos, botão "Baixar tudo", ZIP correto, downloads individuais e pelo histórico, e o arquivo oficial atualizado após uma substituição.

## 6. Já viável x depende de mudanças

- **Já viável:** toda a UI, a recomposição (cache de textos/layout já existe), a geração da alternativa e o armazenamento temporário no bucket atual.
- **Depende de alteração:** persistir ilustrações por carrossel, as duas novas edge functions e o gate de `/success`. **Não é necessária** migração de banco nem novo bucket.
