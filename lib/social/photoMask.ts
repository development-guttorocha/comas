/**
 * Formas para recortar fotos do canvas ("Formato da foto"). Tudo é calculado em px da moldura
 * do elemento e vira SVG: a máscara (data URL em `mask-image`, que o modern-screenshot captura na
 * exportação) e o contorno desenhado por cima seguem exatamente o mesmo caminho.
 */
import type { PhotoMask } from "./canvas";

export type { PhotoMask };

export const PHOTO_MASKS: Array<{ id: PhotoMask; label: string }> = [
  { id: "circle", label: "Círculo" },
  { id: "oval", label: "Oval" },
  { id: "arch", label: "Arco" },
  { id: "blob", label: "Mancha" },
  { id: "torn", label: "Papel rasgado" },
  { id: "star", label: "Estrela" },
  { id: "burst", label: "Explosão" },
  { id: "heart", label: "Coração" },
  { id: "head", label: "Cabeça de perfil" },
  { id: "phone", label: "Celular" },
  { id: "browser", label: "Janela de navegador" },
];

const MASK_IDS = new Set<string>(PHOTO_MASKS.map(m => m.id));

/** Máscara válida ou `undefined` (retângulo), para dados antigos ou corrompidos. */
export function readPhotoMask(value: unknown): PhotoMask | undefined {
  return typeof value === "string" && MASK_IDS.has(value) ? (value as PhotoMask) : undefined;
}

const n = (v: number) => (Math.round(v * 100) / 100).toString();

/** Caminho em coordenadas 0–100 (pares x,y) esticado para a moldura w × h. */
function scaled(cmds: Array<[string, ...number[]]>, w: number, h: number): string {
  return cmds
    .map(([c, ...nums]) => c + nums.map((v, i) => n(i % 2 === 0 ? (v / 100) * w : (v / 100) * h)).join(","))
    .join(" ");
}

function roundRect(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  return [
    `M${n(x + rr)},${n(y)}`,
    `H${n(x + w - rr)}`,
    `A${n(rr)},${n(rr)} 0 0 1 ${n(x + w)},${n(y + rr)}`,
    `V${n(y + h - rr)}`,
    `A${n(rr)},${n(rr)} 0 0 1 ${n(x + w - rr)},${n(y + h)}`,
    `H${n(x + rr)}`,
    `A${n(rr)},${n(rr)} 0 0 1 ${n(x)},${n(y + h - rr)}`,
    `V${n(y + rr)}`,
    `A${n(rr)},${n(rr)} 0 0 1 ${n(x + rr)},${n(y)}`,
    "Z",
  ].join(" ");
}

function ellipse(cx: number, cy: number, rx: number, ry: number): string {
  return `M${n(cx - rx)},${n(cy)} A${n(rx)},${n(ry)} 0 1 1 ${n(cx + rx)},${n(cy)} A${n(rx)},${n(ry)} 0 1 1 ${n(cx - rx)},${n(cy)} Z`;
}

/** Estrela/explosão de `spikes` pontas em 0–100, com raios externo/interno (variação fixa por ponta). */
function spiky(spikes: number, outer: number, inner: number, jitter: number[] = []): Array<[string, ...number[]]> {
  const out: Array<[string, ...number[]]> = [];
  for (let i = 0; i < spikes * 2; i++) {
    const j = jitter[Math.floor(i / 2) % Math.max(1, jitter.length)] ?? 0;
    const r = i % 2 === 0 ? outer + j : inner - j * 0.5;
    const a = (i * Math.PI) / spikes - Math.PI / 2;
    out.push([i === 0 ? "M" : "L", 50 + Math.cos(a) * r, 50 + Math.sin(a) * r]);
  }
  out.push(["Z"]);
  return out;
}

const BLOB: Array<[string, ...number[]]> = [
  ["M", 52, 3],
  ["C", 72, 1, 92, 12, 96, 34],
  ["C", 100, 54, 94, 74, 80, 87],
  ["C", 66, 99, 42, 100, 25, 92],
  ["C", 8, 84, 0, 64, 2, 44],
  ["C", 4, 22, 28, 5, 52, 3],
  ["Z"],
];

