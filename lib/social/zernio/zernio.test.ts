import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import sharp from "sharp";
import { assertLeadTime, captionLength, IntegrationError, MAX_CAPTION_LENGTH, parseReschedule, parseSchedule, truncateCaption, type ProviderPost, type PublishingProvider, type ScheduleInput } from "./contracts";
import { makeConnectState, validConnectState } from "./oauth";
import { ZernioRestProvider } from "./provider";
import { fitBlobsToBudget, formatPayloadMb, formatPayloadTooLargeError, ZERNIO_JPEG_QUALITY } from "./payload";
import { cancelActiveSchedulesForPost, cancelPost, prepareImage, refreshPost, reschedulePost, schedulePost } from "./schedule";
import { boundedBody, effectiveAccountId, readZernioEnv, requireSameOrigin, type ZernioConfig } from "./server";
import { SupabaseScheduleStore, type Intent, type ScheduleStore } from "./store";
import { readPublicationEvent } from "./webhook";

const profileId = "aaaaaaaaaaaaaaaaaaaaaaaa";
const accountId = "bbbbbbbbbbbbbbbbbbbbbbbb";
const providerId = "cccccccccccccccccccccccc";
const operationId = "f8474aef-cc08-4f3d-8e11-226a8ad07eb2";
const expected = { id: providerId, status: "scheduled", updatedAt: "2026-11-20T09:00:00.000Z" } satisfies ProviderPost;
const providerPost = {
  _id: expected.id, externalId: operationId, updatedAt: expected.updatedAt, status: expected.status,
  platforms: [{ platform: "instagram", accountId }],
};

test("browser mutations require the canonical Origin and request host", () => {
  const config: ZernioConfig = {
    key: "mock-key", profileId, accountId, origin: "https://comas.example",
    connectEnabled: false, schedulingEnabled: false,
  };
  const request = (origin: string, host: string) => new Request("http://localhost:3000/api/social/zernio/schedules", {
    method: "POST", headers: { origin, host },
  });
  assert.doesNotThrow(() => requireSameOrigin(request("https://comas.example", "comas.example"), config));
  assert.throws(() => requireSameOrigin(request("https://elsewhere.example", "comas.example"), config), { code: "invalid_origin" });
  assert.throws(() => requireSameOrigin(request("https://comas.example", "elsewhere.example"), config), { code: "invalid_origin" });
});

test("body bounds apply even without Content-Length", async () => {
  const request = new Request("https://comas.example", { method: "POST", body: "1234" });
  await assert.rejects(boundedBody(request, 3), { code: "payload_too_large" });
  const accepted = new Request("https://comas.example", { method: "POST", body: "123" });
  assert.equal((await boundedBody(accepted, 3)).toString(), "123");
});

test("REST validates account scope, requests hosted posting consent and uses the exact schedule contract", async () => {
  const dates = new Date(Date.now() + 30 * 60_000).toISOString();
  const returned = [
    { accounts: [
      { _id: accountId, profileId: { _id: profileId }, platform: "instagram", username: "example", isActive: true, accessToken: "private" },
      { _id: profileId, profileId: "bad", platform: "instagram", isActive: true },
    ] },
    { authUrl: "https://www.instagram.com/oauth/authorize?state=opaque" },
    { accountId, platform: "instagram", status: "warning", permissions: { canPost: true }, tokenStatus: { valid: true } },
    { post: providerPost },
    { posts: [providerPost] },
    { post: providerPost },
  ];
  const calls: { url: URL; init?: RequestInit }[] = [];
  const client = new ZernioRestProvider("test-key", profileId, async (input, init) => {
    calls.push({ url: new URL(String(input)), init });
    return Response.json(returned.shift());
  });

  assert.deepEqual(await client.listAccounts(), [{ id: accountId, username: "example" }]);
  assert.equal(calls[0].url.href, `https://zernio.com/api/v1/accounts?profileId=${profileId}&platform=instagram&status=connected&excludeHidden=true&limit=100`);
  const callback = new URL("https://comas.example/api/social/zernio/connect/callback?comas_nonce=opaque");
  assert.equal((await client.connectUrl(callback)).hostname, "www.instagram.com");
  assert.equal(calls[1].url.pathname, "/api/v1/connect/instagram");
  assert.equal(calls[1].url.searchParams.get("scopes"), "posting");
  assert.equal(calls[1].url.searchParams.get("redirect_url"), callback.href);
  assert.equal(await client.canPost(accountId), true);
  assert.equal(calls[2].url.pathname, `/api/v1/accounts/${accountId}/health`);
  const images = ["https://media.zernio.com/first.png", "https://media.zernio.com/second.png"];
  assert.deepEqual(await client.schedule({ id: operationId, accountId, caption: "Legenda", scheduledFor: dates }, images), expected);
  assert.equal(calls[3].url.pathname, "/api/v1/posts");
  assert.equal(calls[3].init?.method, "POST");
  assert.equal(new Headers(calls[3].init?.headers).get("Idempotency-Key"), operationId);
  assert.equal(new Headers(calls[3].init?.headers).get("authorization"), "Bearer test-key");
  assert.deepEqual(JSON.parse(String(calls[3].init?.body)), {
    externalId: operationId, content: "Legenda", platforms: [{ platform: "instagram", accountId }],
    mediaItems: images.map(url => ({ type: "image", url })), scheduledFor: dates, timezone: "UTC",
  });
  assert.deepEqual(await client.findPost(operationId, accountId), expected);
  assert.equal(calls[4].url.searchParams.get("externalId"), operationId);
  assert.deepEqual(await client.getPost(providerId, operationId, accountId), expected);
  assert.equal(calls[5].url.pathname, `/api/v1/posts/${providerId}`);
});

