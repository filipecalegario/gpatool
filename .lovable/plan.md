## Escopo

Trabalho exclusivamente na tela `/success` e no filtro do `dicas.txt`. Sem alterar prompts, templates, imagens ou lógica de geração.

## Arquivos modificados

1. **`src/routes/success.tsx`** — todas as mudanças de UI:
   - Trocar o parágrafo introdutório pelo novo texto.
   - Filtrar `dicas.txt` da lista `links` (tanto do `sessionStorage` quanto do fallback via `interaction_files`), para não aparecer nem baixar.
   - Adicionar botão discreto "Dicas de uso dos textos" ao lado do título "DOCUMENTOS".
   - Adicionar botão discreto "Dicas de uso das imagens" ao lado do título "IMAGENS".
   - Renderizar dois modais usando o `Dialog` do shadcn já presente no projeto (`@/components/ui/dialog`), com o conteúdo dos PDFs anexados transcrito como JSX estruturado (títulos, parágrafos, listas com ícones lucide discretos).

2. **`src/lib/tips-content.tsx`** (novo) — armazena o conteúdo dos dois pop-ups como componentes/constantes JSX. Mantém `success.tsx` enxuto e facilita edição futura do texto sem tocar em lógica.

Nada mais é tocado.

## Onde fica o conteúdo dos pop-ups

Hard-coded em `src/lib/tips-content.tsx` como JSX estático (texto curto, ~1 página cada, transcrito dos PDFs `Dicas_de_uso_dos_TXTs_final.pdf` e `Dicas_de_uso_das_IMGs_final.pdf`). Sem fetch, sem storage, sem dependência de backend. Editar o texto no futuro = editar esse arquivo.

## Como o `dicas.txt` deixa de ser entregue

O arquivo continua sendo gerado pela edge function (não vou mexer em `index.ts`), mas é **filtrado no cliente** em `success.tsx`, em dois pontos:

- Ao carregar do `sessionStorage`: `links.filter(l => l.name !== "dicas.txt")`.
- Ao carregar do fallback (`interaction_files`): mesmo filtro aplicado antes de gerar as signed URLs (evita até chamar `createSignedUrl` para ele).

Efeito: o usuário não vê nem baixa `dicas.txt`. `blog-mural.doc`, `redes-sociais.doc`, `metadata.json` e as imagens continuam intactos. O arquivo ainda existe no bucket (histórico preservado), mas fica invisível na UI — que é o comportamento pedido ("deixar de entregar", sem mexer em backend).

## Impacto no `generate-content`

**Nenhum.** A edge function, prompts, templates, composição de imagens e geração de textos não são tocados. Também não altero migrations nem policies.

## Comportamento dos modais

Usando `Dialog` do shadcn (já usa Radix por baixo), ganho de graça:
- fecha no botão X, ao clicar fora (overlay) e no Esc;
- foco preso, acessível, responsivo;
- rolagem interna via `max-h-[85vh] overflow-y-auto` no conteúdo;
- estilos do sistema (tokens semânticos do projeto), sem cores hardcoded;
- não abrem automaticamente — abertura só via `onClick` nos botões.

Botões discretos: `variant="ghost"` `size="sm"` com ícone `Info` (lucide), ao lado dos títulos "DOCUMENTOS" e "IMAGENS".

## Riscos

Baixíssimo. Mudança confinada a uma rota de leitura. `dicas.txt` só some da UI; o pipeline segue igual. Sem migração de dados, sem redeploy de função.
