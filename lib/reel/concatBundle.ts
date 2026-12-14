/**
 * Portable, data-only izibizi -> Concat transfer bundle.
 * All assets are copied under public/media, without embedding authentication
 * tokens, cookies, remote credentials, executables or the Concat AGPL engine.
 */
import JSZip from "jszip";
import type { ReelDoc } from "./types";
import type { ReelTrack } from "./tracks";
import { buildConcatTransferPlan } from "./concatBridge";

export type ConcatAsset = { data: Uint8Array | ArrayBuffer; contentType?: string };
export type ConcatAssetLoader = (src: string) => Promise<ConcatAsset>;
export type BundleProgress = (current: number, total: number, source: string) => void;

export const MAX_CONCAT_BUNDLE_ASSETS = 65;
export const MAX_CONCAT_ASSET_BYTES = 32 * 1024 * 1024;
export const MAX_CONCAT_BUNDLE_BYTES = 125 * 1024 * 1024;
const SOURCE_KEYS = new Set(["src", "image", "backdrop", "photo", "board", "aura"]);
const CONTENT_EXTENSIONS: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "audio/mpeg": ".mp3",
  "audio/mp4": ".m4a",
  "audio/x-m4a": ".m4a",
  "audio/wav": ".wav",
  "audio/x-wav": ".wav",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
};
const SUPPORTED_EXTENSIONS = new Set(Object.values(CONTENT_EXTENSIONS));

export type ConcatBundleReport = {
  data: Uint8Array;
  included: number;
  missing: string[];
  totalBytes: number;
  warnings: string[];
};

