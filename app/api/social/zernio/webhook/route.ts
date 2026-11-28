import { IntegrationError, OBJECT_ID } from "@/lib/social/zernio/contracts";
import { boundedBody, createStore, NO_STORE, reportError } from "@/lib/social/zernio/server";
import { readPublicationEvent } from "@/lib/social/zernio/webhook";

export async function POST(request: Request) {
  try {
    const secret = process.env.ZERNIO_WEBHOOK_SECRET?.trim();
    const profileId = process.env.ZERNIO_PROFILE_ID?.trim();
    if (!secret || !profileId || !OBJECT_ID.test(profileId)) {
      throw new IntegrationError("webhook_unconfigured", 503);
    }
    const raw = await boundedBody(request, 512 * 1024);
    const event = readPublicationEvent(raw, request.headers.get("x-zernio-signature") ??
      request.headers.get("x-late-signature"), secret, profileId);
    if (event) await createStore(profileId).recordEvent(event);
    return new Response(null, { status: 204, headers: NO_STORE });
  } catch (error) {
    return reportError("webhook", error);
  }
}
