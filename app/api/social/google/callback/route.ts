import { NextResponse, type NextRequest } from "next/server";
import { getSocialSession } from "@/lib/social/auth";
import { listWritableCalendars } from "@/lib/social/googleCalendar/client";
import { loadGoogleConfig, GOOGLE_STATE_COOKIE, verifyOAuthState, exchangeCode, encryptRefreshToken } from "@/lib/social/googleCalendar/oauth";
import { GoogleStorageMissingError, saveGoogleConnection } from "@/lib/social/googleCalendar/store";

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
  const session = await getSocialSession();
  const config = await loadGoogleConfig();
  if (!config) return NextResponse.json({ error: "Integração Google ainda não configurada." }, { status: 503 });
  if (new URL(config.redirectUri).origin !== request.nextUrl.origin) return NextResponse.json({ error: "Endereço de retorno inválido." }, { status: 403 });
  if (!session.authenticated || !session.email) return finish(config.redirectUri, "sessao");

  const state = request.nextUrl.searchParams.get("state");
  if (!verifyOAuthState(state, request.cookies.get(GOOGLE_STATE_COOKIE)?.value, session.email, config.tokenKey)) {
    return finish(config.redirectUri, "estado");
  }
  if (request.nextUrl.searchParams.get("error")) return finish(config.redirectUri, "cancelado");
  const code = request.nextUrl.searchParams.get("code");
  if (!code || code.length > 4096) return finish(config.redirectUri, "resposta");

  try {
    const { accessToken, refreshToken } = await exchangeCode(config, code);
    const calendars = await listWritableCalendars(accessToken);
    const account = calendars.find(item => item.primary)?.id ?? "Conta Google conectada";
    await saveGoogleConnection(session.email, encryptRefreshToken(refreshToken, session.email, config.tokenKey), account);
    return finish(config.redirectUri, "conectado");
  } catch (error) {
    return finish(config.redirectUri, error instanceof GoogleStorageMissingError ? "tabela" : "falha");
  }
}
