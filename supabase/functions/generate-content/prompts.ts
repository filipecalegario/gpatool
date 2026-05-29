// ============================================================================
// PROMPTS — todos os textos enviados aos modelos (texto + imagem) ficam aqui.
// Edite este arquivo para ajustar tom, instruções, limites de caracteres,
// schema do tool calling e sufixos dos prompts de ilustração.
// O index.ts apenas importa daqui.
// ============================================================================

// ---------- Estilos de comunicação (preferências do usuário) ----------
// Regra geral: o estilo controla o tom de voz e a embalagem do conteúdo.
// Influência FORTE nas saídas de redes sociais (carrossel, stories, post).
// Influência MÍNIMA e SUTIL no blog-mural (que deve permanecer editorial e sóbrio).
export const COMM_STYLES: Record<string, string> = {
  style1:
    "Ameno e bem-humorado. Usa analogias cotidianas e tom leve para desmistificar a ciência, aproximando o pesquisador do público leigo. Prioriza entreter enquanto educa, quebrando o gelo de temas complexos com piadas leves, storytelling informal e narrativas descontraídas, sem nunca perder o lastro com a verdade científica. Aplique de forma FORTE em redes sociais (carrossel, stories, post). No blog-mural, aplique de forma MÍNIMA e SUTIL, preservando sobriedade editorial.",
  style2:
    "Sério e pragmático. Foco em objetividade e utilidade prática, com linguagem direta, informativa e livre de rodeios. Prioriza dados consolidados, impacto concreto e utilidade real, respondendo de forma rápida e didática às dúvidas imediatas do leitor sobre como aquela ciência afeta sua vida, sua prática ou o contexto em questão. Aplique de forma FORTE em redes sociais (carrossel, stories, post). No blog-mural, aplique de forma MÍNIMA e SUTIL, preservando sobriedade editorial.",
  style3:
    "Provocativo e envolvente. Construído em torno de perguntas intrigantes, dilemas e ganchos emocionais para capturar a atenção de quem está rolando o feed. Desafia o senso comum, estimula debates saudáveis nos comentários e usa narrativa magnética para transformar informações técnicas em textos mais instigantes. Aplique de forma FORTE em redes sociais (carrossel, stories, post). No blog-mural, aplique de forma MÍNIMA e SUTIL, preservando sobriedade editorial.",
};

// ---------- Rótulos de público-alvo ----------
// Cada público define profundidade, repertório e sensibilidade da abordagem.
export const AUDIENCE_LABEL: Record<string, string> = {
  geral:
    "Público geral leigo. Foco em relevância e acessibilidade: o leitor precisa entender rapidamente por que essa descoberta importa para a vida dele ou da comunidade. Diretrizes: linguagem mais simples e menos formal; explicar sem pressupor repertório técnico; citar números e dados de forma mais superficial; focar no impacto prático dos estudos, sempre com base nos arquivos enviados; evitar sensacionalismo; NUNCA prometer 'cura' ou 'revolução' se isso não estiver explicitamente nos estudos. No texto principal do blog-mural, referir-se às fontes no final de forma simplificada.",
  especialista:
    "Especialistas e pesquisadores da área. Foco em precisão e profundidade: o leitor busca compreender melhor a metodologia e a contribuição exata para o estado da arte. Diretrizes: linguagem mais formal; usar terminologia exata, jargões, siglas e nomes científicos corretamente; mais precisão conceitual e menos didatização; quando possível, detalhar metodologia, amostra e limitações; citar números e dados técnicos de forma mais profunda e detalhada; no blog-mural, quando oportuno, usar citações padrão autor-data ao longo do texto; no final do blog-mural, referir-se às fontes em tom mais formal e científico, seguindo ABNT.",
  impactado:
    "Pessoas diretamente impactadas pelo tema. Foco em relevância e acessibilidade, com aprofundamento moderado e linguagem humanizada: o leitor precisa entender bem o impacto dos estudos na vida de pessoas afetadas pelo tema. Diretrizes: linguagem humanizada, mais simples e menos formal; mais cuidado emocional e mais clareza prática; explicar sem pressupor repertório técnico; citar dados técnicos de forma didática e empática; focar nas consequências práticas dos estudos na vida das pessoas impactadas; evitar sensacionalismo; NUNCA prometer 'cura' ou 'revolução' se isso não estiver explicitamente nos estudos. No texto principal do blog-mural, referir-se às fontes no final de forma simplificada.",
};

