import { NextResponse, type NextRequest } from "next/server";
import { resolveRequestSiteOrigin } from "@/lib/seo";
import { getSocialSession } from "@/lib/social/auth";
import { getSupabaseConfig } from "@/lib/supabase";
import { authorizationUrl, createOAuthState, loadGoogleConfig, GOOGLE_STATE_COOKIE } from "@/lib/social/googleCalendar/oauth";

function redirectNoStore(url: URL) {
  const response = NextResponse.redirect(url);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function GET(request: NextRequest) {
  const requestOrigin = resolveRequestSiteOrigin(request.headers);
  const session = await getSocialSession();
  if (!session.authenticated || !session.email) {
    return redirectNoStore(new URL("/admin/login?next=%2Fadmin%2Fintegracoes%2Fgoogle", requestOrigin));
  }
  const config = await loadGoogleConfig(requestOrigin);
  if (!config || !getSupabaseConfig()) {
    return redirectNoStore(new URL("/admin/integracoes/google?oauth=config", requestOrigin));
  }
  if (new URL(config.redirectUri).origin !== requestOrigin) {
    return redirectNoStore(new URL("/admin/integracoes/google?oauth=origem", requestOrigin));
  }
  const { state, cookie } = createOAuthState(session.email, config.tokenKey);
  const response = redirectNoStore(new URL(authorizationUrl(config, state)));
  response.cookies.set(GOOGLE_STATE_COOKIE, cookie, {
    httpOnly: true, sameSite: "lax", secure: new URL(config.redirectUri).protocol === "https:",
    path: "/api/social/google/callback", maxAge: 600,
  });
  return response;
}
