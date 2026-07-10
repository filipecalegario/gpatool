## Plano — Atualização Estilo 1 (clever marfim)

### 1. Substituir 7 imagens PNG (mapeamento 1:1 pelos nomes)

| Upload | Destino |
|---|---|
| `template_estilo1-2.png` | `src/assets/templates/template_estilo1.png` |
| `style1_01-blog-topo-16x9-2.png` | `supabase/functions/generate-content/templates/style1_01-blog-topo-16x9.png` |
| `style1_02-carrossel-1-4x5-3.png` | `.../style1_02-carrossel-1-4x5.png` |
| `style1_02-carrossel-2-4x5-2.png` | `.../style1_02-carrossel-2-4x5.png` |
| `style1_02-carrossel-3-4x5-2.png` | `.../style1_02-carrossel-3-4x5.png` |
| `style1_02-carrossel-4-4x5-2.png` | `.../style1_02-carrossel-4-4x5.png` |
| `style1_03-stories-9x16-2.png` | `.../style1_03-stories-9x16.png` |

Regenerar também os módulos base64 `.png.ts` correspondentes (é o que o pipeline realmente importa), mantendo os mesmos nomes de `export const`.

### 2. Ajuste de cor de texto (preto → marrom `#403324`)

Alterar `color` de `#000000` para `#403324` nos arquivos de layout do Estilo 1:

- `style1_layout.ts` (blog-topo): `blog_title`, `footer_project_date`
- `style1_carousel1_layout.ts`: todos os textos pretos
- `style1_carousel2_layout.ts`: `support_text_slide2`
- `style1_carousel3_layout.ts`: `slide3_paragraph1`, `slide3_paragraph2`
- `style1_carousel4_layout.ts`: `main_title` (o `references_summary` fica em `#717175` — não é preto, mantém)

Os `.json` espelho equivalentes (`style1_01-blog-topo-16x9.json`, `style1_02-carrossel-1..4-4x5.json`) recebem a mesma troca de cor para manter consistência.

**Stories (`style1_03-stories-9x16`)**: sem alteração de cor — permanece `#FFFFFF`.

### 3. Redeploy da Edge Function
Após as alterações, redeploy de `generate-content` para publicar as novas imagens embutidas e o novo `#403324`.

### O que NÃO muda
Caminhos, dimensões, coordenadas, fontes, pesos, tamanhos, pipeline de composição, prompts, JSON de zonas (exceto o campo `color`), RLS, DB, código de UI.

### Validação
- Confirmar substituição de cada um dos 7 PNGs (e respectivos `.png.ts`).
- Confirmar a troca `#000000 → #403324` apenas nos layouts listados.
- Confirmar Stories permanece branco.
- Verificar via preview que o Estilo 1 aparece com as novas imagens no onboarding/preferências e que uma geração de teste produz textos em marrom.
