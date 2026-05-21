// Resizes an image File proportionally so it fits inside 400x400 px,
// without cropping and without distortion. Returns a new File (PNG or JPG
// preserving original type when possible).
export async function resizeLogoTo400(file: File): Promise<File> {
  const accepted = ["image/png", "image/jpeg", "image/jpg"];
  if (!accepted.includes(file.type)) {
    throw new Error("Formato inválido. Envie PNG ou JPG.");
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    i.src = dataUrl;
  });

  const MAX = 400;
  const scale = Math.min(MAX / img.width, MAX / img.height, 1);
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponível.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, w, h);

  const isPng = file.type === "image/png";
  const mime = isPng ? "image/png" : "image/jpeg";
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, mime, isPng ? undefined : 0.92),
  );
  if (!blob) throw new Error("Falha ao processar a imagem.");

  const ext = isPng ? "png" : "jpg";
  return new File([blob], `logo.${ext}`, { type: mime });
}
