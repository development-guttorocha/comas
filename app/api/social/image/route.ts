import { NextResponse, type NextRequest } from "next/server";
import { getRuntimeEnv } from "@/lib/admin/apiKeys";
import { IMAGE_ASPECTS, IMAGE_PROVIDERS, imageProviders, type ImageAspect, type ImageProvider } from "@/lib/ai/images";
import { createImage } from "@/lib/social/aiImages";
import { requestWorkspaceId } from "@/lib/workspaces/request";

export const maxDuration = 300;
const NO_STORE = { "Cache-Control": "no-store" };

/** Quais provedores deste espaço criam imagens. */
export async function GET(request: NextRequest) {
  const ws = await requestWorkspaceId(request);
  if (!ws) return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  const connected = imageProviders(await getRuntimeEnv(ws));
  return NextResponse.json({ providers: IMAGE_PROVIDERS.filter(p => connected.includes(p.id)).map(({ id, label }) => ({ id, label })) }, { headers: NO_STORE });
}

export async function POST(request: NextRequest) {
  const ws = await requestWorkspaceId(request);
  if (!ws) return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  const body = (await request.json().catch(() => null)) as { prompt?: unknown; aspect?: unknown; transparent?: unknown; quality?: unknown; provider?: unknown } | null;
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim().slice(0, 4_000) : "";
  if (prompt.length < 3) return NextResponse.json({ error: "Descreva o que você quer criar." }, { status: 400, headers: NO_STORE });
  const transparent = body?.transparent === true;
  const aspect: ImageAspect = IMAGE_ASPECTS.includes(body?.aspect as ImageAspect) ? (body!.aspect as ImageAspect) : transparent ? "1:1" : "4:5";
  try {
    const image = await createImage(
      ws,
      await getRuntimeEnv(ws),
      { prompt, aspect, transparent, quality: body?.quality === "fast" ? "fast" : "best" },
      { provider: IMAGE_PROVIDERS.find(p => p.id === body?.provider)?.id as ImageProvider | undefined },
    );
    return NextResponse.json(image, { status: 201, headers: NO_STORE });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Não consegui criar a imagem. Tente de novo." }, { status: 502, headers: NO_STORE });
  }
}
