import { GoogleTokenError } from "./oauth";

export type WritableCalendar = { id: string; name: string; primary: boolean; timeZone: string | null };

export type GoogleCalendarEvent = {
  id: string;
  summary: string;
  date: string; // YYYY-MM-DD
  allDay: boolean;
  htmlLink?: string;
  comasPostId?: string;
};

type CalendarListItem = {
  id?: unknown;
  summary?: unknown;
  primary?: unknown;
  accessRole?: unknown;
  timeZone?: unknown;
};

type GoogleEventItem = {
  id?: unknown;
  status?: unknown;
  summary?: unknown;
  htmlLink?: unknown;
  start?: { date?: unknown; dateTime?: unknown };
  extendedProperties?: { private?: { comasPostId?: unknown } };
};

export async function listWritableCalendars(accessToken: string): Promise<WritableCalendar[]> {
  const calendars: WritableCalendar[] = [];
  let pageToken = "";
  for (let page = 0; page < 8; page++) {
    const url = new URL("https://www.googleapis.com/calendar/v3/users/me/calendarList");
    url.searchParams.set("maxResults", "250");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store", signal: AbortSignal.timeout(10_000),
    }).catch(() => { throw new GoogleTokenError("unavailable"); });
    if (!response.ok) throw new GoogleTokenError(response.status === 401 ? "invalid" : "unavailable");
    const data = await response.json() as { items?: CalendarListItem[]; nextPageToken?: unknown };
    for (const item of Array.isArray(data.items) ? data.items : []) {
      if (typeof item.id !== "string" || !item.id || item.id.length > 1024) continue;
      if (!["owner", "writer", "writerWithoutPrivateAccess"].includes(String(item.accessRole))) continue;
      calendars.push({
        id: item.id,
        name: typeof item.summary === "string" && item.summary ? item.summary.slice(0, 200) : item.id,
        primary: item.primary === true,
        timeZone: typeof item.timeZone === "string" ? item.timeZone.slice(0, 100) : null,
      });
    }
    if (typeof data.nextPageToken !== "string" || !data.nextPageToken) return calendars;
    pageToken = data.nextPageToken;
  }
  throw new Error("A conta tem muitos calendários para escolher com segurança.");
}

function nextCalendarDay(dateIso: string): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + 1));
  return dt.toISOString().slice(0, 10);
}

/** G03: Read events in [fromDate, untilDate] from the selected Google Calendar. */
export async function listCalendarEvents(
  accessToken: string,
  calendarId: string,
  fromDate: string,
  untilDate: string,
): Promise<{ events: GoogleCalendarEvent[]; scopeMissing?: boolean }> {
  const url = new URL(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`);
  url.searchParams.set("singleEvents", "true");
  url.searchParams.set("orderBy", "startTime");
  url.searchParams.set("maxResults", "250");
  url.searchParams.set("timeMin", `${fromDate}T00:00:00Z`);
  url.searchParams.set("timeMax", `${untilDate}T23:59:59Z`);

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => { throw new GoogleTokenError("unavailable"); });
  if (response.status === 403) {
    return { events: [], scopeMissing: true };
  }
  if (!response.ok) {
    throw new GoogleTokenError(response.status === 401 ? "invalid" : "unavailable");
  }
  const data = (await response.json()) as { items?: GoogleEventItem[] };
  const events: GoogleCalendarEvent[] = [];
  for (const item of Array.isArray(data.items) ? data.items : []) {
    if (item.status === "cancelled" || typeof item.id !== "string") continue;
    const rawDate = typeof item.start?.date === "string"
      ? item.start.date
      : typeof item.start?.dateTime === "string"
        ? item.start.dateTime.slice(0, 10)
        : "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) continue;
    const comasPostId = typeof item.extendedProperties?.private?.comasPostId === "string"
      ? item.extendedProperties.private.comasPostId
      : undefined;
    events.push({
      id: item.id,
      summary: typeof item.summary === "string" && item.summary.trim() ? item.summary.trim().slice(0, 200) : "(Sem título)",
      date: rawDate,
      allDay: typeof item.start?.date === "string",
      htmlLink: typeof item.htmlLink === "string" ? item.htmlLink : undefined,
      comasPostId,
    });
  }
  return { events };
}

/** Find an existing active Google Calendar event previously mirrored for this izibizi post. */
export async function findCalendarEventByPostId(
  accessToken: string,
  calendarId: string,
  postId: string,
): Promise<{ eventId: string | null; scopeMissing?: boolean; calendarMissing?: boolean }> {
  const url = new URL(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`);
  url.searchParams.set("privateExtendedProperty", `comasPostId=${postId}`);
  url.searchParams.set("showDeleted", "false");
  url.searchParams.set("maxResults", "10");

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => { throw new GoogleTokenError("unavailable"); });

  if (response.status === 403) return { eventId: null, scopeMissing: true };
  if (response.status === 404) return { eventId: null, calendarMissing: true };
  if (!response.ok) {
    throw new GoogleTokenError(response.status === 401 ? "invalid" : "unavailable");
  }
  const data = (await response.json()) as { items?: GoogleEventItem[] };
  for (const item of Array.isArray(data.items) ? data.items : []) {
    if (item.status === "cancelled" || typeof item.id !== "string" || !item.id) continue;
    if (item.extendedProperties?.private?.comasPostId === postId) {
      return { eventId: item.id };
    }
  }
  return { eventId: null };
}

