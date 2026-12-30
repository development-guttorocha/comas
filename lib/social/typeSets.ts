import type { CanvasElement, CanvasFont, StyleFamily } from "./canvas";
import { registerFontMeasure, type FontMeasure } from "./fontMetrics";
import { hasOutline, posterFont } from "./warp";
import { cleanFamily, formatStyles, nearestWeight, parseStyles, webFontWeights } from "./webFonts";

/**
 * Combinações de fontes para o post inteiro: cada uma troca as fontes da casa por famílias do
 * Google Fonts da mesma função (sem serifa, serifa, cursiva…). `scale` compensa a largura média de
 * cada família em relação à fonte da casa, para o texto continuar cabendo na mesma caixa.
 */
type SetFont = { family: string; styles: string; scale: number; italic?: boolean };
/** Uma linha da manchete: `sticker` põe contorno e sombra na letra. */
export type LineVoice = { font: CanvasFont; weight: number; boost?: number; upper?: boolean; sticker?: boolean };
/** Papéis da manchete: a letra principal, a de contraste e a de destaque (cursiva ou itálico). */
export type LineVoices = { main: LineVoice; alt: LineVoice; accent: LineVoice };
export type TypeSet = { id: string; label: string; hint: string; fonts: Partial<Record<CanvasFont, SetFont>>; voices?: LineVoices; /** Letra do nome da revista na capa. */ mast?: LineVoice };

const INTER: SetFont = { family: "Inter Tight", styles: "300,400,500,600,700,800", scale: 1.04 };
const HOST: SetFont = { family: "Host Grotesk", styles: "300,400,500,600,700", scale: 0.93 };
const FAMI: SetFont = { family: "Familjen Grotesk", styles: "400,500,600,700", scale: 1.01 };
const FIGT: SetFont = { family: "Figtree", styles: "300,400,500,600,700,800", scale: 1 };
const JOST: SetFont = { family: "Jost", styles: "300,400,500,600,700", scale: 1.04 };

