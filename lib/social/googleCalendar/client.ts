export type WritableCalendar = { id: string; name: string; primary: boolean; timeZone: string | null };

type CalendarListItem = {
  id?: unknown;
  summary?: unknown;
  primary?: unknown;
  accessRole?: unknown;
  timeZone?: unknown;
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
    });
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
import { GoogleTokenError } from "./oauth";

