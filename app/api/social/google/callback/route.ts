import { NextResponse, type NextRequest } from "next/server";
import { resolveRequestSiteOrigin } from "@/lib/seo";
import { getSocialSession, workspaceIdOf } from "@/lib/social/auth";
import { listWritableCalendars } from "@/lib/social/googleCalendar/client";
import {
  loadGoogleConfig,
  GOOGLE_STATE_COOKIE,
  verifyOAuthState,
  exchangeCode,
  encryptRefreshToken,
  GoogleScopeError,
  GoogleTokenError,
  tokenErrorStatus,
} from "@/lib/social/googleCalendar/oauth";
import { getGoogleConnection, googleOwnerKey, GoogleStorageMissingError, saveGoogleConnection } from "@/lib/social/googleCalendar/store";

function finish(redirectUri: string, status: string) {
  const url = new URL("/admin/integracoes/google", redirectUri);
  url.searchParams.set("oauth", status);
  const response = NextResponse.redirect(url);
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(GOOGLE_STATE_COOKIE, "", {
    httpOnly: true, sameSite: "lax", secure: url.protocol === "https:",
    path: "/api/social/google/callback", maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const requestOrigin = resolveRequestSiteOrigin(request.headers);
  const session = await getSocialSession();
  const config = await loadGoogleConfig(requestOrigin);
  if (!config) return NextResponse.json({ error: "Integração Google ainda não configurada." }, { status: 503 });
  if (new URL(config.redirectUri).origin !== requestOrigin) {
    return NextResponse.json({ error: "Endereço de retorno inválido." }, { status: 403 });
  }
  if (!session.authenticated || !session.email) return finish(config.redirectUri, "sessao");

  const state = request.nextUrl.searchParams.get("state");
  if (!verifyOAuthState(state, request.cookies.get(GOOGLE_STATE_COOKIE)?.value, session.email, config.tokenKey)) {
    return finish(config.redirectUri, "estado");
  }
  const oauthError = request.nextUrl.searchParams.get("error");
  if (oauthError) return finish(config.redirectUri, oauthError === "access_denied" ? "cancelado" : "recusado");
  const code = request.nextUrl.searchParams.get("code");
  if (!code || code.length > 4096) return finish(config.redirectUri, "resposta");

  try {
    const { accessToken, refreshToken } = await exchangeCode(config, code);
    const calendars = await listWritableCalendars(accessToken);
    const ownerKey = googleOwnerKey(workspaceIdOf(session), session.email);
    const existing = await getGoogleConnection(ownerKey).catch(() => null);
    const preserved = existing?.calendar_id
      ? calendars.find(item => item.id === existing.calendar_id)
      : undefined;
    const autoCalendar = calendars.find(item => item.primary) ?? (calendars.length === 1 ? calendars[0] : undefined);
    const chosen = preserved ?? autoCalendar ?? null;
    const account = calendars.find(item => item.primary)?.id ?? chosen?.id ?? "Conta Google conectada";
    await saveGoogleConnection(
      ownerKey,
      encryptRefreshToken(refreshToken, session.email, config.tokenKey),
      account,
      chosen ? { id: chosen.id, name: chosen.name } : null,
    );
    return finish(config.redirectUri, "conectado");
  } catch (error) {
    if (error instanceof GoogleStorageMissingError) return finish(config.redirectUri, "tabela");
    if (error instanceof GoogleScopeError) return finish(config.redirectUri, "escopo");
    if (error instanceof GoogleTokenError) {
      return finish(config.redirectUri, error.kind === "unavailable" ? "indisponivel" : tokenErrorStatus(error.reason));
    }
    console.warn("[google] falha ao concluir a conexão:", error instanceof Error ? error.message : error);
    return finish(config.redirectUri, "falha");
  }
}
