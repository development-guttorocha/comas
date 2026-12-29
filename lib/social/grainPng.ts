/**
 * Grão de impressão como PNG de verdade (em data URL), gerado em código puro e sempre igual.
 *
 * O grão das páginas (`GRAIN_URL` em textureCss.ts) é um SVG com `feTurbulence`; na exportação
 * pelo modern-screenshot o filtro não roda e o grão vira uma camada cinza chapada. Por cima de
 * foto isso escurece a imagem inteira, então a foto usa este PNG, que sai igual na tela e no
 * arquivo exportado.
 */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(bytes: Uint8Array): number {
  let a = 1, b = 0;
  for (const v of bytes) {
    a = (a + v) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

const u32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];

function chunk(type: string, data: Uint8Array): number[] {
  const body = new Uint8Array(4 + data.length);
  for (let i = 0; i < 4; i++) body[i] = type.charCodeAt(i);
  body.set(data, 4);
  return [...u32(data.length), ...body, ...u32(crc32(body))];
}

/** zlib sem compressão (blocos "stored"): simples e suficiente para uma textura pequena. */
function zlibStored(raw: Uint8Array): Uint8Array {
  const out: number[] = [0x78, 0x01];
  for (let i = 0; i < raw.length || i === 0; i += 65535) {
    const block = raw.subarray(i, Math.min(raw.length, i + 65535));
    const last = i + 65535 >= raw.length ? 1 : 0;
    out.push(last, block.length & 0xff, block.length >>> 8, ~block.length & 0xff, (~block.length >>> 8) & 0xff);
    for (const b of block) out.push(b);
  }
  out.push(...u32(adler32(raw)));
  return Uint8Array.from(out);
}

/** PNG cinza + alfa (8 bits cada) a partir dos pixels `[cinza, alfa, cinza, alfa, ...]`. */
export function encodeGrayAlphaPng(width: number, height: number, pixels: Uint8Array): Uint8Array {
  const raw = new Uint8Array((width * 2 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 2 + 1)] = 0; // filtro "none"
    raw.set(pixels.subarray(y * width * 2, (y + 1) * width * 2), y * (width * 2 + 1) + 1);
  }
  const ihdr = Uint8Array.from([...u32(width), ...u32(height), 8, 4, 0, 0, 0]);
  return Uint8Array.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ...chunk("IHDR", ihdr),
    ...chunk("IDAT", zlibStored(raw)),
    ...chunk("IEND", new Uint8Array(0)),
  ]);
}

function base64(bytes: Uint8Array): string {
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!, b = bytes[i + 1], c = bytes[i + 2];
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    out += abc[(n >>> 18) & 63]! + abc[(n >>> 12) & 63]! + (b === undefined ? "=" : abc[(n >>> 6) & 63]!) + (c === undefined ? "=" : abc[n & 63]!);
  }
  return out;
}

/** Sorteio mulberry32: sempre os mesmos pontos, na tela e na exportação. */
function dice(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Ruído macio que emenda nas bordas: `cells` manchas por lado. */
function blotches(size: number, cells: number, rand: () => number): (x: number, y: number) => number {
  const grid = Array.from({ length: cells * cells }, rand);
  const at = (i: number, j: number) => grid[(j % cells) * cells + (i % cells)]!;
  const ease = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const u = (x / size) * cells, v = (y / size) * cells;
    const i = Math.floor(u), j = Math.floor(v), s = ease(u - i), t = ease(v - j);
    return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
  };
}
const pngUrl = (w: number, h: number, px: Uint8Array) => `url("data:image/png;base64,${base64(encodeGrayAlphaPng(w, h, px))}")`;

let worn: string | undefined;
/** Máscara de tinta gasta: falhas miúdas, mais juntas em algumas manchas. */
export function wornMaskUrl(): string {
  if (worn) return worn;
  const n = 160, rand = dice(0x51f2c7), wide = blotches(n, 5, rand), mid = blotches(n, 26, rand), fine = blotches(n, 72, rand);
  const px = new Uint8Array(n * n * 2);
  for (let i = 0; i < n * n; i++) {
    const x = i % n, y = Math.floor(i / n);
    const v = wide(x, y) * 0.42 + mid(x, y) * 0.28 + fine(x, y) * 0.42;
    px[i * 2 + 1] = Math.round(255 * Math.min(1, Math.max(0.06, (0.77 - v) * 9)));
  }
  return (worn = pngUrl(n, n, px));
}

