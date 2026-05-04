// Composição de peças visuais a partir de:
//  1. Ilustração gerada por IA
//  2. Template PNG fixo (style1/style2 — blog-topo ou carrossel-1)
//  3. Layout JSON (coordinateSystem = "center")
import { Image } from "https://deno.land/x/imagescript@1.2.17/mod.ts";
import { LAYOUTS, type LayoutKey } from "./templates/layouts.ts";
import { Montserrat_Bold_ttf } from "./templates/Montserrat-Bold.ttf.ts";
import { Montserrat_Regular_ttf } from "./templates/Montserrat-Regular.ttf.ts";
import { style1_01_blog_topo_16x9_png } from "./templates/style1_01-blog-topo-16x9.png.ts";
import { style2_01_blog_topo_16x9_png } from "./templates/style2_01-blog-topo-16x9.png.ts";
import { style1_02_carrossel_1_4x5_png } from "./templates/style1_02-carrossel-1-4x5.png.ts";
import { style2_02_carrossel_1_4x5_png } from "./templates/style2_02-carrossel-1-4x5.png.ts";

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const TEMPLATE_PNGS: Record<string, Uint8Array> = {
  "style1_01-blog-topo-16x9.png": b64ToBytes(style1_01_blog_topo_16x9_png),
  "style2_01-blog-topo-16x9.png": b64ToBytes(style2_01_blog_topo_16x9_png),
  "style1_02-carrossel-1-4x5.png": b64ToBytes(style1_02_carrossel_1_4x5_png),
  "style2_02-carrossel-1-4x5.png": b64ToBytes(style2_02_carrossel_1_4x5_png),
};
const FONT_BOLD = b64ToBytes(Montserrat_Bold_ttf);
const FONT_REGULAR = b64ToBytes(Montserrat_Regular_ttf);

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

function getFont(weight: string): Uint8Array {
  if (weight === "700" || weight === "bold") return FONT_BOLD;
  return FONT_REGULAR;
}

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

function coverFit(img: Image, w: number, h: number): Image {
  const sw = img.width;
  const sh = img.height;
  const scale = Math.max(w / sw, h / sh);
  const nw = Math.ceil(sw * scale);
  const nh = Math.ceil(sh * scale);
  const resized = img.clone().resize(nw, nh);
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
) {
  const ts = zone.textStyle!;
  const fb = zone.fitBehavior ?? {};
  const { x, y } = toTopLeft(zone, coordSys);
  const color = hexToRgba(ts.color);
  const font = getFont(ts.fontWeight ?? "400");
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
    fs -= 2;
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

export async function composeFromTemplate(opts: {
  layoutKey: LayoutKey;
  illustrationPng: Uint8Array;
  blogTitle: string;
  blogSubtitle?: string;
  projectName: string;
  date: Date;
}): Promise<Uint8Array> {
  const spec = LAYOUTS[opts.layoutKey] as unknown as LayoutSpec;

  const canvas = new Image(spec.canvas.width, spec.canvas.height);
  canvas.fill(0xffffffff);

  const imgZone = spec.zones.find((z) => z.type === "image");
  if (imgZone) {
    const illu = await Image.decode(opts.illustrationPng);
    const fitted = coverFit(illu, imgZone.width, imgZone.height);
    const { x, y } = toTopLeft(imgZone, spec.coordinateSystem);
    canvas.composite(fitted, x, y);
  }

  const templatePng = TEMPLATE_PNGS[spec.templateImage];
  if (!templatePng) throw new Error(`Template PNG ausente: ${spec.templateImage}`);
  const tpl = await Image.decode(templatePng);
  if (tpl.width !== spec.canvas.width || tpl.height !== spec.canvas.height) {
    tpl.resize(spec.canvas.width, spec.canvas.height);
  }
  canvas.composite(tpl, 0, 0);

  const dateStr = opts.date.toLocaleDateString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric",
  });
  const safeProject = clampChars(opts.projectName?.trim() || "—", 35, true);

  for (const zone of spec.zones) {
    if (zone.type !== "text") continue;
    let text = "";
    if (zone.source === "blog_mural.title") {
      text = clampChars(opts.blogTitle, zone.maxChars, false);
    } else if (zone.source === "blog_mural.subtitle") {
      text = clampChars(opts.blogSubtitle ?? "", zone.maxChars, false);
    } else if (zone.source === "project_name_and_date" || zone.format) {
      const pnMax = zone.constraints?.projectNameMaxChars ?? 35;
      const pn = clampChars(safeProject, pnMax, true);
      text = (zone.format ?? "{{project_name}}, {{date}}")
        .replace("{{project_name}}", pn)
        .replace("{{date}}", dateStr);
    } else {
      continue;
    }
    if (!text) continue;
    await drawText(canvas, zone, spec.coordinateSystem, text);
  }

  return await canvas.encode();
}

// Backwards-compat wrapper para o blog-topo (FASE 1)
export async function composeBlogTopo(opts: {
  layoutStyle: "style1" | "style2";
  illustrationPng: Uint8Array;
  blogTitle: string;
  projectName: string;
  date: Date;
}): Promise<Uint8Array> {
  return composeFromTemplate({
    layoutKey: opts.layoutStyle,
    illustrationPng: opts.illustrationPng,
    blogTitle: opts.blogTitle,
    projectName: opts.projectName,
    date: opts.date,
  });
}
