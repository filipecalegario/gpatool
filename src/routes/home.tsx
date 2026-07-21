import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader } from "@/components/app-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Sparkles, Upload, Loader2, FileText, X } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/home")({
  component: Home,
});

type Audience = "geral" | "especialista" | "impactado";

function Home() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [audience, setAudience] = useState<Audience>("geral");
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [user, loading, navigate]);

  const MAX_FILES = 3;
  const MAX_MSG = "Você pode enviar no máximo 3 artigos científicos por vez.";

  const addFiles = (incoming: File[]) => {
    setFiles((prev) => {
      const room = MAX_FILES - prev.length;
      if (room <= 0) {
        toast.error(MAX_MSG);
        return prev;
      }
      if (incoming.length > room) {
        toast.error(MAX_MSG);
      }
      return [...prev, ...incoming.slice(0, room)];
    });
  };

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const dropped = Array.from(e.dataTransfer.files).filter((f) => f.type === "application/pdf");
    addFiles(dropped);
  }, []);

  const onSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []).filter((f) => f.type === "application/pdf");
    addFiles(selected);
    e.target.value = "";
  };

  const generate = async () => {
    if (!user) return;
    if (files.length === 0) {
      toast.error("Envie ao menos 1 PDF para gerar o conteúdo.");
      return;
    }
    if (files.length > MAX_FILES) {
      toast.error(MAX_MSG);
      return;
    }
    setSubmitting(true);
    try {
      // 1) cria interação
      const { data: interaction, error: iErr } = await supabase
        .from("interactions")
        .insert({ user_id: user.id, audience, status: "pending" })
        .select()
        .single();
      if (iErr) throw iErr;

      // 2) sobe PDFs (sanitiza nome para evitar "Invalid key" do Storage)
      const sanitize = (name: string) => {
        const dot = name.lastIndexOf(".");
        const base = dot > 0 ? name.slice(0, dot) : name;
        const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "") : "pdf";
        const safeBase = base
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-zA-Z0-9-_]+/g, "-")
          .replace(/-+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 80) || "paper";
        return `${safeBase}.${ext || "pdf"}`;
      };
      const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 MB, alinhado ao limite do edge function
      const paperPaths: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        if (f.size > MAX_PDF_BYTES) {
          throw new Error(
            `O arquivo "${f.name}" tem ${(f.size / 1024 / 1024).toFixed(1)} MB. O limite é 15 MB por PDF.`,
          );
        }
        const safeName = `${i + 1}-${sanitize(f.name)}`;
        const path = `${user.id}/${interaction.id}/${safeName}`;

        // Retry até 3 tentativas com backoff, para tolerar falhas transitórias de rede
        // (Failed to fetch, conexão abortada, etc.)
        let upErr: unknown = null;
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            const { error } = await supabase.storage.from("papers").upload(path, f, {
              contentType: "application/pdf",
              upsert: true,
            });
            if (error) {
              upErr = error;
            } else {
              upErr = null;
              break;
            }
          } catch (netErr) {
            // TypeError: Failed to fetch cai aqui
            upErr = netErr;
          }
          if (attempt < 3) {
            await new Promise((r) => setTimeout(r, 800 * attempt));
          }
        }
        if (upErr) {
          const name = (upErr as { name?: string })?.name ?? "Error";
          const msg = upErr instanceof Error ? upErr.message : String(upErr);
          console.error("[upload papers] falhou após retries", {
            attempt: 3,
            path,
            fileName: f.name,
            fileSize: f.size,
            errorName: name,
            errorMessage: msg,
          });
          throw new Error(
            `Falha ao enviar "${f.name}" após 3 tentativas (${name}: ${msg}). Verifique sua conexão e tente novamente.`,
          );
        }
        paperPaths.push(path);
      }

      navigate({ to: "/processing", search: { id: interaction.id, paths: paperPaths.join("|") } });
    } catch (err) {
      console.error("[home submit] erro", err);
      toast.error(err instanceof Error ? err.message : "Erro ao iniciar geração");
      setSubmitting(false);
    }
  };

  const audiences: { id: Audience; label: string; desc: string }[] = [
    { id: "geral", label: "Público geral", desc: "Pessoas curiosas, leitura leve" },
    { id: "especialista", label: "Especialistas", desc: "Profissionais e pesquisadores" },
    { id: "impactado", label: "Pessoas impactadas", desc: "Quem é diretamente afetado pelo tema" },
  ];

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="mx-auto max-w-3xl px-6 py-12">
        <h1 className="text-3xl font-semibold tracking-tight">Vamos gerar conteúdo</h1>
        <p className="mt-2 text-muted-foreground">
          Selecione o público-alvo do conteúdo que será gerado e envie até 3 PDFs de estudos
          que sejam relacionados ao mesmo tema. Em instantes, o GPA-Tool criará os conteúdos
          prontos para você baixar, validar e publicar.
        </p>

        <Card className="mt-8 p-6">
          <Label className="text-base">Público-alvo</Label>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            {audiences.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setAudience(a.id)}
                className={`rounded-xl border-2 p-4 text-left transition-all ${
                  audience === a.id
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/50"
                }`}
              >
                <div className="font-medium">{a.label}</div>
                <div className="mt-1 text-xs text-muted-foreground">{a.desc}</div>
              </button>
            ))}
          </div>
        </Card>

        <Card className="mt-4 p-6">
          <Label className="text-base">PDFs dos estudos</Label>
          <p className="mt-1 text-sm text-muted-foreground">
            Envie até 3 artigos científicos em PDF por interação. Ao enviar mais de um, a IA
            vai considerar sempre o primeiro arquivo como a fonte principal e foco do conteúdo
            gerado, enquanto os demais servirão como fontes secundárias de informação.{" "}
            <span className="font-medium">
              Limite: 3 PDFs por vez ({files.length}/{MAX_FILES} selecionados).
            </span>
          </p>

          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={onDrop}
            className="mt-4 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/40 px-6 py-10 transition-colors hover:border-primary hover:bg-primary/5"
          >
            <Upload className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Arraste PDFs ou <span className="font-medium text-primary">clique aqui</span>
            </p>
            <input
              type="file"
              accept="application/pdf"
              multiple
              className="hidden"
              onChange={onSelect}
            />
          </label>

          {files.length > 0 && (
            <ul className="mt-4 space-y-2">
              {files.map((f, i) => (
                <li
                  key={i}
                  className="flex items-center justify-between rounded-lg bg-secondary/50 p-3 text-sm"
                >
                  <div className="flex items-center gap-2 truncate">
                    <FileText className="h-4 w-4 shrink-0 text-primary" />
                    <span className="truncate">{f.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {(f.size / 1024).toFixed(0)} KB
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFiles(files.filter((_, j) => j !== i))}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Button size="lg" className="mt-6 w-full" onClick={generate} disabled={submitting}>
          {submitting ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Sparkles className="h-5 w-5" />
          )}
          Gerar conteúdo
        </Button>
      </main>
    </div>
  );
}
