import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { readForm, UploadError } from "@/lib/admin/form";
import { MAX_STUDIO_LAYOUT_BYTES, screenLayoutToStudio } from "@/lib/screenDesign/studioImport";
import { extractSeedFromImage, generateStudioDocument } from "@/lib/social/ai";
import { sessionWorkspaceId } from "@/lib/workspaces/request";
import { blocksFromCanvas, canvasFromCompiled, DEFAULT_PALETTE_ID } from "@/lib/social/canvas";
import { compileDocToSlides } from "@/lib/social/compileDoc";
import { saveSocialPost } from "@/lib/social/store";
import type { SocialPost } from "@/lib/social/types";

export const runtime = "nodejs";
export const maxDuration = 60;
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
    form = await readForm(request, { maxMb: 12 });
  } catch (cause) {
    return error("Envio inválido ou arquivo grande demais (máx. 12 MB).", cause instanceof UploadError ? cause.status : 400);
  }

  const file = form.get("layout");
  const aspect = form.get("aspect");
  if (!(file instanceof File) || !file.size || (aspect !== "carousel" && aspect !== "story")) {
    return error("Envie um print/imagem (PNG/JPG/WebP) ou layout-figma.json e selecione o formato.", 400);
  }

  const isImage = file.type.startsWith("image/") || /\.(png|jpe?g|webp)$/i.test(file.name);

  if (isImage) {
    try {
      const seed = await extractSeedFromImage(file);
      const generated = await generateStudioDocument({
        idea: `Reconstrua em páginas editáveis mantendo a estrutura visual e os textos lidos deste print:\n\n${seed}`,
        preset: "repertorio_banca",
        output: aspect === "story" ? "story" : "carousel",
      });
      const genBlocks = generated.studioDoc?.blocks ?? [];
      const compiled = compileDocToSlides(genBlocks);
      const canvas = generated.studioDoc?.canvas ?? canvasFromCompiled(compiled, aspect, DEFAULT_PALETTE_ID);
      const now = new Date().toISOString();
      const post: SocialPost = {
        ...generated,
        id: `studio_${randomUUID()}`,
        title: generated.title || file.name.replace(/\.[^.]+$/, "") || "Arte importada do print",
        format: "studio_doc",
        status: "in_review",
        createdAt: now,
        updatedAt: now,
        studioDoc: {
          artDirection: "editorial",
          aspect,
          canvas,
          blocks: genBlocks,
        },
      };
      const saved = await saveSocialPost(ws, post);
      return NextResponse.json({ id: saved.post.id, count: canvas.slides.length }, { status: 201, headers: NO_STORE });
    } catch (cause) {
      return error(cause instanceof Error ? cause.message : "Não foi possível ler o print com IA.", 422);
    }
  }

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
