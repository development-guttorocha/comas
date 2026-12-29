"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ImageAspect, ImageProvider, ImageQuality } from "@/lib/ai/images";
import { MUAPI_PRESETS, type MuapiJobResponse, type MuapiMediaKind } from "@/lib/social/muapi";
import { SparkIcon } from "./icons";
import styles from "./admin.module.css";

type Props = {
  open: boolean;
  kindFilter?: MuapiMediaKind;
  defaultPrompt?: string;
  /** Proporção sugerida ao abrir, por exemplo a da página aberta no editor. */
  defaultAspect?: ImageAspect;
  /** Cria um objeto solto, de fundo transparente, em vez de uma foto. */
  object?: boolean;
  onResult: (url: string, meta: ResultMeta) => void;
  onClose: () => void;
};
type ResultMeta = { costUsd?: number; width?: number; height?: number; opaque?: boolean };

const ASPECTS: Array<{ id: ImageAspect; label: string }> = [
  { id: "4:5", label: "Post 4:5" },
  { id: "3:4", label: "Post 3:4" },
  { id: "1:1", label: "Quadrada 1:1" },
  { id: "9:16", label: "Stories 9:16" },
  { id: "16:9", label: "Deitada 16:9" },
];

/** Cria imagem com a IA conectada no espaço (ChatGPT, Gemini ou MuAPI); vídeo, só com a MuAPI. */

