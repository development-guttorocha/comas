"use client";

import { ensureWebFont } from "@/components/social/webFontLoader";
import { colorsFromPixels, vividness } from "@/lib/social/brandLook";
import { readBrandFont, type BrandFont } from "@/lib/social/typeSets";
import type { SocialTheme } from "@/lib/social/types";
import { nearestWeight, webFontWeights, type WebFontEntry } from "@/lib/social/webFonts";
import { api } from "../client";
import { loadCatalog } from "../studio/inspector/GoogleFontPicker";

export type LogoFile = { blob: Blob; preview: string; ratio: number; ink?: string; colors: string[] };

const MAX_SIDE = 900;

/** Abre o logo (inclusive SVG), corta a sobra transparente em volta e lê as cores dele. */
export async function readLogo(source: Blob): Promise<LogoFile> {
  const url = URL.createObjectURL(source);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => { throw new Error("Não consegui abrir essa imagem. Envie o logo em PNG, JPG ou SVG."); });
    // SVG sem medida abre com largura 0 em alguns navegadores.
    const natW = img.naturalWidth || 600;
    const natH = img.naturalHeight || 600;
    const vector = source.type.includes("svg");
    const k = Math.min(vector ? 20 : 1, MAX_SIDE / Math.max(natW, natH));
    const w = Math.max(1, Math.round(natW * k));
    const h = Math.max(1, Math.round(natH * k));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    let [x0, y0, x1, y1] = [w, h, -1, -1];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3]! > 12) {
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    if (x1 < 0) throw new Error("Essa imagem está vazia.");
    const cw = x1 - x0 + 1;
    const ch = y1 - y0 + 1;
    const cut = document.createElement("canvas");
    cut.width = cw;
    cut.height = ch;
    const cutCtx = cut.getContext("2d")!;
    cutCtx.drawImage(canvas, x0, y0, cw, ch, 0, 0, cw, ch);
    const read = colorsFromPixels(cutCtx.getImageData(0, 0, cw, ch).data);
    const blob = await new Promise<Blob>((resolve, reject) => cut.toBlob(b => (b ? resolve(b) : reject(new Error("Não consegui preparar o logo."))), "image/png"));
    return { blob, preview: cut.toDataURL("image/png"), ratio: cw / ch, ...(read.transparent && read.ink ? { ink: read.ink } : {}), colors: read.colors };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function uploadLogo(logo: LogoFile): Promise<NonNullable<SocialTheme["logo"]>> {
  const form = new FormData();
  form.set("file", new File([logo.blob], "logo.png", { type: "image/png" }));
  form.set("folder", "marca");
  const { item } = await api<{ item: { url: string } }>("/api/social/media", { method: "POST", body: form });
  return { src: item.url, ratio: logo.ratio, ...(logo.ink ? { ink: logo.ink } : {}) };
}

/** Texto comum em português, para a largura média valer para posts de verdade. */
const SAMPLE = "como transformar esse tema em um argumento claro e direto para a sua marca";

/** Baixa a fonte e mede a letra; é o que permite trocar a fonte de qualquer modelo sem estourar a caixa. */
export async function measureFont(entry: WebFontEntry, role: "title" | "body"): Promise<BrandFont> {
  await ensureWebFont(entry.family, entry.styles);
  const weight = nearestWeight(webFontWeights(entry.styles), role === "title" ? 700 : 500);
  const font = `${weight} 200px '${entry.family}'`;
  const ctx = document.createElement("canvas").getContext("2d")!;
  // Com uma reserva bem diferente dá para saber se a fonte carregou mesmo.
  const width = (stack: string) => { ctx.font = `${font}, ${stack}`; return ctx.measureText(SAMPLE).width; };
  const em = width("monospace") / 200 / SAMPLE.length;
  if (Math.abs(width("monospace") - width("serif")) > 0.5) throw new Error(`A fonte ${entry.family} não carregou. Tente de novo ou escolha outra.`);
  const height = (ch: string) => ctx.measureText(ch).actualBoundingBoxAscent / 200;
  const box = ctx.measureText("Hx");
  const measured = readBrandFont({
    family: entry.family,
    styles: entry.styles,
    measure: { em, asc: box.fontBoundingBoxAscent / 200, desc: box.fontBoundingBoxDescent / 200, cap: height("H"), x: height("x"), drop: ctx.measureText("p").actualBoundingBoxDescent / 200 },
  });
  if (!measured) throw new Error(`A fonte ${entry.family} tem um desenho que os modelos não aceitam. Escolha outra.`);
  return measured;
}

/** As fontes do site que existem no Google Fonts: a primeira para títulos, a outra para textos. */
export async function fontsFromSite(names: string[]): Promise<{ title: BrandFont; body: BrandFont } | null> {
  const catalog = await loadCatalog();
  const found = names
    .map(n => catalog.find(f => f.family.toLowerCase() === n.toLowerCase()))
    .filter((f): f is WebFontEntry => !!f && f.category !== "monospace");
  if (!found.length) return null;
  const title = found[0]!;
  const body = found.find(f => f !== title && f.category !== "handwriting" && f.category !== "display") ?? (title.category === "serif" || title.category === "sans-serif" ? title : catalog.find(f => f.family === "Inter"));
  if (!body) return null;
  try {
    return { title: await measureFont(title, "title"), body: await measureFont(body, "body") };
  } catch {
    return null;
  }
}

/** Cores sugeridas: as vivas do logo primeiro, depois as do site. */
export function mergeColors(logo: string[], site: string[]): string[] {
  const vivid = logo.filter(c => vividness(c) > 0.16);
  return [...new Set([...vivid, ...site, ...logo])].slice(0, 6);
}
