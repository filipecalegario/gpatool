import { FileText, Image as ImageIcon, AlertCircle } from "lucide-react";

export function TextsTipsContent() {
  return (
    <div className="space-y-4 text-sm leading-relaxed">
      <div className="flex items-start gap-2 rounded-md border border-primary/20 bg-primary/5 p-3">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p>
          Antes de tudo, <strong>revise todo o texto gerado</strong>. O GPA produziu o melhor material
          possível, mas a revisão humana é indispensável. O material precisa ser validado e, se necessário,
          editado por um especialista antes da divulgação.
        </p>
      </div>

      <div className="flex items-start gap-3">
        <FileText className="mt-1 h-4 w-4 shrink-0 text-primary" />
        <div>
          <p className="font-semibold">Blog-mural.doc</p>
          <p className="text-muted-foreground">
            Contém um <u>título principal</u>, um <u>título secundário</u> e o <u>texto completo do artigo</u>{" "}
            gerado a partir das referências enviadas — pronto para uso em Blogs / Murais, artigos de LinkedIn
            e/ou Newsletter, com as fontes no formato ABNT.
          </p>
        </div>
      </div>

      <div className="flex items-start gap-3">
        <FileText className="mt-1 h-4 w-4 shrink-0 text-primary" />
        <div>
          <p className="font-semibold">Redes-sociais.doc</p>
          <p className="text-muted-foreground">
            Contém o texto do <u>post principal</u>, para ser utilizado na descrição do post no feed do
            Instagram, Facebook e/ou LinkedIn, junto ao carrossel de imagens.
          </p>
        </div>
      </div>
    </div>
  );
}

export function ImagesTipsContent() {
  return (
    <div className="space-y-4 text-sm leading-relaxed">
      <div className="flex items-start gap-2 rounded-md border border-primary/20 bg-primary/5 p-3">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p>
          Verifique cada imagem gerada. Caso alguma não esteja adequada, você poderá substituí-la clicando no
          botão de <em>gerar novamente</em> ao lado de <em>baixar</em>.
        </p>
      </div>

      <div className="flex items-start gap-3">
        <ImageIcon className="mt-1 h-4 w-4 shrink-0 text-primary" />
        <div>
          <p className="font-semibold">Imagem de Blog Topo</p>
          <p className="text-muted-foreground">
            Perfeita para usar em <u>Blogs</u>, <u>Murais</u>, <u>artigos do LinkedIn</u> e <u>Newsletters</u>.
          </p>
        </div>
      </div>

      <div className="flex items-start gap-3">
        <ImageIcon className="mt-1 h-4 w-4 shrink-0 text-primary" />
        <div>
          <p className="font-semibold">Imagens do Carrossel</p>
          <p className="text-muted-foreground">
            As quatro imagens são complementares e devem ser utilizadas na ordem correta (de 1 a 4), para que
            o layout fique perfeito. Use-as no <u>feed do Instagram</u> (formato retrato) e nos{" "}
            <u>feeds do LinkedIn</u> e <u>Facebook</u>.
          </p>
        </div>
      </div>

      <div className="flex items-start gap-3">
        <ImageIcon className="mt-1 h-4 w-4 shrink-0 text-primary" />
        <div>
          <p className="font-semibold">Stories</p>
          <p className="text-muted-foreground">
            Adequada para os <u>Stories do Instagram</u>. Adicione um link externo (do post no Blog ou do
            artigo do LinkedIn, por exemplo) e ele se encaixará perfeitamente no layout dos Stories.
          </p>
        </div>
      </div>
    </div>
  );
}
