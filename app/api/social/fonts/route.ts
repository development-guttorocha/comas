import { NextResponse } from "next/server";
import { isSocialAuthenticated } from "@/lib/social/auth";
import { loadWebFontCatalog } from "@/lib/social/webFontCatalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Catálogo do Google Fonts para o seletor de fontes do estúdio. */
export async function GET() {
  if (!(await isSocialAuthenticated())) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  const { fonts, source } = await loadWebFontCatalog();
  return NextResponse.json(
    { fonts, source },
    { headers: { "Cache-Control": source === "fallback" ? "private, no-store" : "private, max-age=3600" } },
  );
}
