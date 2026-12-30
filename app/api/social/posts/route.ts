import { cleanBrandFields } from "@/lib/social/brandLook";
import { instagramPostUrl } from "@/lib/social/instagramPostUrl";
import { NextResponse, type NextRequest } from "next/server";
import { getRuntimeEnv } from "@/lib/admin/apiKeys";
import { getConfiguredAiProvider } from "@/lib/social/ai";
import {
  clearSessionCookie,
  completeLogin,
  getSocialSession,
  hasValidWebhookToken,
  sendLoginCode,
  setSessionCookie,
} from "@/lib/social/auth";
import { DEFAULT_WORKSPACE_ID } from "@/lib/workspaces/scope";
import { requestWorkspaceId } from "@/lib/workspaces/request";
import { CALENDAR_FORMAT_LABELS } from "@/lib/social/calendar";
import { studioPostUrl, syncPostToGoogleCalendar } from "@/lib/social/googleCalendar/sync";
import {
  getSocialPostById,
  getSocialTheme,
  listCalendarPosts,
  listSocialState, listSocialTrash, saveSocialPost, saveSocialTheme, setSocialPostTrashed, SocialPostUnavailableError,
} from "@/lib/social/store";
import { studioViewOfLegacyPost } from "@/lib/social/legacyToStudio";
import { summarizePosts } from "@/lib/social/postSummary";
import { getSupabaseConfig } from "@/lib/supabase";
import { describeScheduleList } from "@/lib/social/zernio/calendarSchedules";
import { cancelActiveSchedulesForPost, PartialCancelError } from "@/lib/social/zernio/schedule";
import { createProvider, createStore, loadZernioConfig } from "@/lib/social/zernio/server";
import { validateWhatsAppNumber } from "@/lib/site/whatsapp";
import type { SocialPost, SocialTheme } from "@/lib/social/types";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Reads the workspace's keys and its data at the same time: each read is a full trip to the database.
 * Without a database address in the environment, the keys come first because they may hold it.
 */
async function readWithEnv<T>(ws: string, read: () => Promise<T>) {
  if (!getSupabaseConfig()) {
    const env = await getRuntimeEnv(ws);
    return [env, await read()] as const;
  }
  return Promise.all([getRuntimeEnv(ws), read()] as const);
}

const authorize = (request: NextRequest) => requestWorkspaceId(request);

