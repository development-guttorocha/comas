import { createHash } from "node:crypto";
import sharp from "sharp";
import { assertLeadTime, IntegrationError, RETRY_WINDOW_MS, type ContentType, type ImageUpload, type PublishingProvider, type ScheduleInput } from "./contracts";
import type { ScheduleStore } from "./store";

const SERVER_JPEG_QUALITY = 84;

export async function prepareImage(file: File, contentType: ContentType = "feed"): Promise<ImageUpload> {
  try {
    const raw = Buffer.from(await file.arrayBuffer());
    const image = sharp(raw, { limitInputPixels: 12_000_000 });
    const { format, pages = 1, hasAlpha = false } = await image.metadata();
    if (pages !== 1 || `image/${format}` !== file.type) {
      throw new IntegrationError("invalid_images");
    }
    let outputFormat: "jpeg" | "png" = format === "jpeg" ? "jpeg" : "png";
    if (outputFormat === "png") {
      const opaque = !hasAlpha || (await sharp(raw, { limitInputPixels: 12_000_000 }).stats()).isOpaque;
      if (opaque) outputFormat = "jpeg";
    }
    // Re-encoding validates the pixels, removes original metadata and shrinks opaque PNGs to JPEG.
    const oriented = image.autoOrient();
    const { data, info } = await (outputFormat === "jpeg"
      ? (hasAlpha ? oriented.flatten({ background: "#ffffff" }) : oriented).jpeg({ quality: SERVER_JPEG_QUALITY, mozjpeg: true })
      : oriented.png()
    ).toBuffer({ resolveWithObject: true });
    const ratio = info.width / info.height;
    // Feed aceita de 4:5 a 1.91:1; Stories 9:16 (0.5625) aceita vertical com folga de arredondamento.
    const ratioOk = contentType === "story"
      ? ratio >= 0.5 && ratio <= 0.65
      : ratio >= 0.795 && ratio <= 1.92;
    if (data.length > 8_000_000 || !ratioOk) throw new IntegrationError("invalid_images");
    return { bytes: data, contentType: outputFormat === "jpeg" ? "image/jpeg" : "image/png" };
  } catch {
    throw new IntegrationError("invalid_images");
  }
}

function assertImmediateOutcome(publishNow: boolean | undefined, status: string) {
  if (publishNow && (status === "failed" || status === "cancelled")) {
    throw new IntegrationError("provider_publish_failed", 502);
  }
}

export async function schedulePost(
  input: ScheduleInput,
  provider: PublishingProvider,
  store: ScheduleStore,
  targetId: string,
) {
  if (input.accountId !== targetId) throw new IntegrationError("account_not_enabled", 403);
  if (!input.publishNow) assertLeadTime(input.scheduledFor);
  const contentType: ContentType = input.contentType === "story" ? "story" : "feed";
  const hashes: string[] = [];
  const images: ImageUpload[] = [];
  for (const file of input.images) {
    hashes.push(createHash("sha256").update(Buffer.from(await file.arrayBuffer())).digest("hex"));
    images.push(await prepareImage(file, contentType));
  }
  const hash = createHash("sha256").update(JSON.stringify([
    input.studioPostId,
    input.accountId,
    contentType,
    input.publishNow ? "publish_now" : input.scheduledFor,
    contentType === "story" ? "" : input.caption,
    hashes,
  ])).digest("hex");

  const accounts = await provider.listAccounts();
  if (!accounts.some(account => account.id === input.accountId) || !(await provider.canPost(input.accountId))) {
    throw new IntegrationError("account_not_connected", 409);
  }
  // Persist intent before sending anything that could create a scheduled or immediate publication.
  const intent = await store.reserve(input, hash);
  if (intent.remote_id) {
    const existing = await store.status(input.id);
    assertImmediateOutcome(input.publishNow, existing.status);
    return existing;
  }
  const recovered = await provider.findPost(input.id, input.accountId);
  if (recovered) {
    await store.save(input.id, recovered);
    const reconciled = await store.status(input.id);
    assertImmediateOutcome(input.publishNow, reconciled.status);
    return recovered.platformPostUrl ? { ...reconciled, platformPostUrl: recovered.platformPostUrl } : reconciled;
  }
  if (Date.now() - Date.parse(intent.created_at) >= RETRY_WINDOW_MS) {
    throw new IntegrationError("schedule_requires_reconciliation", 409);
  }
  const urls: string[] = [];
  // Limit parallel uploads while retaining the exact exported slide order.
  for (let offset = 0; offset < images.length; offset += 4) {
    urls.push(...await Promise.all(images.slice(offset, offset + 4).map(image => provider.upload(image))));
  }
  if (Date.now() - Date.parse(intent.created_at) >= RETRY_WINDOW_MS) {
    throw new IntegrationError("schedule_requires_reconciliation", 409);
  }
  const remote = await provider.schedule(input, urls);
  await store.save(input.id, remote);
  const current = await store.status(input.id);
  assertImmediateOutcome(input.publishNow, current.status);
  return remote.platformPostUrl ? { ...current, platformPostUrl: remote.platformPostUrl } : current;
}

