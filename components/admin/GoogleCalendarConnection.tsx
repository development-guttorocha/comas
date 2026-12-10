"use client";

import { useEffect, useState } from "react";
import { api } from "./client";
import admin from "./admin.module.css";
import styles from "./googleCalendarConnection.module.css";

type Calendar = { id: string; name: string; primary: boolean; timeZone: string | null };
type Connection = {
  configured: boolean;
  connected: boolean;
  missing?: string[];
  account?: string;
  calendarId?: string | null;
  calendarName?: string | null;
  state?: "ready" | "reauthorize" | "unavailable";
  calendars?: Calendar[];
};

const oauthMessages: Record<string, string> = {
  conectado: "Conta Google conectada. Escolha o calendário para as pautas.",
  cancelado: "A autorização foi cancelada. O calendário do Comas continua disponível.",
  estado: "A tentativa de conexão expirou. Inicie novamente.",
  sessao: "A sessão mudou durante a conexão. Entre novamente e tente outra vez.",
  resposta: "O Google não retornou uma autorização válida.",
  falha: "Não foi possível concluir a conexão. Tente novamente.",
  tabela: "A tabela da conexão não existe no Supabase. Aplique supabase/comas_google_calendar_connections.sql e conecte de novo.",
};

export default function GoogleCalendarConnection({ oauth }: { oauth?: string }) {
  const [connection, setConnection] = useState<Connection | null>(null);
  const [choice, setChoice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(oauth ? oauthMessages[oauth] ?? "" : "");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    api<Connection>("/api/social/google/connection")
      .then(result => { if (active) { setConnection(result); setChoice(result.calendarId ?? ""); } })
      .catch(() => { if (active) setError("Não foi possível consultar a conexão. Tente novamente."); });
    return () => { active = false; };
  }, [retry]);

  async function selectCalendar() {
    if (!choice) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const saved = await api<{ calendarId: string; calendarName: string }>("/api/social/google/connection", {
        method: "PATCH", body: { calendarId: choice },
      });
      setConnection(current => current ? { ...current, calendarId: saved.calendarId, calendarName: saved.calendarName } : current);
      setNotice("Calendário escolhido. Suas pautas continuam no Comas até você autorizar o envio ao Google em uma próxima etapa.");
    } catch (error) { setError(error instanceof Error ? error.message : "Não foi possível escolher o calendário."); }
    finally { setBusy(false); }
  }

  async function disconnect() {
    if (!window.confirm("Desconectar a conta Google? Seus posts e datas no Comas permanecem. Eventos enviados futuramente ao Google não serão removidos automaticamente.")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await api<{ connected: false; revoked?: boolean }>("/api/social/google/connection", { method: "DELETE" });
      setConnection({ configured: true, connected: false });
      setChoice("");
      setNotice(result.revoked === false
        ? "Conexão removida do Comas. Se desejar, revogue também o acesso nas configurações da sua Conta Google."
        : "Conta Google desconectada. O calendário do Comas permanece disponível.");
    } catch (error) { setError(error instanceof Error ? error.message : "Não foi possível desconectar."); }
    finally { setBusy(false); }
  }

  return <div className={styles.panel}>
    {notice && <p className={styles.notice} role="status">{notice}</p>}
    {error && <p className={styles.error} role="alert">{error} <button type="button" onClick={() => { setError(""); setRetry(value => value + 1); }}>Tentar novamente</button></p>}
    {!connection ? <p role="status">{error ? "Conexão indisponível no momento." : "Carregando conexão…"}</p> : !connection.configured ? <>
      <h2>Integração ainda não configurada</h2>
      <p>O calendário editorial do Comas continua funcionando. Para liberar a conexão, crie um cliente OAuth do tipo “Aplicativo web” no Google Cloud com a URI de retorno <code>{typeof window === "undefined" ? "/api/social/google/callback" : `${window.location.origin}/api/social/google/callback`}</code> e cadastre em Conexões (ou nas variáveis da Vercel):</p>
      {connection.missing?.length ? <ul>{connection.missing.map(name => <li key={name}><code>{name}</code></li>)}</ul> : null}
    </> : !connection.connected ? <>
      <h2>Conectar Google Calendar</h2>
      <p>Autorize o Comas a ver a lista dos seus calendários. Nenhum evento será criado nesta etapa.</p>
      <a className={`${admin.button} ${admin.primary}`} href="/api/social/google/connect">Conectar Google</a>
    </> : <>
      <div className={styles.account}>
        <div><h2>Conta conectada</h2><p>{connection.account || "Conta Google"}</p></div>
        <span data-state={connection.state}>{connection.state === "ready" ? "Conectada" : connection.state === "reauthorize" ? "Reautorização necessária" : "Google indisponível"}</span>
      </div>
      <p>Calendário escolhido: <strong>{connection.calendarName ?? "Nenhum"}</strong></p>
      {connection.state === "ready" ? <div className={styles.choice}>
        <label>Escolher calendário para as pautas
          <select value={choice} onChange={event => setChoice(event.target.value)} disabled={busy}>
            <option value="">Selecione um calendário</option>
            {connection.calendars?.map(item => <option key={item.id} value={item.id}>{item.name}{item.primary ? " · principal" : ""}</option>)}
          </select>
        </label>
        <button type="button" className={`${admin.button} ${admin.primary}`} disabled={!choice || choice === connection.calendarId || busy}
          onClick={() => void selectCalendar()}>{busy ? "Salvando…" : "Salvar escolha"}</button>
        {!connection.calendars?.length && <p>Nenhum calendário com permissão de edição foi encontrado nesta conta.</p>}
      </div> : <p>{connection.state === "reauthorize" ? "O acesso expirou. Conecte a conta novamente para escolher um calendário." : "Não foi possível consultar o Google agora. Sua escolha salva permanece no Comas."}</p>}
      <div className={styles.secondaryActions}>
        <a className={admin.button} href="/api/social/google/connect">Conectar novamente</a>
        <button type="button" className={`${admin.button} ${admin.ghost} ${admin.danger}`} disabled={busy}
          onClick={() => void disconnect()}>Desconectar</button>
        {connection.state === "unavailable" && <button type="button" className={admin.button} onClick={() => setRetry(value => value + 1)}>Tentar novamente</button>}
      </div>
    </>}
  </div>;
}
