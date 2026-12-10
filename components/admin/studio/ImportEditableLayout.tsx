"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AdminShell from "../AdminShell";
import styles from "../admin.module.css";
import { UploadIcon } from "../icons";

/** A drop zone in the studio's own style instead of the browser's file input ("Choose File"). */
function FileDrop({ label, hint, action, accept, file, disabled, onPick }: {
  label: string; hint: string; action: string; accept: string; file: File | null; disabled: boolean;
  onPick: (file: File | null) => void;
}) {
  const [over, setOver] = useState(false);
  return (
    <label
      className={styles.fileDrop}
      data-over={over || undefined}
      data-filled={file ? true : undefined}
      onDragOver={event => { event.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={event => { event.preventDefault(); setOver(false); if (!disabled) onPick(event.dataTransfer.files?.[0] ?? null); }}
    >
      <input
        type="file"
        className={styles.fileDropInput}
        accept={accept}
        disabled={disabled}
        onChange={event => onPick(event.target.files?.[0] ?? null)}
      />
      <span className={styles.fileDropIcon} aria-hidden><UploadIcon /></span>
      <span className={styles.fileDropText}>
        <strong>{file ? file.name : label}</strong>
        <span>{file ? "Toque para trocar" : `Arraste aqui ou escolha · ${hint}`}</span>
      </span>
      <span className={`${styles.button} ${styles.small}`} aria-hidden>{file ? "Trocar" : action}</span>
    </label>
  );
}

export default function ImportEditableLayout() {
  const router = useRouter();
  const [mode, setMode] = useState<"screenshot" | "figma">("screenshot");
  const [file, setFile] = useState<File | null>(null);

  function pick(next: File | null, maxMb: number, tooBig: string) {
    setError("");
    if (next && next.size > maxMb * 1024 * 1024) {
      setError(tooBig);
      setFile(null);
    } else setFile(next);
  }
  const [aspect, setAspect] = useState<"carousel" | "story">("carousel");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!file) {
      setError(mode === "screenshot" ? "Escolha a imagem que a IA vai reconstruir." : "Escolha o arquivo .json do FigCraft.");
      return;
    }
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
            style={{ boxSizing: "border-box", width: "100%", maxWidth: 620, padding: 24, display: "grid", gap: 16 }}
            onSubmit={event => void submit(event)}
          >
            {mode === "screenshot" ? (
              <FileDrop
                key="screenshot"
                label="Print ou imagem de referência"
                hint="PNG, JPG ou WebP, até 10 MB"
                action="Escolher imagem"
                accept="image/png,image/jpeg,image/webp"
                file={file}
                disabled={busy}
                onPick={next => pick(next, 10, "A imagem precisa ter até 10 MB.")}
              />
            ) : (
              <FileDrop
                key="figma"
                label="Layout do FigCraft"
                hint="Arquivo .json, até 2 MB"
                action="Escolher arquivo"
                accept=".json,application/json"
                file={file}
                disabled={busy}
                onPick={next => pick(next, 2, "O arquivo precisa ter até 2 MB.")}
              />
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

            <p className={styles.rowMeta} style={{ margin: 0, whiteSpace: "normal" }}>
              {mode === "screenshot"
                ? "A IA lê textos, estrutura e destaques da imagem e gera páginas totalmente editáveis no Estúdio Dot Comas."
                : "Camadas agrupadas são simplificadas. Confira fontes, cortes e espaçamentos na nova arte antes de publicar."}
            </p>
            {error ? <p className={styles.error} role="alert">{error}</p> : null}
            <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={busy}>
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