export async function refreshPost(id: string, provider: PublishingProvider, store: ScheduleStore) {
  const intent = await store.find(id);
  const remote = intent.remote_id
    ? await provider.getPost(intent.remote_id, id, intent.account_id)
    : await provider.findPost(id, intent.account_id);
  if (remote) await store.save(id, remote);
  const current = await store.status(id);
  return {
    ...current,
    ...(remote?.platformPostUrl ? { platformPostUrl: remote.platformPostUrl } : {}),
    ...(remote?.errorMessage ? { errorMessage: remote.errorMessage } : {}),
  };
}

const IMMUTABLE_STATUSES = new Set(["published", "publishing", "cancelled"]);

export async function reschedulePost(
  id: string,
  scheduledFor: string,
  provider: PublishingProvider,
  store: ScheduleStore,
) {
  assertLeadTime(scheduledFor);
  const intent = await store.find(id);
  const current = await store.status(id);
  if (IMMUTABLE_STATUSES.has(current.status)) {
    throw new IntegrationError("schedule_not_mutable", 409);
  }
  let remoteId = intent.remote_id;
  if (!remoteId) {
    const recovered = await provider.findPost(id, intent.account_id);
    if (!recovered) throw new IntegrationError("schedule_requires_reconciliation", 409);
    await store.save(id, recovered);
    remoteId = recovered.id;
  }
  const remote = await provider.reschedule(remoteId, id, intent.account_id, scheduledFor);
  if (!store.reschedule) throw new IntegrationError("schedule_storage_unavailable", 503);
  await store.reschedule(id, scheduledFor, remote);
  const updated = await store.status(id);
  return remote.errorMessage ? { ...updated, errorMessage: remote.errorMessage } : updated;
}

export async function cancelPost(id: string, provider: PublishingProvider, store: ScheduleStore) {
  const intent = await store.find(id);
  const current = await store.status(id);
  if (current.status === "cancelled") return current;
  if (current.status === "published" || current.status === "publishing") {
    throw new IntegrationError("schedule_not_mutable", 409);
  }
  let remoteId = intent.remote_id;
  if (!remoteId) {
    const recovered = await provider.findPost(id, intent.account_id);
    if (recovered) {
      await store.save(id, recovered);
      remoteId = recovered.id;
    }
  }
  if (remoteId) {
    await provider.cancel(remoteId);
  }
  if (!store.markCancelled) throw new IntegrationError("schedule_storage_unavailable", 503);
  await store.markCancelled(id, new Date().toISOString());
  return store.status(id);
}

export class PartialCancelError extends Error {
  constructor(
    public readonly failed: Array<{ id: string; contentType: ContentType; scheduledFor: string }>,
    public readonly cancelledIds: string[],
  ) {
    super("instagram_cancel_failed");
  }
}

export async function cancelActiveSchedulesForPost(
  studioPostId: string,
  provider: PublishingProvider,
  store: ScheduleStore,
) {
  if (!store.listActiveForPost) return [];
  const active = await store.listActiveForPost(studioPostId);
  const cancelled = [];
  const failed: Array<{ id: string; contentType: ContentType; scheduledFor: string }> = [];
  for (const item of active) {
    try {
      cancelled.push(await cancelPost(item.id, provider, store));
    } catch {
      failed.push({
        id: item.id,
        contentType: item.contentType === "story" ? "story" : "feed",
        scheduledFor: item.scheduledFor,
      });
    }
  }
  if (failed.length > 0) {
    throw new PartialCancelError(failed, cancelled.map(item => item.id));
  }
  return cancelled;
}