test("presigned upload sends only media headers and blocks unexpected URL hosts", async () => {
  const seen: RequestInit[] = [];
  const mock: typeof fetch = async (_input, init) => {
    if (init?.method === "PUT") {
      seen.push(init);
      return new Response(null, { status: 200 });
    }
    return Response.json({
      uploadUrl: "https://bucket.r2.cloudflarestorage.com/temp/valid?signature=test",
      publicUrl: "https://media.zernio.com/temp/photo.png",
    });
  };
  const provider = new ZernioRestProvider("test-key", profileId, mock);
  const image = { bytes: Buffer.from("bytes"), contentType: "image/png" } as const;
  assert.equal(await provider.upload(image), "https://media.zernio.com/temp/photo.png");
  assert.deepEqual(seen[0].headers, { "Content-Type": "image/png" });
  const rogue = new ZernioRestProvider("test-key", profileId,
    async () => Response.json({ uploadUrl: "https://r2.cloudflarestorage.com.bad.example/secret" }));
  await assert.rejects(rogue.upload(image), { code: "unexpected_provider_response" });
  const wrongOAuth = new ZernioRestProvider("test-key", profileId,
    async () => Response.json({ authUrl: "https://www.instagram.com.bad.example/login" }));
  await assert.rejects(wrongOAuth.connectUrl(new URL("https://comas.example")), { code: "unexpected_provider_response" });
});

test("provider billing, rate and concurrency responses expose safe codes without raw upstream content", async () => {
  for (const [status, code, expectedCode] of [
    [402, "workspace_billing_required", "provider_billing_required"],
    [429, "rate_limit", "provider_rate_limited"],
    [409, "idempotency_conflict", "provider_write_pending"],
  ] as const) {
    const client = new ZernioRestProvider("test-key", profileId,
      async () => Response.json({ code, error: "private provider diagnostics" }, { status, headers: { "retry-after": "7" } }));
    await assert.rejects(client.listAccounts(), (error: IntegrationError) =>
      error.code === expectedCode && error.status === status && !error.message.includes("private") &&
      (status === 402 || error.retryAfter === 7));
  }
});

test("the provider refuses dates that could become immediate publications before hitting the network", async () => {
  const client = new ZernioRestProvider("test-key", profileId, async () => assert.fail("network request"));
  await assert.rejects(client.schedule({
    id: operationId, accountId, caption: "", scheduledFor: new Date(Date.now() + 60_000).toISOString(),
  }, []), { code: "insufficient_schedule_lead" });
  assert.throws(() => assertLeadTime("invalid"), { code: "insufficient_schedule_lead" });
});

test("schedule input requires explicit confirmation and an absolute time, or publish_now", () => {
  const data = new FormData();
  data.set("id", operationId);
  data.set("studioPostId", "studio_post");
  data.set("accountId", accountId);
  data.set("caption", "");
  data.set("confirm", "schedule");
  data.set("scheduledFor", "2027-01-25T12:00:00-03:00");
  data.append("images", new Blob(["photo"], { type: "image/png" }), "photo.png");
  const scheduled = parseSchedule(data);
  assert.equal(scheduled.scheduledFor, "2027-01-25T15:00:00.000Z");
  assert.equal(scheduled.publishNow, undefined);

  data.set("confirm", "publish_now");
  data.delete("scheduledFor");
  const immediate = parseSchedule(data, Date.parse("2026-12-29T20:00:00.000Z"));
  assert.equal(immediate.publishNow, true);
  assert.equal(immediate.scheduledFor, "2026-12-29T20:00:00.000Z");

  data.set("scheduledFor", "invalid-date");
  assert.throws(() => parseSchedule(data), { code: "invalid_schedule" });

  data.set("confirm", "schedule");
  data.set("scheduledFor", "2027-01-25T12:00:00");
  assert.throws(() => parseSchedule(data), { code: "invalid_schedule" });
  data.set("scheduledFor", "2027-02-30T12:00:00Z");
  assert.throws(() => parseSchedule(data), { code: "invalid_schedule" });
  data.set("scheduledFor", "2027-01-25T12:00:00Z");
  data.delete("confirm");
  assert.throws(() => parseSchedule(data), { code: "invalid_schedule" });
});

