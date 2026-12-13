import { NextResponse, type NextRequest } from "next/server";
import { getSocialSession, workspaceIdOf } from "@/lib/social/auth";
import { listPostVersions, savePostVersion } from "@/lib/social/versions";
import type { SocialPost } from "@/lib/social/types";
import { sameOrigin } from "@/lib/translations/auth";

const headers = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const session = await getSocialSession();
  if (!session.authenticated) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers });
  }
  const postId = request.nextUrl.searchParams.get("postId")?.trim() ?? "";
  if (!postId) {
    return NextResponse.json({ error: "Informe postId." }, { status: 400, headers });
  }
  const versions = await listPostVersions(workspaceIdOf(session), postId);
  return NextResponse.json({ versions }, { headers });
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "Origem inválida." }, { status: 403, headers });
  }
  const session = await getSocialSession();
  if (!session.authenticated) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers });
  }
  const body = (await request.json().catch(() => null)) as {
    postId?: string;
    label?: string;
    snapshot?: SocialPost;
  } | null;

  const postId = typeof body?.postId === "string" ? body.postId.trim() : "";
  if (!postId || !body?.snapshot || typeof body.snapshot !== "object") {
    return NextResponse.json({ error: "Informe postId e snapshot válidos." }, { status: 400, headers });
  }

  const versions = await savePostVersion(workspaceIdOf(session), postId, body.snapshot, body.label);
  return NextResponse.json({ versions }, { status: 201, headers });
}
