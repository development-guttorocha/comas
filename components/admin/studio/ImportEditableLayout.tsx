"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AdminShell from "../AdminShell";
import styles from "../admin.module.css";

export default function ImportEditableLayout() {
  const router = useRouter();
  const [mode, setMode] = useState<"screenshot" | "figma">("screenshot");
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
    <AdminShell crumbs={[{ label: "Meus posts", href: "/admin/estudio" }, { label: "Importar layout" }]}>
      <div className={styles.sheet}>
        <div className={styles.page}>
          <div className={styles.headerRow}>
            <div>
              <h1 className={styles.title}>Importar layout editável</h1>
              <p className={styles.subtitle}>
                Envie um print do Canva / Instagram para reconstruir com IA em páginas editáveis, ou envie um arquivo <code className={styles.mono}>layout-figma.json</code> do FigCraft.
              </p>
            </div>
          </div>

          <div className={styles.tabs} role="tablist" aria-label="Tipo de importação">
            <button
              type="button"
              role="tab"
              className={styles.tab}
              aria-selected={mode === "screenshot"}
              onClick={() => { setMode("screenshot"); setFile(null); setError(""); }}
            >
              Print / Canva (Imagem com IA)
            </button>
            <button
              type="button"
              role="tab"
              className={styles.tab}
              aria-selected={mode === "figma"}
              onClick={() => { setMode("figma"); setFile(null); setError(""); }}
            >
              Figma / FigCraft (.json)
            </button>
          </div>

          <form
            className={styles.panel}
            style={{ padding: 24, display: "grid", gap: 16, maxWidth: 620 }}
            onSubmit={event => void submit(event)}
          >
            {mode === "screenshot" ? (
              <label style={{ display: "grid", gap: 6 }}>
                <span>Print ou imagem de referência (PNG, JPG ou WebP, até 10 MB)</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  required
                  disabled={busy}
                  onChange={event => {
                    const next = event.target.files?.[0] ?? null;
                    setError("");
                    if (next && next.size > 10 * 1024 * 1024) {
                      setError("A imagem precisa ter até 10 MB.");
                      setFile(null);
                    } else setFile(next);
                  }}
                />
              </label>
            ) : (
              <label style={{ display: "grid", gap: 6 }}>
                <span>Layout do FigCraft (.json, até 2 MB)</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  required
                  disabled={busy}
                  onChange={event => {
                    const next = event.target.files?.[0] ?? null;
                    setError("");
                    if (next && next.size > 2 * 1024 * 1024) {
                      setError("O arquivo precisa ter até 2 MB.");
                      setFile(null);
                    } else setFile(next);
                  }}
                />
              </label>
            )}

            <label style={{ display: "grid", gap: 6 }}>
              <span>Formato da nova arte</span>
              <select
                className={styles.select}
                disabled={busy}
                value={aspect}
                onChange={event => setAspect(event.target.value === "story" ? "story" : "carousel")}
              >
                <option value="carousel">Carrossel 4:5</option>
                <option value="story">Story 9:16</option>
              </select>
            </label>

            <p className={styles.rowMeta} style={{ margin: 0 }}>
              {mode === "screenshot"
                ? "A IA lê textos, estrutura e destaques da imagem e gera páginas totalmente editáveis no Estúdio Dot Comas."
                : "Camadas agrupadas são simplificadas. Confira fontes, cortes e espaçamentos na nova arte antes de publicar."}
            </p>
            {error ? <p className={styles.error} role="alert">{error}</p> : null}
            <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={!file || busy}>
              {busy
                ? (mode === "screenshot" ? "Lendo print e montando páginas…" : "Criando arte editável…")
                : "Importar e abrir no Estúdio"}
            </button>
          </form>
        </div>
      </div>
    </AdminShell>
  );
}
