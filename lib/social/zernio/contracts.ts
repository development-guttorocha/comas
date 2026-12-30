export const OBJECT_ID = /^[a-f0-9]{24}$/i;
export const OPERATION_ID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
export const MIN_LEAD_MS = 10 * 60_000;
export const RETRY_WINDOW_MS = 23 * 60 * 60_000;
export const MAX_FORM_BYTES = 25 * 1024 * 1024;
export const MAX_CAPTION_LENGTH = 2200;

export function captionLength(caption: string): number {
  return Array.from(caption).length;
}

export function truncateCaption(caption: string, max = MAX_CAPTION_LENGTH): string {
  const chars = Array.from(caption);
  if (chars.length <= max) return caption;
  return chars.slice(0, max).join("").trimEnd();
}
export const CONTENT_TYPES = ["feed", "story"] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

export function isContentType(value: unknown): value is ContentType {
  return CONTENT_TYPES.some(item => item === value);
}

export const POST_STATUSES = [
  "draft", "pending_approval", "scheduled", "publishing", "published", "partial", "failed", "cancelled",
] as const;

export type PostStatus = (typeof POST_STATUSES)[number];
export type ConnectedAccount = { id: string; username: string };
export type ImageUpload = { bytes: Buffer; contentType: "image/jpeg" | "image/png" };
export type ProviderPost = {
  id: string;
  status: PostStatus;
  updatedAt: string;
  platformPostUrl?: string;
  errorMessage?: string;
};
export type ScheduleInput = {
  id: string;
  studioPostId: string;
  accountId: string;
  scheduledFor: string;
  publishNow?: boolean;
  contentType?: ContentType;
  caption: string;
  images: File[];
};

export interface PublishingProvider {
  listAccounts(): Promise<ConnectedAccount[]>;
  connectUrl(callback: URL): Promise<URL>;
  canPost(accountId: string): Promise<boolean>;
  upload(image: ImageUpload): Promise<string>;
  schedule(input: Omit<ScheduleInput, "images" | "studioPostId">, media: string[]): Promise<ProviderPost>;
  reschedule(id: string, externalId: string, accountId: string, scheduledFor: string): Promise<ProviderPost>;
  cancel(id: string): Promise<void>;
  getPost(id: string, externalId: string, accountId: string): Promise<ProviderPost>;
  findPost(externalId: string, accountId: string): Promise<ProviderPost | null>;
}

export class IntegrationError extends Error {
  constructor(
    readonly code: string,
    readonly status = 400,
    readonly retryAfter?: number,
  ) {
    super(code);
  }
}

export function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export function isPostStatus(value: unknown): value is PostStatus {
  return POST_STATUSES.some(status => status === value);
}

export function assertLeadTime(scheduledFor: string, now = Date.now()) {
  if (!(Date.parse(scheduledFor) >= now + MIN_LEAD_MS)) {
    throw new IntegrationError("insufficient_schedule_lead");
  }
}

const ISO_DATE_TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/;

function parseIsoInstant(date: FormDataEntryValue | null): string | null {
  if (typeof date !== "string" || !ISO_DATE_TIME.test(date) || !Number.isFinite(Date.parse(date))) {
    return null;
  }
  // Date.parse normalizes impossible calendar dates such as February 30.
  const day = date.slice(0, 10);
  if (new Date(day + "T00:00:00Z").toISOString().slice(0, 10) !== day) {
    return null;
  }
  return new Date(date).toISOString();
}

export function parseReschedule(body: unknown): { scheduledFor: string } {
  const data = object(body);
  const raw = typeof data.scheduledFor === "string" ? data.scheduledFor : null;
  const scheduledFor = parseIsoInstant(raw);
  if (!scheduledFor) {
    throw new IntegrationError("invalid_schedule");
  }
  return { scheduledFor };
}

export function parseSchedule(form: FormData, now = Date.now()): ScheduleInput {
  const [id, studioPostId, accountId, date, caption, confirmation, rawContentType] = [
    "id", "studioPostId", "accountId", "scheduledFor", "caption", "confirm", "contentType",
  ].map(field => form.get(field));
  const publishNow = confirmation === "publish_now";
  const contentType: ContentType = rawContentType === null || rawContentType === ""
    ? "feed"
    : (isContentType(rawContentType) ? rawContentType : (() => { throw new IntegrationError("invalid_schedule"); })());
  if (
    typeof id !== "string" || !OPERATION_ID.test(id) ||
    typeof studioPostId !== "string" || !/^[\w-]{1,128}$/.test(studioPostId) ||
    typeof accountId !== "string" || !OBJECT_ID.test(accountId) ||
    typeof caption !== "string" ||
    (confirmation !== "schedule" && !publishNow)
  ) {
    throw new IntegrationError("invalid_schedule");
  }
  const normalizedCaption = contentType === "story" ? "" : caption;
  if (contentType === "feed" && captionLength(normalizedCaption) > MAX_CAPTION_LENGTH) {
    throw new IntegrationError("caption_too_long");
  }
  const scheduledFor = publishNow && (date === null || date === "")
    ? new Date(now).toISOString()
    : parseIsoInstant(date);
  if (!scheduledFor) {
    throw new IntegrationError("invalid_schedule");
  }
  const images = form.getAll("images");
  const maxImages = contentType === "story" ? 1 : 20;
  if (images.length < 1 || images.length > maxImages ||
    !images.every((file): file is File =>
      typeof file !== "string" && file.size > 0 && ["image/jpeg", "image/png"].includes(file.type))) {
    throw new IntegrationError("invalid_images");
  }
  if (images.reduce((total, file) => total + file.size, 0) > MAX_FORM_BYTES) {
    throw new IntegrationError("images_too_large", 413);
  }
  return {
    id,
    studioPostId,
    accountId,
    scheduledFor,
    ...(publishNow ? { publishNow: true } : {}),
    contentType,
    caption: normalizedCaption,
    images,
  };
}
