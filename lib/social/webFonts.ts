/**
 * Fontes do Google Fonts escolhidas no editor do estúdio.
 *
 * Um texto guarda só o nome da família (`webFont`) e os estilos que ela tem (`webFontStyles`,
 * ex.: "400,400i,700"). O `font` do elemento continua valendo como reserva: é a fonte da casa
 * da mesma categoria, usada para medir o texto e enquanto a fonte do Google carrega.
 * Este arquivo não toca no DOM: o carregamento fica em `components/social/webFontLoader.ts`.
 */
import type { CanvasFont } from "./canvas";

export type WebFontCategory = "serif" | "sans-serif" | "display" | "handwriting" | "monospace";

export type WebFontEntry = {
  family: string;
  category: WebFontCategory;
  /** Pesos e itálicos disponíveis, ex.: "400,400i,700,700i". */
  styles: string;
};

export const WEB_FONT_CATEGORIES: Array<{ id: WebFontCategory | "all"; label: string }> = [
  { id: "all", label: "Todas" },
  { id: "serif", label: "Serifa" },
  { id: "sans-serif", label: "Sem serifa" },
  { id: "display", label: "Display" },
  { id: "handwriting", label: "Manuscrita" },
  { id: "monospace", label: "Mono" },
];

const FAMILY_RE = /^[A-Za-z0-9][A-Za-z0-9 ]{0,62}$/;

/** Nome de família aceito (letras, números e espaços), ou null. Evita injetar CSS ou URL. */
export function cleanFamily(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const family = raw.trim().replace(/\s+/g, " ");
  return FAMILY_RE.test(family) ? family : null;
}

export type ParsedStyles = { normal: number[]; italic: number[] };

/** "400,400i,700" -> { normal: [400, 700], italic: [400] }. Sem nada válido, assume 400 normal. */
export function parseStyles(styles: string | undefined): ParsedStyles {
  const normal = new Set<number>();
  const italic = new Set<number>();
  for (const part of (styles ?? "").split(",")) {
    const m = /^\s*(\d{3})(i?)\s*$/.exec(part);
    if (!m) continue;
    const w = Number(m[1]);
    if (w < 100 || w > 900 || w % 100) continue;
    (m[2] ? italic : normal).add(w);
  }
  if (!normal.size && !italic.size) normal.add(400);
  const sort = (s: Set<number>) => [...s].sort((a, b) => a - b);
  return { normal: sort(normal), italic: sort(italic) };
}

export function formatStyles(p: ParsedStyles): string {
  return [...p.normal.map(String), ...p.italic.map(w => `${w}i`)]
    .sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || a.length - b.length)
    .join(",");
}

/** Pesos que a família tem (normal ou itálico), para o seletor de peso do inspetor. */
export function webFontWeights(styles: string | undefined): number[] {
  const p = parseStyles(styles);
  return [...new Set([...p.normal, ...p.italic])].sort((a, b) => a - b);
}

/** O peso disponível mais próximo do pedido (empate fica com o mais pesado). */
export function nearestWeight(weights: number[], want: number): number {
  if (!weights.length) return 400;
  return weights.reduce((best, w) => {
    const d = Math.abs(w - want);
    const bd = Math.abs(best - want);
    return d < bd || (d === bd && w > best) ? w : best;
  }, weights[0]!);
}

/** Fonte da casa usada como reserva para cada categoria do Google Fonts. */
export function canvasFontFor(category: WebFontCategory | string | undefined): CanvasFont {
  switch (category) {
    case "serif":
      return "serif";
    case "display":
      return "display";
    case "handwriting":
      return "hand";
    case "monospace":
      return "mono";
    default:
      return "sans";
  }
}

/** `font-family` CSS: a fonte do Google primeiro, depois a pilha da fonte da casa. */
export function webFontStack(family: string, fallbackStack: string): string {
  return `'${family.replace(/'/g, "")}', ${fallbackStack}`;
}

/**
 * URL da folha CSS do Google Fonts (API css2) com todos os estilos da família.
 * `text` pede só os caracteres de um texto (prévia leve no seletor).
 */
export function googleFontsCssUrl(family: string, styles?: string, text?: string): string {
  const p = parseStyles(styles);
  const name = encodeURIComponent(family).replace(/%20/g, "+");
  let spec = name;
  const onlyRegular = !p.italic.length && p.normal.length === 1 && p.normal[0] === 400;
  if (!onlyRegular) {
    if (p.italic.length) {
      const tuples = [...p.normal.map(w => `0,${w}`), ...p.italic.map(w => `1,${w}`)];
      spec += `:ital,wght@${tuples.join(";")}`;
    } else {
      spec += `:wght@${p.normal.join(";")}`;
    }
  }
  const extra = text ? `&text=${encodeURIComponent(text)}` : "";
  return `https://fonts.googleapis.com/css2?family=${spec}&display=swap${extra}`;
}

