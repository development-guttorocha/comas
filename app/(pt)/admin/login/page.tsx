import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminLoginScreen } from "@/components/admin/AdminAuthGate";
import { headers } from "next/headers";
import { resolveRequestSiteOrigin } from "@/lib/seo";
import { getSocialSession, sanitizeNextPath } from "@/lib/social/auth";
import { loadGoogleLoginConfig } from "@/lib/social/googleLogin";

const GOOGLE_LOGIN_ERRORS: Record<string, string> = {
  google_config: "O login com Google ainda não está configurado.",
  google_estado: "O login com Google expirou. Tente de novo.",
  google_cancelado: "Login com Google cancelado.",
  google_resposta: "O Google não devolveu a autorização. Tente de novo.",
  google_falha: "Não foi possível confirmar o login com o Google.",
  google_nao_autorizado: "Esta conta Google não tem acesso a nenhum espaço do izibizi.",
};

export const metadata: Metadata = {
  title: "Entrar · Admin · izibizi",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; erro?: string }>;
}) {
  const [{ next, erro }, session, google] = await Promise.all([
    searchParams,
    getSocialSession(),
    loadGoogleLoginConfig(resolveRequestSiteOrigin(await headers())),
  ]);
  const nextPath = sanitizeNextPath(next);

  if (session.authenticated) {
    redirect(nextPath);
  }

  return (
    <AdminLoginScreen
      initialSession={session}
      nextPath={nextPath}
      googleLogin={Boolean(google)}
      initialError={(erro && GOOGLE_LOGIN_ERRORS[erro]) || ""}
    />
  );
}
