import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { cp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Browser, HTTPRequest } from "puppeteer-core";
import { getSupabaseConfig } from "@/lib/supabase";
import { CANVAS_SIZE, paletteById } from "./canvas";
import type { CoverArt } from "./coverArt";

/**
 * Capas como imagem. A arte é a mesma do editor (`CanvasSlideView`), aberta uma vez num navegador no
 * servidor e guardada; depois disso cada capa é só um WebP de poucos KB, seja qual for o modelo.
 */

/** O dobro da maior miniatura das listas, para telas de alta densidade. */
const WIDTH = 400;
const BUCKET = "social-media";
/** Páginas abertas ao mesmo tempo no navegador do servidor. */
const PARALLEL = 3;
const VERSION = process.env.COVER_VERSION ?? "dev";

let browser: Promise<Browser> | null = null;

async function launch(): Promise<Browser> {
  const { default: puppeteer } = await import("puppeteer-core");
  const local = process.env.COVER_CHROMIUM?.trim();
  if (local && existsSync(local)) return puppeteer.launch({ executablePath: local, args: ["--no-sandbox"], headless: "shell" });
  const { default: chromium } = await import("@sparticuz/chromium");
  const executablePath = await chromium.executablePath();
  // Setas, símbolos e emojis: o servidor não tem fontes de sistema, e o Chromium lê as que estiverem aqui.
  await cp(path.join(process.cwd(), "assets", "fontes-capas"), path.join(tmpdir(), "fonts", "capas"), { recursive: true })
    .catch(error => console.error("[capas] sem as fontes de apoio", error));
  return puppeteer.launch({ executablePath, args: chromium.args, headless: "shell" });
}

/** Há navegador para gerar capas? No computador de quem desenvolve, só com COVER_CHROMIUM; as telas desenham ao vivo. */
export const canRenderCovers = () => Boolean(process.env.VERCEL || process.env.COVER_CHROMIUM);

function getBrowser(): Promise<Browser> {
  if (!browser) {
    const started = launch();
    browser = started;
    const forget = () => { if (browser === started) browser = null; };
    started.then(b => b.once("disconnected", forget), forget);
  }
  return browser;
}

let busy = 0;
const line: Array<() => void> = [];

async function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (busy >= PARALLEL) await new Promise<void>(go => line.push(go));
  else busy++;
  try {
    return await work();
  } finally {
    // O pedido mais novo passa na frente: é o que está na tela agora, os outros a rolagem já deixou para trás.
    const next = line.pop();
    if (next) next();
    else busy--;
  }
}

/** Uma foto de post pode ter qualquer endereço: o navegador do servidor só busca o próprio site e a internet pública. */
export function coverMayFetch(url: string, origin: string): boolean {
  if (/^(data|blob):/i.test(url)) return true;
  let to: URL;
  try {
    to = new URL(url);
  } catch {
    return false;
  }
  if (to.origin === origin) return true;
  // Só nomes de domínio com https: endereço numérico, IPv6 e nomes internos ficam de fora.
  return to.protocol === "https:" && !to.port && /^(?=.*[a-z])[a-z0-9.-]+\.[a-z]{2,}$/i.test(to.hostname) && !/\.(internal|local|localhost)$/i.test(to.hostname);
}

async function render(art: CoverArt, origin: string, cookie: string): Promise<Buffer> {
  const page = await (await getBrowser()).newPage();
  try {
    const { width, height } = CANVAS_SIZE[art.aspect];
    await page.setViewport({ width, height, deviceScaleFactor: WIDTH / width });
    await page.setRequestInterception(true);
    page.on("request", (request: HTTPRequest) => {
      const url = request.url();
      if (!coverMayFetch(url, origin)) return void request.abort().catch(() => {});
      // Prévias da Vercel são protegidas: o acesso de quem pediu vale só para este mesmo endereço.
      const own = cookie && url.startsWith(`${origin}/`);
      void request.continue(own ? { headers: { ...request.headers(), cookie } } : undefined).catch(() => {});
    });
    await page.evaluateOnNewDocument((data: CoverArt) => { window.__cover = data; }, art);
    await page.goto(`${origin}/capa`, { waitUntil: "domcontentloaded", timeout: 20_000 });
    await page.waitForSelector("[data-cover-ready]", { timeout: 20_000 });
    // Fotos, objetos e fundos de CSS chegam depois da arte. Uma foto que nunca responde não segura a capa.
    await page.waitForNetworkIdle({ idleTime: 200, timeout: 8_000 }).catch(() => {});
    await page.evaluate(() => Promise.all([...document.images].map(img => img.decode().catch(() => {}))));
    return Buffer.from(await page.screenshot({ type: "webp", quality: 82, clip: { x: 0, y: 0, width, height } }));
  } finally {
    await page.close().catch(() => {});
  }
}

const paths = (key: string) => ({
  /** Desenhada pelo código atual. */
  current: `capas/${VERSION}/${key}.webp`,
  /** A última desenhada, por qualquer versão do código. */
  latest: `capas/ultima/${key}.webp`,
});

async function readStored(file: string): Promise<Buffer | null> {
  const sb = getSupabaseConfig();
  if (!sb) return null;
  const res = await fetch(`${sb.url}/storage/v1/object/public/${BUCKET}/${file}`, { cache: "no-store", signal: AbortSignal.timeout(5_000) }).catch(() => null);
  return res?.ok ? Buffer.from(await res.arrayBuffer()) : null;
}

/** Guardar é só economia: se falhar, a capa sai do mesmo jeito e é gerada de novo na próxima vez. */
async function store(file: string, image: Buffer): Promise<void> {
  const sb = getSupabaseConfig();
  if (!sb) return;
  const headers: Record<string, string> = { apikey: sb.key, "Content-Type": "image/webp", "x-upsert": "true", "Cache-Control": "max-age=60" };
  if (sb.key.startsWith("eyJ")) headers.Authorization = `Bearer ${sb.key}`;
  const res = await fetch(`${sb.url}/storage/v1/object/${BUCKET}/${file}`, {
    method: "POST", headers, body: new Uint8Array(image), signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!res?.ok) console.error("[capas] não foi possível guardar a imagem", res?.status ?? "sem resposta");
}

const running = new Map<string, Promise<Buffer>>();

function renderOnce(key: string, art: CoverArt, origin: string, cookie: string): Promise<Buffer> {
  const existing = running.get(key);
  if (existing) return existing;
  const work = (async () => {
    const image = await inTurn(() => render(art, origin, cookie));
    const { current, latest } = paths(key);
    await Promise.all([store(current, image), store(latest, image)]);
    return image;
  })().finally(() => running.delete(key));
  running.set(key, work);
  return work;
}

/**
 * A imagem de uma capa; o nome do arquivo é o resumo da própria arte. Quando só o código que desenha mudou,
 * entrega a imagem anterior na hora, e `refresh` troca por uma nova depois da resposta.
 */
export async function coverImage(art: CoverArt, origin: string, cookie = ""): Promise<{ image: Buffer; refresh?: () => Promise<unknown> }> {
  const key = createHash("sha256").update(JSON.stringify([art, paletteById(art.paletteId, art.theme)])).digest("hex");
  const { current, latest } = paths(key);
  const stored = await readStored(current);
  if (stored) return { image: stored };
  const previous = await readStored(latest);
  if (previous) return { image: previous, refresh: () => renderOnce(key, art, origin, cookie) };
  return { image: await renderOnce(key, art, origin, cookie) };
}
