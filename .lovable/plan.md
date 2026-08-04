# Substituir ilustração dos carrosséis na tela /success

Permitir que o usuário gere uma ilustração alternativa (com instrução própria) para cada um dos 4 carrosséis e, após comparar e confirmar, recompor **somente** aquela imagem final — mantendo textos, template, posições, cores e dimensões.

## 1. Como funciona hoje (verificado no código)

Pipeline em `supabase/functions/generate-content/index.ts`, em fases (`phase2` → `phase2a` → `phase2c` → `phase2b`):

- Cada carrossel recebe uma ilustração própria gerada pelo modelo de imagem (`google/gemini-2.5-flash-image`) a partir de `carousel_image_prompts[0..3]`, passando por `buildImagePrompt(prompt, imageStyle)`.
- A composição final é feita por `composeFromTemplate({ layoutKey, illustration, texts, brandLogo... })` em `compose-blog-topo.ts`, usando os layouts fixos (`style1_carousel1..4` / `style2_...`).
- O resultado é gravado em `generated-content/{user_id}/{interaction_id}/02-carrossel-N-4x5.png` e registrado em `interaction_files`.
- `interactions.metadata.composition_cache` guarda: `layoutStyle`, `blog_title`, `blog_subtitle`, `slide2`, `s3p1`, `s3p2`, `slide4Sources`, `carousel_prompts[]`, `illustration_path`.

Dois pontos críticos:

1. **As ilustrações cruas dos carrosséis não são salvas.** Só existe `_illu.png` (ilustração do blog, usada como fallback e no Stories), e ela é **apagada** no fim de `phase2b`. Ou seja, hoje não há como mostrar "a ilustração atual" nem recompor sem regenerar.
2. Todo o resto necessário (textos, estilo, layout) **já está persistido** em `composition_cache`, então a recomposição isolada é viável sem tocar no pipeline de texto.

Front-end: `src/routes/success.tsx` lista arquivos via `interaction_files` + signed URLs, com cache em `sessionStorage`. **Não existe hoje um botão "Baixar tudo"** nessa tela.

## 2. O que será alterado

**Backend (nova edge function `replace-illustration`)** — nenhuma alteração no fluxo de geração existente, exceto persistir ilustrações:

- `POST { interactionId, target: "carousel1|2|3|4", instruction }` → gera ilustração alternativa, grava em caminho fixo `_alt/carousel{N}.png` (sobrescrevendo qualquer tentativa anterior) e devolve signed URL. Não toca na imagem final.
- `POST { interactionId, target, action: "confirm" }` → baixa a alternativa, recompõe **apenas** aquele `02-carrossel-N-4x5.png` com `composeFromTemplate` usando exatamente os mesmos `layoutKey`/`texts`/`brandLogo` do cache, faz upsert no mesmo `storage_path`, sobrescreve a ilustração corrente, apaga a alternativa e devolve nova signed URL.
- `POST { interactionId, target, action: "discard" }` → apaga a alternativa temporária.

- Autorização: verifica que `interaction.user_id` é o chamador (token do usuário), nunca aceita caminho arbitrário de storage.

**Pipeline (`index.ts`) — mudança mínima e aditiva:**

- Salvar cada ilustração de carrossel em `_illu_carousel{N}.png` (um arquivo por carrossel, sempre sobrescrito) e registrar os caminhos em `composition_cache.carousel_illustration_paths`. Custo de storage: 4 PNGs por interação, sem crescimento com o uso.
- Parar de apagar `_illu.png` no fim da `phase2b` (ele passa a ser a ilustração corrente do carrossel 1 quando não houver própria).

- Nenhuma mudança em prompts de texto, layouts, templates ou ordem de fases.

**Front-end (`src/routes/success.tsx` + novos componentes):**

- `ReplaceIllustrationButton` (ícone `RefreshCw`, tooltip "Substituir ilustração") ao lado do Baixar, exibido só para os 4 nomes de carrossel.
- `InstructionDialog`: título com o nome da imagem, texto de orientação pedido, textarea, botão "Gerar alternativa" com spinner e botão desabilitado durante a chamada, X para fechar.
- `CompareDialog`: ilustração atual x alternativa, rótulos "Atual"/"Alternativa", botões "Substituir ilustração" e "Gerar novamente" (volta ao dialog de instrução preservando o texto), X para fechar (descarta).
- Ao confirmar: atualiza o item na lista com a nova signed URL + cache-buster, regrava `sessionStorage`, fecha o modal.

