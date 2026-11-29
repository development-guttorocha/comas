"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { DOCUMENT_TITLE_LIMIT, type DocumentContent, type SavedDocument } from "@/lib/documents/model";
import { createDocumentSaver, type SaveStatus } from "@/lib/documents/save";
import { api } from "../client";
import { useLeaveGuard } from "../useLeaveGuard";
import { TrashDocumentButton } from "./DocumentActions";
import admin from "../admin.module.css";
import styles from "./documents.module.css";

const WritingEditor = dynamic(() => import("./WritingEditor"), {
  ssr: false,
  loading: () => <p className={styles.loading} role="status">Carregando editor…</p>,
});

export default function DocumentWorkspace({ document, accountKey }: { document: SavedDocument; accountKey: string }) {
  const initial = { content: { title: document.title, blocks: document.blocks }, revision: document.revision };
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(saved.content);
  const [status, setStatus] = useState<SaveStatus>({ state: "saved" });
  const [editorKey, setEditorKey] = useState(0);
  const [backupFailed, setBackupFailed] = useState(false);
  const current = useRef(draft);
  const dirty = draft !== saved.content;

  const saver = useRef<ReturnType<typeof createDocumentSaver> | null>(null);

  function save() {
    saver.current ??= createDocumentSaver({
      initial: saved,
      read: () => current.current,
      send: body => api(`/api/admin/documents/${document.id}`, { method: "PUT", body }),
      onSaved: setSaved,
      onStatus: setStatus,
    });
    return saver.current();
  }

  function edit(value: DocumentContent) {
    current.current = value;
    setDraft(value);
  }

  function replace(value: DocumentContent) {
    edit(value);
    setEditorKey(key => key + 1);
    setStatus({ state: "saved" });
  }

  const saving = status.state === "saving";
  const failure = dirty && status.state === "failed" ? status : null;
  const statusLabel = saving ? "Salvando…" : failure ? "Falha ao salvar" : dirty ? "Alterações pendentes" : "Salvo";

  const guard = useLeaveGuard({
    id: `document:${accountKey}:${document.id}`,
    dirty,
    value: draft,
    base: saved.revision,
    restore: "offer",
    requireDraftOnLeave: true,
    saveError: failure?.message,
    onRestore: replace,
    onDiscard: () => replace(saved.content),
    onSave: save,
  });

  return (
    <div className={styles.workspace}>
      <header className={styles.editorHeader}>
        <h1 className={admin.title}>Editar documento</h1>
        <div className={styles.actions}>
          <span className={admin.saveState} data-dirty={dirty} data-saving={saving || undefined} role="status">{statusLabel}</span>
          <TrashDocumentButton id={document.id} title={draft.title} redirect disabled={dirty || saving} />
          {failure?.conflict ? (
            <button type="button" className={`${admin.button} ${admin.primary}`} onClick={() => { if (guard.keep()) window.location.reload(); else setBackupFailed(true); }}>Reabrir versão salva</button>
          ) : (
            <button type="button" className={`${admin.button} ${admin.primary}`} disabled={!dirty || saving} onClick={() => void save()}>
              {failure ? "Tentar novamente" : "Salvar"}
            </button>
          )}
        </div>
      </header>
      {backupFailed && <p className={styles.error} role="alert">O navegador não conseguiu guardar uma cópia. Copie suas alterações antes de reabrir.</p>}
      {failure && <p className={styles.error} role="alert">{failure.message}</p>}
      {guard.ui}
      <div className={styles.paper}>
        <label className={styles.label} htmlFor="document-title">Título</label>
        <input
          id="document-title"
          className={styles.titleInput}
          value={draft.title}
          maxLength={DOCUMENT_TITLE_LIMIT}
          onChange={event => edit({ ...current.current, title: event.target.value })}
        />
        <WritingEditor key={editorKey} blocks={draft.blocks} onChange={blocks => edit({ ...current.current, blocks })} />
      </div>
    </div>
  );
}