let chalk: string | undefined;
/** Máscara de giz: poros miúdos espalhados por igual, sem apagar o traço. */
export function chalkMaskUrl(): string {
  if (chalk) return chalk;
  const n = 200, rand = dice(0x19b7e3), mid = blotches(n, 40, rand), fine = blotches(n, 96, rand);
  const px = new Uint8Array(n * n * 2);
  for (let i = 0; i < n * n; i++) {
    const v = mid(i % n, Math.floor(i / n)) * 0.4 + fine(i % n, Math.floor(i / n)) * 0.5 + rand() * 0.1;
    px[i * 2 + 1] = Math.round(255 * Math.min(1, Math.max(0.2, (0.75 - v) * 8)));
  }
  return (chalk = pngUrl(n, n, px));
}

let copied: string | undefined;
/** Máscara de fotocópia: chuvisco duro de ponto cheio, com manchas onde o toner falhou. */
export function copyMaskUrl(): string {
  if (copied) return copied;
  const n = 240, rand = dice(0x77a3d1), wide = blotches(n, 4, rand), mid = blotches(n, 30, rand), fine = blotches(n, 110, rand);
  const px = new Uint8Array(n * n * 2);
  for (let i = 0; i < n * n; i++) {
    const x = i % n, y = Math.floor(i / n), patch = wide(x, y);
    const miss = rand() < 0.05 + Math.max(0, patch - 0.5) * 0.55 || mid(x, y) * 0.5 + fine(x, y) * 0.5 + patch * 0.22 > 0.84;
    px[i * 2 + 1] = miss ? 40 : 255;
  }
  return (copied = pngUrl(n, n, px));
}

/** Mosaico: cada pixel do PNG vira um quadrado grande, mais claro ou mais escuro que o fundo. */
export const PIXEL_COLS = 24;
export const PIXEL_ROWS = 48;
const pixels = new Map<number, string>();
export function pixelMosaicUrl(strength = 1): string {
  const made = pixels.get(strength);
  if (made) return made;
  const rand = dice(0x3c91), soft = blotches(PIXEL_ROWS, 6, rand);
  const px = new Uint8Array(PIXEL_COLS * PIXEL_ROWS * 2);
  for (let i = 0; i < PIXEL_COLS * PIXEL_ROWS; i++) {
    const v = soft(i % PIXEL_COLS, Math.floor(i / PIXEL_COLS)) * 0.62 + rand() * 0.38 - 0.5;
    px[i * 2] = v < 0 ? 0 : 255;
    px[i * 2 + 1] = Math.round(Math.min(1, Math.abs(v) * (v < 0 ? 0.7 : 2.6)) * 255 * strength);
  }
  const url = pngUrl(PIXEL_COLS, PIXEL_ROWS, px);
  pixels.set(strength, url);
  return url;
}

export const GRAIN_TILE = 160;

let cached: string | undefined;

/** `url("data:image/png;base64,...")` com grão claro e escuro, ladrilhável (160 × 160). */
export function photoGrainUrl(): string {
  if (cached) return cached;
  const size = GRAIN_TILE;
  const px = new Uint8Array(size * size * 2);
  const rand = dice(0x2f6b9a1d);
  for (let i = 0; i < size * size; i++) {
    const v = (rand() + rand() + rand()) / 3 - 0.5; // concentrado no meio, como grão de filme
    px[i * 2] = v < 0 ? 0 : 255;
    px[i * 2 + 1] = Math.min(255, Math.round(Math.abs(v) * 2 * 64));
  }
  cached = `url("data:image/png;base64,${base64(encodeGrayAlphaPng(size, size, px))}")`;
  return cached;
}
