"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminShell from "../AdminShell";
import styles from "../admin.module.css";
import { UploadIcon } from "../icons";
import { ASPECT_DIMENSIONS, STUDIO_ASPECTS, type StudioAspect } from "@/lib/social/studioTypes";

const MAX_IMAGES = 10;
/** A hospedagem recusa envios acima de 4,5 MB: as imagens dividem este total. */
const SEND_BYTES = 4 * 1024 * 1024;

/** Reduz a imagem para o envio, sem perder a leitura das letras. */
async function shrink(file: File, budget: number): Promise<File> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error(`Não consegui abrir “${file.name}”. Envie em PNG, JPG ou WebP.`);
  for (const [side, quality] of [[2000, 0.92], [1800, 0.86], [1600, 0.8], [1350, 0.72]] as const) {
    const k = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * k);
    canvas.height = Math.round(bitmap.height * k);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, "image/jpeg", quality));
    if (blob && (blob.size <= budget || side === 1350)) return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  }
  throw new Error(`Não consegui preparar “${file.name}”.`);
}

/** A drop zone in the studio's own style instead of the browser's file input ("Choose File"). */
function FileDrop({ label, hint, action, accept, files, multiple = false, disabled, onPick }: {
  label: string; hint: string; action: string; accept: string; files: File[]; multiple?: boolean; disabled: boolean;
  onPick: (files: File[]) => void;
}) {
  const picked = files.length > 1 ? `${files.length} imagens` : files[0]?.name;
  const [over, setOver] = useState(false);
  return (
    <label
      className={styles.fileDrop}
      data-over={over || undefined}
      data-filled={picked ? true : undefined}
      onDragOver={event => { event.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={event => { event.preventDefault(); setOver(false); if (!disabled) onPick([...event.dataTransfer.files]); }}
    >
      <input
        type="file"
        className={styles.fileDropInput}
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        onChange={event => onPick([...(event.target.files ?? [])])}
      />
      <span className={styles.fileDropIcon} aria-hidden><UploadIcon /></span>
      <span className={styles.fileDropText}>
        <strong>{picked ?? label}</strong>
        <span>{picked ? "Toque para trocar" : `Arraste aqui ou escolha · ${hint}`}</span>
      </span>
      <span className={`${styles.button} ${styles.small}`} aria-hidden>{picked ? "Trocar" : action}</span>
    </label>
  );
}

export default function ImportEditableLayout() {
  const router = useRouter();
  const [mode, setMode] = useState<"screenshot" | "figma">("screenshot");
  const [files, setFiles] = useState<File[]>([]);
  const [aspect, setAspect] = useState<StudioAspect | "auto">("auto");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** Parte das páginas não deu certo: a pessoa fica sabendo antes de abrir o post. */
  const [partial, setPartial] = useState<{ url: string; pages: number[] } | null>(null);

  function change(next: "screenshot" | "figma") {
    setMode(next);
    setFiles([]);
    setError("");
    setAspect(next === "figma" ? "carousel" : "auto");
  }

  function pickImages(next: File[]) {
    const images = next.filter(f => f.type.startsWith("image/"));
    setError(next.length > MAX_IMAGES ? `Só as ${MAX_IMAGES} primeiras imagens entram.` : images.length < next.length ? "Alguns arquivos não são imagens e ficaram de fora." : "");
    setFiles(images.slice(0, MAX_IMAGES));
  }

  function pickLayout(next: File[]) {
    const tooBig = next[0] && next[0].size > 2 * 1024 * 1024;
    setError(tooBig ? "O arquivo precisa ter até 2 MB." : "");
    setFiles(tooBig ? [] : next.slice(0, 1));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!files.length) {
      setError(mode === "screenshot" ? "Escolha a imagem que a IA vai refazer." : "Escolha o arquivo .json do FigCraft.");
      return;
    }
    setBusy(true);
    setError("");
    setPartial(null);
    try {
      const data = new FormData();
      for (const file of files) data.append("layout", mode === "screenshot" ? await shrink(file, SEND_BYTES / files.length) : file);
      data.set("aspect", aspect);
      const response = await fetch("/api/social/studio/import-layout", {
        method: "POST", body: data, cache: "no-store",
      });
      const result = await response.json().catch(() => ({ error: "A importação demorou demais. Tente com menos imagens de cada vez." })) as { id?: string; error?: string; failed?: number[] };
      if (!response.ok || !result.id) throw new Error(result.error || "Não foi possível importar o layout.");
      const url = `/admin/estudio/${encodeURIComponent(result.id)}`;
      if (result.failed?.length) {
        setPartial({ url, pages: result.failed });
        return;
      }
      router.push(url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível importar o layout.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell crumbs={[{ label: "Meus posts", href: "/admin/estudio" }, { label: "Importar post" }]}>
      <div className={styles.sheet}>
        <div className={styles.page}>
          <div className={styles.headerRow}>
            <div>
              <h1 className={styles.title}>Importar post</h1>
              <p className={styles.subtitle}>
                Envie a imagem de um post pronto e a IA refaz cada página com textos, formas e fotos que você pode editar. Também aceita o arquivo <code className={styles.mono}>layout-figma.json</code> do FigCraft.
              </p>
            </div>
          </div>

          <div className={styles.tabs} role="tablist" aria-label="Tipo de importação">
            <button
              type="button"
              role="tab"
              className={styles.tab}
              aria-selected={mode === "screenshot"}
              disabled={busy}
              onClick={() => change("screenshot")}
            >
              Imagem do post
            </button>
            <button
              type="button"
              role="tab"
              className={styles.tab}
              aria-selected={mode === "figma"}
              disabled={busy}
              onClick={() => change("figma")}
            >
              Figma (.json)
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
                label="Imagens do post"
                hint={`PNG, JPG ou WebP, até ${MAX_IMAGES} páginas`}
                action="Escolher imagens"
                multiple
                accept="image/png,image/jpeg,image/webp"
                files={files}
                disabled={busy}
                onPick={pickImages}
              />
            ) : (
              <FileDrop
                key="figma"
                label="Layout do FigCraft"
                hint="Arquivo .json, até 2 MB"
                action="Escolher arquivo"
                accept=".json,application/json"
                files={files}
                disabled={busy}
                onPick={pickLayout}
              />
            )}

            <label style={{ display: "grid", gap: 6 }}>
              <span>Formato da nova arte</span>
              <select
                className={styles.select}
                disabled={busy}
                value={aspect}
                onChange={event => setAspect(event.target.value as StudioAspect | "auto")}
              >
                {mode === "screenshot" ? <option value="auto">O mesmo da imagem</option> : null}
                {STUDIO_ASPECTS.filter(a => mode === "screenshot" || a === "carousel" || a === "story").map(a => <option key={a} value={a}>{ASPECT_DIMENSIONS[a].label}</option>)}
              </select>
            </label>

            <p className={styles.rowMeta} style={{ margin: 0, whiteSpace: "normal" }}>
              {mode === "screenshot"
                ? "Um carrossel pode vir inteiro: envie as páginas na ordem. As fotos saem do original e a fonte é a mais parecida do Google Fonts. Use só artes suas ou que você tem permissão para refazer."
                : "Camadas agrupadas são simplificadas. Confira fontes, cortes e espaçamentos na nova arte antes de publicar."}
            </p>
            {partial ? (
              <p className={styles.error} role="alert">
                {partial.pages.length > 1 ? `As páginas ${partial.pages.join(", ")} não puderam ser lidas.` : `A página ${partial.pages[0]} não pôde ser lida.`} <Link href={partial.url}>Abrir o post com as outras</Link>
              </p>
            ) : null}
            {error ? <p className={styles.error} role="alert">{error}</p> : null}
            <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={busy}>
              {busy
                ? (mode === "screenshot" ? "Refazendo as páginas. Pode levar até quatro minutos…" : "Criando arte editável…")
                : "Importar e abrir no Estúdio"}
            </button>
          </form>
        </div>
      </div>
    </AdminShell>
  );
}
