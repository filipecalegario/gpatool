import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Loader2, Wand2 } from "lucide-react";
import { toast } from "sonner";

type Props = {
  interactionId: string;
  slot: number;
  currentUrl: string;
  onReplaced: (url: string) => void;
};

export function ReplaceIllustrationDialog({ interactionId, slot, currentUrl, onReplaced }: Props) {
  const [open, setOpen] = useState(false);
  const [instruction, setInstruction] = useState("");
  const [generating, setGenerating] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [altUrl, setAltUrl] = useState<string | null>(null);

  const call = async (imageMode: string, extra: Record<string, unknown> = {}) => {
    const { data, error } = await supabase.functions.invoke("generate-content", {
      body: { interactionId, imageMode, slide: slot, ...extra },
    });
    if (error) throw error;
    if (data?.error) throw new Error(String(data.error));
    return data as Record<string, unknown>;
  };

  const discard = async () => {
    try {
      await call("replace-discard");
    } catch {
      /* limpeza best-effort */
    }
  };

  const close = (next: boolean) => {
    setOpen(next);
    if (!next) {
      if (altUrl) void discard();
      setAltUrl(null);
      setInstruction("");
    }
  };

  const generate = async () => {
    if (!instruction.trim()) {
      toast.error("Descreva a mudança desejada.");
      return;
    }
    setGenerating(true);
    try {
      const data = await call("replace-alt", { instruction: instruction.trim() });
      const url = data.alternativeUrl as string | null;
      if (!url) throw new Error("A alternativa não pôde ser gerada.");
      setAltUrl(url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao gerar alternativa");
    } finally {
      setGenerating(false);
    }
  };

  const confirm = async () => {
    setConfirming(true);
    try {
      const data = await call("replace-confirm");
      const url = data.url as string | null;
      if (url) onReplaced(url);
      toast.success("Ilustração substituída!");
      setAltUrl(null);
      setInstruction("");
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao confirmar substituição");
    } finally {
      setConfirming(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          <Wand2 className="mr-1 h-4 w-4" /> Substituir ilustração
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Substituir ilustração — carrossel {slot}</DialogTitle>
          <DialogDescription>
            Descreva a mudança desejada. Os textos do slide permanecem exatamente os mesmos.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label htmlFor={`instr-${slot}`}>O que deve mudar na ilustração?</Label>
          <Textarea
            id={`instr-${slot}`}
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            placeholder="Ex.: mostrar um laboratório com pesquisadoras, luz natural e tons mais claros"
            rows={3}
          />
        </div>

        {altUrl && (
          <div className="grid grid-cols-2 gap-4">
            <figure className="space-y-1">
              <figcaption className="text-xs font-medium text-muted-foreground">Atual</figcaption>
              <img src={currentUrl} alt={`Slide ${slot} atual`} className="w-full rounded-md border" />
            </figure>
            <figure className="space-y-1">
              <figcaption className="text-xs font-medium text-muted-foreground">Alternativa</figcaption>
              <img src={altUrl} alt={`Alternativa para o slide ${slot}`} className="w-full rounded-md border" />
            </figure>
          </div>
        )}

        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="outline" onClick={generate} disabled={generating || confirming}>
            {generating ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
            {altUrl ? "Gerar outra alternativa" : "Gerar alternativa"}
          </Button>
          <Button onClick={confirm} disabled={!altUrl || generating || confirming}>
            {confirming ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
            Confirmar substituição
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
