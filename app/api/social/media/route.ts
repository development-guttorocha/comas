import { NextResponse, type NextRequest } from "next/server";
import { readForm, UploadError } from "@/lib/admin/form";
import { requestWorkspaceId } from "@/lib/workspaces/request";
import { deleteSocialMedia, listSocialMedia, MediaInUseError, uploadSocialMedia } from "@/lib/social/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

const authorized = (request: NextRequest) => requestWorkspaceId(request);

export async function GET(request: NextRequest) {
  const ws = await authorized(request);
  if (!ws) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  }
  try {
    const items = await listSocialMedia(ws);
    return NextResponse.json({ items, files: items }, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Não foi possível listar a mídia.";
    return NextResponse.json({ error: message }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(request: NextRequest) {
  const ws = await authorized(request);
  if (!ws) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  }
  try {
    const form = await readForm(request, { maxMb: 50 });
    const file = form.get("file");
    const folder = typeof form.get("folder") === "string" ? String(form.get("folder")) : "estudio";
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Escolha uma imagem ou vídeo para enviar." }, { status: 400, headers: NO_STORE });
    }
    const saved = await uploadSocialMedia(ws, file, folder);
    return NextResponse.json({ file: saved, item: saved }, { headers: NO_STORE });
  } catch (err) {
    const status = err instanceof UploadError ? err.status : 422;
    const message = err instanceof Error ? err.message : "Não foi possível enviar o arquivo.";
    return NextResponse.json({ error: message }, { status, headers: NO_STORE });
  }
}

export async function DELETE(request: NextRequest) {
  const ws = await authorized(request);
  if (!ws) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  }
  const body = (await request.json().catch(() => null)) as { urls?: unknown; force?: unknown } | null;
  if (!Array.isArray(body?.urls) || !body.urls.length || body.urls.some(u => typeof u !== "string")) {
    return NextResponse.json({ error: "Escolha os arquivos para excluir." }, { status: 400, headers: NO_STORE });
  }
  try {
    const removed = await deleteSocialMedia(ws, body.urls as string[], { force: body.force === true });
    return NextResponse.json({ removed }, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof MediaInUseError) {
      return NextResponse.json(
        { error: err.message, inUseUrls: err.inUseUrls },
        { status: 409, headers: NO_STORE },
      );
    }
    const message = err instanceof Error ? err.message : "Não foi possível excluir.";
    return NextResponse.json({ error: message }, { status: 422, headers: NO_STORE });
  }
}