test("parseSchedule rejects captions over 2200 code points with caption_too_long and truncateCaption preserves emoji boundaries", () => {
  const makeForm = (caption: string) => {
    const data = new FormData();
    data.set("id", operationId);
    data.set("studioPostId", "studio_post");
    data.set("accountId", accountId);
    data.set("caption", caption);
    data.set("confirm", "publish_now");
    data.append("images", new Blob(["photo"], { type: "image/jpeg" }), "slide-01.jpg");
    return data;
  };

  // 2200 code points including surrogate-pair emojis must pass (even though .length > 2200)
  const exactWithEmoji = "a".repeat(MAX_CAPTION_LENGTH - 2) + "✨🚀";
  assert.equal(captionLength(exactWithEmoji), MAX_CAPTION_LENGTH);
  assert.ok(exactWithEmoji.length > MAX_CAPTION_LENGTH);
  assert.equal(parseSchedule(makeForm(exactWithEmoji)).caption, exactWithEmoji);

  // 2201 code points must return specific caption_too_long (400), not generic invalid_schedule
  const tooLong = exactWithEmoji + "!";
  assert.equal(captionLength(tooLong), MAX_CAPTION_LENGTH + 1);
  assert.throws(
    () => parseSchedule(makeForm(tooLong)),
    (err: unknown) => err instanceof IntegrationError && err.code === "caption_too_long" && err.status === 400,
  );

  const trimmed = truncateCaption(tooLong);
  assert.equal(captionLength(trimmed), MAX_CAPTION_LENGTH);
  assert.equal(trimmed, exactWithEmoji);
  assert.equal(truncateCaption(exactWithEmoji), exactWithEmoji);
});

test("publishNow sends immediate REST payload, sanitizes platformPostUrl, reconciles retries and handles 207 outcomes", async () => {
  const seenBodies: Record<string, unknown>[] = [];
  const nextResponses: Array<{ status: number; body: unknown }> = [
    {
      status: 201,
      body: {
        post: {
          _id: providerId,
          externalId: operationId,
          updatedAt: "2026-12-29T20:00:10.000Z",
          status: "published",
          platforms: [{
            platform: "instagram",
            accountId,
            platformPostUrl: "https://www.instagram.com/p/C1234567890/",
          }],
        },
      },
    },
    {
      status: 201,
      body: {
        post: {
          _id: providerId,
          externalId: operationId,
          updatedAt: "2026-12-29T20:00:10.000Z",
          status: "published",
          platforms: [{
            platform: "instagram",
            accountId,
            platformPostUrl: "https://evil.example/p/phish",
          }],
        },
      },
    },
    {
      status: 207,
      body: {
        post: {
          _id: providerId,
          externalId: operationId,
          updatedAt: "2026-12-29T20:00:15.000Z",
          status: "scheduled",
          platforms: [{ platform: "instagram", accountId, status: "pending" }],
        },
      },
    },
    {
      status: 207,
      body: {
        post: {
          _id: providerId,
          externalId: operationId,
          updatedAt: "2026-12-29T20:00:20.000Z",
          status: "failed",
          platforms: [{ platform: "instagram", accountId, status: "failed", errorMessage: "upstream error" }],
        },
      },
    },
  ];

  const rest = new ZernioRestProvider("test-key", profileId, async (_input, init) => {
    seenBodies.push(JSON.parse(String(init?.body)));
    const next = nextResponses.shift()!;
    return Response.json(next.body, { status: next.status });
  });

  const immediateReq = {
    id: operationId,
    accountId,
    caption: "Agora!",
    scheduledFor: new Date().toISOString(),
    publishNow: true as const,
  };
  const published = await rest.schedule(immediateReq, ["https://media.zernio.com/now.png"]);
  assert.deepEqual(published, {
    id: providerId,
    status: "published",
    updatedAt: "2026-12-29T20:00:10.000Z",
    platformPostUrl: "https://www.instagram.com/p/C1234567890/",
  });
  assert.deepEqual(seenBodies[0], {
    externalId: operationId,
    content: "Agora!",
    platforms: [{ platform: "instagram", accountId }],
    mediaItems: [{ type: "image", url: "https://media.zernio.com/now.png" }],
    publishNow: true,
  });

  const untrustedUrl = await rest.schedule(immediateReq, ["https://media.zernio.com/now.png"]);
  assert.equal(untrustedUrl.platformPostUrl, undefined);

  const transient207 = await rest.schedule(immediateReq, ["https://media.zernio.com/now.png"]);
  assert.equal(transient207.status, "scheduled");

  const terminal207 = await rest.schedule(immediateReq, ["https://media.zernio.com/now.png"]);
  assert.equal(terminal207.status, "failed");

  // Full schedulePost orchestration: retry with later timestamp stays idempotent, and terminal 207 persists failure then throws 502.
  const slide = await image("green");
  let savedStatus: ProviderPost["status"] | null = null;
  let intent: Intent | null = null;
  let remote: ProviderPost | null = null;
  let uploads = 0;

  const store: ScheduleStore = {
    reserve: async (data, hash) => {
      intent ??= {
        id: data.id,
        account_id: data.accountId,
        studio_post_id: data.studioPostId,
        payload_hash: hash,
        created_at: new Date().toISOString(),
        remote_id: null,
        scheduled_for: data.scheduledFor,
      };
      if (intent.payload_hash !== hash) throw new IntegrationError("schedule_payload_changed", 409);
      return intent;
    },
    find: async () => intent!,
    save: async (_id, post) => {
      intent!.remote_id = post.id;
      savedStatus = post.status;
    },
    status: async () => ({
      status: savedStatus ?? "pending_confirmation",
      id: operationId,
      accountId,
      studioPostId: "studio_post",
      scheduledFor: intent!.scheduled_for,
      contentType: "feed" as const,
      statusUpdatedAt: "2026-12-29T20:00:10.000Z",
    }),
  };

  let failFirstNetwork = true;
  const provider: PublishingProvider = {
    listAccounts: async () => [{ id: accountId, username: "example" }],
    canPost: async () => true,
    connectUrl: async () => assert.fail("unexpected OAuth"),
    upload: async () => {
      uploads++;
      return "https://media.zernio.com/now.png";
    },
    schedule: async () => {
      remote = {
        id: providerId,
        status: "published",
        updatedAt: "2026-12-29T20:00:10.000Z",
        platformPostUrl: "https://www.instagram.com/p/C1234567890/",
      };
      if (failFirstNetwork) {
        failFirstNetwork = false;
        throw new IntegrationError("provider_unavailable", 503);
      }
      return remote;
    },
    getPost: async () => remote!,
    findPost: async () => remote,
    reschedule: async () => assert.fail("unexpected reschedule"),
    cancel: async () => assert.fail("unexpected cancel"),
  };

  const firstAttempt: ScheduleInput = {
    id: operationId,
    studioPostId: "studio_post",
    accountId,
    scheduledFor: "2026-12-29T20:00:00.000Z",
    publishNow: true,
    caption: "Legenda imediata",
    images: [slide],
  };
  await assert.rejects(schedulePost(firstAttempt, provider, store, accountId), { code: "provider_unavailable" });
  assert.equal(uploads, 1);

  // Retry 25s later (even if scheduledFor moved forward) matches payload_hash and reconciles via findPost without re-uploading.
  const retryResult = await schedulePost(
    { ...firstAttempt, scheduledFor: "2026-12-29T20:00:25.000Z" },
    provider,
    store,
    accountId,
  );
  assert.equal(retryResult.status, "published");
  assert.equal((retryResult as { platformPostUrl?: string }).platformPostUrl, "https://www.instagram.com/p/C1234567890/");
  assert.equal(uploads, 1);

  // Terminal 207 ("failed") persists remote_status="failed" in store before rejecting with 502 provider_publish_failed.
  intent = null;
  savedStatus = null;
  remote = null;
  await assert.rejects(
    schedulePost(firstAttempt, {
      ...provider,
      findPost: async () => null,
      schedule: async () => ({ id: providerId, status: "failed", updatedAt: "2026-12-29T20:01:00.000Z" }),
    }, store, accountId),
    { code: "provider_publish_failed", status: 502 },
  );
  assert.equal(savedStatus, "failed");
  assert.equal(intent!.remote_id, providerId);
});

