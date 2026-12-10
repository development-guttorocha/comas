import { FALLBACK_WEB_FONTS, normalizeCatalog, type WebFontEntry } from "./webFonts";

/**
 * Catálogo do Google Fonts para o seletor do estúdio (servidor).
 * Com `GOOGLE_FONTS_API_KEY` usa a API oficial; sem ela, o metadata público de fonts.google.com.
 * Se nenhum responder, devolve a lista curta embutida.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
let cache: { at: number; fonts: WebFontEntry[]; source: string } | null = null;

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(12_000), headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  // O metadata de fonts.google.com começa com a proteção ")]}'".
  const text = (await res.text()).replace(/^\)\]\}'\s*/, "");
  return JSON.parse(text);
}

export async function loadWebFontCatalog(): Promise<{ fonts: WebFontEntry[]; source: string }> {
  if (cache && Date.now() - cache.at < DAY_MS) return cache;
  const key = process.env.GOOGLE_FONTS_API_KEY?.trim();
  const sources: Array<[string, string]> = [];
  if (key) sources.push(["google-api", `https://www.googleapis.com/webfonts/v1/webfonts?sort=popularity&key=${encodeURIComponent(key)}`]);
  sources.push(["google-metadata", "https://fonts.google.com/metadata/fonts"]);
  for (const [source, url] of sources) {
    try {
      const fonts = normalizeCatalog(await fetchJson(url));
      if (fonts.length > 100) {
        cache = { at: Date.now(), fonts, source };
        return cache;
      }
    } catch {
      // tenta a próxima fonte
    }
  }
  // Não guarda a reserva por um dia: tenta o Google de novo na próxima vez.
  return { fonts: FALLBACK_WEB_FONTS, source: "fallback" };
}
