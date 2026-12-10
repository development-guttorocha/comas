"use client";

import { useEffect, useState } from "react";
import { cleanFamily, googleFontsCssUrl, parseStyles } from "@/lib/social/webFonts";

/**
 * Carrega fontes do Google Fonts sob demanda.
 *
 * A folha CSS é baixada e colada num `<style>` da própria página (não num `<link>` de outro
 * domínio) para que a exportação PNG (`modern-screenshot`) consiga ler as regras `@font-face`
 * e embutir a fonte na imagem.
 */

const loaded = new Map<string, Promise<void>>();

async function injectCss(url: string, key: string, rename?: { from: string; to: string }): Promise<void> {
  const res = await fetch(url, { mode: "cors" });
  if (!res.ok) throw new Error(`Google Fonts respondeu ${res.status}`);
  let css = await res.text();
  if (rename) {
    css = css.split(`font-family: '${rename.from}'`).join(`font-family: '${rename.to}'`);
  }
  const style = document.createElement("style");
  style.dataset.webFont = key;
  style.textContent = css;
  document.head.appendChild(style);
}

/** Garante a família inteira (todos os estilos que ela tem) na página. */
export function ensureWebFont(familyRaw: string, styles?: string): Promise<void> {
  const family = cleanFamily(familyRaw);
  if (!family || typeof document === "undefined") return Promise.resolve();
  const key = `full:${family}`;
  const existing = loaded.get(key);
  if (existing) return existing;
  const p = (async () => {
    try {
      await injectCss(googleFontsCssUrl(family, styles), key);
    } catch {
      // Sem acesso ao CSS por fetch: tenta o <link> comum (a tela fica certa; a exportação usa a reserva).
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.crossOrigin = "anonymous";
      link.href = googleFontsCssUrl(family, styles);
      link.dataset.webFont = key;
      await new Promise<void>(resolve => {
        link.onload = () => resolve();
        link.onerror = () => resolve();
        document.head.appendChild(link);
      });
    }
    const parsed = parseStyles(styles);
    const faces = [
      ...parsed.normal.map(w => `normal ${w} 48px '${family}'`),
      ...parsed.italic.map(w => `italic ${w} 48px '${family}'`),
    ];
    if ("fonts" in document) {
      await Promise.all(faces.map(f => document.fonts.load(f).catch(() => [])));
    }
  })();
  loaded.set(key, p);
  p.catch(() => loaded.delete(key));
  return p;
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
  const p = injectCss(googleFontsCssUrl(family, undefined, family), key, { from: family, to: previewFamily(family) }).catch(() => {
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
