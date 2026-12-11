// Gera .docx reais a partir das mesmas strings de texto usadas antes no .doc.
export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const SOCIAL_LABEL = /^(POST PRINCIPAL|=== CARROSSEL \(4 slides\) ===|=== STORIES ===|Slide \d( - (CTA|Fontes))?:)\s*$/;
const BLOG_SOURCES_LABEL = /^--- FONTES \(ABNT\) ---$/;

export async function textToDocx(kind: "blog" | "social", text: string): Promise<Uint8Array> {
  const { Document, Packer, Paragraph, TextRun } = await import("npm:docx@9.5.1");
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const children: InstanceType<typeof Paragraph>[] = [];
  let buf: string[] = [];
  const flush = () => {
    if (buf.length) {
      const runs = buf.map((l, i) => new TextRun({ text: l, break: i > 0 ? 1 : 0 }));
      children.push(new Paragraph({ children: runs, spacing: { after: 160 } }));
      buf = [];
    }
  };
  lines.forEach((line, i) => {
    if (kind === "blog" && i === 0) {
      children.push(new Paragraph({ children: [new TextRun({ text: line, bold: true, size: 32 })], spacing: { after: 120 } }));
      return;
    }
    if (kind === "blog" && i === 1) {
      children.push(new Paragraph({ children: [new TextRun({ text: line, italics: true })], spacing: { after: 240 } }));
      return;
    }
    const isLabel = kind === "blog" ? BLOG_SOURCES_LABEL.test(line.trim()) : SOCIAL_LABEL.test(line.trim());
    if (isLabel) {
      flush();
      const label = kind === "blog" ? "Fontes (ABNT)" : line.trim();
      children.push(new Paragraph({ children: [new TextRun({ text: label, bold: true })], spacing: { before: 200, after: 80 } }));
      return;
    }
    if (line.trim() === "") { flush(); return; }
    buf.push(line);
  });
  flush();
  const doc = new Document({ sections: [{ children }] });
  const out = await Packer.toBuffer(doc);
  return new Uint8Array(out);
}
