import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { composeBlogTopo, composeFromTemplate } from "./compose-blog-topo.ts";
import {
  AUDIENCE_LABEL,
  COMM_STYLES,
  buildImagePrompt,
  buildIllustrationPrompt,
  buildSystemPrompt,
  contentPackTool,
  USER_TRIGGER_MESSAGE,
} from "./prompts.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")!;

type ImageMode =
  | "blog-only"
  | "carousel1-only"
  | "phase1"
  | "phase2"
  | "phase2a"
  | "phase2b"
  | "phase2c";

function resolveImageMode(value: unknown): ImageMode {
  let raw = typeof value === "string" ? value : Deno.env.get("GPA_IMAGE_MODE");
  if (raw === "fase1") raw = "phase1";
  if (raw === "fase2") raw = "phase2";
  if (raw === "fase2a") raw = "phase2a";
  if (raw === "fase2b") raw = "phase2b";
  if (raw === "fase2c") raw = "phase2c";
  const valid: ImageMode[] = ["blog-only", "carousel1-only", "phase1", "phase2", "phase2a", "phase2b", "phase2c"];
  return (valid as string[]).includes(raw as string) ? (raw as ImageMode) : "phase2";
}

function memApprox(): string {
  try {
    const m = Deno.memoryUsage?.();
    return m ? ` heap=${Math.round(m.heapUsed / 1024 / 1024)}MB rss=${Math.round(m.rss / 1024 / 1024)}MB` : "";
  } catch {
    return "";
  }
}

function logStep(prefix: string, step: string, start?: number, extra = "") {
  const elapsed = start ? ` ${Date.now() - start}ms` : "";
  console.log(`${prefix} ${step}${elapsed}${extra}${memApprox()}`);
}

const COMM_STYLES: Record<string, string> = {
  style1: "Acessível e didático. Linguagem simples, exemplos do dia a dia, sem jargões.",
  style2: "Acadêmico e formal. Tom técnico, respeitando termos da área, citações rigorosas.",
  style3: "Provocativo e envolvente. Tom que estimula reflexão e debate, perguntas retóricas.",
};

const AUDIENCE_LABEL: Record<string, string> = {
  geral: "público geral leigo",
  especialista: "especialistas e pesquisadores da área",
  impactado: "pessoas diretamente impactadas pelo tema",
};

async function callAI(messages: unknown[], tools?: unknown[]) {
  const body: Record<string, unknown> = {
    model: "google/gemini-2.5-flash",
    messages,
  };
  if (tools) {
    body.tools = tools;
    body.tool_choice = { type: "function", function: { name: (tools[0] as { function: { name: string } }).function.name } };
  }
  const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${LOVABLE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const t = await r.text();
    throw new Error(`AI error ${r.status}: ${t}`);
  }
  return await r.json();
}

async function generateImage(prompt: string): Promise<Uint8Array> {
  const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${LOVABLE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash-image",
      messages: [{ role: "user", content: prompt }],
      modalities: ["image", "text"],
    }),
  });
  if (!r.ok) throw new Error(`Image gen error: ${await r.text()}`);
  const j = await r.json();
  const b64 = j.choices?.[0]?.message?.images?.[0]?.image_url?.url;
  if (!b64) throw new Error("No image returned");
  const dataUrl = b64.split(",")[1] ?? b64;
  return Uint8Array.from(atob(dataUrl), (c) => c.charCodeAt(0));
}

