import type { Metadata } from "next";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import GoogleCalendarConnection from "@/components/admin/GoogleCalendarConnection";
import admin from "@/components/admin/admin.module.css";
import { requireSocialSession } from "@/lib/social/auth";
import { describeGoogleClient, loadGoogleConfig } from "@/lib/social/googleCalendar/oauth";

const FROM = { conexoes: "Conexões do izibizi", vercel: "variáveis da Vercel", ausente: "lugar nenhum" } as const;

/** When Google refused the client, say which ID and secret were used and where each came from. */
async function clientDetail(): Promise<string | undefined> {
  const config = await loadGoogleConfig().catch(() => null);
  if (!config) return undefined;
  const info = describeGoogleClient(config);
  return `Em uso agora: Client ID que começa com ${info.clientId} (de ${FROM[info.idFrom]}) e Client Secret ${info.secretShape} (de ${FROM[info.secretFrom]}).`
    + (info.sameValue ? " O Client Secret está igual ao Client ID." : "")
    + (info.idFrom !== info.secretFrom ? " ID e secret vêm de lugares diferentes, o que costuma misturar clientes." : "");
}

export const metadata: Metadata = {
  title: "Google Calendar · izibizi",
  robots: { index: false, follow: false },
};

export default async function GoogleCalendarPage({ searchParams }: { searchParams: Promise<{ oauth?: string | string[] }> }) {
  await requireSocialSession("/admin/integracoes/google");
  const { oauth } = await searchParams;
  const detail = oauth === "cliente" ? await clientDetail() : undefined;
  return <AdminShell crumbs={[{ label: "Calendário", href: "/admin/calendario" }, { label: "Google Calendar" }]}>
    <div className={admin.sheet}>
      <div className={admin.page}>
        <h1 className={admin.title}>Google Calendar</h1>
        <p className={admin.hint}>
          Conecte sua agenda para espelhar automaticamente os posts agendados no Calendário editorial e no Estúdio. Ao remarcar, o evento é atualizado; ao remover a data ou enviar o post para a lixeira, o evento espelhado é removido.
        </p>
        <GoogleCalendarConnection oauth={typeof oauth === "string" ? oauth : undefined} detail={detail} />
        <Link href="/admin/calendario" className={admin.button}>Voltar ao calendário</Link>
      </div>
    </div>
  </AdminShell>;
}