async function image(pixel: string) {
  const bytes = await sharp({ create: { width: 40, height: 40, channels: 3, background: pixel } }).png().toBuffer();
  return new File([new Uint8Array(bytes)], "slide.png", { type: "image/png" });
}

test("timeout after provider create is reconciled before any new upload or publication", async () => {
  const input: ScheduleInput = {
    id: operationId, studioPostId: "studio_post", accountId, caption: "teste",
    scheduledFor: new Date(Date.now() + 30 * 60_000).toISOString(),
    images: await Promise.all([image("red"), image("blue")]),
  };
  let intent: Intent;
  let remote: ProviderPost | null = null;
  let creates = 0;
  let uploads = 0;
  const store: ScheduleStore = {
    reserve: async (data, hash) => {
      intent ??= {
        id: data.id, account_id: data.accountId, studio_post_id: data.studioPostId, payload_hash: hash,
        created_at: new Date().toISOString(), remote_id: null, scheduled_for: data.scheduledFor,
      };
      if (intent.payload_hash !== hash) throw new IntegrationError("schedule_payload_changed", 409);
      return intent;
    },
    find: async () => intent,
    save: async (_id, post) => { intent.remote_id = post.id; },
    status: async () => ({
      status: intent.remote_id ? "scheduled" : "pending_confirmation", id: input.id, accountId,
      studioPostId: input.studioPostId, scheduledFor: input.scheduledFor, contentType: "feed" as const, statusUpdatedAt: null,
    }),
  };
  const client: PublishingProvider = {
    listAccounts: async () => [{ id: accountId, username: "example" }],
    canPost: async () => true,
    connectUrl: async () => assert.fail("unexpected OAuth"),
    upload: async media => {
      uploads++;
      const [r, , b] = await sharp(media.bytes).raw().toBuffer();
      return r > b ? "first" : "second";
    },
    schedule: async (_data, urls) => {
      assert.deepEqual(urls, ["first", "second"]);
      creates++;
      remote = expected;
      throw new IntegrationError("provider_unavailable", 503);
    },
    getPost: async () => expected,
    findPost: async () => remote,
    reschedule: async () => assert.fail("unexpected reschedule"),
    cancel: async () => assert.fail("unexpected cancel"),
  };
  await assert.rejects(schedulePost(input, client, store, accountId), { code: "provider_unavailable" });
  assert.equal(creates, 1);
  await assert.rejects(schedulePost({ ...input, caption: "alterado" }, client, store, accountId), { code: "schedule_payload_changed" });
  assert.equal((await refreshPost(operationId, client, store)).status, "scheduled");
  assert.equal((await schedulePost(input, client, store, accountId)).status, "scheduled");
  assert.equal(creates, 1);
  assert.equal(uploads, 2);
  await assert.rejects(schedulePost(input, client, store, profileId), { code: "account_not_enabled" });
  await assert.rejects(schedulePost(input, {
    ...client, findPost: async () => null, listAccounts: async () => [],
  }, {
    ...store, reserve: async () => ({ ...intent, remote_id: null }),
  }, accountId), { code: "account_not_connected" });
  assert.equal(uploads, 2);
});

