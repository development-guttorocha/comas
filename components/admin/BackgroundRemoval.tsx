"use client";
/* eslint-disable @next/next/no-img-element -- local object URLs */

import { useEffect, useRef, useState } from "react";
import { readBackgroundDraft, writeBackgroundDraft } from "@/lib/backgroundRemoval/draft";
import AdminShell from "./AdminShell";
import styles from "./admin.module.css";
import tool from "./BackgroundRemoval.module.css";

type WorkerResult =
  | { status: "preparing" | "processing" }
  | { status: "done"; png: Blob }
  | { status: "error"; message: string };

function useObjectUrl(blob: Blob | null) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!blob) {
      setUrl("");
      return;
    }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}

export default function BackgroundRemoval() {
  const workerRef = useRef<Worker | null>(null);
  const timeout = useRef<number | null>(null);
  const [original, setOriginal] = useState<File | null>(null);
  const [png, setPng] = useState<Blob | null>(null);
  const [showOriginal, setShowOriginal] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const originalUrl = useObjectUrl(original);
  const pngUrl = useObjectUrl(png);

  useEffect(() => {
    let active = true;
    readBackgroundDraft().then(draft => {
      if (!active || !draft) return;
      setOriginal(draft.original);
      setPng(draft.png);
      setShowOriginal(false);
      setHasDraft(true);
      setMessage("Recorte recuperado deste navegador.");
    }).catch(() => {
      if (active) setMessage("O armazenamento deste navegador está indisponível. Você ainda pode baixar o PNG.");
    }).finally(() => {
      if (active) setRestoring(false);
    });
    return () => {
      active = false;
      workerRef.current?.terminate();
      if (timeout.current !== null) window.clearTimeout(timeout.current);
    };
  }, []);

  function endWork(terminate = false) {
    if (timeout.current !== null) window.clearTimeout(timeout.current);
    timeout.current = null;
    if (terminate) {
      workerRef.current?.terminate();
      workerRef.current = null;
    }
    setBusy(false);
  }

  function start() {
    if (busy || !original) return;
    setError("");
    setMessage("Abrindo a foto…");
    setBusy(true);
    function fail(reason: string) {
      endWork(true);
      setMessage("");
      setError(reason);
    }
    try {
      const worker = workerRef.current ?? new Worker("/background-removal/worker.mjs", { type: "module" });
      workerRef.current = worker;
      const onError = () => fail("O navegador não conseguiu abrir o motor de recorte.");
      const onMessage = ({ data }: MessageEvent<WorkerResult>) => {
        switch (data.status) {
          case "preparing":
            setMessage("Carregando o modelo no navegador…");
            break;
          case "processing":
            setMessage("Separando o assunto do fundo…");
            break;
          case "done":
            worker.removeEventListener("message", onMessage);
            worker.removeEventListener("error", onError);
            endWork();
            setPng(data.png);
            setShowOriginal(false);
            setMessage("Recorte pronto.");
            break;
          case "error":
            fail(data.message);
            break;
        }
      };
      worker.addEventListener("message", onMessage);
      worker.addEventListener("error", onError, { once: true });
      timeout.current = window.setTimeout(() => fail("O recorte demorou demais neste dispositivo."), 90_000);
      worker.postMessage(original);
    } catch {
      fail("Este navegador não conseguiu iniciar o recorte.");
    }
  }

  async function saveLocal(keep: boolean) {
    if (keep && (!original || !png)) return;
    setSaving(true);
    setError("");
    try {
      await writeBackgroundDraft(keep && original && png ? { original, png } : undefined);
      setHasDraft(keep);
      setMessage(keep ? "Original e recorte guardados neste navegador." : "Cópia local apagada.");
    } catch {
      setError("O navegador não conseguiu alterar a cópia local. O download do PNG continua disponível.");
    } finally {
      setSaving(false);
    }
  }

  async function saveToMediaLibrary() {
    if (!png || saving || busy) return;
    setSaving(true);
    setError("");
    setMessage("Salvando recorte na biblioteca Fotos…");
    try {
      const baseName = (original?.name.replace(/\.[^.]+$/, "") || "foto").slice(0, 60);
      const file = new File([png], `${baseName}-sem-fundo.png`, { type: "image/png" });
      const form = new FormData();
      form.set("folder", "recortes");
      form.set("file", file);
      const res = await fetch("/api/social/media", { method: "POST", body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error((data as { error?: string } | null)?.error || "Não foi possível salvar em Fotos.");
      setMessage("Recorte salvo em Fotos! Ele já está disponível no Estúdio e em Vídeos.");
    } catch (err) {
      setMessage("");
      setError(err instanceof Error ? err.message : "Não foi possível salvar em Fotos.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell crumbs={[{ label: "Fotos", href: "/admin/midia" }, { label: "Remover fundo" }]}>
      <div className={styles.sheet}>
        <div className={styles.page}>
          <div className={styles.headerRow}>
            <div>
              <h1 className={styles.title}>Remover fundo</h1>
              <p className={styles.subtitle}>A foto é processada neste navegador. Depois, salve direto em Fotos ou baixe o PNG transparente.</p>
            </div>
          </div>
          <section className={`${styles.panel} ${tool.panel}`} aria-label="Recorte da foto">
            <label className={tool.file}>
              <span>Foto original</span>
              <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy || saving || restoring} onChange={event => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || !file.size || file.size > 10 * 1024 * 1024) {
                  setError("Escolha uma foto PNG, JPEG ou WebP de até 10 MB.");
                  return;
                }
                setOriginal(file);
                setPng(null);
                setShowOriginal(true);
                setMessage("");
                setError("");
              }} />
            </label>
            {original ? <p className={tool.filename}>{original.name}</p> : null}
            <div className={tool.actions}>
              <button type="button" className={`${styles.button} ${styles.primary}`} disabled={!original || busy || saving} onClick={start}>
                Remover fundo
              </button>
              {busy ? <button type="button" className={styles.button} onClick={() => {
                endWork(true);
                setMessage("Recorte cancelado.");
              }}>Cancelar processamento</button> : null}
            </div>
            <p className={tool.status} role="status">{restoring ? "Buscando recorte local…" : message}</p>
            {error ? <p className={styles.error} role="alert">{error}</p> : null}
            {originalUrl ? (
              <>
                {pngUrl ? (
                  <div className={tool.actions} role="group" aria-label="Comparar versões">
                    <button type="button" className={styles.button} aria-pressed={showOriginal} onClick={() => setShowOriginal(true)}>Original</button>
                    <button type="button" className={styles.button} aria-pressed={!showOriginal} onClick={() => setShowOriginal(false)}>Sem fundo</button>
                  </div>
                ) : null}
                <div className={tool.preview}>
                  <img src={showOriginal || !pngUrl ? originalUrl : pngUrl} alt={showOriginal || !pngUrl ? "Foto original" : "Foto sem fundo"} />
                </div>
              </>
            ) : null}
            {pngUrl ? (
              <>
                <div className={tool.actions}>
                  <button type="button" className={`${styles.button} ${styles.primary}`} disabled={busy || saving} onClick={() => void saveToMediaLibrary()}>
                    {saving ? "Salvando…" : "Salvar em Fotos"}
                  </button>
                  <a className={styles.button} href={pngUrl} download={`${original?.name.replace(/\.[^.]+$/, "") || "foto"}-sem-fundo.png`}>Baixar PNG transparente</a>
                  <button type="button" className={styles.button} disabled={busy || saving} onClick={() => void saveLocal(true)}>
                    {hasDraft ? "Atualizar cópia local" : "Guardar neste navegador"}
                  </button>
                </div>
                <p className={styles.hint}>Ao salvar em Fotos, o recorte aparece imediatamente na biblioteca do Estúdio e de Vídeos.</p>
              </>
            ) : null}
            {hasDraft ? <button type="button" className={styles.button} disabled={busy || saving} onClick={() => void saveLocal(false)}>Apagar cópia local</button> : null}
          </section>
        </div>
      </div>
    </AdminShell>
  );
}
