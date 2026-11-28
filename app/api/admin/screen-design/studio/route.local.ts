import { randomUUID } from "node:crypto";
import { open } from "node:fs/promises";
import path from "node:path";
import { adminGuard, adminJson } from "@/lib/admin/guard";
import { WORK } from "@/lib/screenDesign";
import { MAX_STUDIO_LAYOUT_BYTES, screenLayoutToStudio } from "@/lib/screenDesign/studioImport";
import { isSocialAuthenticated } from "@/lib/social/auth";
import { blocksFromCanvas } from "@/lib/social/canvas";
import { saveSocialPost } from "@/lib/social/store";
import type { SocialPost } from "@/lib/social/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const denied = adminGuard(request, { write: true });
  if (denied) return denied;
  if (!(await isSocialAuthenticated())) return adminJson({ error: "Entre no Estúdio para importar a arte." }, 401);
  const url = new URL(request.url);
  const id = url.searchParams.get("id") ?? "";
  const aspect = url.searchParams.get("aspect");
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id) || (aspect !== "carousel" && aspect !== "story")) {
    return adminJson({ error: "Conversão ou formato inválido." }, 400);
  }

  let imported: ReturnType<typeof screenLayoutToStudio>;
  try {
    const file = await open(path.join(WORK, id, "layout-figma.json"), "r");
    try {
      if ((await file.stat()).size > MAX_STUDIO_LAYOUT_BYTES) return adminJson({ error: "O pacote excede 2 MB." }, 413);
      imported = screenLayoutToStudio(JSON.parse(await file.readFile("utf8")), aspect);
    } finally {
      await file.close();
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return adminJson({ error: "Conversão não encontrada." }, 404);
    return adminJson({ error: error instanceof Error ? error.message : "Não consegui ler o layout." }, 422);
  }

  const now = new Date().toISOString();
  const post: SocialPost = {
    id: `studio_${randomUUID()}`, title: imported.title, format: "studio_doc", status: "in_review",
    slides: [], caption: "", createdAt: now, updatedAt: now,
    studioDoc: {
      artDirection: "editorial", aspect, canvas: imported.canvas,
      blocks: blocksFromCanvas(imported.canvas),
    },
  };
  try {
    const saved = await saveSocialPost(post);
    return adminJson({ id: saved.post.id, count: imported.count }, 201);
  } catch {
    return adminJson({ error: "Não consegui salvar a nova arte no Estúdio." }, 500);
  }
}