test("OAuth state is signed, expiring and bound to the owner and profile", () => {
  const now = 1_800_000_000_000;
  const state = makeConnectState("owner:profile", "mock-key", now);
  assert.equal(validConnectState(state.nonce, state.cookie, "owner:profile", "mock-key", now), true);
  assert.equal(validConnectState(state.nonce, state.cookie, "other:profile", "mock-key", now), false);
  assert.equal(validConnectState("different", state.cookie, "owner:profile", "mock-key", now), false);
  assert.equal(validConnectState(state.nonce, state.cookie, "owner:profile", "mock-key", now + 600_000), false);
});

test("signed webhook projects minimal data and uses the signed event ID for duplicate delivery", async () => {
  const secret = "mock-webhook-key";
  const payload = {
    id: operationId, event: "post.published", timestamp: "2026-11-20T09:00:00Z",
    profiles: [{ id: profileId }],
    post: { id: providerId, content: "private caption", platforms: [{ accountId, platform: "instagram" }] },
  };
  const raw = Buffer.from(JSON.stringify(payload));
  const signature = createHmac("sha256", secret).update(raw).digest("hex");
  assert.throws(() => readPublicationEvent(Buffer.concat([raw, Buffer.from(" ")]), signature, secret, profileId), { code: "invalid_webhook_signature" });
  assert.equal(readPublicationEvent(raw, signature, secret, accountId), null);
  const event = readPublicationEvent(raw, signature, secret, profileId)!;
  assert.deepEqual(event, {
    id: operationId, remote_id: providerId, account_id: accountId,
    status: "published", occurred_at: "2026-11-20T09:00:00.000Z",
  });

  const saved = new Map();
  const store = new SupabaseScheduleStore({ key: "mock-key", url: "https://db.example" }, profileId, async (input, init) => {
    assert.equal(new URL(String(input)).searchParams.get("on_conflict"), "id");
    assert.equal(new Headers(init?.headers).get("Prefer"), "resolution=ignore-duplicates,return=minimal");
    const eventRow = JSON.parse(String(init?.body));
    assert.equal(eventRow.profile_id, profileId);
    assert.doesNotMatch(String(init?.body), /private caption/);
    if (!saved.has(eventRow.id)) saved.set(eventRow.id, eventRow);
    return new Response(null, { status: 201 });
  });
  await store.recordEvent(event);
  await store.recordEvent(event);
  assert.equal(saved.size, 1);
});

test("the API key alone finds the default profile and the only connected account", async () => {
  const env = readZernioEnv({ ZERNIO_API_KEY: "k", VERCEL_PROJECT_PRODUCTION_URL: "comas.example" } as unknown as NodeJS.ProcessEnv);
  assert.equal(env?.profileId, null);
  assert.equal(env?.origin, "https://comas.example");
  assert.equal(readZernioEnv({} as NodeJS.ProcessEnv), null);
  const calls: string[] = [];
  const provider = new ZernioRestProvider("k", "", async input => {
    calls.push(String(input));
    return Response.json({ profiles: [{ _id: "dddddddddddddddddddddddd", isDefault: false }, { _id: profileId, isDefault: true }] });
  });
  assert.equal(await provider.defaultProfileId(), profileId);
  assert.match(calls[0], /\/api\/v1\/profiles\?/);
  await assert.rejects(new ZernioRestProvider("k", "", async () => Response.json({ profiles: [] })).defaultProfileId(),
    { code: "provider_profile_missing" });
  const config: ZernioConfig = { key: "k", profileId, accountId: null, origin: null, connectEnabled: false, schedulingEnabled: true };
  assert.equal(effectiveAccountId(config, [{ id: accountId }]), accountId);
  assert.equal(effectiveAccountId(config, [{ id: accountId }, { id: providerId }]), null);
  assert.equal(effectiveAccountId({ ...config, accountId }, [{ id: providerId }]), null);
});

