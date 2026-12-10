import { NextResponse, type NextRequest } from "next/server";
import { hydrateRuntimeKeys } from "@/lib/admin/apiKeys";
import { generateSitePageWithAi } from "@/lib/site/ai";
import type { SitePage, SitePageTemplate } from "@/lib/site/model";
import { createSitePage, deleteSitePage, getSitePage, listSitePages, saveSitePage } from "@/lib/site/store";
import { hasValidWebhookToken, isSocialAuthenticated } from "@/lib/social/auth";
import { listSocialState } from "@/lib/social/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "no-store" };

async function authorized(request: NextRequest): Promise<boolean> {
  return hasValidWebhookToken(request) || (await isSocialAuthenticated());
}

export async function GET(request: NextRequest) {
  if (!(await authorized(request))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  }
  await hydrateRuntimeKeys();

  const slug = request.nextUrl.searchParams.get("slug")?.trim();
  try {
    if (slug) {
      const [page, social] = await Promise.all([
        getSitePage(slug),
        listSocialState().catch(() => null),
      ]);
      if (!page) {
        return NextResponse.json({ error: "Página não encontrada." }, { status: 404, headers: NO_STORE });
      }
      const recentPosts = (social?.posts ?? [])
        .filter(p => p.format !== "reel")
        .slice(0, 8)
        .map(p => ({
          id: p.id,
          title: p.title,
          caption: p.caption,
          updatedAt: p.updatedAt,
          coverImage:
            p.studioDoc?.canvas?.slides?.[0]?.content?.image ||
            p.studioDoc?.canvas?.slides?.[0]?.elements?.find(e => e.type === "image")?.src ||
            p.slides?.[0]?.imageUrl ||
            undefined,
        }));
      return NextResponse.json(
        { page, theme: social?.theme ?? null, recentPosts },
        { headers: NO_STORE },
      );
    }

    const pages = await listSitePages();
    return NextResponse.json({ pages }, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Não foi possível carregar as páginas.";
    return NextResponse.json({ error: message }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(request: NextRequest) {
  if (!(await authorized(request))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  }
  await hydrateRuntimeKeys();

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400, headers: NO_STORE });
  }

  try {
    if (body.action === "create") {
      const name = typeof body.name === "string" ? body.name : "Nova página";
      const slug = typeof body.slug === "string" ? body.slug : undefined;
      const template: SitePageTemplate =
        body.template === "links" || body.template === "course" ? body.template : "landing";
      const page = await createSitePage({ name, slug, template });
      return NextResponse.json({ page }, { headers: NO_STORE });
    }

    if (body.action === "generate") {
      const current = body.page as SitePage | undefined;
      const brief = typeof body.brief === "string" ? body.brief : "";
      if (!current?.slug) {
        return NextResponse.json({ error: "Página base ausente." }, { status: 400, headers: NO_STORE });
      }
      const generated = await generateSitePageWithAi({
        brief,
        template: current.template,
        current,
      });
      return NextResponse.json({ page: generated }, { headers: NO_STORE });
    }

    const page = (body.page ?? body) as Partial<SitePage> & { slug?: string };
    if (!page?.slug || typeof page.slug !== "string") {
      return NextResponse.json({ error: "Informe o slug da página." }, { status: 400, headers: NO_STORE });
    }
    const saved = await saveSitePage({ ...page, slug: page.slug });
    return NextResponse.json({ page: saved }, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Não foi possível salvar a página.";
    return NextResponse.json({ error: message }, { status: 422, headers: NO_STORE });
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await authorized(request))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  }
  const slug = request.nextUrl.searchParams.get("slug")?.trim();
  if (!slug) {
    return NextResponse.json({ error: "Informe ?slug=..." }, { status: 400, headers: NO_STORE });
  }
  try {
    const removed = await deleteSitePage(slug);
    if (!removed) {
      return NextResponse.json({ error: "Página não encontrada." }, { status: 404, headers: NO_STORE });
    }
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Não foi possível excluir a página.";
    return NextResponse.json({ error: message }, { status: 422, headers: NO_STORE });
  }
}