export const TYPE_SETS: readonly TypeSet[] = [
  {
    id: "neo", label: "Neo", hint: "Sem serifa justa com pincel retrô",
    fonts: { sans: INTER, script: { family: "Yellowtail", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
  },
  {
    id: "vogue", label: "Revista", hint: "Serifa fina com caligrafia",
    fonts: { sans: INTER, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 }, script: { family: "Pinyon Script", styles: "400", scale: 0.84 }, display: { family: "Gloock", styles: "400", scale: 1.16 } },
  },
  {
    id: "autoral", label: "Autoral", hint: "Serifa macia com letra de caneta",
    fonts: { serif: { family: "Young Serif", styles: "400", scale: 0.94 }, sans: INTER, script: { family: "Reenie Beanie", styles: "400", scale: 1.12 }, hand: { family: "Reenie Beanie", styles: "400", scale: 1.1 } },
  },
  {
    id: "retro", label: "Retrô", hint: "Serifa cheia com letreiro",
    fonts: { serif: { family: "Gloock", styles: "400", scale: 0.98 }, sans: { family: "Bricolage Grotesque", styles: "300,400,500,600,700,800", scale: 1.02 }, script: { family: "Lobster", styles: "400", scale: 0.86 } },
  },
  {
    id: "doce", label: "Doce", hint: "Letreiro arredondado e serifa macia",
    fonts: { serif: { family: "Young Serif", styles: "400", scale: 0.94 }, sans: { family: "Bricolage Grotesque", styles: "300,400,500,600,700,800", scale: 1.02 }, script: { family: "Shrikhand", styles: "400", scale: 0.68 } },
  },
  {
    id: "bordado", label: "Bordado", hint: "Letra de pixel com caligrafia solta",
    fonts: { serif: { family: "Jersey 10", styles: "400", scale: 1.3 }, sans: INTER, display: { family: "Jersey 10", styles: "400", scale: 1.5 }, script: { family: "Oooh Baby", styles: "400", scale: 0.96 } },
  },
  {
    id: "forte", label: "Forte", hint: "Bloco pesado com pincel",
    fonts: { sans: { family: "Bricolage Grotesque", styles: "300,400,500,600,700,800", scale: 1.02 }, serif: { family: "Shrikhand", styles: "400", scale: 0.86 }, script: { family: "Yellowtail", styles: "400", scale: 1.02 } },
  },
  {
    id: "costura", label: "Ateliê", hint: "Letreiro cheio com sem serifa redonda",
    fonts: { sans: { family: "Fredoka", styles: "300,400,500,600,700", scale: 1.04 }, script: { family: "Leckerli One", styles: "400", scale: 0.86 }, serif: { family: "Young Serif", styles: "400", scale: 0.94 }, display: { family: "Fredoka", styles: "300,400,500,600,700", scale: 1.16 } },
  },
  {
    id: "setenta", label: "Anos 70", hint: "Letra gorda arredondada",
    fonts: { display: { family: "Caprasimo", styles: "400", scale: 1.1 }, script: { family: "Shrikhand", styles: "400", scale: 0.68 }, sans: { family: "Figtree", styles: "300,400,500,600,700,800", scale: 1 }, serif: { family: "Caprasimo", styles: "400", scale: 0.92 } },
  },
  {
    id: "diario", label: "Diário", hint: "Serifa estreita, sem serifa pesada e letra de caderno",
    fonts: { serif: { family: "Libre Caslon Condensed", styles: "400,500,600,700", scale: 1.06 }, sans: INTER, script: { family: "La Belle Aurore", styles: "400", scale: 0.83 } },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "sans", weight: 800 }, accent: { font: "script", weight: 400, boost: 1.1 } },
  },
  {
    id: "gestao", label: "Gestão", hint: "Sem serifa justa com letra de caneta",
    fonts: { serif: { family: "Libre Caslon Condensed", styles: "400,500,600,700", scale: 1.06 }, sans: INTER, script: { family: "Nothing You Could Do", styles: "400", scale: 0.67 } },
    voices: { main: { font: "sans", weight: 800 }, alt: { font: "sans", weight: 400 }, accent: { font: "script", weight: 400, boost: 0.95 } },
  },
  {
    id: "vinil", label: "Vinil", hint: "Serifa firme com pincel de capa de disco",
    fonts: { serif: { family: "Gupter", styles: "400,500,700", scale: 1 }, sans: INTER, script: { family: "Yellowtail", styles: "400", scale: 1 } },
    voices: { main: { font: "serif", weight: 700 }, alt: { font: "serif", weight: 700 }, accent: { font: "script", weight: 400, boost: 1.15, sticker: true } },
  },
  {
    id: "clinica", label: "Clínica", hint: "Serifa alta e fina com o itálico da mesma família",
    fonts: { serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 }, sans: INTER, script: { family: "Instrument Serif", styles: "400,400i", scale: 0.93, italic: true } },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "sans", weight: 300, boost: 0.62 }, accent: { font: "script", weight: 400, boost: 1 } },
  },
  {
    id: "ponto", label: "Ponto", hint: "Letra de ponto com itálico de livro antigo",
    fonts: { serif: { family: "Handjet", styles: "300,400,500,600,700", scale: 1.2 }, sans: INTER, script: { family: "IM Fell DW Pica", styles: "400,400i", scale: 0.94, italic: true } },
    voices: { main: { font: "serif", weight: 500, upper: true }, alt: { font: "sans", weight: 800 }, accent: { font: "script", weight: 400, boost: 1.3 } },
  },
  {
    id: "romance", label: "Romance", hint: "Serifa estreita de alto contraste com caligrafia",
    fonts: { serif: { family: "Imbue", styles: "300,400,500,600,700", scale: 1.33 }, sans: INTER, script: { family: "Mea Culpa", styles: "400", scale: 1.27 } },
    voices: { main: { font: "serif", weight: 500 }, alt: { font: "serif", weight: 500 }, accent: { font: "script", weight: 400, boost: 1.2 } },
  },
  {
    id: "maquete", label: "Maquete", hint: "Grotesca de prancha com cursiva de linha",
    fonts: { serif: { ...HOST, scale: 0.84 }, sans: HOST, script: { family: "Sacramento", styles: "400", scale: 1.12 } },
    voices: { main: { font: "sans", weight: 700, upper: true }, alt: { font: "sans", weight: 300, upper: true }, accent: { font: "script", weight: 400, boost: 1.25 } },
  },
  {
    id: "cartorio", label: "Cartório", hint: "Serifa clássica com itálico de tipografia antiga",
    fonts: { serif: { family: "Playfair", styles: "400,500,600,700,400i", scale: 0.94 }, sans: INTER, script: { family: "IM Fell DW Pica", styles: "400,400i", scale: 0.94, italic: true } },
    voices: { main: { font: "serif", weight: 500 }, alt: { font: "serif", weight: 500 }, accent: { font: "script", weight: 400, boost: 1.05 } },
  },
  {
    id: "quadra", label: "Quadra", hint: "Condensada de placar com pincel rápido",
    fonts: { serif: { family: "Special Gothic Condensed One", styles: "400", scale: 1.22 }, sans: INTER, script: { family: "Mr Dafoe", styles: "400", scale: 0.94 } },
    voices: { main: { font: "serif", weight: 400, upper: true }, alt: { font: "serif", weight: 400, upper: true }, accent: { font: "script", weight: 400, boost: 0.95 } },
  },
  {
    id: "vitrine", label: "Vitrine", hint: "Serifa gorda de vitrine com cursiva fina",
    fonts: { serif: { family: "Bigshot One", styles: "400", scale: 0.93 }, sans: INTER, script: { family: "Meow Script", styles: "400", scale: 1.13 } },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "serif", weight: 400 }, accent: { font: "script", weight: 400, boost: 1.3 } },
  },
  {
    id: "feira", label: "Feira", hint: "Serifa com volteios e pincel leve",
    fonts: { serif: { family: "Elsie Swash Caps", styles: "400,900", scale: 0.91 }, sans: INTER, script: { family: "Vujahday Script", styles: "400", scale: 0.92 } },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "sans", weight: 800 }, accent: { font: "script", weight: 400, boost: 1.15 } },
  },
  {
    id: "passeio", label: "Passeio", hint: "Grotesca macia, serifa cheia e cursiva solta",
    fonts: { serif: { family: "DM Serif Display", styles: "400,400i", scale: 0.91 }, sans: FAMI, script: { family: "Caramel", styles: "400", scale: 1.31 } },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "sans", weight: 700 }, accent: { font: "script", weight: 400, boost: 1.45 } },
  },
  {
    id: "prelo", label: "Prelo", hint: "Condensada de jornal com itálico de leitura",
    fonts: { serif: { family: "League Gothic", styles: "400", scale: 1.5 }, sans: INTER, script: { family: "Newsreader", styles: "300,400,500,600,700,400i,500i", scale: 0.86, italic: true } },
    voices: { main: { font: "serif", weight: 400, upper: true }, alt: { font: "serif", weight: 400, upper: true }, accent: { font: "script", weight: 500 } },
  },
  {
    id: "linotipo", label: "Linotipo", hint: "Didone pesada com o itálico fino",
    fonts: { serif: { family: "Abril Fatface", styles: "400", scale: 0.94 }, sans: INTER, script: { family: "Bodoni Moda", styles: "400,500,600,700,400i,500i", scale: 0.84, italic: true } },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "serif", weight: 400 }, accent: { font: "script", weight: 500 } },
  },
  {
    id: "lambe", label: "Lambe", hint: "Egípcia de cartaz com condensada e itálico",
    fonts: { serif: { family: "Alfa Slab One", styles: "400", scale: 0.84 }, condensed: { family: "League Gothic", styles: "400", scale: 1.1 }, sans: INTER, script: { family: "Fraunces", styles: "300,400,500,600,700,400i,500i", scale: 0.84, italic: true } },
    voices: { main: { font: "serif", weight: 400, upper: true }, alt: { font: "condensed", weight: 400, upper: true }, accent: { font: "script", weight: 500 } },
  },
  {
    id: "estencil", label: "Estêncil", hint: "Estêncil condensado com itálico de livro didático",
    fonts: { serif: { family: "Big Shoulders Stencil", styles: "400,500,600,700,800,900", scale: 1.1 }, sans: HOST, script: { family: "Old Standard TT", styles: "400,700,400i", scale: 0.88, italic: true } },
    voices: { main: { font: "serif", weight: 800, upper: true }, alt: { font: "serif", weight: 800, upper: true }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "sanfona", label: "Sanfona", hint: "A mesma grotesca, larguíssima e apertada, com itálico fino",
    fonts: { serif: { family: "Special Gothic Expanded One", styles: "400", scale: 0.76 }, condensed: { family: "Special Gothic Condensed One", styles: "400", scale: 1 }, sans: INTER, script: { family: "Instrument Serif", styles: "400,400i", scale: 0.93, italic: true } },
    voices: { main: { font: "condensed", weight: 400, upper: true }, alt: { font: "serif", weight: 400 }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "letreiro", label: "Letreiro", hint: "Serifa larga de fachada com bloco pesado",
    fonts: { serif: { family: "Chonburi", styles: "400", scale: 0.86 }, condensed: { family: "Anton", styles: "400", scale: 0.95 }, sans: FAMI, script: { family: "Cormorant", styles: "400,500,600,700,500i,600i", scale: 1, italic: true } },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "condensed", weight: 400, upper: true }, accent: { font: "script", weight: 600 } },
  },
  {
    id: "capa", label: "Capa", hint: "Didone de revista de moda, reta e itálica",
    fonts: { serif: { family: "Bodoni Moda", styles: "400,500,600,700,800,400i,500i", scale: 0.94 }, sans: JOST, script: { family: "Bodoni Moda", styles: "400,500,600,700,800,400i,500i", scale: 0.84, italic: true } },
    voices: { main: { font: "serif", weight: 500 }, alt: { font: "serif", weight: 500 }, accent: { font: "script", weight: 500 } },
    mast: { font: "serif", weight: 800 },
  },
  {
    id: "gazeta", label: "Gazeta", hint: "Serifa de alto contraste com itálico da mesma família",
    fonts: { serif: { family: "Playfair Display", styles: "400,500,600,700,800,900,400i,500i", scale: 0.95 }, sans: INTER, script: { family: "Playfair Display", styles: "400,500,600,700,800,900,400i,500i", scale: 0.86, italic: true } },
    voices: { main: { font: "serif", weight: 700 }, alt: { font: "serif", weight: 700 }, accent: { font: "script", weight: 500 } },
    mast: { font: "serif", weight: 900 },
  },
  {
    id: "almanaque", label: "Almanaque", hint: "Serifa macia e encorpada com itálico solto",
    fonts: { serif: { family: "Fraunces", styles: "300,400,500,600,700,800,400i,500i", scale: 0.88 }, sans: HOST, script: { family: "Fraunces", styles: "300,400,500,600,700,800,400i,500i", scale: 0.84, italic: true } },
    voices: { main: { font: "serif", weight: 600 }, alt: { font: "serif", weight: 600 }, accent: { font: "script", weight: 500 } },
    mast: { font: "serif", weight: 800 },
  },
  {
    id: "tabloide", label: "Tabloide", hint: "Condensada pesada com itálico de livro",
    fonts: { serif: { family: "Big Shoulders Display", styles: "400,500,600,700,800,900", scale: 1.1 }, sans: INTER, script: { family: "Libre Caslon Text", styles: "400,700,400i", scale: 0.8, italic: true } },
    voices: { main: { font: "serif", weight: 900, upper: true }, alt: { font: "serif", weight: 900, upper: true }, accent: { font: "script", weight: 400 } },
    mast: { font: "serif", weight: 900 },
  },
  {
    id: "resenha", label: "Resenha", hint: "Serifa escura de resenha com itálico de leitura",
    fonts: { serif: { family: "Gloock", styles: "400", scale: 0.9 }, sans: FAMI, script: { family: "Gelasio", styles: "400,500,600,700,400i,500i", scale: 0.84, italic: true } },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "serif", weight: 400 }, accent: { font: "script", weight: 500 } },
    mast: { font: "serif", weight: 400 },
  },
  {
    id: "galeria", label: "Galeria", hint: "Grotesca firme com itálico fino",
    fonts: { serif: { family: "Familjen Grotesk", styles: "400,500,600,700", scale: 0.93 }, sans: HOST, script: { family: "Instrument Serif", styles: "400,400i", scale: 0.93, italic: true } },
    voices: { main: { font: "serif", weight: 700 }, alt: { font: "serif", weight: 700 }, accent: { font: "script", weight: 400 } },
    mast: { font: "serif", weight: 700 },
  },
  {
    id: "caneta", label: "Caneta", hint: "Pincel firme, caneta fina e letra corrida desenhadas à mão",
    fonts: { display: { family: "Caveat Brush", styles: "400", scale: 1.3 }, serif: { family: "Sue Ellen Francisco", styles: "400", scale: 1.1 }, sans: HOST, script: { family: "Covered By Your Grace", styles: "400", scale: 0.8 }, hand: { family: "Covered By Your Grace", styles: "400", scale: 0.92 } },
    voices: { main: { font: "display", weight: 400, upper: true }, alt: { font: "serif", weight: 400, upper: true }, accent: { font: "script", weight: 400, boost: 1.05 } },
  },
  {
    id: "pincel", label: "Pincel", hint: "Pincel grosso inclinado com letra de bilhete",
    fonts: { display: { family: "Knewave", styles: "400", scale: 0.98 }, serif: { family: "Just Me Again Down Here", styles: "400", scale: 1.5 }, sans: HOST, script: { family: "Mansalva", styles: "400", scale: 0.8 }, hand: { family: "Mansalva", styles: "400", scale: 0.86 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "serif", weight: 400, upper: true }, accent: { font: "script", weight: 400, boost: 0.95 } },
  },
  {
    id: "faixa", label: "Faixa", hint: "Condensada pesada de cartaz com bilhete à mão",
    fonts: { condensed: { family: "Sofia Sans Extra Condensed", styles: "400,500,600,700,800,900", scale: 1.12 }, sans: HOST, hand: { family: "Mansalva", styles: "400", scale: 0.86 } },
    voices: { main: { font: "condensed", weight: 900, upper: true }, alt: { font: "condensed", weight: 900, upper: true }, accent: { font: "condensed", weight: 900, upper: true } },
  },
  {
    id: "estopa", label: "Estopa", hint: "Letra de carimbo recortada com bilhete à mão",
    fonts: { condensed: { family: "Londrina Solid", styles: "300,400,900", scale: 0.94 }, sans: HOST, hand: { family: "Covered By Your Grace", styles: "400", scale: 0.92 } },
    voices: { main: { font: "condensed", weight: 900, upper: true }, alt: { font: "condensed", weight: 900, upper: true }, accent: { font: "condensed", weight: 900, upper: true } },
  },
  {
    id: "baixa", label: "Caixa baixa", hint: "Sem serifa preta, minúscula e bem junta",
    fonts: { sans: { family: "Schibsted Grotesk", styles: "400,500,600,700,800,900", scale: 0.95 } },
    voices: { main: { font: "sans", weight: 900 }, alt: { font: "sans", weight: 900 }, accent: { font: "sans", weight: 900 } },
  },
  {
    id: "legenda", label: "Legenda", hint: "Sem serifa larga de legenda, bem junta",
    fonts: { sans: { family: "Rethink Sans", styles: "400,500,600,700,800,400i", scale: 0.98 } },
    voices: { main: { font: "sans", weight: 800 }, alt: { font: "sans", weight: 800 }, accent: { font: "sans", weight: 800 } },
  },
  {
    id: "fiada", label: "Fiada", hint: "Grotesca apertada com uma serifa itálica no meio",
    fonts: { serif: { family: "Rethink Sans", styles: "400,500,600,700,800", scale: 1 }, sans: { family: "Rethink Sans", styles: "400,500,600,700,800", scale: 1 }, script: { family: "Instrument Serif", styles: "400,400i", scale: 1.16, italic: true } },
    voices: { main: { font: "serif", weight: 800 }, alt: { font: "script", weight: 400 }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "larga", label: "Larga e estreita", hint: "Uma linha larga, outra estreita e alta",
    fonts: { serif: { family: "Unbounded", styles: "400,500,600,700,800,900", scale: 0.84 }, sans: HOST, display: { family: "Antonio", styles: "400,500,600,700", scale: 1.12 } },
    voices: { main: { font: "serif", weight: 800, upper: true }, alt: { font: "display", weight: 700, upper: true }, accent: { font: "display", weight: 700, upper: true } },
  },
  {
    id: "janela", label: "Janela", hint: "Geométrica firme com uma linha de pixel",
    fonts: { serif: { family: "Sora", styles: "400,500,600,700,800", scale: 0.92 }, sans: { family: "Sora", styles: "400,500,600,700,800", scale: 0.94 }, display: { family: "Jersey 10", styles: "400", scale: 1.4 } },
    voices: { main: { font: "serif", weight: 800 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "fachada", label: "Fachada", hint: "Letra de placa com uma linha serifada",
    fonts: { serif: { family: "Bricolage Grotesque", styles: "400,500,600,700,800", scale: 1.04 }, sans: HOST, display: { family: "Young Serif", styles: "400", scale: 0.98 } },
    voices: { main: { font: "serif", weight: 800 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "encaixe", label: "Encaixe", hint: "Gorda e recortada, como letra de cartaz japonês",
    fonts: { serif: { family: "Dela Gothic One", styles: "400", scale: 0.86 }, sans: HOST },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "serif", weight: 400 }, accent: { font: "serif", weight: 400 } },
  },
  {
    id: "vigilia", label: "Vigília", hint: "Redonda e firme com um itálico no meio",
    fonts: { serif: { family: "Figtree", styles: "400,500,600,700,800,900", scale: 0.98 }, sans: { family: "Figtree", styles: "400,500,600,700,800,900", scale: 0.98 }, script: { family: "Newsreader", styles: "400,500,600,400i,500i", scale: 1.06, italic: true } },
    voices: { main: { font: "serif", weight: 800 }, alt: { font: "script", weight: 500 }, accent: { font: "script", weight: 500 } },
  },
  {
    id: "sussurro", label: "Sussurro", hint: "Itálico grande de alto contraste",
    fonts: { serif: { family: "Bodoni Moda", styles: "400,500,600,700,800,900,500i,600i", scale: 0.94, italic: true }, sans: INTER },
    voices: { main: { font: "serif", weight: 600 }, alt: { font: "serif", weight: 600 }, accent: { font: "serif", weight: 600 } },
  },
  {
    id: "soleira", label: "Soleira", hint: "Geométrica pesada e simpática, uma voz só",
    fonts: { serif: { family: "Gabarito", styles: "400,500,600,700,800,900", scale: 1 }, sans: HOST },
    voices: { main: { font: "serif", weight: 800 }, alt: { font: "serif", weight: 800 }, accent: { font: "serif", weight: 800 } },
  },
  {
    id: "degrau", label: "Degrau", hint: "Condensada pesada de cartaz, uma voz só",
    fonts: { serif: { family: "Big Shoulders Display", styles: "400,500,600,700,800,900", scale: 1.1 }, sans: INTER },
    voices: { main: { font: "serif", weight: 900, upper: true }, alt: { font: "serif", weight: 900, upper: true }, accent: { font: "serif", weight: 900, upper: true } },
  },
  {
    id: "marcador", label: "Marcador", hint: "Grotesca condensada e firme, uma voz só",
    fonts: { serif: { family: "Special Gothic Condensed One", styles: "400", scale: 1 }, sans: HOST },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "serif", weight: 400 }, accent: { font: "serif", weight: 400 } },
  },
  {
    id: "apostila", label: "Apostila", hint: "Serifa escura de livro, uma voz só",
    fonts: { serif: { family: "Gloock", styles: "400", scale: 0.9 }, sans: FAMI },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "serif", weight: 400 }, accent: { font: "serif", weight: 400 } },
  },
  {
    id: "conversa", label: "Conversa", hint: "Serifa fina com um itálico falado",
    fonts: { serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.1 }, sans: INTER, script: { family: "Instrument Serif", styles: "400,400i", scale: 0.93, italic: true } },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "serif", weight: 400 }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "fio", label: "Fio", hint: "Grotesca redonda e contínua, uma voz só",
    fonts: { serif: { family: "Rethink Sans", styles: "400,500,600,700,800", scale: 0.98 }, sans: HOST },
    voices: { main: { font: "serif", weight: 800 }, alt: { font: "serif", weight: 800 }, accent: { font: "serif", weight: 800 } },
  },
  {
    id: "confeito", label: "Confeito", hint: "Serifa de vitrine, cheia e macia",
    fonts: { serif: { family: "DM Serif Display", styles: "400,400i", scale: 0.91 }, sans: FAMI },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "serif", weight: 400 }, accent: { font: "serif", weight: 400 } },
  },
  {
    id: "rascunho", label: "Rascunho", hint: "Serifa macia de caderno, uma voz só",
    fonts: { serif: { family: "Fraunces", styles: "300,400,500,600,700,800,400i,500i", scale: 0.88 }, sans: HOST },
    voices: { main: { font: "serif", weight: 600 }, alt: { font: "serif", weight: 600 }, accent: { font: "serif", weight: 600 } },
  },
  {
    id: "faisca", label: "Faísca", hint: "Condensada alta de caixa de fósforo",
    fonts: { serif: { family: "League Gothic", styles: "400", scale: 1.5 }, sans: INTER },
    voices: { main: { font: "serif", weight: 400, upper: true }, alt: { font: "serif", weight: 400, upper: true }, accent: { font: "serif", weight: 400, upper: true } },
  },
  {
    id: "leitura", label: "Leitura", hint: "Serifa de alto contraste para ler de perto",
    fonts: { serif: { family: "Playfair Display", styles: "400,500,600,700,800,900,400i,500i", scale: 0.95 }, sans: INTER },
    voices: { main: { font: "serif", weight: 700 }, alt: { font: "serif", weight: 700 }, accent: { font: "serif", weight: 700 } },
  },
  {
    id: "obra", label: "Obra", hint: "Egípcia de bloco, pesada",
    fonts: { serif: { family: "Alfa Slab One", styles: "400", scale: 0.84 }, sans: INTER },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "serif", weight: 400 }, accent: { font: "serif", weight: 400 } },
  },
  {
    id: "abertura", label: "Abertura", hint: "Grotesca larga e segura",
    fonts: { serif: { family: "Special Gothic Expanded One", styles: "400", scale: 0.76 }, sans: INTER },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "serif", weight: 400 }, accent: { font: "serif", weight: 400 } },
  },
  {
    id: "entrelinha", label: "Entrelinha", hint: "Serifa fina que troca de reta para itálica, com laço",
    fonts: { serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 }, sans: INTER, script: { family: "Ephesis", styles: "400", scale: 1.1 } },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "serif", weight: 400 }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "parentese", label: "Parêntese", hint: "Serifa de moda com arabesco",
    fonts: { serif: { family: "Bodoni Moda", styles: "500,500i", scale: 0.94 }, sans: HOST, script: { family: "Mea Culpa", styles: "400", scale: 1.3 } },
    voices: { main: { font: "serif", weight: 500 }, alt: { font: "serif", weight: 500 }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "travessao", label: "Travessão", hint: "Serifa de livro com letra de pena",
    fonts: { serif: { family: "Playfair", styles: "500,500i", scale: 1.06 }, sans: FAMI, script: { family: "Vujahday Script", styles: "400", scale: 1.3 } },
    voices: { main: { font: "serif", weight: 500 }, alt: { font: "serif", weight: 500 }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "reticencia", label: "Reticência", hint: "Serifa macia com cursiva redonda",
    fonts: { serif: { family: "Fraunces", styles: "600,500i", scale: 0.9 }, sans: HOST, script: { family: "Meow Script", styles: "400", scale: 1.1 } },
    voices: { main: { font: "serif", weight: 600 }, alt: { font: "serif", weight: 600 }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "padaria", label: "Padaria", hint: "Bloco alto com cursiva macia",
    fonts: { sans: INTER, display: { family: "Anton", styles: "400", scale: 1 }, hand: { family: "Pacifico", styles: "400", scale: 0.86 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "hand", weight: 400 } },
  },
  {
    id: "calcada", label: "Calçada", hint: "Condensada firme com cursiva de placa",
    fonts: { sans: HOST, display: { family: "Sofia Sans Extra Condensed", styles: "900", scale: 1 }, hand: { family: "Kaushan Script", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 900 }, alt: { font: "display", weight: 900 }, accent: { font: "hand", weight: 400 } },
  },
  {
    id: "varanda", label: "Varanda", hint: "Condensada fina com cursiva redonda",
    fonts: { sans: FIGT, display: { family: "League Gothic", styles: "400", scale: 1 }, hand: { family: "Courgette", styles: "400", scale: 0.92 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "hand", weight: 400 } },
  },
  {
    id: "domingo_cedo", label: "Domingo cedo", hint: "Bloco com cursiva retrô",
    fonts: { sans: INTER, display: { family: "Barlow Condensed", styles: "800", scale: 1 }, hand: { family: "Yellowtail", styles: "400", scale: 1.1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 800 }, alt: { font: "display", weight: 800 }, accent: { font: "hand", weight: 400 } },
  },
  {
    id: "maresia", label: "Maresia", hint: "Bloco largo com cursiva de barco",
    fonts: { sans: JOST, display: { family: "Passion One", styles: "700", scale: 1 }, hand: { family: "Lobster", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 700 }, alt: { font: "display", weight: 700 }, accent: { font: "hand", weight: 400 } },
  },
  {
    id: "vitrola_pop", label: "Vitrola", hint: "Condensada pesada com cursiva gorda",
    fonts: { sans: HOST, display: { family: "Big Shoulders Display", styles: "900", scale: 1 }, hand: { family: "Leckerli One", styles: "400", scale: 0.92 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 900 }, alt: { font: "display", weight: 900 }, accent: { font: "hand", weight: 400 } },
  },
  {
    id: "banca", label: "Banca", hint: "Condensada de jornal com cursiva de letreiro",
    fonts: { sans: INTER, display: { family: "Special Gothic Condensed One", styles: "400", scale: 1 }, hand: { family: "Mr Dafoe", styles: "400", scale: 1.12 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "hand", weight: 400 } },
  },
  {
    id: "camarim", label: "Camarim", hint: "Bloco alto com cursiva macia de batom",
    fonts: { sans: FIGT, display: { family: "Smooch Sans", styles: "900", scale: 1 }, hand: { family: "Pacifico", styles: "400", scale: 0.86 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 900 }, alt: { font: "display", weight: 900 }, accent: { font: "hand", weight: 400 } },
  },
  {
    id: "megafone", label: "Megafone", hint: "Bloco condensado com letra de caneta",
    fonts: { sans: INTER, display: { family: "Anton", styles: "400", scale: 1 }, hand: { family: "Caveat Brush", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "hand", weight: 400 } },
  },
  {
    id: "giz_neon", label: "Letreiro", hint: "Bloco recortado com pincel aceso",
    fonts: { sans: HOST, display: { family: "Londrina Solid", styles: "100,300,400,900", scale: 1 }, hand: { family: "Caveat Brush", styles: "400", scale: 1.0 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "hand", weight: 400 } },
  },
  {
    id: "chiclete_voz", label: "Chiclete", hint: "Letra gorda e macia com caneta",
    fonts: { sans: FIGT, display: { family: "Modak", styles: "400", scale: 1 }, hand: { family: "Gochi Hand", styles: "400", scale: 1.05 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "hand", weight: 400 } },
  },
  {
    id: "vitrine_voz", label: "Desenho", hint: "Letra de desenho animado com sem serifa",
    fonts: { sans: INTER, display: { family: "Chango", styles: "400", scale: 1 }, hand: { family: "Covered By Your Grace", styles: "400", scale: 1.2 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "hand", weight: 400 } },
  },
  {
    id: "radio_voz", label: "Rádio", hint: "Bloco largo com marcador",
    fonts: { sans: HOST, display: { family: "Dela Gothic One", styles: "400", scale: 1 }, hand: { family: "Permanent Marker", styles: "400", scale: 0.9 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "hand", weight: 400 } },
  },
  {
    id: "recado_voz", label: "Recado", hint: "Bloco condensado com letra corrida de bilhete",
    fonts: { sans: JOST, display: { family: "Anton", styles: "400", scale: 1 }, hand: { family: "Mansalva", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "hand", weight: 400 } },
  },
  {
    id: "cursiva_voz", label: "Balão", hint: "Letra fofa com pincel solto",
    fonts: { sans: FIGT, display: { family: "Bagel Fat One", styles: "400", scale: 1 }, hand: { family: "Covered By Your Grace", styles: "400", scale: 1.2 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "hand", weight: 400 } },
  },
  {
    id: "muro_voz", label: "Muro", hint: "Letra de faixa com marcador grosso",
    fonts: { sans: HOST, display: { family: "Protest Strike", styles: "400", scale: 1 }, hand: { family: "Rock Salt", styles: "400", scale: 0.72 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "hand", weight: 400 } },
  },
  {
    id: "adesivo", label: "Adesivo", hint: "Serifa condensada bem junta com uma linha itálica",
    fonts: { serif: { family: "Libre Caslon Condensed", styles: "400,500,600,700", scale: 1.06 }, sans: FIGT, script: { family: "Instrument Serif", styles: "400,400i", scale: 1.16, italic: true } },
    voices: { main: { font: "serif", weight: 600 }, alt: { font: "serif", weight: 600 }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "vitrola", label: "Vitrola", hint: "Serifa cheia de capa com pincel de disco",
    fonts: { serif: { family: "Gloock", styles: "400", scale: 0.98 }, sans: HOST, script: { family: "Yellowtail", styles: "400", scale: 1 } },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "serif", weight: 400 }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "estica", label: "Estica", hint: "Serifa alta e estreita de moda",
    fonts: { serif: { family: "Imbue", styles: "400,500,600,700", scale: 1.24 }, sans: JOST, script: { family: "Instrument Serif", styles: "400,400i", scale: 1.16, italic: true } },
    voices: { main: { font: "serif", weight: 600 }, alt: { font: "serif", weight: 600 }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "brinde", label: "Brinde", hint: "Serifa preta de cartaz com itálico",
    fonts: { serif: { family: "Bigshot One", styles: "400", scale: 0.98 }, sans: FIGT, script: { family: "Playfair Display", styles: "500,500i", scale: 1, italic: true } },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "serif", weight: 400 }, accent: { font: "script", weight: 500 } },
  },
  {
    id: "carimbada", label: "Carimbada", hint: "Serifa de jornal, firme e estreita",
    fonts: { serif: { family: "Gupter", styles: "400,500,700", scale: 1.04 }, sans: INTER, script: { family: "Instrument Serif", styles: "400,400i", scale: 1.16, italic: true } },
    voices: { main: { font: "serif", weight: 700 }, alt: { font: "serif", weight: 700 }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "docinho", label: "Docinho", hint: "Serifa macia de vitrine com laço",
    fonts: { serif: { family: "DM Serif Display", styles: "400,400i", scale: 0.98 }, sans: JOST, script: { family: "Ephesis", styles: "400", scale: 1.1 } },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "serif", weight: 400 }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "manchete", label: "Manchete", hint: "Condensada preta de cartaz com recado à mão",
    fonts: { serif: { family: "Anton", styles: "400", scale: 1 }, sans: HOST, hand: { family: "Nothing You Could Do", styles: "400", scale: 0.9 } },
    voices: { main: { font: "serif", weight: 400, upper: true }, alt: { font: "serif", weight: 400, upper: true }, accent: { font: "serif", weight: 400, upper: true } },
  },
  {
    id: "gancho", label: "Gancho", hint: "Condensada firme de anúncio com caneta",
    fonts: { serif: { family: "Barlow Condensed", styles: "500,600,700,800", scale: 1.08 }, sans: INTER, hand: { family: "Covered By Your Grace", styles: "400", scale: 0.95 } },
    voices: { main: { font: "serif", weight: 800, upper: true }, alt: { font: "serif", weight: 800, upper: true }, accent: { font: "serif", weight: 800, upper: true } },
  },
  {
    id: "tecla", label: "Tecla", hint: "Letra de máquina de escrever com caneta",
    fonts: { serif: { family: "Special Elite", styles: "400", scale: 0.98 }, sans: HOST, hand: { family: "Nothing You Could Do", styles: "400", scale: 0.9 } },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "serif", weight: 400 }, accent: { font: "serif", weight: 400 } },
  },
  {
    id: "tubo", label: "Tubo", hint: "Condensada quadrada de tela antiga",
    fonts: { serif: { family: "Smooch Sans", styles: "500,600,700,800,900", scale: 1.2 }, sans: INTER, hand: { family: "Just Me Again Down Here", styles: "400", scale: 1.2 } },
    voices: { main: { font: "serif", weight: 900, upper: true }, alt: { font: "serif", weight: 900, upper: true }, accent: { font: "serif", weight: 900, upper: true } },
  },
  {
    id: "recreio", label: "Barbante", hint: "Gorda, estreita e bem-humorada, com caneta",
    fonts: { serif: { family: "Passion One", styles: "400,700", scale: 1.08 }, sans: HOST, hand: { family: "Covered By Your Grace", styles: "400", scale: 0.95 } },
    voices: { main: { font: "serif", weight: 700 }, alt: { font: "serif", weight: 700 }, accent: { font: "serif", weight: 700 } },
  },
  {
    id: "obrao", label: "Britadeira", hint: "Larga e muito pesada, com caneta",
    fonts: { serif: { family: "Bowlby One", styles: "400", scale: 0.8 }, sans: HOST, hand: { family: "Mansalva", styles: "400", scale: 0.86 } },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "serif", weight: 400 }, accent: { font: "serif", weight: 400 } },
  },
  {
    id: "ordem", label: "Recortada", hint: "Letra de cartaz cortada à mão, com sem serifa",
    fonts: { sans: HOST, display: { family: "Londrina Solid", styles: "100,300,400,900", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
  },
  {
    id: "passeata", label: "Passeata", hint: "Letra larga de faixa, com sem serifa",
    fonts: { sans: HOST, display: { family: "Protest Strike", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
  },
  {
    id: "mutirao", label: "Mutirão", hint: "Estêncil de muro, com sem serifa",
    fonts: { sans: HOST, display: { family: "Protest Guerrilla", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
  },
  {
    id: "lambelambe", label: "Lambe-lambe", hint: "Condensada pesada de cartaz de rua",
    fonts: { sans: HOST, display: { family: "Anton", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
  },
  {
    id: "barricada", label: "Barricada", hint: "Letra larga e muito pesada",
    fonts: { sans: HOST, display: { family: "Dela Gothic One", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
  },
  {
    id: "cordel", label: "Cordel gótico", hint: "Letra gótica de bico fino, com sem serifa",
    fonts: { sans: HOST, display: { family: "Pirata One", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
  },
  {
    id: "mei_sussurro", label: "Sussurro", hint: "Serifa condensada fina e geométrica redonda",
    fonts: { sans: FIGT, display: { family: "Poppins", styles: "700", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.12 }, script: { family: "Instrument Serif", styles: "400,400i", scale: 1.12 }, hand: { family: "Caveat", styles: "600", scale: 1.1 }, condensed: { family: "Oswald", styles: "500", scale: 1 } },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "display", weight: 700 }, accent: { font: "serif", weight: 400 } },
  },
  {
    id: "mei_folga", label: "Folga", hint: "Serifa macia e reta limpa",
    fonts: { sans: FIGT, display: { family: "Figtree", styles: "800", scale: 1 }, serif: { family: "Fraunces", styles: "300,300i", scale: 0.92 }, script: { family: "Fraunces", styles: "300,300i", scale: 0.92 }, hand: { family: "Caveat", styles: "600", scale: 1.1 }, condensed: { family: "Oswald", styles: "500", scale: 1 } },
    voices: { main: { font: "serif", weight: 300 }, alt: { font: "display", weight: 800 }, accent: { font: "serif", weight: 300 } },
  },
  {
    id: "mei_basta", label: "O bastante", hint: "Alto contraste clássico e reta larga",
    fonts: { sans: FIGT, display: { family: "Outfit", styles: "700", scale: 1 }, serif: { family: "Playfair Display", styles: "400,400i", scale: 0.92 }, script: { family: "Playfair Display", styles: "400,400i", scale: 0.92 }, hand: { family: "Caveat", styles: "600", scale: 1.1 }, condensed: { family: "Oswald", styles: "500", scale: 1 } },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "display", weight: 700 }, accent: { font: "serif", weight: 400 } },
  },
  {
    id: "mei_angulo", label: "Outro ângulo", hint: "Serifa estreita de livro e reta firme",
    fonts: { sans: FIGT, display: { family: "Plus Jakarta Sans", styles: "800", scale: 1 }, serif: { family: "Libre Caslon Condensed", styles: "400,400i", scale: 1.08 }, script: { family: "Libre Caslon Condensed", styles: "400,400i", scale: 1.08 }, hand: { family: "Caveat", styles: "600", scale: 1.1 }, condensed: { family: "Oswald", styles: "500", scale: 1 } },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "display", weight: 800 }, accent: { font: "serif", weight: 400 } },
  },
  {
    id: "mei_alicerce", label: "Alicerce", hint: "Serifa delicada e reta de placa",
    fonts: { sans: FIGT, display: { family: "Urbanist", styles: "800", scale: 1 }, serif: { family: "Cormorant Garamond", styles: "500,500i", scale: 1.12 }, script: { family: "Cormorant Garamond", styles: "500,500i", scale: 1.12 }, hand: { family: "Caveat", styles: "600", scale: 1.1 }, condensed: { family: "Oswald", styles: "500", scale: 1 } },
    voices: { main: { font: "serif", weight: 500 }, alt: { font: "display", weight: 800 }, accent: { font: "serif", weight: 500 } },
  },
  {
    id: "mei_umso", label: "Um só", hint: "Fio e curva de moda, com reta moderna",
    fonts: { sans: FIGT, display: { family: "Red Hat Display", styles: "800", scale: 1 }, serif: { family: "Bodoni Moda", styles: "400,400i", scale: 0.94 }, script: { family: "Bodoni Moda", styles: "400,400i", scale: 0.94 }, hand: { family: "Caveat", styles: "600", scale: 1.1 }, condensed: { family: "Oswald", styles: "500", scale: 1 } },
    voices: { main: { font: "serif", weight: 400 }, alt: { font: "display", weight: 800 }, accent: { font: "serif", weight: 400 } },
  },
  {
    id: "mei_demora", label: "Demora", hint: "Serifa de imprensa antiga e reta bem redonda",
    fonts: { sans: FIGT, display: { family: "Nunito", styles: "900", scale: 1 }, serif: { family: "Ibarra Real Nova", styles: "500,500i", scale: 1.04 }, script: { family: "Ibarra Real Nova", styles: "500,500i", scale: 1.04 }, hand: { family: "Caveat", styles: "600", scale: 1.1 }, condensed: { family: "Oswald", styles: "500", scale: 1 } },
    voices: { main: { font: "serif", weight: 500 }, alt: { font: "display", weight: 900 }, accent: { font: "serif", weight: 500 } },
  },
  {
    id: "mei_limpo", label: "Limpo", hint: "Serifa de jornal fina e reta compacta",
    fonts: { sans: FIGT, display: { family: "Gabarito", styles: "800", scale: 1 }, serif: { family: "Newsreader", styles: "300,300i", scale: 1 }, script: { family: "Newsreader", styles: "300,300i", scale: 1 }, hand: { family: "Caveat", styles: "600", scale: 1.1 }, condensed: { family: "Oswald", styles: "500", scale: 1 } },
    voices: { main: { font: "serif", weight: 300 }, alt: { font: "display", weight: 800 }, accent: { font: "serif", weight: 300 } },
  },
  {
    id: "mus_acervo", label: "Sala principal", hint: "Reta e pesada, com cursiva de assinatura",
    fonts: { sans: FIGT, display: { family: "Archivo Black", styles: "400", scale: 1 }, condensed: { family: "League Gothic", styles: "400", scale: 1 }, script: { family: "Mr Dafoe", styles: "400", scale: 1 }, hand: { family: "Mr Dafoe", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "condensed", weight: 400 }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "mus_redoma", label: "Vitrine", hint: "Alto contraste de moda, com cursiva fina",
    fonts: { sans: FIGT, display: { family: "Bodoni Moda", styles: "800", scale: 1 }, condensed: { family: "Oswald", styles: "500", scale: 1 }, script: { family: "Herr Von Muellerhoff", styles: "400", scale: 1.35 }, hand: { family: "Herr Von Muellerhoff", styles: "400", scale: 1.35 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 800 }, alt: { font: "condensed", weight: 500 }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "mus_emenda", label: "Restauro", hint: "Serifa cheia, com cursiva de pena",
    fonts: { sans: FIGT, display: { family: "Rozha One", styles: "400", scale: 1 }, condensed: { family: "League Gothic", styles: "400", scale: 1 }, script: { family: "Mrs Sheppards", styles: "400", scale: 1.05 }, hand: { family: "Mrs Sheppards", styles: "400", scale: 1.05 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "condensed", weight: 400 }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "mus_vago", label: "Sala vazia", hint: "Estreita e alta de cartaz",
    fonts: { sans: FIGT, display: { family: "Big Shoulders Display", styles: "900", scale: 1 }, condensed: { family: "Oswald", styles: "500", scale: 1 }, script: { family: "Yellowtail", styles: "400", scale: 1 }, hand: { family: "Yellowtail", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 900 }, alt: { font: "condensed", weight: 500 }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "mus_visita", label: "Audioguia", hint: "Compacta e simpática",
    fonts: { sans: FIGT, display: { family: "Darker Grotesque", styles: "900", scale: 1 }, condensed: { family: "Oswald", styles: "500", scale: 1 }, script: { family: "Meow Script", styles: "400", scale: 1.1 }, hand: { family: "Meow Script", styles: "400", scale: 1.1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 900 }, alt: { font: "condensed", weight: 500 }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "mus_rascunho", label: "Estudo", hint: "Egípcia de cartaz antigo, com letra à mão",
    fonts: { sans: FIGT, display: { family: "Ultra", styles: "400", scale: 1 }, condensed: { family: "League Gothic", styles: "400", scale: 1 }, script: { family: "Nothing You Could Do", styles: "400", scale: 0.9 }, hand: { family: "Nothing You Could Do", styles: "400", scale: 0.9 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "condensed", weight: 400 }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "mus_detalhe", label: "Miniatura", hint: "Serifa elegante, com cursiva solta",
    fonts: { sans: FIGT, display: { family: "Playfair Display", styles: "900", scale: 1 }, condensed: { family: "League Gothic", styles: "400", scale: 1 }, script: { family: "Licorice", styles: "400", scale: 1.25 }, hand: { family: "Licorice", styles: "400", scale: 1.25 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 900 }, alt: { font: "condensed", weight: 400 }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "mus_calma", label: "Banco da sala", hint: "Serifa quieta, com cursiva redonda",
    fonts: { sans: FIGT, display: { family: "Gloock", styles: "400", scale: 1 }, condensed: { family: "Oswald", styles: "500", scale: 1 }, script: { family: "Sacramento", styles: "400", scale: 1.2 }, hand: { family: "Sacramento", styles: "400", scale: 1.2 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "condensed", weight: 500 }, accent: { font: "script", weight: 400 } },
  },
  {
    id: "ach_sites", label: "Navegador", hint: "Larga e esperta, com texto limpo",
    fonts: { sans: FIGT, display: { family: "Syne", styles: "800", scale: 1 }, condensed: { family: "Syne", styles: "800", scale: 1 }, script: { family: "Permanent Marker", styles: "400", scale: 1 }, hand: { family: "Permanent Marker", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 800 }, alt: { font: "display", weight: 800 }, accent: { font: "display", weight: 800 } },
  },
  {
    id: "ach_salvos", label: "Prateleira", hint: "Larga e reta de letreiro",
    fonts: { sans: FIGT, display: { family: "Krona One", styles: "400", scale: 1 }, condensed: { family: "Krona One", styles: "400", scale: 1 }, script: { family: "Permanent Marker", styles: "400", scale: 1 }, hand: { family: "Permanent Marker", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "ach_indico", label: "Recado", hint: "Larga e redonda",
    fonts: { sans: FIGT, display: { family: "Unbounded", styles: "800", scale: 1 }, condensed: { family: "Unbounded", styles: "800", scale: 1 }, script: { family: "Permanent Marker", styles: "400", scale: 1 }, hand: { family: "Permanent Marker", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 800 }, alt: { font: "display", weight: 800 }, accent: { font: "display", weight: 800 } },
  },
  {
    id: "ach_menos", label: "Sofá", hint: "Espaçosa e grossa",
    fonts: { sans: FIGT, display: { family: "Lexend Mega", styles: "800", scale: 1 }, condensed: { family: "Lexend Mega", styles: "800", scale: 1 }, script: { family: "Permanent Marker", styles: "400", scale: 1 }, hand: { family: "Permanent Marker", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 800 }, alt: { font: "display", weight: 800 }, accent: { font: "display", weight: 800 } },
  },
  {
    id: "ach_ferramenta", label: "Canal", hint: "Quadrada de aparelho antigo",
    fonts: { sans: FIGT, display: { family: "Zen Dots", styles: "400", scale: 1 }, condensed: { family: "Zen Dots", styles: "400", scale: 1 }, script: { family: "Permanent Marker", styles: "400", scale: 1 }, hand: { family: "Permanent Marker", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "ach_antes", label: "Entrada", hint: "Expandida e pesada",
    fonts: { sans: FIGT, display: { family: "Encode Sans Expanded", styles: "900", scale: 1 }, condensed: { family: "Encode Sans Expanded", styles: "900", scale: 1 }, script: { family: "Permanent Marker", styles: "400", scale: 1 }, hand: { family: "Permanent Marker", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 900 }, alt: { font: "display", weight: 900 }, accent: { font: "display", weight: 900 } },
  },
  {
    id: "ach_degraca", label: "Bloco", hint: "De um tamanho só, em bloco",
    fonts: { sans: FIGT, display: { family: "Rubik Mono One", styles: "400", scale: 1 }, condensed: { family: "Rubik Mono One", styles: "400", scale: 1 }, script: { family: "Permanent Marker", styles: "400", scale: 1 }, hand: { family: "Permanent Marker", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "ach_costume", label: "Rega", hint: "Pesada de cartaz",
    fonts: { sans: FIGT, display: { family: "Dela Gothic One", styles: "400", scale: 1 }, condensed: { family: "Dela Gothic One", styles: "400", scale: 1 }, script: { family: "Permanent Marker", styles: "400", scale: 1 }, hand: { family: "Permanent Marker", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "tec_repete", label: "Refrão", hint: "Redonda e pesada com bilhete",
    fonts: { sans: FIGT, display: { family: "Gabarito", styles: "800", scale: 1 }, condensed: { family: "Gabarito", styles: "800", scale: 1 }, script: { family: "Gochi Hand", styles: "400", scale: 1 }, hand: { family: "Gochi Hand", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 800 }, alt: { font: "display", weight: 800 }, accent: { font: "display", weight: 800 } },
  },
  {
    id: "tec_igual", label: "Fila", hint: "Larga e reta com caneta",
    fonts: { sans: INTER, display: { family: "Unbounded", styles: "800", scale: 1 }, condensed: { family: "Unbounded", styles: "800", scale: 1 }, script: { family: "Covered By Your Grace", styles: "400", scale: 1 }, hand: { family: "Covered By Your Grace", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 800 }, alt: { font: "display", weight: 800 }, accent: { font: "display", weight: 800 } },
  },
  {
    id: "tec_mais", label: "Série", hint: "Curva firme com letra de caderno",
    fonts: { sans: HOST, display: { family: "Bricolage Grotesque", styles: "800", scale: 1 }, condensed: { family: "Bricolage Grotesque", styles: "800", scale: 1 }, script: { family: "Just Me Again Down Here", styles: "400", scale: 1 }, hand: { family: "Just Me Again Down Here", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 800 }, alt: { font: "display", weight: 800 }, accent: { font: "display", weight: 800 } },
  },
  {
    id: "tec_amanha", label: "Agenda", hint: "Geométrica com recado",
    fonts: { sans: JOST, display: { family: "Sora", styles: "800", scale: 1 }, condensed: { family: "Sora", styles: "800", scale: 1 }, script: { family: "Gochi Hand", styles: "400", scale: 1 }, hand: { family: "Gochi Hand", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 800 }, alt: { font: "display", weight: 800 }, accent: { font: "display", weight: 800 } },
  },
  {
    id: "tec_porque", label: "Pergunta", hint: "Bloco macio com pincel",
    fonts: { sans: FIGT, display: { family: "Dela Gothic One", styles: "400", scale: 1 }, condensed: { family: "Dela Gothic One", styles: "400", scale: 1 }, script: { family: "Mansalva", styles: "400", scale: 1 }, hand: { family: "Mansalva", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "tec_dia", label: "Risco na parede", hint: "Simples e preta com lápis",
    fonts: { sans: INTER, display: { family: "Inter Tight", styles: "300,400,500,600,700,800", scale: 1 }, condensed: { family: "Inter Tight", styles: "300,400,500,600,700,800", scale: 1 }, script: { family: "Covered By Your Grace", styles: "400", scale: 1 }, hand: { family: "Covered By Your Grace", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 800 }, alt: { font: "display", weight: 800 }, accent: { font: "display", weight: 800 } },
  },
  {
    id: "tec_denovo", label: "Tropeço", hint: "Gorda e torta com caneta",
    fonts: { sans: HOST, display: { family: "Bowlby One", styles: "400", scale: 1 }, condensed: { family: "Bowlby One", styles: "400", scale: 1 }, script: { family: "Permanent Marker", styles: "400", scale: 1 }, hand: { family: "Permanent Marker", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "tec_voltei", label: "Visita", hint: "Limpa e redonda com pincel",
    fonts: { sans: FIGT, display: { family: "Figtree", styles: "300,400,500,600,700,800", scale: 1 }, condensed: { family: "Figtree", styles: "300,400,500,600,700,800", scale: 1 }, script: { family: "Caveat Brush", styles: "400", scale: 1 }, hand: { family: "Caveat Brush", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 800 }, alt: { font: "display", weight: 800 }, accent: { font: "display", weight: 800 } },
  },
  {
    id: "nat_pavio", label: "Pavio", hint: "Serifa macia em massinha com bilhete",
    fonts: { sans: FIGT, display: { family: "Caprasimo", styles: "400", scale: 1 }, condensed: { family: "Bowlby One", styles: "400", scale: 1 }, script: { family: "Gochi Hand", styles: "400", scale: 1 }, hand: { family: "Gochi Hand", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "nat_ratoeira", label: "Armadilha", hint: "Letra de rancho com estêncil",
    fonts: { sans: INTER, display: { family: "Ranchers", styles: "400", scale: 1 }, condensed: { family: "Big Shoulders Stencil", styles: "800", scale: 1 }, script: { family: "Covered By Your Grace", styles: "400", scale: 1 }, hand: { family: "Covered By Your Grace", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "nat_castelo", label: "Baralho", hint: "Recortada e pesada com laje",
    fonts: { sans: HOST, display: { family: "Londrina Solid", styles: "900", scale: 1 }, condensed: { family: "Alfa Slab One", styles: "400", scale: 1 }, script: { family: "Just Me Again Down Here", styles: "400", scale: 1 }, hand: { family: "Just Me Again Down Here", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 900 }, alt: { font: "display", weight: 900 }, accent: { font: "display", weight: 900 } },
  },
  {
    id: "nat_gelo", label: "Cubo de gelo", hint: "Gorda e lisa com bloco largo",
    fonts: { sans: FIGT, display: { family: "Modak", styles: "400", scale: 1 }, condensed: { family: "Dela Gothic One", styles: "400", scale: 1 }, script: { family: "Mansalva", styles: "400", scale: 1 }, hand: { family: "Mansalva", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "nat_pirulito", label: "Doce", hint: "Massinha redonda com bloco",
    fonts: { sans: INTER, display: { family: "Rammetto One", styles: "400", scale: 1 }, condensed: { family: "Passion One", styles: "700", scale: 1 }, script: { family: "Gochi Hand", styles: "400", scale: 1 }, hand: { family: "Gochi Hand", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "nat_toco", label: "Toco de lápis", hint: "Bloco largo com sans curva",
    fonts: { sans: HOST, display: { family: "Dela Gothic One", styles: "400", scale: 1 }, condensed: { family: "Gabarito", styles: "800", scale: 1 }, script: { family: "Caveat Brush", styles: "400", scale: 1 }, hand: { family: "Caveat Brush", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "nat_ovo", label: "Casca", hint: "Desenho animado com sans curva",
    fonts: { sans: FIGT, display: { family: "Chango", styles: "400", scale: 1 }, condensed: { family: "Bricolage Grotesque", styles: "800", scale: 1 }, script: { family: "Covered By Your Grace", styles: "400", scale: 1 }, hand: { family: "Covered By Your Grace", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "nat_telefone", label: "Fora do gancho", hint: "Faixa firme com condensada",
    fonts: { sans: INTER, display: { family: "Protest Strike", styles: "400", scale: 1 }, condensed: { family: "Special Gothic Condensed One", styles: "400", scale: 1 }, script: { family: "Permanent Marker", styles: "400", scale: 1 }, hand: { family: "Permanent Marker", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "prz_oi", label: "Muito prazer", hint: "Letra larga e recado à mão",
    fonts: { sans: INTER, display: { family: "Special Gothic Expanded One", styles: "400", scale: 1 }, script: { family: "Covered By Your Grace", styles: "400", scale: 1 }, hand: { family: "Covered By Your Grace", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "prz_equipe", label: "Crachá", hint: "Bloco pesado com letra de caderno",
    fonts: { sans: FIGT, display: { family: "Dela Gothic One", styles: "400", scale: 1 }, script: { family: "Gochi Hand", styles: "400", scale: 1 }, hand: { family: "Gochi Hand", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "prz_dia", label: "Diário", hint: "Redonda e larga com caneta fina",
    fonts: { sans: HOST, display: { family: "Unbounded", styles: "800", scale: 1 }, script: { family: "Mansalva", styles: "400", scale: 1 }, hand: { family: "Mansalva", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 800 }, alt: { font: "display", weight: 800 }, accent: { font: "display", weight: 800 } },
  },
  {
    id: "prz_comeco", label: "Primeira página", hint: "Grotesca de personalidade com cursiva solta",
    fonts: { sans: FAMI, display: { family: "Bricolage Grotesque", styles: "800", scale: 1 }, script: { family: "Nothing You Could Do", styles: "400", scale: 1 }, hand: { family: "Nothing You Could Do", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 800 }, alt: { font: "display", weight: 800 }, accent: { font: "display", weight: 800 } },
  },
  {
    id: "prz_mitos", label: "Não é bem assim", hint: "Letra gorda com bilhete",
    fonts: { sans: INTER, display: { family: "Bowlby One", styles: "400", scale: 1 }, script: { family: "Just Me Again Down Here", styles: "400", scale: 1 }, hand: { family: "Just Me Again Down Here", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "prz_jogo", label: "Jogo rápido", hint: "Curva e firme com pincel",
    fonts: { sans: HOST, display: { family: "Gabarito", styles: "800", scale: 1 }, script: { family: "Caveat Brush", styles: "400", scale: 1 }, hand: { family: "Caveat Brush", styles: "400", scale: 1 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 800 }, alt: { font: "display", weight: 800 }, accent: { font: "display", weight: 800 } },
  },
  {
    id: "preco_liquida", label: "Liquidação", hint: "Letra de placa de feira com sans firme",
    fonts: { sans: INTER, display: { family: "Londrina Solid", styles: "900", scale: 1 }, hand: { family: "Pacifico", styles: "400", scale: 0.86 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 900 }, alt: { font: "display", weight: 900 }, accent: { font: "display", weight: 900 } },
  },
  {
    id: "preco_chegada", label: "Vitrine nova", hint: "Cartaz pesado e inclinado",
    fonts: { sans: FIGT, display: { family: "Protest Strike", styles: "400", scale: 1 }, hand: { family: "Pacifico", styles: "400", scale: 0.86 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "preco_combo", label: "Combo", hint: "Letra gorda e macia",
    fonts: { sans: HOST, display: { family: "Bagel Fat One", styles: "400", scale: 1 }, hand: { family: "Pacifico", styles: "400", scale: 0.86 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "preco_entrega", label: "Encarte", hint: "Condensada de encarte",
    fonts: { sans: INTER, display: { family: "Anton", styles: "400", scale: 1 }, hand: { family: "Pacifico", styles: "400", scale: 0.86 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "preco_ultimas", label: "Últimas peças", hint: "Bloco largo de aviso",
    fonts: { sans: FIGT, display: { family: "Dela Gothic One", styles: "400", scale: 1 }, hand: { family: "Pacifico", styles: "400", scale: 0.86 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "preco_cupom", label: "Cupom", hint: "Letra redonda de embalagem",
    fonts: { sans: JOST, display: { family: "Chango", styles: "400", scale: 1 }, hand: { family: "Pacifico", styles: "400", scale: 0.86 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "preco_valor", label: "Preço justo", hint: "Pincel firme de cartaz",
    fonts: { sans: HOST, display: { family: "Protest Guerrilla", styles: "400", scale: 1 }, hand: { family: "Pacifico", styles: "400", scale: 0.86 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
  {
    id: "preco_volte", label: "Volte sempre", hint: "Letra inflada de letreiro",
    fonts: { sans: JOST, display: { family: "Modak", styles: "400", scale: 1 }, hand: { family: "Pacifico", styles: "400", scale: 0.86 }, serif: { family: "Instrument Serif", styles: "400,400i", scale: 1.2 } },
    voices: { main: { font: "display", weight: 400 }, alt: { font: "display", weight: 400 }, accent: { font: "display", weight: 400 } },
  },
];

/** Combinação com que cada pacote foi desenhado, usada quando a pessoa não escolheu outra. */
export const FAMILY_TYPE_SET: Partial<Record<StyleFamily, string>> = { meia: "mei_sussurro", museu: "mus_acervo", achado: "ach_sites", tecla: "tec_repete", natureza: "nat_pavio", prazer: "prz_oi", preco: "preco_liquida", dia: "padaria", voz: "megafone", figura: "adesivo", metafora: "gancho", interf: "baixa", traco: "reticencia", entre: "entrelinha", ordem: "ordem", ideia: "degrau", costura: "costura", setenta: "setenta", ensaio: "gestao", tiragem: "prelo", revista: "capa", cena: "gestao", respiro: "gestao", letra: "caneta", rasgo: "faixa", mural: "baixa" };

/* ---------------------------------------------------------------- fontes da marca */

/** Uma fonte da marca: a família do Google Fonts, os estilos e as medidas tiradas no navegador. */
export type BrandFont = { family: string; styles: string; measure: FontMeasure };
export type BrandFonts = { title: BrandFont; body: BrandFont };

const BRAND_PREFIX = "marca:";
const MEASURE_KEYS = ["em", "asc", "desc", "cap", "x", "drop"] as const;
/** Limites de uma fonte de verdade; fora deles a medida falhou. */
const MEASURE_LIMITS: Record<(typeof MEASURE_KEYS)[number], [number, number]> = { em: [0.15, 1.1], asc: [0.5, 1.8], desc: [0.05, 0.9], cap: [0.4, 1.1], x: [0.25, 0.9], drop: [0.05, 0.6] };

/** Confere uma fonte vinda do navegador ou do banco; null quando não dá para usar. */
export function readBrandFont(raw: unknown): BrandFont | null {
  const v = (raw && typeof raw === "object" ? raw : {}) as { family?: unknown; styles?: unknown; measure?: Record<string, unknown> };
  const family = cleanFamily(v.family);
  if (!family || !v.measure || typeof v.measure !== "object") return null;
  const measure = {} as FontMeasure;
  for (const key of MEASURE_KEYS) {
    const n = Number(v.measure[key]);
    const [min, max] = MEASURE_LIMITS[key];
    if (!Number.isFinite(n) || n < min || n > max) return null;
    measure[key] = Math.round(n * 100) / 100;
  }
  return { family, styles: formatStyles(parseStyles(typeof v.styles === "string" ? v.styles : "400")), measure };
}

const packFont = (f: BrandFont) => `${f.family}~${f.styles}~${MEASURE_KEYS.map(k => Math.round(f.measure[k] * 100)).join(".")}`;
const unpackFont = (raw: string | undefined): BrandFont | null => {
  const [family, styles, nums] = (raw ?? "").split("~");
  const values = (nums ?? "").split(".").map(n => Number(n) / 100);
  return readBrandFont({ family, styles, measure: Object.fromEntries(MEASURE_KEYS.map((k, i) => [k, values[i]])) });
};

/** O id leva as fontes dentro dele: o post continua igual mesmo se a marca trocar de fonte depois. */
export const brandTypeSetId = (fonts: BrandFonts) => `${BRAND_PREFIX}${packFont(fonts.title)}|${packFont(fonts.body)}`;
export const isBrandTypeSet = (id: string | undefined) => Boolean(id?.startsWith(BRAND_PREFIX));

/** Largura média das fontes da casa em cada função, para a fonte da marca ocupar o mesmo espaço. */
const HOUSE_EM = { serif: 0.43, sans: 0.476, display: 0.56, condensed: 0.38, script: 0.38, mono: 0.6 } as const;
const brandCache = new Map<string, TypeSet>();

function brandTypeSet(id: string): TypeSet | undefined {
  const known = brandCache.get(id);
  if (known) return known;
  const [a, b] = id.slice(BRAND_PREFIX.length).split("|");
  const title = unpackFont(a);
  const body = unpackFont(b);
  if (!title || !body) return undefined;
  registerFontMeasure(body.family, body.measure);
  registerFontMeasure(title.family, title.measure);
  const slot = (f: BrandFont, role: keyof typeof HOUSE_EM): SetFont => ({
    family: f.family, styles: f.styles, scale: Math.min(1.4, Math.max(0.6, Math.round((HOUSE_EM[role] / f.measure.em) * 100) / 100)),
  });
  const strong: LineVoice = { font: "serif", weight: nearestWeight(webFontWeights(title.styles), 700) };
  const set: TypeSet = {
    id, label: "Fontes da marca", hint: `${title.family} e ${body.family}`,
    fonts: { serif: slot(title, "serif"), display: slot(title, "display"), condensed: slot(title, "condensed"), script: slot(title, "script"), sans: slot(body, "sans"), mono: slot(body, "mono") },
    voices: { main: strong, alt: strong, accent: strong },
    mast: strong,
  };
  if (brandCache.size > 60) brandCache.clear();
  brandCache.set(id, set);
  return set;
}

export const typeSetById = (id: string | undefined): TypeSet | undefined => (!id ? undefined : isBrandTypeSet(id) ? brandTypeSet(id) : TYPE_SETS.find(t => t.id === id));

/** Aplica a combinação aos textos montados pelo layout. Fonte escolhida pela pessoa não muda. */
export function applyTypeSet(elements: CanvasElement[], id: string | undefined): CanvasElement[] {
  const set = typeSetById(id);
  if (!set) return elements;
  return elements.map(el => {
    if (el.type !== "text" || el.fontPicked) return el;
    // Letra desenhada não usa fonte.
    if (el.sketch) return el;
    const f = set.fonts[el.font];
    // Letra deformada só sai nas fontes que têm contorno: outra fonte da combinação deixa a letra de cartaz como está.
    if (el.warp && f && !hasOutline(f.family)) return el.webFont ? el : { ...el, webFont: posterFont(undefined), webFontStyles: "400" };
    if (el.webFont && !(el.warp && set.id.startsWith(BRAND_PREFIX))) return el;
    if (!f) return el;
    const size = Math.round(el.size * f.scale);
    // Linha única de manchete: a letra menor continua centrada onde a original estava.
    const lh = el.lineHeight ?? 1.2;
    const oneLine = el.part !== undefined && el.variant === "plain" && el.h < el.size * lh * 1.5;
    return { ...el, webFont: f.family, webFontStyles: f.styles, size, ...(f.italic ? { italic: true } : {}), ...(oneLine ? { y: el.y + Math.round(((el.size - size) * lh) / 2) } : {}) };
  });
}
