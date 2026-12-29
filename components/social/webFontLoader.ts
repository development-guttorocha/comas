"use client";

import { altVoice } from "@/lib/social/textMix";
import { useEffect, useState } from "react";
import type { CanvasElement } from "@/lib/social/canvas";
import { ensureGlyphs, glyphsOf } from "./glyphLoader";
import { cleanFamily, googleFontsCssUrl, nearestWeight, parseStyles } from "@/lib/social/webFonts";

/**
 * Carrega fontes do Google Fonts sob demanda.
 *
 * A folha CSS é baixada e colada num `<style>` da própria página (não num `<link>` de outro
 * domínio) para que a exportação PNG (`modern-screenshot`) consiga ler as regras `@font-face`
 * e embutir a fonte na imagem.
 */

const loaded = new Map<string, Promise<void>>();

async function fetchCss(url: string): Promise<string> {
  const res = await fetch(url, { mode: "cors" });
  if (!res.ok) throw new Error(`Google Fonts respondeu ${res.status}`);
  return res.text();
}

function pasteCss(css: string, key: string) {
  const style = document.createElement("style");
  style.dataset.webFont = key;
  style.textContent = css;
  document.head.appendChild(style);
}

/** Sem acesso ao CSS por fetch: o <link> comum (a tela fica certa; a exportação usa a reserva). */
function linkCss(url: string, key: string): Promise<void> {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.crossOrigin = "anonymous";
  link.href = url;
  link.dataset.webFont = key;
  return new Promise<void>(resolve => {
    link.onload = () => resolve();
    link.onerror = () => resolve();
    document.head.appendChild(link);
  });
}

/**
 * Só as folhas CSS das famílias: o navegador baixa cada estilo quando algum texto o usa. Entram
 * todas juntas, porque cada folha nova faz o navegador refazer o layout da página inteira.
 */
function ensureSheets(fonts: Array<{ family: string; styles?: string }>): Promise<void> {
  const missing = [...new Map(fonts.map(f => [f.family, f])).values()].filter(f => !loaded.has(`sheet:${f.family}`));
  if (missing.length) {
    const batch = Promise.all(missing.map(f => fetchCss(googleFontsCssUrl(f.family, f.styles)).catch(() => null))).then(async sheets => {
      const links: Promise<void>[] = [];
      sheets.forEach((css, i) => {
        const { family, styles } = missing[i]!;
        if (css === null) links.push(linkCss(googleFontsCssUrl(family, styles), family));
        else pasteCss(css, family);
      });
      await Promise.all(links);
    });
    for (const f of missing) loaded.set(`sheet:${f.family}`, batch);
  }
  return Promise.all(fonts.map(f => loaded.get(`sheet:${f.family}`))).then(() => {});
}

const settledFaces = new Set<string>();

function ensureFace(family: string, styles: string | undefined, weight: number, italic: boolean): Promise<void> {
  const key = `face:${family}|${weight}|${italic}`;
  const existing = loaded.get(key);
  if (existing) return existing;
  const p = ensureSheets([{ family, styles }])
    .then(() => ("fonts" in document ? document.fonts.load(`${italic ? "italic" : "normal"} ${weight} 48px '${family}'`) : []))
    .catch(() => [])
    .then(() => { settledFaces.add(key); });
  loaded.set(key, p);
  return p;
}

/** Garante a família inteira (todos os estilos que ela tem) na página. */
export function ensureWebFont(familyRaw: string, styles?: string): Promise<void> {
  const family = cleanFamily(familyRaw);
  if (!family || typeof document === "undefined") return Promise.resolve();
  const parsed = parseStyles(styles);
  return Promise.all([
    ...parsed.normal.map(w => ensureFace(family, styles, w, false)),
    ...parsed.italic.map(w => ensureFace(family, styles, w, true)),
  ]).then(() => {});
}

/** Um estilo de uma família: o que um texto de fato usa. */
export type WebFontFace = { family: string; styles?: string; weight?: number; italic?: boolean; /** Letra deformada: precisa também dos contornos. */ warp?: boolean };

/** As fontes que os textos de uma página usam. */
export const facesOf = (elements: CanvasElement[]): WebFontFace[] => elements.flatMap(el => {
  if (el.type !== "text") return [];
  const alt = altVoice(el);
  return [
    ...(el.webFont ? [{ family: el.webFont, styles: el.webFontStyles, weight: el.weight, italic: el.italic, warp: Boolean(el.warp) }] : []),
    ...(el.mix && alt.family ? [{ family: alt.family, styles: el.mix.styles ?? el.webFontStyles, weight: alt.weight, italic: alt.italic }] : []),
    ...(el.swash ? [{ family: el.swash.family, styles: "400", weight: 400 }] : []),
  ];
});

function exactFace(face: WebFontFace): { family: string; weight: number; italic: boolean } {
  const parsed = parseStyles(face.styles);
  const italic = Boolean(face.italic) && parsed.italic.length > 0;
  return { family: cleanFamily(face.family) ?? "", weight: nearestWeight(italic ? parsed.italic : parsed.normal, face.weight || 400), italic };
}

/** As fontes destes textos já chegaram (ou falharam)? */
export function webFacesSettled(faces: WebFontFace[]): boolean {
  return faces.every(f => {
    const { family, weight, italic } = exactFace(f);
    if (f.warp && !glyphsOf(f.family)) return false;
    return !family || settledFaces.has(`face:${family}|${weight}|${italic}`);
  });
}

/** Baixa só os estilos pedidos: uma capa usa um ou dois, e a família inteira pode passar de dez arquivos. */
export function ensureWebFaces(faces: WebFontFace[]): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  const exact = faces.flatMap(face => {
    const f = exactFace(face);
    return f.family ? [{ ...f, styles: face.styles }] : [];
  });
  return ensureSheets(exact).then(() => Promise.all([
    ...exact.map(f => ensureFace(f.family, f.styles, f.weight, f.italic)),
    ...faces.filter(f => f.warp).map(f => ensureGlyphs(f.family)),
  ])).then(() => {});
}

/** Nome da família usada só na prévia do seletor (subconjunto com as letras do nome). */
export const previewFamily = (family: string) => `${family} Preview`;

/** Prévia leve: baixa só as letras do nome da família, sob outro nome para não atrapalhar a fonte inteira. */
export function ensureWebFontPreview(familyRaw: string): Promise<void> {
  const family = cleanFamily(familyRaw);
  if (!family || typeof document === "undefined") return Promise.resolve();
  const key = `preview:${family}`;
  const existing = loaded.get(key);
  if (existing) return existing;
  const p = fetchCss(googleFontsCssUrl(family, undefined, family)).then(css => {
    pasteCss(css.split(`font-family: '${family}'`).join(`font-family: '${previewFamily(family)}'`), key);
  }).catch(() => {
    loaded.delete(key);
  });
  loaded.set(key, p);
  return p;
}

/**
 * Carrega as fontes do Google usadas pelos textos e devolve quantas já terminaram,
 * para o componente re-renderizar (e re-medir) quando chegarem.
 */
export function useWebFonts(fonts: Array<{ family: string; styles?: string }>): number {
  const [ready, setReady] = useState(0);
  const key = fonts.map(f => `${f.family}|${f.styles ?? ""}`).sort().join("§");
  useEffect(() => {
    if (!key) return;
    let alive = true;
    for (const f of fonts) {
      ensureWebFont(f.family, f.styles).then(() => {
        if (alive) setReady(n => n + 1);
      });
    }
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return ready;
}
