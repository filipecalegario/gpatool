Identifiquei o problema: o arquivo PNG correto já está no repositório e é idêntico ao anexo, mas o arquivo `.png.ts` embutido que o pipeline de geração usa ainda contém uma versão antiga em base64. Por isso a geração continua usando o layout anterior.

Plano de correção:
1. Regenerar `supabase/functions/generate-content/templates/style1_02-carrossel-4-4x5.png.ts` a partir do PNG atual `style1_02-carrossel-4-4x5.png`.
2. Conferir novamente que o conteúdo decodificado do `.png.ts` bate exatamente com o PNG anexado.
3. Republicar a função `generate-content`, porque a geração roda a partir do bundle publicado, não apenas do arquivo local.
4. Não alterar JSON, coordenadas, cores, dimensões, lógica de composição ou outras imagens.