/** G02: Push or update a izibizi editorial post as an all-day event on Google Calendar. */
export async function upsertCalendarEvent(
  accessToken: string,
  calendarId: string,
  input: { eventId?: string | null; postId: string; title: string; date: string; formatLabel?: string; editUrl?: string },
): Promise<{ eventId: string; scopeMissing?: boolean; calendarMissing?: boolean }> {
  const description = input.editUrl
    ? `Planejado no Estúdio izibizi (${input.formatLabel || "Post"}). Abrir/editar: ${input.editUrl}`
    : `Planejado no Estúdio izibizi (${input.formatLabel || "Post"}).`;
  const payload = {
    status: "confirmed",
    summary: `[izibizi] ${input.title || "Post editorial"}`,
    description,
    start: { date: input.date },
    end: { date: nextCalendarDay(input.date) },
    extendedProperties: {
      private: {
        comasPostId: input.postId,
      },
    },
  };

  const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`;
  const endpoint = input.eventId ? `${base}/${encodeURIComponent(input.eventId)}` : base;
  const method = input.eventId ? "PATCH" : "POST";

  const response = await fetch(endpoint, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => { throw new GoogleTokenError("unavailable"); });

  if (response.status === 403) return { eventId: "", scopeMissing: true };
  if ((response.status === 404 || response.status === 410) && input.eventId) {
    // Event was deleted externally in Google Calendar; recreate it cleanly.
    return upsertCalendarEvent(accessToken, calendarId, { ...input, eventId: null });
  }
  if (response.status === 404 && !input.eventId) {
    return { eventId: "", calendarMissing: true };
  }
  if (!response.ok) {
    throw new GoogleTokenError(response.status === 401 ? "invalid" : "unavailable");
  }
  const created = (await response.json()) as { id?: unknown };
  if (typeof created.id !== "string" || !created.id) {
    throw new Error("Resposta inválida do Google Calendar ao salvar evento.");
  }
  return { eventId: created.id };
}

/** G02: Delete a previously synced event from Google Calendar when a post date is removed. */
export async function deleteCalendarEvent(
  accessToken: string,
  calendarId: string,
  eventId: string,
): Promise<{ ok: boolean; scopeMissing?: boolean }> {
  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`;
  const response = await fetch(url, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => { throw new GoogleTokenError("unavailable"); });
  if (response.status === 403) return { ok: false, scopeMissing: true };
  if (response.status === 404 || response.status === 410 || response.ok) return { ok: true };
  throw new GoogleTokenError(response.status === 401 ? "invalid" : "unavailable");
}
