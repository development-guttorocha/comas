import type { Metadata } from "next";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import styles from "@/components/admin/admin.module.css";
import { isEnvAllowedEmail, requireSocialSession } from "@/lib/social/auth";
import { SETTINGS_PATH } from "@/lib/social/zernio/oauth";
import { connectionStatus, getZernioConfig, reportError } from "@/lib/social/zernio/server";
import ConnectButton from "./ConnectButton";

export const metadata: Metadata = {
  title: "Instagram via Zernio · Dot Comas",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function ZernioSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ conexao?: string }>;
}) {
  const session = await requireSocialSession(SETTINGS_PATH);
  if (!session.email || !isEnvAllowedEmail(session.email)) {
    return (
      <AdminShell crumbs={[{ label: "Conexões", href: "/admin/chaves" }, { label: "Instagram (Zernio)" }]}>
        <div className={styles.sheet}>
          <div className={styles.page}>
            <h1 className={styles.title}>Instagram via Zernio</h1>
            <p className={styles.subtitle}>Acesso reservado aos administradores responsáveis pela integração.</p>
          </div>
        </div>
      </AdminShell>
    );
  }

  const { conexao } = await searchParams;
  const status = await connectionStatus(getZernioConfig()).catch(error => {
    reportError("connection_page", error);
    return null;
  });

  return (
    <AdminShell
      crumbs={[{ label: "Conexões", href: "/admin/chaves" }, { label: "Instagram (Zernio)" }]}
      actions={
        <Link href="/admin/calendario" className={styles.button}>
          Ver calendário
        </Link>
      }
    >
      <div className={styles.sheet}>
        <div className={styles.page} style={{ maxWidth: 760 }}>
          <div className={styles.headerRow}>
            <div>
              <h1 className={styles.title}>Instagram via Zernio</h1>
              <p className={styles.subtitle}>
                Agende carrosséis e imagens direto do Estúdio Dot Comas para o seu perfil profissional do Instagram.
              </p>
            </div>
          </div>

          {conexao === "confirmada" && status?.state === "connected" ? (
            <div className={styles.panel} style={{ padding: 14, borderColor: "#cde4d9", background: "#f1f9f5" }} role="status">
              <strong style={{ color: "var(--good)" }}>Conexão confirmada!</strong> Sua conta do Instagram está pronta para agendamentos.
            </div>
          ) : null}

          {conexao === "pendente" ? (
            <div className={styles.panel} style={{ padding: 14, borderColor: "#f0d7ad", background: "#fdf6ea" }} role="status">
              A conexão ainda precisa ser confirmada na tela do Instagram.
            </div>
          ) : null}

          <section className={styles.panel} style={{ padding: 20, display: "grid", gap: 14 }}>
            {!status ? (
              <p style={{ margin: 0 }}>Não foi possível consultar a conexão agora. Recarregue a página para tentar novamente.</p>
            ) : null}
            {status?.state === "unconfigured" ? (
              <div style={{ display: "grid", gap: 6 }}>
                <strong>Integração aguardando variáveis de ambiente</strong>
                <p className={styles.hint} style={{ margin: 0 }}>
                  Configure <code className={styles.mono}>ZERNIO_API_KEY</code>, <code className={styles.mono}>ZERNIO_PROFILE_ID</code> e <code className={styles.mono}>ZERNIO_PUBLIC_ORIGIN</code> nas variáveis do projeto.
                </p>
              </div>
            ) : null}
            {status?.state === "disconnected" ? (
              <p style={{ margin: 0 }}>Nenhuma conta profissional do Instagram está conectada ainda.</p>
            ) : null}
            {status?.state === "connected" ? (
              <div style={{ display: "grid", gap: 8 }}>
                <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Contas conectadas</h2>
                <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4 }}>
                  {status.accounts.map(account => (
                    <li key={account.id}>
                      <strong>{account.username ? `@${account.username}` : "Conta do Instagram"}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {status?.canConnect ? (
              <div style={{ display: "grid", gap: 10 }}>
                <p className={styles.hint} style={{ margin: 0 }}>
                  Use uma conta Business ou Creator e autorize a permissão de publicação na tela do Instagram.
                </p>
                <div>
                  <ConnectButton />
                </div>
              </div>
            ) : null}
            {status && !status.canSchedule ? (
              <p className={styles.hint} style={{ margin: 0 }}>
                O agendamento direto pela Zernio está em modo somente leitura até que <code className={styles.mono}>ZERNIO_SCHEDULING_ENABLED=true</code> e <code className={styles.mono}>ZERNIO_INSTAGRAM_ACCOUNT_ID</code> estejam definidos. Você continua podendo exportar PNG/ZIP no Estúdio.
              </p>
            ) : null}
          </section>
        </div>
      </div>
    </AdminShell>
  );
}
