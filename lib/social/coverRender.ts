import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { cp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Browser, HTTPRequest, Page } from "puppeteer-core";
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
/** Capas esperando a vez. Acima disso o pedido não entra na fila: uma visita a centenas de modelos passava do tempo da função. */
const MAX_WAITING = 20;
/** Quanto a capa de uma visita espera a vez. Depois disso ela desiste: a função tem 120 s para esperar, desenhar e guardar. */
const PATIENCE = 45_000;
/** Um navegador que parou de responder custa isto, e não a função inteira. */
const PROTOCOL_TIMEOUT = 30_000;
/** Capas desenhadas na mesma página antes de abrir outra, para a memória não crescer. */
const PAGE_LIFE = 40;
const VERSION = process.env.COVER_VERSION ?? "dev";

let browser: Promise<Browser> | null = null;

async function launch(): Promise<Browser> {
  const { default: puppeteer } = await import("puppeteer-core");
  const local = process.env.COVER_CHROMIUM?.trim();
  if (local && existsSync(local)) return puppeteer.launch({ executablePath: local, args: ["--no-sandbox"], headless: "shell", protocolTimeout: PROTOCOL_TIMEOUT });
  const { default: chromium } = await import("@sparticuz/chromium");
  // Sem a placa de vídeo emulada: ela gasta o processador da função e as capas saem três vezes mais devagar.
  chromium.setGraphicsMode = false;
  const executablePath = await chromium.executablePath();
  // Setas, símbolos e emojis: o servidor não tem fontes de sistema, e o Chromium lê as que estiverem aqui.
  await cp(path.join(process.cwd(), "assets", "fontes-capas"), path.join(tmpdir(), "fonts", "capas"), { recursive: true })
    .catch(error => console.error("[capas] sem as fontes de apoio", error));
  return puppeteer.launch({ executablePath, args: chromium.args, headless: "shell", protocolTimeout: PROTOCOL_TIMEOUT });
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

/** Espera a vez e faz o trabalho. Com `patience`, devolve null se a vez não chegar nesse tempo (ms). */
export async function inTurn<T>(work: () => Promise<T>, patience?: number): Promise<T | null> {
  if (busy >= PARALLEL) {
    const called = await new Promise<boolean>(resolve => {
      const go = () => { clearTimeout(timer); resolve(true); };
      const timer = patience === undefined ? undefined : setTimeout(() => {
        const at = line.indexOf(go);
        if (at >= 0) { line.splice(at, 1); resolve(false); }
      }, patience);
      line.push(go);
    });
    if (!called) return null;
  } else busy++;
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

/** Encerra este navegador, se ainda for o atual. Se não responder, mata o processo: o próximo pedido abre outro. */
async function closeBrowser(closing: Promise<Browser> | null) {
  if (!closing || browser !== closing) return;
  browser = null;
  const b = await closing.catch(() => null);
  if (!b) return;
  const closed = await Promise.race([b.close().then(() => true, () => false), new Promise<false>(done => setTimeout(done, 5_000, false))]);
  if (!closed) b.process()?.kill("SIGKILL");
}

/** Falha do próprio navegador, e não da capa: insistir nele repetiria o erro em todas as próximas. */
const browserFailed = (error: unknown) => error instanceof Error && (error.name === "ProtocolError" || error.name === "TargetCloseError");

/** Desenha na página, que na primeira vez abre `/capa` e nas outras só troca de arte. */
async function draw(page: Page, art: CoverArt, origin: string, turn: number): Promise<Buffer> {
  const { width, height } = CANVAS_SIZE[art.aspect];
  await page.setViewport({ width, height, deviceScaleFactor: WIDTH / width });
  if (turn === 0) {
    await page.evaluateOnNewDocument((data: CoverArt) => { window.__cover = { art: data, turn: 0 }; }, art);
    await page.goto(`${origin}/capa`, { waitUntil: "domcontentloaded", timeout: 20_000 });
  } else {
    await page.evaluate((data: CoverArt, n: number) => {
      window.__cover = { art: data, turn: n };
      window.dispatchEvent(new Event("capa"));
    }, art, turn);
  }
  await page.waitForSelector(`[data-cover-ready="${turn}"]`, { timeout: 20_000 });
  // Fotos, objetos e fundos de CSS chegam depois da arte. Uma foto que nunca responde não segura a capa.
  await page.waitForNetworkIdle({ idleTime: 200, timeout: 8_000 }).catch(() => {});
  await page.evaluate(() => Promise.all([...document.images].map(img => img.decode().catch(() => {}))));
  return Buffer.from(await page.screenshot({ type: "webp", quality: 82, clip: { x: 0, y: 0, width, height } }));
}

/** Uma capa pedida por uma visita. Pode ter foto de qualquer endereço, então cada uma tem a sua página, vigiada. */
async function render(art: CoverArt, origin: string, cookie: string): Promise<Buffer> {
  const own = getBrowser();
  let page: Page | undefined;
  try {
    page = await (await own).newPage();
    await page.setRequestInterception(true);
    page.on("request", (request: HTTPRequest) => {
      const url = request.url();
      if (!coverMayFetch(url, origin)) return void request.abort().catch(() => {});
      // Prévias da Vercel são protegidas: o acesso de quem pediu vale só para este mesmo endereço.
      const same = cookie && url.startsWith(`${origin}/`);
      void request.continue(same ? { headers: { ...request.headers(), cookie } } : undefined).catch(() => {});
    });
    return await draw(page, art, origin, 0);
  } catch (error) {
    if (browserFailed(error)) await closeBrowser(own);
    throw error;
  } finally {
    await page?.close().catch(() => {});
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

const running = new Map<string, Promise<Buffer | null>>();

/** Null quando a vez não chegou a tempo (`patience`). */
function renderOnce(key: string, paint: () => Promise<Buffer>, patience: number): Promise<Buffer | null> {
  const existing = running.get(key);
  if (existing) return existing;
  const work = (async () => {
    const image = await inTurn(paint, patience);
    if (!image) return null;
    const { current, latest } = paths(key);
    await Promise.all([store(current, image), store(latest, image)]);
    return image;
  })().finally(() => running.delete(key));
  running.set(key, work);
  return work;
}

/** O nome do arquivo é o resumo da própria arte: capas iguais dividem a mesma imagem. */
export const coverKey = (art: CoverArt): string =>
  createHash("sha256").update(JSON.stringify([art, paletteById(art.paletteId, art.theme)])).digest("hex");

/**
 * A imagem guardada de uma capa, sem nunca esperar a geração. `image` é null quando ela ainda não existe, e
 * pode ser a anterior quando só o código que desenha mudou. Nos dois casos, `render` gera a nova depois da
 * resposta; sem `render`, a imagem é a atual ou a fila já está cheia.
 */
export async function coverImage(art: CoverArt, origin: string, cookie = ""): Promise<{ image: Buffer | null; fresh: boolean; render?: () => Promise<unknown> }> {
  const key = coverKey(art);
  const { current, latest } = paths(key);
  // As duas de uma vez: uma capa que falta é a que mais demora para aparecer, e não pode esperar duas viagens em fila.
  const older = readStored(latest).catch(() => null);
  const stored = await readStored(current);
  if (stored) return { image: stored, fresh: true };
  const image = await older;
  const full = line.length >= MAX_WAITING;
  return { image, fresh: false, render: full ? undefined : () => renderOnce(key, () => render(art, origin, cookie), PATIENCE) };
}

/** Nomes já guardados numa pasta de `capas/`. */
async function storedKeys(folder: string): Promise<Set<string>> {
  const keys = new Set<string>();
  const sb = getSupabaseConfig();
  if (!sb) return keys;
  const headers: Record<string, string> = { apikey: sb.key, "Content-Type": "application/json" };
  if (sb.key.startsWith("eyJ")) headers.Authorization = `Bearer ${sb.key}`;
  const PAGE = 1000;
  for (let offset = 0; ; offset += PAGE) {
    const res = await fetch(`${sb.url}/storage/v1/object/list/${BUCKET}`, {
      method: "POST", headers, signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({ prefix: `capas/${folder}`, limit: PAGE, offset, sortBy: { column: "name", order: "asc" } }),
    });
    if (!res.ok) throw new Error(`Não foi possível listar as capas guardadas (${res.status}).`);
    const page = await res.json() as Array<{ name: string }>;
    for (const file of page) keys.add(file.name.replace(/\.webp$/, ""));
    if (page.length < PAGE) return keys;
  }
}

/**
 * Gera de uma vez, na ordem recebida e até `deadline`, as capas que ainda não têm imagem nenhuma. As desenhadas
 * por um código anterior continuam valendo: a rota atualiza cada uma quando alguém a vê.
 */
export async function fillCovers(arts: CoverArt[], origin: string, deadline: number) {
  const have = await storedKeys("ultima");
  const missing = new Map(arts.map(art => [coverKey(art), art] as const).filter(([key]) => !have.has(key)));
  const todo = [...missing];
  const result = { missing: todo.length, done: 0, failed: 0, left: 0 };
  // Só modelos nossos, sem endereço de fora: as páginas ficam abertas e com cache, e a próxima capa não carrega o app de novo.
  let idle: Array<{ page: Page; turn: number }> = [];
  let used: Promise<Browser> | null = null;
  const paint = async (art: CoverArt) => {
    const own = getBrowser();
    if (own !== used) idle = [];
    used = own;
    let held = idle.pop();
    try {
      held ??= { page: await (await own).newPage(), turn: 0 };
      const image = await draw(held.page, art, origin, held.turn);
      if (++held.turn < PAGE_LIFE && own === used) idle.push(held);
      else await held.page.close().catch(() => {});
      return image;
    } catch (error) {
      if (browserFailed(error)) await closeBrowser(own);
      else await held?.page.close().catch(() => {});
      throw error;
    }
  };
  // Mais tarefas do que páginas: enquanto umas guardam a imagem pela rede, outras já usam o navegador.
  await Promise.all(Array.from({ length: PARALLEL * 4 }, async () => {
    while (todo.length && Date.now() < deadline) {
      const next = todo.shift()!;
      const [key, art] = next;
      try {
        if (await renderOnce(key, () => paint(art), deadline - Date.now())) result.done++;
        else todo.push(next);
      } catch (error) {
        if (!result.failed++) console.error("[capas]", error);
      }
    }
  }));
  // Um navegador parado entre uma execução e outra volta travado. Só fica aberto se uma visita estiver usando.
  if (busy) await Promise.all(idle.map(({ page }) => page.close().catch(() => {})));
  else await closeBrowser(browser);
  result.left = todo.length;
  return result;
}

/** Marca de que uma publicação já passou por todas as capas. É um arquivo de nome conhecido, no mesmo lugar delas. */
const filledFile = (release: string) => `capas/completas/${release}.webp`;
export const wasFilled = async (release: string): Promise<boolean> => Boolean(await readStored(filledFile(release)));
export const markFilled = (release: string): Promise<void> => store(filledFile(release), Buffer.from("ok"));
