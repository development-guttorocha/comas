import path from "node:path";

/**
 * How each store keeps one workspace's data apart from another's.
 *
 * - `social_settings` rows: the `default` workspace keeps today's ids (`site_pages`, `media_library`…), so no
 *   data has to move; any other workspace uses `<workspace>:<key>`.
 * - Local files (development without Supabase): `default` keeps `.social-studio/<file>`; others live in
 *   `.social-studio/ws/<workspace>/<file>`.
 * - Tables with rows (posts, documents, Zernio) carry a `workspace_id` column; see `workspaceFilter`.
 */

export const DEFAULT_WORKSPACE_ID = "default";
const WORKSPACE_ID = /^[a-z0-9][a-z0-9-]{1,47}$/;

/** Throws on anything that is not a workspace id, so it can be put in a query string or a path safely. */
export function assertWorkspaceId(workspaceId: string): string {
  if (typeof workspaceId !== "string" || !WORKSPACE_ID.test(workspaceId)) {
    throw new Error("Espaço inválido.");
  }
  return workspaceId;
}

export function settingsRowId(workspaceId: string, key: string): string {
  assertWorkspaceId(workspaceId);
  return workspaceId === DEFAULT_WORKSPACE_ID ? key : `${workspaceId}:${key}`;
}

export function localStudioFile(workspaceId: string, fileName: string): string {
  assertWorkspaceId(workspaceId);
  return workspaceId === DEFAULT_WORKSPACE_ID
    ? path.join(process.cwd(), ".social-studio", fileName)
    : path.join(process.cwd(), ".social-studio", "ws", workspaceId, fileName);
}

/** PostgREST filter for row tables: `workspace_id=eq.<id>`. */
export function workspaceFilter(workspaceId: string): string {
  return `workspace_id=eq.${assertWorkspaceId(workspaceId)}`;
}
