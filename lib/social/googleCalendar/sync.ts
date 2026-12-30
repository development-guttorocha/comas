import { getSupabaseConfig } from "@/lib/supabase";
import type { SocialFormat } from "../types";
import { deleteCalendarEvent, findCalendarEventByPostId, upsertCalendarEvent } from "./client";
import { decryptRefreshToken, GoogleTokenError, loadGoogleConfig, refreshAccessToken } from "./oauth";
import {
  deleteGoogleEventLink,
  getGoogleConnection,
  googleOwnerKey,
  GoogleStorageMissingError,
  listGoogleEventLinks,
  setGoogleEventLink,
} from "./store";

export type GoogleCalendarAccess =
  | { state: "unconfigured" }
  | { state: "disconnected" }
  | { state: "needs_calendar" }
  | { state: "ready"; accessToken: string; calendarId: string; calendarName: string };

export type GoogleCalendarSyncResult =
  | {
      status: "synced";
      action: "created" | "updated" | "removed" | "unchanged";
      eventId?: string;
      calendarId?: string;
      calendarName?: string;
    }
  | {
      status: "skipped";
      reason: "unconfigured" | "disconnected" | "needs_calendar";
    }
  | {
      status: "error";
      needsReconnect: boolean;
      calendarMissing?: boolean;
      unavailable?: boolean;
      message: string;
    };

export type GoogleCalendarSyncInput = {
  workspaceId: string;
  ownerEmail: string;
  postId: string;
  title?: string;
  plannedDate: string | null;
  formatLabel?: string;
  studioUrl?: string;
};

