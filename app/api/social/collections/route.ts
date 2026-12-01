import { NextResponse, type NextRequest } from "next/server";
import { hasValidWebhookToken, isSocialAuthenticated } from "@/lib/social/auth";
import {
  getResourceCollections,
  saveResourceCollections,
  type ResourceCollectionsState,
} from "@/lib/social/resourceCollections";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

async function authorized(request: NextRequest): Promise<boolean> {
  return hasValidWebhookToken(request) || (await isSocialAuthenticated());
}

export async function GET(request: NextRequest) {
  if (!(await authorized(request))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  }
  try {
    const state = await getResourceCollections();
    return NextResponse.json(state, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ favorites: [], recents: [], collections: [] }, { headers: NO_STORE });
  }
}

export async function PUT(request: NextRequest) {
  if (!(await authorized(request))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  }
  const body = (await request.json().catch(() => null)) as ResourceCollectionsState | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400, headers: NO_STORE });
  }
  try {
    const saved = await saveResourceCollections(body);
    return NextResponse.json(saved, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Não foi possível salvar favoritos.";
    return NextResponse.json({ error: message }, { status: 500, headers: NO_STORE });
  }
}