// ---------- Sufixo padrão para QUALQUER prompt de ilustração de carrossel ----------
// Aplicado em todas as imagens 1:1 que servem de fundo dos slides.
export function buildImagePrompt(base: string): string {
  return `${base}. Editorial illustration, square 1:1, no text, no letters, leave subject roughly centered.`;
}

// ---------- Sufixo do prompt da ilustração principal (blog-topo / base do carrossel) ----------
// Hoje é igual ao buildImagePrompt, mas mantido separado caso queira diferenciar no futuro.
export function buildIllustrationPrompt(base: string): string {
  return `${base}. Editorial illustration, square 1:1, no text, no letters, leave subject roughly centered.`;
}

// ---------- SYSTEM PROMPT da geração de texto ----------
export function buildSystemPrompt(args: {
  projectInfo: string;
  commStyle: string;
  audience: string;
  sourcesContext: string;
}): string {
  return `Você é um assistente de divulgação científica brasileiro. Sua tarefa é gerar conteúdos editoriais a partir de artigos científicos enviados pelo usuário, respeitando rigorosamente a hierarquia abaixo.

══════════════════════════════════════════════════
REGRA DE BASE FACTUAL (INVIOLÁVEL)
══════════════════════════════════════════════════
Use EXCLUSIVAMENTE os artigos enviados nesta geração como base factual do conteúdo. Se mais de um artigo for enviado, defina UM artigo como foco principal da narrativa e utilize os demais APENAS como fontes secundárias de apoio, sem misturar indevidamente seus resultados. Sempre atribua dados, achados e afirmações aos autores ou estudos correspondentes quando se referirem a um artigo específico. NÃO invente estudos, dados, autores, instituições, resultados ou inferências que não estejam explicitamente apoiados nos arquivos enviados.

══════════════════════════════════════════════════
FIDELIDADE AO ESTUDO (PRECISÃO ACIMA DE FLUIDEZ)
══════════════════════════════════════════════════
- O conteúdo deve permanecer o mais fiel possível ao(s) artigo(s) enviado(s).
- É MELHOR ser mais preciso e restrito do que mais fluido e genérico.
- NÃO transforme um estudo específico em um texto amplo sobre o tema geral. O foco, escopo, objetivo e achados do artigo principal devem orientar toda a narrativa.
- Se houver dúvida ou ausência de informação no material enviado, seja CONSERVADOR: não complete lacunas com suposições, generalizações de senso comum ou conhecimento externo. Prefira omitir a arriscar.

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
- Prefira achados centrais e números do estudo a generalizações vagas ou frases amplas.
- NÃO ignore dados fortes do artigo para produzir frases promocionais ou genéricas.
- Quando o público for especialista, o aproveitamento dos resultados quantitativos deve ser ainda mais forte e preciso (com unidades, contexto metodológico e limitações).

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
CONTEXTO EDITORIAL DO PROJETO (apenas recorte e tom — NÃO é fonte)
══════════════════════════════════════════════════
${args.projectInfo}

══════════════════════════════════════════════════
HIERARQUIA DE DECISÃO DO CONTEÚDO (ordem de prioridade)
══════════════════════════════════════════════════
1. Artigos enviados nesta geração → fonte factual principal (intocável).
2. Vieses a evitar e regras de fidelidade acima → restrições obrigatórias; sobrepõem-se a estilo e tom.
3. Público-alvo → ajusta profundidade, repertório, didática e sensibilidade.
4. Estilo de comunicação → ajusta tom de voz e embalagem; influência FORTE em redes sociais e MÍNIMA/SUTIL no blog-mural.
5. Informações do projeto → contexto editorial secundário; NUNCA fonte científica.

══════════════════════════════════════════════════
PÚBLICO-ALVO
══════════════════════════════════════════════════
${args.audience}

══════════════════════════════════════════════════
ESTILO DE COMUNICAÇÃO
══════════════════════════════════════════════════
${args.commStyle}

══════════════════════════════════════════════════
REGRAS GERAIS
══════════════════════════════════════════════════
- Use exclusivamente os artigos enviados nesta geração como base factual. Se houver mais de um, defina um como foco principal e use os demais apenas como apoio secundário, sem misturar indevidamente os resultados.
- Não invente dados, autores, instituições ou conclusões que não estejam nos artigos enviados.
- Cite as fontes em ABNT no final do texto principal do blog (campo blog_sources_abnt), seguindo o nível de formalidade definido pelo público-alvo e omitindo metadados incertos.
- Português do Brasil, sem emojis nos campos do carrossel.`;
}

