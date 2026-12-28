import { NextResponse } from "next/server";
import { parseSpaceRequest, slugProblem, toSlug } from "@/lib/landing/spaceRequest";
import { sendSpaceRequestConfirmation, sendSpaceRequestToTeam } from "@/lib/landing/spaceRequestEmail";
import { contactOf, nameFromSlug, saveWorkspaceRequest } from "@/lib/workspaces/requests";
import { workspaceIdTaken } from "@/lib/workspaces/workspaces";

export const dynamic = "force-dynamic";

const TAKEN = "Esse endereço já está em uso. Escolha outro.";

/** GET ?endereco=<slug>: whether the address can be requested. */
export async function GET(request: Request) {
  const slug = toSlug(new URL(request.url).searchParams.get("endereco") ?? "").replace(/-+$/, "");
  const problem = slugProblem(slug);
  if (problem) return NextResponse.json({ ok: false, slug, error: problem });
  try {
    if (await workspaceIdTaken(slug)) return NextResponse.json({ ok: false, slug, error: TAKEN });
  } catch {
    // Can't confirm right now; the POST checks again.
  }
  return NextResponse.json({ ok: true, slug });
}

/** POST JSON: queues the request, sends it to the team and a confirmation to the person. */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Não deu para ler o pedido." }, { status: 400 });
  }
  // Honeypot: people never see this field; bots fill it. Answer as if it worked.
  if (typeof body.website === "string" && body.website.trim()) return NextResponse.json({ ok: true });

  const { data, errors } = parseSpaceRequest(body);
  if (Object.keys(errors).length) return NextResponse.json({ errors }, { status: 422 });

  try {
    if (await workspaceIdTaken(data.slug)) return NextResponse.json({ errors: { slug: TAKEN } }, { status: 409 });
  } catch {
    // Storage hiccup: let the request through; the team checks the address before approving.
  }

  // The queue in Espaços and the e-mail back each other up: the request is lost only if both fail.
  const [saved, sent] = await Promise.all([
    saveWorkspaceRequest({
      slug: data.slug,
      spaceName: nameFromSlug(data.slug),
      email: data.email,
      personName: data.name,
      contact: contactOf(data),
      origin: "site",
    }).then(() => true, () => false),
    sendSpaceRequestToTeam(data),
  ]);
  if (!saved && !sent) {
    return NextResponse.json(
      { error: "Não conseguimos enviar seu pedido agora. Tente de novo em alguns minutos." },
      { status: 502 },
    );
  }
  const confirmed = await sendSpaceRequestConfirmation(data);
  return NextResponse.json({ ok: true, slug: data.slug, email: data.email, confirmed });
}
