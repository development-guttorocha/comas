import type { Metadata } from "next";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import GoogleCalendarConnection from "@/components/admin/GoogleCalendarConnection";
import admin from "@/components/admin/admin.module.css";
import { requireSocialSession } from "@/lib/social/auth";

export const metadata: Metadata = {
  title: "Google Calendar · izibizi",
  robots: { index: false, follow: false },
};

export default async function GoogleCalendarPage({ searchParams }: { searchParams: Promise<{ oauth?: string | string[] }> }) {
  await requireSocialSession("/admin/integracoes/google");
  const { oauth } = await searchParams;
  return <AdminShell crumbs={[{ label: "Calendário", href: "/admin/calendario" }, { label: "Google Calendar" }]}>
    <div className={admin.sheet}>
      <div className={admin.page}>
        <h1 className={admin.title}>Google Calendar</h1>
        <p className={admin.hint}>Escolha onde suas pautas poderão aparecer quando a sincronização for ativada.</p>
        <GoogleCalendarConnection oauth={typeof oauth === "string" ? oauth : undefined} />
        <Link href="/admin/calendario" className={admin.button}>Voltar ao calendário</Link>
      </div>
    </div>
  </AdminShell>;
}
