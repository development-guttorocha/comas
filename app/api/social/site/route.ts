import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { getRuntimeEnv } from "@/lib/admin/apiKeys";
import { writeSiteTextWithAi } from "@/lib/site/ai";
import { migrateV1PageToV2, projectV2ToV1Page } from "@/lib/site/migrate";
import { normalizeSitePage, publicPathForPage, type SitePage, type SitePageTemplate } from "@/lib/site/model";
import { collectEligibleSitePosts } from "@/lib/site/renderData";
import { normalizeSiteDocumentV2, normalizeSiteNiche, type SiteDocumentV2, type SitePilotStartMode, type SiteStudioFeedBlock } from "@/lib/site/schema";
import {
  createSitePageRecord,
  deleteSitePage,
  discardSitePageDraft,
  getSitePageRecord,
  listSitePageRecords,
  publishSitePage,
  rollbackSitePagePublication,
  saveSitePageDraft,
  SitePageConflictError,
  SitePageNotFoundError,
  SitePageValidationError,
  unpublishSitePage,
} from "@/lib/site/store";
import { auditSiteDocumentWhatsApp } from "@/lib/site/whatsapp";
import { hasValidWebhookToken } from "@/lib/social/auth";
import { getSocialTheme, listSocialState } from "@/lib/social/store";
import { sameOrigin } from "@/lib/translations/auth";
import { requestWorkspaceId } from "@/lib/workspaces/request";
import { workspaceSiteBase } from "@/lib/workspaces/sitePath";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const NO_STORE = { "Cache-Control": "no-store" };

function errorResponse(err: unknown, fallbackMessage: string) {
  if (err instanceof SitePageConflictError) {
    return NextResponse.json(
      {
        error: err.message,
        code: "conflict",
        record: err.current,
        page: projectV2ToV1Page(err.current.draftDoc, Boolean(err.current.publishedDoc)),
      },
      { status: 409, headers: NO_STORE },
    );
  }
  if (err instanceof SitePageNotFoundError) {
    return NextResponse.json({ error: err.message }, { status: 404, headers: NO_STORE });
  }
  if (err instanceof SitePageValidationError) {
    return NextResponse.json(
      {
        error: err.message,
        ...(err.code ? { code: err.code } : {}),
        ...(err.issues ? { issues: err.issues } : {}),
      },
      { status: 422, headers: NO_STORE },
    );
  }
  const message = err instanceof Error ? err.message : fallbackMessage;
  return NextResponse.json({ error: message }, { status: 500, headers: NO_STORE });
}

function revalidatePublicSite(ws: string, slug: string) {
  revalidatePath(publicPathForPage(slug));
  revalidatePath(publicPathForPage(slug, workspaceSiteBase(ws)));
  revalidatePath("/sitemap.xml");
}