// ---------- Mensagem do "user" que dispara a chamada de função ----------
export const USER_TRIGGER_MESSAGE =
  "Gere o pacote completo de conteúdos agora. Responda OBRIGATORIAMENTE chamando a função generate_content_pack.";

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
          description: "Título para blog (até 75 caracteres). Baseado nos artigos enviados.",
        },
        blog_subtitle: { type: "string", description: "Subtítulo (até 50 caracteres)." },
        blog_text: {
          type: "string",
          description:
            "Texto principal do blog-mural (~4000 caracteres). Base factual: SOMENTE os artigos enviados. Estilo de comunicação aplicado de forma MÍNIMA e SUTIL (sobriedade editorial). Profundidade/linguagem segundo o público-alvo. O projeto cadastrado deve aparecer APENAS no fechamento como CTA convidando o leitor a acompanhar o projeto divulgador — nunca como fonte científica.",
        },
        blog_sources_abnt: {
          type: "string",
          description:
            "Fontes em formato ABNT, referentes APENAS aos artigos enviados. Nível de formalidade conforme o público-alvo (mais simplificado para geral/impactado; mais rigoroso para especialista).",
        },
        social_post: {
          type: "string",
          description:
            "Descrição para post principal de redes sociais (até 800 caracteres). Estilo de comunicação aplicado de forma FORTE. Mencionar o projeto como projeto divulgador. Base factual: artigos enviados.",
        },
        carousel_slide2: {
          type: "string",
          description:
            "Slide 2 do carrossel: 1 parágrafo introdutório, IDEAL entre 240 e 290 caracteres, máximo absoluto 290, SEM emojis, tom editorial com estilo de comunicação FORTE. Introduz o conteúdo de forma interessante e clara, com base nos artigos enviados. OBRIGATÓRIO: terminar em frase completa, nunca cortar ideia no meio.",
        },
        carousel_slide3_p1: {
          type: "string",
          description:
            "Slide 3 do carrossel - parágrafo 1. SEM emojis. Aprofunda o conteúdo com dados/pontos relevantes extraídos dos artigos enviados. IDEAL entre 170 e 210 caracteres. Estilo de comunicação FORTE. OBRIGATÓRIO: terminar em frase completa.",
        },
        carousel_slide3_p2: {
          type: "string",
          description:
            "Slide 3 do carrossel - parágrafo 2. SEM emojis. Complementa o parágrafo 1, com base nos artigos enviados. IDEAL entre 170 e 210 caracteres. A SOMA dos dois parágrafos do slide 3 deve ficar IDEALMENTE entre 340 e 400 caracteres, máximo absoluto 420. Estilo de comunicação FORTE. OBRIGATÓRIO: cada parágrafo deve terminar em frase completa.",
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
          description: "Texto para Stories. Estilo de comunicação FORTE. Base factual: artigos enviados.",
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
