import { createStore, json, operationId, reportError, requireConfig, requireZernioOwner } from "@/lib/social/zernio/server";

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