/** For the manifest, avoid exposing URLs' query parameters (signed tokens). */
function displayAsset(src: string): string {
  try {
    if (src.startsWith("/")) return src.split(/[?#]/)[0] || "/";
    const url = new URL(src);
    return url.protocol === "https:" ? url.origin + url.pathname : "mídia com protocolo não permitido";
  } catch {
    return "mídia sem origem válida";
  }
}

export function isValidConcatAssetUrl(src: string): boolean {
  if (typeof src !== "string" || !src.trim()) return false;
  if (src.startsWith("/")) {
    if (src.startsWith("//") || src.includes("\\") || /[\x00-\x1f]/.test(src)) return false;
    const path = src.split(/[?#]/)[0] || "";
    try {
      const decoded = decodeURIComponent(path);
      const forbidden = ["/api/", "/admin/", "/auth/", "/_next/", "/.well-known/"];
      if (forbidden.some(prefix => decoded.toLowerCase().startsWith(prefix)) ||
          decoded.includes("\\") || /[\x00-\x1f]/.test(decoded)) return false;
      return decoded.split("/").every(segment => segment !== "." && segment !== "..");
    } catch {
      return false;
    }
  }
  try {
    const url = new URL(src);
    return url.protocol === "https:" && !url.username && !url.password && !/[\x00-\x1f]/.test(src);
  } catch {
    return false;
  }
}

function extension(src: string, contentType?: string): string {
  const type = (contentType || "").split(";")[0]?.trim().toLowerCase() ?? "";
  if (type && CONTENT_EXTENSIONS[type]) return CONTENT_EXTENSIONS[type];
  const file = displayAsset(src).toLowerCase();
  const ext = /\.([a-z0-9]{2,5})$/.exec(file)?.[0] ?? "";
  return SUPPORTED_EXTENSIONS.has(ext) ? ext : ".bin";
}

function writableBytes(input: Uint8Array | ArrayBuffer): Uint8Array {
  return input instanceof Uint8Array ? input : new Uint8Array(input);
}

/** Only the known media fields in the Reel document are transformed. */
function visitMedia(value: unknown, visitor: (src: string) => void): void {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const element of value) visitMedia(element, visitor);
    return;
  }
  for (const [key, inner] of Object.entries(value)) {
    if (SOURCE_KEYS.has(key) && typeof inner === "string" && inner.trim()) visitor(inner);
    else if (inner && typeof inner === "object") visitMedia(inner, visitor);
  }
}

function rewriteMedia<T>(data: T, paths: ReadonlyMap<string, string>): T {
  if (!data || typeof data !== "object") return data;
  if (Array.isArray(data)) return data.map(value => rewriteMedia(value, paths)) as T;
  return Object.fromEntries(
    Object.entries(data).map(([key, val]) => [
      key,
      SOURCE_KEYS.has(key) && typeof val === "string" ? paths.get(val) ?? "" :
        val && typeof val === "object" ? rewriteMedia(val, paths) : val,
    ]),
  ) as T;
}

/**
 * Build a portable package that can be imported by the companion CLI on desktop.
 * No fetch is performed on render; callers supply an explicit user-initiated loader.
 */
export async function buildConcatBundle(
  reel: ReelDoc,
  track: ReelTrack,
  load: ConcatAssetLoader,
  onProgress?: BundleProgress,
): Promise<ConcatBundleReport> {
  // Fail fast before any media download.
  buildConcatTransferPlan(reel, track);
  const sources = new Set<string>();
  visitMedia(reel.scenes, source => sources.add(source));
  if (reel.prepared) visitMedia(reel.prepared, source => sources.add(source));
  if (track.src?.trim()) sources.add(track.src);
  if (sources.size > MAX_CONCAT_BUNDLE_ASSETS) throw new Error("Este vídeo usa mídias demais para um pacote único.");
  const zip = new JSZip();
  const paths = new Map<string, string>();
  const missing: string[] = [];
  let total = 0;
  let included = 0;
  for (const src of sources) {
    onProgress?.(included + missing.length + 1, sources.size, displayAsset(src));
    if (!isValidConcatAssetUrl(src)) {
      missing.push(displayAsset(src));
      continue;
    }
    try {
      const loaded = await load(src);
      const bytes = writableBytes(loaded.data);
      if (!bytes.byteLength || bytes.byteLength > MAX_CONCAT_ASSET_BYTES) {
        missing.push(displayAsset(src) + " (arquivo vazio ou maior que 32 MB)");
        continue;
      }
      if (total + bytes.byteLength > MAX_CONCAT_BUNDLE_BYTES) {
        throw new Error("O pacote ultrapassaria 125 MB. Reduza ou comprima as mídias antes de continuar.");
      }
      const ext = extension(src, loaded.contentType);
      if (ext === ".bin") {
        missing.push(displayAsset(src) + " (formato desconhecido)");
        continue;
      }
      const local = `/media/${String(included + 1).padStart(3, "0")}${ext}`;
      zip.file("public" + local, bytes, { binary: true });
      paths.set(src, local);
      total += bytes.byteLength;
      included++;
    } catch (cause) {
      if (cause instanceof Error && cause.message.includes("125 MB")) throw cause;
      missing.push(displayAsset(src));
    }
  }
  const cloned = rewriteMedia(reel, paths);
  // Derived MP4 links are unrelated to the editable source and may be private.
  delete cloned.advancedRenders;
  const mappedTrack: ReelTrack = { ...track, src: paths.get(track.src) || "" };
  const plan = buildConcatTransferPlan(cloned, mappedTrack);
  const warnings = [...plan.warnings];
  if (missing.length) warnings.push(`Faltaram ${missing.length} mídias. Este pacote está incompleto; confira os arquivos antes de editar.`);
  zip.file("reel.json", JSON.stringify(cloned, null, 2));
  zip.file("content/reel-tracks.json", JSON.stringify([mappedTrack], null, 2));
  zip.file("concat-plan.json", JSON.stringify(plan, null, 2));
  zip.file("manifest.json", JSON.stringify({
    format: "comas-concat-bundle",
    version: 1,
    title: reel.title,
    exportedAt: new Date().toISOString(),
    included,
    missing,
    sourceFormat: reel.aspect || "9:16",
    warnings,
  }, null, 2));
  zip.file("COMO-IMPORTAR.txt", [
    "IZIBIZI + CONCAT — Editor avancado (experimental)",
    "",
    "1. Guarde este arquivo ZIP no seu computador, sem alterar as midias dentro dele.",
    "2. Instale e autorize separadamente a versao oficial do Concat.",
    "3. Tenha o repositorio do izibizi com Node.js 22+ e dependencias instaladas.",
    "4. No terminal, na pasta do izibizi, execute:",
    '   CONCAT_BIN="/CAMINHO/Concat.app/Contents/MacOS/concat" npm run video:concat:import -- --bundle "/CAMINHO/izibizi-reel-concat.zip" --out "$HOME/Documents/izibizi - Concat"',
    "",
    "O importador descompacta automaticamente num lugar permanente e cria",
    "um NOVO projeto Concat, sem modificar o Reel rapido original.",
    "Nao apague .comas-bundles enquanto estiver editando: sao as midias da timeline.",
    "Textos, duracoes, imagens e musica locais sao transferidos.",
    "Transicoes GSAP, fontes e layouts complexos podem exigir ajustes manuais.",
    "Confira manifest.json no pacote para verificar arquivos ausentes.",
    "",
    "Para retornar ao izibizi, exporte um MP4 no Concat e, no editor do Reel,",
    "abra a secao Editor avancado e envie o MP4 em 'Trazer o video exportado de volta'.",
    "A copia sera guardada na biblioteca, vinculada ao Reel, sem sobrescrever cenas.",
    "Nao inclua chaves, cookies ou arquivos privados no pacote.",
  ].join("\n"));
  const data = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 5 } });
  return { data, included, missing, totalBytes: total, warnings };
}
