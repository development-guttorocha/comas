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
  calendarMissing?: boolean;
  redirectUri?: string;
  originMismatch?: boolean;
  state?: "ready" | "reauthorize" | "unavailable";
  calendars?: Calendar[];
};

const oauthSuccessMessages: Record<string, string> = {
  conectado: "Conta Google conectada. Confira ou altere o calendário escolhido abaixo.",
};

const oauthErrorMessages: Record<string, string> = {
  cancelado: "A autorização foi cancelada. O calendário do izibizi continua disponível.",
  recusado: "O Google recusou a autorização. Verifique se sua conta tem acesso de teste no aplicativo OAuth.",
  estado: "A tentativa de conexão expirou. Inicie novamente.",
  sessao: "A sessão mudou durante a conexão. Entre novamente e tente outra vez.",
  resposta: "O Google não retornou uma autorização válida.",
  escopo: "A autorização não incluiu permissão completa para ler e criar eventos. Reconecte marcando todas as permissões do Google Calendar.",
  token: "O Google recusou a troca do código de acesso. Confira o Client Secret e a URI de retorno.",
  cliente: "O Google não reconheceu o Client ID e o Client Secret. Confira se o Client Secret salvo na Vercel ou em Conexões é o mesmo do cliente OAuth no Google Cloud.",
  uri: "O Google não aceitou a URI de retorno deste endereço. Confira se ela está cadastrada no cliente OAuth; mudanças podem levar alguns minutos.",
  codigo: "O código do Google expirou ou já foi usado. Clique em Conectar Google de novo.",
  refresh: "O Google não devolveu acesso permanente. Remova o acesso do izibizi em myaccount.google.com/permissions e conecte de novo.",
  indisponivel: "O Google está temporariamente indisponível para concluir a conexão. Tente novamente em instantes.",
  origem: "Este endereço não corresponde à URI de retorno configurada para o Google Calendar.",
  config: "Credenciais do Google Calendar ou banco ainda não configurados.",
  tabela: "A tabela da conexão não existe no Supabase. Aplique supabase/comas_google_calendar_connections.sql e conecte de novo.",
  falha: "Não foi possível concluir a conexão. Tente novamente.",
};

