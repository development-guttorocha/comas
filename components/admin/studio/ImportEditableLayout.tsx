"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AdminShell from "../AdminShell";
import styles from "../admin.module.css";

export default function ImportEditableLayout() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [aspect, setAspect] = useState<"carousel" | "story">("carousel");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || busy) return;
    setBusy(true);
    setError("");
    try {
      const data = new FormData();
      data.set("layout", file);
      data.set("aspect", aspect);
      const response = await fetch("/api/social/studio/import-layout", {
        method: "POST", body: data, cache: "no-store",
      });
      const result = await response.json() as { id?: string; error?: string };
      if (!response.ok || !result.id) throw new Error(result.error || "Não foi possível importar o layout.");
      router.push(`/admin/estudio/${encodeURIComponent(result.id)}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível importar o layout.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell crumbs={[{ label: "Estúdio", href: "/admin/estudio" }, { label: "Importar layout" }]}>
      <div className={styles.page}>
        <div className={styles.headerRow}>
          <div>
            <h1 className={styles.title}>Importar layout editável</h1>
            <p className={styles.subtitle}>
              Envie o arquivo layout-figma.json gerado pelo FigCraft. Uma nova arte será criada
              com textos, imagens e formas editáveis. O arquivo original não será alterado.
            </p>
          </div>
        </div>
        <form className={styles.panel} style={{ padding: 24, display: "grid", gap: 16, maxWidth: 600 }}
          onSubmit={event => void submit(event)}>
          <label style={{ display: "grid", gap: 6 }}>
            <span>Layout do FigCraft (.json, até 2 MB)</span>
            <input type="file" accept=".json,application/json" required disabled={busy}
              onChange={event => {
                const next = event.target.files?.[0] ?? null;
                setError("");
                if (next && next.size > 2 * 1024 * 1024) {
                  setError("O arquivo precisa ter até 2 MB."); setFile(null);
                } else setFile(next);
              }} />
          </label>
          <label style={{ display: "grid", gap: 6 }}>
            <span>Formato da arte</span>
            <select className={styles.select} disabled={busy} value={aspect}
              onChange={event => setAspect(event.target.value === "story" ? "story" : "carousel")}>
              <option value="carousel">Carrossel 4:5</option>
              <option value="story">Story 9:16</option>
            </select>
          </label>
          <p className={styles.rowMeta} style={{ margin: 0 }}>
            Camadas agrupadas são simplificadas. Confira fontes, cortes e espaçamentos na nova arte antes de publicar.
          </p>
          {error ? <p className={styles.error} role="alert">{error}</p> : null}
          <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={!file || busy}>
            {busy ? "Criando arte editável…" : "Importar e abrir no Estúdio"}
          </button>
        </form>
      </div>
    </AdminShell>
  );
}
