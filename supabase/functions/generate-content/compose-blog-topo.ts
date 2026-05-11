// Composição de peças visuais a partir de:
//  1. Ilustração gerada por IA (decodificada uma única vez)
//  2. Template PNG fixo (style1/style2 — blog-topo ou carrossel-1) — lazy-load
//  3. Layout JSON (coordinateSystem = "center")
import { Image } from "https://deno.land/x/imagescript@1.2.17/mod.ts";
import { LAYOUTS, type LayoutKey } from "./templates/layouts.ts";

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// ---------- LAZY LOADERS (sem cache: descarta bytes após uso) ----------
// Carrega APENAS o template do estilo selecionado, decodifica de Base64,
// e devolve os bytes. Quem chamar deve descartar a referência logo após
// decodificar para Image, para liberar ~8MB de Base64+bytes para o GC.
function memApprox(): string {
  try {
    const m = Deno.memoryUsage?.();
    return m ? ` heap=${Math.round(m.heapUsed / 1024 / 1024)}MB rss=${Math.round(m.rss / 1024 / 1024)}MB` : "";
  } catch {
    return "";
  }
}

function logStep(prefix: string | undefined, step: string, start?: number, extra = "") {
  if (!prefix) return;
  const elapsed = start ? ` ${Date.now() - start}ms` : "";
  console.log(`${prefix} ${step}${elapsed}${extra}${memApprox()}`);
}

async function loadTemplateBytes(name: string, logPrefix?: string): Promise<Uint8Array> {
  const t0 = Date.now();
  logStep(logPrefix, `carregar template ${name}`);
  let mod: { [k: string]: string };
  switch (name) {
    case "style1_01-blog-topo-16x9.png":
      mod = await import("./templates/style1_01-blog-topo-16x9.png.ts");
      break;
    case "style2_01-blog-topo-16x9.png":
      mod = await import("./templates/style2_01-blog-topo-16x9.png.ts");
      break;
    case "style1_02-carrossel-1-4x5.png":
      mod = await import("./templates/style1_02-carrossel-1-4x5.png.ts");
      break;
    case "style2_02-carrossel-1-4x5.png":
      mod = await import("./templates/style2_02-carrossel-1-4x5.png.ts");
      break;
    case "style1_02-carrossel-2-4x5.png":
      mod = await import("./templates/style1_02-carrossel-2-4x5.png.ts");
      break;
    case "style1_02-carrossel-3-4x5.png":
      mod = await import("./templates/style1_02-carrossel-3-4x5.png.ts");
      break;
    case "style1_02-carrossel-4-4x5.png":
      mod = await import("./templates/style1_02-carrossel-4-4x5.png.ts");
      break;
    case "style2_02-carrossel-2-4x5.png":
      mod = await import("./templates/style2_02-carrossel-2-4x5.png.ts");
      break;
    case "style2_02-carrossel-3-4x5.png":
      mod = await import("./templates/style2_02-carrossel-3-4x5.png.ts");
      break;
    case "style2_02-carrossel-4-4x5.png":
      mod = await import("./templates/style2_02-carrossel-4-4x5.png.ts");
      break;
    default:
      throw new Error(`Template desconhecido: ${name}`);
  }
  const b64 = mod[Object.keys(mod)[0]] as string;
  const bytes = b64ToBytes(b64);
  logStep(logPrefix, `template carregado`, t0, ` bytes=${bytes.length}`);
  return bytes;
}