/* ---------------------------------------------------------------- catálogo */

const CATEGORY_ALIASES: Record<string, WebFontCategory> = {
  serif: "serif",
  "sans-serif": "sans-serif",
  "sans serif": "sans-serif",
  display: "display",
  handwriting: "handwriting",
  monospace: "monospace",
};

function normCategory(raw: unknown): WebFontCategory {
  return CATEGORY_ALIASES[String(raw ?? "").trim().toLowerCase()] ?? "sans-serif";
}

/** Variante da API oficial ("regular", "italic", "700", "700italic") -> "400", "400i", "700", "700i". */
function apiVariantToStyle(v: string): string | null {
  if (v === "regular") return "400";
  if (v === "italic") return "400i";
  const m = /^(\d{3})(italic)?$/.exec(v);
  return m ? `${m[1]}${m[2] ? "i" : ""}` : null;
}

/**
 * Normaliza a resposta da API oficial (`www.googleapis.com/webfonts/v1/webfonts`, `items[]`) ou
 * do metadata público de fonts.google.com (`familyMetadataList[]`) para a lista do estúdio.
 * A ordem de entrada é mantida (as duas fontes já vêm por popularidade quando pedidas assim).
 */
export function normalizeCatalog(raw: unknown): WebFontEntry[] {
  const data = raw as {
    items?: Array<{ family?: unknown; category?: unknown; variants?: unknown }>;
    familyMetadataList?: Array<{ family?: unknown; category?: unknown; fonts?: unknown; popularity?: unknown }>;
  } | null;
  const out: WebFontEntry[] = [];
  const seen = new Set<string>();
  const push = (family: string | null, category: WebFontCategory, styles: string[]) => {
    if (!family || seen.has(family)) return;
    seen.add(family);
    out.push({ family, category, styles: formatStyles(parseStyles(styles.join(","))) });
  };
  if (Array.isArray(data?.items)) {
    for (const it of data.items) {
      const variants = Array.isArray(it.variants) ? it.variants.map(String) : [];
      push(cleanFamily(it.family), normCategory(it.category), variants.map(apiVariantToStyle).filter((s): s is string => !!s));
    }
  } else if (Array.isArray(data?.familyMetadataList)) {
    const list = [...data.familyMetadataList];
    if (list.every(f => typeof f.popularity === "number")) {
      list.sort((a, b) => (a.popularity as number) - (b.popularity as number));
    }
    for (const f of list) {
      const fonts = f.fonts && typeof f.fonts === "object" ? Object.keys(f.fonts as object) : [];
      push(cleanFamily(f.family), normCategory(f.category), fonts);
    }
  }
  return out;
}

const normalize = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Busca no catálogo: nomes que começam com o termo vêm antes dos que só o contêm. */
export function searchWebFonts(
  catalog: WebFontEntry[],
  query: string,
  category: WebFontCategory | "all" = "all",
  limit = 40,
): WebFontEntry[] {
  const q = normalize(query);
  const pool = category === "all" ? catalog : catalog.filter(f => f.category === category);
  if (!q) return pool.slice(0, limit);
  const starts: WebFontEntry[] = [];
  const contains: WebFontEntry[] = [];
  for (const f of pool) {
    const name = normalize(f.family);
    if (name.startsWith(q) || name.split(" ").some(w => w.startsWith(q))) starts.push(f);
    else if (name.replace(/ /g, "").includes(q.replace(/ /g, ""))) contains.push(f);
  }
  return [...starts, ...contains].slice(0, limit);
}

/**
 * Lista curta usada quando o catálogo completo do Google não responde.
 * Famílias populares em português, com os estilos que têm no Google Fonts.
 */
