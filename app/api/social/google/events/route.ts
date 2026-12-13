import { NextResponse, type NextRequest } from "next/server";
import { sameOrigin } from "@/lib/translations/auth";
import { getSocialSession, workspaceIdOf } from "@/lib/social/auth";
import { isCalendarDate } from "@/lib/social/calendar";
import { deleteCalendarEvent, listCalendarEvents, upsertCalendarEvent } from "@/lib/social/googleCalendar/client";
import { decryptRefreshToken, loadGoogleConfig, GoogleTokenError, refreshAccessToken } from "@/lib/social/googleCalendar/oauth";
import {
  deleteGoogleEventLink,
  getGoogleConnection,
  googleOwnerKey,
  GoogleStorageMissingError,
  listGoogleEventLinks,
  setGoogleEventLink,
} from "@/lib/social/googleCalendar/store";
import { getSupabaseConfig } from "@/lib/supabase";

const headers = { "Cache-Control": "no-store" };

async function resolveGoogleAccess(ws: string, email: string) {
  const config = await loadGoogleConfig();
  if (!config || !getSupabaseConfig()) return { state: "unconfigured" as const };
  const conn = await getGoogleConnection(googleOwnerKey(ws, email));
  if (!conn) return { state: "disconnected" as const };
  if (!conn.calendar_id) return { state: "needs_calendar" as const };
  const refresh = decryptRefreshToken(conn.encrypted_refresh_token, email, config.tokenKey);
  const accessToken = await refreshAccessToken(config, refresh);
  return {
    state: "ready" as const,
    accessToken,
    calendarId: conn.calendar_id,
    calendarName: conn.calendar_name ?? conn.calendar_id,
  };
}

/** G03: List external events from the user's selected Google Calendar + Comas sync links. */
export async function GET(request: NextRequest) {
  const session = await getSocialSession();
  if (!session.authenticated || !session.email) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers });
  }

  const from = request.nextUrl.searchParams.get("from") ?? "";
  const until = request.nextUrl.searchParams.get("until") ?? "";
  if (!isCalendarDate(from) || !isCalendarDate(until)) {
    return NextResponse.json({ error: "Informe intervalo válido (from, until)." }, { status: 400, headers });
  }

  try {
    const links = await listGoogleEventLinks(workspaceIdOf(session)).catch(() => ({}));
    const access = await resolveGoogleAccess(workspaceIdOf(session), session.email);
    if (access.state === "unconfigured" || access.state === "disconnected") {
      return NextResponse.json({
        connected: false,
        calendarSelected: false,
        needsReconnect: false,
        unavailable: false,
        events: [],
        syncedPostIds: Object.keys(links),
      }, { headers });
    }
    if (access.state === "needs_calendar") {
      return NextResponse.json({
        connected: true,
        calendarSelected: false,
        needsReconnect: false,
        unavailable: false,
        events: [],
        syncedPostIds: Object.keys(links),
      }, { headers });
    }

    const { events, scopeMissing } = await listCalendarEvents(access.accessToken, access.calendarId, from, until);
    if (scopeMissing) {
      return NextResponse.json({
        connected: true,
        calendarSelected: true,
        calendarName: access.calendarName,
        needsReconnect: true,
        unavailable: false,
        events: [],
        syncedPostIds: Object.keys(links),
      }, { headers });
    }

    // Deduplicate events created by Dot Comas so they never appear twice.
    const externalEvents = events.filter(ev => !ev.comasPostId && !Object.values(links).some(l => l.eventId === ev.id));
    return NextResponse.json({
      connected: true,
      calendarSelected: true,
      calendarName: access.calendarName,
      needsReconnect: false,
      unavailable: false,
      events: externalEvents,
      syncedPostIds: Object.keys(links),
    }, { headers });
  } catch (err) {
    if (err instanceof GoogleStorageMissingError) {
      return NextResponse.json({ error: err.message, unavailable: true }, { status: 503, headers });
    }
    if (err instanceof GoogleTokenError) {
      return NextResponse.json({
        connected: true,
        calendarSelected: true,
        needsReconnect: err.kind === "invalid",
        unavailable: err.kind === "unavailable",
        error: err.message,
        events: [],
        syncedPostIds: [],
      }, { headers });
    }
    return NextResponse.json({ error: "Não foi possível consultar o Google Calendar.", unavailable: true }, { status: 503, headers });
  }
}

/** G02: Push, update, or delete a Dot Comas editorial event in the selected Google Calendar. */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "Origem inválida." }, { status: 403, headers });
  }
  const session = await getSocialSession();
  if (!session.authenticated || !session.email) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers });
  }

  const body = (await request.json().catch(() => null)) as {
    postId?: string;
    title?: string;
    plannedDate?: string | null;
    formatLabel?: string;
  } | null;

  const postId = typeof body?.postId === "string" ? body.postId.trim() : "";
  const plannedDate = body?.plannedDate === null ? null : typeof body?.plannedDate === "string" ? body.plannedDate.trim() : "";
  if (!postId || (plannedDate !== null && !isCalendarDate(plannedDate))) {
    return NextResponse.json({ error: "Informe postId e data válida." }, { status: 400, headers });
  }

  try {
    const access = await resolveGoogleAccess(workspaceIdOf(session), session.email);
    if (access.state === "unconfigured" || access.state === "disconnected") {
      return NextResponse.json({ synced: false, connected: false, calendarSelected: false }, { headers });
    }
    if (access.state === "needs_calendar") {
      return NextResponse.json({
        synced: false,
        connected: true,
        calendarSelected: false,
        error: "Escolha um calendário em Google Calendar para ativar a sincronização.",
      }, { headers });
    }

    const links = await listGoogleEventLinks(workspaceIdOf(session), { strict: true });
    const existing = links[postId];

    if (plannedDate === null) {
      if (existing) {
        const removed = await deleteCalendarEvent(access.accessToken, existing.calendarId || access.calendarId, existing.eventId);
        if (removed.scopeMissing) {
          return NextResponse.json({ synced: false, needsReconnect: true }, { headers });
        }
        await deleteGoogleEventLink(workspaceIdOf(session), postId);
      }
      return NextResponse.json({ synced: true, removed: true }, { headers });
    }

    const upserted = await upsertCalendarEvent(access.accessToken, access.calendarId, {
      eventId: existing?.calendarId === access.calendarId ? existing.eventId : null,
      postId,
      title: typeof body?.title === "string" ? body.title.trim() : "Post editorial",
      date: plannedDate,
      formatLabel: typeof body?.formatLabel === "string" ? body.formatLabel : undefined,
    });

    if (upserted.scopeMissing) {
      return NextResponse.json({ synced: false, needsReconnect: true }, { headers });
    }

    await setGoogleEventLink(workspaceIdOf(session), {
      postId,
      eventId: upserted.eventId,
      calendarId: access.calendarId,
      date: plannedDate,
      syncedAt: new Date().toISOString(),
    });

    return NextResponse.json({ synced: true, eventId: upserted.eventId }, { headers });
  } catch (err) {
    if (err instanceof GoogleStorageMissingError) {
      return NextResponse.json({ synced: false, error: err.message }, { status: 503, headers });
    }
    if (err instanceof GoogleTokenError) {
      return NextResponse.json({
        synced: false,
        needsReconnect: err.kind === "invalid",
        unavailable: err.kind === "unavailable",
        error: err.message,
      }, { status: err.kind === "invalid" ? 409 : 503, headers });
    }
    const msg = err instanceof Error ? err.message : "Erro ao sincronizar com o Google Calendar.";
    return NextResponse.json({ synced: false, error: msg }, { status: 502, headers });
  }
}
