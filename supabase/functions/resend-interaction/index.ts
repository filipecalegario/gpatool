import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { interactionId } = await req.json();
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: files } = await supabase
      .from("interaction_files")
      .select("filename, storage_path")
      .eq("interaction_id", interactionId);
    const links: { name: string; url: string }[] = [];
    for (const f of files ?? []) {
      const { data: signed } = await supabase.storage
        .from("generated-content")
        .createSignedUrl(f.storage_path, 60 * 60 * 24 * 7);
      if (signed?.signedUrl) links.push({ name: f.filename, url: signed.signedUrl });
    }
    return new Response(JSON.stringify({ ok: true, links }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
