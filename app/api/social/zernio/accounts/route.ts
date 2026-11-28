import { connectionStatus, getZernioConfig, json, reportError, requireZernioOwner } from "@/lib/social/zernio/server";

export async function GET() {
  try {
    await requireZernioOwner();
    return json(await connectionStatus(getZernioConfig()));
  } catch (error) {
    return reportError("accounts", error);
  }
}