// Sufixo padrão aplicado a todo prompt de ilustração (sem texto, 1:1, centralizado).
function buildImagePrompt(base: string): string {
  return `${base}. Editorial illustration, square 1:1, no text, no letters, leave subject roughly centered.`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { interactionId, paperPaths, imageMode: requestedImageMode } = await req.json();
    const imageMode = resolveImageMode(requestedImageMode);
    const modePrefix = `[${imageMode}]`;
    logStep(modePrefix, "start");
    if (!interactionId) throw new Error("interactionId required");

    // ============= CONTINUATION MODES (phase2a / phase2c / phase2b) =============
    // Cada uma roda em sua própria invocação para evitar WORKER_RESOURCE_LIMIT
    // e estouro de CPU Time — UMA composição de imagem por invocação.
    // Reusam: ilustração persistida + texto persistido (composition_cache no metadata).
    if (imageMode === "phase2a" || imageMode === "phase2b" || imageMode === "phase2c") {
      const supabase = createClient(SUPABASE_URL, SERVICE_KEY);
      logStep(modePrefix, "continuation: load context");
      const { data: interaction, error: iErr } = await supabase
        .from("interactions").select("*").eq("id", interactionId).single();
      if (iErr) throw iErr;
      const { data: prefs } = await supabase
        .from("preferences").select("*").eq("user_id", interaction.user_id).maybeSingle();
      const meta = (interaction.metadata ?? {}) as Record<string, unknown>;
      const cache = meta.composition_cache as {
        layoutStyle: "style1" | "style2";
        blog_title: string;
        slide2: string;
        s3p1: string;
        s3p2: string;
        slide4Sources: string;
        illustration_path: string;
        carousel_prompts?: string[];
      } | undefined;
      if (!cache) throw new Error("composition_cache ausente — execute phase2 primeiro");
      const folder = `${interaction.user_id}/${interactionId}`;
      const layoutStyle = cache.layoutStyle;
      const projectName = prefs?.project_name ?? "";
      const filesToRecord: { kind: string; filename: string; storage_path: string; mime: string }[] = [];

      // Cada fase gera a SUA própria ilustração a partir do prompt persistido.
      // Se a geração falhar, cai de volta para a ilustração do blog (_illu.png),
      // baixada sob demanda e apenas uma vez.
      let _fallbackIllu: Uint8Array | null = null;
      async function loadFallbackIllu(): Promise<Uint8Array> {
        if (_fallbackIllu) return _fallbackIllu;
        const tDl = Date.now();
        const { data: blob, error } = await supabase.storage
          .from("generated-content").download(cache!.illustration_path);
        if (error || !blob) throw new Error(`falha download ilustração fallback: ${error?.message}`);
        _fallbackIllu = new Uint8Array(await blob.arrayBuffer());
        logStep(modePrefix, "ilustração fallback baixada", tDl, ` bytes=${_fallbackIllu.length}`);
        return _fallbackIllu;
      }
      async function illustrationFor(promptIndex: number, prefix: string): Promise<Uint8Array> {
        const prompt = cache!.carousel_prompts?.[promptIndex];
        if (prompt) {
          try {
            const tImg = Date.now();
            const bytes = await generateImage(buildImagePrompt(prompt));
            logStep(prefix, "ilustração própria gerada", tImg, ` bytes=${bytes.length}`);
            return bytes;
          } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            logStep(prefix, `ilustração própria FALHOU, usando a do blog (${msg})`);
          }
        }
        return await loadFallbackIllu();
      }

      async function uploadPng(path: string, bytes: Uint8Array, prefix: string) {
        const t = Date.now();
        const { error } = await supabase.storage.from("generated-content")
          .upload(path, new Blob([bytes], { type: "image/png" }), { upsert: true, contentType: "image/png" });
        if (error) throw error;
        logStep(prefix, "upload", t, ` bytes=${bytes.length}`);
      }

      if (imageMode === "phase2a") {
        // CARROSSEL 2 (única composição desta invocação)
        {
          const prefix = `${modePrefix} [carrossel-2]`;
          const illu = await illustrationFor(1, prefix);
          const t = Date.now();
          let composed: Uint8Array | null = await composeFromTemplate({
            layoutKey: layoutStyle === "style2" ? "style2_carousel2" : "style1_carousel2",
            illustration: illu,
            blogTitle: cache.blog_title,
            projectName,
            date: new Date(),
            logPrefix: prefix,
            texts: { slide2: cache.slide2 },
          });
          logStep(prefix, "composta", t, ` bytes=${composed.length}`);
          const path = `${folder}/02-carrossel-2-4x5.png`;
          await uploadPng(path, composed, prefix);
          composed = null;
          filesToRecord.push({ kind: "image", filename: "02-carrossel-2-4x5.png", storage_path: path, mime: "image/png" });
        }
        await supabase.from("interaction_files").insert(
          filesToRecord.map((f) => ({
            interaction_id: interactionId, user_id: interaction.user_id,
            kind: f.kind, filename: f.filename, storage_path: f.storage_path, mime_type: f.mime,
          })),
        );
        logStep(modePrefix, "phase2a done", undefined, ` files=${filesToRecord.length}`);
        return new Response(JSON.stringify({ ok: true, imageMode, files: filesToRecord.length }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      if (imageMode === "phase2c") {
        // CARROSSEL 3 (única composição desta invocação)
        {
          const prefix = `${modePrefix} [carrossel-3]`;
          const illu = await illustrationFor(2, prefix);
          const t = Date.now();
          let composed: Uint8Array | null = await composeFromTemplate({
            layoutKey: layoutStyle === "style2" ? "style2_carousel3" : "style1_carousel3",
            illustration: illu,
            blogTitle: cache.blog_title,
            projectName,
            date: new Date(),
            logPrefix: prefix,
            texts: { slide3_p1: cache.s3p1, slide3_p2: cache.s3p2 },
          });
          logStep(prefix, "composta", t, ` bytes=${composed.length}`);
          const path = `${folder}/02-carrossel-3-4x5.png`;
          await uploadPng(path, composed, prefix);
          composed = null;
          filesToRecord.push({ kind: "image", filename: "02-carrossel-3-4x5.png", storage_path: path, mime: "image/png" });
        }
        await supabase.from("interaction_files").insert(
          filesToRecord.map((f) => ({
            interaction_id: interactionId, user_id: interaction.user_id,
            kind: f.kind, filename: f.filename, storage_path: f.storage_path, mime_type: f.mime,
          })),
        );
        logStep(modePrefix, "phase2c done", undefined, ` files=${filesToRecord.length}`);
        return new Response(JSON.stringify({ ok: true, imageMode, files: filesToRecord.length }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      // imageMode === "phase2b"
      // CARROSSEL 4
      {
        const prefix = `${modePrefix} [carrossel-4]`;
        const illu = await illustrationFor(3, prefix);
        const t = Date.now();
        let composed: Uint8Array | null = await composeFromTemplate({
          layoutKey: layoutStyle === "style2" ? "style2_carousel4" : "style1_carousel4",
          illustration: illu,
          blogTitle: cache.blog_title,
          projectName,
          date: new Date(),
          logPrefix: prefix,
          texts: { main_title: cache.blog_title, references_summary: cache.slide4Sources },
        });
        logStep(prefix, "composta", t, ` bytes=${composed.length}`);
        const path = `${folder}/02-carrossel-4-4x5.png`;
        await uploadPng(path, composed, prefix);
        composed = null;
        filesToRecord.push({ kind: "image", filename: "02-carrossel-4-4x5.png", storage_path: path, mime: "image/png" });
      }

      // Documentos finais (vêm do pack persistido em metadata)
      const docPack = meta.doc_pack as {
        blogDoc: string; socialDoc: string; tipsDoc: string;
      } | undefined;
      if (docPack) {
        const docs: [string, string, string][] = [
          ["blog-mural.doc", docPack.blogDoc, "application/msword"],
          ["redes-sociais.doc", docPack.socialDoc, "application/msword"],
          ["dicas.txt", docPack.tipsDoc, "text/plain"],
          ["metadata.json", JSON.stringify(meta, null, 2), "application/json"],
        ];
        for (const [filename, content, mime] of docs) {
          const p = `${folder}/${filename}`;
          const { error } = await supabase.storage.from("generated-content")
            .upload(p, new Blob([content], { type: mime }), { upsert: true, contentType: mime });
          if (error) throw error;
          filesToRecord.push({ kind: "document", filename, storage_path: p, mime });
        }
        logStep(modePrefix, "docs uploaded", undefined, ` count=${docs.length}`);
      }

      await supabase.from("interaction_files").insert(
        filesToRecord.map((f) => ({
          interaction_id: interactionId, user_id: interaction.user_id,
          kind: f.kind, filename: f.filename, storage_path: f.storage_path, mime_type: f.mime,
        })),
      );

      // Limpa ilustração temporária (best-effort)
      try {
        await supabase.storage.from("generated-content").remove([cache.illustration_path]);
      } catch { /* ignore */ }

      await supabase.from("interactions")
        .update({ status: "done" }).eq("id", interactionId);

      // Coleta TODOS os arquivos da interação para o response final
      const { data: allFiles } = await supabase.from("interaction_files")
        .select("filename, storage_path").eq("interaction_id", interactionId);
      const links: { name: string; url: string }[] = [];
      for (const f of allFiles ?? []) {
        const { data: signed } = await supabase.storage
          .from("generated-content").createSignedUrl(f.storage_path, 60 * 60 * 24 * 7);
        if (signed?.signedUrl) links.push({ name: f.filename, url: signed.signedUrl });
      }
      logStep(modePrefix, "phase2b DONE", undefined, ` totalFiles=${links.length}`);
      return new Response(JSON.stringify({ ok: true, imageMode, files: links.length, links }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    // ============= END CONTINUATION =============

    if (Array.isArray(paperPaths) && paperPaths.length > 3) {
      throw new Error("Você pode enviar no máximo 3 artigos científicos por vez.");
    }

    const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

    // Buscar interação + preferences + profile
    const { data: interaction, error: iErr } = await supabase
      .from("interactions")
      .select("*")
      .eq("id", interactionId)
      .single();
    if (iErr) throw iErr;

    await supabase
      .from("interactions")
      .update({ status: "processing" })
      .eq("id", interactionId);

    const { data: prefs } = await supabase
      .from("preferences")
      .select("*")
      .eq("user_id", interaction.user_id)
      .maybeSingle();

    const { data: profile } = await supabase
      .from("profiles")
      .select("email, full_name")
      .eq("user_id", interaction.user_id)
      .maybeSingle();

    // Resumo dos PDFs (apenas nomes — extração completa de PDF não roda em edge)
    const paperNames = (paperPaths as string[] | undefined) ?? [];
    const sourcesContext = paperNames.length
      ? paperNames.map((p, i) => `${i + 1}. ${p.split("/").pop()}`).join("\n")
      : "Nenhum paper enviado.";

    const commStyle = COMM_STYLES[prefs?.communication_style ?? "style1"];
    const audience = AUDIENCE_LABEL[interaction.audience];
    const projectInfo = `Projeto: ${prefs?.project_name ?? "—"}\nObjetivos: ${prefs?.project_details ?? "—"}\nVieses a evitar: ${prefs?.biases_to_avoid ?? "—"}`;

    const systemPrompt = `Você é um assistente de divulgação científica brasileiro. Gere conteúdos a partir de papers científicos respeitando o estilo, vieses e público alvo.

${projectInfo}

Estilo de comunicação: ${commStyle}
Público-alvo: ${audience}

Estudos disponíveis:
${sourcesContext}

Selecione mentalmente até 3 estudos mais sinérgicos com o projeto (você pode inferir pelos nomes/temas). Gere conteúdo coerente, sem inventar dados não plausíveis, e cite as fontes em ABNT no final dos textos longos.`;

    // Extração estruturada via tool calling
    const tool = {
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
              description: "Slide 2 do carrossel: 1 parágrafo introdutório, no máximo 300 caracteres, SEM emojis, tom editorial. Introduz o conteúdo do blog de forma interessante e clara.",
            },
            carousel_slide3_p1: {
              type: "string",
              description: "Slide 3 do carrossel - parágrafo 1. SEM emojis. Aprofunda o conteúdo com dados/pontos relevantes.",
            },
            carousel_slide3_p2: {
              type: "string",
              description: "Slide 3 do carrossel - parágrafo 2. SEM emojis. Complementa o parágrafo 1. A SOMA dos dois parágrafos do slide 3 deve ter no máximo 485 caracteres.",
            },
            carousel_slide4_cta: {
              type: "string",
              description: "Slide 4 do carrossel: frase curta de encerramento/CTA, no máximo 75 caracteres, SEM emojis, terminando OBRIGATORIAMENTE com 'Link na Bio'.",
            },
            carousel_slide4_sources: {
              type: "string",
              description: "Slide 4 do carrossel: resumo curto das fontes utilizadas, sem links, no máximo 200 caracteres, SEM emojis.",
            },
            stories_text: { type: "string", description: "Texto para Stories" },
            blog_image_prompt: { type: "string", description: "Prompt em inglês para imagem 16:9 do topo do blog (sem texto)" },
            carousel_image_prompts: {
              type: "array",
              items: { type: "string" },
              description: "4 prompts em inglês para fundos de carrossel 4:5.",
            },
            stories_image_prompt: { type: "string", description: "Prompt em inglês para fundo do Stories 9:16." },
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

    const messagesForAI: unknown[] = [
      { role: "system", content: systemPrompt },
      { role: "user", content: "Gere o pacote completo de conteúdos agora. Responda OBRIGATORIAMENTE chamando a função generate_content_pack." },
    ];
    let toolCall: { function: { arguments: string } } | undefined;
    const MAX_ATTEMPTS = 3;
    let lastErr = "";
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const tStart = Date.now();
      try {
        const aiRes = await callAI(messagesForAI, [tool]);
        toolCall = aiRes.choices?.[0]?.message?.tool_calls?.[0];
        if (toolCall) {
          logStep(modePrefix, `callAI tentativa ${attempt} OK`, tStart);
          break;
        }
        lastErr = "tool_calls vazio";
        logStep(modePrefix, `callAI tentativa ${attempt} FAIL (${lastErr})`, tStart);
      } catch (err) {
        lastErr = err instanceof Error ? err.message : String(err);
        logStep(modePrefix, `callAI tentativa ${attempt} ERROR (${lastErr})`, tStart);
      }
      if (attempt < MAX_ATTEMPTS) {
        const backoff = 500 * Math.pow(2, attempt - 1);
        await new Promise((r) => setTimeout(r, backoff));
      }
    }
    if (!toolCall) throw new Error(`AI did not return structured content after ${MAX_ATTEMPTS} attempts: ${lastErr}`);
    const pack = JSON.parse(toolCall.function.arguments);

    // Sanitização: remove emojis e respeita limites de caracteres dos slides
    const stripEmojis = (s: string): string =>
      (s ?? "")
        .replace(/\p{Extended_Pictographic}/gu, "")
        .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/gu, "")
        .replace(/\s+/g, " ")
        .trim();
    const clamp = (s: string, max: number): string =>
      s.length <= max ? s : s.slice(0, Math.max(0, max - 1)).trimEnd() + "…";
    const ensureCta = (s: string): string => {
      const clean = stripEmojis(s).replace(/[.\s]+$/g, "");
      if (/link na bio$/i.test(clean)) return clamp(clean, 75);
      const suffix = " — Link na Bio";
      const room = 75 - suffix.length;
      return clamp(clean, room) + suffix;
    };

    const slide2 = clamp(stripEmojis(pack.carousel_slide2 ?? ""), 300);
    let s3p1 = stripEmojis(pack.carousel_slide3_p1 ?? "");
    let s3p2 = stripEmojis(pack.carousel_slide3_p2 ?? "");
    // Garante soma <= 485 (com quebra de linha entre eles)
    const SLIDE3_MAX = 485;
    if (s3p1.length + s3p2.length + 1 > SLIDE3_MAX) {
      const halfP1 = Math.min(s3p1.length, Math.floor((SLIDE3_MAX - 1) * (s3p1.length / (s3p1.length + s3p2.length))));
      s3p1 = clamp(s3p1, Math.max(40, halfP1));
      s3p2 = clamp(s3p2, Math.max(40, SLIDE3_MAX - 1 - s3p1.length));
    }
    const slide4Cta = ensureCta(pack.carousel_slide4_cta ?? "Saiba mais. Link na Bio");
    const slide4Sources = clamp(stripEmojis(pack.carousel_slide4_sources ?? ""), 200);

    const today = new Date().toLocaleDateString("pt-BR");
    const projectAndDate = `${prefs?.project_name ?? ""}${prefs?.project_name ? ", " : ""}${today}`;

    // Expõe os textos finais já normalizados para uso posterior na composição das imagens
    pack.carousel_slides = {
      slide1: { title: pack.blog_title, subtitle: pack.blog_subtitle, project_and_date: projectAndDate },
      slide2,
      slide3: { p1: s3p1, p2: s3p2 },
      slide4: { cta: slide4Cta, sources: slide4Sources },
    };

    // Monta DOCs como texto plano (.txt — válido como documento; nome .doc para o usuário)
    const blogDoc = `${pack.blog_title}\n${pack.blog_subtitle}\n\n${pack.blog_text}\n\n--- FONTES (ABNT) ---\n${pack.blog_sources_abnt}\n`;
    const socialDoc =
      `POST PRINCIPAL\n${pack.social_post}\n\n` +
      `=== CARROSSEL (4 slides) ===\n` +
      `Slide 1:\n${pack.blog_title}\n${pack.blog_subtitle}\n${projectAndDate}\n\n` +
      `Slide 2:\n${slide2}\n\n` +
      `Slide 3:\n${s3p1}\n\n${s3p2}\n\n` +
      `Slide 4 - CTA:\n${slide4Cta}\n\n` +
      `Slide 4 - Fontes:\n${slide4Sources}\n\n` +
      `=== STORIES ===\n${pack.stories_text}\n`;
    const tipsDoc = `Dicas de uso GPA-Tool\n\n- Revise sempre antes de publicar.\n- Confira fontes citadas.\n- Adapte CTAs ao seu canal.\n- Use os layouts como base — você pode editar no Canva/Photoshop.\n`;
    const metadata = {
      generated_at: new Date().toISOString(),
      audience: interaction.audience,
      sources_used: pack.sources_used,
      preferences: {
        layout_style: prefs?.layout_style,
        communication_style: prefs?.communication_style,
        project_name: prefs?.project_name,
      },
      models: { text: "google/gemini-2.5-flash", image: "google/gemini-2.5-flash-image" },
    };

    // Gerar somente as imagens alvo deste ciclo de estabilização.
    const folder = `${interaction.user_id}/${interactionId}`;
    const filesToRecord: { kind: string; filename: string; storage_path: string; mime: string }[] = [];

    async function uploadPng(path: string, bytes: Uint8Array, prefix: string) {
      const tUpload = Date.now();
      let blob: Blob | null = new Blob([bytes], { type: "image/png" });
      const { error } = await supabase.storage
        .from("generated-content")
        .upload(path, blob, { upsert: true, contentType: "image/png" });
      blob = null;
      if (error) throw error;
      logStep(prefix, "upload", tUpload, ` bytes=${bytes.length}`);
    }

    // ---- BLOG TOPO 16:9 + CARROSSEL-1 4:5 via template ----
    // Estratégia leve: mantém no caller só o PNG comprimido da ilustração.
    // Cada composição decodifica, aplica, descarta a Image e só então carrega template/texto.
    const layoutStyle: "style1" | "style2" = prefs?.layout_style === "style2" ? "style2" : "style1";
    let imageFallback: string | null = null;
    let illuBytes: Uint8Array | null = null;
    if (imageMode === "blog-only" || imageMode === "carousel1-only" || imageMode === "phase1" || imageMode === "phase2") {
      logStep(modePrefix, "gerar ilustração");
      const t1 = Date.now();
      const illustrationPrompt = `${pack.blog_image_prompt}. Editorial illustration, square 1:1, no text, no letters, leave subject roughly centered.`;
      illuBytes = await generateImage(illustrationPrompt);
      logStep(modePrefix, "ilustração gerada", t1, ` bytes=${illuBytes.length}`);
    }

    if (imageMode === "blog-only" || imageMode === "phase1" || imageMode === "phase2") {
      const prefix = `${modePrefix} [blog-topo]`;
      try {
        if (!illuBytes) throw new Error("ilustração ausente");
        logStep(prefix, "compor imagem final");
        const tCompose = Date.now();
      let composed: Uint8Array | null = await composeBlogTopo({
        layoutStyle,
          illustration: illuBytes,
        blogTitle: pack.blog_title,
        projectName: prefs?.project_name ?? "",
        date: new Date(),
          logPrefix: prefix,
      });
        logStep(prefix, "imagem composta", tCompose, ` bytes=${composed.length}`);
      const path1 = `${folder}/01-blog-topo-16x9.png`;
        await uploadPng(path1, composed, prefix);
      composed = null; // libera buffer do PNG final
      filesToRecord.push({
        kind: "image",
        filename: "01-blog-topo-16x9.png",
        storage_path: path1,
        mime: "image/png",
      });
        logStep(prefix, "liberar memória / done");
      } catch (e) {
        const msg = e instanceof Error ? `${e.message}\n${e.stack ?? ""}` : String(e);
        console.error(`${prefix} FAIL:`, msg);
        throw new Error(`Falha na composição do blog-topo: ${msg}`);
      }

      if (imageMode === "blog-only") {
        illuBytes = null;
        logStep(modePrefix, "blog-only: encerrar early-return");
        const path1 = `${folder}/01-blog-topo-16x9.png`;
        const { data: signed } = await supabase.storage
          .from("generated-content")
          .createSignedUrl(path1, 60 * 60 * 24 * 7);
        await supabase
          .from("interactions")
          .update({ status: "done" })
          .eq("id", interactionId);
        return new Response(
          JSON.stringify({
            ok: true,
            imageMode,
            files: 1,
            links: signed?.signedUrl
              ? [{ name: "01-blog-topo-16x9.png", url: signed.signedUrl }]
              : [],
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    if (imageMode === "carousel1-only" || imageMode === "phase1" || imageMode === "phase2") {
      const prefix = `${modePrefix} [carrossel-1]`;
      try {
        if (!illuBytes) throw new Error("ilustração ausente");
        // Ilustração própria do carrossel-1 (fallback: ilustração do blog)
        let c1Illu: Uint8Array = illuBytes;
        const c1Prompt = pack.carousel_image_prompts?.[0];
        if (c1Prompt) {
          try {
            const tImg = Date.now();
            c1Illu = await generateImage(buildImagePrompt(c1Prompt));
            logStep(prefix, "ilustração própria gerada", tImg, ` bytes=${c1Illu.length}`);
          } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            logStep(prefix, `ilustração própria FALHOU, usando a do blog (${msg})`);
            c1Illu = illuBytes;
          }
        }
        logStep(prefix, "compor imagem final");
        const tCompose = Date.now();
      const layoutKey = layoutStyle === "style2" ? "style2_carousel1" : "style1_carousel1";
      let composed: Uint8Array | null = await composeFromTemplate({
        layoutKey,
          illustration: c1Illu,
        blogTitle: pack.blog_title,
        blogSubtitle: pack.blog_subtitle,
        projectName: prefs?.project_name ?? "",
        date: new Date(),
          logPrefix: prefix,
      });
        logStep(prefix, "imagem composta", tCompose, ` bytes=${composed.length}`);
      const path2 = `${folder}/02-carrossel-1-4x5.png`;
        await uploadPng(path2, composed, prefix);
      composed = null;
      filesToRecord.push({
        kind: "image",
        filename: "02-carrossel-1-4x5.png",
        storage_path: path2,
        mime: "image/png",
      });
        logStep(prefix, "liberar memória / done");
      } catch (e) {
        const msg = e instanceof Error ? `${e.message}\n${e.stack ?? ""}` : String(e);
        console.error(`${prefix} FAIL:`, msg);
        if (imageMode === "phase1") {
          imageFallback = `phase1 fallback: carrossel-1 falhou; concluído somente com blog-topo. ${msg}`;
          console.error(`${modePrefix} FALLBACK:`, imageFallback);
        } else {
          throw new Error(`Falha na composição do carrossel-1: ${msg}`);
        }
      }

      if (imageMode === "carousel1-only") {
        illuBytes = null;
        logStep(modePrefix, "carousel1-only: encerrar early-return");
        const path2 = `${folder}/02-carrossel-1-4x5.png`;
        const { data: signed } = await supabase.storage
          .from("generated-content")
          .createSignedUrl(path2, 60 * 60 * 24 * 7);
        await supabase
          .from("interactions")
          .update({ status: "done" })
          .eq("id", interactionId);
        return new Response(
          JSON.stringify({
            ok: true,
            imageMode,
            files: 1,
            links: signed?.signedUrl
              ? [{ name: "02-carrossel-1-4x5.png", url: signed.signedUrl }]
              : [],
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    // ---- PHASE 2 PREP: persist illustration + composition cache; carousels 2-4 vão em phase2a/phase2b ----
    if (imageMode === "phase2") {
      if (!illuBytes) throw new Error("ilustração base ausente para phase2 prep");
      const illuPath = `${folder}/_illu.png`;
      await uploadPng(illuPath, illuBytes, `${modePrefix} [persist-illu]`);
      illuBytes = null;

      const compositionCache = {
        layoutStyle,
        blog_title: pack.blog_title,
        slide2,
        s3p1,
        s3p2,
        slide4Sources,
        illustration_path: illuPath,
        carousel_prompts: (pack.carousel_image_prompts as string[] | undefined) ?? [],
      };
      const docPack = { blogDoc, socialDoc, tipsDoc };
      (metadata as Record<string, unknown>).composition_cache = compositionCache;
      (metadata as Record<string, unknown>).doc_pack = docPack;
      (metadata as Record<string, unknown>).image_generation = { mode: imageMode, fallback: imageFallback };

      await supabase.from("interaction_files").insert(
        filesToRecord.map((f) => ({
          interaction_id: interactionId,
          user_id: interaction.user_id,
          kind: f.kind,
          filename: f.filename,
          storage_path: f.storage_path,
          mime_type: f.mime,
        })),
      );
      await supabase.from("interactions").update({
        status: "processing",
        sources_used: pack.sources_used,
        metadata,
      }).eq("id", interactionId);
      logStep(modePrefix, "phase2 PREP done — aguardando phase2a/phase2b", undefined, ` files=${filesToRecord.length}`);
      return new Response(
        JSON.stringify({ ok: true, imageMode, files: filesToRecord.length, next: ["phase2a", "phase2b"] }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    illuBytes = null;
    logStep(modePrefix, "ilustração comprimida liberada");
    (metadata as Record<string, unknown>).image_generation = {
      mode: imageMode,
      fallback: imageFallback,
    };

    // Upload de docs
    const docs: [string, string, string][] = [
      ["blog-mural.doc", blogDoc, "application/msword"],
      ["redes-sociais.doc", socialDoc, "application/msword"],
      ["dicas.txt", tipsDoc, "text/plain"],
      ["metadata.json", JSON.stringify(metadata, null, 2), "application/json"],
    ];
    for (const [filename, content, mime] of docs) {
      const path = `${folder}/${filename}`;
      const { error } = await supabase.storage
        .from("generated-content")
        .upload(path, new Blob([content], { type: mime }), { upsert: true, contentType: mime });
      if (error) throw error;
      filesToRecord.push({ kind: "document", filename, storage_path: path, mime });
    }
    logStep(modePrefix, "documentos enviados", undefined, ` files=${docs.length}`);

    // Registra no DB
    await supabase.from("interaction_files").insert(
      filesToRecord.map((f) => ({
        interaction_id: interactionId,
        user_id: interaction.user_id,
        kind: f.kind,
        filename: f.filename,
        storage_path: f.storage_path,
        mime_type: f.mime,
      })),
    );

    await supabase
      .from("interactions")
      .update({ status: "done", sources_used: pack.sources_used, metadata })
      .eq("id", interactionId);

    // E-mail (best effort com links assinados de 7 dias)
    const links: { name: string; url: string }[] = [];
    for (const f of filesToRecord) {
      const { data: signed } = await supabase.storage
        .from("generated-content")
        .createSignedUrl(f.storage_path, 60 * 60 * 24 * 7);
      if (signed?.signedUrl) links.push({ name: f.filename, url: signed.signedUrl });
    }

    return new Response(
      JSON.stringify({ ok: true, imageMode, imageFallback, files: filesToRecord.length, links }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("generate-content error:", e);
    const msg = e instanceof Error ? e.message : "Unknown error";
    try {
      const body = await req.clone().json();
      if (body?.interactionId) {
        const supabase = createClient(SUPABASE_URL, SERVICE_KEY);
        await supabase
          .from("interactions")
          .update({ status: "error", error_message: msg })
          .eq("id", body.interactionId);
      }
    } catch { /* ignore */ }
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