test("prepareImage converts opaque PNGs (RGB and opaque RGBA) to JPEG, preserves transparent PNGs and keeps JPEGs", async () => {
  const rgbPng = await sharp({ create: { width: 108, height: 135, channels: 3, background: { r: 240, g: 120, b: 60 } } })
    .png()
    .toBuffer();
  const convertedRgb = await prepareImage(new File([new Uint8Array(rgbPng)], "opaque-rgb.png", { type: "image/png" }));
  assert.equal(convertedRgb.contentType, "image/jpeg");
  assert.equal((await sharp(convertedRgb.bytes).metadata()).format, "jpeg");

  const opaqueRgbaPng = await sharp({
    create: { width: 108, height: 135, channels: 4, background: { r: 30, g: 80, b: 140, alpha: 1 } },
  }).png().toBuffer();
  const convertedRgba = await prepareImage(new File([new Uint8Array(opaqueRgbaPng)], "opaque-rgba.png", { type: "image/png" }));
  assert.equal(convertedRgba.contentType, "image/jpeg");
  assert.equal((await sharp(convertedRgba.bytes).metadata()).format, "jpeg");

  const transparentPng = await sharp({
    create: { width: 108, height: 135, channels: 4, background: { r: 30, g: 80, b: 140, alpha: 0.5 } },
  }).png().toBuffer();
  const preserved = await prepareImage(new File([new Uint8Array(transparentPng)], "alpha.png", { type: "image/png" }));
  assert.equal(preserved.contentType, "image/png");
  assert.equal((await sharp(preserved.bytes).metadata()).format, "png");

  const jpeg = await sharp({ create: { width: 108, height: 135, channels: 3, background: { r: 20, g: 20, b: 20 } } })
    .jpeg({ quality: 90 })
    .toBuffer();
  const keptJpeg = await prepareImage(new File([new Uint8Array(jpeg)], "slide.jpg", { type: "image/jpeg" }));
  assert.equal(keptJpeg.contentType, "image/jpeg");
  const jpegMeta = await sharp(keptJpeg.bytes).metadata();
  assert.equal(jpegMeta.width, 108);
  assert.equal(jpegMeta.height, 135);
});

test("fitBlobsToBudget keeps initial quality when within budget, steps down when oversized and formats 413 with real size", async () => {
  let reencodes = 0;
  const small = [{ id: 1, size: 400_000 }, { id: 2, size: 450_000 }];
  const within = await fitBlobsToBudget(small, async (item, q) => {
    reencodes++;
    return { ...item, size: Math.round(item.size * q) };
  }, { budgetBytes: 4 * 1024 * 1024 });
  assert.equal(reencodes, 0);
  assert.equal(within.fits, true);
  assert.equal(within.quality, ZERNIO_JPEG_QUALITY);
  assert.equal(within.totalBytes, 850_000);

  const heavy = Array.from({ length: 10 }, (_, idx) => ({ id: idx + 1, size: 600_000 }));
  const tried: number[] = [];
  const squeezed = await fitBlobsToBudget(heavy, async (item, q) => {
    if (item.id === 1) tried.push(q);
    return { ...item, size: Math.round(item.size * q) };
  }, { budgetBytes: 4 * 1024 * 1024 });
  assert.equal(squeezed.fits, true);
  assert.deepEqual(tried, [0.76, 0.68]);
  assert.equal(squeezed.quality, 0.68);
  assert.ok(squeezed.totalBytes <= 4 * 1024 * 1024);

  const impossible = Array.from({ length: 10 }, (_, idx) => ({ id: idx + 1, size: 900_000 }));
  const stillOver = await fitBlobsToBudget(impossible, async (item, q) => ({
    ...item,
    size: Math.round(item.size * q),
  }), { budgetBytes: 4 * 1024 * 1024 });
  assert.equal(stillOver.fits, false);
  assert.equal(stillOver.quality, 0.6);
  assert.equal(formatPayloadMb(5_400_000), "5,1 MB");
  const msg = formatPayloadTooLargeError(10, 5_400_000);
  assert.match(msg, /10 imagens/);
  assert.match(msg, /5,1 MB/);
  assert.match(msg, /413/);
});

