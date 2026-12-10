import { IntegrationError } from "@/lib/social/zernio/contracts";
import { boundedBody, createStore, loadZernioConfig, NO_STORE, reportError } from "@/lib/social/zernio/server";
import { readPublicationEvent } from "@/lib/social/zernio/webhook";

export async function POST(request: Request) {
  try {
    const config = await loadZernioConfig();
    const secret = process.env.ZERNIO_WEBHOOK_SECRET?.trim();
    if (!secret || !config) throw new IntegrationError("webhook_unconfigured", 503);
    const { profileId } = config;
    const raw = await boundedBody(request, 512 * 1024);
    const event = readPublicationEvent(raw, request.headers.get("x-zernio-signature") ??
      request.headers.get("x-late-signature"), secret, profileId);
    if (event) await createStore(profileId).recordEvent(event);
    return new Response(null, { status: 204, headers: NO_STORE });
  } catch (error) {
    return reportError("webhook", error);
  }
}
