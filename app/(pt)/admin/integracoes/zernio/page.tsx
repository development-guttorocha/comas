import type { Metadata } from "next";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import styles from "@/components/admin/admin.module.css";
import { isEnvAllowedEmail, requireSocialSession } from "@/lib/social/auth";
import { SETTINGS_PATH } from "@/lib/social/zernio/oauth";
import { connectionStatus, loadZernioConfig, reportError } from "@/lib/social/zernio/server";
import { IntegrationError } from "@/lib/social/zernio/contracts";
import ConnectButton from "./ConnectButton";

const FAILURES: Record<string, string> = {
  provider_access_denied: "A Zernio recusou a chave ZERNIO_API_KEY. Gere uma chave nova em zernio.com → Settings → API Keys, com acesso ao perfil, e troque o valor na Vercel ou em Conexões.",
  provider_billing_required: "A Zernio pede faturamento ativo neste workspace antes de liberar a API. Confira o plano em zernio.com.",
  provider_profile_missing: "A chave não enxerga nenhum perfil na Zernio. Crie um perfil no dashboard da Zernio ou informe ZERNIO_PROFILE_ID.",
  invalid_profile_id: "ZERNIO_PROFILE_ID não tem o formato de um ID da Zernio (24 caracteres hexadecimais). Corrija ou apague a variável para o Comas usar o perfil padrão.",
  provider_unavailable: "A Zernio não respondeu a tempo. Recarregue a página em instantes.",
  provider_rate_limited: "A Zernio limitou as consultas por alguns instantes. Recarregue a página em um minuto.",
};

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
  let failure: string | null = null;
  const status = await loadZernioConfig().then(connectionStatus).catch(error => {
    reportError("connection_page", error);
    failure = error instanceof IntegrationError ? error.code : "integration_error";
    return null;
  });
  const failureText = failure ? FAILURES[failure] ?? `A consulta à Zernio falhou (${failure}). Recarregue a página para tentar novamente.` : null;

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
              <p style={{ margin: 0 }} role="alert">{failureText ?? "Não foi possível consultar a conexão agora. Recarregue a página para tentar novamente."}</p>
            ) : null}
            {status?.state === "unconfigured" ? (
              <div style={{ display: "grid", gap: 6 }}>
                <strong>Integração aguardando variáveis de ambiente</strong>
                <p className={styles.hint} style={{ margin: 0 }}>
                  Cadastre <code className={styles.mono}>ZERNIO_API_KEY</code> em Conexões ou nas variáveis da Vercel. O perfil padrão da Zernio é usado quando <code className={styles.mono}>ZERNIO_PROFILE_ID</code> não está definido.
                </p>
              </div>
            ) : null}
            {status?.state === "disconnected" ? (
              <p style={{ margin: 0 }}>Nenhuma conta profissional do Instagram está conectada ainda.</p>
            ) : null}
            {status?.state === "disconnected" && !status.canConnect ? (
              <p className={styles.hint} style={{ margin: 0 }}>
                O botão de conexão aparece quando <code className={styles.mono}>ZERNIO_CONNECT_ENABLED=true</code>. Você também pode conectar o Instagram direto no dashboard da Zernio e recarregar esta página.
              </p>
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
            {status && !status.canSchedule && status.state !== "unconfigured" ? (
              <p className={styles.hint} style={{ margin: 0 }}>
                {status.state === "connected" && !status.schedulingEnabled
                  ? <>O agendamento direto está desligado. Para publicar pelo Estúdio, mude <code className={styles.mono}>ZERNIO_SCHEDULING_ENABLED</code> para <code className={styles.mono}>true</code> na Vercel e faça um novo deploy.</>
                  : status.state === "connected" && !status.accountId
                    ? <>Há mais de uma conta conectada. Defina <code className={styles.mono}>ZERNIO_INSTAGRAM_ACCOUNT_ID</code> com a conta que o Estúdio deve usar.</>
                    : <>O agendamento direto fica disponível depois que uma conta do Instagram estiver conectada.</>}{" "}
                Você continua podendo exportar PNG/ZIP no Estúdio.
              </p>
            ) : null}
          </section>
        </div>
      </div>
    </AdminShell>
  );
}
