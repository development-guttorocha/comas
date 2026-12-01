import { NextResponse, type NextRequest } from "next/server";
import reelTracksData from "@/content/reel-tracks.json";
import { searchFree } from "@/lib/reel/freeToUse";
import { getSocialSession } from "@/lib/social/auth";

export const runtime = "nodejs";
const headers = { "Cache-Control": "no-store" };

/**
 * Production-safe Reels audio catalog endpoint.
 * Lists bundled synchronized tracks and searches FreeToUse CC tracks without macOS-only binaries.
 */
export async function GET(request: NextRequest) {
  if (!(await getSocialSession()).authenticated) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers });
  }

  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const category = request.nextUrl.searchParams.get("category")?.trim() ?? "";
  const source = request.nextUrl.searchParams.get("source")?.trim() ?? "";

  if (source === "freetouse") {
    try {
      const results = await searchFree({ query: q, category: category || undefined });
      return NextResponse.json({ items: results.songs, total: results.total }, { headers });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Não foi possível buscar trilhas agora." },
        { status: 502, headers },
      );
    }
  }

  return NextResponse.json({ tracks: reelTracksData }, { headers });
}
