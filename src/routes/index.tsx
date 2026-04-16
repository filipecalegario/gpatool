import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Sparkles } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: "/login" });
      return;
    }
    (async () => {
      const { data } = await supabase
        .from("preferences")
        .select("onboarded")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!data?.onboarded) {
        navigate({ to: "/onboarding" });
      } else {
        navigate({ to: "/home" });
      }
    })();
  }, [user, loading, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-3 text-muted-foreground">
        <Sparkles className="h-8 w-8 animate-pulse text-primary" />
        <p className="text-sm">Carregando GPA-Tool…</p>
      </div>
    </div>
  );
}
