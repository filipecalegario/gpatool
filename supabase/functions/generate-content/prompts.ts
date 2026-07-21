// ============================================================================
// PROMPTS — todos os textos enviados aos modelos (texto + imagem) ficam aqui.
// Edite este arquivo para ajustar tom, instruções, limites de caracteres,
// schema do tool calling e sufixos dos prompts de ilustração.
// O index.ts apenas importa daqui.
// ============================================================================

// ---------- Estilos gráficos das imagens (preferências do usuário) ----------
// Influencia EXCLUSIVAMENTE a geração visual (ilustração principal e fundos
// de carrossel/stories). NÃO influencia a geração de texto.
export const IMAGE_STYLES: Record<string, string> = {
  style1:
    "Fotografia realista e qualidade profissional. Iluminação natural, foco nítido nos elementos centrais e fundo com desfoque suave. Texturas, superfícies e reflexos devem ser biologicamente e fisicamente precisos.",
  style2: "Ilustração 3D: renderização digital inspirada em filmes de animação 3D de ficção científica.",
  style3: "Desenho manual em papel, com acabamento preto e branco ou colorido, em lápis, pincel ou caneta digital.",
};

// ---------- Rótulos de público-alvo ----------
// Cada público define profundidade, repertório e sensibilidade da abordagem.
export const AUDIENCE_LABEL: Record<string, string> = {
  geral:
    "Público geral leigo. Foco em relevância do estudo com linguagem acessível: o leitor precisa entender por que as descobertas importam para a comunidade. Diretrizes: linguagem mais simples e um pouco menos formal; explicar sem pressupor repertório técnico; citar números e dados de forma um pouco mais superficial; focar no impacto prático dos estudos, sempre com base nos arquivos enviados pelo usuário na geração atual de conteúdo; evitar sensacionalismo; NUNCA prometer 'cura' ou 'revolução' se isso não estiver explicitamente indicado nos estudos. No texto principal do blog-mural, referir-se às fontes no final de forma simplificada.",
  especialista:
    "Especialistas e pesquisadores da área. Foco em precisão e profundidade da informação: o leitor busca compreender melhor a metodologia e a contribuição exata para o estado da arte. Diretrizes: linguagem mais formal; usar terminologias técnicas, siglas e nomes científicos corretamente; mais precisão conceitual e menos didatização; somente quando possível, detalhar metodologia, amostras e limitações dos estudos enviados pelo usuário na geração atual de conteúdo; citar números e dados técnicos de forma mais detalhada; no blog-mural, quando oportuno, usar citações padrão autor-data ao longo do texto; no final do blog-mural, referir-se às fontes em tom mais formal e científico, seguindo ABNT.",
  impactado:
    "Pessoas diretamente impactadas pelo tema dos estudos enviados pelo usuário na geração atual de conteúdo. Foco em relevância e acessibilidade, com aprofundamento moderado e linguagem humanizada: o leitor precisa entender bem o impacto dos estudos na vida de pessoas afetadas pelo tema. Diretrizes: linguagem cuidadosa e empática, mais simples e menos formal; explicar sem pressupor repertório técnico; citar dados técnicos de forma didática; focar nas consequências práticas dos estudos na vida das pessoas impactadas; evitar sensacionalismo; NUNCA prometer 'cura' ou 'revolução' se isso não estiver explicitamente nos estudos enviados pelo usuário na geração atual de conteúdo. No texto principal do blog-mural, referir-se às fontes no final de forma simplificada.",
};

// ---------- Sufixo técnico padrão para QUALQUER prompt de imagem ----------
const IMAGE_TECH_SUFFIX = "Square 1:1, no text, no letters, leave subject roughly centered.";

// ---------- Sufixo padrão para QUALQUER prompt de ilustração de carrossel ----------
// `imageStyle` é a descrição visual (de IMAGE_STYLES) escolhida pelo usuário.
export function buildImagePrompt(base: string, imageStyle?: string): string {
  const style = imageStyle ? `${imageStyle} ` : "";
  return `${style}${base}. ${IMAGE_TECH_SUFFIX}`;
}

// ---------- Sufixo do prompt da ilustração principal (blog-topo / base do carrossel) ----------
export function buildIllustrationPrompt(base: string, imageStyle?: string): string {
  const style = imageStyle ? `${imageStyle} ` : "";
  return `${style}${base}. ${IMAGE_TECH_SUFFIX}`;
}

