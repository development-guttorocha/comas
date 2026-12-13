import { getRuntimeEnvSafe } from "@/lib/admin/apiKeys";
import { IntegrationError } from "@/lib/social/zernio/contracts";
import { assertWorkspaceId, DEFAULT_WORKSPACE_ID } from "@/lib/workspaces/scope";
import { boundedBody, createStore, loadZernioConfig, NO_STORE, reportError } from "@/lib/social/zernio/server";
import { readPublicationEvent } from "@/lib/social/zernio/webhook";

/**
 * Each workspace registers its own webhook in Zernio: `/api/social/zernio/webhook?espaco=<id>`, signed with the
 * ZERNIO_WEBHOOK_SECRET saved in that workspace's Conexões. Without `espaco` it is the default workspace's.
 */
export async function POST(request: Request) {
  try {
    const rawWorkspace = new URL(request.url).searchParams.get("espaco") ?? DEFAULT_WORKSPACE_ID;
    let workspaceId: string;
    try {
      workspaceId = assertWorkspaceId(rawWorkspace);
    } catch {
      throw new IntegrationError("webhook_unconfigured", 404);
    }
    const config = await loadZernioConfig(workspaceId);
    const secret = (await getRuntimeEnvSafe(workspaceId)).ZERNIO_WEBHOOK_SECRET?.trim();
    if (!secret || !config) throw new IntegrationError("webhook_unconfigured", 503);
    const { profileId } = config;
    const raw = await boundedBody(request, 512 * 1024);
    const event = readPublicationEvent(raw, request.headers.get("x-zernio-signature") ??
      request.headers.get("x-late-signature"), secret, profileId);
    if (event) await createStore(config).recordEvent(event);
    return new Response(null, { status: 204, headers: NO_STORE });
  } catch (error) {
    return reportError("webhook", error);
  }
}
