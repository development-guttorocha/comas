"use client";

import Link from "next/link";
import { useState } from "react";
import { ASPECT_DIMENSIONS, STUDIO_ASPECTS, type StudioAspect } from "@/lib/social/studioTypes";
import { CloseIcon } from "../icons";
import styles from "../admin.module.css";
import st from "./formatVersions.module.css";

const HINTS: Record<StudioAspect, string> = {
  carousel: "O post vertical que o Instagram publica direto daqui",
  portrait: "O mais alto do feed, igual à grade do perfil",
  square: "Serve para o feed, o LinkedIn e anúncios",
  story: "Tela cheia no celular",
};

export type CreatedVersion = { id: string; aspect: StudioAspect };

/** Escolhe em quais outros formatos copiar o post. O original não muda. */
export default function FormatVersionsDialog({
  current,
  onCreate,
  onClose,
}: {
  current: StudioAspect;
  /** Cria uma versão e devolve o id do post novo. */
  onCreate: (aspect: StudioAspect) => Promise<string>;
  onClose: () => void;
}) {
  const options = STUDIO_ASPECTS.filter(a => a !== current);
  const [chosen, setChosen] = useState<StudioAspect[]>(options);
  const [created, setCreated] = useState<CreatedVersion[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = chosen.filter(a => !created.some(c => c.aspect === a));

  async function create() {
    if (busy || !pending.length) return;
    setBusy(true);
    setError("");
    try {
      for (const aspect of pending) {
        const id = await onCreate(aspect);
        setCreated(prev => [...prev, { id, aspect }]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível criar todas as versões. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="studio-formats-title"
      className={st.overlay}
      onClick={() => !busy && onClose()}
      onKeyDown={e => {
        if (e.key !== "Escape" || busy) return;
        e.stopPropagation();
        onClose();
      }}
    >
      <div className={`${styles.panel} ${st.box}`} onClick={e => e.stopPropagation()}>
        <div className={st.head}>
          <h2 id="studio-formats-title">Criar em vários formatos</h2>
          <button type="button" className={`${styles.button} ${styles.ghost} ${styles.iconButton}`} aria-label="Fechar" autoFocus disabled={busy} onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        <div className={st.body}>
          <p className={styles.hint}>Cada formato vira um post novo, com os mesmos textos, fotos e cores. Este aqui não muda.</p>
          <ul className={st.list}>
            {options.map(aspect => {
              const { width, height, label } = ASPECT_DIMENSIONS[aspect];
              const done = created.find(c => c.aspect === aspect);
              return (
                <li key={aspect}>
                  <label className={st.option}>
                    <input
                      type="checkbox"
                      checked={Boolean(done) || chosen.includes(aspect)}
                      disabled={busy || Boolean(done)}
                      onChange={e => setChosen(prev => (e.target.checked ? [...prev, aspect] : prev.filter(a => a !== aspect)))}
                    />
                    <span className={st.shape} style={{ aspectRatio: `${width} / ${height}` }} aria-hidden />
                    <span className={st.copy}>
                      <strong>{label}</strong>
                      <span>{HINTS[aspect]}</span>
                    </span>
                  </label>
                  {done ? (
                    <Link className={`${styles.button} ${styles.small}`} href={`/admin/estudio/${encodeURIComponent(done.id)}`} aria-label={`Abrir a versão ${label}`}>
                      Abrir
                    </Link>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {error ? <p className={styles.error} role="alert">{error}</p> : null}
          <p className={styles.hint} role="status">
            {created.length && !busy ? `${created.length === 1 ? "1 versão criada" : `${created.length} versões criadas`}. Elas também estão em Meus posts.` : ""}
          </p>
          {pending.length || busy ? (
            <button type="button" className={`${styles.button} ${styles.primary}`} disabled={busy} onClick={() => void create()}>
              {busy ? "Criando…" : pending.length === 1 ? "Criar 1 versão" : `Criar ${pending.length} versões`}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
