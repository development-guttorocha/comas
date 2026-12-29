import { after, NextResponse, type NextRequest } from "next/server";
import { postCoverArt, templateCoverArt, themeStamp, type CoverArt } from "@/lib/social/coverArt";
import { canRenderCovers, coverImage } from "@/lib/social/coverRender";
import { summarizePost } from "@/lib/social/postSummary";
import { getSocialPostById, getSocialTheme } from "@/lib/social/store";
import { sessionWorkspaceId } from "@/lib/workspaces/request";

export const runtime = "nodejs";
export const maxDuration = 120;

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

/** Sem isto, a imagem de uma marca ficaria guardada no endereço de outra. */
const STALE_BRAND = "A marca mudou. Recarregue a página.";

/**
 * "Ainda não há imagem": um GIF de 1 px. Um erro HTTP não serve, porque a tela não distingue num `<img>` a capa
 * que falta do gerador fora do ar.
 */
const NOT_READY = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

/** Capa de um modelo (`modelo`, `nicho`, `marca`) ou de um post (`post`), em WebP. Nunca espera a geração. */
export async function GET(request: NextRequest) {
  const ws = await sessionWorkspaceId();
  if (!ws) return refuse("Não autorizado.", 401);
  if (!canRenderCovers()) return refuse("Sem gerador de capas neste ambiente.", 404);

  const q = request.nextUrl.searchParams;
  const postId = q.get("post")?.trim();
  const brand = q.get("marca");
  const branded = brand !== null;
  try {
    let art: CoverArt | null;
    if (postId) {
      const { post, theme } = await getSocialPostById(ws, postId);
      if (themeStamp(theme) !== brand) return refuse(STALE_BRAND, 409);
      const summary = post && summarizePost(post);
      art = summary ? postCoverArt(summary, theme) : null;
    } else {
      const theme = branded ? { ...(await getSocialTheme(ws, { strict: true })), useInPosts: true } : null;
      if (theme && themeStamp(theme) !== brand) return refuse(STALE_BRAND, 409);
      art = templateCoverArt(q.get("modelo") ?? "", q.get("nicho") ?? "", theme);
    }
    if (!art) return refuse("Capa não encontrada.", 404);

    const access = request.cookies.get("_vercel_jwt")?.value;
    const { image, fresh, render } = await coverImage(art, request.nextUrl.origin, access ? `_vercel_jwt=${access}` : "");
    if (render) after(() => render().catch(error => console.error("[capas]", error)));
    if (!image) return new NextResponse(new Uint8Array(NOT_READY), { headers: { "Content-Type": "image/gif", "Cache-Control": "no-store" } });
    // O endereço muda com o post, a marca e o código que desenha. O texto de um modelo pode mudar sem isso: vale um dia.
    // Modelo sem marca é igual para todo mundo e fica na rede da Vercel, perto de quem abre.
    const cache = !fresh ? "private, max-age=60"
      : postId ? "private, max-age=31536000, immutable"
      : branded ? "private, max-age=86400"
      : "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800";
    return new NextResponse(new Uint8Array(image), { headers: { "Content-Type": "image/webp", "Cache-Control": cache } });
  } catch (error) {
    console.error("[capas]", error);
    return refuse("Não foi possível gerar a capa.", 503);
  }
}
