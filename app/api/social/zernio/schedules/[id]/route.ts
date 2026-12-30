import { IntegrationError, parseReschedule } from "@/lib/social/zernio/contracts";
import { cancelPost, reschedulePost } from "@/lib/social/zernio/schedule";
import {
  createProvider, createStore, json, operationId, reportError, requireConfig, requireSameOrigin, requireZernioOwner,
} from "@/lib/social/zernio/server";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { workspaceId } = await requireZernioOwner();
    const config = await requireConfig(workspaceId);
    const id = operationId((await params).id);
    return json(await createStore(config).status(id));
  } catch (error) {
    return reportError("schedule_status", error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { workspaceId } = await requireZernioOwner();
    const config = await requireConfig(workspaceId);
    requireSameOrigin(request, config);
    if (!config.schedulingEnabled) throw new IntegrationError("scheduling_disabled", 403);
    const id = operationId((await params).id);
    const { scheduledFor } = parseReschedule(await request.json().catch(() => null));
    return json(await reschedulePost(id, scheduledFor, createProvider(config), createStore(config)));
  } catch (error) {
    return reportError("schedule_reschedule", error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { workspaceId } = await requireZernioOwner();
    const config = await requireConfig(workspaceId);
    requireSameOrigin(request, config);
    const id = operationId((await params).id);
    return json(await cancelPost(id, createProvider(config), createStore(config)));
  } catch (error) {
    return reportError("schedule_cancel", error);
  }
}
