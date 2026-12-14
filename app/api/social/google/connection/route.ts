import type { NextRequest } from "next/server";
import { getRuntimeEnvSafe } from "@/lib/admin/apiKeys";
import { resolveRequestSiteOrigin } from "@/lib/seo";
import { getSocialSession, workspaceIdOf } from "@/lib/social/auth";
import { getSupabaseConfig } from "@/lib/supabase";
import { sameOrigin } from "@/lib/translations/auth";
import { listWritableCalendars } from "@/lib/social/googleCalendar/client";
import { decryptRefreshToken, loadGoogleConfig, GoogleTokenError, missingGoogleSettings, refreshAccessToken, revokeRefreshToken } from "@/lib/social/googleCalendar/oauth";
import { deleteGoogleConnection, getGoogleConnection, googleOwnerKey, GoogleStorageMissingError, selectGoogleCalendar } from "@/lib/social/googleCalendar/store";

const headers = { "Cache-Control": "no-store" };
const json = (body: object, status = 200) => Response.json(body, { status, headers });

export async function GET(request: NextRequest) {
  const session = await getSocialSession();
  if (!session.authenticated || !session.email) return json({ error: "Entre novamente no izibizi." }, 401);
  const requestOrigin = resolveRequestSiteOrigin(request.headers);
  const config = await loadGoogleConfig(requestOrigin);
  const redirectUri = config?.redirectUri ?? `${requestOrigin}/api/social/google/callback`;
  const originMismatch = config ? new URL(config.redirectUri).origin !== requestOrigin : false;

  if (!config || !getSupabaseConfig()) {
    const missing = [...missingGoogleSettings(await getRuntimeEnvSafe()), ...(getSupabaseConfig() ? [] : ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"])];
    return json({ configured: false, connected: false, missing, redirectUri, originMismatch });
  }
  try {
    const connection = await getGoogleConnection(googleOwnerKey(workspaceIdOf(session), session.email));
    if (!connection) return json({ configured: true, connected: false, redirectUri, originMismatch });
    const base = {
      configured: true, connected: true,
      account: connection.google_account,
      calendarId: connection.calendar_id,
      calendarName: connection.calendar_name,
      redirectUri,
      originMismatch,
    };
    try {
      const refreshToken = decryptRefreshToken(connection.encrypted_refresh_token, session.email, config.tokenKey);
      const accessToken = await refreshAccessToken(config, refreshToken);
      const calendars = await listWritableCalendars(accessToken);
      const calendarMissing = Boolean(connection.calendar_id && !calendars.some(item => item.id === connection.calendar_id));
      return json({ ...base, state: "ready", calendars, calendarMissing });
    } catch (error) {
      return json({ ...base, state: error instanceof GoogleTokenError && error.kind === "invalid" ? "reauthorize" : "unavailable", calendars: [] });
    }
  } catch (error) {
    if (error instanceof GoogleStorageMissingError) return json({ error: error.message }, 503);
    return json({ error: "Não foi possível consultar a conexão Google." }, 503);
  }
}

export async function PATCH(request: Request) {
  const session = await getSocialSession();
  if (!session.authenticated || !session.email) return json({ error: "Entre novamente no izibizi." }, 401);
  if (!sameOrigin(request)) return json({ error: "Origem inválida." }, 403);
  const raw = await request.arrayBuffer().catch(() => null);
  if (!raw || raw.byteLength > 2048) return json({ error: "Escolha um calendário válido." }, 400);
  let id: unknown;
  try { id = JSON.parse(new TextDecoder().decode(raw))?.calendarId; } catch { return json({ error: "Escolha um calendário válido." }, 400); }
  if (typeof id !== "string" || !id || id.length > 1024) return json({ error: "Escolha um calendário válido." }, 400);
  const config = await loadGoogleConfig();
  if (!config) return json({ error: "Integração Google ainda não configurada." }, 503);
  try {
    const connection = await getGoogleConnection(googleOwnerKey(workspaceIdOf(session), session.email));
    if (!connection) return json({ error: "Conecte sua conta Google primeiro." }, 404);
    const refreshToken = decryptRefreshToken(connection.encrypted_refresh_token, session.email, config.tokenKey);
    const calendars = await listWritableCalendars(await refreshAccessToken(config, refreshToken));
    const chosen = calendars.find(item => item.id === id);
    if (!chosen) return json({ error: "Este calendário não permite planejar eventos." }, 400);
    await selectGoogleCalendar(googleOwnerKey(workspaceIdOf(session), session.email), chosen.id, chosen.name);
    return json({ calendarId: chosen.id, calendarName: chosen.name });
  } catch (error) {
    if (error instanceof GoogleTokenError && error.kind === "invalid") return json({ error: "Conexão Google expirada. Conecte novamente." }, 409);
    return json({ error: "Não foi possível escolher o calendário agora." }, 503);
  }
}

export async function DELETE(request: Request) {
  const session = await getSocialSession();
  if (!session.authenticated || !session.email) return json({ error: "Entre novamente no izibizi." }, 401);
  if (!sameOrigin(request)) return json({ error: "Origem inválida." }, 403);
  const config = await loadGoogleConfig();
  try {
    const connection = await getGoogleConnection(googleOwnerKey(workspaceIdOf(session), session.email));
    if (!connection) return json({ connected: false });
    let revoked = false;
    if (config) {
      try {
        revoked = await revokeRefreshToken(decryptRefreshToken(connection.encrypted_refresh_token, session.email, config.tokenKey));
      } catch { /* Remove the local connection even if its old key is unavailable. */ }
    }
    await deleteGoogleConnection(googleOwnerKey(workspaceIdOf(session), session.email));
    return json({ connected: false, revoked });
  } catch {
    return json({ error: "Não foi possível desconectar a conta Google." }, 503);
  }
}