export default function MuapiGeneratorDialog({
  open,
  kindFilter = "image",
  defaultPrompt = "",
  defaultAspect = "4:5",
  object = false,
  onResult,
  onClose,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const video = kindFilter === "video";
  const presets = MUAPI_PRESETS;
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [balance, setBalance] = useState<string | number | null>(null);
  const [model, setModel] = useState(presets[0]!.slug);
  const [customModel, setCustomModel] = useState("");
  const [prompt, setPrompt] = useState(object ? "" : defaultPrompt);
  const [providers, setProviders] = useState<Array<{ id: ImageProvider; label: string }>>([]);
  const [provider, setProvider] = useState<ImageProvider | "">("");
  const [aspect, setAspect] = useState<ImageAspect>(object ? "1:1" : defaultAspect);
  const [quality, setQuality] = useState<ImageQuality>("best");
  const [busy, setBusy] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [error, setError] = useState("");

  // Cada abertura começa do que a página pede: descrição, proporção e tipo.
  useEffect(() => {
    if (!open) return;
    setPrompt(object ? "" : defaultPrompt);
    setAspect(object ? "1:1" : defaultAspect);
    // Só ao abrir: mudar o título do post com a janela aberta não apaga o que a pessoa escreveu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, object]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      setError("");
      fetch(video ? "/api/social/muapi" : "/api/social/image", { cache: "no-store" })
        .then(async r => {
          const d = await r.json();
          if (!r.ok) throw new Error(d.error);
          if (video) {
            setConfigured(Boolean(d.configured));
            setBalance(d.balance ?? null);
          } else {
            setProviders(d.providers);
            setConfigured(d.providers.length > 0);
          }
        })
        .catch(cause => setError(cause instanceof Error && cause.message ? cause.message : "Não consegui conferir as conexões. Feche e abra de novo."));
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, video]);

  async function pollUntilDone(requestId: string): Promise<MuapiJobResponse> {
    const started = Date.now();
    // Vídeo leva alguns minutos: espera até dez, perguntando cada vez menos.
    for (let wait = 2000; Date.now() - started < 600_000; wait = Math.min(8000, wait + 500)) {
      await new Promise(r => setTimeout(r, wait));
      const res = await fetch(`/api/social/muapi?id=${encodeURIComponent(requestId)}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as MuapiJobResponse & { error?: string };
      if (!res.ok) throw new Error(data.error || "Erro ao consultar tarefa na MuAPI.");
      if (data.status === "completed") return data;
      if (data.status === "failed" || data.status === "cancelled") {
        throw new Error(data.error || `A geração falhou (${data.status}).`);
      }
      setStatusText(`Processando na MuAPI… (${Math.round((Date.now() - started) / 1000)}s)`);
    }
    throw new Error("O vídeo passou de dez minutos na MuAPI. Confira no painel dela se ficou pronto antes de pedir outro.");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    setStatusText(video ? "Enviando pedido para a MuAPI…" : object ? "Desenhando o objeto. Pode levar até dois minutos…" : "Criando a imagem. Pode levar até dois minutos…");
    try {
      if (!video) {
        const res = await fetch("/api/social/image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt, aspect, quality, transparent: object, provider: provider || undefined }),
        });
        const image = (await res.json().catch(() => ({ error: "A criação demorou demais. Tente a opção rápida." }))) as ResultMeta & { url?: string; error?: string };
        if (!res.ok || !image.url) throw new Error(image.error || "Não consegui criar a imagem. Tente de novo.");
        onResult(image.url, image);
        onClose();
        return;
      }
      const chosenModel = customModel.trim() || model;
      const res = await fetch("/api/social/muapi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: chosenModel,
          prompt,
        }),
      });
      const job = (await res.json()) as MuapiJobResponse & { error?: string };
      if (!res.ok) throw new Error(job.error || "Erro ao iniciar geração.");

      const done = job.status === "completed" ? job : await pollUntilDone(job.requestId);
      const url = done.outputs?.[0];
      if (!url) throw new Error("A MuAPI concluiu sem retornar arquivo.");

      onResult(url, { costUsd: done.cost?.amount_usd });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao gerar mídia.");
    } finally {
      setBusy(false);
      setStatusText("");
    }
  }

  const noun = video ? "vídeo" : object ? "objeto" : "imagem";
  const activePreset = presets.find(p => p.slug === model);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      style={{ width: "min(540px, 94vw)" }}
      onCancel={e => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={e => {
        if (e.target === ref.current && !busy) onClose();
      }}
    >
      <form onSubmit={submit}>
        <div className={styles.dialogHead} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <h2>Criar {noun} com IA</h2>
          {balance !== null && balance !== undefined ? (
            <span className={styles.chip} data-tone="good">Crédito: {String(balance)}</span>
          ) : null}
        </div>

        <div className={styles.form} style={{ padding: 20, boxSizing: "border-box" }}>
          {configured === false ? (
            <p className={styles.hint} style={{ gridColumn: "1 / -1", color: "var(--warn)", margin: 0 }}>
              {video
                ? <>Vídeos usam a MuAPI. Conecte a sua chave em <Link href="/admin/chaves">Conexões</Link>.</>
                : <>Para criar imagens, conecte o ChatGPT, o Google Gemini ou a MuAPI em <Link href="/admin/chaves/ia">Conectar IA</Link>. O Claude e o DeepSeek escrevem, mas não criam imagens.</>}
            </p>
          ) : null}

          <label className={`${styles.field} ${styles.fieldWide}`}>
            <span className={styles.label}>{object ? "Que objeto você quer?" : video ? "Descreva a cena do vídeo" : "Descreva o que você quer na imagem"}</span>
            <textarea
              className={styles.textarea}
              rows={4}
              required
              disabled={busy}
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              placeholder={
                object
                  ? "Ex.: Um despertador antigo vermelho, em 3D, visto de frente, com brilho de plástico…"
                  : video
                  ? "Ex.: Close suave de uma caneta escrevendo em caderno creme na luz da manhã…"
                  : "Ex.: Mesa de estudos vista de cima com caderno aberto, café e livro, luz natural suave, sem palavras escritas…"
              }
            />
          </label>

          {!video ? (
            <>
              {!object ? (
                <label className={styles.field}>
                  <span className={styles.label}>Formato</span>
                  <select className={styles.select} value={aspect} onChange={e => setAspect(e.target.value as ImageAspect)} disabled={busy}>
                    {ASPECTS.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}
                  </select>
                </label>
              ) : null}
              <label className={styles.field}>
                <span className={styles.label}>Qualidade</span>
                <select className={styles.select} value={quality} onChange={e => setQuality(e.target.value as ImageQuality)} disabled={busy}>
                  <option value="best">Melhor</option>
                  <option value="fast">Mais rápida e barata</option>
                </select>
              </label>
              {providers.length > 1 ? (
                <label className={styles.field}>
                  <span className={styles.label}>Quem cria</span>
                  <select className={styles.select} value={provider} onChange={e => setProvider(e.target.value as ImageProvider | "")} disabled={busy}>
                    <option value="">Automático</option>
                    {providers.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </select>
                </label>
              ) : null}
              {object ? <p className={styles.hint} style={{ gridColumn: "1 / -1", margin: 0 }}>O objeto vem sem fundo, pronto para pôr em cima da arte. Ele também fica guardado em Fotos.</p> : null}
            </>
          ) : null}

          {video ? <details className={`${styles.advanced} ${styles.fieldWide}`}>
            <summary>Opções avançadas de estilo/modelo</summary>
            <div className={styles.form}>
              <label className={styles.field}>
                <span className={styles.label}>Estilo de geração</span>
                <select
                  className={styles.select}
                  value={model}
                  onChange={e => setModel(e.target.value)}
                  disabled={busy}
                >
                  {presets.map(p => (
                    <option key={p.slug} value={p.slug}>{p.label}</option>
                  ))}
                </select>
                {activePreset ? <span className={styles.hint}>{activePreset.hint}</span> : null}
              </label>

              <label className={styles.field}>
                <span className={styles.label}>Modelo específico (opcional)</span>
                <input
                  className={`${styles.input} ${styles.mono}`}
                  placeholder="Nome do modelo na MuAPI"
                  value={customModel}
                  onChange={e => setCustomModel(e.target.value)}
                  disabled={busy}
                />
              </label>
            </div>
          </details> : null}

          {statusText ? <span className={styles.hint} style={{ gridColumn: "1 / -1" }}>{statusText}</span> : null}
          {error ? <span className={styles.chip} data-tone="bad" role="alert" style={{ gridColumn: "1 / -1", whiteSpace: "normal" }}>{error}</span> : null}
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, padding: "14px 20px", borderTop: "1px solid var(--line)" }}>
          <button type="button" className={`${styles.button} ${styles.ghost}`} disabled={busy} onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className={`${styles.button} ${styles.primary}`} aria-busy={busy} disabled={busy || !configured || !prompt.trim()}>
            <SparkIcon />{busy ? "Criando…" : `Criar ${noun}`}
          </button>
        </div>
      </form>
    </dialog>
  );
}
