import { getSocialSession, hasValidWebhookToken } from "@/lib/social/auth";
import { DEFAULT_WORKSPACE_ID } from "./scope";

/** Workspace of the signed-in session, or null when nobody (or nobody with a workspace) is signed in. */
export async function sessionWorkspaceId(): Promise<string | null> {
  const session = await getSocialSession();
  return session.authenticated && session.workspace ? session.workspace.id : null;
}

/**
 * Workspace a request acts on. Automations that use SOCIAL_WEBHOOK_SECRET have no session and keep acting on
 * the `default` workspace, as they did before workspaces existed; everyone else acts on their session's one.
 */
export async function requestWorkspaceId(request: Request): Promise<string | null> {
  if (hasValidWebhookToken(request)) return DEFAULT_WORKSPACE_ID;
  return sessionWorkspaceId();
}
