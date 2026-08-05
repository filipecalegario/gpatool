import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, FileText, Image as ImageIcon, Download, Loader2 } from "lucide-react";
import { TextTipsDialog, ImageTipsDialog } from "@/components/usage-tips";
import { ReplaceIllustrationDialog } from "@/components/replace-illustration";

type LinkItem = { name: string; url: string };

export const Route = createFileRoute("/success")({
  validateSearch: (search: Record<string, unknown>) => ({
    id: typeof search.id === "string" ? search.id : "",
  }),
  component: Success,
});

function isImage(name: string) {
  return /\.(png|jpe?g|webp|gif)$/i.test(name);
}

// Arquivo interno de dicas: nunca exibido nem disponibilizado ao usuário
function isHiddenFile(name: string) {
  return /(^|\/)dicas\.txt$/i.test(name.trim());
}

// Slide do carrossel (1-4) a partir do nome do arquivo
function carouselSlot(name: string): number | null {
  const m = /^02-carrossel-([1-4])-4x5\.png$/i.exec(name.trim());
  return m ? Number(m[1]) : null;
}

function Success() {
  const { id } = Route.useSearch();
  const [links, setLinks] = useState<LinkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Esta tela é exclusiva da geração atual (marcador criado ao concluir o processamento)
  const [isFresh, setIsFresh] = useState<boolean | null>(null);

  useEffect(() => {
    try {
      setIsFresh(!!id && sessionStorage.getItem(`gpa-fresh-${id}`) === "1");
    } catch {
      setIsFresh(false);
    }
  }, [id]);


  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      // 1) Tenta sessionStorage (resposta direta da geração)
      try {
        const raw = sessionStorage.getItem(`gpa-links-${id}`);
        if (raw) {
          const parsed = (JSON.parse(raw) as LinkItem[]).filter((l) => !isHiddenFile(l.name));
          if (Array.isArray(parsed) && parsed.length > 0) {
            if (!cancelled) {
              setLinks(parsed);
              setLoading(false);
            }
            return;
          }
        }
      } catch { /* ignore */ }

      // 2) Fallback: busca arquivos no banco e gera signed URLs novas
      try {
        const { data: filesList, error: lErr } = await supabase
          .from("interaction_files")
          .select("filename, storage_path")
          .eq("interaction_id", id);
        if (lErr) throw lErr;
        if (!filesList || filesList.length === 0) {
          if (!cancelled) {
            setError("Nenhum arquivo encontrado para esta geração ainda. Aguarde alguns segundos e atualize.");
            setLoading(false);
          }
          return;
        }
        const out: LinkItem[] = [];
        for (const f of filesList) {
          // filtra dicas.txt antes de gerar qualquer URL de download
          if (isHiddenFile(f.filename) || isHiddenFile(f.storage_path)) continue;
          const { data: signed } = await supabase.storage
            .from("generated-content")
            .createSignedUrl(f.storage_path, 60 * 60 * 24 * 7);
          if (signed?.signedUrl) out.push({ name: f.filename, url: signed.signedUrl });
        }
        if (!cancelled) {
          setLinks(out);
          try { sessionStorage.setItem(`gpa-links-${id}`, JSON.stringify(out)); } catch { /* ignore */ }
          setLoading(false);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Falha ao carregar arquivos");
          setLoading(false);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  const visible = links.filter((l) => !isHiddenFile(l.name));
  const docs = visible.filter((l) => !isImage(l.name));
  const images = visible.filter((l) => isImage(l.name));

  const replaceLink = (name: string, url: string) => {
    setLinks((prev) => {
      const next = prev.map((l) => (l.name === name ? { name, url } : l));
      try { sessionStorage.setItem(`gpa-links-${id}`, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };

  // Acesso exclusivo à geração atual
  if (isFresh === false) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background via-secondary/30 to-accent/20 p-4">
        <Card className="w-full max-w-lg p-8 text-center">
          <h2 className="text-2xl font-semibold">Esta tela é da geração atual</h2>
          <p className="mt-2 text-muted-foreground">
            Para conteúdos anteriores, use o botão “Baixar tudo (.zip)” no histórico das Preferências.
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Button asChild size="lg" className="flex-1">
              <Link to="/preferences">Ir para o histórico</Link>
            </Button>
            <Button asChild variant="ghost" size="lg" className="flex-1">
              <Link to="/home">Gerar novo conteúdo</Link>
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background via-secondary/30 to-accent/20 p-4">
      <Card className="w-full max-w-2xl p-8">
        <div className="text-center">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-secondary">
            <CheckCircle2 className="h-10 w-10 text-primary" />
          </div>
          <h2 className="text-2xl font-semibold">Conteúdo gerado!</h2>
          <p className="mt-2 text-muted-foreground">
            Baixe e revise os arquivos abaixo. O download estará disponível por 7 dias. Consulte as dicas de uso para saber como utilizar melhor os conteúdos gerados.
          </p>
        </div>


        {loading ? (
          <div className="mt-6 flex items-center justify-center gap-2 rounded-lg bg-secondary/50 p-6 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando arquivos…
          </div>
        ) : error ? (
          <div className="mt-6 rounded-lg bg-secondary/50 p-4 text-center text-sm text-muted-foreground">
            {error}
          </div>
        ) : visible.length === 0 ? (
          <div className="mt-6 rounded-lg bg-secondary/50 p-4 text-center text-sm text-muted-foreground">
            Não encontramos arquivos para esta geração. Acesse o histórico para tentar novamente.
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {docs.length > 0 && (
              <section>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    <FileText className="h-4 w-4" /> Documentos
                  </h3>
                  <TextTipsDialog />
                </div>

                <ul className="divide-y rounded-lg border">
                  {docs.map((l) => (
                    <li key={l.url} className="flex items-center justify-between gap-3 p-3">
                      <span className="truncate text-sm">{l.name}</span>
                      <Button asChild size="sm" variant="outline">
                        <a href={l.url} download={l.name} target="_blank" rel="noreferrer">
                          <Download className="mr-1 h-4 w-4" /> Baixar
                        </a>
                      </Button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {images.length > 0 && (
              <section>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    <ImageIcon className="h-4 w-4" /> Imagens
                  </h3>
                  <ImageTipsDialog />
                </div>
                <ul className="divide-y rounded-lg border">
                  {images.map((l) => {
                    const slot = carouselSlot(l.name);
                    return (
                      <li key={l.name} className="flex flex-wrap items-center justify-between gap-2 p-3">
                        <span className="truncate text-sm">{l.name}</span>
                        <div className="flex items-center gap-1">
                          {slot && id ? (
                            <ReplaceIllustrationDialog
                              interactionId={id}
                              slot={slot}
                              currentUrl={l.url}
                              onReplaced={(url) => replaceLink(l.name, url)}
                            />
                          ) : null}
                          <Button asChild size="sm" variant="outline">
                            <a href={l.url} download={l.name} target="_blank" rel="noreferrer">
                              <Download className="mr-1 h-4 w-4" /> Baixar
                            </a>
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </div>
        )}


        <div className="mt-8 flex flex-col gap-2 sm:flex-row">
          <Button asChild size="lg" className="flex-1">
            <Link to="/home">Gerar novo conteúdo</Link>
          </Button>
          <Button asChild variant="ghost" size="lg" className="flex-1">
            <Link to="/preferences">Ver histórico</Link>
          </Button>
        </div>
      </Card>
    </div>
  );
}