export const FALLBACK_WEB_FONTS: WebFontEntry[] = [
  { family: "Roboto", category: "sans-serif", styles: "100,100i,300,300i,400,400i,500,500i,700,700i,900,900i" },
  { family: "Open Sans", category: "sans-serif", styles: "300,300i,400,400i,500,500i,600,600i,700,700i,800,800i" },
  { family: "Montserrat", category: "sans-serif", styles: "100,100i,200,200i,300,300i,400,400i,500,500i,600,600i,700,700i,800,800i,900,900i" },
  { family: "Poppins", category: "sans-serif", styles: "100,100i,200,200i,300,300i,400,400i,500,500i,600,600i,700,700i,800,800i,900,900i" },
  { family: "Inter", category: "sans-serif", styles: "100,200,300,400,500,600,700,800,900" },
  { family: "Lato", category: "sans-serif", styles: "100,100i,300,300i,400,400i,700,700i,900,900i" },
  { family: "Raleway", category: "sans-serif", styles: "100,100i,200,200i,300,300i,400,400i,500,500i,600,600i,700,700i,800,800i,900,900i" },
  { family: "Nunito", category: "sans-serif", styles: "200,200i,300,300i,400,400i,500,500i,600,600i,700,700i,800,800i,900,900i" },
  { family: "Work Sans", category: "sans-serif", styles: "100,100i,200,200i,300,300i,400,400i,500,500i,600,600i,700,700i,800,800i,900,900i" },
  { family: "Rubik", category: "sans-serif", styles: "300,300i,400,400i,500,500i,600,600i,700,700i,800,800i,900,900i" },
  { family: "Space Grotesk", category: "sans-serif", styles: "300,400,500,600,700" },
  { family: "Syne", category: "sans-serif", styles: "400,500,600,700,800" },
  { family: "Manrope", category: "sans-serif", styles: "200,300,400,500,600,700,800" },
  { family: "Outfit", category: "sans-serif", styles: "100,200,300,400,500,600,700,800,900" },
  { family: "Bricolage Grotesque", category: "sans-serif", styles: "200,300,400,500,600,700,800" },
  { family: "Oswald", category: "sans-serif", styles: "200,300,400,500,600,700" },
  { family: "Bebas Neue", category: "display", styles: "400" },
  { family: "Playfair Display", category: "serif", styles: "400,400i,500,500i,600,600i,700,700i,800,800i,900,900i" },
  { family: "Merriweather", category: "serif", styles: "300,300i,400,400i,700,700i,900,900i" },
  { family: "Lora", category: "serif", styles: "400,400i,500,500i,600,600i,700,700i" },
  { family: "EB Garamond", category: "serif", styles: "400,400i,500,500i,600,600i,700,700i,800,800i" },
  { family: "Cormorant Garamond", category: "serif", styles: "300,300i,400,400i,500,500i,600,600i,700,700i" },
  { family: "DM Serif Display", category: "serif", styles: "400,400i" },
  { family: "Libre Baskerville", category: "serif", styles: "400,400i,700" },
  { family: "Instrument Serif", category: "serif", styles: "400,400i" },
  { family: "Abril Fatface", category: "display", styles: "400" },
  { family: "Alfa Slab One", category: "display", styles: "400" },
  { family: "Lobster", category: "display", styles: "400" },
  { family: "Righteous", category: "display", styles: "400" },
  { family: "Bungee", category: "display", styles: "400" },
  { family: "Rubik Mono One", category: "sans-serif", styles: "400" },
  { family: "Bowlby One", category: "display", styles: "400" },
  { family: "Shrikhand", category: "display", styles: "400" },
  { family: "Monoton", category: "display", styles: "400" },
  { family: "Fredoka", category: "sans-serif", styles: "300,400,500,600,700" },
  { family: "Pacifico", category: "handwriting", styles: "400" },
  { family: "Dancing Script", category: "handwriting", styles: "400,500,600,700" },
  { family: "Satisfy", category: "handwriting", styles: "400" },
  { family: "Sacramento", category: "handwriting", styles: "400" },
  { family: "Kaushan Script", category: "handwriting", styles: "400" },
  { family: "Permanent Marker", category: "handwriting", styles: "400" },
  { family: "Shadows Into Light", category: "handwriting", styles: "400" },
  { family: "Indie Flower", category: "handwriting", styles: "400" },
  { family: "Amatic SC", category: "handwriting", styles: "400,700" },
  { family: "Gloria Hallelujah", category: "handwriting", styles: "400" },
  { family: "Homemade Apple", category: "handwriting", styles: "400" },
  { family: "Yellowtail", category: "handwriting", styles: "400" },
  { family: "IBM Plex Mono", category: "monospace", styles: "100,100i,200,200i,300,300i,400,400i,500,500i,600,600i,700,700i" },
  { family: "JetBrains Mono", category: "monospace", styles: "100,100i,200,200i,300,300i,400,400i,500,500i,600,600i,700,700i,800,800i" },
  { family: "Courier Prime", category: "monospace", styles: "400,400i,700,700i" },
  { family: "VT323", category: "monospace", styles: "400" },
  { family: "Special Elite", category: "display", styles: "400" },
];
