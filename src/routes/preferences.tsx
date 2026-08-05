import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader } from "@/components/app-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Download, Heart, Upload } from "lucide-react";
import { toast } from "sonner";
import layout1 from "@/assets/templates/template_estilo1.png";
import layout2 from "@/assets/templates/template_estilo2.png";
import placeholderLogo from "@/assets/placeholder_marca_projeto.png";
import { resizeLogoTo400 } from "@/lib/resize-logo";
import { zipSync } from "fflate";

const PROJECT_NAME_MAX = 35;

export const Route = createFileRoute("/preferences")({
  component: Preferences,
});

interface Interaction {
  id: string;
  audience: string;
  status: string;
  created_at: string;
}

function Preferences() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);

  const [projectName, setProjectName] = useState("");
  const [projectDetails, setProjectDetails] = useState("");
  const [biases, setBiases] = useState("");
  const [layoutStyle, setLayoutStyle] = useState<"style1" | "style2">("style1");
  const [commStyle, setCommStyle] = useState<"style1" | "style2" | "style3">("style1");
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoUploading, setLogoUploading] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const loadInteractions = async () => {
      const { data: list } = await supabase
        .from("interactions")
        .select("id, audience, status, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (!cancelled) setInteractions(list ?? []);
    };
    (async () => {
      const { data: prefs } = await supabase
        .from("preferences")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      if (prefs && !cancelled) {
        setProjectName(prefs.project_name ?? "");
        setProjectDetails(prefs.project_details ?? "");
        setBiases(prefs.biases_to_avoid ?? "");
        setLayoutStyle((prefs.layout_style as "style1" | "style2") ?? "style1");
        setCommStyle((prefs.communication_style as "style1" | "style2" | "style3") ?? "style1");
        if (prefs.brand_logo_path) {
          const { data: signed } = await supabase.storage
            .from("brand-logos")
            .createSignedUrl(prefs.brand_logo_path, 60 * 60);
          if (signed?.signedUrl && !cancelled) setLogoUrl(signed.signedUrl);
        }
      }
      await loadInteractions();
    })();
    const onVisible = () => {
      if (document.visibilityState === "visible") loadInteractions();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", loadInteractions);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", loadInteractions);
    };
  }, [user]);

  const save = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from("preferences")
        .upsert(
          {
            user_id: user.id,
            project_name: projectName,
            project_details: projectDetails,
            biases_to_avoid: biases,
            layout_style: layoutStyle,
            communication_style: commStyle,
            onboarded: true,
          },
          { onConflict: "user_id" },
        );
      if (error) throw error;
      toast.success("Preferências atualizadas!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  const uploadLogo = async (file: File | null) => {
    if (!user || !file) return;
    setLogoUploading(true);
    try {
      const resized = await resizeLogoTo400(file);
      const ext = resized.type === "image/png" ? "png" : "jpg";
      const path = `${user.id}/logo-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("brand-logos")
        .upload(path, resized, { upsert: true, contentType: resized.type });
      if (upErr) throw upErr;
      const { error: updErr } = await supabase
        .from("preferences")
        .update({ brand_logo_path: path })
        .eq("user_id", user.id);
      if (updErr) throw updErr;
      const { data: signed } = await supabase.storage
        .from("brand-logos")
        .createSignedUrl(path, 60 * 60);
      if (signed?.signedUrl) setLogoUrl(signed.signedUrl);
      toast.success("Marca atualizada!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao enviar marca");
    } finally {
      setLogoUploading(false);
    }
  };

  // Histórico: gera um ZIP sob demanda com todos os arquivos da interação.
  // Conteúdos antigos não abrem mais a tela /success (exclusiva da geração atual).
  const downloadAll = async (id: string) => {
    if (!user) return;
    setDownloading(id);
    try {
      const { data: filesList, error: lErr } = await supabase
        .from("interaction_files")
        .select("filename, storage_path")
        .eq("interaction_id", id)
        .eq("user_id", user.id);
      if (lErr) throw lErr;
      if (!filesList || filesList.length === 0) {
        toast.error("Nenhum arquivo encontrado para esta interação.");
        return;
      }
      const entries: Record<string, Uint8Array> = {};
      for (const f of filesList) {
        if (/(^|\/)dicas\.txt$/i.test(f.filename)) continue;
        const { data: blob } = await supabase.storage
          .from("generated-content")
          .download(f.storage_path);
        if (!blob) continue;
        entries[f.filename] = new Uint8Array(await blob.arrayBuffer());
      }
      if (Object.keys(entries).length === 0) {
        toast.error("Não foi possível baixar os arquivos desta interação.");
        return;
      }
      const zipped = zipSync(entries, { level: 6 });
      const url = URL.createObjectURL(new Blob([zipped], { type: "application/zip" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `conteudo-${id.slice(0, 8)}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao preparar o download");
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="mx-auto max-w-3xl space-y-6 px-6 py-12">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Preferências</h1>
          <p className="mt-1 text-muted-foreground">
            Edite suas configurações e veja o histórico de gerações.
          </p>
        </div>

        <Card className="p-6">
          <h2 className="text-lg font-semibold">Projeto</h2>
          <div className="mt-4 grid gap-4">
            <div className="space-y-2">
              <Label>Nome do projeto</Label>
              <Input
                value={projectName}
                maxLength={PROJECT_NAME_MAX}
                onChange={(e) => setProjectName(e.target.value.slice(0, PROJECT_NAME_MAX))}
              />
              <p className="text-xs text-muted-foreground">
                Máximo de {PROJECT_NAME_MAX} caracteres ({projectName.length}/{PROJECT_NAME_MAX}).
              </p>
            </div>
            <div className="space-y-2">
              <Label>Detalhes e objetivos</Label>
              <Textarea
                rows={3}
                value={projectDetails}
                onChange={(e) => setProjectDetails(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Vieses a evitar</Label>
              <Textarea rows={2} value={biases} onChange={(e) => setBiases(e.target.value)} />
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold">Marca do projeto</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Visualize a marca atual ou envie uma nova.
          </p>
          <div className="mt-4 flex items-center gap-4">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-white">
              <img
                src={logoUrl ?? placeholderLogo}
                alt="Marca atual"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="flex-1 space-y-2">
              <label
                htmlFor="pref-logo"
                className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-primary/40 bg-primary/5 px-4 py-3 text-sm font-medium text-primary transition-colors hover:bg-primary/10 hover:border-primary/60 ${logoUploading ? "pointer-events-none opacity-60" : ""}`}
              >
                <Upload className="h-4 w-4" />
                {logoUploading ? "Enviando..." : "Envie a marca do seu projeto"}
              </label>
              <input
                id="pref-logo"
                type="file"
                accept="image/png,image/jpeg"
                className="sr-only"
                disabled={logoUploading}
                onChange={(e) => uploadLogo(e.target.files?.[0] ?? null)}
              />
              <p className="text-xs text-muted-foreground">
                A marca assinará as imagens de redes sociais. Envie o arquivo em PNG ou JPG,
                no tamanho 400 × 400 px, com fundo branco. Se nenhuma marca for enviada,
                será usado um selo de divulgação científica.
              </p>
            </div>
          </div>
        </Card>


        <Card className="p-6">
          <h2 className="text-lg font-semibold">Estilo</h2>
          <div className="mt-4 space-y-4">
            <div className="space-y-2">
              <Label>Layout</Label>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { id: "style1" as const, src: layout1, label: "Estilo 1 — clever marfim" },
                  { id: "style2" as const, src: layout2, label: "Estilo 2 — sober dark" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLayoutStyle(opt.id)}
                    className={`overflow-hidden rounded-xl border-2 text-left transition-all ${
                      layoutStyle === opt.id
                        ? "border-primary ring-2 ring-primary/20"
                        : "border-border hover:border-primary/50"
                    }`}
                  >
                    <img src={opt.src} alt={opt.label} className="aspect-[4/5] w-full object-cover" />
                    <div className="bg-card px-3 py-2 text-sm font-medium">{opt.label}</div>
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Estilo gráfico das imagens</Label>
              <div className="grid gap-2">
                {[
                  { id: "style1" as const, label: "Fotografia realista", desc: "Qualidade fotográfica editorial e fotorrealismo extremo." },
                  { id: "style2" as const, label: "Ilustração 3D", desc: "Renderizações 3D estilizadas, inspiradas em animações de ficção científica." },
                  { id: "style3" as const, label: "Desenho manual", desc: "Estética analógica: nanquim, hachuras e aquarela em cores sóbrias." },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCommStyle(opt.id)}
                    className={`rounded-lg border-2 p-3 text-left ${
                      commStyle === opt.id
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/50"
                    }`}
                  >
                    <div className="font-medium">{opt.label}</div>
                    <div className="text-sm text-muted-foreground">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <Button onClick={save} disabled={saving} className="mt-6">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Salvar preferências
          </Button>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold">Histórico de gerações</h2>
          {interactions.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">Nenhuma interação ainda.</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {interactions.map((it) => (
                <li
                  key={it.id}
                  className="flex items-center justify-between rounded-lg bg-secondary/40 p-3 text-sm"
                >
                  <div>
                    <div className="font-medium capitalize">Público: {it.audience}</div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(it.created_at).toLocaleString("pt-BR")} · {it.status}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={it.status !== "done" || downloading === it.id}
                    onClick={() => downloadAll(it.id)}
                  >
                    {downloading === it.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Download className="h-3 w-3" />
                    )}
                    Baixar tudo (.zip)
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="border-secondary bg-secondary/40 p-6">
          <div className="flex items-start gap-3">
            <Heart className="mt-1 h-5 w-5 text-primary" />
            <div className="text-sm text-muted-foreground">
              <p className="font-medium text-foreground">Sobre o projeto</p>
              <p className="mt-1">
                O GPA-Tool é um experimento da UFPE para apoiar a divulgação científica
                acessível, ética e bem fundamentada. Seu uso e seus dados ajudam a aprimorar a
                ferramenta.
              </p>
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
}
