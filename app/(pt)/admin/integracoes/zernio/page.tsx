import type { Metadata } from "next";
import { isEnvAllowedEmail, requireSocialSession } from "@/lib/social/auth";
import { SETTINGS_PATH } from "@/lib/social/zernio/oauth";
import { connectionStatus, getZernioConfig, reportError } from "@/lib/social/zernio/server";
import ConnectButton from "./ConnectButton";

export const metadata: Metadata = {
  title: "Instagram via Zernio · Admin · Comas",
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
    return <main className="mx-auto max-w-2xl px-6 py-12"><p>Acesso reservado aos administradores responsáveis pela integração.</p></main>;
  }

  const { conexao } = await searchParams;
  const status = await connectionStatus(getZernioConfig()).catch(error => {
    reportError("connection_page", error);
    return null;
  });
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-6 py-12">
      <h1 className="text-3xl font-semibold">Instagram via Zernio</h1>
      {conexao === "confirmada" && status?.state === "connected" && <p role="status">Conexão confirmada.</p>}
      {conexao === "pendente" && <p role="status">A conexão ainda precisa ser confirmada no Instagram.</p>}
      {!status && <p>Não foi possível consultar a conexão agora. Recarregue a página para tentar novamente.</p>}
      {status?.state === "unconfigured" && <p>A integração ainda precisa ser configurada no servidor.</p>}
      {status?.state === "disconnected" && <p>Nenhuma conta profissional do Instagram está conectada.</p>}
      {status?.state === "connected" && (
        <section aria-labelledby="contas-zernio">
          <h2 id="contas-zernio" className="font-semibold">Contas conectadas</h2>
          <ul className="list-disc pl-6">
            {status.accounts.map(account => <li key={account.id}>{account.username ? "@" + account.username : "Conta do Instagram"}</li>)}
          </ul>
        </section>
      )}
      {status?.canConnect && (
        <div className="space-y-3">
          <p>Use uma conta Business ou Creator e autorize a permissão de publicação na tela do Instagram.</p>
          <ConnectButton />
        </div>
      )}
      {!status?.canSchedule && <p>O agendamento pela Zernio está indisponível. Você pode continuar exportando no Estúdio.</p>}
    </main>
  );
}
