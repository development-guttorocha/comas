import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getSocialSession } from "@/lib/social/auth";
import { readForm, UploadError } from "@/lib/admin/form";
import { MAX_STUDIO_LAYOUT_BYTES, screenLayoutToStudio } from "@/lib/screenDesign/studioImport";
import { blocksFromCanvas } from "@/lib/social/canvas";
import { saveSocialPost } from "@/lib/social/store";
import type { SocialPost } from "@/lib/social/types";

export const runtime = "nodejs";
const NO_STORE = { "Cache-Control": "no-store" };

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE });
}

export async function POST(request: NextRequest) {
  if (!(await getSocialSession()).authenticated) return error("Não autorizado.", 401);
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return error("Origem inválida.", 403);

  let form: FormData;
  try {
    form = await readForm(request, { maxMb: 3 });
  } catch (cause) {
    return error("Envio inválido ou arquivo maior que 2 MB.", cause instanceof UploadError ? cause.status : 400);
  }

  const file = form.get("layout");
  const aspect = form.get("aspect");
  if (!(file instanceof File) || !file.size || file.size > MAX_STUDIO_LAYOUT_BYTES ||
      (aspect !== "carousel" && aspect !== "story")) {
    return error("Envie layout-figma.json de até 2 MB e selecione o formato.", 400);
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
    const saved = await saveSocialPost(post);
    return NextResponse.json({ id: saved.post.id, count: imported.count }, { status: 201, headers: NO_STORE });
  } catch {
    return error("Não foi possível guardar a arte. Tente novamente.", 503);
  }
}
