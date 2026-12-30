import {
  assertLeadTime, IntegrationError, isPostStatus, OBJECT_ID, object,
  type ConnectedAccount, type ImageUpload, type ProviderPost, type PublishingProvider, type ScheduleInput,
} from "./contracts";

const API = "https://zernio.com/api/v1";
const AUTH_HOSTS = ["zernio.com", "www.zernio.com", "instagram.com", "www.instagram.com", "api.instagram.com"];
const POST_URL_HOSTS = ["instagram.com", "www.instagram.com"];
const DEFAULT_TIMEOUT_MS = 8_000;
const PUBLISH_NOW_TIMEOUT_MS = 50_000;

function trustedUrl(value: unknown, allowed: (host: string) => boolean): URL {
  const url = typeof value === "string" && URL.canParse(value) ? new URL(value) : null;
  if (!url || url.protocol !== "https:" || url.port || url.username || url.password || !allowed(url.hostname)) {
    throw new IntegrationError("unexpected_provider_response", 502);
  }
  return url;
}

function optionalPostUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || !value || !URL.canParse(value)) return undefined;
  const url = new URL(value);
  if (url.protocol !== "https:" || url.port || url.username || url.password || !POST_URL_HOSTS.includes(url.hostname)) {
    return undefined;
  }
  return url.href;
}

function optionalErrorMessage(...candidates: unknown[]): string | undefined {
  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue;
    const cleaned = candidate.replace(/\s+/g, " ").trim();
    if (cleaned) return cleaned.slice(0, 300);
  }
  return undefined;
}

function readPost(raw: unknown, externalId: string, accountId: string): ProviderPost {
  const post = object(raw);
  const targets = Array.isArray(post.platforms) ? post.platforms : [];
  const target = object(targets[0]);
  const targetId = typeof target.accountId === "string" ? target.accountId : object(target.accountId)._id;
  if (typeof post._id !== "string" || !OBJECT_ID.test(post._id) || post.externalId !== externalId ||
    !isPostStatus(post.status) || typeof post.updatedAt !== "string" || !Number.isFinite(Date.parse(post.updatedAt)) ||
    targets.length !== 1 || target.platform !== "instagram" || targetId !== accountId) {
    throw new IntegrationError("unexpected_provider_response", 502);
  }
  const platformPostUrl = optionalPostUrl(target.platformPostUrl);
  const errorMessage = optionalErrorMessage(target.errorMessage, target.error, post.errorMessage, post.error);
  return {
    id: post._id,
    status: post.status,
    updatedAt: new Date(post.updatedAt).toISOString(),
    ...(platformPostUrl ? { platformPostUrl } : {}),
    ...(errorMessage ? { errorMessage } : {}),
  };
}

