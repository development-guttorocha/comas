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
