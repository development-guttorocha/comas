import { supabaseHeaders, type SupabaseConfig } from "@/lib/supabase";
import { assertWorkspaceId, DEFAULT_WORKSPACE_ID } from "@/lib/workspaces/scope";
import { IntegrationError, type ContentType, type PostStatus, type ProviderPost, type ScheduleInput } from "./contracts";

export type Intent = {
  id: string;
  studio_post_id: string;
  account_id: string;
  scheduled_for: string;
  payload_hash: string;
  created_at: string;
  remote_id: string | null;
  content_type?: ContentType;
};

type CalendarRow = Pick<Intent, "id" | "studio_post_id" | "account_id" | "scheduled_for" | "content_type"> & {
  status: PostStatus | "pending_confirmation";
  status_updated_at: string | null;
};

export type ScheduleStatus = ReturnType<typeof calendarStatus>;
export type PublicationEvent = {
  id: string;
  remote_id: string;
  account_id: string;
  status: "scheduled" | "published" | "partial" | "failed" | "cancelled";
  occurred_at: string;
};

export interface ScheduleStore {
  reserve(input: ScheduleInput, hash: string): Promise<Intent>;
  find(id: string): Promise<Intent>;
  save(id: string, post: ProviderPost): Promise<void>;
  reschedule?(id: string, scheduledFor: string, post: ProviderPost): Promise<void>;
  markCancelled?(id: string, updatedAt: string): Promise<void>;
  listActiveForPost?(studioPostId: string): Promise<ScheduleStatus[]>;
  status(id: string): Promise<ScheduleStatus>;
}

const CALENDAR_FIELDS = "id,studio_post_id,account_id,scheduled_for,content_type,status,status_updated_at";

function calendarStatus(row: CalendarRow) {
  return {
    id: row.id,
    studioPostId: row.studio_post_id,
    accountId: row.account_id,
    scheduledFor: row.scheduled_for,
    contentType: (row.content_type === "story" ? "story" : "feed") as ContentType,
    status: row.status,
    statusUpdatedAt: row.status_updated_at,
  };
}

export class SupabaseScheduleStore implements ScheduleStore {
  constructor(
    private readonly db: SupabaseConfig,
    private readonly profileId: string,
    private readonly fetcher: typeof fetch = fetch,
    /** Schedules are kept by Zernio profile; a workspace's profile may only publish that workspace's posts. */
    private readonly workspaceId: string = DEFAULT_WORKSPACE_ID,
  ) {
    assertWorkspaceId(workspaceId);
  }

  private async request(table: string, query: Record<string, string>, options: {
    method?: "POST" | "PATCH";
    body?: object;
    prefer?: string;
  } = {}): Promise<Response> {
    const response = await this.fetcher(`${this.db.url}/rest/v1/${table}?${new URLSearchParams(query)}`, {
      method: options.method ?? "GET",
      headers: supabaseHeaders(this.db.key, options.prefer ? { Prefer: options.prefer } : undefined),
      body: options.body ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(3_000),
    }).catch(() => null);
    if (response?.status === 409 && (options.method === "POST" || options.method === "PATCH") && table === "social_zernio_schedules") {
      throw new IntegrationError("schedule_conflict", 409);
    }
    if (!response?.ok) throw new IntegrationError("schedule_storage_unavailable", 503);
    return response;
  }

  private scope(id?: string) {
    return { profile_id: `eq.${this.profileId}`, ...(id ? { id: `eq.${id}` } : {}) };
  }

  async reserve(input: ScheduleInput, hash: string): Promise<Intent> {
    const studio = await this.request("social_posts", {
      workspace_id: `eq.${this.workspaceId}`, id: `eq.${input.studioPostId}`, deleted_at: "is.null",
      select: "id,format", limit: "1",
    });
    const [post] = await studio.json() as Array<{ id: string; format: string }>;
    if (!post || !["studio_doc", "carousel", "single_card"].includes(post.format)) {
      throw new IntegrationError("studio_post_unavailable", 404);
    }
    await this.request("social_zernio_schedules", { on_conflict: "id" }, {
      method: "POST",
      prefer: "resolution=ignore-duplicates,return=minimal",
      body: {
        id: input.id,
        profile_id: this.profileId,
        studio_post_id: input.studioPostId,
        account_id: input.accountId,
        scheduled_for: input.scheduledFor,
        payload_hash: hash,
        content_type: input.contentType === "story" ? "story" : "feed",
      },
    });
    const intent = await this.find(input.id);
    if (intent.payload_hash !== hash) throw new IntegrationError("schedule_payload_changed", 409);
    return intent;
  }

  async find(id: string): Promise<Intent> {
    const response = await this.request("social_zernio_schedules", this.scope(id));
    const [intent] = await response.json() as Intent[];
    if (!intent) throw new IntegrationError("schedule_not_found", 404);
    return intent;
  }

  async save(id: string, post: ProviderPost): Promise<void> {
    await this.request("social_zernio_schedules", {
      ...this.scope(id),
      and: `(or(remote_id.is.null,remote_id.eq.${post.id}),or(remote_updated_at.is.null,remote_updated_at.lt.${post.updatedAt}))`,
    }, {
      method: "PATCH",
      body: { remote_id: post.id, remote_status: post.status, remote_updated_at: post.updatedAt },
    });
  }

  async reschedule(id: string, scheduledFor: string, post: ProviderPost): Promise<void> {
    await this.request("social_zernio_schedules", this.scope(id), {
      method: "PATCH",
      body: {
        scheduled_for: scheduledFor,
        remote_id: post.id,
        remote_status: post.status,
        remote_updated_at: post.updatedAt,
      },
    });
  }

  async markCancelled(id: string, updatedAt: string): Promise<void> {
    await this.request("social_zernio_schedules", this.scope(id), {
      method: "PATCH",
      body: {
        remote_status: "cancelled",
        remote_updated_at: updatedAt,
      },
    });
  }

  async listActiveForPost(studioPostId: string): Promise<ScheduleStatus[]> {
    const response = await this.request("social_zernio_calendar", {
      ...this.scope(),
      studio_post_id: `eq.${studioPostId}`,
      status: "in.(scheduled,pending_confirmation,pending_approval,draft)",
      select: CALENDAR_FIELDS,
      order: "scheduled_for.asc,id.asc",
      limit: "50",
    });
    const rows = await response.json() as CalendarRow[];
    return rows.map(calendarStatus);
  }

  async status(id: string): Promise<ScheduleStatus> {
    const response = await this.request("social_zernio_calendar", { ...this.scope(id), select: CALENDAR_FIELDS });
    const [row] = await response.json() as CalendarRow[];
    if (!row) throw new IntegrationError("schedule_not_found", 404);
    return calendarStatus(row);
  }

  async list(from: string, until: string): Promise<{ schedules: ScheduleStatus[]; truncated: boolean }> {
    const response = await this.request("social_zernio_calendar", {
      ...this.scope(), select: CALENDAR_FIELDS,
      and: `(scheduled_for.gte.${from},scheduled_for.lt.${until})`,
      order: "scheduled_for.asc,id.asc", limit: "201",
    });
    const rows = await response.json() as CalendarRow[];
    return { schedules: rows.slice(0, 200).map(calendarStatus), truncated: rows.length > 200 };
  }

  async recordEvent(event: PublicationEvent): Promise<void> {
    await this.request("social_zernio_events", { on_conflict: "id" }, {
      method: "POST",
      prefer: "resolution=ignore-duplicates,return=minimal",
      body: { ...event, profile_id: this.profileId },
    });
  }
}
