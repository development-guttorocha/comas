import type { CanvasColor, CanvasElement, CanvasPathEl, Frame } from "./canvas";
import type { StrokePoint } from "./freehand";
import { strokesD } from "./pathPoints";

/**
 * Ilustrações chapadas do izibizi, desenhadas em código: cada parte é um traço ou uma forma com pontos
 * editáveis, e as partes ficam num grupo. As cores são papéis (`main`, `soft`, `ink`, `light`), então a mesma
 * peça troca de cor com a paleta. Medidas em milésimos da largura, com `tall` = altura dividida pela largura.
 */
/** Papel de cor da peça, ou uma cor fixa (pele e cabelo dos personagens). */
export type Tint = "main" | "soft" | "ink" | "light" | `#${string}`;
export type IlloColors = Record<"main" | "soft" | "ink" | "light", CanvasColor>;
/** Pares x, y em sequência. */
export type Line = readonly number[];
export type Part = {
  s: readonly Line[];
  /** Cor da linha e espessura em milésimos; sem `line`, só o preenchimento aparece. */
  line?: Tint; w?: number;
  fill?: Tint; closed?: boolean; sharp?: boolean;
  /** Traço grosso com contorno. */
  tube?: { edge?: number; taper?: number; dash?: Tint; butt?: boolean };
  tip?: CanvasPathEl["tip"]; shade?: number; opacity?: number;
};
export type Illo = { label: string; words: string; tall: number; parts: readonly Part[] };

const E = 13; // contorno padrão
const TAU = Math.PI * 2;
/** Volta em torno de um centro; `r` pode variar com o ângulo. */
export const ring = (cx: number, cy: number, r: number | ((i: number, a: number) => number), n: number, ky = 1, from = -Math.PI / 2): number[] =>
  Array.from({ length: n }, (_, i) => { const a = from + (i / n) * TAU, q = typeof r === "number" ? r : r(i, a); return [cx + Math.cos(a) * q, cy + Math.sin(a) * q * ky]; }).flat();
export const oval = (cx: number, cy: number, rx: number, ry: number, n = 8, turn = 0): number[] =>
  Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, x = Math.cos(a) * rx, y = Math.sin(a) * ry, c = Math.cos(turn), s = Math.sin(turn); return [cx + x * c - y * s, cy + x * s + y * c]; }).flat();
/** Pedaço de uma elipse inclinada. */
export const arc = (cx: number, cy: number, rx: number, ry: number, turn: number, from: number, to: number, n = 9): number[] =>
  Array.from({ length: n }, (_, i) => { const a = from + ((to - from) * i) / (n - 1), x = Math.cos(a) * rx, y = Math.sin(a) * ry, c = Math.cos(turn), s = Math.sin(turn); return [cx + x * c - y * s, cy + x * s + y * c]; }).flat();
export const shape = (s: readonly Line[], fill: Tint, o: Partial<Part> = {}): Part => ({ s, fill, closed: true, line: "ink", w: E, ...o });
export const stroke = (s: readonly Line[], line: Tint, w: number, o: Partial<Part> = {}): Part => ({ s, line, w, ...o });
export const tube = (s: Line, w: number, line: Tint = "main", o: NonNullable<Part["tube"]> = {}): Part => ({ s: [s], line, w, tube: { edge: E, ...o } });
/** Raios finos em volta de um centro. */
const beams = (n: number, inner: number, long: number, short: number, wide: number, cx = 500, cy = 500): Line[] =>
  Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i / n) * TAU, r = i % 2 ? short : long, b = wide / 2;
    const px = (q: number, off: number) => [cx + Math.cos(a) * q - Math.sin(a) * off, cy + Math.sin(a) * q + Math.cos(a) * off];
    return [...px(inner, -b), ...px(r, 0), ...px(inner, b)];
  });

/** Mão fechada num lápis; a pele vem de fora para combinar com o personagem da página. */
export const pencilHand = (skin: Tint = "#C98A62", shade: Tint = "#A96B46"): Part[] => [
  shape([[372, 1500, 392, 1180, 352, 960, 662, 960, 660, 1180, 712, 1500]], skin),
  shape([[300, 1300, 420, 1270, 560, 1264, 690, 1280, 760, 1300, 790, 1500, 270, 1500]], "main"),
  shape([[330, 980, 296, 780, 330, 610, 470, 550, 620, 580, 704, 700, 706, 860, 670, 980]], skin),
  shape([[1016, 252, 944, 188, 232, 976, 304, 1040]], "soft", { sharp: true }), stroke([[980, 220, 268, 1008]], "ink", 9),
  shape([[232, 976, 304, 1040, 140, 1150]], "light", { sharp: true }), shape([[177, 1088, 209, 1116, 140, 1150]], "ink", { line: undefined, sharp: true }),
  shape([[944, 188, 976, 140, 1034, 130, 1058, 190, 1016, 252]], "main"), stroke([[918, 218, 990, 282]], "ink", 9),
  tube([600, 590, 480, 580, 376, 630], 96, skin), tube([640, 680, 500, 668, 356, 724], 100, skin), tube([654, 776, 510, 768, 360, 816], 98, skin), tube([640, 868, 520, 866, 396, 900], 88, skin),
  tube([690, 930, 700, 800, 640, 700, 540, 690], 104, skin), stroke([[540, 672, 520, 690, 528, 716]], shade, 11),
];
/** Mão aberta acenando. */
export const openHand = (skin: Tint = "#C98A62", shade: Tint = "#A96B46"): Part[] => [
  tube([330, 640, 268, 440, 236, 250], 108, skin), tube([440, 600, 420, 360, 410, 130], 112, skin), tube([556, 600, 580, 360, 604, 140], 112, skin), tube([660, 660, 730, 480, 782, 300], 104, skin),
  tube([330, 900, 190, 820, 90, 690], 112, skin),
  shape([[372, 1500, 392, 1220, 330, 1040, 270, 880, 268, 640, 330, 560, 500, 530, 660, 560, 740, 680, 734, 880, 680, 1060, 640, 1220, 668, 1500]], skin, { line: undefined }),
  stroke([[372, 1500, 392, 1220, 330, 1040, 286, 940], [668, 1500, 640, 1220, 680, 1060, 730, 900, 722, 720]], "ink", 13),
  stroke([[370, 940, 470, 880, 560, 780], [400, 740, 520, 720, 640, 760]], shade, 12),
  shape([[290, 1290, 420, 1262, 560, 1258, 680, 1270, 760, 1290, 790, 1500, 260, 1500]], "main"),
];
const mirror = (l: Line): number[] => l.map((v, i) => (i % 2 ? v : 1000 - v));
const both = (l: Line, f: (l: Line) => Part): Part[] => [f(l), f(mirror(l))];

