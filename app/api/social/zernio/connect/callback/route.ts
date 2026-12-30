import { NextResponse, type NextRequest } from "next/server";
import { IntegrationError } from "@/lib/social/zernio/contracts";
import { CALLBACK_PATH, CONNECT_COOKIE, SETTINGS_PATH, validConnectState } from "@/lib/social/zernio/oauth";
import { configuredOriginFor, createProvider, NO_STORE, reportError, requireConfig, requireZernioOwner } from "@/lib/social/zernio/server";

export async function GET(request: NextRequest) {
  try {
    const { email: owner, workspaceId } = await requireZernioOwner();
    const config = await requireConfig(workspaceId);
    const { searchParams } = request.nextUrl;
    const origin = configuredOriginFor(request, config);
    if (!config.connectEnabled || !origin ||
      !validConnectState(searchParams.get("comas_nonce"), request.cookies.get(CONNECT_COOKIE)?.value,
        owner + ":" + config.profileId, config.key)) {
      throw new IntegrationError("invalid_connect_state", 403);
    }

    const account = searchParams.get("accountId");
    const provider = createProvider(config);
    const connected = !searchParams.has("error") && searchParams.get("profileId") === config.profileId &&
      account && (await provider.listAccounts()).some(item => item.id === account) && await provider.canPost(account);
    const url = new URL(SETTINGS_PATH, origin);
    url.searchParams.set("conexao", connected ? "confirmada" : "pendente");
    const response = NextResponse.redirect(url, { status: 303, headers: NO_STORE });
    response.cookies.set(CONNECT_COOKIE, "", {
      path: CALLBACK_PATH, maxAge: 0, httpOnly: true, secure: true, sameSite: "lax",
    });
    return response;
  } catch (error) {
    return reportError("connect_callback", error);
  }
}
