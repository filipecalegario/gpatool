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
    imageMode: typeof search.imageMode === "string" ? search.imageMode : "phase2",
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
        const paperPaths = paths.split("|").filter(Boolean);
        // PHASE 2 PREP: blog-topo + carrossel-1 + persist illustration/cache
        const r1 = await supabase.functions.invoke("generate-content", {
          body: { interactionId: id, paperPaths, imageMode: "phase2" },
        });
        if (r1.error) throw r1.error;
        if (r1.data?.error) throw new Error(r1.data.error);

        // PHASE 2A: carrossel-2 (uma composição por invocação — evita estouro de CPU)
        const r2 = await supabase.functions.invoke("generate-content", {
          body: { interactionId: id, imageMode: "phase2a" },
        });
        if (r2.error) throw r2.error;
        if (r2.data?.error) throw new Error(r2.data.error);

        // PHASE 2C: carrossel-3
        const r2c = await supabase.functions.invoke("generate-content", {
          body: { interactionId: id, imageMode: "phase2c" },
        });
        if (r2c.error) throw r2c.error;
        if (r2c.data?.error) throw new Error(r2c.data.error);

        // PHASE 2B: carrossel-4 + docs + finaliza
        const r3 = await supabase.functions.invoke("generate-content", {
          body: { interactionId: id, imageMode: "phase2b" },
        });
        if (r3.error) throw r3.error;
        if (r3.data?.error) throw new Error(r3.data.error);

        try {
          sessionStorage.setItem(`gpa-links-${id}`, JSON.stringify(r3.data?.links ?? []));
          sessionStorage.setItem(`gpa-fresh-${id}`, "1");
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
