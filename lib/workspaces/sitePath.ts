// Pure helpers, safe to import in client components.
const DEFAULT_WORKSPACE_ID = "default";

/**
 * Each workspace's site also lives under a path of the platform domain: `/texto-em-ciclo` for the default
 * workspace and `/<id>` for the others. A domain linked in Espaços keeps serving the site at its root.
 */
export const DEFAULT_WORKSPACE_PATH = "texto-em-ciclo";

/** First path segments the app already uses, or keeps for itself; no workspace may take one as its id. */
export const RESERVED_WORKSPACE_PATHS = new Set([
  "admin", "api", "p", "w", "comas", "default", DEFAULT_WORKSPACE_PATH,
  "termos", "privacidade", "pedir-espaco", "login", "logout", "entrar", "sair", "site", "sites", "app", "static", "public", "assets", "media",
  "_next", "favicon", "robots", "sitemap", "manifest", "icon", "apple-icon", "opengraph-image",
]);


export function isReservedWorkspaceId(id: string): boolean {
  return RESERVED_WORKSPACE_PATHS.has(id.toLowerCase());
}

/** The path segment a workspace's site lives under. */
export function workspacePath(ws: string): string {
  return ws === DEFAULT_WORKSPACE_ID ? DEFAULT_WORKSPACE_PATH : ws;
}

/** Base for links to a workspace's site under the platform domain ("/teste-gutto"). */
export function workspaceSiteBase(ws: string): string {
  return `/${workspacePath(ws)}`;
}

/**
 * Optional short domain for the sites (`izbz.app`): `izbz.app/<espaço>` serves the same pages as
 * `<plataforma>/<espaço>`. Set NEXT_PUBLIC_SHORT_SITE_HOST in the deploy once the domain points to it.
 */
export function shortSiteHost(env: Record<string, string | undefined> = { NEXT_PUBLIC_SHORT_SITE_HOST: process.env.NEXT_PUBLIC_SHORT_SITE_HOST }): string {
  const raw = (env.NEXT_PUBLIC_SHORT_SITE_HOST ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(raw) ? raw : "";
}

/**
 * The address to share for a site path. A workspace path ("/teste-gutto", "/teste-gutto/links") goes on the
 * short domain when there is one; anything else stays on `origin` (or relative without one).
 */
export function publicSiteUrl(path: string, origin = "", host = shortSiteHost()): string {
  return host && path.startsWith("/") && !isPlatformPath(path.split(/[?#]/)[0]!) ? `https://${host}${path}` : `${origin}${path}`;
}

/** Whether a path's first segment belongs to the platform (admin, legal pages, old /p/ links) and not to a site. */
export function isPlatformPath(pathname: string): boolean {
  const first = pathname.split("/")[1] ?? "";
  return first === "" || (RESERVED_WORKSPACE_PATHS.has(first) && first !== DEFAULT_WORKSPACE_PATH);
}
