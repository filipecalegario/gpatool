# Plano: ajustes de microcopy do GPA-Tool

## Objetivo
Atualizar textos explicativos e rótulos em quatro telas do protótipo para melhorar a clareza para o usuário final, sem alterar lógica, arquitetura ou pipeline de geração.

## Arquivos afetados
- `src/routes/login.tsx`
- `src/routes/onboarding.tsx`
- `src/routes/preferences.tsx`
- `src/routes/home.tsx`

## Mudanças específicas

### 1. Login (`src/routes/login.tsx`)
- Alterar o subtítulo abaixo do nome do app:
  - De: `"Divulgação científica automatizada"`
  - Para: `"Divulgação científica automatizada: Envie artigos e gere conteúdos para Blog e Redes Sociais, com um clique."`

### 2. Onboarding — Etapa 1 ("Sobre o seu projeto")
- Alterar o parágrafo introdutório:
  - De: `"Informações sobre seu projeto orientam o tom e o foco do conteúdo gerado."`
  - Para: `"Forneça as informações do projeto (ou instituição) através do qual você fará divulgação científica. Estas informações orientam o tom e o foco dos conteúdos gerados."`
- Alterar o placeholder do campo "Vieses a evitar":
  - De: `"Ex.: linguagem capacitista, simplificações que distorçam o estudo, etc."`
  - Para: `"Liste aqui os cuidados necessários para que os conteúdos gerados sejam adequados ao público-alvo do seu projeto."`
- Alterar o texto da dica:
  - De: `"Dica: seja específico. \"Evitar linguagem alarmista sobre saúde mental\" funciona melhor que \"evitar exageros\"."`
  - Para: `"Não se preocupe! Se necessário, você poderá atualizar estas informações mais tarde, em 'Preferências'."`

### 3. Onboarding — Etapa 2 e Preferências ("Identidade visual" / "Estilo")
Atualizar os rótulos dos layouts em ambas as telas:
- `"Estilo 1 — orgânico"` → `"Estilo 1 — clever marfim"`
- `"Estilo 2 — editorial"` → `"Estilo 2 — sober dark"`

Alterar o texto da dica no onboarding:
- De: `"Dica: você pode trocar tudo isso depois em \"Preferências\"."`
- Para: `"Dica: você poderá alterar estas configurações sempre que quiser, em 'Preferências'."`

### 4. Onboarding — Etapa 3 ("Tudo pronto!")
- Alterar o texto introdutório:
  - De: `"A cada interação, você poderá enviar até 3 artigos científicos. (...)"`
  - Para: `"A cada interação, você poderá enviar de 1 até 3 artigos científicos. O GPA-Tool estudará cuidadosamente cada fonte e, com base nas suas opções de configuração, criará e disponibilizará para download os seguintes conteúdos prontos para postar:"`
- Alterar o item:
  - `"1 imagem 16:9 para topo de blog"` → `"1 imagem 16:9 para topo de blog ou para a publicação de artigos no LinkedIn, Notion, etc."`
- Alterar o item:
  - `"1 arquivo de dicas e 1 de metadados"` → `"1 arquivo de metadados"`

### 5. Home (`src/routes/home.tsx`)
- Alterar o título/top copy abaixo de "Vamos gerar conteúdo":
  - De: `"Selecione o público-alvo, envie até 3 PDFs dos estudos e baixe os arquivos gerados aqui mesmo."`
  - Para: `"Selecione o público-alvo do conteúdo que será gerado e envie até 3 PDFs de estudos que sejam relacionados ao mesmo tema. Em instantes, o GPA-Tool criará os conteúdos prontos para você baixar, validar e publicar."`
- Alterar o texto da seção "PDFs dos estudos":
  - De: `"Envie até 3 artigos científicos em PDF por interação. A IA vai usá-los como base para gerar os conteúdos sinérgicos com o seu projeto."`
  - Para: `"Envie até 3 artigos científicos em PDF por interação. Ao enviar mais de um, a IA vai considerar sempre o primeiro arquivo como a fonte principal e foco do conteúdo gerado, enquanto os demais servirão como fontes secundárias de informação."`

## Validação
Após as edições, navegar pelas telas no preview (login, onboarding nas três etapas, preferências e home) para confirmar que os novos textos aparecem corretamente.

## Nota
- Não haverá mudanças em backend, banco de dados, RLS, schema, pipeline de geração ou funções do Supabase.
- Os ajustes são exclusivamente de interface (microcopy).