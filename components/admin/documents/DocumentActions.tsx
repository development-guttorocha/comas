"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { emptyDocument } from "@/lib/documents/model";
import { api } from "../client";
import admin from "../admin.module.css";
import styles from "./documents.module.css";

export function NewDocumentButton() {
  const router = useRouter();
  const attempt = useRef<{ id: string; revision: string } | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  async function create() {
    setCreating(true);
    setError("");
    const { id, revision } = attempt.current ??= { id: crypto.randomUUID(), revision: crypto.randomUUID() };

    try {
      await api(`/api/admin/documents/${id}`, { method: "PUT", body: { ...emptyDocument, baseRevision: null, revision } });
      router.push(`/admin/documentos/${id}`);
    } catch (error) {
      setError((error as { status?: number } | null)?.status === 401 ? "Entre novamente para criar o documento." : "Não foi possível criar o documento. Tente novamente.");
      setCreating(false);
    }
  }

  return <div className={styles.newDocument}>
    <button type="button" className={`${admin.button} ${admin.primary}`} disabled={creating} onClick={() => void create()}>
      {creating ? "Criando…" : "Novo documento"}
    </button>
    {error && <p className={styles.error} role="alert">{error}</p>}
  </div>;
}

export function RetryDocumentButton() {
  return <button type="button" className={admin.button} onClick={() => window.location.reload()}>Tentar novamente</button>;
}

export function TrashDocumentButton({ id, title, redirect = false, disabled = false }: {
  id: string; title: string; redirect?: boolean; disabled?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function move() {
    if (!window.confirm(`Mover o documento “${title}” para a lixeira? Ele poderá ser restaurado por 30 dias.`)) return;
    setBusy(true);
    setError("");
    try {
      await api(`/api/admin/documents/${id}`, { method: "DELETE" });
      if (redirect) router.push("/admin/documentos");
      else router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Não foi possível mover o documento.");
      setBusy(false);
    }
  }

  return <span className={styles.trashAction}>
    <button type="button" className={`${admin.button} ${admin.ghost} ${admin.danger}`}
      disabled={disabled || busy} title={disabled ? "Salve o documento antes de movê-lo para a lixeira" : undefined}
      onClick={() => void move()}>{busy ? "Movendo…" : "Mover documento para a lixeira"}</button>
    {error && <span className={styles.error} role="alert">{error}</span>}
  </span>;
}

export function RestoreDocumentButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function restore() {
    setBusy(true);
    setError("");
    try {
      await api(`/api/admin/documents/${id}`, { method: "PATCH" });
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Não foi possível restaurar o documento.");
      setBusy(false);
    }
  }

  return <span className={styles.trashAction}>
    <button type="button" className={`${admin.button} ${admin.small}`} disabled={busy} onClick={() => void restore()}>
      {busy ? "Restaurando…" : "Restaurar"}
    </button>
    {error && <span className={styles.error} role="alert">{error}</span>}
  </span>;
}