## 3. Detalhes técnicos

- **Identificação da ilustração por imagem:** chave `carousel1..4` → índice em `carousel_prompts` e `layoutKey` correspondente ao `layoutStyle` do cache. Mapa único compartilhado no backend.
- **Preservação do estilo:** o prompt enviado ao NanoBanana continua passando por `buildImagePrompt(basePrompt, IMAGE_STYLES[prefs.communication_style])`; a instrução do usuário entra como um bloco adicional ("ajuste solicitado"), sem substituir a descrição base nem o prefixo de estilo.
- **Armazenamento temporário e higiene de storage (regra fixa):**
  - Um único arquivo de ilustração corrente por carrossel: `_illu_carousel{N}.png`. Nunca se acumulam versões — a confirmação **sobrescreve** esse arquivo (upsert no mesmo caminho).
  - Uma única alternativa viva por carrossel: `_alt/carousel{N}.png`, caminho fixo. Gerar nova alternativa **sobrescreve** a anterior, então uma tentativa recusada nunca sobra.
  - Na confirmação: a alternativa vira a ilustração corrente e o arquivo em `_alt/` é removido em seguida.
  - Ao fechar qualquer um dos modais sem confirmar, a UI dispara uma ação `discard` que apaga `_alt/carousel{N}.png` (best-effort, não bloqueia o fechamento).
  - Limpeza automática de órfãs (queda de conexão, aba fechada, erro): a cada nova chamada da função para uma interação, ela lista `_alt/` daquela pasta e remove tudo que não seja a alternativa em uso ou que tenha mais de 1 hora. Assim nenhuma alternativa abandonada persiste.
  - Alternativas nunca entram em `interaction_files`, portanto não aparecem na lista nem em downloads.

- **Recomposição:** reusa `composeFromTemplate` com os mesmos parâmetros — nenhuma coordenada, fonte ou cor é recalculada. Carrossel 4 recarrega a marca (logo do usuário ou placeholder) exatamente como em `phase2b`.
- **Downloads:** o `storage_path` não muda, então o download individual e qualquer "Baixar tudo" (existente ou futuro) pegam a versão nova automaticamente; basta gerar signed URL nova após a troca.
- **Estados de UI:** ocioso, gerando (spinner + botão travado), erro com mensagem e opção de tentar de novo, comparando, aplicando, sucesso (toast), cancelado (descarta).

## 4. Riscos e mitigação

- **Interações antigas** não têm ilustrações persistidas: a comparação mostra a imagem final atual como referência e a nova ilustração crua; a recomposição continua funcionando porque `composition_cache` existe. Se o cache estiver ausente, o botão fica desabilitado com aviso.
- **Limite de CPU/memória da edge function:** uma única composição por invocação, igual às fases atuais.
- **Regressão no pipeline:** as mudanças em `index.ts` são só gravação extra + remoção de um `remove()`; nada no caminho de texto/composição muda.
- **Concorrência:** um pedido por imagem por vez, garantido no front pelo estado de carregamento.

## 5. Sequência de implementação

1. Persistir ilustrações de carrossel e não apagar `_illu.png` (verificar por uma geração completa que nada mais mudou).
2. Criar `replace-illustration` com a ação "gerar alternativa" e testá-la isoladamente.
3. Adicionar a ação "confirmar" (recomposição + upsert) e comparar o PNG resultante com o original para confirmar layout idêntico.
4. UI: botão + modal de instrução.
5. UI: modal de comparação, confirmação, "gerar novamente" e atualização da prévia/downloads.
6. Tratamento de erros, estados de carga e teste de ponta a ponta nos 4 carrosséis.

## 6. Já viável x depende de mudanças

- **Já viável com a estrutura atual:** toda a UI, a recomposição (o cache de textos e layout já existe), a geração de alternativa e o armazenamento temporário no bucket existente.
- **Depende de alteração:** persistir as ilustrações cruas por carrossel (`index.ts` + `composition_cache`) e a nova edge function. **Não é necessária** nenhuma migração de banco nem novo bucket.

## 7. Dúvidas a confirmar

1. A tela /success hoje não tem botão "Baixar tudo" — devo criá-lo neste mesmo trabalho ou o requisito se refere a algo fora dessa tela?
2. Para interações já geradas (sem ilustração salva), aceita que a coluna "atual" mostre a imagem final composta em vez da ilustração crua?
3. Quer limite de tentativas de geração alternativa por imagem (custo de API), ou ilimitado?