let _fontBold: Uint8Array | null = null;
let _fontRegular: Uint8Array | null = null;
async function getFont(weight: string, logPrefix?: string): Promise<Uint8Array> {
  const isBold = weight === "700" || weight === "bold";
  if (isBold) {
    if (!_fontBold) {
      const t0 = Date.now();
      logStep(logPrefix, "carregar fonte Montserrat-Bold");
      const m = await import("./templates/Montserrat-Bold.ttf.ts");
      _fontBold = b64ToBytes(m.Montserrat_Bold_ttf);
      logStep(logPrefix, "fonte Bold carregada", t0, ` bytes=${_fontBold.length}`);
    }
    return _fontBold;
  }
  if (!_fontRegular) {
    const t0 = Date.now();
    logStep(logPrefix, "carregar fonte Montserrat-Regular");
    const m = await import("./templates/Montserrat-Regular.ttf.ts");
    _fontRegular = b64ToBytes(m.Montserrat_Regular_ttf);
    logStep(logPrefix, "fonte Regular carregada", t0, ` bytes=${_fontRegular.length}`);
  }
  return _fontRegular;
}

type Zone = {
  id: string;
  type: "image" | "text";
  source?: string;
  format?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fit?: string;
  clip?: boolean;
  maxChars?: number;
  constraints?: { projectNameMaxChars?: number };
  textStyle?: {
    fontFamily?: string;
    fontWeight?: string;
    fontSize: number;
    color: string;
    textAlign?: "left" | "center" | "right";
    verticalAlign?: "top" | "middle" | "bottom";
    lineHeight?: number;
  };
  fitBehavior?: {
    mode?: string;
    minFontSize?: number;
    allowWrap?: boolean;
    ellipsis?: boolean;
  };
};

type LayoutSpec = {
  templateName: string;
  outputName: string;
  canvas: { width: number; height: number };
  coordinateSystem: "center" | "topleft";
  templateImage: string;
  zones: Zone[];
};

function hexToRgba(hex: string): number {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return (r << 24) | (g << 16) | (b << 8) | 0xff;
}

function toTopLeft(zone: Zone, coordSys: string) {
  if (coordSys === "center") {
    return { x: Math.round(zone.x - zone.width / 2), y: Math.round(zone.y - zone.height / 2) };
  }
  return { x: zone.x, y: zone.y };
}

// Faz cover-fit. Quando a ilustração veio como bytes desta composição,
// pode mutar a imagem local e evita clone pesado; se veio Image compartilhada,
// preserva o original com clone.
function coverFit(src: Image, w: number, h: number, canMutate: boolean): Image {
  const sw = src.width;
  const sh = src.height;
  const scale = Math.max(w / sw, h / sh);
  const nw = Math.ceil(sw * scale);
  const nh = Math.ceil(sh * scale);
  const resized = (canMutate ? src : src.clone()).resize(nw, nh);
  const cx = Math.max(0, Math.floor((nw - w) / 2));
  const cy = Math.max(0, Math.floor((nh - h) / 2));
  return resized.crop(cx, cy, w, h);
}