test("reschedule, cancel and failure errorMessage work end-to-end across REST provider and schedule orchestration", async () => {
  const futureIso = new Date(Date.now() + 60 * 60_000).toISOString();
  assert.equal(parseReschedule({ scheduledFor: "2027-02-10T18:00:00-03:00" }).scheduledFor, "2027-02-10T21:00:00.000Z");
  assert.throws(() => parseReschedule({ scheduledFor: "2027-02-30T18:00:00Z" }), { code: "invalid_schedule" });
  assert.throws(() => parseReschedule({ scheduledFor: "2027-02-10T18:00:00" }), { code: "invalid_schedule" });

  const seen: Array<{ method?: string; url: string; body?: string }> = [];
  const responses: Array<() => Response> = [
    () => Response.json({
      post: {
        _id: providerId,
        externalId: operationId,
        updatedAt: "2026-12-30T16:00:00.000Z",
        status: "scheduled",
        platforms: [{ platform: "instagram", accountId }],
      },
    }),
    () => new Response(null, { status: 204 }),
    () => Response.json({ error: "not_found" }, { status: 404 }),
    () => Response.json({
      post: {
        _id: providerId,
        externalId: operationId,
        updatedAt: "2026-12-30T16:05:00.000Z",
        status: "failed",
        platforms: [{ platform: "instagram", accountId, errorMessage: "Instagram token expired" }],
      },
    }),
  ];
  const rest = new ZernioRestProvider("test-key", profileId, async (input, init) => {
    seen.push({ method: init?.method, url: String(input), body: init?.body ? String(init.body) : undefined });
    return responses.shift()!();
  });

  const rescheduled = await rest.reschedule(providerId, operationId, accountId, futureIso);
  assert.equal(rescheduled.id, providerId);
  assert.equal(rescheduled.status, "scheduled");
  assert.equal(seen[0].method, "PUT");
  assert.match(seen[0].url, new RegExp(`/posts/${providerId}$`));
  assert.deepEqual(JSON.parse(seen[0].body!), { scheduledFor: futureIso, timezone: "UTC", isDraft: false });

  await rest.cancel(providerId);
  assert.equal(seen[1].method, "DELETE");
  // 404 on DELETE is treated as idempotent (already removed in Zernio).
  await rest.cancel(providerId);
  assert.equal(seen[2].method, "DELETE");

  const failedPost = await rest.getPost(providerId, operationId, accountId);
  assert.equal(failedPost.status, "failed");
  assert.equal(failedPost.errorMessage, "Instagram token expired");

  // Orchestration: reschedulePost, cancelPost, refreshPost errorMessage and cancelActiveSchedulesForPost.
  let currentStatus: ProviderPost["status"] = "scheduled";
  let currentScheduledFor = new Date(Date.now() + 30 * 60_000).toISOString();
  let cancelCalls = 0;
  const intent: Intent = {
    id: operationId,
    studio_post_id: "studio_post",
    account_id: accountId,
    scheduled_for: currentScheduledFor,
    payload_hash: "hash",
    created_at: new Date().toISOString(),
    remote_id: providerId,
  };
  const store: ScheduleStore = {
    reserve: async () => intent,
    find: async () => intent,
    save: async (_id, post) => { currentStatus = post.status; },
    reschedule: async (_id, nextFor, post) => {
      currentScheduledFor = nextFor;
      currentStatus = post.status;
    },
    markCancelled: async () => { currentStatus = "cancelled"; },
    listActiveForPost: async () => (currentStatus === "scheduled" ? [{
      id: operationId, studioPostId: "studio_post", accountId,
      scheduledFor: currentScheduledFor, contentType: "feed" as const, status: currentStatus, statusUpdatedAt: null,
    }] : []),
    status: async () => ({
      id: operationId, studioPostId: "studio_post", accountId,
      scheduledFor: currentScheduledFor, contentType: "feed" as const, status: currentStatus, statusUpdatedAt: "2026-12-30T16:05:00.000Z",
    }),
  };
  const provider: PublishingProvider = {
    listAccounts: async () => [{ id: accountId, username: "example" }],
    canPost: async () => true,
    connectUrl: async () => assert.fail("unexpected OAuth"),
    upload: async () => assert.fail("unexpected upload"),
    schedule: async () => assert.fail("unexpected schedule"),
    reschedule: async id => ({
      id, status: "scheduled", updatedAt: "2026-12-30T16:01:00.000Z",
    }),
    cancel: async () => { cancelCalls++; },
    getPost: async () => ({
      id: providerId, status: "failed", updatedAt: "2026-12-30T16:05:00.000Z", errorMessage: "Media aspect rejected",
    }),
    findPost: async () => null,
  };

  const moved = await reschedulePost(operationId, futureIso, provider, store);
  assert.equal(moved.scheduledFor, futureIso);

  const cancelledList = await cancelActiveSchedulesForPost("studio_post", provider, store);
  assert.equal(cancelledList.length, 1);
  assert.equal(cancelledList[0].status, "cancelled");
  assert.equal(cancelCalls, 1);

  // Cancelling an already cancelled schedule is idempotent and does not hit provider again.
  const again = await cancelPost(operationId, provider, store);
  assert.equal(again.status, "cancelled");
  assert.equal(cancelCalls, 1);

  // Published schedules cannot be rescheduled or cancelled.
  currentStatus = "published";
  await assert.rejects(reschedulePost(operationId, futureIso, provider, store), { code: "schedule_not_mutable", status: 409 });
  await assert.rejects(cancelPost(operationId, provider, store), { code: "schedule_not_mutable", status: 409 });

  // refreshPost surfaces errorMessage from Zernio.
  const refreshed = await refreshPost(operationId, provider, store);
  assert.equal(refreshed.status, "failed");
  assert.equal((refreshed as { errorMessage?: string }).errorMessage, "Media aspect rejected");
});

