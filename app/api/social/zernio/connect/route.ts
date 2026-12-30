import { NextResponse } from "next/server";
import { IntegrationError } from "@/lib/social/zernio/contracts";
import { CALLBACK_PATH, CONNECT_COOKIE, CONNECT_TTL_SECONDS, makeConnectState } from "@/lib/social/zernio/oauth";
import { createProvider, NO_STORE, reportError, requireConfig, requireSameOrigin, requireZernioOwner } from "@/lib/social/zernio/server";

export async function POST(request: Request) {
  try {
    const { email: owner, workspaceId } = await requireZernioOwner();
    const config = await requireConfig(workspaceId);
    const origin = requireSameOrigin(request, config);
    if (!config.connectEnabled) throw new IntegrationError("connection_disabled", 403);
    const provider = createProvider(config);
    if ((await provider.listAccounts()).length) throw new IntegrationError("account_already_connected", 409);
    const state = makeConnectState(owner + ":" + config.profileId, config.key);
    const callback = new URL(CALLBACK_PATH, origin);
    callback.searchParams.set("comas_nonce", state.nonce);
    const authUrl = await provider.connectUrl(callback);
    const response = NextResponse.json({ authUrl: authUrl.href }, { headers: NO_STORE });
    response.cookies.set(CONNECT_COOKIE, state.cookie, {
      path: CALLBACK_PATH, maxAge: CONNECT_TTL_SECONDS, httpOnly: true, secure: true, sameSite: "lax",
    });
    return response;
  } catch (error) {
    return reportError("connect_start", error);
  }
}