/** Papel rasgado: lados retos com bordas de cima e de baixo serrilhadas e irregulares. */
const TORN: Array<[string, ...number[]]> = (() => {
  const top = [3.2, 1.2, 4.4, 0.6, 2.8, 5, 1.6, 3.8, 0.4, 2.6, 4.6, 1.4, 3.4, 0.8, 4.2, 2, 5.2, 1, 3, 1.8, 4];
  const bottom = [97, 99.4, 96, 98.6, 95.6, 99, 97.4, 95.2, 98.8, 96.6, 99.2, 95.8, 98, 96.2, 99.4, 97.2, 95.4, 98.4, 96.8, 99, 97.6];
  const cmds: Array<[string, ...number[]]> = [["M", 0, top[0]!]];
  top.forEach((y, i) => i && cmds.push(["L", (i / (top.length - 1)) * 100, y]));
  bottom
    .slice()
    .reverse()
    .forEach((y, i) => cmds.push(["L", 100 - (i / (bottom.length - 1)) * 100, y]));
  cmds.push(["Z"]);
  return cmds;
})();

const HEART: Array<[string, ...number[]]> = [
  ["M", 50, 96],
  ["C", 34, 82, 0, 62, 0, 32],
  ["C", 0, 13, 13, 2, 27, 2],
  ["C", 38, 2, 46, 9, 50, 19],
  ["C", 54, 9, 62, 2, 73, 2],
  ["C", 87, 2, 100, 13, 100, 32],
  ["C", 100, 62, 66, 82, 50, 96],
  ["Z"],
];

/** Perfil virado para a direita, do pescoço à nuca. */
const HEAD: Array<[string, ...number[]]> = [
  ["M", 26, 100],
  ["C", 27, 84, 22, 76, 13, 64],
  ["C", 4, 53, 1, 43, 2, 33],
  ["C", 4, 13, 24, 0, 47, 0],
  ["C", 70, 0, 86, 14, 88, 30],
  ["C", 89, 36, 87, 40, 89, 45],
  ["C", 91, 50, 97, 55, 98, 58],
  ["C", 99, 61, 95, 62, 92, 63],
  ["C", 94, 65, 95, 67, 92, 69],
  ["C", 95, 71, 94, 73, 91, 74],
  ["C", 90, 77, 92, 79, 90, 83],
  ["C", 87, 88, 76, 87, 66, 85],
  ["C", 61, 88, 62, 94, 63, 100],
  ["Z"],
];

const STAR = spiky(5, 50, 21);
const BURST = spiky(14, 48, 36, [0, 2, -1.5, 1.8, -0.6, 1.2, -1.8, 0.8, 2, -1.2, 0.6, -0.8, 1.6, -1.6]);

export type PhoneGeometry = {
  /** Espessura da moldura do aparelho, em px. */
  bezel: number;
  /** Raio dos cantos do aparelho. */
  radius: number;
  /** A tela, onde a foto aparece. */
  screen: { left: number; top: number; width: number; height: number };
  screenRadius: number;
  /** Câmera em pílula no alto da tela. */
  notch: { left: number; top: number; width: number; height: number };
};

/** Medidas do celular para uma moldura w × h; `borderWidth` (se houver) é a espessura da moldura. */
export function phoneGeometry(w: number, h: number, borderWidth?: number): PhoneGeometry {
  const side = Math.max(1, Math.min(w, h));
  const bezel = Math.max(2, Math.min(side / 4, borderWidth && borderWidth > 0 ? borderWidth : Math.round(side * 0.045)));
  const radius = Math.max(bezel + 2, side * 0.14);
  const screen = { left: bezel, top: bezel, width: Math.max(1, w - bezel * 2), height: Math.max(1, h - bezel * 2) };
  const screenRadius = Math.max(0, radius - bezel);
  const nw = Math.max(12, screen.width * 0.3);
  const nh = Math.max(6, Math.min(screen.height * 0.06, side * 0.075));
  const notch = { left: (w - nw) / 2, top: bezel + Math.max(4, side * 0.035), width: nw, height: nh };
  return { bezel, radius, screen, screenRadius, notch };
}

