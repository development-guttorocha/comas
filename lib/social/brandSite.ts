import type { LookupAddress } from "node:dns";
import { lookup } from "node:dns/promises";
import { get as httpGet, type IncomingMessage } from "node:http";
import { get as httpsGet } from "node:https";
import type { LookupFunction } from "node:net";
import { createBrotliDecompress, createGunzip } from "node:zlib";
import { isSafePublicHttpUrl } from "./ai";
import { normalizeHex, rankColors, vividness } from "./brandLook";
import { cleanFamily } from "./webFonts";

/** O que dá para saber da marca lendo a página inicial do site: nome, @, descrição, cores, fontes e logo. */
export type SiteBrand = {
  url: string;
  name: string;
  description: string;
  handle: string;
  colors: string[];
  fonts: string[];
  /** Endereços de imagem que podem ser o logo, do mais ao menos provável. */
  logos: string[];
  /** Texto da página, para a IA descrever o tom de voz. */
  text: string;
};

const PAGE_LIMIT = 900_000;
const CSS_LIMIT = 500_000;
const LOGO_LIMIT = 2_000_000;

/** Aceita "minhamarca.com.br" sem https. */
export function siteUrl(raw: string): string | null {
  const v = raw.trim();
  if (!v || /\s/.test(v) || v.startsWith("@")) return null;
  const full = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  return isSafePublicHttpUrl(full) ? new URL(full).toString() : null;
}

/** Endereços do nome, todos públicos. Quem conecta usa exatamente estes, sem perguntar ao DNS de novo. */
export async function publicAddresses(url: string, resolve = (host: string) => lookup(host, { all: true })): Promise<LookupAddress[]> {
  if (!isSafePublicHttpUrl(url)) throw new Error("Endereço não permitido.");
  const found = await resolve(new URL(url).hostname.replace(/^\[|\]$/g, "")).catch(() => []);
  if (!found.length) throw new Error("Não encontrei esse site. Confira o endereço.");
  if (found.some(a => !isSafePublicHttpUrl(`http://${a.family === 6 ? `[${a.address}]` : a.address}/`))) throw new Error("Endereço não permitido.");
  return found;
}

/**
 * Abre o endereço conectando só nos IPs recebidos. Com `fetch`, o nome seria resolvido outra vez na conexão
 * e poderia apontar para a rede interna depois da conferência. O nome original segue no Host e no certificado.
 */
export function openPinned(url: string, addresses: LookupAddress[], headers: Record<string, string>): Promise<IncomingMessage> {
  const pinned: LookupFunction = (_host, options, done) => {
    if (options.all) done(null, addresses);
    else done(null, addresses[0]!.address, addresses[0]!.family);
  };
  return new Promise((ok, fail) => {
    const get = url.startsWith("https:") ? httpsGet : httpGet;
    get(url, { agent: false, lookup: pinned, signal: AbortSignal.timeout(10_000), headers: { ...headers, "Accept-Encoding": "gzip, br" } }, ok).on("error", fail);
  });
}

/** Lê até o limite, contado depois de descompactar. */
export async function readLimited(res: IncomingMessage, limit: number): Promise<Buffer> {
  const encoding = (res.headers["content-encoding"] ?? "").toLowerCase();
  const unzip = encoding === "br" ? createBrotliDecompress() : /^(x-)?gzip$/.test(encoding) ? createGunzip() : null;
  const stream = unzip ? res.on("error", err => unzip.destroy(err)).pipe(unzip) : res;
  const chunks: Buffer[] = [];
  let size = 0;
  try {
    for await (const chunk of stream) {
      chunks.push(chunk as Buffer);
      size += (chunk as Buffer).length;
      if (size >= limit) break;
    }
  } finally {
    res.destroy();
  }
  return Buffer.concat(chunks);
}

async function safeGet(start: string, accept: string, limit: number): Promise<{ url: string; type: string; body: Buffer }> {
  let url = start;
  for (let hop = 0; hop < 5; hop++) {
    const addresses = await publicAddresses(url);
    try {
      const res = await openPinned(url, addresses, { Accept: accept, "Accept-Language": "pt-BR,pt;q=0.9", "User-Agent": "Mozilla/5.0 (compatible; izibizi/1.0)" });
      const status = res.statusCode ?? 0;
      const next = status >= 300 && status < 400 ? res.headers.location : undefined;
      if (next) { res.destroy(); url = new URL(next, url).toString(); continue; }
      if (status < 200 || status >= 300) { res.destroy(); throw new SiteError(`O site não deixou a página ser lida (erro ${status}).`); }
      return { url, type: (res.headers["content-type"] ?? "").split(";")[0]!.trim().toLowerCase(), body: await readLimited(res, limit) };
    } catch (err) {
      throw err instanceof SiteError ? err : new Error("Não consegui abrir esse site. Confira o endereço ou envie o logo.");
    }
  }
  throw new Error("O site redireciona vezes demais.");
}