async function wrapText(
  text: string,
  font: Uint8Array,
  fontSize: number,
  maxWidth: number,
  color: number,
): Promise<{ lines: Image[]; lineHeight: number }> {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const trial = current ? `${current} ${w}` : w;
    const test = await Image.renderText(font, fontSize, trial, color);
    if (test.width <= maxWidth || !current) {
      current = trial;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  const rendered: Image[] = [];
  for (const ln of lines) {
    rendered.push(await Image.renderText(font, fontSize, ln, color));
  }
  return { lines: rendered, lineHeight: fontSize };
}

function clampChars(s: string, max?: number, ellipsis = false): string {
  if (!max || s.length <= max) return s;
  return ellipsis ? s.slice(0, Math.max(0, max - 1)) + "…" : s.slice(0, max);
}

async function drawText(
  canvas: Image,
  zone: Zone,
  coordSys: string,
  text: string,
  logPrefix?: string,
) {
  const ts = zone.textStyle!;
  const fb = zone.fitBehavior ?? {};
  const { x, y } = toTopLeft(zone, coordSys);
  const color = hexToRgba(ts.color);
  const font = await getFont(ts.fontWeight ?? "400", logPrefix);
  const lineHeightFactor = ts.lineHeight ?? 1.1;
  const allowWrap = fb.allowWrap ?? true;
  const minFs = fb.minFontSize ?? Math.max(10, Math.floor(ts.fontSize * 0.6));

  let fs = ts.fontSize;
  let wrapped: { lines: Image[]; lineHeight: number } | null = null;

  while (fs >= minFs) {
    if (allowWrap) {
      wrapped = await wrapText(text, font, fs, zone.width, color);
    } else {
      const single = await Image.renderText(font, fs, text, color);
      wrapped = { lines: [single], lineHeight: fs };
    }
    const totalH = Math.ceil(wrapped.lines.length * fs * lineHeightFactor);
    const maxLineW = Math.max(...wrapped.lines.map((l) => l.width));
    if (totalH <= zone.height && maxLineW <= zone.width) break;
    fs -= 4; // passo maior para reduzir iterações
    wrapped = null;
  }

  if (!wrapped) {
    if (fb.ellipsis && !allowWrap) {
      let t = text;
      while (t.length > 1) {
        t = t.slice(0, -1);
        const r = await Image.renderText(font, minFs, t + "…", color);
        if (r.width <= zone.width) {
          wrapped = { lines: [r], lineHeight: minFs };
          break;
        }
      }
    }
    if (!wrapped) {
      const single = await Image.renderText(font, minFs, text, color);
      wrapped = { lines: [single], lineHeight: minFs };
    }
    fs = minFs;
  }

  const totalH = Math.ceil(wrapped.lines.length * fs * lineHeightFactor);
  let cursorY = y;
  if ((ts.verticalAlign ?? "top") === "middle") {
    cursorY = y + Math.floor((zone.height - totalH) / 2);
  } else if (ts.verticalAlign === "bottom") {
    cursorY = y + (zone.height - totalH);
  }

  for (const line of wrapped.lines) {
    let lineX = x;
    if (ts.textAlign === "center") lineX = x + Math.floor((zone.width - line.width) / 2);
    else if (ts.textAlign === "right") lineX = x + (zone.width - line.width);
    canvas.composite(line, lineX, cursorY);
    cursorY += Math.ceil(fs * lineHeightFactor);
  }
}

export type ExtraTexts = {
  slide2?: string;
  slide3_p1?: string;
  slide3_p2?: string;
  main_title?: string;
  references_summary?: string;
};

export async function composeFromTemplate(opts: {
  layoutKey: LayoutKey;
  // Aceita bytes brutos OU Image já decodificada (preferir Image para reuso)
  illustration: Uint8Array | Image;
  blogTitle: string;
  blogSubtitle?: string;
  projectName: string;
  date: Date;
  logPrefix?: string;
  texts?: ExtraTexts;
}): Promise<Uint8Array> {
  const spec = LAYOUTS[opts.layoutKey] as unknown as LayoutSpec;
  const t0 = Date.now();

  const decodeIlluStart = Date.now();
  const canMutateIllustration = !(opts.illustration instanceof Image);
  let illuImg: Image | null = opts.illustration instanceof Image
    ? opts.illustration
    : await Image.decode(opts.illustration);
  if (!(opts.illustration instanceof Image)) {
    logStep(opts.logPrefix, "decodificar ilustração", decodeIlluStart, ` ${illuImg.width}x${illuImg.height}`);
  }

  const canvas = new Image(spec.canvas.width, spec.canvas.height);
  canvas.fill(0xffffffff);

  const imgZone = spec.zones.find((z) => z.type === "image");
  if (imgZone) {
    const tFit = Date.now();
    let fitted: Image | null = coverFit(illuImg, imgZone.width, imgZone.height, canMutateIllustration);
    const { x, y } = toTopLeft(imgZone, spec.coordinateSystem);
    canvas.composite(fitted, x, y);
    fitted = null; // libera o clone redimensionado
    illuImg = null; // libera a ilustração decodificada antes de template/texto/encode
    logStep(opts.logPrefix, "compor ilustração", tFit, ` area=${imgZone.width}x${imgZone.height}`);
  }

  // Carrega template, decodifica, compõe e descarta — bytes e Image são GC-eligible
  {
    let tplBytes: Uint8Array | null = await loadTemplateBytes(spec.templateImage, opts.logPrefix);
    const tDecodeTpl = Date.now();
    let tpl: Image | null = await Image.decode(tplBytes);
    logStep(opts.logPrefix, "decodificar template", tDecodeTpl, ` ${tpl.width}x${tpl.height}`);
    tplBytes = null; // libera bytes do PNG comprimido (~ Base64 já foi)
    if (tpl.width !== spec.canvas.width || tpl.height !== spec.canvas.height) {
      tpl.resize(spec.canvas.width, spec.canvas.height);
    }
    const tTpl = Date.now();
    canvas.composite(tpl, 0, 0);
    tpl = null; // libera buffer do template (~canvas.w*canvas.h*4 bytes)
    logStep(opts.logPrefix, "compor template e liberar", tTpl);
  }

  const dateStr = opts.date.toLocaleDateString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric",
  });
  const safeProject = clampChars(opts.projectName?.trim() || "—", 35, true);
  const xt = opts.texts ?? {};

  for (const zone of spec.zones) {
    if (zone.type !== "text") continue;
    let text = "";
    switch (zone.source) {
      case "blog_mural.title":
      case "blog_mural.main_title":
        text = clampChars(xt.main_title ?? opts.blogTitle, zone.maxChars, false);
        break;
      case "blog_mural.subtitle":
        text = clampChars(opts.blogSubtitle ?? "", zone.maxChars, false);
        break;
      case "blog_mural.slide2":
        text = clampChars(xt.slide2 ?? "", zone.maxChars, false);
        break;
      case "blog_mural.slide3_paragraph1":
        text = clampChars(xt.slide3_p1 ?? "", zone.maxChars, false);
        break;
      case "blog_mural.slide3_paragraph2":
        text = clampChars(xt.slide3_p2 ?? "", zone.maxChars, false);
        break;
      case "blog_mural.references_summary":
        text = clampChars(xt.references_summary ?? "", zone.maxChars, false);
        break;
      case "project_name_and_date":
      default:
        if (zone.source === "project_name_and_date" || zone.format) {
          const pnMax = zone.constraints?.projectNameMaxChars ?? 35;
          const pn = clampChars(safeProject, pnMax, true);
          text = (zone.format ?? "{{project_name}}, {{date}}")
            .replace("{{project_name}}", pn)
            .replace("{{date}}", dateStr);
        } else {
          continue;
        }
    }
    if (!text) continue;
    await drawText(canvas, zone, spec.coordinateSystem, text, opts.logPrefix);
  }

  const tEncode = Date.now();
  const out = await canvas.encode();
  logStep(opts.logPrefix, "exportar PNG", tEncode, ` out=${out.length}b`);
  console.log(`${opts.logPrefix ?? `[compose ${opts.layoutKey}]`} composição final ${spec.canvas.width}x${spec.canvas.height} ${Date.now() - t0}ms out=${out.length}b${memApprox()}`);
  return out;
}

// Backwards-compat wrapper para o blog-topo (FASE 1)
export async function composeBlogTopo(opts: {
  layoutStyle: "style1" | "style2";
  illustration: Uint8Array | Image;
  blogTitle: string;
  projectName: string;
  date: Date;
  logPrefix?: string;
}): Promise<Uint8Array> {
  return composeFromTemplate({
    layoutKey: opts.layoutStyle,
    illustration: opts.illustration,
    blogTitle: opts.blogTitle,
    projectName: opts.projectName,
    date: opts.date,
    logPrefix: opts.logPrefix,
  });
}

// Reexport Image para o caller poder decodificar uma única vez
export { Image };
