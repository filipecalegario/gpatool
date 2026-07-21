# Plano — título ≤80 caracteres, sem truncamento

## 1. Viabilidade de 80 chars nos layouts

Verificado — cabe com folga nos dois estilos:

- **Blog Topo (16:9)** — zona 640×390, `fontSize` 60 → `minFontSize` 42, `allowWrap: true`, `lineHeight` 1.05. Em 42px, ~26 chars/linha → 80 chars ≈ 3–4 linhas × ~44px = **~176px** (390 disponíveis).
- **Carrossel 1 (4:5)** — zona 880×175, `fontSize` 55 → `minFontSize` 36, `allowWrap: true`, `lineHeight` 1.05. Em 36px, ~44 chars/linha → 80 chars ≈ 2 linhas × ~38px = **~76px** (175 disponíveis).

O `shrink_to_fit` continua como rede se aparecer alguma palavra excepcionalmente longa.

## 2. Arquivos modificados (11)

Runtime (lidos pelo edge):
1. `supabase/functions/generate-content/templates/style1_layout.ts` — `maxChars: 75` → `80`.
2. `supabase/functions/generate-content/templates/style2_layout.ts` — idem.
3. `supabase/functions/generate-content/templates/style1_carousel1_layout.ts` — idem.
4. `supabase/functions/generate-content/templates/style2_carousel1_layout.ts` — idem.

JSONs-espelho (consistência documental):
5. `supabase/functions/generate-content/templates/style1_01-blog-topo-16x9.json`
6. `supabase/functions/generate-content/templates/style2_01-blog-topo-16x9.json`
7. `supabase/functions/generate-content/templates/style1_02-carrossel-1-4x5.json`
8. `supabase/functions/generate-content/templates/style2_02-carrossel-1-4x5.json`

Prompt + validação:
9. `supabase/functions/generate-content/prompts.ts` — descrição de `blog_title`: "no máximo 80 caracteres, contando espaços; formulação completa, nunca interrompida ou incompleta."
10. `supabase/functions/generate-content/index.ts` — normalização, validação + 1 retry pontual, aplicados em **todo** ponto de origem do pack.
11. `supabase/functions/generate-content/compose-blog-topo.ts` — remover clamp do título e aplicar normalização localmente.

## 3. Normalização antes da medição

Antes de qualquer verificação de `.length`, o título passa por:

```ts
function normalizeTitle(s: string): string {
  return s.trim().replace(/\s+/g, " ");
}
```

Isso evita retries causados por espaços iniciais, finais ou quebras de linha.

## 4. Disposição de normalizeTitle em compose-blog-topo.ts

Para não criar dependência circular nem importar `index.ts` no compositor, a normalização será **local** em `compose-blog-topo.ts`, como função utilitária no próprio arquivo:

```ts
function normalizeTitle(s: string): string {
  return s.trim().replace(/\s+/g, " ");
}
```

No ramo `blog_mural.title` / `blog_mural.main_title`:

```ts
text = normalizeTitle((xt.main_title ?? opts.blogTitle) ?? "");
```

Nenhum novo import entre `index.ts` e `compose-blog-topo.ts`.

## 5. Garantia de invariante: título ≤80 antes de qualquer composição

Como o compositor deixa de truncar, **nenhum título com mais de 80 caracteres pode chegar ao renderer**. Para garantir isso independentemente da origem do pack, será criada em `index.ts` uma função única:

```ts
async function ensureTitleWithinLimit(pack): Promise<pack>
```

Ela executa: `normalizeTitle(pack.blog_title)` → se `.length > 80`, dispara **1 retry pontual** → normaliza de novo → se ainda `> 80`, lança erro explícito.

Essa função é chamada como **gate obrigatório** em todos os pontos de origem do pack, antes que ele alimente qualquer composição de imagem ou geração de `.doc`:

- **Fluxo principal** — logo após o parse do tool call do modelo.
- **Cache hit** — logo após ler o pack do cache/storage, antes de reaproveitá-lo. Isso cobre packs antigos gerados sob o limite de 75 que porventura contenham títulos que, sem o truncamento do compositor, passariam íntegros. Se o pack em cache já respeita ≤80, a função é no-op (sem chamada ao modelo).
- **Qualquer fluxo alternativo** que reconstrua ou reidrate o pack antes da composição (ex.: reprocessamento, regeneração parcial de imagens).

Como consequência, o único caminho para as funções de composição (`composeFromTemplate`, `composeBlogTopo`) passa por `ensureTitleWithinLimit`. O compositor confia na invariante e não precisa re-validar.

## 6. Como funciona o retry pontual

```text
pack.blog_title = normalizeTitle(pack.blog_title)
if (pack.blog_title.length > 80):
    retryed = await callModel(retryPrompt, blogTitleOnlyTool)  // texto-only, sem PDFs
    retryed = normalizeTitle(retryed)
    if (retryed.length > 80):
        throw Error("Título gerado ultrapassa 80 caracteres após retry.")
    pack.blog_title = retryed
```

- Segunda `tool` mínima em `prompts.ts`: `blogTitleOnlyTool` com `{ blog_title: string }`.
- Mensagem: system curto + "O título anterior foi: `<X>` (`<N>` caracteres). Reescreva-o com no máximo 80 caracteres, mantendo a mesma ideia central, como uma formulação completa e autossuficiente."
- **Não** reenvia PDFs. **Não** reprocessa o pacote. Preserva subtítulo, blog_text, slides, prompts de imagem.
- Falha na 2ª tentativa: propaga como erro da edge function (mesmo caminho já tratado no frontend).

## 7. Remoção do truncamento no compositor

Em `compose-blog-topo.ts`, no ramo `blog_mural.title` / `blog_mural.main_title`, trocar

```ts
text = clampChars(xt.main_title ?? opts.blogTitle, zone.maxChars, false);
```

por

```ts
text = normalizeTitle((xt.main_title ?? opts.blogTitle) ?? "");
```

`shrink_to_fit` continua ativo — reduz fonte se necessário, mas **nunca corta**. Os outros ramos de `clampChars` (subtítulo, slides 2/3/4, project name) ficam intactos.

## 8. Impacto

- **Desempenho:** nulo no caminho feliz (normalização + `.length`). No retry: uma chamada extra, texto-only, curta (~1s), sem PDFs.
- **Tempo de geração:** +~1s apenas quando o título vem >80 (esperado <5% dos casos). Cache hits são no-op salvo quando o pack antigo excede 80.
- **Estabilidade:** aumenta — hoje o compositor corta silenciosamente; passa a falhar de forma explícita e rara.
- **Custo:** desprezível.

## 9. Fora do escopo

Backend/banco, prompts de outros slides, templates PNG, dimensões, fontes, `fitBehavior`, pipeline de imagens, stories, blog_text, subtítulo, frontend.
