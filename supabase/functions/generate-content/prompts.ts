// ============================================================================
// PROMPTS — todos os textos enviados aos modelos (texto + imagem) ficam aqui.
// Edite este arquivo para ajustar tom, instruções, limites de caracteres,
// schema do tool calling e sufixos dos prompts de ilustração.
// O index.ts apenas importa daqui.
// ============================================================================

// ---------- Estilos de comunicação (preferências do usuário) ----------
export const COMM_STYLES: Record<string, string> = {
  style1: "Acessível e didático. Linguagem simples, exemplos do dia a dia, sem jargões.",
  style2: "Acadêmico e formal. Tom técnico, respeitando termos da área, citações rigorosas.",
  style3: "Provocativo e envolvente. Tom que estimula reflexão e debate, perguntas retóricas.",
};

// ---------- Rótulos de público-alvo ----------
export const AUDIENCE_LABEL: Record<string, string> = {
  geral: "público geral leigo",
  especialista: "especialistas e pesquisadores da área",
  impactado: "pessoas diretamente impactadas pelo tema",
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
  return `Você é um assistente de divulgação científica brasileiro. Gere conteúdos a partir de papers científicos respeitando o estilo, vieses e público alvo.

${args.projectInfo}

Estilo de comunicação: ${args.commStyle}
Público-alvo: ${args.audience}

Estudos disponíveis:
${args.sourcesContext}

Selecione mentalmente até 3 estudos mais sinérgicos com o projeto (você pode inferir pelos nomes/temas). Gere conteúdo coerente, sem inventar dados não plausíveis, e cite as fontes em ABNT no final dos textos longos.`;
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
          description: "Nomes dos papers selecionados (até 3).",
        },
        blog_title: { type: "string", description: "Título para blog (até 75 caracteres)" },
        blog_subtitle: { type: "string", description: "Subtítulo (até 50 caracteres)" },
        blog_text: { type: "string", description: "Texto principal (~4000 caracteres)" },
        blog_sources_abnt: { type: "string", description: "Fontes em formato ABNT" },
        social_post: { type: "string", description: "Descrição para post (até 800 caracteres)" },
        carousel_slide2: {
          type: "string",
          description:
            "Slide 2 do carrossel: 1 parágrafo introdutório, IDEAL entre 240 e 290 caracteres, máximo absoluto 290, SEM emojis, tom editorial. Introduz o conteúdo do blog de forma interessante e clara. OBRIGATÓRIO: terminar em frase completa, nunca cortar ideia no meio. Priorize densidade semântica e sentido completo dentro da faixa.",
        },
        carousel_slide3_p1: {
          type: "string",
          description:
            "Slide 3 do carrossel - parágrafo 1. SEM emojis. Aprofunda o conteúdo com dados/pontos relevantes. IDEAL entre 170 e 210 caracteres. OBRIGATÓRIO: terminar em frase completa, sem cortar ideia.",
        },
        carousel_slide3_p2: {
          type: "string",
          description:
            "Slide 3 do carrossel - parágrafo 2. SEM emojis. Complementa o parágrafo 1. IDEAL entre 170 e 210 caracteres. A SOMA dos dois parágrafos do slide 3 deve ficar IDEALMENTE entre 340 e 400 caracteres, máximo absoluto 420. OBRIGATÓRIO: cada parágrafo deve terminar em frase completa, sem cortar ideia. Priorize densidade semântica e sentido completo dentro da faixa.",
        },
        carousel_slide4_cta: {
          type: "string",
          description:
            "Slide 4 do carrossel: frase curta de encerramento/CTA, no máximo 75 caracteres, SEM emojis, terminando OBRIGATORIAMENTE com 'Link na Bio'.",
        },
        carousel_slide4_sources: {
          type: "string",
          description:
            "Slide 4 do carrossel: resumo curto e factual das fontes utilizadas, sem links, IDEAL entre 140 e 180 caracteres, máximo absoluto 190, SEM emojis, SEM tom promocional. Descreva de forma objetiva a natureza/origem dos estudos (ex.: tipo de estudo, instituição, ano). OBRIGATÓRIO: terminar em frase completa, sem cortar ideia.",
        },
        stories_text: { type: "string", description: "Texto para Stories" },
        blog_image_prompt: {
          type: "string",
          description: "Prompt em inglês para imagem 16:9 do topo do blog (sem texto)",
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
