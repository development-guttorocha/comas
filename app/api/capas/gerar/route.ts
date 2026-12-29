import { NextResponse, type NextRequest } from "next/server";
import { modelCovers } from "@/lib/social/coverArt";
import { canRenderCovers, fillCovers, markFilled, wasFilled } from "@/lib/social/coverRender";
import { validSyncToken } from "@/lib/translations/auth";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Sobra tempo para as últimas páginas terminarem antes do limite da função e da execução seguinte. */
const BUDGET = 210_000;

/** O domínio público: o endereço que a tarefa agendada recebe é o da publicação, fechado para quem não tem acesso. */
const siteOrigin = (request: NextRequest) =>
  process.env.VERCEL ? (process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://izibizi.app").replace(/\/+$/, "") : request.nextUrl.origin;

/**
 * Tarefa agendada (`vercel.json`): gera em lotes as capas dos modelos que ainda não têm imagem. Quando uma passada
 * chega ao fim, as próximas saem na hora até a publicação seguinte, que pode trazer modelos novos.
 */
export async function GET(request: NextRequest) {
  const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
  if (!validSyncToken(request)) return reply({ error: "Não autorizado." }, 401);
  if (!canRenderCovers()) return reply({ error: "Sem gerador de capas neste ambiente." }, 404);

  const started = Date.now();
  const release = process.env.VERCEL_DEPLOYMENT_ID || "local";
  try {
    if (await wasFilled(release)) return reply({ done: true });
    const result = await fillCovers(modelCovers(), siteOrigin(request), started + BUDGET);
    // Uma capa que falha não prende a tarefa: a rota `/api/capas` tenta de novo quando alguém a vê.
    if (!result.left) await markFilled(release);
    console.log(`[capas] ${result.missing} faltavam, ${result.done} geradas, ${result.failed} falharam, em ${Math.round((Date.now() - started) / 1000)} s`);
    return reply(result);
  } catch (error) {
    console.error("[capas]", error);
    return reply({ error: "Não foi possível gerar as capas." }, 503);
  }
}
