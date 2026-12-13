import { refreshPost } from "@/lib/social/zernio/schedule";
import {
  createProvider, createStore, json, operationId, reportError, requireConfig, requireSameOrigin, requireZernioOwner,
} from "@/lib/social/zernio/server";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { workspaceId } = await requireZernioOwner();
    const config = await requireConfig(workspaceId);
    requireSameOrigin(request, config);
    const id = operationId((await params).id);
    return json(await refreshPost(id, createProvider(config), createStore(config)));
  } catch (error) {
    return reportError("schedule_refresh", error);
  }
}