test("Stories 9:16: parseSchedule, prepareImage, provider payload, store contentType, reschedule and cancel", async () => {
  const futureIso = new Date(Date.now() + 60 * 60_000).toISOString();

  // parseSchedule accepts story with 1 image, strips caption (even > 2200), rejects >1 image and unknown contentType.
  const storyForm = new FormData();
  storyForm.set("id", operationId);
  storyForm.set("studioPostId", "story_post");
  storyForm.set("accountId", accountId);
  storyForm.set("scheduledFor", futureIso);
  storyForm.set("contentType", "story");
  storyForm.set("caption", "x".repeat(MAX_CAPTION_LENGTH + 50));
  storyForm.set("confirm", "schedule");
  storyForm.append("images", new Blob(["story-img"], { type: "image/jpeg" }), "pagina-01.jpg");
  const parsedStory = parseSchedule(storyForm);
  assert.equal(parsedStory.contentType, "story");
  assert.equal(parsedStory.caption, "");
  assert.equal(parsedStory.images.length, 1);

  storyForm.append("images", new Blob(["story-img-2"], { type: "image/jpeg" }), "pagina-02.jpg");
  assert.throws(() => parseSchedule(storyForm), { code: "invalid_images" });

  const badType = new FormData();
  badType.set("id", operationId);
  badType.set("studioPostId", "story_post");
  badType.set("accountId", accountId);
  badType.set("scheduledFor", futureIso);
  badType.set("contentType", "reel");
  badType.set("caption", "");
  badType.set("confirm", "schedule");
  badType.append("images", new Blob(["img"], { type: "image/jpeg" }), "pagina-01.jpg");
  assert.throws(() => parseSchedule(badType), { code: "invalid_schedule" });

  // prepareImage accepts 9:16 (108x192) for story and rejects 9:16 for feed; rejects 4:5 for story.
  const story9x16Bytes = await sharp({
    create: { width: 108, height: 192, channels: 3, background: { r: 20, g: 30, b: 40 } },
  }).jpeg({ quality: 88 }).toBuffer();
  const storyFile = new File([new Uint8Array(story9x16Bytes)], "story.jpg", { type: "image/jpeg" });
  const preparedStory = await prepareImage(storyFile, "story");
  assert.equal(preparedStory.contentType, "image/jpeg");
  await assert.rejects(prepareImage(storyFile, "feed"), { code: "invalid_images" });

  const feed4x5Bytes = await sharp({
    create: { width: 108, height: 135, channels: 3, background: { r: 20, g: 30, b: 40 } },
  }).jpeg({ quality: 88 }).toBuffer();
  const feedFile = new File([new Uint8Array(feed4x5Bytes)], "feed.jpg", { type: "image/jpeg" });
  await assert.rejects(prepareImage(feedFile, "story"), { code: "invalid_images" });

  // Provider sends platformSpecificData: { contentType: "story" } and empty content.
  const seenBodies: Record<string, unknown>[] = [];
  const rest = new ZernioRestProvider("test-key", profileId, async (_input, init) => {
    seenBodies.push(JSON.parse(String(init?.body)));
    return Response.json({ post: providerPost });
  });
  const scheduled = await rest.schedule(
    { id: operationId, accountId, contentType: "story", caption: "ignored", scheduledFor: futureIso },
    ["https://media.zernio.com/story-01.jpg"],
  );
  assert.deepEqual(scheduled, expected);
  assert.deepEqual(seenBodies[0], {
    externalId: operationId,
    content: "",
    platforms: [{ platform: "instagram", accountId, platformSpecificData: { contentType: "story" } }],
    mediaItems: [{ type: "image", url: "https://media.zernio.com/story-01.jpg" }],
    scheduledFor: futureIso,
    timezone: "UTC",
  });

  // SupabaseScheduleStore persists content_type = "story" and exposes contentType on status/list.
  const insertedBodies: Array<Record<string, unknown>> = [];
  const store = new SupabaseScheduleStore({ key: "mock-key", url: "https://db.example" }, profileId, async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith("/social_posts")) {
      return Response.json([{ id: "story_post", format: "studio_doc" }]);
    }
    if (url.pathname.endsWith("/social_zernio_schedules") && init?.method === "POST") {
      insertedBodies.push(JSON.parse(String(init.body)) as Record<string, unknown>);
      return new Response(null, { status: 201 });
    }
    if (url.pathname.endsWith("/social_zernio_schedules")) {
      return Response.json([{
        id: operationId,
        studio_post_id: "story_post",
        account_id: accountId,
        scheduled_for: futureIso,
        payload_hash: "story-hash",
        created_at: new Date().toISOString(),
        remote_id: null,
        content_type: "story",
      }]);
    }
    if (url.pathname.endsWith("/social_zernio_calendar")) {
      return Response.json([{
        id: operationId,
        studio_post_id: "story_post",
        account_id: accountId,
        scheduled_for: futureIso,
        content_type: "story",
        status: "scheduled",
        status_updated_at: "2026-12-30T18:00:00.000Z",
      }]);
    }
    return assert.fail(`unexpected URL ${url}`);
  });
  await store.reserve({
    id: operationId,
    studioPostId: "story_post",
    accountId,
    scheduledFor: futureIso,
    contentType: "story",
    caption: "",
    images: [storyFile],
  }, "story-hash");
  assert.equal(insertedBodies[0]?.content_type, "story");
  const status = await store.status(operationId);
  assert.equal(status.contentType, "story");
});