export async function GET(request: NextRequest) {
  const session = await getSocialSession();
  const webhookAuthorized = hasValidWebhookToken(request);

  if (!session.authenticated && !webhookAuthorized) {
    return NextResponse.json(
      {
        error: "Não autorizado.",
        authMode: session.authMode,
        authRequired: session.authRequired,
        configured: session.configured,
        missingEnv: session.missingEnv,
        authenticated: false,
      },
      { status: 401, headers: NO_STORE },
    );
  }

  // Automations with the webhook secret act on the default workspace; people on their session's one.
  const ws = session.authenticated && session.workspace ? session.workspace.id : DEFAULT_WORKSPACE_ID;

  if (request.nextUrl.searchParams.get("session") === "1") {
    const env = await getRuntimeEnv(ws);
    return NextResponse.json(
      {
        authMode: session.authMode,
        authRequired: session.authRequired,
        configured: session.configured,
        missingEnv: session.missingEnv,
        authenticated: true,
        email: session.email,
        workspace: session.workspace,
        role: session.role,
        workspaces: session.workspaces,
        aiProvider: getConfiguredAiProvider(env),
      },
      { headers: NO_STORE },
    );
  }

  if (request.nextUrl.searchParams.get("trash") === "1") {
    if (!session.authenticated) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
    }
    try {
      return NextResponse.json({ items: await listSocialTrash(ws) }, { headers: NO_STORE });
    } catch {
      return NextResponse.json({ error: "Não foi possível carregar a lixeira." }, { status: 500, headers: NO_STORE });
    }
  }

  const singleId = request.nextUrl.searchParams.get("id")?.trim();
  if (singleId) {
    try {
      const [env, result] = await readWithEnv(ws, () => getSocialPostById(ws, singleId));
      if (!result.post) {
        return NextResponse.json({ error: "Post não encontrado." }, { status: 404, headers: NO_STORE });
      }
      return NextResponse.json(
        {
          // The Studio is the only editor: old form-editor posts open there as Studio documents.
          post: session.authenticated ? studioViewOfLegacyPost(result.post) : result.post,
          theme: result.theme,
          storage: result.storage,
          aiProvider: getConfiguredAiProvider(env),
          authMode: session.authMode,
          authRequired: session.authRequired,
          configured: session.configured,
          missingEnv: session.missingEnv,
          authenticated: true,
          email: session.email,
        },
        { headers: NO_STORE },
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Serviço de dados temporariamente indisponível.";
      return NextResponse.json({ error: message }, { status: 503, headers: NO_STORE });
    }
  }

  try {
    const view = request.nextUrl.searchParams.get("view");
    // Light views for the screens: the brand alone, or one card (cover only) per post.
    if (view === "theme") {
      const [env, theme] = await readWithEnv(ws, () => getSocialTheme(ws, { strict: true }));
      return NextResponse.json({ theme, aiProvider: getConfiguredAiProvider(env) }, { headers: NO_STORE });
    }
    const [env, state] = await readWithEnv(ws, () => listSocialState(ws));
    if (view === "list") {
      return NextResponse.json(
        {
          posts: summarizePosts(state.posts),
          // Counts reels too: tells a brand new space from one that only has videos.
          total: state.posts.length,
          theme: state.theme,
          aiProvider: getConfiguredAiProvider(env),
        },
        { headers: NO_STORE },
      );
    }
    return NextResponse.json(
      {
        ...state,
        posts: session.authenticated ? state.posts.map(studioViewOfLegacyPost) : state.posts,
        aiProvider: getConfiguredAiProvider(env),
        authMode: session.authMode,
        authRequired: session.authRequired,
        configured: session.configured,
        missingEnv: session.missingEnv,
        authenticated: true,
        email: session.email,
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Serviço de dados temporariamente indisponível.";
    return NextResponse.json({ error: message }, { status: 503, headers: NO_STORE });
  }
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400, headers: NO_STORE });
  }

  if (body.action === "request_code") {
    const email = typeof body.email === "string" ? body.email : "";
    try {
      const { challengeToken } = await sendLoginCode(email);
      return NextResponse.json({ challengeToken }, { headers: NO_STORE });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erro ao enviar código.";
      return NextResponse.json({ error: message }, { status: 400, headers: NO_STORE });
    }
  }

  if (body.action === "verify_code") {
    const challengeToken = typeof body.challengeToken === "string" ? body.challengeToken : "";
    const code = typeof body.code === "string" ? body.code : "";
    try {
      const { email, workspaceId } = await completeLogin(challengeToken, code);
      const res = NextResponse.json({ ok: true, email, workspaceId }, { headers: NO_STORE });
      setSessionCookie(res, email, { workspaceId, member: true });
      return res;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Código inválido.";
      return NextResponse.json({ error: message }, { status: 401, headers: NO_STORE });
    }
  }

  if (body.action === "logout") {
    const res = NextResponse.json({ ok: true }, { headers: NO_STORE });
    clearSessionCookie(res);
    return res;
  }

  const ws = await authorize(request);
  if (!ws) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  }

  try {
    if (body.action === "restore_post") {
      const session = await getSocialSession();
      if (!session.authenticated) {
        return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
      }
      const id = typeof body.id === "string" ? body.id.trim() : "";
      if (!id) return NextResponse.json({ error: "Informe o post a restaurar." }, { status: 400, headers: NO_STORE });
      if (!(await setSocialPostTrashed(ws, id, false))) {
        return NextResponse.json({ error: "Este post já saiu da lixeira." }, { status: 404, headers: NO_STORE });
      }
      let googleSync = undefined;
      if (session.email) {
        const calendarPosts = await listCalendarPosts(ws).catch(() => []);
        const restored = calendarPosts.find(item => item.id === id);
        if (restored?.plannedDate) {
          googleSync = await syncPostToGoogleCalendar({
            workspaceId: ws,
            ownerEmail: session.email,
            postId: restored.id,
            title: restored.title,
            plannedDate: restored.plannedDate,
            formatLabel: CALENDAR_FORMAT_LABELS[restored.format],
            studioUrl: studioPostUrl(restored.id, new URL(request.url).origin, restored.format),
          });
        }
      }
      return NextResponse.json({ ok: true, ...(googleSync ? { googleSync } : {}) }, { headers: NO_STORE });
    }

    if (body.action === "save_theme" && body.theme) {
      const incoming = body.theme as SocialTheme;
      const rawWa = typeof incoming.whatsappNumber === "string" ? incoming.whatsappNumber : "";
      const waCheck = validateWhatsAppNumber(rawWa);
      if (!waCheck.empty && !waCheck.valid) {
        return NextResponse.json({ error: waCheck.error ?? "Número de WhatsApp inválido." }, { status: 400, headers: NO_STORE });
      }
      const theme = await saveSocialTheme(ws, {
        ...cleanBrandFields(incoming),
        whatsappNumber: waCheck.valid ? waCheck.digits : "",
        aiPersona: typeof incoming.aiPersona === "string" ? incoming.aiPersona.slice(0, 4000) : "",
      });
      return NextResponse.json({ theme }, { headers: NO_STORE });
    }

    const post = (body.post ?? body) as SocialPost;
    if (!post?.id || !Array.isArray(post.slides)) {
      return NextResponse.json(
        { error: "Post inválido: informe id e slides." },
        { status: 400, headers: NO_STORE },
      );
    }

    if (post.instagramPermalink && !instagramPostUrl(post.instagramPermalink)) {
      return NextResponse.json({ error: "Informe o link de uma publicação do Instagram ou deixe o campo vazio." }, { status: 400, headers: NO_STORE });
    }
    const saved = await saveSocialPost(ws, post, body.action === "update_post");
    return NextResponse.json(saved, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro ao salvar.";
    return NextResponse.json({ error: message }, { status: err instanceof SocialPostUnavailableError ? 409 : 500, headers: NO_STORE });
  }
}

