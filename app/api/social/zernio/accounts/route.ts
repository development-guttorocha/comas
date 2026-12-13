import { connectionStatus, loadZernioConfig, json, reportError, requireZernioOwner } from "@/lib/social/zernio/server";

export async function GET() {
  try {
    const { workspaceId } = await requireZernioOwner();
    return json(await connectionStatus(await loadZernioConfig(workspaceId)));
  } catch (error) {
    return reportError("accounts", error);
  }
}
