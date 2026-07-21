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
    case "style1_03-stories-9x16.png":
      mod = await import("./templates/style1_03-stories-9x16.png.ts");
      break;
    case "style2_03-stories-9x16.png":
      mod = await import("./templates/style2_03-stories-9x16.png.ts");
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

// ---------- MEDIÇÃO DE TEXTO (cache de larguras) ----------
// imagescript não expõe API de medição; renderizar para medir é caro
// (era o gargalo de CPU: O(palavras²) renderText × cada passo de fonte).
// Estratégia: renderiza cada palavra UMA vez num tamanho de referência,
// cacheia a largura, e como a largura escala ~linearmente com o fontSize,
// toda a quebra de linha / shrink-to-fit vira aritmética. Só as linhas
// finais são renderizadas de fato.
const REF_FONT_SIZE = 64;
// Cache por fonte (as fontes são singletons reusados entre invocações quentes).
const _wordWidthCache = new WeakMap<Uint8Array, Map<string, number>>();

async function measureWordRef(font: Uint8Array, word: string, color: number): Promise<number> {
  let cache = _wordWidthCache.get(font);
  if (!cache) {
    cache = new Map();
    _wordWidthCache.set(font, cache);
  }
  const hit = cache.get(word);
  if (hit !== undefined) return hit;
  const img = await Image.renderText(font, REF_FONT_SIZE, word, color);
  cache.set(word, img.width);
  return img.width;
}

async function measureSpaceRef(font: Uint8Array, color: number): Promise<number> {
  const KEY = "__space__";
  let cache = _wordWidthCache.get(font);
  if (cache?.has(KEY)) return cache.get(KEY)!;
  // largura do espaço ≈ render("n n") - 2·render("n"); calibra contra os
  // side bearings somados na estimativa de linha.
  const wPair = (await Image.renderText(font, REF_FONT_SIZE, "n n", color)).width;
  const wSingle = (await Image.renderText(font, REF_FONT_SIZE, "n", color)).width;
  const space = Math.max(1, wPair - 2 * wSingle);
  if (!cache) {
    cache = new Map();
    _wordWidthCache.set(font, cache);
  }
  cache.set(KEY, space);
  return space;
}

function clampChars(s: string, max?: number, ellipsis = false): string {
  if (!max || s.length <= max) return s;
  return ellipsis ? s.slice(0, Math.max(0, max - 1)) + "…" : s.slice(0, max);
}

// Normalização local do título — trim + colapso de espaços/quebras.
// Mantida aqui para não criar dependência circular com index.ts.
// O contrato é: o título já chega ≤80 chars validado pelo gate em index.ts;
// aqui apenas normalizamos e usamos o texto completo, sem truncar.
function normalizeTitle(s: string): string {
  return (s ?? "").replace(/\s+/g, " ").trim();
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

  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return;

  // Mede cada palavra UMA vez (no tamanho de referência) — depois é só aritmética.
  const refWidths: number[] = [];
  for (const w of words) refWidths.push(await measureWordRef(font, w, color));
  const refSpace = await measureSpaceRef(font, color);

  // Quebra de linha puramente aritmética para um dado fontSize (sem renderizar).
  function layoutAt(fs: number): { lines: string[]; maxLineW: number; totalH: number } {
    const scale = fs / REF_FONT_SIZE;
    const maxWidthRef = zone.width / scale;
    const lines: string[] = [];
    const lineWidthsRef: number[] = [];
    let curWords: string[] = [];
    let curW = 0;
    for (let i = 0; i < words.length; i++) {
      const ww = refWidths[i];
      if (curWords.length === 0) {
        curWords = [words[i]];
        curW = ww;
        continue;
      }
      const add = refSpace + ww;
      if (allowWrap && curW + add > maxWidthRef) {
        lines.push(curWords.join(" "));
        lineWidthsRef.push(curW);
        curWords = [words[i]];
        curW = ww;
      } else {
        curWords.push(words[i]);
        curW += add;
      }
    }
    if (curWords.length) {
      lines.push(curWords.join(" "));
      lineWidthsRef.push(curW);
    }
    const maxLineW = (lineWidthsRef.length ? Math.max(...lineWidthsRef) : 0) * scale;
    const totalH = Math.ceil(lines.length * fs * lineHeightFactor);
    return { lines, maxLineW, totalH };
  }

  // Shrink-to-fit: agora sem renderizar nada (só aritmética).
  let fs = ts.fontSize;
  let layout = layoutAt(fs);
  while (fs > minFs && (layout.totalH > zone.height || layout.maxLineW > zone.width)) {
    fs = Math.max(minFs, fs - 4);
    layout = layoutAt(fs);
  }

  // Não coube nem no mínimo: aplica ellipsis (apenas linha única / sem wrap).
  let finalLines = layout.lines;
  if (
    (layout.totalH > zone.height || layout.maxLineW > zone.width) &&
    fb.ellipsis && !allowWrap
  ) {
    let t = text;
    const scale = minFs / REF_FONT_SIZE;
    while (t.length > 1) {
      t = t.slice(0, -1);
      const wRef = await measureWordRef(font, t + "…", color);
      if (wRef * scale <= zone.width) {
        finalLines = [t + "…"];
        break;
      }
    }
    fs = minFs;
  }

  // Renderiza SÓ as linhas finais (uma vez cada).
  const rendered: Image[] = [];
  for (const ln of finalLines) {
    rendered.push(await Image.renderText(font, fs, ln, color));
  }

  const totalH = Math.ceil(rendered.length * fs * lineHeightFactor);
  let cursorY = y;
  if ((ts.verticalAlign ?? "top") === "middle") {
    cursorY = y + Math.floor((zone.height - totalH) / 2);
  } else if (ts.verticalAlign === "bottom") {
    cursorY = y + (zone.height - totalH);
  }

  for (const line of rendered) {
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
  // Fase 2 marca: bytes de PNG/JPG da marca + caixa de encaixe (centro,wh).
  // Encaixe proporcional sem crop e sem deformação.
  brandLogo?: Uint8Array | null;
  brandLogoBox?: { x: number; y: number; w: number; h: number };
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

  // Fase 2 marca: encaixe proporcional dentro da caixa (sem crop, sem deformar)
  if (opts.brandLogo && opts.brandLogoBox) {
    try {
      const tBrand = Date.now();
      const box = opts.brandLogoBox;
      let brand: Image | null = await Image.decode(opts.brandLogo);
      const scale = Math.min(box.w / brand.width, box.h / brand.height, 1);
      const nw = Math.max(1, Math.round(brand.width * scale));
      const nh = Math.max(1, Math.round(brand.height * scale));
      if (nw !== brand.width || nh !== brand.height) brand.resize(nw, nh);
      // Centro da caixa em coordenadas top-left
      const cx = Math.round(box.x - box.w / 2);
      const cy = Math.round(box.y - box.h / 2);
      const px = cx + Math.floor((box.w - nw) / 2);
      const py = cy + Math.floor((box.h - nh) / 2);
      canvas.composite(brand, px, py);
      brand = null;
      logStep(opts.logPrefix, "compor marca", tBrand, ` fit=${nw}x${nh}@(${px},${py})`);
    } catch (e) {
      console.error(`${opts.logPrefix ?? "[compose]"} falha ao compor marca (segue sem):`, e instanceof Error ? e.message : String(e));
    }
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
        // Sem truncamento: o gate em index.ts garante ≤80. Aqui apenas normalizamos.
        text = normalizeTitle(xt.main_title ?? opts.blogTitle);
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
