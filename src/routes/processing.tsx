import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/processing")({
  validateSearch: (search: Record<string, unknown>) => ({
    id: String(search.id ?? ""),
    paths: String(search.paths ?? ""),
    imageMode: typeof search.imageMode === "string" ? search.imageMode : "phase1",
  }),
  component: Processing,
});

const STAGES = [
  "Lendo os PDFs dos estudos…",
  "Selecionando até 3 fontes mais sinérgicas com o seu projeto…",
  "Gerando textos de blog e redes sociais…",
  "Gerando imagens (topo de blog, carrossel e Stories)…",
  "Encaixando textos nos templates de layout…",
  "Arquivando arquivos e preparando os links de download…",
];

function Processing() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { id, paths, imageMode } = Route.useSearch();
  const [stage, setStage] = useState(0);
  const triggered = useRef(false);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [user, loading, navigate]);

  useEffect(() => {
    const t = setInterval(() => {
      setStage((s) => Math.min(s + 1, STAGES.length - 1));
    }, 2500);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!user || !id || triggered.current) return;
    triggered.current = true;
    (async () => {
      try {
        const { data, error } = await supabase.functions.invoke("generate-content", {
          body: { interactionId: id, paperPaths: paths.split("|").filter(Boolean), imageMode },
        });
        if (error) throw error;
        if (data?.error) throw new Error(data.error);
        try {
          sessionStorage.setItem(
            `gpa-links-${id}`,
            JSON.stringify(data?.links ?? []),
          );
        } catch { /* ignore quota */ }
        navigate({ to: "/success", search: { id } });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Erro ao gerar conteúdo");
        navigate({ to: "/home" });
      }
    })();
  }, [user, id, paths, imageMode, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background via-secondary/30 to-accent/20 p-4">
      <Card className="w-full max-w-md p-8 text-center">
        <div className="relative mx-auto mb-6 flex h-20 w-20 items-center justify-center">
          <div className="absolute inset-0 animate-ping rounded-full bg-primary/20" />
          <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Sparkles className="h-7 w-7" />
          </div>
        </div>
        <h2 className="text-2xl font-semibold">Aguarde!</h2>
        <p className="mt-2 text-muted-foreground">
          Estamos analisando e gerando o seu conteúdo.
        </p>
        <div className="mt-6 flex items-center justify-center gap-2 text-sm text-primary">
          <Loader2 className="h-4 w-4 animate-spin" />
          {STAGES[stage]}
        </div>
        <p className="mt-6 text-xs text-muted-foreground">
          Isso pode levar 1 a 3 minutos. Não feche esta janela.
        </p>
      </Card>
    </div>
  );
}