/** Absolute editor URL for a post, used as the edit/preview link in the mirrored Google event. */
export function studioPostUrl(postId: string, origin?: string | null, format?: SocialFormat | null): string {
  const base = (origin?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://izibizi.app").replace(/\/+$/, "");
  const section = format === "reel" ? "reels" : "estudio";
  return `${base}/admin/${section}/${encodeURIComponent(postId)}`;
}

export type GoogleCalendarSyncDeps = {
  loadGoogleConfig: typeof loadGoogleConfig;
  getSupabaseConfig: typeof getSupabaseConfig;
  getGoogleConnection: typeof getGoogleConnection;
  decryptRefreshToken: typeof decryptRefreshToken;
  refreshAccessToken: typeof refreshAccessToken;
  listGoogleEventLinks: typeof listGoogleEventLinks;
  setGoogleEventLink: typeof setGoogleEventLink;
  deleteGoogleEventLink: typeof deleteGoogleEventLink;
  findCalendarEventByPostId: typeof findCalendarEventByPostId;
  upsertCalendarEvent: typeof upsertCalendarEvent;
  deleteCalendarEvent: typeof deleteCalendarEvent;
  now: () => string;
};

const defaultDeps: GoogleCalendarSyncDeps = {
  loadGoogleConfig,
  getSupabaseConfig,
  getGoogleConnection,
  decryptRefreshToken,
  refreshAccessToken,
  listGoogleEventLinks,
  setGoogleEventLink,
  deleteGoogleEventLink,
  findCalendarEventByPostId,
  upsertCalendarEvent,
  deleteCalendarEvent,
  now: () => new Date().toISOString(),
};

const RECONNECT_TOKEN_MESSAGE =
  "Conexão Google expirada ou revogada. Reconecte em Google Calendar para espelhar este post.";
const RECONNECT_SCOPE_MESSAGE =
  "Permissão de escrita no Google Calendar ausente ou revogada. Reconecte em Google Calendar marcando acesso aos eventos.";
const CALENDAR_MISSING_MESSAGE =
  "O calendário escolhido não foi encontrado na sua conta Google. Selecione outro em Google Calendar.";
const UNAVAILABLE_MESSAGE =
  "Google Calendar temporariamente indisponível. O agendamento foi mantido no izibizi.";

export async function resolveGoogleCalendarAccess(
  workspaceId: string,
  ownerEmail: string,
  deps: Pick<
    GoogleCalendarSyncDeps,
    "loadGoogleConfig" | "getSupabaseConfig" | "getGoogleConnection" | "decryptRefreshToken" | "refreshAccessToken"
  > = defaultDeps,
): Promise<GoogleCalendarAccess> {
  const config = await deps.loadGoogleConfig();
  if (!config || !deps.getSupabaseConfig()) return { state: "unconfigured" };
  const conn = await deps.getGoogleConnection(googleOwnerKey(workspaceId, ownerEmail));
  if (!conn) return { state: "disconnected" };
  if (!conn.calendar_id) return { state: "needs_calendar" };
  const refresh = deps.decryptRefreshToken(conn.encrypted_refresh_token, ownerEmail, config.tokenKey);
  const accessToken = await deps.refreshAccessToken(config, refresh);
  return {
    state: "ready",
    accessToken,
    calendarId: conn.calendar_id,
    calendarName: conn.calendar_name ?? conn.calendar_id,
  };
}

/**
 * Mirrors an izibizi editorial schedule change into the user's connected Google Calendar.
 *
 * Rules:
 * - Never throws: local scheduling in izibizi is preserved even when Google fails.
 * - Idempotent across reschedules, reloads, and lost local links by matching `privateExtendedProperty=comasPostId`.
 * - Removing `plannedDate` (null) deletes the mirrored Google event and clears the local link.
 * - Switching calendars cleans up the old calendar's event after updating the target calendar.
 */
export async function syncPostToGoogleCalendar(
  input: GoogleCalendarSyncInput,
  overrides: Partial<GoogleCalendarSyncDeps> = {},
): Promise<GoogleCalendarSyncResult> {
  const deps: GoogleCalendarSyncDeps = { ...defaultDeps, ...overrides };
  try {
    const access = await resolveGoogleCalendarAccess(input.workspaceId, input.ownerEmail, deps);
    if (access.state !== "ready") {
      return { status: "skipped", reason: access.state };
    }

    const links = await deps.listGoogleEventLinks(input.workspaceId, { strict: true });
    const existing = links[input.postId];

    if (input.plannedDate === null) {
      let removedAny = false;
      if (existing) {
        const targetCal = existing.calendarId || access.calendarId;
        const removed = await deps.deleteCalendarEvent(access.accessToken, targetCal, existing.eventId);
        if (removed.scopeMissing) {
          return { status: "error", needsReconnect: true, message: RECONNECT_SCOPE_MESSAGE };
        }
        removedAny = true;
        await deps.deleteGoogleEventLink(input.workspaceId, input.postId);

        if (existing.calendarId && existing.calendarId !== access.calendarId) {
          const stray = await deps
            .findCalendarEventByPostId(access.accessToken, access.calendarId, input.postId)
            .catch(() => ({ eventId: null }));
          if (stray.eventId) {
            await deps.deleteCalendarEvent(access.accessToken, access.calendarId, stray.eventId).catch(() => {});
          }
        }
      } else {
        const stray = await deps.findCalendarEventByPostId(access.accessToken, access.calendarId, input.postId);
        if (stray.scopeMissing) {
          return { status: "error", needsReconnect: true, message: RECONNECT_SCOPE_MESSAGE };
        }
        if (stray.calendarMissing) {
          return { status: "error", needsReconnect: false, calendarMissing: true, message: CALENDAR_MISSING_MESSAGE };
        }
        if (stray.eventId) {
          const removed = await deps.deleteCalendarEvent(access.accessToken, access.calendarId, stray.eventId);
          if (removed.scopeMissing) {
            return { status: "error", needsReconnect: true, message: RECONNECT_SCOPE_MESSAGE };
          }
          removedAny = true;
        }
      }

      return {
        status: "synced",
        action: removedAny ? "removed" : "unchanged",
        calendarId: access.calendarId,
        calendarName: access.calendarName,
      };
    }

    let targetEventId: string | null =
      existing && existing.calendarId === access.calendarId ? existing.eventId : null;

    if (!targetEventId) {
      const found = await deps.findCalendarEventByPostId(access.accessToken, access.calendarId, input.postId);
      if (found.scopeMissing) {
        return { status: "error", needsReconnect: true, message: RECONNECT_SCOPE_MESSAGE };
      }
      if (found.calendarMissing) {
        return { status: "error", needsReconnect: false, calendarMissing: true, message: CALENDAR_MISSING_MESSAGE };
      }
      targetEventId = found.eventId;
    }

    const upserted = await deps.upsertCalendarEvent(access.accessToken, access.calendarId, {
      eventId: targetEventId,
      postId: input.postId,
      title: input.title?.trim() || "Post editorial",
      date: input.plannedDate,
      formatLabel: input.formatLabel,
      ...(input.studioUrl ? { editUrl: input.studioUrl } : {}),
    });

    if (upserted.scopeMissing) {
      return { status: "error", needsReconnect: true, message: RECONNECT_SCOPE_MESSAGE };
    }
    if (upserted.calendarMissing) {
      return { status: "error", needsReconnect: false, calendarMissing: true, message: CALENDAR_MISSING_MESSAGE };
    }

    await deps.setGoogleEventLink(input.workspaceId, {
      postId: input.postId,
      eventId: upserted.eventId,
      calendarId: access.calendarId,
      date: input.plannedDate,
      syncedAt: deps.now(),
    });

    if (existing && existing.calendarId && existing.calendarId !== access.calendarId && existing.eventId) {
      await deps.deleteCalendarEvent(access.accessToken, existing.calendarId, existing.eventId).catch(() => {});
    }

    return {
      status: "synced",
      action: targetEventId ? "updated" : "created",
      eventId: upserted.eventId,
      calendarId: access.calendarId,
      calendarName: access.calendarName,
    };
  } catch (err) {
    if (err instanceof GoogleStorageMissingError) {
      return { status: "error", needsReconnect: false, unavailable: true, message: err.message };
    }
    if (err instanceof GoogleTokenError) {
      return {
        status: "error",
        needsReconnect: err.kind === "invalid",
        unavailable: err.kind === "unavailable",
        message: err.kind === "invalid" ? RECONNECT_TOKEN_MESSAGE : UNAVAILABLE_MESSAGE,
      };
    }
    const msg =
      err instanceof Error && err.message
        ? err.message
        : "Não foi possível sincronizar com o Google Calendar. O agendamento foi mantido no izibizi.";
    return { status: "error", needsReconnect: false, message: msg };
  }
}
