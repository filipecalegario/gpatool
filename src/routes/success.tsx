import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, FileText, Image as ImageIcon, Download } from "lucide-react";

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

function Success() {
  const { id } = Route.useSearch();
  const [links, setLinks] = useState<LinkItem[]>([]);

  useEffect(() => {
    if (!id) return;
    try {
      const raw = sessionStorage.getItem(`gpa-links-${id}`);
      if (raw) setLinks(JSON.parse(raw) as LinkItem[]);
    } catch { /* ignore */ }
  }, [id]);

  const docs = links.filter((l) => !isImage(l.name));
  const images = links.filter((l) => isImage(l.name));

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background via-secondary/30 to-accent/20 p-4">
      <Card className="w-full max-w-2xl p-8">
        <div className="text-center">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-secondary">
            <CheckCircle2 className="h-10 w-10 text-primary" />
          </div>
          <h2 className="text-2xl font-semibold">Conteúdo gerado!</h2>
          <p className="mt-2 text-muted-foreground">
            Baixe os arquivos abaixo. Os links são válidos por 7 dias.
          </p>
        </div>

        {links.length === 0 ? (
          <div className="mt-6 rounded-lg bg-secondary/50 p-4 text-center text-sm text-muted-foreground">
            Não encontramos os links nesta sessão. Acesse o histórico para baixar novamente.
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {docs.length > 0 && (
              <section>
                <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  <FileText className="h-4 w-4" /> Documentos
                </h3>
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
                <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  <ImageIcon className="h-4 w-4" /> Imagens
                </h3>
                <ul className="divide-y rounded-lg border">
                  {images.map((l) => (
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
