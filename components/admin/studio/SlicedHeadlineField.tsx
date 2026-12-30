"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { TextRange } from "@/lib/social/textEmphasis";
import styles from "../admin.module.css";
import st from "./studioEditor.module.css";

export type SlicedHeadlineHandle = {
  /** Aplica uma edição (ex.: negrito na palavra) no título inteiro, usando a seleção do campo. */
  apply: (edit: (text: string, range: TextRange | null) => string) => void;
};

function selectedRange(field: HTMLTextAreaElement | null): TextRange | null {
  return field && field.selectionEnd > field.selectionStart
    ? { start: field.selectionStart, end: field.selectionEnd }
    : null;
}

/**
 * Campo único do texto para manchetes divididas em várias caixas (uma por linha): edita o título
 * inteiro e, ao sair do campo, a arte refaz as linhas.
 */
export function SlicedHeadlineField({
  text,
  onCommit,
  onFocus,
  onDraftSelection,
  handle,
}: {
  text: string;
  onCommit: (text: string) => void;
  onFocus?: () => void;
  /** Texto e seleção atuais do campo, antes mesmo de aplicar a edição à arte. */
  onDraftSelection: (text: string, range: TextRange | null) => void;
  handle?: Ref<SlicedHeadlineHandle>;
}) {
  const [draft, setDraft] = useState(text);
  const [focused, setFocused] = useState(false);
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!focused) setDraft(text);
  }, [text, focused]);

  useEffect(() => {
    onDraftSelection(draft, selectedRange(fieldRef.current));
  }, [draft, onDraftSelection]);

  const commitText = (value: string) => {
    const next = value.replace(/\s+/g, " ").trim();
    if (next && next !== text) onCommit(next);
  };

  useImperativeHandle(handle, () => ({
    apply: edit => {
      const field = fieldRef.current;
      const current = field?.value ?? draft;
      const next = edit(current, selectedRange(field));
      if (next === current) return;
      setDraft(next);
      commitText(next);
    },
  }));

  return (
    <label className={st.inspectorField}>
      <span>Texto</span>
      <textarea
        ref={fieldRef}
        className={styles.textarea}
        style={{ minHeight: 64 }}
        rows={2}
        value={draft}
        onFocus={() => {
          setFocused(true);
          onFocus?.();
        }}
        onChange={e => setDraft(e.currentTarget.value)}
        onSelect={e => onDraftSelection(e.currentTarget.value, selectedRange(e.currentTarget))}
        onBlur={() => {
          setFocused(false);
          commitText(draft);
        }}
        onKeyDown={e => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            commitText(draft);
          }
        }}
      />
      <span className={styles.hint} style={{ margin: 0, fontWeight: 400 }}>As linhas da arte se ajustam ao sair do campo.</span>
    </label>
  );
}