/** Caminho SVG (em px da moldura w × h) da forma da foto. No celular, é a tela. */
export function photoMaskPath(mask: PhotoMask, w: number, h: number, borderWidth?: number): string {
  const W = Math.max(1, w), H = Math.max(1, h);
  switch (mask) {
    case "circle": {
      const r = Math.min(W, H) / 2;
      return ellipse(W / 2, H / 2, r, r);
    }
    case "oval":
      return ellipse(W / 2, H / 2, W / 2, H / 2);
    case "arch": {
      // Topo em meio círculo (meia elipse se a moldura for mais baixa que larga/2).
      const ry = Math.min(W / 2, H);
      const rx = W / 2;
      return `M0,${n(H)} V${n(ry)} A${n(rx)},${n(ry)} 0 0 1 ${n(W)},${n(ry)} V${n(H)} Z`;
    }
    case "blob":
      return scaled(BLOB, W, H);
    case "torn":
      return scaled(TORN, W, H);
    case "star":
      return scaled(STAR, W, H);
    case "burst":
      return scaled(BURST, W, H);
    case "head":
      return scaled(HEAD, W, H);
    case "heart":
      return scaled(HEART, W, H);
    case "browser": {
      const g = browserGeometry(W, H, borderWidth);
      return roundRect(g.screen.left, g.screen.top, g.screen.width, g.screen.height, g.screenRadius);
    }
    case "phone": {
      const g = phoneGeometry(W, H, borderWidth);
      return roundRect(g.screen.left, g.screen.top, g.screen.width, g.screen.height, g.screenRadius);
    }
  }
}

/** Janela de navegador: barra com três bolinhas e endereço em cima, a foto embaixo, tudo em px da moldura. */
export function browserGeometry(w: number, h: number, borderWidth?: number) {
  const bar = Math.round(Math.min(Math.max(24, w * 0.068), h * 0.3));
  const edge = Math.max(0, Math.min(borderWidth ?? 0, Math.min(w, h) / 8));
  const dot = Math.round(bar * 0.3), gap = Math.round(bar * 0.2), left = Math.round(edge + bar * 0.46);
  const field = { left: left + 3 * dot + 2 * gap + Math.round(bar * 0.5), top: Math.round(edge + bar * 0.18), height: Math.round(bar * 0.64) };
  return {
    bar, edge, dot, gap, left,
    radius: Math.round(bar * 0.42), screenRadius: edge ? Math.round(bar * 0.26) : 0,
    address: { ...field, width: Math.max(1, Math.round(w - field.left - edge - bar * 0.46)), size: Math.round(bar * 0.36) },
    screen: { left: edge, top: edge + bar, width: Math.max(1, w - edge * 2), height: Math.max(1, h - bar - edge * 2) },
  };
}

/** SVG solto (para `mask-image` ou miniatura) com a forma preenchida. */
export function photoMaskSvg(mask: PhotoMask, w: number, h: number, borderWidth?: number): string {
  const W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(h));
  return `<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}' viewBox='0 0 ${W} ${H}' preserveAspectRatio='none'><path d='${photoMaskPath(mask, W, H, borderWidth)}' fill='#000'/></svg>`;
}

/** `url("data:...")` pronto para `mask-image`. */
export function photoMaskUrl(mask: PhotoMask, w: number, h: number, borderWidth?: number): string {
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(photoMaskSvg(mask, w, h, borderWidth))}")`;
}

/**
 * Área (largura × altura) onde a foto aparece dentro da moldura, para travar o recorte na mesma
 * proporção: retângulo desconta o contorno; nas formas, o contorno fica por cima da foto; no
 * celular, é a tela.
 */
export function photoArea(el: { w: number; h: number; borderWidth?: number; mask?: PhotoMask }): { w: number; h: number } {
  const mask = readPhotoMask(el.mask);
  if (mask === "phone") {
    const g = phoneGeometry(el.w, el.h, el.borderWidth);
    return { w: g.screen.width, h: g.screen.height };
  }
  if (mask === "browser") {
    const g = browserGeometry(el.w, el.h, el.borderWidth);
    return { w: g.screen.width, h: g.screen.height };
  }
  if (mask) return { w: Math.max(1, el.w), h: Math.max(1, el.h) };
  const b = Math.max(0, el.borderWidth ?? 0) * 2;
  return { w: Math.max(1, el.w - b), h: Math.max(1, el.h - b) };
}