export default function GoogleCalendarConnection({ oauth, detail }: { oauth?: string; detail?: string }) {
  const [connection, setConnection] = useState<Connection | null>(null);
  const [loading, setLoading] = useState(true);
  const [choice, setChoice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(() =>
    oauth && !oauthSuccessMessages[oauth]
      ? [oauthErrorMessages[oauth] ?? "Não foi possível concluir a conexão. Tente novamente.", detail].filter(Boolean).join(" ")
      : "",
  );
  const [notice, setNotice] = useState(() => (oauth ? oauthSuccessMessages[oauth] ?? "" : ""));
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.has("oauth")) {
      url.searchParams.delete("oauth");
      window.history.replaceState(window.history.state, "", url);
    }
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api<Connection>("/api/social/google/connection")
      .then(result => {
        if (!active) return;
        setConnection(result);
        setChoice(result.calendarId ?? "");
      })
      .catch(err => {
        if (!active) return;
        if ((err as { status?: number })?.status === 401) {
          window.location.replace("/admin/login?next=%2Fadmin%2Fintegracoes%2Fgoogle");
          return;
        }
        setError(err instanceof Error ? err.message : "Não foi possível consultar a conexão. Tente novamente.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [retry]);

  async function selectCalendar() {
    if (!choice) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const saved = await api<{ calendarId: string; calendarName: string }>("/api/social/google/connection", {
        method: "PATCH", body: { calendarId: choice },
      });
      setConnection(current =>
        current
          ? { ...current, calendarId: saved.calendarId, calendarName: saved.calendarName, calendarMissing: false }
          : current,
      );
      setNotice("Calendário salvo! Suas novas datas editoriais e compromissos externos já sincronizam automaticamente.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível escolher o calendário.");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (!window.confirm("Desconectar a conta Google? Seus posts e datas no izibizi permanecem. Eventos já sincronizados no Google não serão removidos automaticamente.")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await api<{ connected: false; revoked?: boolean }>("/api/social/google/connection", { method: "DELETE" });
      setConnection(current => ({
        configured: true,
        connected: false,
        redirectUri: current?.redirectUri,
        originMismatch: current?.originMismatch,
      }));
      setChoice("");
      setNotice(result.revoked === false
        ? "Conexão removida do izibizi. Se desejar, revogue também o acesso nas configurações da sua Conta Google."
        : "Conta Google desconectada. O calendário do izibizi permanece disponível.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível desconectar.");
    } finally {
      setBusy(false);
    }
  }

  return <div className={styles.panel}>
    {notice && <p className={styles.notice} role="status">{notice}</p>}
    {error && <p className={styles.error} role="alert">{error} <button type="button" onClick={() => { setError(""); setRetry(value => value + 1); }}>Tentar novamente</button></p>}
    {connection?.originMismatch && connection.redirectUri ? (
      <p className={styles.error} role="alert">
        Atenção: a URI de retorno configurada (<code>{connection.redirectUri}</code>) difere deste endereço (<code>{typeof window === "undefined" ? "" : window.location.origin}</code>). Inicie a conexão pelo domínio configurado.
      </p>
    ) : null}
    {loading && !connection ? <p role="status">Carregando conexão…</p> : !connection ? <p role="status">Conexão indisponível no momento.</p> : !connection.configured ? <>
      <h2>Integração ainda não configurada</h2>
      <p>O calendário editorial do izibizi continua funcionando. Para liberar a conexão, crie um cliente OAuth do tipo “Aplicativo web” no Google Cloud com a URI de retorno <code>{connection.redirectUri || (typeof window === "undefined" ? "/api/social/google/callback" : `${window.location.origin}/api/social/google/callback`)}</code> e cadastre em Conexões (ou nas variáveis da Vercel):</p>
      {connection.missing?.length ? <ul>{connection.missing.map(name => <li key={name}><code>{name}</code></li>)}</ul> : null}
    </> : !connection.connected ? <>
      <h2>Conectar Google Calendar</h2>
      <p>Autorize o izibizi a ler seus compromissos externos e sincronizar suas pautas editoriais com o Google Calendar.</p>
      <a className={`${admin.button} ${admin.primary}`} href="/api/social/google/connect">Conectar Google</a>
    </> : <>
      <div className={styles.account}>
        <div><h2>Conta conectada</h2><p>{connection.account || "Conta Google"}</p></div>
        <span data-state={connection.state}>{connection.state === "ready" ? "Conectada" : connection.state === "reauthorize" ? "Reautorização necessária" : "Google indisponível"}</span>
      </div>
      <p>Calendário escolhido: <strong>{connection.calendarName ?? "Nenhum"}</strong></p>
      {connection.calendarMissing ? (
        <p className={styles.error} role="alert">O calendário selecionado anteriormente não foi encontrado nesta conta. Escolha outro calendário abaixo.</p>
      ) : null}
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
      </div> : <p>{connection.state === "reauthorize" ? "O acesso expirou. Conecte a conta novamente para escolher um calendário." : "Não foi possível consultar o Google agora. Sua escolha salva permanece no izibizi."}</p>}
      <div className={styles.secondaryActions}>
        <a className={admin.button} href="/api/social/google/connect">Conectar novamente</a>
        <button type="button" className={`${admin.button} ${admin.ghost} ${admin.danger}`} disabled={busy}
          onClick={() => void disconnect()}>Desconectar</button>
        {connection.state === "unavailable" && <button type="button" className={admin.button} onClick={() => setRetry(value => value + 1)}>Tentar novamente</button>}
      </div>
    </>}
  </div>;
}
