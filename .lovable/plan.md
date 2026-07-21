## Contexto

- Backend Lovable Cloud: saudável.
- Policies do bucket `papers`: corretas (INSERT permite `{user_id}/...`, que é exatamente o path usado).
- Requisição que falha: `POST storage/v1/object/papers/...` com `Failed to fetch` — sem status HTTP, ou seja, o navegador **abortou antes de receber resposta**. Não é RLS, não é CORS de servidor, não é 4xx/5xx.
- O `INSERT` na tabela `interactions` (mesmo host Supabase) funciona no mesmo instante — então a rota até o Supabase está viva.
- Código de upload em `src/routes/home.tsx` não mudou recentemente.

Isso quase sempre é: extensão do navegador, service worker antigo em cache, ou proxy/rede intermediário derrubando a conexão multipart.

## Passo 1 — Diagnóstico do lado do usuário (sem mexer no código)

Peço para você, nesta ordem, até um deles funcionar:

1. Abrir o preview em **aba anônima** (janela privada) — isso desabilita extensões e ignora service worker em cache.
2. Se falhar, **desativar temporariamente a extensão de dark mode do Google Docs** e recarregar a aba normal.
3. Se falhar, testar em **outra rede** (hotspot 4G do celular) — descarta proxy/firewall corporativo.
4. Se falhar, testar em **outro navegador** (ex.: Firefox se está no Chrome).

Enquanto testa, abrir DevTools → aba **Network**, reproduzir o erro, clicar na requisição vermelha do `papers` e me mandar:
- O que aparece em **Status** (deve estar `(failed) net::ERR_...`).
- O texto exato do erro em **Response** / rodapé.

Esse código `net::ERR_...` diz exatamente o que abortou (`BLOCKED_BY_CLIENT` = extensão; `NETWORK_CHANGED` = rede; `CONNECTION_RESET` = proxy; etc.).

## Passo 2 — Correção, dependendo do que o Passo 1 mostrar

- **Se for extensão/rede** (`BLOCKED_BY_CLIENT`, `CONNECTION_RESET`, etc.): não há correção no app — é ambiente. Fim.
- **Se falhar em aba anônima + 4G + outro navegador** (ou seja, é o app): aí sim entramos em correção de código. Nesse caso o plano vira:
  1. Adicionar log detalhado no `catch` do upload em `src/routes/home.tsx` (nome do erro, mensagem, path, tamanho) e mostrar no toast, para termos evidência clara.
  2. Implementar **retry automático** (até 2 tentativas com backoff curto) para o `supabase.storage.from("papers").upload(...)`, cobrindo falhas transitórias de rede.
  3. Antes de subir, validar tamanho do PDF no cliente e avisar caso passe de um limite razoável (ex.: 15 MB), alinhado com o limite já usado no edge function.
  4. Se o path continuar problemático, testar upload sem `upsert: true` para descartar conflito no servidor.

Sem intervir no pipeline de geração nem em nada de backend — só na camada de UI/upload do `home.tsx`.

## Fora de escopo

- Não vou mexer em nada do `supabase/functions/generate-content/`.
- Não vou alterar policies, buckets, ou migrations.
- Não vou tocar em templates/prompts.
