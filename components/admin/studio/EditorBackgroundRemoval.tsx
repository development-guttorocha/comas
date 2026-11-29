"use client";
/* eslint-disable @next/next/no-img-element -- previews use user-selected blob and media URLs. */

import { useCallback, useEffect, useRef, useState } from "react";
import type { MediaFile } from "@/lib/admin/caseStore";
import { api } from "../client";
import styles from "../admin.module.css";
import modal from "./editorBackgroundRemoval.module.css";

type WorkerMessage =
  | { status: "preparing" | "processing" }
  | { status: "done"; png: Blob }
  | { status: "error"; message: string };

type Props = {
  src: string;
  postId: string;
  onApply: (url: string) => boolean;
  onClose: () => void;
};

const accepted = ["image/png", "image/jpeg", "image/webp"];

/**
 * Applies the free same-origin background removal engine to a selected canvas image.
 * Only a confirmed result is uploaded and inserted into the canvas by the parent.
 */
export default function EditorBackgroundRemoval({ src, postId, onApply, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const activeRef = useRef(true);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [status, setStatus] = useState("Preparando imagem…");
  const [error, setError] = useState("");
  const [png, setPng] = useState<Blob | null>(null);
  const [preview, setPreview] = useState("");
  const [fallbackOriginal, setFallbackOriginal] = useState<File | null>(null);
  const [fallbackPreview, setFallbackPreview] = useState("");
  const [working, setWorking] = useState(false);
  const [applying, setApplying] = useState(false);

  const clearRunning = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    workerRef.current?.terminate();
    workerRef.current = null;
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
  }, []);

  const processFile = useCallback(async (file: File) => {
    clearRunning();
    setPng(null);
    setError("");
    setWorking(true);
    setStatus("Carregando o modelo gratuito no seu navegador…");
    if (!file.size || file.size > 10 * 1024 * 1024 || !accepted.includes(file.type)) {
      setError("Selecione um PNG, JPG ou WebP de até 10 MB.");
      setWorking(false);
      return;
    }
    try {
      const worker = new Worker("/background-removal/worker.mjs", { type: "module" });
      workerRef.current = worker;
      const fail = (message: string) => {
        if (!activeRef.current) return;
        clearRunning();
        setError(message);
        setStatus("");
        setWorking(false);
      };
      worker.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
        if (!activeRef.current) return;
        switch (data.status) {
          case "preparing":
            setStatus("Abrindo o modelo no seu dispositivo…");
            break;
          case "processing":
            setStatus("Removendo o fundo…");
            break;
          case "done":
            clearRunning();
            setPng(data.png);
            setStatus("Prévia pronta. Confira o recorte antes de aplicar.");
            setWorking(false);
            break;
          case "error":
            fail(data.message);
            break;
        }
      };
      worker.onerror = () => fail("Não foi possível iniciar o modelo. Tente novamente.");
      timeoutRef.current = setTimeout(() => fail("O processamento excedeu o tempo limite neste dispositivo."), 90_000);
      worker.postMessage(file);
    } catch {
      clearRunning();
      setError("Este navegador não conseguiu iniciar o removedor de fundo.");
      setWorking(false);
    }
  }, [clearRunning]);

  useEffect(() => {
    activeRef.current = true;
    dialogRef.current?.showModal();
    const abort = new AbortController();
    abortRef.current = abort;
    const openSelectedImage = async () => {
      setWorking(true);
      try {
        const response = await fetch(src, { credentials: "same-origin", signal: abort.signal });
        if (!response.ok) throw new Error("Não foi possível abrir a imagem selecionada.");
        const blob = await response.blob();
        if (abort.signal.aborted) return;
        if (!accepted.includes(blob.type)) throw new Error("A imagem selecionada precisa ser PNG, JPG ou WebP.");
        await processFile(new File([blob], "imagem-original", { type: blob.type }));
      } catch {
        if (!abort.signal.aborted && activeRef.current) {
          setWorking(false);
          setError("Não foi possível ler a imagem selecionada (acesso externo ou formato incompatível). Envie abaixo o arquivo original para continuar.");
          setStatus("");
        }
      }
    };
    void openSelectedImage();
    return () => {
      activeRef.current = false;
      abort.abort();
      clearRunning();
    };
  }, [src, processFile, clearRunning]);

  useEffect(() => {
    if (!fallbackOriginal) return;
    const url = URL.createObjectURL(fallbackOriginal);
    setFallbackPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [fallbackOriginal]);

  useEffect(() => {
    if (!png) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(png);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [png]);

  const cancel = () => {
    if (applying) return;
    clearRunning();
    onClose();
  };

  const apply = async () => {
    if (!png || applying) return;
    setApplying(true);
    setError("");
    setStatus("Salvando recorte na biblioteca do Estúdio…");
    try {
      const form = new FormData();
      form.set("slug", postId);
      form.set("folder", "estudio");
      form.set("file", new File([png], "recorte-sem-fundo.png", { type: "image/png" }));
      const result = await api<{ file: MediaFile }>("/api/social/media", { method: "POST", body: form });
      if (!onApply(result.file.url)) {
        setError("A imagem da arte mudou enquanto você fazia o recorte. Selecione-a novamente.");
        setStatus("");
        return;
      }
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível salvar o recorte. A imagem original continua intacta.");
      setStatus("");
    } finally {
      if (activeRef.current) setApplying(false);
    }
  };

  return (
    <dialog ref={dialogRef} className={modal.dialog} aria-labelledby="background-cutout-title"
      onCancel={event => { event.preventDefault(); cancel(); }}
      onClose={cancel}>
      <div className={modal.content}>
        <header className={modal.header}>
          <div>
            <h2 id="background-cutout-title">Remover fundo da foto</h2>
            <p>A imagem é processada aqui no navegador, sem créditos ou envio para uma IA externa.</p>
          </div>
          <button type="button" className={styles.button} disabled={applying} onClick={cancel} aria-label="Fechar removedor">Fechar</button>
        </header>
        <div className={modal.compare}>
          <figure>
            <div className={modal.preview}><img src={fallbackPreview || src} alt="Imagem original selecionada na arte" /></div>
            <figcaption>Original</figcaption>
          </figure>
          <figure>
            <div className={modal.preview}>
              {preview ? <img src={preview} alt="Prévia da imagem sem fundo" /> : <span>{working ? "Processando…" : "Prévia indisponível"}</span>}
            </div>
            <figcaption>Sem fundo</figcaption>
          </figure>
        </div>
        <p className={modal.status} role="status" aria-live="polite">{status}</p>
        {error ? <p className={modal.error} role="alert">{error}</p> : null}
        {error ? <label className={modal.fallback}>
          <span>Escolher o mesmo arquivo original no dispositivo</span>
          <input type="file" accept="image/png,image/jpeg,image/webp" disabled={working || applying}
            onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) {
                setFallbackOriginal(file);
                void processFile(file);
              }
            }} />
        </label> : null}
        <footer className={modal.actions}>
          {working ? <button type="button" className={styles.button} onClick={() => { clearRunning(); setWorking(false); setStatus("Processamento cancelado."); }}>Cancelar processamento</button> : null}
          <button type="button" className={styles.button} disabled={applying} onClick={cancel}>Manter original</button>
          <button type="button" className={`${styles.button} ${styles.primary}`} disabled={!png || working || applying} onClick={() => void apply()}>
            {applying ? "Aplicando…" : "Aplicar recorte na arte"}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
