import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import sharp from "sharp";
import { getRuntimeEnv } from "@/lib/admin/apiKeys";
import { readForm, UploadError } from "@/lib/admin/form";
import { MAX_STUDIO_LAYOUT_BYTES, screenLayoutToStudio } from "@/lib/screenDesign/studioImport";
import { sessionWorkspaceId } from "@/lib/workspaces/request";
import { blocksFromCanvas, type StudioCanvas } from "@/lib/social/canvas";
import { closestPaletteId } from "@/lib/social/freeDesign";
import { aspectFor, rebuildPost } from "@/lib/social/importPost";
import { saveSocialPost } from "@/lib/social/store";
import { STUDIO_ASPECTS } from "@/lib/social/studioTypes";
import type { SocialPost } from "@/lib/social/types";

export const runtime = "nodejs";
export const maxDuration = 300;
const MAX_IMPORT_PAGES = 10;
const NO_STORE = { "Cache-Control": "no-store" };

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE });
}

export async function POST(request: NextRequest) {
  const ws = await sessionWorkspaceId();
  if (!ws) return error("Não autorizado.", 401);
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return error("Origem inválida.", 403);

  let form: FormData;
  try {
    form = await readForm(request, { maxMb: 60 });
  } catch (cause) {
    return error("Envio inválido ou arquivo grande demais (máx. 60 MB no total).", cause instanceof UploadError ? cause.status : 400);
  }

  const files = form.getAll("layout").filter((f): f is File => f instanceof File && f.size > 0);
  const file = files[0];
  const chosen = form.get("aspect");
  if (!file) return error("Envie a imagem do post (PNG, JPG ou WebP) ou um layout-figma.json.", 400);
  const aspect = STUDIO_ASPECTS.find(a => a === chosen);

  if (files.every(f => f.type.startsWith("image/") || /\.(png|jpe?g|webp)$/i.test(f.name))) {
    if (files.length > MAX_IMPORT_PAGES) return error(`Envie até ${MAX_IMPORT_PAGES} imagens por vez.`, 400);
    try {
      const env = await getRuntimeEnv(ws);
      const deadline = Date.now() + 285_000;
      // A primeira página decide o formato do post; as outras seguem.
      const buffers = await Promise.all(files.map(async f => Buffer.from(await f.arrayBuffer())));
      const meta = await sharp(buffers[0]!).rotate().metadata().catch(() => null);
      if (!meta?.width || !meta.height) return error("Não consegui abrir esta imagem. Envie em PNG, JPG ou WebP.", 422);
      const shared = aspect ?? (files.length > 1 ? aspectFor(meta.autoOrient?.width ?? meta.width, meta.autoOrient?.height ?? meta.height) : undefined);
      const done = await Promise.allSettled(buffers.map(b => rebuildPost(ws, env, b, { aspect: shared, deadline })));
      const pages = done.flatMap(r => (r.status === "fulfilled" ? [r.value] : []));
      const failed = done.flatMap((r, i) => (r.status === "rejected" ? [i + 1] : []));
      if (!pages.length) throw (done[0] as PromiseRejectedResult).reason;
      const canvas: StudioCanvas = { version: 1, paletteId: closestPaletteId(pages.map(p => p.slide)), slides: pages.map(p => p.slide) };
      const now = new Date().toISOString();
      const saved = await saveSocialPost(ws, {
        id: `studio_${randomUUID()}`,
        title: pages[0]!.title || file.name.replace(/\.[^.]+$/, "") || "Post importado",
        format: "studio_doc",
        status: "in_review",
        slides: [],
        caption: "",
        createdAt: now,
        updatedAt: now,
        studioDoc: { artDirection: "editorial", aspect: pages[0]!.aspect, canvas, blocks: blocksFromCanvas(canvas) },
      });
      return NextResponse.json({ id: saved.post.id, count: pages.length, failed }, { status: 201, headers: NO_STORE });
    } catch (cause) {
      return error(cause instanceof Error ? cause.message : "Não foi possível ler a imagem com a IA.", 422);
    }
  }

  if (aspect !== "carousel" && aspect !== "story") return error("Escolha o formato da nova arte.", 400);
  if (file.size > MAX_STUDIO_LAYOUT_BYTES) {
    return error("Envie layout-figma.json de até 2 MB.", 400);
  }

  let imported: ReturnType<typeof screenLayoutToStudio>;
  try {
    imported = screenLayoutToStudio(JSON.parse(await file.text()), aspect);
  } catch (cause) {
    return error(cause instanceof Error ? cause.message : "Layout incompatível.", 422);
  }

  const now = new Date().toISOString();
  const post: SocialPost = {
    id: `studio_${randomUUID()}`,
    title: imported.title,
    format: "studio_doc",
    status: "in_review",
    slides: [],
    caption: "",
    createdAt: now,
    updatedAt: now,
    studioDoc: {
      artDirection: "editorial",
      aspect,
      canvas: imported.canvas,
      blocks: blocksFromCanvas(imported.canvas),
    },
  };
  try {
    const saved = await saveSocialPost(ws, post);
    return NextResponse.json({ id: saved.post.id, count: imported.count }, { status: 201, headers: NO_STORE });
  } catch {
    return error("Não foi possível guardar a arte. Tente novamente.", 503);
  }
}
