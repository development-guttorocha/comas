import { NextResponse, type NextRequest } from "next/server";
import { sameOrigin } from "@/lib/translations/auth";
import { getSocialSession } from "@/lib/social/auth";
import { sessionWorkspaceId } from "@/lib/workspaces/request";
import { CALENDAR_FORMAT_LABELS, calendarToday, isCalendarDate } from "@/lib/social/calendar";
import { studioPostUrl, syncPostToGoogleCalendar, type GoogleCalendarSyncResult } from "@/lib/social/googleCalendar/sync";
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
  const session = await getSocialSession();
  const ws = session.authenticated && session.workspace ? session.workspace.id : null;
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

    let googleSync: GoogleCalendarSyncResult = { status: "skipped", reason: "disconnected" };
    if (session.email) {
      googleSync = await syncPostToGoogleCalendar({
        workspaceId: ws,
        ownerEmail: session.email,
        postId: post.id,
        title: post.title,
        plannedDate: post.plannedDate,
        formatLabel: CALENDAR_FORMAT_LABELS[post.format],
        studioUrl: studioPostUrl(post.id, new URL(request.url).origin, post.format),
      });
    }

    return NextResponse.json({ post, googleSync }, { headers });
  } catch {
    return error("Não foi possível salvar a data. Tente novamente.", 503);
  }
}
