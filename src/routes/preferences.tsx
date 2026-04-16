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
import { Loader2, Mail, Heart } from "lucide-react";
import { toast } from "sonner";
import layout1 from "@/assets/layout-style1-preview.jpg";
import layout2 from "@/assets/layout-style2-preview.jpg";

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
  const [resending, setResending] = useState<string | null>(null);

  const [driveLink, setDriveLink] = useState("");
  const [projectName, setProjectName] = useState("");
  const [projectDetails, setProjectDetails] = useState("");
  const [biases, setBiases] = useState("");
  const [layoutStyle, setLayoutStyle] = useState<"style1" | "style2">("style1");
  const [commStyle, setCommStyle] = useState<"style1" | "style2" | "style3">("style1");
  const [interactions, setInteractions] = useState<Interaction[]>([]);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: prefs } = await supabase
        .from("preferences")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      if (prefs) {
        setDriveLink(prefs.drive_link ?? "");
        setProjectName(prefs.project_name ?? "");
        setProjectDetails(prefs.project_details ?? "");
        setBiases(prefs.biases_to_avoid ?? "");
        setLayoutStyle((prefs.layout_style as "style1" | "style2") ?? "style1");
        setCommStyle((prefs.communication_style as "style1" | "style2" | "style3") ?? "style1");
      }
      const { data: list } = await supabase
        .from("interactions")
        .select("id, audience, status, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      setInteractions(list ?? []);
    })();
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
            drive_link: driveLink,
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

  const resend = async (id: string) => {
    setResending(id);
    try {
      const { error } = await supabase.functions.invoke("resend-interaction", {
        body: { interactionId: id },
      });
      if (error) throw error;
      toast.success("E-mail reenviado!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao reenviar");
    } finally {
      setResending(null);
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
              <Label>Link da pasta do Drive</Label>
              <Input value={driveLink} onChange={(e) => setDriveLink(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Nome do projeto</Label>
              <Input value={projectName} onChange={(e) => setProjectName(e.target.value)} />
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
          <h2 className="text-lg font-semibold">Estilo</h2>
          <div className="mt-4 space-y-4">
            <div className="space-y-2">
              <Label>Layout</Label>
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
              <Label>Comunicação</Label>
              <div className="grid gap-2">
                {[
                  { id: "style1" as const, label: "Acessível e didático" },
                  { id: "style2" as const, label: "Acadêmico e formal" },
                  { id: "style3" as const, label: "Provocativo e envolvente" },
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
                    {opt.label}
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
                    disabled={it.status !== "done" || resending === it.id}
                    onClick={() => resend(it.id)}
                  >
                    {resending === it.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Mail className="h-3 w-3" />
                    )}
                    Re-enviar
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