export async function GET(request: NextRequest) {
  const ws = await requestWorkspaceId(request);
  if (!ws) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  }
  await getRuntimeEnv(ws);

  const slug = request.nextUrl.searchParams.get("slug")?.trim();
  try {
    if (slug) {
      const [record, social] = await Promise.all([
        getSitePageRecord(ws, slug),
        listSocialState(ws).catch(() => null),
      ]);
      if (!record) {
        return NextResponse.json({ error: "Página não encontrada." }, { status: 404, headers: NO_STORE });
      }
      const pinnedIds = record.draftDoc.blocks
        .filter((b): b is SiteStudioFeedBlock => b.type === "studio_feed")
        .flatMap(b => b.props.pinnedPostIds);
      const recentPosts = collectEligibleSitePosts(social?.posts, 500, pinnedIds);
      const page = projectV2ToV1Page(record.draftDoc, Boolean(record.publishedDoc));
      return NextResponse.json(
        {
          page,
          record,
          draftDoc: record.draftDoc,
          publishedDoc: record.publishedDoc,
          draftRevision: record.draftRevision,
          hasPublished: Boolean(record.publishedDoc),
          hasUnpublishedChanges: record.hasUnpublishedChanges,
          publishedAt: record.publishedAt,
          theme: social?.theme ?? null,
          recentPosts,
        },
        { headers: NO_STORE },
      );
    }

    const [records, theme] = await Promise.all([
      listSitePageRecords(ws),
      getSocialTheme(ws).catch(() => null),
    ]);
    const pages = records.map(record => projectV2ToV1Page(record.draftDoc, Boolean(record.publishedDoc)));
    return NextResponse.json({ pages, records, theme }, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Não foi possível carregar as páginas.";
    return NextResponse.json({ error: message }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(request: NextRequest) {
  const viaWebhook = hasValidWebhookToken(request);
  const ws = await requestWorkspaceId(request);
  if (!ws) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  }
  if (!viaWebhook && !sameOrigin(request)) {
    return NextResponse.json({ error: "Origem inválida." }, { status: 403, headers: NO_STORE });
  }
  await getRuntimeEnv(ws);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400, headers: NO_STORE });
  }

  try {
    const action = typeof body.action === "string" ? body.action : "save_draft";

    if (action === "create") {
      const name = typeof body.name === "string" ? body.name : "Nova página";
      const slug = typeof body.slug === "string" ? body.slug : undefined;
      const template: SitePageTemplate =
        body.template === "links" || body.template === "course" ? body.template : "landing";
      const niche = body.niche ? normalizeSiteNiche(body.niche) : undefined;
      const templateId = typeof body.templateId === "string" ? body.templateId : undefined;
      const startMode: SitePilotStartMode | undefined =
        body.startMode === "blank" || body.startMode === "sample" ? body.startMode : undefined;
      const record = await createSitePageRecord(ws, { name, slug, template, niche, templateId, startMode });
      return NextResponse.json(
        { page: projectV2ToV1Page(record.draftDoc, false), record },
        { headers: NO_STORE },
      );
    }

    if (action === "generate") {
      const brief = (typeof body.brief === "string" ? body.brief : "").slice(0, 4000);
      const blockId = typeof body.blockId === "string" && body.blockId ? body.blockId : undefined;
      const rawCurrent = body.doc as Partial<SiteDocumentV2> | undefined;
      const rawV1 = body.page as Partial<SitePage> | undefined;
      const slug = rawCurrent?.slug ?? rawV1?.slug;
      if (typeof slug !== "string" || !slug) {
        return NextResponse.json({ error: "Página base ausente." }, { status: 400, headers: NO_STORE });
      }
      const current = rawCurrent
        ? normalizeSiteDocumentV2(rawCurrent, slug)
        : migrateV1PageToV2(normalizeSitePage(rawV1, slug));
      if (blockId && !current.blocks.some(block => block.id === blockId)) {
        return NextResponse.json({ error: "Bloco não encontrado nesta página." }, { status: 400, headers: NO_STORE });
      }
      const doc = await writeSiteTextWithAi(ws, { doc: current, brief, blockId });
      return NextResponse.json(
        { doc, page: projectV2ToV1Page(doc, Boolean(rawV1?.published)) },
        { headers: NO_STORE },
      );
    }

    const rawDoc = body.doc as Partial<SiteDocumentV2> | undefined;
    const rawPage = (body.page ?? (!rawDoc && typeof body.slug === "string" ? body : undefined)) as
      | (Partial<SitePage> & { slug?: string })
      | undefined;
    const slug =
      (typeof body.slug === "string" && body.slug.trim()) ||
      (typeof rawDoc?.slug === "string" && rawDoc.slug.trim()) ||
      (typeof rawPage?.slug === "string" && rawPage.slug.trim()) ||
      "";
    if (!slug) {
      return NextResponse.json({ error: "Informe o slug da página." }, { status: 400, headers: NO_STORE });
    }

    const baseRevision =
      typeof body.baseRevision === "string" ? body.baseRevision : undefined;
    const nextRevision =
      typeof body.nextRevision === "string" ? body.nextRevision : undefined;

    if (action === "unpublish") {
      const record = await unpublishSitePage(ws, { slug, baseRevision, nextRevision });
      revalidatePublicSite(ws, record.slug);
      return NextResponse.json(
        { page: projectV2ToV1Page(record.draftDoc, false), record },
        { headers: NO_STORE },
      );
    }

    const theme = await getSocialTheme(ws).catch(() => null);
    const brandWhatsApp = theme?.whatsappNumber;

    if (action === "discard_draft") {
      const record = await discardSitePageDraft(ws, { slug, baseRevision, nextRevision });
      return NextResponse.json(
        {
          page: projectV2ToV1Page(record.draftDoc, Boolean(record.publishedDoc)),
          record,
          whatsappAudit: auditSiteDocumentWhatsApp(record.draftDoc, brandWhatsApp),
        },
        { headers: NO_STORE },
      );
    }

    if (action === "rollback_published") {
      const record = await rollbackSitePagePublication(ws, { slug, baseRevision, nextRevision });
      revalidatePublicSite(ws, record.slug);
      return NextResponse.json(
        {
          page: projectV2ToV1Page(record.draftDoc, Boolean(record.publishedDoc)),
          record,
          whatsappAudit: auditSiteDocumentWhatsApp(record.draftDoc, brandWhatsApp),
        },
        { headers: NO_STORE },
      );
    }

    if (action === "publish") {
      const record = await publishSitePage(ws, {
        slug,
        doc: rawDoc,
        page: rawPage,
        baseRevision,
        nextRevision,
        brandName: theme?.brandName,
        brandWhatsApp,
        confirmSamples: body.confirmSamples === true,
      });
      revalidatePublicSite(ws, record.slug);
      return NextResponse.json(
        {
          page: projectV2ToV1Page(record.draftDoc, true),
          record,
          whatsappAudit: auditSiteDocumentWhatsApp(record.draftDoc, brandWhatsApp),
        },
        { headers: NO_STORE },
      );
    }

    // Default (`save_draft` / legacy `save`): persists exclusively to `draft_doc`.
    const record = await saveSitePageDraft(ws, {
      slug,
      doc: rawDoc,
      page: rawPage,
      baseRevision,
      nextRevision,
      brandWhatsApp,
    });
    return NextResponse.json(
      {
        page: projectV2ToV1Page(record.draftDoc, Boolean(record.publishedDoc)),
        record,
        whatsappAudit: auditSiteDocumentWhatsApp(record.draftDoc, brandWhatsApp),
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    return errorResponse(err, "Não foi possível salvar a página.");
  }
}

export async function DELETE(request: NextRequest) {
  const viaWebhook = hasValidWebhookToken(request);
  const ws = await requestWorkspaceId(request);
  if (!ws) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  }
  if (!viaWebhook && !sameOrigin(request)) {
    return NextResponse.json({ error: "Origem inválida." }, { status: 403, headers: NO_STORE });
  }

  const slug = request.nextUrl.searchParams.get("slug")?.trim();
  if (!slug) {
    return NextResponse.json({ error: "Informe ?slug=..." }, { status: 400, headers: NO_STORE });
  }
  try {
    const removed = await deleteSitePage(ws, slug);
    if (!removed) {
      return NextResponse.json({ error: "Página não encontrada." }, { status: 404, headers: NO_STORE });
    }
    revalidatePublicSite(ws, slug === "home" ? "home" : slug);
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err, "Não foi possível excluir a página.");
  }
}
