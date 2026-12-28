import { getRuntimeEnv } from "@/lib/admin/apiKeys";
import { isUnsplashDownloadLocation, isUnsplashImageUrl, unsplashLink } from "./stockCredit";

export type StockProvider = "openverse" | "unsplash" | "pexels";

export type StockPhoto = {
  id: string;
  provider: StockProvider;
  title: string;
  author: string;
  /** Perfil do fotógrafo no banco de origem (o Unsplash exige este link no crédito). */
  authorUrl?: string;
  license: string;
  sourceUrl: string;
  thumbUrl: string;
  fullUrl: string;
  /** Endereço que o Unsplash pede para avisar quando a foto é escolhida. */
  downloadLocation?: string;
  width?: number;
  height?: number;
};

export type StockSearchResult = {
  items: StockPhoto[];
  providers: {
    openverse: boolean;
    unsplash: boolean;
    pexels: boolean;
  };
};

const TIMEOUT_MS = 9_000;

export function isAllowedStockImageUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return false;
    const host = url.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
      host.includes(":")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/** Avisa o Unsplash de que a foto foi escolhida. Falso quando falta a chave ou o aviso não foi aceito. */
export async function trackUnsplashDownload(downloadLocation: string): Promise<boolean> {
  if (!isUnsplashDownloadLocation(downloadLocation)) return false;
  const key = (await getRuntimeEnv()).UNSPLASH_ACCESS_KEY?.trim();
  if (!key) return false;
  const res = await fetch(downloadLocation, {
    headers: { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
    redirect: "error",
  }).catch(() => null);
  return Boolean(res?.ok);
}

async function searchOpenverse(query: string, page: number): Promise<StockPhoto[]> {
  try {
    const params = new URLSearchParams({
      q: query,
      page: String(page),
      page_size: "18",
      // Só domínio público: as outras licenças livres exigem crédito na arte publicada.
      license: "cc0,pdm",
      mature: "false",
    });
    const res = await fetch(`https://api.openverse.org/v1/images/?${params}`, {
      headers: { Accept: "application/json", "User-Agent": "IzibiziStudio/1.0" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: Array<{
        id?: string;
        title?: string;
        creator?: string;
        license?: string;
        foreign_landing_url?: string;
        thumbnail?: string;
        url?: string;
        width?: number;
        height?: number;
      }>;
    };
    return (data.results ?? [])
      .filter(r => r.url && isAllowedStockImageUrl(r.url))
      .map(r => ({
        id: `ov_${r.id ?? Math.random().toString(36).slice(2, 9)}`,
        provider: "openverse" as const,
        title: (r.title || query).slice(0, 90),
        author: r.creator || "Openverse",
        license: (r.license || "CC").toUpperCase(),
        sourceUrl: r.foreign_landing_url || r.url!,
        thumbUrl: r.thumbnail || r.url!,
        fullUrl: r.url!,
        width: r.width,
        height: r.height,
      }));
  } catch {
    return [];
  }
}

async function searchUnsplash(query: string, page: number, key: string): Promise<StockPhoto[]> {
  try {
    const params = new URLSearchParams({
      query,
      page: String(page),
      per_page: "15",
      content_filter: "high",
    });
    const res = await fetch(`https://api.unsplash.com/search/photos?${params}`, {
      headers: { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: Array<{
        id?: string;
        alt_description?: string;
        description?: string;
        width?: number;
        height?: number;
        urls?: { small?: string; regular?: string };
        links?: { html?: string; download_location?: string };
        user?: { name?: string; links?: { html?: string } };
        premium?: boolean;
        plus?: boolean;
      }>;
    };
    return (data.results ?? [])
      // Unsplash+ tem outra licença, que proíbe modelos.
      .filter(r => !r.premium && !r.plus && r.urls?.regular && isUnsplashImageUrl(r.urls.regular) && isUnsplashDownloadLocation(r.links?.download_location ?? ""))
      .map(r => ({
        id: `un_${r.id ?? Math.random().toString(36).slice(2, 9)}`,
        provider: "unsplash" as const,
        title: (r.alt_description || r.description || query).slice(0, 90),
        author: r.user?.name || "Unsplash",
        authorUrl: unsplashLink(r.user?.links?.html),
        license: "Unsplash License",
        sourceUrl: unsplashLink(r.links?.html),
        thumbUrl: r.urls!.small || r.urls!.regular!,
        fullUrl: r.urls!.regular!,
        downloadLocation: r.links!.download_location!,
        width: r.width,
        height: r.height,
      }));
  } catch {
    return [];
  }
}

async function searchPexels(query: string, page: number, key: string): Promise<StockPhoto[]> {
  try {
    const params = new URLSearchParams({
      query,
      page: String(page),
      per_page: "15",
    });
    const res = await fetch(`https://api.pexels.com/v1/search?${params}`, {
      headers: { Authorization: key },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      photos?: Array<{
        id?: number;
        alt?: string;
        photographer?: string;
        url?: string;
        width?: number;
        height?: number;
        src?: { medium?: string; large2x?: string; large?: string };
      }>;
    };
    return (data.photos ?? [])
      .filter(r => (r.src?.large2x || r.src?.large) && isAllowedStockImageUrl((r.src?.large2x || r.src?.large)!))
      .map(r => ({
        id: `px_${r.id ?? Math.random().toString(36).slice(2, 9)}`,
        provider: "pexels" as const,
        title: (r.alt || query).slice(0, 90),
        author: r.photographer || "Pexels",
        license: "Pexels License",
        sourceUrl: r.url || "https://www.pexels.com",
        thumbUrl: r.src!.medium || r.src!.large!,
        fullUrl: r.src!.large2x || r.src!.large!,
        width: r.width,
        height: r.height,
      }));
  } catch {
    return [];
  }
}

export async function searchStockPhotos(
  query: string,
  provider: StockProvider | "all" = "all",
  page = 1,
): Promise<StockSearchResult> {
  const env = await getRuntimeEnv();
  const unsplashKey = env.UNSPLASH_ACCESS_KEY?.trim() || "";
  const pexelsKey = env.PEXELS_API_KEY?.trim() || "";
  const providers = {
    openverse: true,
    unsplash: Boolean(unsplashKey),
    pexels: Boolean(pexelsKey),
  };

  const q = query.trim();
  if (!q) return { items: [], providers };

  const tasks: Array<Promise<StockPhoto[]>> = [];
  if (provider === "all" || provider === "unsplash") {
    if (unsplashKey) tasks.push(searchUnsplash(q, page, unsplashKey));
  }
  if (provider === "all" || provider === "pexels") {
    if (pexelsKey) tasks.push(searchPexels(q, page, pexelsKey));
  }
  if (provider === "all" || provider === "openverse") {
    tasks.push(searchOpenverse(q, page));
  }

  const batches = await Promise.all(tasks);
  // Interleave results so all active providers show up near the top
  const items: StockPhoto[] = [];
  const maxLen = Math.max(0, ...batches.map(b => b.length));
  for (let i = 0; i < maxLen; i++) {
    for (const batch of batches) {
      if (batch[i]) items.push(batch[i]!);
    }
  }

  return { items, providers };
}
