import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { textToDocx, DOCX_MIME } from "./docx.ts";
import { composeBlogTopo, composeFromTemplate } from "./compose-blog-topo.ts";
import {
  AUDIENCE_LABEL,
  IMAGE_STYLES,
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
  | "phase2c"
  | "replace-alt"
  | "replace-confirm"
  | "replace-discard";

function resolveImageMode(value: unknown): ImageMode {
  let raw = typeof value === "string" ? value : Deno.env.get("GPA_IMAGE_MODE");
  if (raw === "fase1") raw = "phase1";
  if (raw === "fase2") raw = "phase2";
  if (raw === "fase2a") raw = "phase2a";
  if (raw === "fase2b") raw = "phase2b";
  if (raw === "fase2c") raw = "phase2c";
  const valid: ImageMode[] = [
    "blog-only", "carousel1-only", "phase1", "phase2", "phase2a", "phase2b", "phase2c",
    "replace-alt", "replace-confirm", "replace-discard",
  ];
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

// COMM_STYLES e AUDIENCE_LABEL agora vivem em ./prompts.ts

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

// buildImagePrompt agora vive em ./prompts.ts

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const {
      interactionId,
      paperPaths,
      imageMode: requestedImageMode,
      slide: requestedSlide,
      instruction: requestedInstruction,
    } = await req.json();
    const imageMode = resolveImageMode(requestedImageMode);
    const modePrefix = `[${imageMode}]`;
    logStep(modePrefix, "start");
    if (!interactionId) throw new Error("interactionId required");

    // ============= SUBSTITUIÇÃO DE ILUSTRAÇÃO (carrosséis 1-4) =============
    // replace-alt      -> gera alternativa (arquivo _alt/carousel{N}.png, sempre sobrescrito)
    // replace-confirm  -> recompõe o slide final com a alternativa e a promove a ilustração corrente
    // replace-discard  -> remove a alternativa órfã
    if (imageMode === "replace-alt" || imageMode === "replace-confirm" || imageMode === "replace-discard") {
      const supabase = createClient(SUPABASE_URL, SERVICE_KEY);
      const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
      const { data: userData } = await supabase.auth.getUser(token);
      const authUser = userData?.user;
      if (!authUser) {
        return new Response(JSON.stringify({ error: "Não autorizado" }), {
          status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const slot = Number(requestedSlide);
      if (![1, 2, 3, 4].includes(slot)) throw new Error("slide inválido (use 1 a 4)");

      const { data: interaction, error: iErr } = await supabase
        .from("interactions").select("*").eq("id", interactionId).single();
      if (iErr) throw iErr;
      if (interaction.user_id !== authUser.id) {
        return new Response(JSON.stringify({ error: "Não autorizado" }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const meta = (interaction.metadata ?? {}) as Record<string, unknown>;
      const cache = meta.composition_cache as {
        layoutStyle: "style1" | "style2";
        blog_title: string;
        blog_subtitle?: string;
        slide2: string;
        s3p1: string;
        s3p2: string;
        slide4Sources: string;
        carousel_prompts?: string[];
      } | undefined;
      if (!cache) throw new Error("Esta geração não suporta substituição de ilustração.");

      const metaPrefs = (meta.preferences ?? {}) as Record<string, string | undefined>;
      const imageStyle = IMAGE_STYLES[metaPrefs.communication_style ?? "style1"];
      const projectName = metaPrefs.project_name ?? "";
      const layoutStyle = cache.layoutStyle === "style2" ? "style2" : "style1";

      const folder = `${interaction.user_id}/${interactionId}`;
      const illuPath = `${folder}/_illu_carousel${slot}.png`;
      const altPath = `${folder}/_alt/carousel${slot}.png`;
      const finalPath = `${folder}/02-carrossel-${slot}-4x5.png`;

      const jsonOk = (body: Record<string, unknown>) =>
        new Response(JSON.stringify({ ok: true, imageMode, ...body }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });

      if (imageMode === "replace-discard") {
        await supabase.storage.from("generated-content").remove([altPath]).catch(() => {});
        return jsonOk({ discarded: true });
      }

      if (imageMode === "replace-alt") {
        const { data: baseBlob } = await supabase.storage.from("generated-content").download(illuPath);
        if (!baseBlob) {
          throw new Error("Esta geração é anterior ao recurso de substituição de ilustração.");
        }
        const instruction = typeof requestedInstruction === "string" ? requestedInstruction.trim() : "";
        if (!instruction) throw new Error("Descreva a mudança desejada na ilustração.");
        const base = cache.carousel_prompts?.[slot - 1] ?? cache.blog_title;
        const bytes = await generateImage(
          buildImagePrompt(`${base}. Ajuste solicitado pelo usuário: ${instruction}`, imageStyle),
        );
        const { error: upErr } = await supabase.storage.from("generated-content")
          .upload(altPath, new Blob([bytes], { type: "image/png" }), { upsert: true, contentType: "image/png" });
        if (upErr) throw upErr;
        const { data: altSigned } = await supabase.storage
          .from("generated-content").createSignedUrl(altPath, 60 * 60);
        const { data: curSigned } = await supabase.storage
          .from("generated-content").createSignedUrl(finalPath, 60 * 60);
        logStep(modePrefix, `alternativa gerada slide=${slot}`, undefined, ` bytes=${bytes.length}`);
        return jsonOk({
          alternativeUrl: altSigned?.signedUrl ?? null,
          currentUrl: curSigned?.signedUrl ?? null,
        });
      }

      // replace-confirm
      const { data: altBlob } = await supabase.storage.from("generated-content").download(altPath);
      if (!altBlob) throw new Error("Nenhuma alternativa pendente para confirmar.");
      const altBytes = new Uint8Array(await altBlob.arrayBuffer());

      let brandLogoBytes: Uint8Array | null = null;
      if (slot === 4) {
        const { data: prefsRow } = await supabase
          .from("preferences").select("brand_logo_path").eq("user_id", interaction.user_id).maybeSingle();
        const logoPath = (prefsRow as { brand_logo_path?: string } | null)?.brand_logo_path;
        if (logoPath) {
          const { data: logoBlob } = await supabase.storage.from("brand-logos").download(logoPath);
          if (logoBlob) brandLogoBytes = new Uint8Array(await logoBlob.arrayBuffer());
        }
        if (!brandLogoBytes) {
          const mod = await import("./templates/placeholder_brand_logo.png.ts");
          const bin = atob(mod.placeholder_brand_logo_png);
          const u = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          brandLogoBytes = u;
        }
      }

      const composeArgs: Record<string, unknown> = {
        layoutKey: `${layoutStyle}_carousel${slot}`,
        illustration: altBytes,
        blogTitle: cache.blog_title,
        blogSubtitle: cache.blog_subtitle ?? "",
        projectName,
        date: new Date(),
        logPrefix: `${modePrefix} [carrossel-${slot}]`,
      };
      if (slot === 2) composeArgs.texts = { slide2: cache.slide2 };
      if (slot === 3) composeArgs.texts = { slide3_p1: cache.s3p1, slide3_p2: cache.s3p2 };
      if (slot === 4) {
        composeArgs.texts = { main_title: cache.blog_title, references_summary: cache.slide4Sources };
        composeArgs.brandLogo = brandLogoBytes;
        composeArgs.brandLogoBox = { x: 540, y: 675, w: 400, h: 400 };
      }

      const composed = await composeFromTemplate(composeArgs as Parameters<typeof composeFromTemplate>[0]);
      const { error: finalErr } = await supabase.storage.from("generated-content")
        .upload(finalPath, new Blob([composed], { type: "image/png" }), { upsert: true, contentType: "image/png" });
      if (finalErr) throw finalErr;
      // promove a alternativa a ilustração corrente do slide (sobrescreve) e limpa a alternativa
      const { error: promoteErr } = await supabase.storage.from("generated-content")
        .upload(illuPath, new Blob([altBytes], { type: "image/png" }), { upsert: true, contentType: "image/png" });
      if (promoteErr) throw promoteErr;
      await supabase.storage.from("generated-content").remove([altPath]).catch(() => {});

      const { data: newSigned } = await supabase.storage
        .from("generated-content").createSignedUrl(finalPath, 60 * 60 * 24 * 7);
      logStep(modePrefix, `slide ${slot} recomposto`, undefined, ` bytes=${composed.length}`);
      return jsonOk({ filename: `02-carrossel-${slot}-4x5.png`, url: newSigned?.signedUrl ?? null });
    }
    // ============= FIM SUBSTITUIÇÃO =============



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
        blog_subtitle?: string;
        slide2: string;
        s3p1: string;
        s3p2: string;
        slide4Sources: string;
        illustration_path: string;
        carousel1_path?: string;
        carousel_prompts?: string[];
      } | undefined;
      if (!cache) throw new Error("composition_cache ausente — execute phase2 primeiro");
      const folder = `${interaction.user_id}/${interactionId}`;
      const layoutStyle = cache.layoutStyle;
      const projectName = prefs?.project_name ?? "";
      const imageStyle = IMAGE_STYLES[(prefs as { communication_style?: string } | null)?.communication_style ?? "style1"];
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
        let bytes: Uint8Array | null = null;
        const prompt = cache!.carousel_prompts?.[promptIndex];
        if (prompt) {
          try {
            const tImg = Date.now();
            bytes = await generateImage(buildImagePrompt(prompt, imageStyle));
            logStep(prefix, "ilustração própria gerada", tImg, ` bytes=${bytes.length}`);
          } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            logStep(prefix, `ilustração própria FALHOU, usando a do blog (${msg})`);
          }
        }
        if (!bytes) bytes = await loadFallbackIllu();
        // Persiste a ilustração CRUA deste carrossel (base para substituição futura)
        try {
          await uploadPng(`${folder}/_illu_carousel${promptIndex + 1}.png`, bytes, `${prefix} [persist-illu]`);
        } catch (e) {
          console.error(`${prefix} falha ao persistir ilustração crua:`, e instanceof Error ? e.message : String(e));
        }
        return bytes;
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
      // Fase 2 marca: carrega o logo do usuário (bucket brand-logos) com fallback
      // para o placeholder embutido. Carrega UMA vez e reusa nas 2 composições.
      let brandLogoBytes: Uint8Array | null = null;
      try {
        const logoPath = (prefs as { brand_logo_path?: string } | null)?.brand_logo_path;
        if (logoPath) {
          const { data: blob, error } = await supabase.storage
            .from("brand-logos").download(logoPath);
          if (!error && blob) {
            brandLogoBytes = new Uint8Array(await blob.arrayBuffer());
            logStep(modePrefix, "marca do usuário carregada", undefined, ` bytes=${brandLogoBytes.length}`);
          } else {
            logStep(modePrefix, "marca do usuário ausente — usando placeholder", undefined, ` err=${error?.message ?? "no-blob"}`);
          }
        }
      } catch (e) {
        console.error(`${modePrefix} falha ao baixar marca do usuário (usando placeholder):`, e instanceof Error ? e.message : String(e));
      }
      if (!brandLogoBytes) {
        const mod = await import("./templates/placeholder_brand_logo.png.ts");
        const b64 = mod.placeholder_brand_logo_png;
        const bin = atob(b64);
        const u = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        brandLogoBytes = u;
        logStep(modePrefix, "placeholder de marca carregado", undefined, ` bytes=${brandLogoBytes.length}`);
      }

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
          brandLogo: brandLogoBytes,
          brandLogoBox: { x: 540, y: 675, w: 400, h: 400 },
        });
        logStep(prefix, "composta", t, ` bytes=${composed.length}`);
        const path = `${folder}/02-carrossel-4-4x5.png`;
        await uploadPng(path, composed, prefix);
        composed = null;
        filesToRecord.push({ kind: "image", filename: "02-carrossel-4-4x5.png", storage_path: path, mime: "image/png" });
      }

      // STORIES 9x16 — reusa a MESMA ILUSTRAÇÃO do carrossel-1 (raw, antes da composição de textos)
      {
        const prefix = `${modePrefix} [stories]`;
        try {
          const tDl = Date.now();
          const { data: blob, error: dlErr } = await supabase.storage
            .from("generated-content").download(cache.illustration_path);
          if (dlErr || !blob) throw new Error(`download ilustração falhou: ${dlErr?.message}`);
          const c1Bytes = new Uint8Array(await blob.arrayBuffer());
          logStep(prefix, "ilustração baixada", tDl, ` bytes=${c1Bytes.length}`);

          const t = Date.now();
          let composed: Uint8Array | null = await composeFromTemplate({
            layoutKey: layoutStyle === "style2" ? "style2_stories" : "style1_stories",
            illustration: c1Bytes,
            blogTitle: cache.blog_title,
            blogSubtitle: cache.blog_subtitle ?? "",
            projectName,
            date: new Date(),
            logPrefix: prefix,
            texts: { main_title: cache.blog_title },
            brandLogo: brandLogoBytes,
            brandLogoBox: { x: 540, y: 510, w: 400, h: 400 },
          });
          logStep(prefix, "composta", t, ` bytes=${composed.length}`);
          const path = `${folder}/03-stories-9x16.png`;
          await uploadPng(path, composed, prefix);
          composed = null;
          filesToRecord.push({ kind: "image", filename: "03-stories-9x16.png", storage_path: path, mime: "image/png" });
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          console.error(`${prefix} FAIL (não bloqueia entrega):`, msg);
        }
      }


      // Documentos finais (vêm do pack persistido em metadata)
      const docPack = meta.doc_pack as {
        blogDoc: string; socialDoc: string; tipsDoc: string;
      } | undefined;
      if (docPack) {
        const docs: [string, string | Uint8Array, string][] = [
          ["blog-mural.docx", await textToDocx("blog", docPack.blogDoc), DOCX_MIME],
          ["redes-sociais.docx", await textToDocx("social", docPack.socialDoc), DOCX_MIME],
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

    // Baixar PDFs do bucket `papers` e anexar como blocos multimodais (Gemini lê PDF nativamente)
    const paperNames = (paperPaths as string[] | undefined) ?? [];
    const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 MB por PDF
    const paperBlocks: { type: "file"; file: { filename: string; file_data: string } }[] = [];
    const sourceLines: string[] = [];
    let totalPdfBytes = 0;
    for (let i = 0; i < paperNames.length; i++) {
      const path = paperNames[i];
      const filename = path.split("/").pop() ?? `artigo-${i + 1}.pdf`;
      const tDl = Date.now();
      const { data: blob, error } = await supabase.storage.from("papers").download(path);
      if (error || !blob) {
        throw new Error(`Falha ao baixar PDF "${filename}": ${error?.message ?? "arquivo indisponível"}`);
      }
      const buf = new Uint8Array(await blob.arrayBuffer());
      if (buf.length > MAX_PDF_BYTES) {
        throw new Error(`O arquivo "${filename}" tem ${(buf.length / 1024 / 1024).toFixed(1)} MB. O limite por PDF é 15 MB.`);
      }
      // base64 sem estourar stack
      let bin = "";
      const CHUNK = 0x8000;
      for (let j = 0; j < buf.length; j += CHUNK) {
        bin += String.fromCharCode(...buf.subarray(j, j + CHUNK));
      }
      const b64 = btoa(bin);
      paperBlocks.push({
        type: "file",
        file: { filename, file_data: `data:application/pdf;base64,${b64}` },
      });
      const role = i === 0 ? "PRINCIPAL" : "SECUNDÁRIO";
      sourceLines.push(`${i + 1}. ${role}: ${filename}`);
      totalPdfBytes += buf.length;
      logStep(modePrefix, `pdf carregado [${role}]`, tDl, ` file=${filename} bytes=${buf.length}`);
    }
    const sourcesContext = sourceLines.length
      ? sourceLines.join("\n")
      : "Nenhum paper enviado.";
    logStep(modePrefix, "pdfs prontos", undefined, ` count=${paperBlocks.length} totalBytes=${totalPdfBytes}`);

    const imageStyle = IMAGE_STYLES[prefs?.communication_style ?? "style1"];
    const audience = AUDIENCE_LABEL[interaction.audience];
    const projectInfo = `Projeto: ${prefs?.project_name ?? "—"}\nObjetivos: ${prefs?.project_details ?? "—"}\nVieses a evitar: ${prefs?.biases_to_avoid ?? "—"}`;

    const systemPrompt = buildSystemPrompt({ projectInfo, audience, sourcesContext });

    // Extração estruturada via tool calling (schema em ./prompts.ts)
    const tool = contentPackTool;

    const userContent: unknown[] = [
      { type: "text", text: USER_TRIGGER_MESSAGE },
      ...paperBlocks,
    ];
    const messagesForAI: unknown[] = [
      { role: "system", content: systemPrompt },
      { role: "user", content: userContent },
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
    const clamp = (s: string, max: number): string => {
      if (s.length <= max) return s;
      const cut = s.slice(0, max);
      // Corte limpo na fronteira da palavra, sem reticências
      const trimmed = cut.replace(/\s+\S*$/, "").trimEnd();
      return trimmed.length >= Math.floor(max * 0.6) ? trimmed : cut.trimEnd();
    };
    const ensureCta = (s: string): string => {
      const clean = stripEmojis(s).replace(/[.\s]+$/g, "");
      if (/link na bio$/i.test(clean)) return clamp(clean, 80);
      const suffix = " — Link na Bio";
      const room = 80 - suffix.length;
      return clamp(clean, room) + suffix;
    };

    const slide2 = clamp(stripEmojis(pack.carousel_slide2 ?? ""), 320);
    let s3p1 = stripEmojis(pack.carousel_slide3_p1 ?? "");
    let s3p2 = stripEmojis(pack.carousel_slide3_p2 ?? "");
    // Garante soma <= 520 (com quebra de linha entre eles)
    const SLIDE3_MAX = 520;
    if (s3p1.length + s3p2.length + 1 > SLIDE3_MAX) {
      const halfP1 = Math.min(s3p1.length, Math.floor((SLIDE3_MAX - 1) * (s3p1.length / (s3p1.length + s3p2.length))));
      s3p1 = clamp(s3p1, Math.max(40, halfP1));
      s3p2 = clamp(s3p2, Math.max(40, SLIDE3_MAX - 1 - s3p1.length));
    }
    const slide4Cta = ensureCta(pack.carousel_slide4_cta ?? "Saiba mais. Link na Bio");
    const slide4Sources = clamp(stripEmojis(pack.carousel_slide4_sources ?? ""), 220);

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
      const illustrationPrompt = buildIllustrationPrompt(pack.blog_image_prompt, imageStyle);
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
            c1Illu = await generateImage(buildImagePrompt(c1Prompt, imageStyle));
            logStep(prefix, "ilustração própria gerada", tImg, ` bytes=${c1Illu.length}`);
          } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            logStep(prefix, `ilustração própria FALHOU, usando a do blog (${msg})`);
            c1Illu = illuBytes;
          }
        }
        // Persiste a ilustração CRUA do carrossel-1 (base para substituição futura)
        try {
          await uploadPng(`${folder}/_illu_carousel1.png`, c1Illu, `${prefix} [persist-illu]`);
        } catch (e) {
          console.error(`${prefix} falha ao persistir ilustração crua:`, e instanceof Error ? e.message : String(e));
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
        blog_subtitle: pack.blog_subtitle,
        slide2,
        s3p1,
        s3p2,
        slide4Sources,
        illustration_path: illuPath,
        carousel1_path: `${folder}/02-carrossel-1-4x5.png`,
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
    const docs: [string, string | Uint8Array, string][] = [
      ["blog-mural.docx", await textToDocx("blog", blogDoc), DOCX_MIME],
      ["redes-sociais.docx", await textToDocx("social", socialDoc), DOCX_MIME],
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
