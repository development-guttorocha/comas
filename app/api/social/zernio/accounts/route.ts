import { connectionStatus, loadZernioConfig, json, reportError, requireZernioOwner } from "@/lib/social/zernio/server";

export async function GET() {
  try {
    await requireZernioOwner();
    return json(await connectionStatus(await loadZernioConfig()));
  } catch (error) {
    return reportError("accounts", error);
  }
}
