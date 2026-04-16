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
import { ArrowLeft, ArrowRight, Loader2, FolderOpen, Lightbulb, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import layout1 from "@/assets/layout-style1-preview.jpg";
import layout2 from "@/assets/layout-style2-preview.jpg";

export const Route = createFileRoute("/onboarding")({
  component: Onboarding,
});

function Onboarding() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);

  const [driveLink, setDriveLink] = useState("");
  const [projectName, setProjectName] = useState("");
  const [projectDetails, setProjectDetails] = useState("");
  const [biases, setBiases] = useState("");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [layoutStyle, setLayoutStyle] = useState<"style1" | "style2">("style1");
  const [commStyle, setCommStyle] = useState<"style1" | "style2" | "style3">("style1");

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
        drive_link: driveLink,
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
          {[1, 2, 3, 4].map((n) => (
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
                <h2 className="flex items-center gap-2 text-2xl font-semibold">
                  <FolderOpen className="h-6 w-6 text-primary" />
                  Pasta dos seus papers
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Cole o link da pasta no Drive onde estão os PDFs dos estudos. Esse link fica
                  registrado como referência. A leitura efetiva dos PDFs será feita por upload
                  direto no momento de gerar conteúdo.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="drive">Link da pasta do Google Drive</Label>
                <Input
                  id="drive"
                  placeholder="https://drive.google.com/drive/folders/..."
                  value={driveLink}
                  onChange={(e) => setDriveLink(e.target.value)}
                />
              </div>
              <div className="mt-4 flex items-start gap-2 rounded-lg bg-secondary/50 p-3 text-sm">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <p className="text-muted-foreground">
                  <strong className="text-foreground">Dica:</strong> organize sua pasta no Drive
                  com os PDFs dos estudos mais relevantes. Quanto mais focada a pasta, melhores
                  serão os conteúdos gerados.
                </p>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="mb-6">
                <h2 className="text-2xl font-semibold">Sobre o seu projeto</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Informações sobre seu projeto orientam o tom e o foco do conteúdo gerado.
                </p>
              </div>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="pname">Nome do projeto</Label>
                  <Input
                    id="pname"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                  />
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
                    placeholder="Ex.: linguagem capacitista, simplificações que distorçam o estudo, etc."
                  />
                </div>
              </div>
              <div className="mt-4 flex items-start gap-2 rounded-lg bg-secondary/50 p-3 text-sm">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <p className="text-muted-foreground">
                  <strong className="text-foreground">Dica:</strong> seja específico. "Evitar
                  linguagem alarmista sobre saúde mental" funciona melhor que "evitar exageros".
                </p>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="mb-6">
                <h2 className="text-2xl font-semibold">Identidade visual</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Escolha sua marca e o estilo dos materiais.
                </p>
              </div>
              <div className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="logo">Logo da marca (PNG/JPG)</Label>
                  <Input
                    id="logo"
                    type="file"
                    accept="image/*"
                    onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Estilo de layout</Label>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { id: "style1" as const, src: layout1, label: "Estilo 1 — orgânico" },
                      { id: "style2" as const, src: layout2, label: "Estilo 2 — editorial" },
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
                  <Label>Estilo de comunicação</Label>
                  <div className="grid gap-2">
                    {[
                      { id: "style1" as const, label: "Acessível e didático", desc: "Linguagem simples, exemplos do dia a dia." },
                      { id: "style2" as const, label: "Acadêmico e formal", desc: "Tom técnico, respeitando termos da área." },
                      { id: "style3" as const, label: "Provocativo e envolvente", desc: "Tom que estimula reflexão e debate." },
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
                  <strong className="text-foreground">Dica:</strong> você pode trocar tudo isso
                  depois em "Preferências".
                </p>
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <div className="mb-6 text-center">
                <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-primary" />
                <h2 className="text-2xl font-semibold">Tudo pronto!</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  A cada interação você vai receber por e-mail:
                </p>
              </div>
              <ul className="space-y-2 text-sm">
                {[
                  "1 documento (DOC) para blog/mural com título, subtítulo, texto principal e fontes em ABNT",
                  "1 documento (DOC) para redes sociais com texto de post, 4 textos de feed e 1 de Stories",
                  "1 imagem 16:9 para topo de blog",
                  "4 imagens 4:5 para carrossel de Instagram",
                  "1 imagem 9:16 para Stories",
                  "1 arquivo de dicas e 1 de metadados",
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
            {step < 4 ? (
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
