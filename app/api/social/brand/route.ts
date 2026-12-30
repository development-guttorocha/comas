import { NextResponse, type NextRequest } from "next/server";
import { describeBrandVoice } from "@/lib/social/ai";
import { readSiteBrand } from "@/lib/social/brandSite";
import { sameOrigin } from "@/lib/translations/auth";
import { requestWorkspaceId } from "@/lib/workspaces/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const headers = { "Cache-Control": "no-store" };

/** Lê o site da pessoa e devolve uma sugestão de marca. Não salva nada. */
export async function POST(request: NextRequest) {
  const ws = await requestWorkspaceId(request);
  if (!ws) return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers });
  if (!sameOrigin(request)) return NextResponse.json({ error: "Origem inválida." }, { status: 403, headers });
  const body = (await request.json().catch(() => null)) as { url?: unknown } | null;
  try {
    const site = await readSiteBrand(typeof body?.url === "string" ? body.url.slice(0, 500) : "");
    const { name, description, handle, colors, fonts, logo, text } = site;
    const persona = await describeBrandVoice(ws, site).catch(() => "");
    return NextResponse.json({ brand: { name, description, handle, colors, fonts, logo, topics: `${name} ${description} ${text.slice(0, 1200)}`, persona } }, { headers });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Não consegui ler esse site." }, { status: 422, headers });
  }
}
