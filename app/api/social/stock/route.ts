import { NextResponse, type NextRequest } from "next/server";
import { requestWorkspaceId } from "@/lib/workspaces/request";
import { uploadSocialMedia } from "@/lib/social/media";
import { isUnsplashImageUrl } from "@/lib/social/stockCredit";
import {
  isAllowedStockImageUrl,
  searchStockPhotos,
  trackUnsplashDownload,
  type StockProvider,
} from "@/lib/social/stockPhotos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_DOWNLOAD_BYTES = 12 * 1024 * 1024;

const authorized = (request: NextRequest) => requestWorkspaceId(request);

export async function GET(request: NextRequest) {
  const ws = await authorized(request);
  if (!ws) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  }
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const rawProvider = request.nextUrl.searchParams.get("provider") ?? "all";
  const provider: StockProvider | "all" =
    rawProvider === "openverse" || rawProvider === "unsplash" || rawProvider === "pexels" ? rawProvider : "all";
  const page = Math.max(1, Math.min(20, Number(request.nextUrl.searchParams.get("page")) || 1));

  try {
    const result = await searchStockPhotos(q, provider, page);
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Não foi possível buscar fotos agora.";
    return NextResponse.json({ error: message }, { status: 500, headers: NO_STORE });
  }
}

/**
 * Downloads a chosen stock image server-side and mirrors it into izibizi Media so PNG export never hits CORS.
 * Unsplash is the exception: its API terms require the original address plus a download notice.
 */
export async function POST(request: NextRequest) {
  const ws = await authorized(request);
  if (!ws) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  }
  const body = (await request.json().catch(() => null)) as { url?: unknown; title?: unknown; downloadLocation?: unknown } | null;
  const rawUrl = typeof body?.url === "string" ? body.url.trim() : "";
  const title = typeof body?.title === "string" ? body.title.trim().slice(0, 60) : "foto-gratuita";
  if (!rawUrl || !isAllowedStockImageUrl(rawUrl)) {
    return NextResponse.json({ error: "Endereço de imagem inválido." }, { status: 400, headers: NO_STORE });
  }

  if (isUnsplashImageUrl(rawUrl)) {
    const location = typeof body?.downloadLocation === "string" ? body.downloadLocation : "";
    if (!(await trackUnsplashDownload(location))) {
      return NextResponse.json({ error: "O Unsplash não confirmou o uso desta foto. Confira a chave em Conexões e tente de novo." }, { status: 502, headers: NO_STORE });
    }
    return NextResponse.json({ url: rawUrl, linked: true }, { headers: NO_STORE });
  }

  try {
    const res = await fetch(rawUrl, {
      headers: { "User-Agent": "IzibiziStudio/1.0" },
      signal: AbortSignal.timeout(15_000),
      redirect: "follow",
    });
    if (!res.ok) {
      return NextResponse.json({ error: "Não foi possível baixar a imagem escolhida." }, { status: 502, headers: NO_STORE });
    }
    const contentType = (res.headers.get("content-type") || "image/jpeg").split(";")[0]!.trim();
    if (!contentType.startsWith("image/")) {
      return NextResponse.json({ error: "O endereço selecionado não retornou uma imagem válida." }, { status: 422, headers: NO_STORE });
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength === 0 || buf.byteLength > MAX_DOWNLOAD_BYTES) {
      return NextResponse.json({ error: "A imagem excede o limite permitido (12 MB)." }, { status: 413, headers: NO_STORE });
    }
    const ext = contentType.includes("png") ? "png" : contentType.includes("webp") ? "webp" : "jpg";
    const slug = title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-|-$/g, "") || "foto";
    const file = new File([buf], `${slug}.${ext}`, { type: contentType });
    const saved = await uploadSocialMedia(ws, file, "banco-gratuito");
    return NextResponse.json({ file: saved, url: saved.url }, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro ao importar foto gratuita.";
    return NextResponse.json({ error: message }, { status: 500, headers: NO_STORE });
  }
}
