"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import styles from "@/components/admin/admin.module.css";
import { api } from "@/components/admin/client";
import c from "@/components/admin/connect/connect.module.css";

/** Cadastro da chave da Zernio na própria tela do Instagram; ao recarregar, a página confere a conexão. */
export default function ZernioKey() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem("");
    try {
      await api("/api/admin/keys", { method: "PUT", body: { id: "zernio", value } });
      setValue("");
      router.refresh();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Não deu para salvar a chave. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={c.connect} onSubmit={event => void save(event)}>
      <div className={c.guide}>
        <strong>Conecte pela Zernio, o serviço que publica no Instagram</strong>
        <a className={styles.button} href="https://zernio.com" target="_blank" rel="noreferrer">Abrir a Zernio em outra aba</a>
        <ol>
          <li>Crie a sua conta e entre.</li>
          <li>Abra Settings e depois API Keys.</li>
          <li>Crie uma chave e copie.</li>
        </ol>
      </div>
      <div className={c.paste}>
        <label htmlFor="zernio-key" className={styles.label}>Cole a chave aqui</label>
        <div className={c.row}>
          <input id="zernio-key" className={`${styles.input} ${styles.mono}`} type="password" autoComplete="off" spellCheck={false} value={value} onChange={e => setValue(e.target.value)} />
          <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={busy || !value.trim()}>{busy ? "Salvando…" : "Salvar chave"}</button>
        </div>
        {problem ? <p className={c.problem} role="alert">{problem}</p> : null}
      </div>
    </form>
  );
}
