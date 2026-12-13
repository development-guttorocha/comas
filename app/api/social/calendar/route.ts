import { NextResponse, type NextRequest } from "next/server";
import { sameOrigin } from "@/lib/translations/auth";
import { sessionWorkspaceId } from "@/lib/workspaces/request";
import { calendarToday, isCalendarDate } from "@/lib/social/calendar";
import { listCalendarPosts, setSocialPostPlannedDate } from "@/lib/social/store";

const headers = { "Cache-Control": "no-store" };

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers });
}

export async function GET() {
  const ws = await sessionWorkspaceId();
  if (!ws) return error("Não autorizado.", 401);

  try {
    return NextResponse.json({ posts: await listCalendarPosts(ws), today: calendarToday() }, { headers });
  } catch {
    return error("Não foi possível carregar o calendário.", 503);
  }
}

export async function PATCH(request: NextRequest) {
  if (!sameOrigin(request)) return error("Origem inválida.", 403);
  const ws = await sessionWorkspaceId();
  if (!ws) return error("Não autorizado.", 401);

  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  const plannedDate: unknown = body?.plannedDate;
  if (!id || (plannedDate !== null && !isCalendarDate(plannedDate))) {
    return error("Informe o post e uma data válida.", 400);
  }

  try {
    const post = await setSocialPostPlannedDate(ws, id, plannedDate);
    if (!post) return error("Este post não está disponível no calendário.", 404);
    return NextResponse.json({ post }, { headers });
  } catch {
    return error("Não foi possível salvar a data. Tente novamente.", 503);
  }
}
