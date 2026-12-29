"use client";

import { useId, useState } from "react";
import { api } from "../client";
import styles from "../admin.module.css";
import c from "./connect.module.css";

type Service = { id: string; name: string; tag: string; url: string; place: string; steps: string[]; start: string; does: string; note: string };

const SERVICES: Service[] = [
  {
    id: "antigravity", name: "Google Gemini", tag: "Tem uso grátis", url: "https://aistudio.google.com/apikey", place: "Google AI Studio", start: "AIza…",
    steps: ["Entre com a sua conta do Google.", "Clique em criar chave de API (Create API key).", "Copie a chave que aparece."],
    does: "Escreve, desenha posts novos e importa posts. Para criar imagens e objetos, o Google pede uma conta com cobrança ativa.",
    note: "No uso grátis, o Google pode usar o que você escreve para melhorar os produtos dele. Não envie dados de clientes ou pacientes.",
  },
  {
    id: "openai", name: "ChatGPT", tag: "Pago por uso", url: "https://platform.openai.com/api-keys", place: "OpenAI", start: "sk-…",
    steps: ["Entre com a sua conta da OpenAI.", "Clique em criar chave (Create new secret key).", "Copie na hora: ela não aparece de novo."],
    does: "Faz tudo com uma chave só: escreve, desenha posts novos, importa posts e cria imagens e objetos.",
    note: "A assinatura do ChatGPT não inclui a chave. É preciso colocar créditos na conta da OpenAI para desenvolvedores.",
  },
  {
    id: "anthropic", name: "Claude", tag: "Pago por uso", url: "https://console.anthropic.com/settings/keys", place: "Anthropic", start: "sk-ant-…",
    steps: ["Entre com a sua conta da Anthropic.", "Clique em criar chave (Create Key).", "Copie na hora: ela não aparece de novo."],
    does: "Escreve, desenha posts novos e importa posts. Não cria imagens: para isso, conecte também o ChatGPT, o Gemini ou a MuAPI.",
    note: "A assinatura do Claude não inclui a chave. É preciso colocar créditos na conta da Anthropic para desenvolvedores.",
  },
];

/** Conecta a IA do espaço em três passos: escolher, copiar a chave na página certa, colar. */
export default function AiConnect({ onConnected }: { onConnected: () => void }) {
  const [id, setId] = useState(SERVICES[0]!.id);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ text: string; saved: boolean } | null>(null);
  const field = useId();
  const service = SERVICES.find(s => s.id === id)!;

  async function connect(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !value.trim()) return;
    setBusy(true);
    setProblem(null);
    try {
      const result = await api<{ ok: boolean; saved: boolean; message: string }>("/api/admin/keys", { method: "POST", body: { action: "connect_ai", id, value } });
      if (result.saved) setValue("");
      if (result.ok) onConnected();
      else setProblem({ text: result.message, saved: result.saved });
    } catch (error) {
      setProblem({ text: error instanceof Error ? error.message : "Não deu para conectar. Tente de novo.", saved: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={c.connect} onSubmit={event => void connect(event)}>
      <fieldset className={c.services}>
        <legend className={styles.label}>Qual IA vai criar com você?</legend>
        {SERVICES.map(s => (
          <label key={s.id} className={c.service}>
            <input type="radio" name={`${field}-service`} checked={s.id === id} onChange={() => { setId(s.id); setProblem(null); setValue(""); }} />
            <strong>{s.name}</strong>
            <span>{s.tag}</span>
          </label>
        ))}
      </fieldset>
      <div className={c.guide}>
        <p>{service.does}</p>
        <a className={styles.button} href={service.url} target="_blank" rel="noreferrer">Abrir {service.place} em outra aba</a>
        <ol>{service.steps.map(s => <li key={s}>{s}</li>)}</ol>
        <p className={styles.hint}>{service.note}</p>
      </div>
      <div className={c.paste}>
        <label htmlFor={field} className={styles.label}>Cole a chave aqui</label>
        <div className={c.row}>
          <input id={field} className={`${styles.input} ${styles.mono}`} type="password" autoComplete="off" spellCheck={false} value={value} placeholder={service.start} onChange={e => setValue(e.target.value)} aria-describedby={`${field}-hint`} />
          <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={busy || !value.trim()}>{busy ? "Conferindo…" : "Conectar"}</button>
        </div>
        <p id={`${field}-hint`} className={styles.hint}>Ela fica guardada com criptografia e só este espaço usa.</p>
        {problem ? <p className={c.problem} role="alert">{problem.text}{problem.saved ? " A chave ficou salva." : ""}</p> : null}
      </div>
    </form>
  );
}
