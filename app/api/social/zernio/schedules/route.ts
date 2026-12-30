import { readForm, UploadError } from "@/lib/admin/form";
import { IntegrationError, MAX_FORM_BYTES, parseSchedule } from "@/lib/social/zernio/contracts";
import { schedulePost } from "@/lib/social/zernio/schedule";
import {
  boundedBody, createProvider, createStore, effectiveAccountId, loadZernioConfig, json, reportError,
  requireConfig, requireSameOrigin, requireZernioOwner,
} from "@/lib/social/zernio/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function dateParam(value: string | null): number {
  if (!value || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)) return NaN;
  return Date.parse(value);
}

export async function GET(request: Request) {
  try {
    const { workspaceId } = await requireZernioOwner();
    const config = await loadZernioConfig(workspaceId);
    if (!config) return json({ state: "unconfigured", schedules: [], truncated: false });
    const query = new URL(request.url).searchParams;
    const from = dateParam(query.get("from"));
    const until = dateParam(query.get("until"));
    if (!Number.isFinite(from) || !Number.isFinite(until) || until <= from || until - from > 62 * 86_400_000) {
      throw new IntegrationError("invalid_calendar_range");
    }
    return json({ state: "available", ...await createStore(config).list(
      new Date(from).toISOString(), new Date(until).toISOString(),
    ) });
  } catch (error) {
    return reportError("calendar_status", error);
  }
}

export async function POST(request: Request) {
  try {
    const { workspaceId } = await requireZernioOwner();
    const config = await requireConfig(workspaceId);
    requireSameOrigin(request, config);
    if (!config.schedulingEnabled) throw new IntegrationError("scheduling_disabled", 403);
    const provider = createProvider(config);
    const accountId = effectiveAccountId(config, await provider.listAccounts());
    if (!accountId) throw new IntegrationError("scheduling_disabled", 403);
    const body = await boundedBody(request, MAX_FORM_BYTES);
    const form = await readForm(new Request(request.url, {
      method: "POST", headers: request.headers, body: new Uint8Array(body),
    }), { maxMb: 25 });
    const input = parseSchedule(form);
    const status = await schedulePost(input, provider, createStore(config), accountId);
    return json(status);
  } catch (error) {
    const mapped = error instanceof UploadError
      ? new IntegrationError(error.status === 413 ? "payload_too_large" : "invalid_upload", error.status)
      : error;
    return reportError("schedule", mapped);
  }
}
