import type { GoogleCalendarSyncResult } from "@/lib/social/googleCalendar/sync";

export const GOOGLE_CALENDAR_SETTINGS_HREF = "/admin/integracoes/google";

/**
 * B2 (IZI-19): trash/restore flows return HTTP 200 with `googleSync.status
 * === "error"` when the mirrored Google event could not be removed/recreated.
 * The local move already succeeded, so callers must show this warning instead
 * of a plain success toast — never silently claim the Google side is in sync.
 */
export function googleSyncTrashWarning(
  googleSync: GoogleCalendarSyncResult | undefined,
  action: "trash" | "restore",
): { text: string; needsReconnect: boolean } | null {
  if (googleSync?.status !== "error") return null;
  const kept = action === "trash" ? "movido para a lixeira" : "restaurado";
  return {
    text: `Post ${kept} no izibizi, mas não atualizou o Google Calendar: ${googleSync.message}`,
    needsReconnect: googleSync.needsReconnect,
  };
}
