import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Lightbulb } from "lucide-react";

type Tip = { title: string; body: string };

const TEXT_TIPS = {
  intro:
    "Antes de tudo, revise todo o texto gerado. A revisão humana é indispensável. O material gerado precisa ser validado e, se necessário, editado por um especialista, antes da divulgação.",
  items: [
    {
      title: "No arquivo Blog-mural.docx:",
      body: "você encontrará um título principal; um título secundário; e o texto completo de um artigo gerado a partir das referências enviadas, para ser utilizado em Blogs / Murais, Artigos de LinkedIn e/ou Newsletter, com as fontes no formato ABNT.",
    },
    {
      title: "No arquivo Redes-sociais.docx:",
      body: "você encontrará um texto de post principal, para ser utilizado na descrição do post no feed do Instagram, Facebook e/ou LinkedIn, junto ao carrossel de imagens.",
    },
  ] satisfies Tip[],
};

const IMAGE_TIPS = {
  intro:
    "Verifique cada imagem gerada. Caso alguma das imagens não esteja adequada, você poderá substituí-la clicando no botão de ‘gerar novamente’ ao lado de ‘baixar’.",
  items: [
    {
      title: "Imagem de Blog Topo:",
      body: "esta imagem é perfeita para ser utilizada em Blogs; Murais; em artigos do LinkedIn; e Newsletters.",
    },
    {
      title: "Imagens do Carrossel:",
      body: "as quatro imagens do carrossel são complementares e devem ser utilizadas na ordem correta (de 1 a 4), para que o layout fique perfeito. Você deverá utilizá-las no feed do Instagram, no formato retrato; e nos feeds do LinkedIn e Facebook.",
    },
    {
      title: "Stories:",
      body: "esta imagem está adequada para que você possa postar nos Stories do Instagram, adicionando um link externo (o link do post no Blog ou do artigo do LinkedIn, por exemplo). Ao adicionar o link, ele ficará encaixado perfeitamente no layout dos Stories.",
    },
  ] satisfies Tip[],
};

function TipsDialog({
  label,
  title,
  intro,
  items,
}: {
  label: string;
  title: string;
  intro: string;
  items: Tip[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 gap-1 px-2 text-xs font-medium normal-case tracking-normal text-muted-foreground hover:text-foreground"
        >
          <Lightbulb className="h-3.5 w-3.5" />
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="text-left">{intro}</DialogDescription>
        </DialogHeader>
        <ul className="mt-2 space-y-3 text-sm leading-relaxed">
          {items.map((item) => (
            <li key={item.title} className="flex gap-2">
              <span aria-hidden className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span>
                <strong className="font-semibold">{item.title}</strong> {item.body}
              </span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

export function TextTipsDialog(): ReactNode {
  return (
    <TipsDialog
      label="Dicas de uso dos textos"
      title="Dicas de uso dos textos"
      intro={TEXT_TIPS.intro}
      items={TEXT_TIPS.items}
    />
  );
}

export function ImageTipsDialog(): ReactNode {
  return (
    <TipsDialog
      label="Dicas de uso das imagens"
      title="Dicas de uso das imagens"
      intro={IMAGE_TIPS.intro}
      items={IMAGE_TIPS.items}
    />
  );
}
