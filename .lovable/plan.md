
# Plano — Injeção real de PDFs no modelo (GPA-Tool)

## 1. Diagnóstico do estado atual

Hoje, em `supabase/functions/generate-content/index.ts` (linhas 419-423), o sistema só lê os **nomes dos arquivos** do bucket `papers` e injeta isso no `sourcesContext`. O modelo nunca vê o conteúdo dos artigos. Toda a "REGRA DE BASE FACTUAL" do `prompts.ts` opera sobre nomes de arquivos — daí a baixa fidelidade científica, o subuso de números e os erros bibliográficos relatados.

## 2. Solução proposta: input multimodal nativo do Gemini

O modelo já em uso (`google/gemini-2.5-flash`) aceita PDFs diretamente como blocos multimodais via Lovable AI Gateway, lendo **texto, tabelas, figuras e esquemas** nativamente — sem precisar de extrator de PDF rodando no edge (que de fato não roda bem em Deno/Workers).

Formato aceito pelo gateway no `messages[].content`:
```
{ type: "file", file: { filename: "artigo.pdf", file_data: "data:application/pdf;base64,..." } }
```

### Fluxo novo no edge function
1. Baixar cada PDF de `paperPaths` via `supabase.storage.from("papers").download(path)` (já temos service role).
2. Converter cada PDF para base64.
3. Montar a mensagem do usuário como array de blocos:
   - 1 bloco `text` com `USER_TRIGGER_MESSAGE` + marcação de qual é o **artigo principal** (o primeiro da lista) e quais são **secundários**.
   - N blocos `file` com os PDFs (ordem preservada: primeiro = principal).
4. `sourcesContext` no system prompt deixa de listar só nomes — passa a listar `1. PRINCIPAL: nome.pdf` / `2. SECUNDÁRIO: nome.pdf`, alinhado à ordem dos blocos `file`.

## 3. Sustentabilidade do envio de até 3 artigos

**É sustentável**, com ressalvas controláveis:

- **Janela de contexto:** Gemini 2.5 Flash tem 1M tokens de entrada. Um artigo científico típico (10-30 páginas, ~150 dpi) consome 5-15k tokens (texto) + ~258 tokens por página de imagem renderizada. 3 artigos densos ficam folgadamente dentro do limite.
- **Tamanho do payload HTTP:** 3 PDFs de até ~8 MB cada → ~32 MB em base64. O Lovable AI Gateway suporta. Se um usuário enviar PDFs muito pesados (escaneados), pode estourar — mitigamos com um limite por arquivo (ex.: 15 MB) validado no upload e no edge.
- **Latência e custo:** cada PDF aumenta o tempo da chamada de texto em alguns segundos e o custo por geração. Para 3 artigos isso é aceitável dado o objetivo do produto (qualidade científica). Hoje a chamada de texto é feita 1 vez por geração — não há multiplicação.
- **Tool calling + multimodal:** `gemini-2.5-flash` suporta PDF + tool calling na mesma chamada, então `contentPackTool` continua funcionando sem mudar o schema.

**Conclusão:** mantemos 3 artigos. Não recomendo limitar a 1.

## 4. Avaliação do prompt atual ("REGRA DE BASE FACTUAL")

O texto está bom em **intenção**, mas hoje opera no vazio (sem conteúdo real). Quando os PDFs passarem a chegar de fato, sugiro 2 ajustes pequenos no `buildSystemPrompt`:

a) Substituir "Use EXCLUSIVAMENTE os arquivos enviados" por uma formulação que reconheça que os PDFs estão **anexados nesta mesma mensagem** como blocos de arquivo, e que a ordem define principal vs. secundário (espelha o que o código vai montar). Isso reduz ambiguidade quando o modelo "vê" os PDFs.

b) Adicionar uma linha curta sobre **figuras/esquemas/tabelas**: "Quando o artigo principal contiver figuras, gráficos ou esquemas relevantes, descreva-os e/ou use seus dados quando isso aumentar a fidelidade — não os ignore." Hoje o prompt foca só em texto e números; o ganho de habilitar PDFs reais é justamente também ler as figuras.

Nada mais precisa mudar. As regras de ABNT, separação projeto×fonte, e priorização de quantitativos continuam válidas e ficam mais efetivas.

## 5. Mudanças concretas

**Arquivo: `supabase/functions/generate-content/index.ts`**
- Nova função `loadPapersAsParts(supabase, paperPaths)`: baixa do bucket `papers`, devolve `{ blocks: FileBlock[], summary: string }` onde `summary` é o novo `sourcesContext` com marcação PRINCIPAL/SECUNDÁRIO.
- Validação: rejeitar PDFs > 15 MB com mensagem clara ao usuário.
- Substituir o array `messagesForAI` para usar `content` como array de blocos no `role: "user"` (o `system` continua string).
- Tratamento de erro: se o download de qualquer PDF falhar, abortar a geração com erro explícito (não silenciar).

**Arquivo: `supabase/functions/generate-content/prompts.ts`**
- `buildSystemPrompt`: ajustes (a) e (b) descritos na seção 4.
- `USER_TRIGGER_MESSAGE`: adicionar uma frase apontando para os PDFs anexados ("Os artigos científicos estão anexados nesta mensagem como arquivos PDF, na ordem: principal primeiro, secundários depois.").

**Sem mudanças** em: schema `contentPackTool`, pipeline de imagens, layouts, composição, UI, banco de dados, RLS, buckets.

## 6. Validação após build

1. Gerar com 1 PDF real → conferir que números/amostras do PDF aparecem no blog/carrossel.
2. Gerar com 2 PDFs (1 principal + 1 secundário) → conferir que o secundário só aparece em trechos atribuídos.
3. Gerar com 3 PDFs → conferir tempo de resposta e ausência de erro 413/timeout.
4. Tentar enviar PDF > 15 MB → conferir mensagem de erro amigável.
5. Conferir logs do edge: `paperBlocks=N totalBytes=X` para diagnóstico.

## 7. Riscos e mitigação

- **Payload grande ocasional:** limite de 15 MB/PDF + erro claro.
- **PDF escaneado sem OCR embutido:** Gemini faz OCR multimodal nativamente, mas qualidade cai. Documentar no UI futuramente — não bloqueante agora.
- **Falha de download do storage:** abortamos a geração em vez de seguir sem o PDF (evita silenciosamente gerar conteúdo "no escuro" como hoje).

## 8. Arquitetura preservada

- Mesma edge function, mesmo modelo, mesmo schema de tool, mesmo pipeline de imagens, mesmos buckets.
- A mudança é localizada em **como a mensagem do usuário é montada** + 2 retoques de prompt.
