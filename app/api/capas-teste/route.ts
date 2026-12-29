import { NextResponse, type NextRequest } from "next/server";
import { templateCoverArt } from "@/lib/social/coverArt";
import { coverImage } from "@/lib/social/coverRender";

export const maxDuration = 60;

/** TEMPORÁRIO: mede o gerador na prévia da Vercel. Sai antes do merge. */
export async function GET(request: NextRequest) {
  if (process.env.VERCEL_ENV !== "preview") return new NextResponse(null, { status: 404 });
  const access = request.cookies.get("_vercel_jwt")?.value;
  const out: Record<string, unknown> = { cookie: Boolean(access) };
  const run = async (id: string) => {
    const t = Date.now();
    try {
      const { image } = await coverImage(templateCoverArt(id, "original", null)!, request.nextUrl.origin, access ? `_vercel_jwt=${access}` : "");
      out[id] = { ms: Date.now() - t, bytes: image.length, data: request.nextUrl.searchParams.has("img") ? image.toString("base64") : undefined };
    } catch (error) {
      out[id] = { ms: Date.now() - t, error: String(error).slice(0, 600) };
    }
  };
  await run("res-calma-guia");
  await Promise.all(["cena-moda-look", "dica-rapida", "agenda-etiquetas", "rosa-bastidores", "res-mesa-leve", "res-galeria-obra"].map(run));
  return NextResponse.json(out);
}
