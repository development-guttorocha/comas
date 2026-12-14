import { NextResponse, type NextRequest } from "next/server";
import { clearSessionCookie, isRequestSocialAuthenticated, sanitizeNextPath } from "@/lib/social/auth";
import { isPlatformPath, shortSiteHost } from "@/lib/workspaces/sitePath";

/** Where the platform lives (izibizi.app): the short site domain sends everything that is not a site there. */
function platformOrigin(shortHost: string): string {
  const fallback = "https://izibizi.app";
  const site = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (!site || !/^https?:\/\/[^/\s]+$/i.test(site)) return fallback;
  // Never send the short domain back to itself.
  return new URL(site).hostname.replace(/^www\./, "") === shortHost ? fallback : site;
}

function requestHost(request: NextRequest): string {
  const raw = request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
  return raw.split(",")[0]!.trim().toLowerCase().replace(/:\d+$/, "").replace(/^www\./, "");
}

export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // izbz.app/<espaço> is a site; izbz.app itself, the admin and the legal pages belong to the platform domain.
  const shortHost = shortSiteHost();
  if (shortHost && requestHost(request) === shortHost && isPlatformPath(pathname)) {
    return NextResponse.redirect(new URL(`${pathname}${request.nextUrl.search}`, platformOrigin(shortHost)), 308);
  }

  if (pathname === "/admin/login") {
    if (request.nextUrl.searchParams.get("revoked") === "1") {
      const res = NextResponse.next();
      clearSessionCookie(res);
      return res;
    }
    if (isRequestSocialAuthenticated(request)) {
      const destination = sanitizeNextPath(request.nextUrl.searchParams.get("next"));
      return NextResponse.redirect(new URL(destination, request.url));
    }
    return NextResponse.next();
  }

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (!isRequestSocialAuthenticated(request)) {
      const loginUrl = new URL("/admin/login", request.url);
      const target = `${pathname}${request.nextUrl.search}`;
      if (target !== "/admin" && target !== "/admin/estudio") {
        loginUrl.searchParams.set("next", target);
      }
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
