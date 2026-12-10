import { createStore, json, operationId, reportError, requireConfig, requireZernioOwner } from "@/lib/social/zernio/server";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireZernioOwner();
    const { profileId } = await requireConfig();
    const id = operationId((await params).id);
    return json(await createStore(profileId).status(id));
  } catch (error) {
    return reportError("schedule_status", error);
  }
}
