import { NextResponse, type NextRequest } from "next/server";
import { getSocialSession } from "@/lib/social/auth";
import { getSupabaseConfig } from "@/lib/supabase";
import { authorizationUrl, createOAuthState, loadGoogleConfig, GOOGLE_STATE_COOKIE } from "@/lib/social/googleCalendar/oauth";

export async function GET(request: NextRequest) {
  const session = await getSocialSession();
  if (!session.authenticated || !session.email) return NextResponse.json({ error: "Entre novamente no Comas." }, { status: 401 });
  const config = await loadGoogleConfig();
  if (!config || !getSupabaseConfig()) return NextResponse.json({ error: "Integração Google ainda não configurada." }, { status: 503 });
  if (new URL(config.redirectUri).origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "O endereço de retorno Google não corresponde ao Comas." }, { status: 503 });
  }
  const { state, cookie } = createOAuthState(session.email, config.tokenKey);
  const response = NextResponse.redirect(authorizationUrl(config, state));
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(GOOGLE_STATE_COOKIE, cookie, {
    httpOnly: true, sameSite: "lax", secure: new URL(config.redirectUri).protocol === "https:",
    path: "/api/social/google/callback", maxAge: 600,
  });
  return response;
}
