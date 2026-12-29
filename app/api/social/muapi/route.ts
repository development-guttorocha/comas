import { NextResponse, type NextRequest } from "next/server";
import { put } from "@vercel/blob";
import { getRuntimeEnv } from "@/lib/admin/apiKeys";
import { mediaBlobPath, registerGeneratedMedia } from "@/lib/social/media";
import { requestWorkspaceId } from "@/lib/workspaces/request";
import {
  getMuapiBalance,
  getMuapiJobResult,
  isMuapiConfigured,
  MUAPI_PRESETS,
  submitMuapiJob,
} from "@/lib/social/muapi";

export const maxDuration = 120;

const authorize = (request: NextRequest) => requestWorkspaceId(request);

/**
 * Optionally mirrors a completed MuAPI asset URL into Vercel Blob when BLOB_READ_WRITE_TOKEN is set,
 * or returns a data URL for small images when requested (`inlineDataUrl=true` for client PNG export without CORS issues).
 */
async function persistAsset(ws: string, url: string, inlineDataUrl: boolean): Promise<string> {
  try {
    if (!process.env.BLOB_READ_WRITE_TOKEN && !inlineDataUrl) {
      await registerGeneratedMedia(ws, url, "muapi-arte.webp", "ia-muapi").catch(() => {});
      return url;
    }
    const res = await fetch(url, { signal: AbortSignal.timeout(50_000) });
    if (!res.ok) return url;
    const contentType = res.headers.get("content-type") || "image/png";
    const buf = Buffer.from(await res.arrayBuffer());

    if (process.env.BLOB_READ_WRITE_TOKEN) {
      const ext = contentType.includes("mp4") || url.endsWith(".mp4")
        ? "mp4"
        : contentType.includes("jpeg") || contentType.includes("jpg")
          ? "jpg"
          : contentType.includes("webp")
            ? "webp"
            : "png";
      const uploaded = await put(mediaBlobPath(ws, `muapi/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`), buf, {
        access: "public",
        contentType,
      });
      return uploaded.url;
    }

    if (inlineDataUrl && contentType.startsWith("image/") && buf.byteLength <= 4 * 1024 * 1024) {
      const dataUrl = `data:${contentType};base64,${buf.toString("base64")}`;
      await registerGeneratedMedia(ws, dataUrl, `muapi-${Date.now().toString(36)}.webp`, "ia-muapi").catch(() => {});
      return dataUrl;
    }

    await registerGeneratedMedia(ws, url, "muapi-arte.webp", "ia-muapi").catch(() => {});
    return url;
  } catch {
    return url;
  }
}

export async function GET(request: NextRequest) {
  const ws = await authorize(request);
  if (!ws) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const env = await getRuntimeEnv(ws);

  const requestId = request.nextUrl.searchParams.get("id")?.trim();
  const inlineDataUrl = request.nextUrl.searchParams.get("inline") === "1";

  try {
    if (requestId) {
      const result = await getMuapiJobResult(requestId, env);
      if (result.status === "completed" && result.outputs.length > 0) {
        const persisted = await persistAsset(ws, result.outputs[0]!, inlineDataUrl);
        return NextResponse.json({ ...result, outputs: [persisted, ...result.outputs.slice(1)] });
      }
      return NextResponse.json(result);
    }

    if (!isMuapiConfigured(env)) {
      return NextResponse.json({ configured: false, presets: MUAPI_PRESETS });
    }

    const balance = await getMuapiBalance(env).catch(() => ({ configured: true, balance: null }));
    return NextResponse.json({
      ...balance,
      presets: MUAPI_PRESETS,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro na MuAPI.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const ws = await authorize(request);
  if (!ws) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const env = await getRuntimeEnv(ws);

  const body = (await request.json().catch(() => null)) as {
    model?: string;
    prompt?: string;
    params?: Record<string, unknown>;
    inline?: boolean;
  } | null;

  const model = body?.model?.trim() || MUAPI_PRESETS[0]!.slug;
  const prompt = body?.prompt?.trim() || "";
  if (prompt.length < 3) {
    return NextResponse.json({ error: "Descreva a imagem ou vídeo que deseja gerar." }, { status: 400 });
  }

  try {
    const job = await submitMuapiJob({
      model,
      prompt,
      params: body?.params,
    }, env);

    // Sandbox keys return status="completed" immediately on submit
    if (job.status === "completed" && job.outputs.length > 0) {
      const persisted = await persistAsset(ws, job.outputs[0]!, Boolean(body?.inline));
      return NextResponse.json({ ...job, outputs: [persisted, ...job.outputs.slice(1)] });
    }

    return NextResponse.json(job);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro ao enviar geração para a MuAPI.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