export async function DELETE(request: NextRequest) {
  const ws = await authorize(request);
  if (!ws) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  }

  const id = request.nextUrl.searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "Informe ?id=..." }, { status: 400, headers: NO_STORE });
  }

  try {
    let cancelledInstagramSchedules = 0;
    if (getSupabaseConfig()) {
      const zernioConfig = await loadZernioConfig(ws).catch(() => null);
      if (zernioConfig) {
        const zernioStore = createStore(zernioConfig);
        const activeSchedules = await zernioStore.listActiveForPost(id).catch(() => []);
        if (activeSchedules.length > 0) {
          if (request.nextUrl.searchParams.get("cancelSchedules") !== "1") {
            return NextResponse.json(
              {
                error: "Este post ainda está agendado no Instagram. Cancele o envio antes de mover para a lixeira.",
                code: "active_instagram_schedule",
                schedules: activeSchedules,
              },
              { status: 409, headers: NO_STORE },
            );
          }
          try {
            const cancelled = await cancelActiveSchedulesForPost(id, createProvider(zernioConfig), zernioStore);
            cancelledInstagramSchedules = cancelled.length;
          } catch (cancelError) {
            const failedDetail = cancelError instanceof PartialCancelError && cancelError.failed.length > 0
              ? ` (${describeScheduleList(cancelError.failed)})`
              : "";
            return NextResponse.json(
              {
                error: `Não foi possível cancelar o agendamento no Instagram${failedDetail}. O post permanece fora da lixeira.`,
                code: "instagram_cancel_failed",
                ...(cancelError instanceof PartialCancelError ? { failedSchedules: cancelError.failed } : {}),
              },
              { status: 502, headers: NO_STORE },
            );
          }
        }
      }
    }

    await setSocialPostTrashed(ws, id, true);
    const session = await getSocialSession();
    const googleSync = session.authenticated && session.email
      ? await syncPostToGoogleCalendar({
          workspaceId: ws,
          ownerEmail: session.email,
          postId: id,
          plannedDate: null,
        })
      : undefined;
    return NextResponse.json(
      { ok: true, cancelledInstagramSchedules, ...(googleSync ? { googleSync } : {}) },
      { headers: NO_STORE },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro ao excluir.";
    return NextResponse.json({ error: message }, { status: 500, headers: NO_STORE });
  }
}