const BOLT: Line = [560, 0, 130, 640, 420, 610, 250, 1180, 880, 440, 560, 480, 800, 20];
const I = {
  cobra: {
    label: "Cobra enrolada", words: "serpente aperto medo ansiedade cobranca", tall: 1.32, parts: [
      tube([560, 1290, 640, 1180, 470, 1090, 330, 1010, 500, 900, 760, 850, 930, 700, 760, 560, 440, 610, 140, 700, 70, 520, 330, 400, 640, 440, 860, 380, 850, 200, 690, 140], 118, "main", { taper: -100, dash: "ink" }),
      stroke([[420, 172, 330, 190, 282, 160], [330, 190, 290, 232]], "ink", 15),
      shape([[430, 168, 500, 88, 640, 52, 760, 92, 790, 170, 730, 250, 610, 268, 490, 236]], "main"),
      shape([oval(620, 126, 40, 40, 8)], "light", { w: 9 }), shape([oval(610, 128, 13, 25, 6)], "ink", { line: undefined }),
      stroke([[470, 212, 560, 232, 660, 224]], "ink", 11),
    ],
  },
  volta: {
    label: "Cobra em volta", words: "serpente laco pescoco aperto", tall: 0.62, parts: [
      tube([30, 150, 110, 330, 380, 450, 680, 430, 930, 300, 960, 170], 112, "main", { dash: "ink" }),
    ],
  },
  laco: {
    label: "Cobra no pescoço", words: "serpente laco pescoco aperto cobranca", tall: 1.12, parts: [
      tube([500, 880, 700, 830, 850, 700, 700, 600, 500, 560, 330, 540, 190, 540, 122, 582, 105, 625, 160, 715, 310, 750, 530, 740, 770, 635, 925, 460, 950, 270, 840, 140, 730, 130], 118, "main", { dash: "ink", butt: true }),
      tube([10, 1100, 60, 960, 150, 850, 300, 830, 500, 880, 700, 830, 850, 700], 118, "main", { taper: -100, dash: "ink", butt: true }),
      tube([122, 582, 105, 625, 160, 715, 310, 750, 530, 740, 770, 635, 925, 460], 118, "main", { dash: "ink", butt: true }),
      stroke([[460, 162, 370, 180, 322, 150], [370, 180, 330, 222]], "ink", 15),
      shape([[470, 158, 540, 78, 680, 42, 800, 82, 830, 160, 770, 240, 650, 258, 530, 226]], "main"),
      shape([oval(660, 116, 40, 40, 8)], "light", { w: 9 }), shape([oval(650, 118, 13, 25, 6)], "ink", { line: undefined }),
      stroke([[510, 202, 600, 222, 700, 214]], "ink", 11),
    ],
  },
  raio: { label: "Raio", words: "energia choque eletrico forca", tall: 1.18, parts: [shape([BOLT], "main", { sharp: true })] },
  zap: {
    label: "Raio com ponta", words: "seta energia foco ataque", tall: 0.34, parts: [
      shape([[0, 60, 330, 30, 390, 125, 700, 70, 655, 0, 1000, 190, 700, 340, 715, 235, 270, 290, 230, 175]], "main", { sharp: true }),
    ],
  },
  sol: { label: "Raios de sol", words: "brilho luz destaque auréola santo", tall: 1, parts: [shape(beams(20, 330, 500, 440, 74), "main", { sharp: true, w: 9 })] },
  fumaca: {
    label: "Fumaça em caracol", words: "pensamento confusao nuvem cabeca cheia", tall: 1.1, parts: [
      tube([500, 1080, 330, 960, 420, 820, 560, 730, 430, 590, 250, 520, 130, 640, 210, 750, 310, 690, 262, 632], 74, "main", { taper: 70 }),
      tube([540, 1070, 720, 960, 640, 800, 560, 640, 700, 500, 880, 470, 930, 330, 810, 260, 730, 350, 800, 400], 74, "main", { taper: 70 }),
      tube([520, 1060, 560, 900, 470, 720, 520, 520, 460, 360, 320, 290, 330, 140, 470, 90, 540, 190, 460, 240], 82, "main", { taper: 70 }),
    ],
  },
  relogio: {
    label: "Relógio derretendo", words: "tempo prazo atraso hora derretido", tall: 1.24, parts: [
      shape([[110, 330, 210, 120, 460, 40, 740, 90, 900, 280, 880, 500, 850, 640, 868, 840, 820, 930, 768, 850, 772, 700, 700, 660, 640, 720, 650, 980, 600, 1130, 540, 990, 540, 760, 460, 720, 400, 790, 392, 900, 340, 950, 296, 890, 300, 740, 180, 600]], "main"),
      shape([[215, 350, 290, 200, 470, 135, 680, 175, 800, 310, 780, 490, 640, 590, 440, 610, 270, 520]], "light", { w: 11 }),
      stroke([[486, 175, 488, 215], [724, 232, 696, 262], [758, 400, 716, 398], [640, 550, 622, 515], [430, 570, 442, 532], [262, 462, 300, 446], [262, 300, 300, 318]], "ink", 14),
      stroke([[500, 385, 610, 270], [500, 385, 400, 480]], "ink", 20), shape([oval(500, 385, 20, 20, 6)], "ink", { line: undefined }),
      stroke([[170, 340, 240, 190, 350, 120]], "soft", 18),
    ],
  },
  passaro: {
    label: "Pássaro", words: "voo liberdade recado noticia ideia", tall: 0.86, parts: [
      shape([[40, 560, 170, 520, 330, 540, 470, 440, 600, 300, 740, 240, 850, 280, 880, 370, 850, 520, 720, 660, 540, 730, 360, 700, 220, 650]], "main"),
      shape([[868, 310, 985, 372, 866, 402]], "soft", { sharp: true }),
      shape([[620, 470, 500, 330, 330, 130, 190, 40, 210, 210, 260, 390, 370, 560, 500, 610]], "main"),
      stroke([[270, 200, 350, 330, 450, 450], [270, 330, 340, 430, 420, 510]], "ink", 11),
      shape([oval(782, 348, 17, 20, 6)], "ink", { line: undefined }),
      stroke([[640, 640, 720, 590, 770, 510]], "soft", 18),
    ],
  },
  lagrima: {
    label: "Choro com gotas", words: "lagrima chorar sentir emocao tristeza", tall: 3.3, parts: [
      shape([[120, 90, 480, 20, 900, 110, 850, 330, 800, 640, 880, 900, 800, 1060, 660, 1000, 640, 800, 560, 760, 480, 860, 500, 1240, 400, 1400, 270, 1280, 290, 900, 200, 520]], "main", { w: 40 }),
      shape([[480, 1640, 590, 1860, 640, 2030, 560, 2160, 400, 2160, 320, 2030, 370, 1860], [560, 2420, 650, 2600, 700, 2750, 630, 2860, 490, 2860, 420, 2750, 470, 2600]], "main", { w: 40 }),
      stroke([[360, 180, 330, 420, 390, 700], [440, 1960, 420, 2040], [530, 2700, 515, 2760]], "soft", 44),
    ],
  },
  poca: { label: "Poça", words: "agua lagrima gota", tall: 0.3, parts: [shape([[40, 170, 170, 80, 340, 110, 470, 50, 640, 90, 800, 60, 960, 150, 900, 230, 720, 215, 600, 268, 420, 225, 250, 262, 110, 235]], "main"), stroke([[220, 158, 340, 148, 430, 160], [640, 160, 740, 150]], "soft", 15)] },
  tinta: {
    label: "Tinta escorrendo", words: "goteira drip venda olhos cobrir", tall: 0.74, parts: [
      shape([[30, 60, 260, 35, 520, 60, 780, 30, 965, 70, 975, 250, 940, 400, 890, 420, 860, 330, 800, 300, 760, 400, 765, 620, 715, 705, 660, 620, 670, 420, 610, 330, 540, 350, 520, 480, 470, 530, 425, 460, 420, 340, 350, 310, 310, 390, 312, 560, 260, 625, 205, 550, 215, 370, 150, 320, 110, 400, 60, 370, 30, 230]], "main"),
      stroke([[90, 120, 300, 95, 520, 112], [715, 560, 716, 620], [258, 500, 260, 545]], "soft", 18),
    ],
  },
  nuvem: {
    label: "Nuvem com chuva", words: "tempo ruim cansaco tristeza clima", tall: 0.98, parts: [
      shape([[190, 560, 60, 500, 50, 360, 170, 290, 220, 150, 400, 70, 560, 150, 700, 120, 830, 220, 830, 320, 955, 400, 920, 540, 780, 570, 500, 562]], "main"),
      stroke([[150, 400, 190, 350], [290, 230, 360, 160, 440, 150]], "soft", 20),
      stroke([[250, 660, 200, 800], [430, 660, 360, 910], [600, 660, 550, 800], [770, 660, 700, 910]], "main", 34, { tube: { edge: 11 } }),
    ],
  },
  flor: {
    label: "Flor de cabo", words: "crescer florescer primavera cuidado", tall: 1.9, parts: [
      tube([500, 1880, 560, 1500, 470, 1150, 500, 700], 44, "soft"),
      shape([[520, 1450, 640, 1240, 860, 1180, 900, 1200, 820, 1390, 660, 1480], [495, 1230, 380, 1080, 190, 1050, 140, 1070, 230, 1230, 380, 1290]], "soft"),
      ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * TAU; return shape([oval(500 + Math.cos(a) * 265, 450 + Math.sin(a) * 265, 190, 122, 8, a)], "main"); }),
      shape([oval(500, 450, 132, 132, 10)], "light"),
      stroke([[450, 420, 452, 424], [540, 420, 542, 424], [500, 490, 502, 494], [450, 500, 452, 503], [555, 480, 556, 484], [498, 392, 500, 396]], "ink", 22),
    ],
  },
  fogo: {
    label: "Fogo", words: "chama queimar energia esgotamento burnout", tall: 1.3, parts: [
      shape([[500, 1270, 250, 1220, 80, 1010, 90, 760, 220, 590, 250, 400, 340, 560, 440, 420, 420, 200, 520, 30, 620, 260, 740, 460, 800, 360, 900, 620, 940, 850, 860, 1080, 700, 1230]], "main"),
      shape([[505, 1225, 350, 1180, 270, 1020, 330, 860, 400, 940, 480, 800, 510, 660, 620, 840, 690, 940, 730, 1060, 650, 1190]], "soft", { w: 10 }),
    ],
  },
  coroa: {
    label: "Coroa", words: "rei rainha vencedor autoestima", tall: 0.72, parts: [
      shape([[70, 170, 300, 400, 500, 70, 700, 400, 930, 170, 860, 690, 140, 690]], "main", { sharp: true }),
      shape([oval(70, 150, 48, 48), oval(500, 60, 52, 52), oval(930, 150, 48, 48)], "soft"),
      stroke([[165, 580, 500, 600, 835, 580]], "ink", 13), shape([oval(500, 470, 38, 48), oval(320, 500, 26, 34), oval(680, 500, 26, 34)], "light", { w: 9 }),
    ],
  },
  borboleta: {
    label: "Borboleta", words: "mudanca transformacao leveza frio barriga", tall: 0.88, parts: [
      shape([[490, 420, 400, 180, 200, 50, 50, 110, 60, 330, 230, 470, 400, 480], [510, 420, 600, 180, 800, 50, 950, 110, 940, 330, 770, 470, 600, 480]], "main"),
      shape([[480, 480, 330, 500, 190, 620, 200, 800, 340, 840, 450, 700], [520, 480, 670, 500, 810, 620, 800, 800, 660, 840, 550, 700]], "soft"),
      shape([oval(200, 220, 62, 74), oval(800, 220, 62, 74), oval(320, 700, 42, 48), oval(680, 700, 42, 48)], "light", { w: 9 }),
      stroke([[495, 290, 440, 170, 350, 110], [505, 290, 560, 170, 650, 110]], "ink", 13), tube([500, 300, 500, 480, 500, 740], 58, "ink", { taper: 60, edge: 0 }),
    ],
  },
  olho: {
    label: "Olho aberto", words: "ver atencao olhar foco enxergar", tall: 0.72, parts: [
      stroke([[190, 200, 130, 95], [350, 120, 320, 10], [520, 90, 530, -10], [690, 130, 735, 25], [830, 215, 905, 125]], "ink", 20),
      shape([[30, 420, 220, 230, 480, 140, 740, 210, 970, 420, 760, 600, 500, 670, 230, 600]], "light"),
      shape([oval(500, 405, 190, 190, 10)], "main"), shape([oval(500, 405, 92, 92, 8)], "ink", { line: undefined }), shape([oval(560, 345, 32, 32, 6)], "light", { line: undefined }),
    ],
  },
  boca: {
    label: "Boca", words: "falar voz batom silencio", tall: 0.56, parts: [
      shape([[20, 260, 210, 110, 370, 50, 500, 110, 630, 50, 790, 110, 980, 260, 800, 440, 500, 520, 200, 440]], "main"),
      shape([[130, 262, 330, 210, 500, 226, 670, 210, 870, 262, 700, 330, 500, 350, 300, 330]], "light", { w: 10 }),
      stroke([[500, 226, 500, 348], [390, 216, 392, 340], [610, 216, 608, 340], [285, 222, 290, 326], [715, 222, 710, 326]], "ink", 8), stroke([[330, 440, 480, 466]], "soft", 18),
    ],
  },
  oculos: {
    label: "Óculos riscados", words: "ver leitura estudo foco", tall: 0.4, parts: [
      stroke([ring(235, 200, 172, 12, 0.98)], "main", 30, { closed: true, tube: { edge: 10 } }), stroke([ring(765, 200, 172, 12, 0.98)], "main", 30, { closed: true, tube: { edge: 10 } }),
      stroke([[408, 180, 500, 130, 592, 180], [66, 170, 0, 130], [934, 170, 1000, 130]], "main", 30, { tube: { edge: 10 } }),
    ],
  },
  coracao: {
    label: "Coração em chamas", words: "amor paixao vontade cuidado", tall: 1.34, parts: [
      shape([[500, 420, 380, 340, 400, 190, 500, 20, 520, 170, 640, 120, 620, 260, 700, 330, 600, 420]], "soft"),
      shape([[500, 560, 400, 420, 230, 380, 70, 500, 60, 720, 200, 980, 500, 1300, 800, 980, 940, 720, 930, 500, 770, 380, 600, 420]], "main"),
      stroke([[170, 700, 190, 570, 290, 500]], "light", 28), tube([60, 860, 300, 760, 640, 900, 950, 780], 30, "light", { edge: 10 }),
    ],
  },
  estrela: { label: "Estrela pontuda", words: "brilho destaque premio", tall: 1, parts: [shape([ring(500, 520, i => (i % 2 ? 210 : 490), 10)], "main", { sharp: true })] },
  brilho: { label: "Brilho", words: "faisca reflexo novo limpo", tall: 1.2, parts: [shape([[500, 10, 580, 470, 960, 600, 580, 730, 500, 1190, 420, 730, 40, 600, 420, 470]], "main", { sharp: true })] },
  planeta: {
    label: "Planeta", words: "mundo espaco orbita sonho", tall: 0.8, parts: [
      tube(arc(500, 400, 500, 120, -0.42, Math.PI, TAU), 34, "soft"),
      shape([oval(500, 400, 300, 300, 12)], "main"), stroke([[300, 270, 420, 180, 540, 165], [270, 480, 280, 530]], "soft", 24),
      tube(arc(500, 400, 500, 120, -0.42, 0, Math.PI), 34, "soft"),
    ],
  },
  no: { label: "Corda com nó", words: "no aperto problema resolver laco", tall: 0.62, parts: [tube([0, 330, 260, 350, 520, 470, 660, 330, 520, 150, 350, 250, 420, 480, 640, 470, 720, 300, 1000, 290], 74, "main", { dash: "ink" })] },
  aureola: { label: "Auréola a pincel", words: "santo anjo coroa cabeca", tall: 0.36, parts: [stroke([[700, 40, 440, 20, 140, 80, 30, 190, 190, 310, 540, 340, 860, 270, 970, 160, 800, 60, 520, 20, 300, 50]], "main", 38, { tip: "pincel" })] },
  tarja: { label: "Tarja a pincel", words: "olhos venda censura anonimo", tall: 0.24, parts: [stroke([[30, 70, 340, 56, 690, 40, 980, 26]], "main", 92, { tip: "pincel" }), stroke([[985, 88, 640, 108, 320, 122, 15, 142]], "main", 92, { tip: "pincel" }), stroke([[40, 204, 380, 186, 700, 168, 960, 150]], "main", 84, { tip: "pincel" })] },
  estouro: { label: "Estouro", words: "explosao estrela destaque adesivo atras fundo raio", tall: 1, parts: [shape([ring(500, 500, i => (i % 2 ? 232 : [496, 372, 470, 340, 488, 392, 452, 350][(i / 2) % 8]!), 32)], "main", { sharp: true, line: undefined })] },
  serrilha: { label: "Selo serrilhado", words: "adesivo carimbo contorno oferta novo", tall: 1, parts: [stroke([ring(500, 500, i => (i % 2 ? 424 : 488), 48)], "main", 15, { closed: true, sharp: true })] },
  selo: { label: "Selo cheio", words: "adesivo preco oferta novo etiqueta redondo", tall: 1, parts: [shape([ring(500, 500, i => (i % 2 ? 440 : 488), 44)], "main", { line: undefined })] },
  sorriso: {
    label: "Sorriso", words: "smiley feliz carinha emoji adesivo", tall: 1, parts: [
      shape([oval(500, 500, 480, 480, 10)], "main", { w: 22 }), shape([oval(362, 390, 40, 84, 8)], "ink", { line: undefined }), shape([oval(638, 390, 40, 84, 8)], "ink", { line: undefined }),
      stroke([[196, 560, 270, 716, 400, 792, 500, 800, 600, 792, 730, 716, 804, 560]], "ink", 34), stroke([[160, 586, 232, 540], [840, 586, 768, 540]], "ink", 30),
    ],
  },
  curtir: { label: "Curtir", words: "coracao instagram like amei rede social", tall: 0.9, parts: [shape([[500, 190, 420, 100, 290, 50, 140, 100, 56, 240, 80, 420, 200, 590, 350, 730, 500, 860, 650, 730, 800, 590, 920, 420, 944, 240, 860, 100, 710, 50, 580, 100]], "main", { w: 58 })] },
  comentar: { label: "Comentar", words: "balao comentario instagram conversa rede social", tall: 1, parts: [shape([[500, 50, 810, 170, 950, 480, 868, 742, 940, 940, 730, 878, 500, 942, 190, 820, 50, 500, 190, 170]], "main", { w: 58 })] },
  enviar: { label: "Enviar", words: "aviao papel instagram compartilhar mandar rede social", tall: 0.92, parts: [shape([[50, 60, 950, 60, 500, 860, 410, 400]], "main", { w: 58, sharp: true }), stroke([[410, 400, 930, 80]], "ink", 58)] },
  salvar: { label: "Salvar", words: "marcador instagram guardar post rede social", tall: 1.2, parts: [shape([[120, 40, 880, 40, 880, 1150, 500, 800, 120, 1150]], "main", { w: 66, sharp: true })] },
  copo: {
    label: "Copo com canudo", words: "bebida gelada cafe cha matcha pausa", tall: 1.62, parts: [
      tube([560, 560, 640, 120, 700, 60, 900, 40], 40, "soft", { edge: 11 }),
      shape([[150, 440, 850, 440, 760, 1590, 240, 1590]], "light", { sharp: true }), shape([[172, 640, 828, 640, 756, 1560, 246, 1560]], "main", { sharp: true, line: undefined }),
      shape([[290, 700, 440, 660, 486, 806, 336, 850]], "light", { sharp: true, w: 9 }), shape([[540, 740, 690, 770, 660, 916, 510, 886]], "light", { sharp: true, w: 9 }), shape([[330, 930, 470, 960, 440, 1096, 300, 1066]], "light", { sharp: true, w: 9 }),
      stroke([[690, 1010, 662, 1420]], "light", 26), shape([[110, 372, 890, 372, 890, 462, 110, 462]], "soft", { sharp: true }), shape([[170, 372, 260, 250, 500, 206, 740, 250, 830, 372]], "light"),
    ],
  },
  escuros: {
    label: "Óculos escuros", words: "sol estilo deboche moda gatinho", tall: 0.42, parts: [
      shape([[20, 40, 200, 70, 420, 90, 440, 220, 340, 372, 190, 390, 80, 290]], "main", { w: 16 }), shape([[980, 40, 800, 70, 580, 90, 560, 220, 660, 372, 810, 390, 920, 290]], "main", { w: 16 }),
      shape([[100, 100, 380, 130, 386, 214, 310, 324, 200, 334, 128, 262]], "ink", { line: undefined }), shape([[900, 100, 620, 130, 614, 214, 690, 324, 800, 334, 872, 262]], "ink", { line: undefined }),
      stroke([[430, 150, 500, 116, 570, 150]], "main", 34, { tube: { edge: 10 } }), stroke([[160, 160, 250, 290], [230, 150, 300, 250]], "light", 16), stroke([[690, 170, 780, 296], [762, 158, 830, 256]], "light", 16),
    ],
  },
  celular: {
    label: "Celular com curtida", words: "telefone smartphone rede social notificacao", tall: 1.72, parts: [
      shape([[110, 80, 890, 80, 890, 1640, 110, 1640]], "ink", { sharp: true, w: 130 }), shape([[140, 110, 860, 110, 860, 1610, 140, 1610]], "light", { sharp: true, line: "light", w: 50 }),
      stroke([[410, 124, 590, 124]], "ink", 50), shape([[500, 700, 440, 632, 350, 596, 240, 634, 180, 740, 200, 872, 290, 1000, 390, 1096, 500, 1190, 610, 1096, 710, 1000, 800, 872, 820, 740, 760, 634, 650, 596, 560, 632]], "main", { w: 22 }),
      stroke([[230, 1340, 770, 1340], [230, 1440, 560, 1440]], "ink", 34), stroke([[230, 300, 520, 300]], "soft", 60),
    ],
  },
  barras: {
    label: "Código de barras", words: "produto preco etiqueta venda loja", tall: 0.62, parts: [
      shape([[0, 0, 1000, 0, 1000, 620, 0, 620]], "light", { sharp: true, line: undefined }),
      shape([[60, 26], [104, 12], [136, 40], [196, 14], [228, 22], [272, 52], [346, 12], [378, 30], [430, 14], [462, 44], [530, 20], [572, 12], [604, 50], [676, 14], [710, 28], [760, 40], [822, 12], [852, 24], [896, 44]].map(([x, w]) => [x!, 60, x! + w!, 60, x! + w!, 540, x!, 540]), "ink", { sharp: true, line: undefined }),
    ],
  },
  cereja: {
    label: "Cerejas", words: "fruta par doce adesivo", tall: 1.06, parts: [
      stroke([[300, 660, 380, 360, 640, 60], [730, 620, 720, 320, 640, 60]], "ink", 22), shape([[640, 66, 760, 10, 940, 50, 990, 160, 850, 200, 720, 160]], "soft"),
      shape([oval(280, 790, 234, 230, 10)], "main"), shape([oval(730, 780, 220, 226, 10)], "main"), stroke([[150, 770, 176, 690, 236, 646], [608, 760, 630, 690, 690, 646]], "light", 26),
    ],
  },
  lacinho: {
    label: "Laço de fita", words: "presente delicado moda festa", tall: 0.86, parts: [
      shape([[470, 330, 330, 560, 180, 830, 290, 800, 350, 850, 440, 620, 520, 380]], "main"), shape([[530, 330, 670, 560, 820, 830, 710, 800, 650, 850, 560, 620, 480, 380]], "main"),
      shape([[480, 250, 340, 70, 130, 30, 30, 160, 60, 350, 220, 430, 400, 370]], "main"), shape([[520, 250, 660, 70, 870, 30, 970, 160, 940, 350, 780, 430, 600, 370]], "main"),
      stroke([[440, 270, 300, 220, 180, 230], [440, 310, 320, 320, 240, 360], [560, 270, 700, 220, 820, 230], [560, 310, 680, 320, 760, 360]], "ink", 11), shape([oval(500, 300, 74, 92, 8)], "soft"),
    ],
  },
  megafone: {
    label: "Megafone", words: "anuncio aviso grito divulgar extra", tall: 0.84, parts: [
      shape([[230, 540, 300, 800, 420, 820, 440, 760, 380, 540]], "soft"), shape([[60, 300, 300, 270, 300, 560, 60, 530]], "soft"), shape([[290, 270, 760, 40, 760, 760, 290, 556]], "main", { sharp: true }),
      shape([oval(766, 400, 92, 366, 12)], "light"), shape([oval(772, 400, 40, 150, 8)], "ink", { line: undefined }), stroke([[900, 250, 985, 190], [915, 400, 1000, 400], [900, 550, 985, 610]], "ink", 24),
    ],
  },
  microfone: {
    label: "Microfone", words: "voz podcast gravar cantar palco radio", tall: 1.5, parts: [
      stroke([[210, 560, 220, 800, 360, 940, 500, 960, 640, 940, 780, 800, 790, 560]], "ink", 46), stroke([[500, 960, 500, 1330]], "ink", 60), shape([[230, 1340, 340, 1300, 660, 1300, 770, 1340, 770, 1420, 230, 1420]], "soft"),
      shape([[500, 40, 660, 90, 720, 240, 720, 640, 660, 790, 500, 840, 340, 790, 280, 640, 280, 240, 340, 90]], "main", { w: 18 }), stroke([[290, 300, 500, 316, 710, 300], [284, 420, 500, 436, 716, 420], [284, 540, 500, 556, 716, 540]], "ink", 16), stroke([[370, 190, 390, 140, 440, 110]], "light", 30),
      shape([[280, 610, 500, 636, 720, 610, 720, 670, 500, 700, 280, 670]], "soft", { w: 10 }),
    ],
  },
  caixa: {
    label: "Caixa de som", words: "alto falante volume musica barulho som", tall: 1.36, parts: [
      shape([[90, 60, 910, 60, 910, 1300, 90, 1300]], "main", { sharp: true, w: 22 }), shape([oval(500, 330, 170, 170, 10)], "ink"), shape([oval(500, 330, 92, 92, 9)], "soft", { line: undefined }), shape([oval(500, 330, 34, 34, 7)], "ink", { line: undefined }),
      shape([oval(500, 850, 310, 310, 12)], "ink"), shape([oval(500, 850, 236, 236, 12)], "soft", { line: undefined }), shape([oval(500, 850, 108, 108, 9)], "ink", { line: undefined }), stroke([[340, 780, 370, 710, 430, 662]], "light", 26),
      shape([oval(170, 140, 22, 22, 6), oval(830, 140, 22, 22, 6), oval(170, 1220, 22, 22, 6), oval(830, 1220, 22, 22, 6)], "light", { w: 8 }),
    ],
  },
  berro: {
    label: "Boca aberta", words: "gritar grito falar alto voz dentes lingua", tall: 0.92, parts: [
      shape([[30, 330, 180, 150, 360, 50, 500, 110, 640, 50, 820, 150, 970, 330, 900, 640, 720, 840, 500, 890, 280, 840, 100, 640]], "main", { w: 18 }),
      shape([[130, 350, 330, 232, 500, 262, 670, 232, 870, 350, 800, 610, 660, 744, 500, 776, 340, 744, 200, 610]], "ink"),
      shape([[206, 330, 340, 256, 500, 284, 660, 256, 794, 330, 740, 410, 500, 436, 260, 410]], "light", { w: 9 }), stroke([[500, 284, 500, 434], [386, 264, 388, 424], [614, 264, 612, 424], [286, 290, 292, 412], [714, 290, 708, 412]], "ink", 8),
      shape([[290, 680, 380, 570, 500, 600, 620, 570, 710, 680, 610, 738, 500, 754, 390, 738]], "main", { w: 10 }), stroke([[500, 620, 500, 712]], "ink", 9), stroke([[230, 180, 330, 118]], "light", 24),
    ],
  },
  berrante: {
    label: "Balão de grito", words: "fala grito quadrinho explosao aviso", tall: 0.9, parts: [
      shape([[480, 30, 580, 170, 760, 60, 760, 210, 970, 200, 850, 340, 990, 450, 830, 500, 900, 660, 710, 610, 640, 730, 540, 630, 330, 860, 380, 640, 200, 700, 230, 540, 20, 520, 160, 400, 30, 260, 230, 250, 200, 100, 390, 190]], "main", { sharp: true, w: 20 }),
      stroke([[500, 230, 494, 440]], "ink", 62), shape([oval(494, 536, 36, 36, 8)], "ink", { line: undefined }),
    ],
  },
  lampada: {
    label: "Lâmpada acesa", words: "ideia luz criatividade insight energia", tall: 1.3, parts: [
      stroke([[500, 20, 500, 110], [170, 130, 236, 200], [830, 130, 764, 200], [30, 460, 124, 460], [970, 460, 876, 460]], "main", 40),
      shape([[500, 180, 680, 230, 780, 390, 760, 560, 660, 700, 630, 860, 370, 860, 340, 700, 240, 560, 220, 390, 320, 230]], "main", { w: 20 }),
      stroke([[440, 850, 420, 640, 370, 560, 420, 520, 470, 590, 500, 520, 530, 590, 580, 520, 630, 560, 580, 640, 560, 850]], "ink", 16), stroke([[310, 470, 316, 370, 380, 300]], "light", 30),
      shape([[370, 880, 630, 880, 620, 1060, 560, 1130, 440, 1130, 380, 1060]], "soft"), stroke([[380, 950, 620, 940], [384, 1020, 616, 1010]], "ink", 14), shape([[440, 1140, 560, 1140, 530, 1210, 470, 1210]], "ink", { line: undefined }),
    ],
  },
  despertador: {
    label: "Despertador", words: "relogio hora prazo acordar tempo agora", tall: 1.12, parts: [
      stroke([[250, 900, 170, 1040], [750, 900, 830, 1040]], "ink", 58), shape([[90, 380, 70, 220, 190, 90, 350, 110, 400, 200]], "soft", { w: 18 }), shape([[910, 380, 930, 220, 810, 90, 650, 110, 600, 200]], "soft", { w: 18 }), stroke([[500, 170, 500, 70], [430, 60, 570, 60]], "ink", 36),
      shape([oval(500, 590, 400, 400, 14)], "main", { w: 22 }), shape([oval(500, 590, 306, 306, 13)], "light", { w: 14 }),
      stroke([[500, 320, 500, 370], [500, 810, 500, 860], [230, 590, 280, 590], [720, 590, 770, 590]], "ink", 24), stroke([[500, 590, 500, 420], [500, 590, 630, 670]], "ink", 38), shape([oval(500, 590, 32, 32, 8)], "main", { w: 10 }),
    ],
  },
  ondas: {
    label: "Ondas de som", words: "audio volume voz vibracao podcast barras", tall: 0.62, parts: [
      stroke([[60, 250, 60, 370], [160, 170, 160, 450], [260, 80, 260, 540], [360, 210, 360, 410], [460, 40, 460, 580], [560, 140, 560, 480], [660, 60, 660, 560], [760, 200, 760, 420], [860, 130, 860, 490], [945, 260, 945, 360]], "main", 56),
    ],
  },
  tenis: {
    label: "Tênis de cano alto", words: "sapato rua passo caminhar ir skate", tall: 0.92, parts: [
      shape([[270, 40, 560, 60, 580, 300, 700, 440, 900, 520, 960, 640, 950, 730, 250, 730, 230, 400]], "main", { w: 18 }), shape([[700, 446, 880, 510, 956, 620, 950, 720, 720, 720, 680, 580]], "light"),
      shape([[220, 710, 960, 710, 980, 780, 940, 850, 240, 850, 206, 790]], "light", { w: 16 }), stroke([[240, 786, 600, 794, 960, 782]], "soft", 24),
      stroke([[566, 180, 440, 200], [576, 270, 450, 300], [620, 360, 490, 400], [690, 440, 560, 500]], "light", 30), shape([oval(360, 250, 76, 76, 10)], "soft"), shape([[360, 196, 376, 234, 416, 238, 386, 264, 396, 304, 360, 282, 324, 304, 334, 264, 304, 238, 344, 234]], "light", { sharp: true, line: undefined }),
    ],
  },
  toldo: {
    label: "Toldo de loja", words: "loja vitrine comercio fachada mercado balcao", tall: 0.36, parts: [
      shape([[70, 20, 930, 20, 1000, 210, 0, 210]], "light", { sharp: true, w: 12 }),
      shape([[70, 20, 193, 20, 143, 210, 0, 210], [316, 20, 439, 20, 429, 210, 286, 210], [561, 20, 684, 20, 714, 210, 571, 210], [807, 20, 930, 20, 1000, 210, 857, 210]], "main", { sharp: true, w: 12 }),
      shape([[0, 210, 143, 210, 143, 290, 71, 345, 0, 290], [286, 210, 429, 210, 429, 290, 357, 345, 286, 290], [571, 210, 714, 210, 714, 290, 643, 345, 571, 290], [857, 210, 1000, 210, 1000, 290, 929, 345, 857, 290]], "main", { w: 12 }),
      shape([[143, 210, 286, 210, 286, 290, 214, 345, 143, 290], [429, 210, 571, 210, 571, 290, 500, 345, 429, 290], [714, 210, 857, 210, 857, 290, 786, 345, 714, 290]], "light", { w: 12 }),
    ],
  },
  carrinho: {
    label: "Carrinho de compras", words: "compra loja mercado promocao venda", tall: 0.96, parts: [
      stroke([[20, 90, 170, 90, 310, 640, 860, 640]], "ink", 46, { sharp: true }), shape([[206, 190, 970, 190, 870, 540, 290, 540]], "main", { sharp: true, w: 30 }),
      stroke([[400, 200, 430, 530], [590, 200, 590, 530], [780, 200, 750, 530], [250, 360, 915, 360]], "ink", 16), shape([oval(390, 820, 84, 84, 10), oval(780, 820, 84, 84, 10)], "ink"), shape([oval(390, 820, 34, 34, 7), oval(780, 820, 34, 34, 7)], "soft", { line: undefined }),
    ],
  },
  sacola: {
    label: "Sacola de compras", words: "compra loja presente bolsa promocao", tall: 1.24, parts: [
      stroke([[330, 400, 330, 190, 400, 70, 500, 40, 600, 70, 670, 190, 670, 400]], "ink", 40), shape([[110, 300, 890, 300, 960, 1200, 40, 1200]], "main", { sharp: true, w: 26 }), shape([[790, 300, 890, 300, 960, 1200, 830, 1200]], "soft", { sharp: true, w: 16 }),
      shape([oval(330, 400, 28, 28, 7), oval(670, 400, 28, 28, 7)], "ink"), stroke([[290, 720, 350, 850, 440, 890, 530, 850, 590, 720]], "ink", 44), stroke([[200, 400, 180, 640]], "light", 26),
    ],
  },
  etiqueta: {
    label: "Etiqueta de preço", words: "preco valor desconto promocao oferta produto", tall: 0.62, parts: [
      shape([[230, 30, 960, 30, 960, 590, 230, 590, 30, 310]], "ink", { w: 60, sharp: true }), shape([[240, 50, 940, 50, 940, 570, 240, 570, 54, 310]], "main", { sharp: true, line: "light", w: 18 }), shape([oval(210, 310, 42, 42, 9)], "ink"), stroke([[210, 310, 120, 200, 70, 90, 20, 60]], "ink", 16),
    ],
  },
  presente: {
    label: "Caixa de presente", words: "brinde surpresa laco natal aniversario", tall: 1.06, parts: [
      shape([[100, 430, 900, 430, 860, 1030, 140, 1030]], "main", { sharp: true, w: 24 }), shape([[420, 430, 580, 430, 575, 1030, 425, 1030]], "soft", { sharp: true, w: 14 }), shape([[50, 280, 950, 280, 950, 440, 50, 440]], "main", { sharp: true, w: 24 }), shape([[410, 280, 590, 280, 590, 440, 410, 440]], "soft", { sharp: true, w: 14 }),
      shape([[500, 280, 380, 90, 240, 40, 180, 130, 250, 250]], "soft", { w: 20 }), shape([[500, 280, 620, 90, 760, 40, 820, 130, 750, 250]], "soft", { w: 20 }), shape([oval(500, 262, 58, 50, 8)], "main", { w: 16 }),
    ],
  },
  caminhao: {
    label: "Caminhão de entrega", words: "frete entrega envio correio transporte loja", tall: 0.6, parts: [
      shape([[30, 60, 640, 60, 640, 460, 30, 460]], "main", { sharp: true, w: 24 }), shape([[640, 170, 820, 170, 960, 310, 960, 460, 640, 460]], "soft", { sharp: true, w: 24 }), shape([[700, 220, 800, 220, 880, 310, 700, 310]], "light", { sharp: true, w: 14 }),
      shape([oval(210, 480, 88, 88, 10), oval(790, 480, 88, 88, 10)], "ink"), shape([oval(210, 480, 36, 36, 8), oval(790, 480, 36, 36, 8)], "light", { line: undefined }), stroke([[120, 180, 480, 180], [120, 260, 380, 260]], "light", 30),
    ],
  },
  moeda: {
    label: "Moeda", words: "dinheiro cifrao economia desconto pagamento", tall: 1, parts: [
      shape([oval(530, 530, 440, 440, 16)], "ink", { w: 20 }), shape([oval(480, 480, 440, 440, 16)], "main", { w: 24 }), stroke([oval(480, 480, 340, 340, 16)], "ink", 14, { closed: true }),
      stroke([[620, 370, 560, 310, 460, 300, 370, 340, 360, 430, 450, 480, 540, 500, 610, 560, 590, 650, 490, 680, 390, 660, 340, 600], [480, 230, 480, 750]], "ink", 46),
    ],
  },
  porcento: {
    label: "Selo de desconto", words: "porcentagem promocao oferta liquidacao selo", tall: 1, parts: [
      shape([ring(500, 500, i => (i % 2 ? 390 : 480), 28)], "main", { w: 24, sharp: true }), stroke([[660, 300, 340, 700]], "ink", 60), shape([oval(350, 370, 82, 82, 10), oval(650, 630, 82, 82, 10)], "light", { w: 44 }),
    ],
  },
  bandeirola: {
    label: "Faixa dobrada", words: "fita banner destaque novidade mais", tall: 0.42, parts: [
      shape([[20, 190, 230, 170, 230, 390, 20, 410, 100, 300]], "soft", { sharp: true, w: 20 }), shape([[980, 190, 770, 170, 770, 390, 980, 410, 900, 300]], "soft", { sharp: true, w: 20 }), shape([[140, 60, 320, 34, 500, 26, 680, 34, 860, 60, 860, 290, 680, 266, 500, 258, 320, 266, 140, 290]], "main", { w: 22 }),
    ],
  },
  reacao: {
    label: "Balão com coração", words: "curtida notificacao comentario rede social amei", tall: 0.72, parts: [
      shape([[60, 60, 660, 130, 720, 330, 960, 440, 690, 450, 660, 660, 40, 500]], "light", { sharp: true, w: 40 }),
      shape([[350, 460, 240, 370, 190, 270, 250, 200, 340, 250, 430, 220, 500, 300, 460, 390]], "main", { w: 10 }),
    ],
  },
  faisca: {
    label: "Faísca", words: "brilho destaque estalo atencao tracos", tall: 1, parts: [stroke([[80, 200, 390, 330], [610, 360, 860, 160], [330, 620, 170, 900], [600, 640, 920, 760]], "ink", 48)],
  },
  vale: {
    label: "Cupom destacável", words: "cupom desconto vale ingresso codigo picote", tall: 0.52, parts: [
      shape([[30, 30, 970, 30, 970, 190, 930, 205, 915, 260, 930, 315, 970, 330, 970, 490, 30, 490, 30, 330, 70, 315, 85, 260, 70, 205, 30, 190]], "main", { sharp: true, w: 22 }), stroke([[700, 70, 700, 110], [700, 150, 700, 190], [700, 230, 700, 270], [700, 310, 700, 350], [700, 390, 700, 430]], "ink", 14), stroke([[880, 170, 780, 350]], "ink", 28), stroke([oval(790, 190, 24, 24, 8), oval(872, 330, 24, 24, 8)], "ink", 20, { closed: true }),
    ],
  },
  cao: {
    label: "Cachorro sentado", words: "cao pet mascote bicho colega caramelo", tall: 1.5, parts: [
      tube([690, 1330, 850, 1330, 950, 1220, 930, 1070], 62, "main", { taper: 40 }),
      shape([[410, 560, 350, 760, 300, 980, 262, 1220, 262, 1440, 738, 1440, 738, 1220, 700, 980, 650, 760, 590, 560]], "main"),
      ...both([230, 1440, 188, 1330, 214, 1190, 300, 1130, 372, 1200, 388, 1330, 372, 1440], l => shape([l], "main")),
      shape([[430, 760, 500, 730, 570, 760, 590, 900, 560, 1020, 500, 1060, 440, 1020, 410, 900]], "light", { line: undefined }),
      ...both([398, 930, 392, 1180, 388, 1440, 486, 1440, 490, 1180, 492, 1010], l => shape([l], "main")),
      ...both(oval(428, 1446, 80, 40, 10), l => shape([l], "light")),
      tube([382, 640, 440, 690, 500, 704, 560, 690, 618, 640], 62, "soft"), shape([oval(500, 760, 40, 44, 10)], "light"),
      shape([[322, 220, 372, 120, 500, 84, 628, 120, 678, 220, 668, 360, 616, 480, 570, 576, 500, 604, 430, 576, 384, 480, 332, 360]], "main"),
      shape([[500, 150, 536, 280, 590, 390, 600, 490, 560, 566, 500, 588, 440, 566, 400, 490, 410, 390, 464, 280]], "light", { line: undefined }),
      ...both([372, 118, 250, 90, 160, 200, 132, 400, 176, 500, 250, 470, 316, 330, 340, 220], l => shape([l], "ink")),
      ...both(oval(408, 300, 38, 40, 10), l => shape([l], "#FFFFFF", { w: 10 })), shape([oval(420, 304, 21, 25, 8), oval(604, 304, 21, 25, 8)], "ink", { line: undefined }),
      shape([[436, 420, 500, 404, 564, 420, 548, 470, 500, 492, 452, 470]], "ink", { line: undefined }), stroke([[470, 426, 500, 420]], "light", 12),
      stroke([[500, 490, 500, 524, 456, 544, 424, 520], [500, 524, 544, 544, 576, 520]], "ink", 12), shape([[474, 546, 500, 540, 528, 546, 530, 606, 500, 634, 472, 606]], "soft", { w: 10 }),
      stroke([[366, 236, 404, 216, 446, 226], [634, 236, 596, 216, 554, 226]], "ink", 13),
    ],
  },
  gato: {
    label: "Gato sentado", words: "pet mascote bicho colega felino", tall: 1.4, parts: [
      tube([700, 1290, 880, 1300, 950, 1160, 880, 1040, 920, 930], 70, "main", { taper: 30 }),
      shape([[420, 560, 330, 740, 280, 960, 250, 1200, 262, 1350, 738, 1350, 750, 1200, 720, 960, 670, 740, 580, 560]], "main"),
      ...both([402, 930, 398, 1140, 392, 1350, 488, 1350, 492, 1140, 492, 980], l => shape([l], "main")),
      ...both(oval(434, 1352, 74, 36, 10), l => shape([l], "light")),
      stroke([[270, 1060, 330, 1080], [262, 1140, 330, 1150], [730, 1060, 670, 1080], [738, 1140, 670, 1150]], "ink", 14),
      shape([[250, 60, 330, 120, 440, 190, 280, 330, 232, 200], [750, 60, 670, 120, 560, 190, 720, 330, 768, 200]], "main"),
      shape([[284, 130, 340, 176, 290, 250], [716, 130, 660, 176, 710, 250]], "soft", { line: undefined, sharp: true }),
      shape([[250, 330, 300, 200, 500, 156, 700, 200, 750, 330, 736, 460, 650, 566, 500, 606, 350, 566, 264, 460]], "main"),
      stroke([[440, 176, 450, 240], [500, 168, 500, 250], [560, 176, 550, 240]], "ink", 15),
      shape([[500, 420, 580, 430, 620, 500, 570, 560, 500, 578, 430, 560, 380, 500, 420, 430]], "light", { line: undefined }),
      ...both(oval(390, 366, 58, 50, 10), l => shape([l], "soft", { w: 10 })), shape([oval(400, 368, 16, 40, 8), oval(620, 368, 16, 40, 8)], "ink", { line: undefined }),
      ...both([322, 356, 340, 306, 390, 296, 440, 312, 462, 354, 390, 340], l => shape([l], "main", { w: 10 })),
      shape([[472, 440, 500, 434, 528, 440, 500, 470]], "ink", { line: undefined }), stroke([[500, 466, 500, 496, 466, 516, 436, 500], [500, 496, 534, 516, 564, 500]], "ink", 11),
      stroke([[370, 470, 190, 440], [370, 500, 196, 520], [630, 470, 810, 440], [630, 500, 804, 520]], "ink", 8),
      tube([392, 610, 450, 640, 500, 648, 550, 640, 608, 610], 50, "soft"), shape([oval(500, 694, 32, 34, 8)], "light"),
    ],
  },
  passarinho: {
    label: "Passarinho pousado", words: "ave pet mascote bicho colega calopsita", tall: 1.42, parts: [
      shape([[600, 1000, 700, 1180, 790, 1390, 640, 1380, 530, 1180, 500, 1010]], "ink"),
      stroke([[430, 1080, 420, 1200, 360, 1220], [420, 1200, 470, 1226], [540, 1080, 536, 1200, 480, 1226], [536, 1200, 590, 1220]], "soft", 24),
      shape([[250, 330, 320, 180, 470, 130, 620, 200, 680, 360, 760, 620, 760, 880, 640, 1070, 460, 1110, 300, 1030, 210, 840, 220, 600]], "main"),
      shape([[330, 640, 420, 560, 520, 640, 540, 840, 470, 1010, 370, 1000, 290, 860]], "light", { line: undefined }),
      shape([[620, 560, 740, 680, 800, 900, 770, 1090, 660, 980, 570, 820, 560, 660]], "soft"), stroke([[640, 700, 700, 860, 740, 980]], "ink", 11),
      shape([[420, 160, 380, 20, 470, 80, 500, 0, 560, 90, 640, 50, 600, 190, 510, 150]], "soft"),
      shape([oval(400, 350, 74, 78, 10)], "#FFFFFF", { w: 10 }), shape([oval(384, 356, 36, 40, 8)], "ink", { line: undefined }), shape([oval(374, 342, 11, 11, 6)], "#FFFFFF", { line: undefined }),
      shape([[264, 392, 180, 400, 120, 470, 190, 500, 280, 490, 316, 440]], "soft"), stroke([[150, 456, 230, 450, 300, 440]], "ink", 9),
    ],
  },
  "mao-lapis": { label: "Mão com lápis", words: "escrever desenhar rascunho escrita criar", tall: 1.5, parts: pencilHand() },
  aceno: { label: "Mão acenando", words: "oi tchau ola palma mao aberta", tall: 1.5, parts: openHand() },
  clipe: { label: "Clipe de papel", words: "prender papel anexo escritorio", tall: 2.3, parts: [stroke([[300, 620, 300, 1750, 380, 1960, 560, 1960, 640, 1750, 640, 430, 540, 200, 330, 180, 190, 380, 190, 1840, 330, 2150, 620, 2160, 780, 1880, 780, 640]], "main", 84, { tube: { edge: 26 } })] },
  caneca: {
    label: "Caneca de café", words: "cafe cha xicara pausa manha", tall: 1.1, parts: [
      stroke([[360, 40, 320, 130, 380, 210, 340, 290], [540, 20, 500, 120, 560, 200, 520, 290]], "soft", 30, { tube: { edge: 10 } }),
      stroke([[720, 520, 900, 500, 940, 660, 860, 800, 700, 820]], "main", 74, { tube: { edge: 13 } }),
      shape([[130, 400, 142, 620, 172, 840, 246, 1010, 360, 1070, 540, 1070, 654, 1010, 728, 840, 758, 620, 770, 400]], "main"),
      shape([oval(450, 400, 320, 72, 14)], "ink"), stroke([[230, 560, 250, 760]], "light", 26),
    ],
  },
  mancha: { label: "Mancha macia", words: "forma organica fundo bolha abstrato", tall: 0.94, parts: [shape([[60, 420, 150, 170, 390, 50, 640, 90, 860, 40, 975, 250, 910, 470, 960, 700, 780, 900, 520, 850, 290, 910, 110, 720]], "main", { line: undefined })] },
  garrancho: { label: "Garrancho", words: "rabisco raiva confusao risco", tall: 0.7, parts: [stroke([[20, 540, 170, 90, 200, 600, 360, 120, 380, 640, 530, 80, 560, 620, 720, 140, 730, 560, 900, 60, 880, 480, 985, 250]], "main", 13, { tip: "caneta" })] },
} satisfies Record<string, Illo>;

