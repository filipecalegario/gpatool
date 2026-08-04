# Substituir ilustração dos carrosséis na tela /success

Permitir que o usuário gere uma ilustração alternativa (com instrução própria) para cada um dos 4 carrosséis e, após comparar e confirmar, recompor **somente** aquela imagem final — mantendo textos, template, posições, cores e dimensões.

## 1. Como funciona hoje (verificado no código)

Pipeline em `supabase/functions/generate-content/index.ts`, em fases (`phase2` → `phase2a` → `phase2c` → `phase2b`):

- Cada carrossel recebe uma ilustração própria gerada pelo modelo de imagem (`google/gemini-2.5-flash-image`) a partir de `carousel_image_prompts[0..3]`, passando por `buildImagePrompt(prompt, imageStyle)`. Quando essa geração falha, o carrossel cai no fallback e reutiliza a ilustração do blog.
- A composição final é feita por `composeFromTemplate({ layoutKey, illustration, texts, brandLogo... })` em `compose-blog-topo.ts`, usando os layouts fixos (`style1_carousel1..4` / `style2_...`).
- O resultado é gravado em `generated-content/{user_id}/{interaction_id}/02-carrossel-N-4x5.png` e registrado em `interaction_files`.
- `interactions.metadata.composition_cache` guarda: `layoutStyle`, `blog_title`, `blog_subtitle`, `slide2`, `s3p1`, `s3p2`, `slide4Sources`, `carousel_prompts[]`, `illustration_path`.
- O **estilo gráfico** escolhido pelo usuário é lido de `preferences.communication_style` (nome de coluna legado mantido por compatibilidade de banco) e traduzido pelo mapa `IMAGE_STYLES` de `prompts.ts` em uma descrição visual — Fotografia realista / Ilustração 3D / Desenho manual. Não existe mais "estilo de comunicação" no produto; essa coluna hoje representa exclusivamente o estilo gráfico, e o valor já é copiado para `metadata.preferences`.

Dois pontos críticos:

1. **As ilustrações cruas dos carrosséis não são salvas.** Só existe `_illu.png` (ilustração do blog), que é apagada no fim de `phase2b`. Ou seja, hoje não há como mostrar "a ilustração atual" nem recompor sem regenerar.
2. Todo o resto necessário (textos, estilo, layout) **já está persistido** em `composition_cache` / `metadata.preferences`, então a recomposição isolada é viável sem tocar no pipeline de texto.

Front-end: `src/routes/success.tsx` lista arquivos via `interaction_files` + signed URLs, com cache em `sessionStorage`.

## 2. O que será alterado

**Backend (nova edge function `replace-illustration`)** — nenhuma alteração no fluxo de geração existente, exceto persistir as ilustrações de carrossel:

- `POST { interactionId, target: "carousel1|2|3|4", instruction }` → gera ilustração alternativa, grava em caminho fixo `_alt/carousel{N}.png` (sobrescrevendo qualquer tentativa anterior) e devolve signed URL. Não toca na imagem final.
- `POST { interactionId, target, action: "confirm" }` → baixa a alternativa, recompõe **apenas** aquele `02-carrossel-N-4x5.png` com `composeFromTemplate` usando exatamente os mesmos `layoutKey`/`texts`/`brandLogo` do cache, faz upsert no **mesmo `storage_path`**, sobrescreve `_illu_carousel{N}.png`, apaga a alternativa e devolve nova signed URL.
- `POST { interactionId, target, action: "discard" }` → apaga a alternativa temporária.
- Autorização: verifica que `interaction.user_id` é o chamador (token do usuário), nunca aceita caminho arbitrário de storage.

**Pipeline (`index.ts`) — mudança mínima e aditiva:**

- Cada carrossel passa a salvar em seu próprio arquivo a ilustração **efetivamente usada** na composição: `_illu_carousel1.png` … `_illu_carousel4.png`.
- Se um carrossel cair no fallback (ilustração do blog), grava-se uma **cópia** desses mesmos bytes no arquivo corrente daquele carrossel. O `_illu.png` do blog nunca é usado diretamente como arquivo corrente do carrossel 1.
- **Nada muda no ciclo de vida do `_illu.png`** — ele continua sendo criado e apagado exatamente como hoje.
- Registrar os caminhos em `composition_cache.carousel_illustration_paths`.
- Nenhuma mudança em prompts de texto, layouts, templates ou ordem de fases.

**Front-end (`src/routes/success.tsx` + novos componentes):**

