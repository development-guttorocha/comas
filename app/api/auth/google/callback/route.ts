import { NextResponse, type NextRequest } from "next/server";
import { resolveRequestSiteOrigin } from "@/lib/seo";
import { completeVerifiedLogin, sanitizeNextPath, setSessionCookie } from "@/lib/social/auth";
import {
  exchangeLoginCode,
  GOOGLE_LOGIN_CALLBACK_PATH,
  GOOGLE_LOGIN_STATE_COOKIE,
  GoogleLoginError,
  loadGoogleLoginConfig,
  verifyLoginState,
} from "@/lib/social/googleLogin";

function backToLogin(origin: string, erro: string, next = "/admin/estudio") {
  const url = new URL("/admin/login", origin);
  url.searchParams.set("next", next);
  url.searchParams.set("erro", erro);
  const res = NextResponse.redirect(url);
  res.headers.set("Cache-Control", "no-store");
  res.cookies.set(GOOGLE_LOGIN_STATE_COOKIE, "", { path: GOOGLE_LOGIN_CALLBACK_PATH, maxAge: 0 });
  return res;
}

/** Google sends the person back here: check the state, read the verified e-mail and open the session. */
export async function GET(request: NextRequest) {
  const origin = resolveRequestSiteOrigin(request.headers);
  const config = await loadGoogleLoginConfig(origin);
  if (!config) return backToLogin(origin, "google_config");

  const params = request.nextUrl.searchParams;
  const saved = verifyLoginState(params.get("state"), request.cookies.get(GOOGLE_LOGIN_STATE_COOKIE)?.value, config.stateKey);
  if (saved === null) return backToLogin(origin, "google_estado");
  const next = sanitizeNextPath(saved);
  if (params.get("error")) return backToLogin(origin, "google_cancelado", next);
  const code = params.get("code");
  if (!code || code.length > 4096) return backToLogin(origin, "google_resposta", next);

  try {
    const email = await exchangeLoginCode(config, code);
    const { hydrateExtraAdminEmails } = await import("@/lib/admin/apiKeys");
    await hydrateExtraAdminEmails(false);
    const { workspaceId } = await completeVerifiedLogin(email);
    const res = NextResponse.redirect(new URL(next, origin));
    res.headers.set("Cache-Control", "no-store");
    res.cookies.set(GOOGLE_LOGIN_STATE_COOKIE, "", { path: GOOGLE_LOGIN_CALLBACK_PATH, maxAge: 0 });
    setSessionCookie(res, email, { workspaceId, member: true });
    return res;
  } catch (error) {
    if (error instanceof GoogleLoginError) return backToLogin(origin, "google_falha", next);
    return backToLogin(origin, "google_nao_autorizado", next);
  }
}
