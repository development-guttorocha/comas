import {
  addAccessEmail,
  connectAi,
  listAccessEmails,
  listKeys,
  removeAccessEmail,
  removeKey,
  saveKey,
  testKey,
} from "@/lib/admin/apiKeys";
import { getSocialSession, type SocialSession } from "@/lib/social/auth";
import { sameOrigin } from "@/lib/translations/auth";
import { DEFAULT_WORKSPACE_ID } from "@/lib/workspaces/scope";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "no-store" } });

const fail = (error: unknown) =>
  json({ error: error instanceof Error ? error.message : "Falha." }, 400);

type Guarded = { session: SocialSession; ws: string } | { denied: Response };

/**
 * Keys belong to the session's workspace. Anyone in it may see them (masked); only its owners may change or
 * remove them, and the global access list is for platform admins in the default workspace.
 */
async function guard(request: Request, write = false, ownerOnly = write): Promise<Guarded> {
  const session = await getSocialSession();
  if (!session.authenticated || !session.workspace) {
    return { denied: json({ error: "Não autorizado." }, 401) };
  }
  if (write && !sameOrigin(request)) {
    return { denied: json({ error: "Origem inválida." }, 403) };
  }
  if (ownerOnly && session.role !== "owner") {
    return { denied: json({ error: "Só quem é dono do espaço pode mudar as chaves." }, 403) };
  }
  return { session, ws: session.workspace.id };
}

const managesAccess = (g: { session: SocialSession; ws: string }) =>
  g.ws === DEFAULT_WORKSPACE_ID && g.session.platformAdmin === true;

export async function GET(request: Request) {
  const g = await guard(request);
  if ("denied" in g) return g.denied;
  const [keys, accessEmails] = await Promise.all([
    listKeys(g.ws),
    managesAccess(g) ? listAccessEmails() : Promise.resolve([]),
  ]);
  return json({ keys, accessEmails });
}

export async function PUT(request: Request) {
  const g = await guard(request, true);
  if ("denied" in g) return g.denied;
  try {
    await saveKey(await request.json(), g.ws);
    return json({ keys: await listKeys(g.ws) });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  // Testing a key changes nothing, so any member may do it; the e-mail actions check their own permission.
  const g = await guard(request, true, false);
  if ("denied" in g) return g.denied;
  try {
    const body = (await request.json()) as { action?: string; email?: string; id?: string; value?: string };
    if (body.action === "add_email" || body.action === "remove_email") {
      if (!managesAccess(g)) return json({ error: "Só a administração da plataforma muda esta lista." }, 403);
      const email = String(body.email ?? "");
      return json({ accessEmails: body.action === "add_email" ? await addAccessEmail(email) : await removeAccessEmail(email) });
    }
    if (body.action === "connect_ai") {
      if (g.session.role !== "owner") return json({ error: "Só quem é dono do espaço pode conectar a IA." }, 403);
      return json(await connectAi(String(body.id ?? ""), String(body.value ?? ""), g.ws));
    }
    return json(await testKey(String(body.id ?? ""), g.ws));
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request: Request) {
  const g = await guard(request, true);
  if ("denied" in g) return g.denied;
  try {
    await removeKey(new URL(request.url).searchParams.get("id") ?? "", g.ws);
    return json({ keys: await listKeys(g.ws) });
  } catch (error) {
    return fail(error);
  }
}