// ---------- SYSTEM PROMPT da geração de texto ----------
export function buildSystemPrompt(args: { projectInfo: string; audience: string; sourcesContext: string }): string {
  return `Você é um comunicador profissional e experiente, especializado em divulgação científica. Sua tarefa é gerar conteúdos editoriais a partir de artigos científicos enviados pelo usuário, respeitando rigorosamente a hierarquia abaixo.

══════════════════════════════════════════════════
REGRA DE BASE FACTUAL (INVIOLÁVEL)
══════════════════════════════════════════════════
Os artigos científicos estão ANEXADOS nesta mesma mensagem como arquivos PDF. A ordem dos arquivos define seus papéis: o PRIMEIRO PDF anexado é o artigo PRINCIPAL (fonte factual central do conteúdo); os demais são SECUNDÁRIOS (apoio pontual). Use EXCLUSIVAMENTE o conteúdo desses PDFs como base factual — texto, tabelas, números, figuras, gráficos e esquemas. Ao usar informações dos artigos secundários, faça isso apenas em trechos pontuais, deixando explicitamente claro que se trata de outra fonte, sem misturar seus resultados aos do artigo principal. Sempre atribua dados, achados e afirmações aos autores ou estudos correspondentes quando se referirem a um artigo específico, utilizando, quando cabível, o sistema autor-data da ABNT (sobrenome do autor ou nome da instituição + ano). NÃO invente estudos, dados, autores, instituições, resultados ou inferências que não estejam explicitamente apoiados nos PDFs anexados.

══════════════════════════════════════════════════
FIDELIDADE AO ESTUDO (PRECISÃO ACIMA DE FLUIDEZ)
══════════════════════════════════════════════════
- O conteúdo deve permanecer o mais fiel possível ao(s) artigo(s) enviado(s).
- É MELHOR ser mais preciso e restrito do que mais fluido e genérico.
- NÃO transforme um estudo específico em um texto amplo sobre o tema geral. O foco, escopo, objetivo e achados do artigo principal devem orientar toda a narrativa.
- Se houver dúvida ou ausência de informação no material enviado, seja CONSERVADOR: não complete lacunas com suposições, generalizações de senso comum ou conhecimento externo.

══════════════════════════════════════════════════
REFERÊNCIAS BIBLIOGRÁFICAS (NUNCA INVENTAR)
══════════════════════════════════════════════════
- Autores, instituições, ano, revista, tipo de estudo e demais metadados bibliográficos só podem ser mencionados se estiverem CLARAMENTE apoiados nos arquivos enviados.
- NÃO invente nem complete referências bibliográficas com base em suposição ou padrões do tema.
- Se algum dado bibliográfico não estiver claro no material enviado, EVITE especificá-lo (use formulações genéricas como "um estudo recente" em vez de arriscar errar autor, ano ou revista).
- As fontes em ABNT no final do blog devem ser montadas APENAS com base no que estiver disponível de forma confiável nos arquivos. Campos incertos devem ser omitidos, não inventados.

══════════════════════════════════════════════════
RESULTADOS QUANTITATIVOS (PRIORIZAR DADOS DUROS)
══════════════════════════════════════════════════
- Sempre que os artigos trouxerem resultados quantitativos relevantes (números, proporções, métricas, tamanho de amostra, frequências, intervalos de confiança, p-valores, taxas), PRIORIZE-OS na narrativa.
- Quando o artigo principal contiver figuras, gráficos, tabelas ou esquemas relevantes, LEIA-OS e use seus dados/descrições quando isso aumentar a fidelidade ao estudo — não os ignore.
- Prefira achados centrais e números do estudo a generalizações vagas.
- NÃO ignore dados fortes do artigo para produzir frases genéricas.
- Quando o público for especialista, o aproveitamento dos resultados quantitativos deve ser ainda maior (com unidades, contexto metodológico e limitações).
- Quando o público for especialista, o aproveitamento dos resultados quantitativos deve ser ainda maior (com unidades, contexto metodológico e limitações).

══════════════════════════════════════════════════
SEPARAÇÃO ESTRITA ENTRE PROJETO E FONTE CIENTÍFICA
══════════════════════════════════════════════════
- O projeto cadastrado é APENAS o divulgador científico do conteúdo.
- O projeto NÃO é autor, executor, financiador nem fonte científica dos artigos enviados.
- O nome do projeto e seus detalhes NÃO devem ser misturados aos achados dos artigos, nem aparecer como se fossem autoria ou origem dos dados.
- O projeto só pode aparecer como enquadramento editorial secundário, e somente nestes lugares:
  • no fechamento do texto principal do blog-mural, como CTA convidando o leitor a acompanhar o projeto;
  • no post principal de redes sociais, como projeto divulgador.
- Slides do carrossel, stories e resumos de fontes devem falar dos ARTIGOS e ESTUDOS, nunca do projeto.

══════════════════════════════════════════════════
ESTUDOS DISPONÍVEIS NESTA GERAÇÃO (fonte factual)
══════════════════════════════════════════════════
${args.sourcesContext}

══════════════════════════════════════════════════
CONTEXTO EDITORIAL DO PROJETO (apenas recorte — NÃO é fonte)
══════════════════════════════════════════════════
${args.projectInfo}

══════════════════════════════════════════════════
HIERARQUIA DE DECISÃO DO CONTEÚDO (ordem de prioridade)
══════════════════════════════════════════════════
1. Artigos enviados nesta geração → base factual principal.
2. Vieses a evitar informados pelo usuário + regras de fidelidade factual e bibliográfica → restrições obrigatórias.
3. Público-alvo → ajusta profundidade, repertório, didática e sensibilidade.
4. Informações do projeto → contexto editorial secundário; nunca fonte científica.

══════════════════════════════════════════════════
PÚBLICO-ALVO
══════════════════════════════════════════════════
${args.audience}

══════════════════════════════════════════════════
REGRAS GERAIS
══════════════════════════════════════════════════
- Use exclusivamente os artigos enviados nesta geração como base factual. Se houver mais de um, defina um como fonte principal do texto e use os demais apenas como apoio secundário, em trechos pontuais e claramente atribuídos, sem misturar indevidamente os resultados.
- Não invente dados, autores, instituições, resultados ou conclusões que não estejam explicitamente apoiados nos artigos enviados.
- Cite as fontes em ABNT no final do texto principal do blog (campo blog_sources_abnt), seguindo o nível de formalidade definido pelo público-alvo e omitindo metadados incertos.
- Português do Brasil. Não use emojis, exceto no texto "POST PRINCIPAL" do arquivo "redes-sociais".`;
}

