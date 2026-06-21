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
import { ArrowLeft, ArrowRight, Loader2, Lightbulb, CheckCircle2, Upload } from "lucide-react";
import { toast } from "sonner";
import layout1 from "@/assets/templates/template_estilo1.png";
import layout2 from "@/assets/templates/template_estilo2.png";
import placeholderLogo from "@/assets/placeholder_marca_projeto.png";
import { resizeLogoTo400 } from "@/lib/resize-logo";

const PROJECT_NAME_MAX = 35;

export const Route = createFileRoute("/onboarding")({
  component: Onboarding,
});

const TOTAL_STEPS = 3;

function Onboarding() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);

  const [projectName, setProjectName] = useState("");
  const [projectDetails, setProjectDetails] = useState("");
  const [biases, setBiases] = useState("");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [layoutStyle, setLayoutStyle] = useState<"style1" | "style2">("style1");
  const [commStyle, setCommStyle] = useState<"style1" | "style2" | "style3">("style1");

  const handleLogoSelect = async (file: File | null) => {
    if (!file) {
      setLogoFile(null);
      setLogoPreview(null);
      return;
    }
    try {
      const resized = await resizeLogoTo400(file);
      setLogoFile(resized);
      setLogoPreview(URL.createObjectURL(resized));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao ler imagem");
    }
  };

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [user, loading, navigate]);

  const finish = async () => {
    if (!user) return;
    setSaving(true);
    try {
      let logoPath: string | null = null;
      if (logoFile) {
        const ext = logoFile.name.split(".").pop();
        const path = `${user.id}/logo-${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("brand-logos")
          .upload(path, logoFile, { upsert: true });
        if (upErr) throw upErr;
        logoPath = path;
      }

      const payload = {
        user_id: user.id,
        project_name: projectName,
        project_details: projectDetails,
        biases_to_avoid: biases,
        brand_logo_path: logoPath,
        layout_style: layoutStyle,
        communication_style: commStyle,
        onboarded: true,
      };

      const { error } = await supabase
        .from("preferences")
        .upsert(payload, { onConflict: "user_id" });
      if (error) throw error;

      toast.success("Configurações salvas!");
      navigate({ to: "/home" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="mx-auto max-w-2xl px-6 py-12">
        <div className="mb-8 flex items-center gap-2">
          {Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1).map((n) => (
            <div
              key={n}
              className={`h-2 flex-1 rounded-full transition-colors ${
                n <= step ? "bg-primary" : "bg-muted"
              }`}
            />
          ))}
        </div>

        <Card className="p-8">
          {step === 1 && (
            <>
              <div className="mb-6">
                <h2 className="text-2xl font-semibold">Sobre o seu projeto</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Forneça as informações do projeto (ou instituição) através do qual você fará divulgação científica. Estas informações orientam o tom e o foco dos conteúdos gerados.
                </p>
              </div>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="pname">Nome do projeto</Label>
                  <Input
                    id="pname"
                    value={projectName}
                    maxLength={PROJECT_NAME_MAX}
                    onChange={(e) => setProjectName(e.target.value.slice(0, PROJECT_NAME_MAX))}
                  />
                  <p className="text-xs text-muted-foreground">
                    Máximo de {PROJECT_NAME_MAX} caracteres ({projectName.length}/{PROJECT_NAME_MAX}).
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pdet">Detalhes e objetivos</Label>
                  <Textarea
                    id="pdet"
                    rows={4}
                    value={projectDetails}
                    onChange={(e) => setProjectDetails(e.target.value)}
                    placeholder="O que esse projeto busca comunicar? Quem ele atende?"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bias">Vieses a evitar</Label>
                  <Textarea
                    id="bias"
                    rows={3}
                    value={biases}
                    onChange={(e) => setBiases(e.target.value)}
                    placeholder="Liste aqui os cuidados necessários para que os conteúdos gerados sejam adequados ao público-alvo do seu projeto."
                  />
                </div>
              </div>
              <div className="mt-4 flex items-start gap-2 rounded-lg bg-secondary/50 p-3 text-sm">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <p className="text-muted-foreground">
                  <strong className="text-foreground">Não se preocupe!</strong> Se necessário, você poderá atualizar estas informações mais tarde, em "Preferências".
                </p>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="mb-6">
                <h2 className="text-2xl font-semibold">Identidade visual</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Escolha sua marca e o estilo dos materiais.
                </p>
              </div>
              <div className="space-y-6">
                <div className="space-y-2">
                  <Label>Marca do projeto</Label>
                  <div className="flex items-center gap-4">
                    <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-white">
                      <img
                        src={logoPreview ?? placeholderLogo}
                        alt="Pré-visualização da marca"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="flex-1 space-y-2">
                      <label
                        htmlFor="logo"
                        className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-primary/40 bg-primary/5 px-4 py-3 text-sm font-medium text-primary transition-colors hover:bg-primary/10 hover:border-primary/60"
                      >
                        <Upload className="h-4 w-4" />
                        Envie a marca do seu projeto
                      </label>
                      <input
                        id="logo"
                        type="file"
                        accept="image/png,image/jpeg"
                        className="sr-only"
                        onChange={(e) => handleLogoSelect(e.target.files?.[0] ?? null)}
                      />
                      <p className="text-xs text-muted-foreground">
                        A marca assinará as imagens de redes sociais. Envie o arquivo em PNG ou JPG,
                        no tamanho 400 × 400 px, com fundo branco. Se nenhuma marca for enviada,
                        será usado um selo de divulgação científica.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Estilo de layout</Label>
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
                        className={`rounded-lg border-2 p-3 text-left transition-all ${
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
              <div className="mt-4 flex items-start gap-2 rounded-lg bg-secondary/50 p-3 text-sm">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <p className="text-muted-foreground">
                  <strong className="text-foreground">Dica:</strong> você poderá alterar estas configurações sempre que quiser, em "Preferências".
                </p>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="mb-6 text-center">
                <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-primary" />
                <h2 className="text-2xl font-semibold">Tudo pronto!</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  A cada interação, você poderá enviar de 1 até 3 artigos científicos. O GPA-Tool
                  estudará cuidadosamente cada fonte e, com base nas suas opções de configuração,
                  criará e disponibilizará para download os seguintes conteúdos prontos para postar:
                </p>
              </div>
              <ul className="space-y-2 text-sm">
                {[
                  "1 documento (DOC) para blog/mural com título, subtítulo, texto principal e fontes em ABNT",
                  "1 documento (DOC) para redes sociais com texto de post, 4 textos de feed e 1 de Stories",
                  "1 imagem 16:9 para topo de blog ou para a publicação de artigos no LinkedIn, Notion, etc.",
                  "4 imagens 4:5 para carrossel de Instagram",
                  "1 imagem 9:16 para Stories",
                  "1 arquivo de metadados",
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2 rounded-lg bg-secondary/40 p-3">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </>
          )}

          <div className="mt-8 flex items-center justify-between">
            <Button
              variant="ghost"
              onClick={() => setStep(step - 1)}
              disabled={step === 1 || saving}
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </Button>
            {step < TOTAL_STEPS ? (
              <Button onClick={() => setStep(step + 1)}>
                Próximo
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={finish} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Finalizar
              </Button>
            )}
          </div>
        </Card>
      </main>
    </div>
  );
}
