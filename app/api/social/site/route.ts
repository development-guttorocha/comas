import { NextResponse, type NextRequest } from "next/server";
import { hydrateRuntimeKeys } from "@/lib/admin/apiKeys";
import { generateSitePageWithAi } from "@/lib/site/ai";
import { normalizeSitePage, type SitePage, type SitePageTemplate } from "@/lib/site/model";
import { extractRecentSitePosts } from "@/lib/site/renderData";
import { createSitePage, deleteSitePage, getSitePage, listSitePages, saveSitePage } from "@/lib/site/store";
import { auditSitePageWhatsApp } from "@/lib/site/whatsapp";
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
      const recentPosts = extractRecentSitePosts(social?.posts, 8);
      return NextResponse.json(
        { page, theme: social?.theme ?? null, recentPosts },
        { headers: NO_STORE },
      );
    }

    const [pages, social] = await Promise.all([
      listSitePages(),
      listSocialState().catch(() => null),
    ]);
    return NextResponse.json({ pages, theme: social?.theme ?? null }, { headers: NO_STORE });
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
      const rawCurrent = body.page as Partial<SitePage> | undefined;
      const brief = typeof body.brief === "string" ? body.brief : "";
      if (!rawCurrent?.slug || typeof rawCurrent.slug !== "string") {
        return NextResponse.json({ error: "Página base ausente." }, { status: 400, headers: NO_STORE });
      }
      const social = await listSocialState().catch(() => null);
      const current = normalizeSitePage(rawCurrent, rawCurrent.slug);
      const generated = await generateSitePageWithAi({
        brief,
        template: current.template,
        current,
        brandWhatsApp: social?.theme?.whatsappNumber,
      });
      return NextResponse.json({ page: generated }, { headers: NO_STORE });
    }

    const page = (body.page ?? body) as Partial<SitePage> & { slug?: string };
    if (!page?.slug || typeof page.slug !== "string") {
      return NextResponse.json({ error: "Informe o slug da página." }, { status: 400, headers: NO_STORE });
    }
    const social = await listSocialState().catch(() => null);
    const brandWhatsApp = social?.theme?.whatsappNumber;
    const saved = await saveSitePage({ ...page, slug: page.slug }, { brandWhatsApp });
    return NextResponse.json(
      { page: saved, whatsappAudit: auditSitePageWhatsApp(saved, brandWhatsApp) },
      { headers: NO_STORE },
    );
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