- `ReplaceIllustrationButton` (ícone `RefreshCw`, tooltip "Substituir ilustração") ao lado do Baixar, exibido só para os 4 nomes de carrossel.
- `InstructionDialog`: título com o nome da imagem, texto de orientação, textarea, botão "Gerar alternativa" com spinner e botão desabilitado durante a chamada, X para fechar.
- `CompareDialog`: **ilustração atual isolada** x **ilustração alternativa isolada** (nunca a imagem final composta), rótulos "Atual"/"Alternativa", botões "Substituir ilustração" e "Gerar novamente" (volta ao dialog de instrução preservando o texto), X para fechar (descarta).
- Ao confirmar: atualiza o item na lista com a nova signed URL + cache-buster, regrava `sessionStorage`, fecha o modal.
- O botão **"Baixar tudo" não faz parte deste trabalho** (não existe hoje na tela). Como a substituição reescreve o mesmo `storage_path`, uma futura funcionalidade de download conjunto pega a versão nova automaticamente.

## 3. Detalhes técnicos

- **Identificação da ilustração por imagem:** chave `carousel1..4` → índice em `carousel_prompts`, arquivo `_illu_carousel{N}.png` e `layoutKey` correspondente ao `layoutStyle` do cache. Mapa único compartilhado no backend.
- **Preservação do estilo gráfico:** o prompt da alternativa segue exatamente a regra da geração original — `buildImagePrompt(carousel_prompts[N-1], IMAGE_STYLES[estiloGráficoDaInteração])`, com o estilo lido de `metadata.preferences` (fallback: preferências atuais do usuário). A instrução do usuário entra como bloco adicional ("ajuste solicitado"), sem substituir a descrição base nem o prefixo de estilo.
- **Armazenamento e higiene de storage (regra fixa):**
  - Uma única ilustração corrente por carrossel: `_illu_carousel{N}.png`, sempre sobrescrita na confirmação. Nunca se acumulam versões.
  - Uma única alternativa viva por carrossel: `_alt/carousel{N}.png`, caminho fixo. Gerar nova alternativa sobrescreve a anterior, então uma tentativa recusada nunca sobra.
  - Na confirmação, a alternativa vira a ilustração corrente e o arquivo em `_alt/` é removido em seguida.
  - Fechar qualquer modal sem confirmar dispara a ação `discard` (best-effort, não bloqueia o fechamento).
  - Limpeza automática de órfãs (queda de conexão, aba fechada, erro): a cada chamada da função para uma interação, ela lista `_alt/` daquela pasta e remove o que não estiver em uso ou tiver mais de 1 hora.
  - Alternativas nunca entram em `interaction_files`, portanto não aparecem na lista nem em downloads.
- **Recomposição:** reusa `composeFromTemplate` com os mesmos parâmetros — nenhuma coordenada, fonte ou cor é recalculada. Carrossel 4 recarrega a marca (logo do usuário ou placeholder) exatamente como em `phase2b`.
- **Estados de UI:** ocioso, gerando (spinner + botão travado), erro com mensagem e opção de tentar de novo, comparando, aplicando, sucesso (toast), cancelado (descarta).

## 4. Riscos e mitigação

- **Interações antigas** não têm `_illu_carousel{N}.png`: o botão "Substituir ilustração" fica **desabilitado**, com aviso de que o recurso está disponível apenas para conteúdos gerados após esta implementação. Não se regenera a ilustração antiga (ela poderia divergir da que foi realmente usada) nem se compara a imagem final composta com uma ilustração isolada.
- **Limite de CPU/memória da edge function:** uma única composição por invocação, igual às fases atuais.
- **Regressão no pipeline:** a mudança em `index.ts` é apenas gravação extra das ilustrações usadas; o caminho de texto, composição e o ciclo do `_illu.png` permanecem intactos.
- **Concorrência:** um pedido por imagem por vez, garantido no front pelo estado de carregamento.

## 5. Sequência de implementação

1. Persistir a ilustração efetivamente usada por cada carrossel em `_illu_carousel{N}.png` (inclusive nos casos de fallback) e registrar os caminhos no `composition_cache`.
2. Criar `replace-illustration` com a ação "gerar alternativa" e testá-la isoladamente.
3. Adicionar a ação "confirmar" (recomposição + upsert no mesmo `storage_path`) e comparar o PNG resultante com o original para confirmar layout idêntico.
4. UI: botão (com estado desabilitado para interações antigas) + modal de instrução.
5. UI: modal de comparação entre ilustrações isoladas, confirmação, "gerar novamente" e atualização da prévia/downloads.
6. Tratamento de erros, estados de carga e teste de ponta a ponta nos 4 carrosséis.

## 6. Já viável x depende de mudanças

- **Já viável com a estrutura atual:** toda a UI, a recomposição (o cache de textos e layout já existe), a geração de alternativa e o armazenamento temporário no bucket existente.
- **Depende de alteração:** persistir as ilustrações usadas por carrossel (`index.ts` + `composition_cache`) e a nova edge function. **Não é necessária** nenhuma migração de banco nem novo bucket.

## 7. Ponto em aberto

- Quer limite de tentativas de geração alternativa por imagem (custo de API), ou ilimitado?
