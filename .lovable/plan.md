## Diagnóstico

Os novos PNGs do Estilo 2 já estão corretos no repositório:

- Os 6 arquivos `supabase/functions/generate-content/templates/style2_*.png` foram sobrescritos com os uploads.
- Os 6 módulos `style2_*.png.ts` (base64 usado em runtime pela Edge Function) foram regenerados e batem em tamanho com os PNGs atualizados.
- Nenhum código, JSON de layout ou caminho foi alterado.

O problema é que a Edge Function `generate-content` empacota esses base64 no bundle no momento do deploy (via `import` estático dos `.png.ts`). Enquanto a função não for reimplantada, o servidor continua rodando o bundle anterior, com as imagens antigas — foi isso que apareceu na sua geração de teste.

## Correção

1. Reimplantar apenas a função `generate-content` (usando `supabase--deploy_edge_functions`), sem tocar em código, JSON ou PNGs.
2. Confirmar via logs que o novo deploy foi carregado (novo `booted`).
3. Pedir que você rode uma nova geração de teste no preview e valide se o Estilo 2 agora aparece com as artes novas em blog-topo, carrossel-1..4 e stories.

Se após o redeploy alguma imagem ainda parecer antiga, provavelmente é cache do CDN/navegador sobre um PNG já persistido de uma geração anterior — nesse caso basta uma nova geração (novo `id` de saída) ou hard refresh.

## Observação

Nenhuma alteração em código, JSON, layouts, prompts, banco ou RLS. A ação é exclusivamente um redeploy da Edge Function existente.
