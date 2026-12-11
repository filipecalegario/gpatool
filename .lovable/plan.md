# Trocar .doc (texto plano) por .docx de verdade

Objetivo: os arquivos de texto passam a abrir corretamente no Word, com acentos e formatação mínima. Conteúdo textual idêntico ao de hoje. Prompts, imagens, layouts, telas e limites não mudam.

## O que muda para o usuário
- Novas gerações entregam `blog-mural.docx` e `redes-sociais.docx`.
- Gerações antigas continuam baixando seus `.doc` como hoje (a tela de resultados, o histórico e o "Baixar tudo (.zip)" usam o nome gravado no banco para cada arquivo, então não precisam de lógica nova).
- As dicas de uso passam a citar `Blog-mural.docx` e `Redes-sociais.docx`.

## Arquivos alterados
1. `supabase/functions/generate-content/docx.ts` (novo) — duas funções pequenas, `buildBlogDocx(...)` e `buildSocialDocx(...)`, que retornam os bytes do `.docx` (via `npm:docx`, `Packer.toBuffer`).
2. `supabase/functions/generate-content/index.ts`
   - Bloco das fases (`phase2b`, usando `meta.doc_pack`, ~linha 500) e bloco final (~linha 956): trocar `blog-mural.doc` / `redes-sociais.doc` por `.docx`, mime `application/vnd.openxmlformats-officedocument.wordprocessingml.document`, gerando os bytes com as funções acima. `dicas.txt` e `metadata.json` iguais.
   - `doc_pack` passa a guardar também os campos estruturados (título, subtítulo, texto, fontes, post, slides, stories) além das strings atuais, para o `.docx` ser montado na `phase2b` sem nova chamada à IA. As strings `blogDoc`/`socialDoc` continuam sendo montadas igual (compatibilidade com interações em andamento: se faltar a parte estruturada, o `.docx` é montado a partir das strings, um parágrafo por bloco).
3. `src/components/usage-tips.tsx` — apenas os dois rótulos `.doc` → `.docx`.

Sem mudanças em `success.tsx`, `preferences.tsx` e `resend-interaction` (já são genéricos pelo nome do arquivo). As descrições `blog-mural.doc` nos JSON de templates são só comentários internos e ficam como estão.

## Formatação
- Blog: título em negrito e maior; subtítulo em itálico; texto dividido em parágrafos nas linhas em branco; rótulo "Fontes (ABNT)" em negrito, seguido das fontes (uma por parágrafo).
- Redes sociais: rótulos em negrito (Post principal, Carrossel, Slide 1 a Slide 4, CTA, Fontes, Stories) e conteúdo em parágrafos normais.
- Fonte padrão do Word, sem cores nem imagens. Texto em UTF-8 nativo do formato, garantindo acentos.

## Memória (limite de recursos)
- A geração do `.docx` ocorre na `phase2b` só depois que as composições de imagem daquela fase terminam e os bytes/Images foram liberados (mesma posição atual dos docs).
- Cada documento é gerado, enviado e descartado em sequência (não ficam os dois na memória ao mesmo tempo). São arquivos de poucos KB.
- `npm:docx` é importado de forma dinâmica (`await import`) apenas nesse ponto, para não pesar no carregamento das outras fases.
- Verificação: rodar uma geração completa e conferir nos logs da função que a `phase2b` termina sem erro de limite de recursos, e abrir os dois `.docx` gerados para checar acentos e formatação.
