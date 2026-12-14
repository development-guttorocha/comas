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
  "termos", "privacidade", "login", "logout", "entrar", "sair", "site", "sites", "app", "static", "public", "assets", "media",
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