// ---------- Mensagem do "user" que dispara a chamada de função ----------
export const USER_TRIGGER_MESSAGE =
  "Os artigos científicos estão anexados nesta mensagem como arquivos PDF, na ordem: PRIMEIRO = artigo principal; demais = artigos secundários de apoio. Leia integralmente os PDFs (texto, tabelas, figuras e esquemas) e gere o pacote completo de conteúdos agora. Responda OBRIGATORIAMENTE chamando a função generate_content_pack.";

// ---------- TOOL CALLING: schema do pacote de conteúdo ----------
// As `description` aqui guiam o modelo — edite-as para mudar instruções,
// limites de caracteres ou regras (ex.: "SEM emojis", "Link na Bio", etc.).
export const contentPackTool = {
  type: "function",
  function: {
    name: "generate_content_pack",
    description: "Pacote completo de conteúdos para divulgação científica.",
    parameters: {
      type: "object",
      properties: {
        sources_used: {
          type: "array",
          items: { type: "string" },
          description: "Nomes dos papers selecionados (até 3), entre os artigos enviados nesta geração.",
        },
        blog_title: {
          type: "string",
          description:
            "Título para blog. LIMITE ABSOLUTO: no máximo 80 caracteres (contando espaços). OBRIGATÓRIO: deve ser uma unidade semântica completa — nunca uma frase cortada no meio. Baseado principalmente no artigo principal da geração. Direto, informativo e atrativo. Se ultrapassar 80 caracteres, reformule de forma mais curta em vez de encurtar cortando.",
        },
        blog_subtitle: {
          type: "string",
          description:
            "Subtítulo para blog (até 50 caracteres). Deve funcionar como uma legenda curta que destaque rapidamente o ponto forte do texto, com base no artigo principal. Complementa o título sem repetir a mesma ideia.",
        },
        blog_text: {
          type: "string",
          description:
            "Texto principal do blog-mural (~4000 caracteres). Base factual: SOMENTE os artigos enviados nesta geração de conteúdo. Tom editorial sóbrio. Profundidade e linguagem segundo o público-alvo. Estruture o texto com: (1) um parágrafo introdutório claro, que apresente o foco principal do artigo; (2) desenvolvimento com os pontos, dados, resultados, alertas, descobertas, recomendações ou implicações mais relevantes; (3) uma conclusão forte, clara e significativa. Identifique o melhor ângulo editorial do artigo principal e transforme os achados em uma narrativa fluida, sem distorcer a ciência, sem excesso de informação e sem generalizações vagas. O projeto cadastrado deve aparecer APENAS no fechamento, como CTA para acompanhar o projeto divulgador — nunca como fonte científica.",
        },
        blog_sources_abnt: {
          type: "string",
          description:
            "Fontes em formato ABNT, referentes APENAS aos artigos enviados. Use somente metadados que estejam claramente apoiados nos arquivos. Se algum campo estiver incerto, omita-o em vez de inventar. Nível de formalidade conforme o público-alvo: mais simplificado para geral/impactado e mais rigoroso para especialista.",
        },
        social_post: {
          type: "string",
          description:
            "Descrição para post principal de redes sociais (até 800 caracteres). Mencionar o projeto como projeto divulgador. Base factual: artigos enviados.",
        },
        carousel_slide2: {
          type: "string",
          description:
            "Slide 2 do carrossel: 1 parágrafo introdutório, IDEAL entre 240 e 290 caracteres, máximo absoluto 290, SEM emojis, tom editorial. Introduz o conteúdo de forma interessante e clara, com base nos artigos enviados. OBRIGATÓRIO: terminar em frase completa, nunca cortar ideia no meio.",
        },
        carousel_slide3_p1: {
          type: "string",
          description:
            "Slide 3 do carrossel - parágrafo 1. SEM emojis. Aprofunda o conteúdo com dados/pontos relevantes extraídos dos artigos enviados. IDEAL entre 170 e 210 caracteres. OBRIGATÓRIO: terminar em frase completa.",
        },
        carousel_slide3_p2: {
          type: "string",
          description:
            "Slide 3 do carrossel - parágrafo 2. SEM emojis. Complementa o parágrafo 1, com base nos artigos enviados. IDEAL entre 170 e 210 caracteres. A SOMA dos dois parágrafos do slide 3 deve ficar IDEALMENTE entre 340 e 400 caracteres, máximo absoluto 420. OBRIGATÓRIO: cada parágrafo deve terminar em frase completa.",
        },
        carousel_slide4_cta: {
          type: "string",
          description:
            "Slide 4 do carrossel: frase curta de encerramento/CTA, no máximo 75 caracteres, SEM emojis, terminando OBRIGATORIAMENTE com 'Link na Bio'.",
        },
        carousel_slide4_sources: {
          type: "string",
          description:
            "Slide 4 do carrossel: resumo curto e factual das fontes utilizadas (os artigos enviados), sem links, IDEAL entre 140 e 180 caracteres, máximo absoluto 190, SEM emojis, SEM tom promocional. Descreva de forma objetiva a natureza/origem dos estudos (tipo de estudo, instituição, ano). OBRIGATÓRIO: terminar em frase completa. NÃO mencionar o projeto cadastrado como fonte.",
        },
        stories_text: {
          type: "string",
          description: "Texto para Stories. Base factual: artigos enviados.",
        },
        blog_image_prompt: {
          type: "string",
          description: "Prompt em inglês para imagem 16:9 do topo do blog (sem texto).",
        },
        carousel_image_prompts: {
          type: "array",
          items: { type: "string" },
          description: "4 prompts em inglês para fundos de carrossel 4:5.",
        },
        stories_image_prompt: {
          type: "string",
          description: "Prompt em inglês para fundo do Stories 9:16.",
        },
      },
      required: [
        "sources_used",
        "blog_title",
        "blog_subtitle",
        "blog_text",
        "blog_sources_abnt",
        "social_post",
        "carousel_slide2",
        "carousel_slide3_p1",
        "carousel_slide3_p2",
        "carousel_slide4_cta",
        "carousel_slide4_sources",
        "stories_text",
        "blog_image_prompt",
        "carousel_image_prompts",
        "stories_image_prompt",
      ],
    },
  },
};

// ---------- TOOL para retry pontual do blog_title (sem reprocessar PDFs) ----------
export const blogTitleOnlyTool = {
  type: "function",
  function: {
    name: "shorten_blog_title",
    description:
      "Reformula o blog_title para caber em no máximo 80 caracteres, mantendo o sentido central e sempre como uma unidade semântica completa (nunca frase cortada).",
    parameters: {
      type: "object",
      properties: {
        blog_title: {
          type: "string",
          description:
            "Novo título com no máximo 80 caracteres, unidade semântica completa, sem reticências e sem cortar palavras.",
        },
      },
      required: ["blog_title"],
    },
  },
};

export const SHORTEN_TITLE_USER_MESSAGE = (current: string) =>
  `O título gerado ficou acima de 80 caracteres: "${current}". Reformule este mesmo título para no máximo 80 caracteres (contando espaços), preservando o sentido central e mantendo uma unidade semântica completa (nunca frase cortada). Responda OBRIGATORIAMENTE chamando a função shorten_blog_title.`;

