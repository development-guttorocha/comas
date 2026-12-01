import { NextResponse, type NextRequest } from "next/server";
import { hasValidWebhookToken, isSocialAuthenticated } from "@/lib/social/auth";
import { readCanvas } from "@/lib/social/canvas";
import {
  deleteCustomTemplate,
  listCustomTemplates,
  saveCustomTemplate,
  type CustomStudioTemplate,
} from "@/lib/social/customTemplates";
import type { StudioAspect, StudioBlockJson } from "@/lib/social/studioTypes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

async function authorized(request: NextRequest): Promise<boolean> {
  return hasValidWebhookToken(request) || (await isSocialAuthenticated());
}

export async function GET(request: NextRequest) {
  if (!(await authorized(request))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  }
  try {
    const items = await listCustomTemplates();
    return NextResponse.json({ items }, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Não foi possível carregar seus modelos.";
    return NextResponse.json({ error: message }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(request: NextRequest) {
  if (!(await authorized(request))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400, headers: NO_STORE });
  }

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
  const description = typeof body.description === "string" ? body.description.trim().slice(0, 180) : "";
  const aspect: StudioAspect = body.aspect === "story" ? "story" : "carousel";
  const canvas = readCanvas(body.canvas);
  const blocks = Array.isArray(body.blocks) ? (body.blocks as StudioBlockJson[]) : [];

  if (!name || !canvas || !canvas.slides.length) {
    return NextResponse.json({ error: "Informe um nome e pelo menos uma página para salvar o modelo." }, { status: 400, headers: NO_STORE });
  }

  const template: CustomStudioTemplate = {
    id: typeof body.id === "string" && /^tpl_[a-z0-9_-]{4,40}$/i.test(body.id) ? body.id : `tpl_${Date.now().toString(36)}`,
    name,
    description: description || `${canvas.slides.length} ${canvas.slides.length === 1 ? "página" : "páginas"} · ${aspect === "story" ? "Story 9:16" : "Post 4:5"}`,
    aspect,
    paletteId: canvas.paletteId,
    blocks,
    canvas,
    createdAt: new Date().toISOString(),
  };

  try {
    const items = await saveCustomTemplate(template);
    return NextResponse.json({ item: template, items }, { status: 201, headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Não foi possível salvar o modelo.";
    return NextResponse.json({ error: message }, { status: 500, headers: NO_STORE });
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await authorized(request))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  }
  const id = request.nextUrl.searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "Informe o modelo para remover." }, { status: 400, headers: NO_STORE });
  }
  try {
    const items = await deleteCustomTemplate(id);
    return NextResponse.json({ items }, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Não foi possível remover o modelo.";
    return NextResponse.json({ error: message }, { status: 500, headers: NO_STORE });
  }
}