export type IlloId = keyof typeof I;
export const ILLOS: Record<IlloId, Illo> = I;
export const ILLO_IDS = Object.keys(I) as IlloId[];

let seq = 0;
const newId = (p: string) => `${p}_${Date.now().toString(36)}${(seq = (seq + 1) % 1e6).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export type IlloLook = {
  colors?: Partial<IlloColors>; rotation?: number; flipX?: boolean; flipY?: boolean; role?: CanvasPathEl["role"];
  /** Espessura do contorno, em vezes a do desenho. */ bold?: number;
  /** Só estas partes, pela ordem do desenho. */ only?: readonly number[];
  groupId?: string;
};
export const ILLO_COLORS: IlloColors = { main: "accent", soft: "accentSoft", ink: "#171310", light: "#FFFFFF" };

/** A ilustração na largura pedida, já em partes com a caixa certa e o mesmo grupo. O giro já vai nos pontos. */
export function illo(id: IlloId, box: Omit<Frame, "h">, look: IlloLook = {}): CanvasPathEl[] {
  return drawParts(ILLOS[id], box, look);
}
/** Desenha qualquer lista de partes na caixa, com o mesmo grupo. */
export function drawParts({ tall, parts }: Pick<Illo, "tall" | "parts">, box: Omit<Frame, "h">, look: IlloLook = {}): CanvasPathEl[] {
  const tint = (t: Tint): CanvasColor => (t.startsWith("#") ? (t as CanvasColor) : c[t as keyof IlloColors]);
  const c = { ...ILLO_COLORS, ...look.colors }, k = box.w / 1000, bold = look.bold ?? 1;
  const a = ((look.rotation ?? 0) * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a), mx = 500, my = (tall * 1000) / 2;
  const groupId = look.groupId ?? newId("g");
  const place = (line: Line): StrokePoint[] => Array.from({ length: line.length / 2 }, (_, i) => {
    const x = (line[i * 2]! - mx) * (look.flipX ? -1 : 1), y = (line[i * 2 + 1]! - my) * (look.flipY ? -1 : 1);
    return { x: box.x + (mx + x * cos - y * sin) * k, y: box.y + (my + x * sin + y * cos) * k };
  });
  return parts.flatMap((part, n): CanvasPathEl[] => {
    if (look.only && !look.only.includes(n)) return [];
    const strokes = part.s.map(place), all = strokes.flat(), join = { ...(part.closed ? { closed: true } : {}), ...(part.sharp ? { sharp: true } : {}) };
    const width = part.line ? Math.max(1, (part.w ?? E) * k * (part.fill ? bold : 1)) : 0, edge = (part.tube?.edge ?? 0) * k * bold;
    const pad = width / 2 + edge + 2;
    const x = Math.min(...all.map(p => p.x)) - pad, y = Math.min(...all.map(p => p.y)) - pad;
    const w = Math.max(16, Math.max(...all.map(p => p.x)) + pad - x), h = Math.max(16, Math.max(...all.map(p => p.y)) + pad - y);
    return [{
      id: newId("i"), type: "path", role: look.role ?? "decor", groupId, x, y, w, h, rotation: 0,
      d: strokesD(strokes.map(s => s.map(p => ({ x: ((p.x - x) / w) * 1000, y: ((p.y - y) / h) * 1000 }))), join), ...join,
      color: tint(part.line ?? "ink"), strokeWidth: Math.round(width * 10) / 10,
      ...(part.fill ? { fill: tint(part.fill) } : {}),
      ...(part.tube ? { ...(edge ? { edge: { color: c.ink, width: Math.round(edge * 10) / 10 } } : {}), ...(part.tube.taper ? { taper: part.tube.taper } : {}), ...(part.tube.dash ? { dash: tint(part.tube.dash) } : {}), ...(part.tube.butt ? { butt: true } : {}) } : {}),
      ...(part.tip ? { tip: part.tip } : {}), ...(part.shade ? { shade: part.shade } : {}), ...(part.opacity ? { opacity: part.opacity } : {}),
    }];
  });
}
/** Um elemento só é grupo quando há mais de uma parte. */
export function illoElements(id: IlloId, box: Omit<Frame, "h">, look: IlloLook = {}): CanvasElement[] {
  const made = illo(id, box, look);
  return made.length > 1 ? made : made.map(el => { const { groupId: _group, ...rest } = el; return rest; });
}
