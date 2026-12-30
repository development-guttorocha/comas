import { NextResponse, type NextRequest } from "next/server";
import { sameOrigin } from "@/lib/translations/auth";
import { getSocialSession, workspaceIdOf } from "@/lib/social/auth";
import { CALENDAR_FORMAT_LABELS, isCalendarDate } from "@/lib/social/calendar";
import { listCalendarEvents } from "@/lib/social/googleCalendar/client";
import { GoogleTokenError } from "@/lib/social/googleCalendar/oauth";
import { GoogleStorageMissingError, listGoogleEventLinks } from "@/lib/social/googleCalendar/store";
import { resolveGoogleCalendarAccess, studioPostUrl, syncPostToGoogleCalendar } from "@/lib/social/googleCalendar/sync";
import { getSocialPostById } from "@/lib/social/store";
import type { SocialFormat } from "@/lib/social/types";

const headers = { "Cache-Control": "no-store" };
const SOCIAL_FORMATS: ReadonlySet<SocialFormat> = new Set(["carousel", "single_card", "reel", "studio_doc"]);

/** G03: List external events from the user's selected Google Calendar + izibizi sync links. */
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
    const access = await resolveGoogleCalendarAccess(workspaceIdOf(session), session.email);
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

    // Deduplicate events created by izibizi so they never appear twice.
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

/** G02: Push, update, or delete a izibizi editorial event in the selected Google Calendar. */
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
    format?: string;
    formatLabel?: string;
  } | null;

  const postId = typeof body?.postId === "string" ? body.postId.trim() : "";
  const plannedDate = body?.plannedDate === null ? null : typeof body?.plannedDate === "string" ? body.plannedDate.trim() : "";
  if (!postId || (plannedDate !== null && !isCalendarDate(plannedDate))) {
    return NextResponse.json({ error: "Informe postId e data válida." }, { status: 400, headers });
  }

  const ws = workspaceIdOf(session);
  const explicitFormat: SocialFormat | undefined =
    typeof body?.format === "string" && SOCIAL_FORMATS.has(body.format as SocialFormat)
      ? (body.format as SocialFormat)
      : undefined;
  let resolvedFormat = explicitFormat;
  if (!resolvedFormat && plannedDate !== null) {
    const stored = await getSocialPostById(ws, postId).catch(() => null);
    if (stored?.post) {
      resolvedFormat = stored.post.format;
    } else if (
      typeof body?.formatLabel === "string" &&
      body.formatLabel.trim().toLowerCase() === CALENDAR_FORMAT_LABELS.reel.toLowerCase()
    ) {
      resolvedFormat = "reel";
    }
  }
  const formatLabel =
    typeof body?.formatLabel === "string" && body.formatLabel.trim()
      ? body.formatLabel.trim()
      : resolvedFormat
        ? CALENDAR_FORMAT_LABELS[resolvedFormat]
        : undefined;

  const result = await syncPostToGoogleCalendar({
    workspaceId: ws,
    ownerEmail: session.email,
    postId,
    title: typeof body?.title === "string" ? body.title.trim() : "Post editorial",
    plannedDate,
    formatLabel,
    studioUrl: plannedDate !== null ? studioPostUrl(postId, new URL(request.url).origin, resolvedFormat) : undefined,
  });

  if (result.status === "skipped") {
    if (result.reason === "needs_calendar") {
      return NextResponse.json({
        synced: false,
        connected: true,
        calendarSelected: false,
        error: "Escolha um calendário em Google Calendar para ativar a sincronização.",
      }, { headers });
    }
    return NextResponse.json({ synced: false, connected: false, calendarSelected: false }, { headers });
  }

  if (result.status === "synced") {
    return NextResponse.json({
      synced: true,
      action: result.action,
      ...(result.action === "removed" || result.action === "unchanged" ? { removed: true } : { eventId: result.eventId }),
    }, { headers });
  }

  const status = result.needsReconnect ? 409 : result.unavailable ? 503 : 502;
  return NextResponse.json({
    synced: false,
    needsReconnect: result.needsReconnect,
    calendarMissing: result.calendarMissing ?? false,
    unavailable: result.unavailable ?? false,
    error: result.message,
  }, { status, headers });
}
