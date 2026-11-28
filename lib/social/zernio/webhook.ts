import { createHmac, timingSafeEqual } from "node:crypto";
import { IntegrationError, OBJECT_ID, object } from "./contracts";
import type { PublicationEvent } from "./store";

const EVENTS = {
  "post.scheduled": "scheduled",
  "post.published": "published",
  "post.partial": "partial",
  "post.failed": "failed",
  "post.cancelled": "cancelled",
} as const;

export function readPublicationEvent(
  raw: Buffer, signature: string | null, secret: string, profileId: string,
): PublicationEvent | null {
  if (!signature || !/^[a-f0-9]{64}$/.test(signature) ||
    !timingSafeEqual(createHmac("sha256", secret).update(raw).digest(), Buffer.from(signature, "hex"))) {
    throw new IntegrationError("invalid_webhook_signature", 401);
  }

  let payload: Record<string, unknown>;
  try {
    payload = object(JSON.parse(raw.toString("utf8")));
  } catch {
    throw new IntegrationError("invalid_webhook");
  }

  const event = payload.event;
  if (payload.test === true || typeof event !== "string" || !Object.hasOwn(EVENTS, event)) return null;
  if (!Array.isArray(payload.profiles) || !payload.profiles.some(profile => object(profile).id === profileId)) {
    return null;
  }

  const post = object(payload.post);
  const remoteId = post.id ?? post._id;
  const platforms = Array.isArray(post.platforms) ? post.platforms : [];
  if (platforms.length !== 1) return null;
  const target = object(platforms[0]);
  if (target.platform !== "instagram") return null;
  if (typeof payload.id !== "string" || !/^[\w-]{1,128}$/.test(payload.id) ||
    typeof remoteId !== "string" || !OBJECT_ID.test(remoteId) ||
    typeof target.accountId !== "string" || !OBJECT_ID.test(target.accountId) ||
    typeof payload.timestamp !== "string" || !Number.isFinite(Date.parse(payload.timestamp))) {
    throw new IntegrationError("invalid_webhook");
  }

  return {
    id: payload.id,
    remote_id: remoteId,
    account_id: target.accountId,
    status: EVENTS[event as keyof typeof EVENTS],
    occurred_at: new Date(payload.timestamp).toISOString(),
  };
}
