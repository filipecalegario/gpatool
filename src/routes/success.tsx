import { createFileRoute, Link } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Mail } from "lucide-react";

export const Route = createFileRoute("/success")({
  component: Success,
});

function Success() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background via-secondary/30 to-accent/20 p-4">
      <Card className="w-full max-w-md p-8 text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-secondary">
          <CheckCircle2 className="h-10 w-10 text-primary" />
        </div>
        <h2 className="text-2xl font-semibold">Conteúdo gerado!</h2>
        <p className="mt-2 text-muted-foreground">
          O seu conteúdo foi gerado e enviado para o seu e-mail.
        </p>
        <div className="mt-4 flex items-center justify-center gap-2 rounded-lg bg-secondary/50 p-3 text-sm text-muted-foreground">
          <Mail className="h-4 w-4 text-primary" />
          Verifique sua caixa de entrada (e o spam, se necessário).
        </div>
        <Button asChild size="lg" className="mt-6 w-full">
          <Link to="/home">Voltar para tela inicial</Link>
        </Button>
        <Button asChild variant="ghost" size="sm" className="mt-2 w-full">
          <Link to="/preferences">Ver histórico</Link>
        </Button>
      </Card>
    </div>
  );
}
