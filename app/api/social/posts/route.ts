import { NextResponse, type NextRequest } from "next/server";
import { getRuntimeEnv } from "@/lib/admin/apiKeys";
import { getConfiguredAiProvider } from "@/lib/social/ai";
import {
  clearSessionCookie,
  getSocialSession,
  hasValidWebhookToken,
  sendLoginCode,
  setSessionCookie,
  verifyLoginCode,
} from "@/lib/social/auth";
import {
  getSocialPostById,
  listSocialState, listSocialTrash, saveSocialPost, saveSocialTheme, setSocialPostTrashed, SocialPostUnavailableError,
} from "@/lib/social/store";
import { studioViewOfLegacyPost } from "@/lib/social/legacyToStudio";
import { validateWhatsAppNumber } from "@/lib/site/whatsapp";
import type { SocialPost, SocialTheme } from "@/lib/social/types";

const NO_STORE = { "Cache-Control": "no-store" };

async function authorize(request: NextRequest): Promise<boolean> {
  if (hasValidWebhookToken(request)) return true;
  const session = await getSocialSession();
  return session.authenticated;
}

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

  const env = await getRuntimeEnv();

  if (request.nextUrl.searchParams.get("session") === "1") {
    return NextResponse.json(
      {
        authMode: session.authMode,
        authRequired: session.authRequired,
        configured: session.configured,
        missingEnv: session.missingEnv,
        authenticated: true,
        email: session.email,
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
      return NextResponse.json({ items: await listSocialTrash() }, { headers: NO_STORE });
    } catch {
      return NextResponse.json({ error: "Não foi possível carregar a lixeira." }, { status: 500, headers: NO_STORE });
    }
  }

  const singleId = request.nextUrl.searchParams.get("id")?.trim();
  if (singleId) {
    try {
      const result = await getSocialPostById(singleId);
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
    const state = await listSocialState();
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
      const { email } = verifyLoginCode(challengeToken, code);
      const res = NextResponse.json({ ok: true, email }, { headers: NO_STORE });
      setSessionCookie(res, email);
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

  if (!(await authorize(request))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  }

  try {
    if (body.action === "restore_post") {
      if (!(await getSocialSession()).authenticated) {
        return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
      }
      const id = typeof body.id === "string" ? body.id.trim() : "";
      if (!id) return NextResponse.json({ error: "Informe o post a restaurar." }, { status: 400, headers: NO_STORE });
      if (!(await setSocialPostTrashed(id, false))) {
        return NextResponse.json({ error: "Este post já saiu da lixeira." }, { status: 404, headers: NO_STORE });
      }
      return NextResponse.json({ ok: true }, { headers: NO_STORE });
    }

    if (body.action === "save_theme" && body.theme) {
      const incoming = body.theme as SocialTheme;
      const rawWa = typeof incoming.whatsappNumber === "string" ? incoming.whatsappNumber : "";
      const waCheck = validateWhatsAppNumber(rawWa);
      if (!waCheck.empty && !waCheck.valid) {
        return NextResponse.json({ error: waCheck.error ?? "Número de WhatsApp inválido." }, { status: 400, headers: NO_STORE });
      }
      const theme = await saveSocialTheme({
        ...incoming,
        whatsappNumber: waCheck.valid ? waCheck.digits : "",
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

    const saved = await saveSocialPost(post, body.action === "update_post");
    return NextResponse.json(saved, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro ao salvar.";
    return NextResponse.json({ error: message }, { status: err instanceof SocialPostUnavailableError ? 409 : 500, headers: NO_STORE });
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await authorize(request))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: NO_STORE });
  }

  const id = request.nextUrl.searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "Informe ?id=..." }, { status: 400, headers: NO_STORE });
  }

  try {
    await setSocialPostTrashed(id, true);
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro ao excluir.";
    return NextResponse.json({ error: message }, { status: 500, headers: NO_STORE });
  }
}
