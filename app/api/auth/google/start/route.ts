import { NextResponse, type NextRequest } from "next/server";
import { resolveRequestSiteOrigin } from "@/lib/seo";
import { sanitizeNextPath } from "@/lib/social/auth";
import {
  createLoginState,
  GOOGLE_LOGIN_CALLBACK_PATH,
  GOOGLE_LOGIN_STATE_COOKIE,
  loadGoogleLoginConfig,
  loginAuthorizationUrl,
} from "@/lib/social/googleLogin";

/** "Entrar com Google": sends the browser to Google with a signed state cookie. */
export async function GET(request: NextRequest) {
  const origin = resolveRequestSiteOrigin(request.headers);
  const next = sanitizeNextPath(request.nextUrl.searchParams.get("next"));
  const config = await loadGoogleLoginConfig(origin);
  if (!config) {
    const back = new URL("/admin/login", origin);
    back.searchParams.set("next", next);
    back.searchParams.set("erro", "google_config");
    return NextResponse.redirect(back);
  }
  const { state, cookie } = createLoginState(next, config.stateKey);
  const res = NextResponse.redirect(loginAuthorizationUrl(config, state));
  res.headers.set("Cache-Control", "no-store");
  res.cookies.set(GOOGLE_LOGIN_STATE_COOKIE, cookie, {
    httpOnly: true,
    sameSite: "lax",
    secure: new URL(config.redirectUri).protocol === "https:",
    path: GOOGLE_LOGIN_CALLBACK_PATH,
    maxAge: 600,
  });
  return res;
}
