
# GPA-Tool — Protótipo Funcional

Ferramenta de geração automatizada de conteúdos para divulgação científica, a partir de PDFs de estudos. O sistema lê os papers, gera textos (blog, redes sociais) e imagens (topo de blog, carrossel Instagram, Stories) usando IA, e envia tudo por e-mail.

## Decisões aprovadas
- **Escopo**: protótipo funcional completo (IA real para texto e imagens, e-mail real com anexos)
- **Login**: e-mail/senha via Lovable Cloud (rotulado como "Entrar")
- **Layouts**: 2 templates placeholder (estilo 1 e estilo 2) que você poderá substituir depois
- **Admin**: incluído nesta versão

## Backend e infraestrutura
- **Lovable Cloud** habilitado (banco + auth + storage + e-mail)
- **Lovable AI Gateway** para geração de texto (Gemini) e imagens (Nano Banana)
- **Lovable Emails** para envio com anexos via link (download direto do Storage)
- **Tabelas**:
  - `profiles` — dados do usuário
  - `user_roles` — papéis (`user`, `admin`) em tabela separada
  - `preferences` — configurações iniciais (link Drive, projeto, vieses, marca, estilos)
  - `interactions` — cada geração de conteúdo (público-alvo, data, fontes usadas, status)
  - `interaction_files` — arquivos gerados (DOC unificado, imagens) com nomes padronizados
- **Storage buckets**: `papers` (PDFs enviados), `brand-logos`, `generated-content` (output arquivado para admin)

## Fluxo do usuário (linear, máx. 3 cliques após config)

### 1. Login / Cadastro
- Tela única, e-mail e senha
- E-mail de confirmação de cadastro com texto placeholder ("Testando 1 2 3…") — editável depois

### 2. Configurações iniciais (3 etapas, primeira interação apenas)
- **Etapa 1**: link da pasta do Drive + dica explicativa
- **Etapa 2**: nome do projeto, detalhes/objetivos, vieses a evitar + dica
- **Etapa 3**: upload da marca, escolha entre Estilo de Layout 1/2 (com preview), escolha entre Estilo de Comunicação 1/2/3 + dica
- **Tela de confirmação** com lista do que será gerado a cada interação

> **Observação sobre o Drive**: como integração real com Google Drive exige OAuth do Google, neste protótipo a "pasta do Drive" será simulada por um **upload direto de PDFs** (drag-and-drop) que substitui a pasta. O link do Drive fica salvo como referência/metadado. Posso adicionar OAuth Drive numa segunda iteração.

### 3. Tela inicial (uso recorrente)
- Seletor de público-alvo (Geral / Especialista / Impactado)
- Texto explicativo
- Botão **"Gerar conteúdo"**

### 4. Tela de processamento
- "Aguarde! estamos analisando e gerando o seu conteúdo"
- Backend: lê PDFs → seleciona até 3 fontes mais sinérgicas → gera todos os textos e imagens via IA → encaixa textos nos templates de layout → arquiva tudo no Storage → envia e-mail com links de download

### 5. Tela final
- "O seu conteúdo foi gerado e enviado para o seu e-mail…"
- Botão "Voltar para tela inicial"

### Conteúdos gerados a cada interação
- **DOC blog/mural**: título (75c), subtítulo (50c), texto principal (4000c), fontes em ABNT
- **DOC redes sociais**: descrição de post (800c), 4 textos para feed Instagram, 1 texto para Stories
- **Imagem topo blog** 16:9 (sem texto)
- **4 imagens carrossel** 4:5 (com textos encaixados no template)
- **1 imagem Stories** 9:16 (com texto encaixado no template)
- **Arquivo fixo de dicas** (configurável)
- **Arquivo de metadados** (JSON): data/hora, fontes, configurações, modelos usados

## Tela de Preferências e Histórico
- Acessível pelo menu (única área fora do fluxo linear)
- Editar todas as configurações iniciais
- Lista de interações anteriores com botão **"Re-enviar arquivos"**
- Mensagem institucional sobre o projeto UFPE

## Área Administrativa
- **Login separado** (e-mail/senha com role `admin`)
- **Relatório em tabela** com export CSV/Excel: nome, e-mail, projeto, link Drive, estilo de layout, estilo de comunicação
- **Lista global de interações** (mais antiga → recente) com links para o DOC unificado e imagens individuais arquivadas
- Bucket interno organizado por usuário/projeto/data, com nomes padronizados conforme spec

## Feedbacks de e-mail
- Confirmação de cadastro (texto placeholder editável)
- Entrega de arquivos: assunto "Baixe seus arquivos de divulgação científica do GPA-Tool" + corpo placeholder + links para download dos arquivos no Storage

## Design
- Interface limpa e didática, cores pastéis claras, alto contraste
- Tipografia legível, espaçamento generoso
- Foco em fluxo linear; sem dashboards no lado do usuário

## Limitações conhecidas do protótipo (a evoluir)
- Pasta do Drive simulada por upload de PDFs (OAuth Drive numa próxima fase)
- Layouts placeholder simples (você fornecerá os PSDs/PNGs definitivos)
- Anexos de e-mail entregues via link de download (padrão Lovable Emails)