/** Falha com mensagem pronta para a pessoa, diferente dos erros de rede. */
class SiteError extends Error {}

const ENTITIES: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, code: string) => {
    if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? all;
    const n = code[1]?.toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
  });
const plain = (s: string) => decode(s.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

const tags = (html: string, name: string) => html.match(new RegExp(`<${name}\\b[^>]*>`, "gi")) ?? [];
function attr(tag: string, name: string): string {
  const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
  return decode(m?.[1] ?? m?.[2] ?? m?.[3] ?? "").trim();
}

const absolute = (href: string, base: string): string | null => {
  try {
    const u = new URL(href, base).toString();
    return isSafePublicHttpUrl(u) ? u : null;
  } catch {
    return null;
  }
};

/** Folhas de estilo do próprio site (as do Google Fonts são lidas pelo endereço). */
export function stylesheets(html: string, base: string): string[] {
  return tags(html, "link")
    .filter(t => /stylesheet/i.test(attr(t, "rel")))
    .map(t => absolute(attr(t, "href"), base))
    .filter((u): u is string => !!u && !/fonts\.(googleapis|bunny)\./.test(u));
}

const NOT_FONTS = /^(inherit|initial|unset|serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-.*|-apple-system|blinkmacsystemfont|segoe ui.*|arial.*|helvetica.*|times.*|georgia|verdana|tahoma|courier.*|apple color emoji|.*icon.*|.*awesome.*|swiper.*|dashicons|eicons|revicons|slick)$/i;

function fontNames(html: string, css: string): string[] {
  const score = new Map<string, number>();
  const add = (raw: string, n: number) => {
    const family = cleanFamily(raw.replace(/["']/g, "").replace(/\+/g, " "));
    if (family && !NOT_FONTS.test(family)) score.set(family, (score.get(family) ?? 0) + n);
  };
  for (const m of `${html} ${css}`.matchAll(/fonts\.(?:googleapis|bunny)\.[a-z]+\/css2?\?([^"')\s>]+)/gi)) {
    for (const f of decode(m[1]!).matchAll(/family=([^&]+)/g)) for (const one of decodeURIComponent(f[1]!).split("|")) add(one.split(":")[0]!, 12);
  }
  // Títulos primeiro: a fonte dos h1 e h2 é a que dá a cara da marca.
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const family = /font-family\s*:\s*([^;},]+)/i.exec(m[2]!)?.[1];
    if (family && !/@font-face/i.test(m[1]!)) add(family, /\bh[12]\b|title|heading/i.test(m[1]!) ? 6 : /\bbody\b|\bhtml\b/i.test(m[1]!) ? 5 : 1);
  }
  return [...score].sort((a, b) => b[1] - a[1]).map(([f]) => f).slice(0, 4);
}

function siteColors(html: string, css: string): string[] {
  const found: Array<{ hex: string; weight: number }> = [];
  const push = (raw: string, weight: number) => {
    const hex = normalizeHex(raw);
    if (hex) found.push({ hex, weight });
  };
  for (const t of tags(html, "meta")) if (/^(theme-color|msapplication-tilecolor)$/i.test(attr(t, "name"))) push(attr(t, "content"), 30);
  const COLOR = "(#[0-9a-f]{3}(?:[0-9a-f]{3})?\\b|rgba?\\([^)]*\\))";
  const sources = `${css} ${[...html.matchAll(/style\s*=\s*"([^"]*)"/gi)].map(m => m[1]).join(" ")}`;
  // As cores de editores prontos (WordPress, Elementor) aparecem em todo site e não são da marca.
  const own = sources.replace(/--wp--preset--[^;}]*[;}]/g, " ");
  for (const m of own.matchAll(new RegExp(`--[\\w-]*(?:primary|brand|accent|principal|marca)[\\w-]*\\s*:\\s*${COLOR}`, "gi"))) push(m[1]!, 18);
  for (const m of own.matchAll(new RegExp(COLOR, "gi"))) push(m[1]!, 1);
  const ranked = rankColors(found, 6);
  const vivid = ranked.filter(c => vividness(c) > 0.16);
  return (vivid.length ? [...vivid, ...ranked.filter(c => !vivid.includes(c))] : ranked).slice(0, 5);
}

function logoCandidates(html: string, base: string): string[] {
  const list: Array<{ url: string; score: number }> = [];
  const add = (href: string, score: number) => {
    const url = href && !href.startsWith("data:") ? absolute(href, base) : null;
    if (url) list.push({ url, score });
  };
  for (const t of tags(html, "img")) {
    const src = attr(t, "src") || attr(t, "data-src");
    if (/logo|marca|brand/i.test(`${attr(t, "class")} ${attr(t, "id")} ${attr(t, "alt")} ${src}`)) add(src, /client|parceir|partner|selo|footer/i.test(t) ? 1 : 10);
  }
  for (const m of html.matchAll(/"logo"\s*:\s*(?:\{[^}]*?"url"\s*:\s*)?"(https?:[^"]+)"/g)) add(m[1]!.replace(/\\\//g, "/"), 9);
  for (const t of tags(html, "link")) {
    const rel = attr(t, "rel").toLowerCase();
    if (rel.includes("apple-touch-icon")) add(attr(t, "href"), 6);
    else if (/\bicon\b/.test(rel)) add(attr(t, "href"), /svg/i.test(t) ? 5 : /(96|128|192|256|512)x/.test(attr(t, "sizes")) ? 4 : 2);
  }
  return [...new Map(list.sort((a, b) => b.score - a.score).map(l => [l.url, l])).keys()].slice(0, 5);
}

/** Lê a página já baixada. Separado da rede para poder ser testado. */
export function parseSiteBrand(html: string, css: string, url: string): SiteBrand {
  const metas = tags(html, "meta");
  const meta = (key: string) => {
    const t = metas.find(m => attr(m, "property").toLowerCase() === key || attr(m, "name").toLowerCase() === key);
    return t ? attr(t, "content").replace(/\s+/g, " ").trim() : "";
  };
  const host = new URL(url).hostname.replace(/^www\./, "");
  const title = plain(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "");
  // "Início | Ana Nutri": o pedaço mais parecido com o endereço costuma ser o nome.
  const key = (s: string) => s.normalize("NFD").replace(/[^a-z0-9]/gi, "").toLowerCase();
  const parts = title.split(/\s+[|·•–—-]\s+|\s*\|\s*|:\s+/).filter(Boolean);
  const root = key(host.split(".")[0]!);
  const fromTitle = parts.find(p => key(p).length > 2 && (root.includes(key(p)) || key(p).includes(root))) ?? parts[0] ?? host;
  const insta = [...html.matchAll(/https?:\/\/(?:www\.)?instagram\.com\/([a-z0-9._]{2,30})\/?(?=["'?#\s])/gi)].map(m => m[1]!).find(h => !/^(p|reel|reels|explore|stories|accounts|share|tv)$/i.test(h));
  const body = html.replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, " ");
  const text = [...body.matchAll(/<(h1|h2|h3|p|li)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(m => plain(m[2]!)).filter(t => t.length > 12).join("\n").slice(0, 3500);
  const inline = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m => m[1]).join("\n");
  const allCss = `${inline}\n${css}`;
  return {
    url,
    name: (meta("og:site_name") || fromTitle).slice(0, 60),
    description: (meta("description") || meta("og:description")).slice(0, 300),
    handle: insta ? `@${insta}` : "",
    colors: siteColors(html, allCss),
    fonts: fontNames(html, allCss),
    logos: logoCandidates(html, url),
    text,
  };
}

const IMAGE_TYPE = /^image\/(png|jpe?g|webp|gif|svg\+xml|x-icon|vnd\.microsoft\.icon|avif)$/;

/** Baixa a página, até quatro folhas de estilo e o primeiro logo que abrir (como data URL). */
export async function readSiteBrand(rawUrl: string): Promise<SiteBrand & { logo: string | null }> {
  const start = siteUrl(rawUrl);
  if (!start) throw new Error("Escreva o endereço do site, como minhamarca.com.br.");
  if (/(^|\.)(instagram|facebook|tiktok|linkedin)\.com$/i.test(new URL(start).hostname)) {
    throw new Error("As redes sociais não deixam ler o perfil. Envie o logo ou use o endereço do seu site.");
  }
  const page = await safeGet(start, "text/html,application/xhtml+xml", PAGE_LIMIT);
  if (page.type && !/html/.test(page.type)) throw new Error("Esse endereço não é uma página. Use a página inicial do site.");
  const html = page.body.toString("utf8");
  const sheets = await Promise.all(stylesheets(html, page.url).slice(0, 4).map(u => safeGet(u, "text/css", CSS_LIMIT).then(r => r.body.toString("utf8")).catch(() => "")));
  const brand = parseSiteBrand(html, sheets.join("\n"), page.url);
  const images = await Promise.all(brand.logos.slice(0, 4).map(u => safeGet(u, "image/*", LOGO_LIMIT).catch(() => null)));
  const logo = images.find(i => i && IMAGE_TYPE.test(i.type) && i.body.length > 60 && i.body.length < LOGO_LIMIT);
  return { ...brand, logo: logo ? `data:${logo.type};base64,${logo.body.toString("base64")}` : null };
}
