"use client";

import { useEffect, useState } from "react";
import styles from "../admin.module.css";
import st from "./studioEditor.module.css";

/**
 * Aviso para manchetes divididas em várias caixas (uma por linha): edita o título inteiro
 * e, ao sair do campo, a arte refaz as linhas.
 */
export function SlicedHeadlineField({ text, onCommit }: { text: string; onCommit: (text: string) => void }) {
  const [draft, setDraft] = useState(text);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(text);
  }, [text, focused]);

  const commit = () => {
    const next = draft.replace(/\s+/g, " ").trim();
    if (next && next !== text) onCommit(next);
  };

  return (
    <div
      role="note"
      style={{ display: "grid", gap: 6, padding: 10, borderRadius: 10, background: "rgba(91, 70, 229, 0.08)", border: "1px solid rgba(91, 70, 229, 0.25)" }}
    >
      <strong style={{ fontSize: 13 }}>Esta manchete é dividida em linhas; edite o título completo aqui</strong>
      <label className={st.inspectorField}>
        <span className={styles.hint} style={{ margin: 0 }}>Título completo (as linhas se ajustam sozinhas)</span>
        <textarea
          className={styles.textarea}
          rows={2}
          value={draft}
          onFocus={() => setFocused(true)}
          onChange={e => setDraft(e.currentTarget.value)}
          onBlur={() => {
            setFocused(false);
            commit();
          }}
          onKeyDown={e => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              commit();
            }
          }}
        />
      </label>
    </div>
  );
}