export class ZernioRestProvider implements PublishingProvider {
  constructor(
    private readonly key: string,
    private readonly profileId: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  private async request(
    path: string,
    options: {
      method?: "GET" | "POST" | "PUT" | "DELETE";
      body?: unknown;
      id?: string;
      timeoutMs?: number;
      allowEmptyResponse?: boolean;
    } = {},
  ): Promise<Record<string, unknown>> {
    const { body, id, timeoutMs = DEFAULT_TIMEOUT_MS, allowEmptyResponse = false } = options;
    const method = options.method ?? (body === undefined ? "GET" : "POST");
    let response: Response;
    try {
      response = await this.fetcher(API + path, {
        method,
        headers: {
          Authorization: `Bearer ${this.key}`,
          Accept: "application/json",
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
          ...(id ? { "Idempotency-Key": id } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new IntegrationError("provider_unavailable", 503);
    }
    if (!response.ok) {
      const rawDelay = response.headers.get("retry-after");
      const delay = rawDelay && /^\d{1,6}$/.test(rawDelay) ? Number(rawDelay) : undefined;
      if (response.status === 402) throw new IntegrationError("provider_billing_required", 402);
      if (response.status === 429) throw new IntegrationError("provider_rate_limited", 429, delay);
      if (response.status === 404) throw new IntegrationError("provider_not_found", 404);
      if (response.status === 401 || response.status === 403) {
        throw new IntegrationError("provider_access_denied", 503);
      }
      if (response.status === 409) {
        const data = object(await response.json().catch(() => null));
        throw new IntegrationError(
          data.code === "idempotency_conflict" ? "provider_write_pending" : "provider_conflict", 409, delay,
        );
      }
      throw new IntegrationError("provider_request_failed", response.status >= 500 ? 502 : 422);
    }
    if (allowEmptyResponse && response.status === 204) {
      return {};
    }
    const data: unknown = await response.json().catch(() => null);
    if (data === null || Object.keys(object(data)).length === 0) {
      if (allowEmptyResponse) return {};
      throw new IntegrationError("unexpected_provider_response", 502);
    }
    return object(data);
  }

  /** The workspace's default profile (Zernio lists it first), used when ZERNIO_PROFILE_ID is not set. */
  async defaultProfileId(): Promise<string> {
    const result = await this.request("/profiles?limit=50");
    const profiles = Array.isArray(result.profiles) ? result.profiles.map(object) : [];
    const chosen = profiles.find(profile => profile.isDefault === true) ?? profiles[0];
    const id = chosen?._id;
    if (typeof id !== "string" || !OBJECT_ID.test(id)) throw new IntegrationError("provider_profile_missing", 503);
    return id;
  }

  async listAccounts(): Promise<ConnectedAccount[]> {
    const query = new URLSearchParams({
      profileId: this.profileId, platform: "instagram", status: "connected", excludeHidden: "true", limit: "100",
    });
    const accounts: ConnectedAccount[] = [];
    const seen = new Set<string>();
    for (;;) {
      const result = await this.request(`/accounts?${query}`);
      if (!Array.isArray(result.accounts)) throw new IntegrationError("unexpected_provider_response", 502);
      for (const entry of result.accounts) {
        const raw = object(entry);
        const profile = typeof raw.profileId === "string" ? raw.profileId : object(raw.profileId)._id;
        if (profile === this.profileId && raw.platform === "instagram" && raw.isActive === true &&
          raw.enabled !== false && raw.needsReconnection !== true &&
          typeof raw._id === "string" && OBJECT_ID.test(raw._id)) {
          accounts.push({ id: raw._id, username: typeof raw.username === "string" ? raw.username : "" });
        }
      }
      const next = object(result.pagination).nextCursor;
      if (next == null) return accounts;
      if (typeof next !== "string" || next.length > 2048 || seen.has(next) || seen.size >= 5) {
        throw new IntegrationError("unexpected_provider_response", 502);
      }
      seen.add(next);
      query.set("cursor", next);
    }
  }

  async connectUrl(callback: URL): Promise<URL> {
    const query = new URLSearchParams({
      profileId: this.profileId, redirect_url: callback.href, scopes: "posting", loginMethod: "instagram_login",
    });
    const result = await this.request(`/connect/instagram?${query}`);
    return trustedUrl(result.authUrl, host => AUTH_HOSTS.includes(host));
  }

  async canPost(accountId: string): Promise<boolean> {
    if (!OBJECT_ID.test(accountId)) return false;
    const result = await this.request(`/accounts/${accountId}/health`);
    return result.accountId === accountId && result.platform === "instagram" &&
      object(result.permissions).canPost === true && object(result.tokenStatus).valid === true &&
      result.status !== "error";
  }

  async upload(image: ImageUpload): Promise<string> {
    const filename = image.contentType === "image/jpeg" ? "slide.jpg" : "slide.png";
    const signed = await this.request("/media/presign", {
      body: { filename, contentType: image.contentType, size: image.bytes.length },
    });
    const upload = trustedUrl(signed.uploadUrl, host => host.endsWith(".r2.cloudflarestorage.com"));
    const media = trustedUrl(signed.publicUrl, host => host === "media.zernio.com");
    const response = await this.fetcher(upload, {
      method: "PUT",
      headers: { "Content-Type": image.contentType },
      body: new Uint8Array(image.bytes),
      redirect: "error",
      signal: AbortSignal.timeout(8_000),
    }).catch(() => null);
    if (!response?.ok) throw new IntegrationError("provider_upload_failed", 502);
    return media.href;
  }

  async schedule(input: Omit<ScheduleInput, "images" | "studioPostId">, media: string[]): Promise<ProviderPost> {
    const immediate = input.publishNow === true;
    const isStory = input.contentType === "story";
    if (!immediate) assertLeadTime(input.scheduledFor);
    const platformTarget = isStory
      ? { platform: "instagram", accountId: input.accountId, platformSpecificData: { contentType: "story" } }
      : { platform: "instagram", accountId: input.accountId };
    const result = await this.request("/posts", {
      id: input.id,
      ...(immediate ? { timeoutMs: PUBLISH_NOW_TIMEOUT_MS } : {}),
      body: {
        externalId: input.id,
        content: isStory ? "" : input.caption,
        platforms: [platformTarget],
        mediaItems: media.map(url => ({ type: "image", url })),
        ...(immediate ? { publishNow: true } : { scheduledFor: input.scheduledFor, timezone: "UTC" }),
      },
    });
    return readPost(result.post, input.id, input.accountId);
  }

  async reschedule(id: string, externalId: string, accountId: string, scheduledFor: string): Promise<ProviderPost> {
    if (!OBJECT_ID.test(id)) throw new IntegrationError("invalid_post_id");
    assertLeadTime(scheduledFor);
    const result = await this.request(`/posts/${id}`, {
      method: "PUT",
      body: { scheduledFor, timezone: "UTC", isDraft: false },
    });
    const post = readPost(result.post, externalId, accountId);
    if (post.id !== id) throw new IntegrationError("unexpected_provider_response", 502);
    return post;
  }

  async cancel(id: string): Promise<void> {
    if (!OBJECT_ID.test(id)) throw new IntegrationError("invalid_post_id");
    try {
      await this.request(`/posts/${id}`, { method: "DELETE", allowEmptyResponse: true });
    } catch (error) {
      // Treating 404 as already removed keeps cancel idempotent when the post was deleted directly in Zernio.
      if (error instanceof IntegrationError && error.code === "provider_not_found") return;
      throw error;
    }
  }

  async getPost(id: string, externalId: string, accountId: string): Promise<ProviderPost> {
    if (!OBJECT_ID.test(id)) throw new IntegrationError("invalid_post_id");
    const result = await this.request(`/posts/${id}`);
    const post = readPost(result.post, externalId, accountId);
    if (post.id !== id) throw new IntegrationError("unexpected_provider_response", 502);
    return post;
  }

  async findPost(externalId: string, accountId: string): Promise<ProviderPost | null> {
    const query = new URLSearchParams({ externalId, profileId: this.profileId, view: "summary", limit: "2" });
    const result = await this.request(`/posts?${query}`);
    if (!Array.isArray(result.posts)) throw new IntegrationError("unexpected_provider_response", 502);
    if (result.posts.length > 1) throw new IntegrationError("ambiguous_provider_post", 409);
    return result.posts.length === 0 ? null : readPost(result.posts[0], externalId, accountId);
  }
}
