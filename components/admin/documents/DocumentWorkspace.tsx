"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { DOCUMENT_TITLE_LIMIT, type DocumentBlock, type DocumentContent, type SavedDocument } from "@/lib/documents/model";
import { createDocumentSaver, type SaveStatus } from "@/lib/documents/save";
import { canvasFromCompiled, DEFAULT_PALETTE_ID } from "@/lib/social/canvas";
import { compileDocToSlides } from "@/lib/social/compileDoc";
import type { StudioBlockJson } from "@/lib/social/studioTypes";
import type { SocialPost } from "@/lib/social/types";
import { api, Toast, useToast } from "../client";
import { SparkIcon } from "../icons";
import { MediaProvider } from "../MediaPicker";
import { useLeaveGuard } from "../useLeaveGuard";
import { TrashDocumentButton } from "./DocumentActions";
import admin from "../admin.module.css";
import styles from "./documents.module.css";

const WritingEditor = dynamic(() => import("./WritingEditor"), {
  ssr: false,
  loading: () => <p className={styles.loading} role="status">Carregando editor…</p>,
});

function blockText(block: DocumentBlock): string {
  const content = (block as { content?: unknown }).content;
  if (!Array.isArray(content)) return "";
  return content
    .map(item => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object") {
        const rec = item as { text?: unknown; content?: unknown };
        if (typeof rec.text === "string") return rec.text;
        if (Array.isArray(rec.content)) {
          return rec.content.map(c => (c && typeof c === "object" && typeof (c as { text?: unknown }).text === "string" ? (c as { text: string }).text : "")).join("");
        }
      }
      return "";
    })
    .join("")
    .trim();
}

function documentToMarkdown(doc: DocumentContent): string {
  const lines: string[] = [`# ${doc.title.trim() || "Sem título"}`, ""];
  for (const block of doc.blocks) {
    const text = blockText(block);
    if (block.type === "heading") {
      const level = Math.min(6, Math.max(1, Number((block.props as { level?: number }).level ?? 2)));
      if (text) lines.push(`${"#".repeat(level)} ${text}`, "");
    } else if (block.type === "bulletListItem") {
      if (text) lines.push(`- ${text}`);
    } else if (block.type === "numberedListItem") {
      if (text) lines.push(`1. ${text}`);
    } else if (block.type === "image") {
      const url = String((block.props as { url?: string }).url ?? "");
      const caption = String((block.props as { caption?: string }).caption ?? "");
      if (url) lines.push(`![${caption}](${url})`, "");
    } else if (text) {
      lines.push(text, "");
    }
  }
  return `${lines.join("\n").trim()}\n`;
}

function documentToStudioBlocks(doc: DocumentContent): StudioBlockJson[] {
  const blocks: StudioBlockJson[] = [];
  const title = doc.title.trim() || "Post do documento";
  const paragraphs: string[] = [];
  const listItems: string[] = [];
  const sections: Array<{ heading: string; body: string[] }> = [];

  for (const b of doc.blocks) {
    const txt = blockText(b);
    if (!txt) continue;
    if (b.type === "heading") {
      sections.push({ heading: txt, body: [] });
    } else if (b.type === "bulletListItem" || b.type === "numberedListItem") {
      listItems.push(txt);
    } else if (sections.length > 0) {
      sections[sections.length - 1]!.body.push(txt);
    } else {
      paragraphs.push(txt);
    }
  }

  blocks.push({
    type: "socialCover",
    props: {
      eyebrow: "DO DOCUMENTO",
      title,
      subtitle: paragraphs[0]?.slice(0, 140) || "Resumo visual pronto para editar no estúdio",
      cta: "Deslize para ler →",
    },
  });

  sections.slice(0, 5).forEach((sec, idx) => {
    blocks.push({
      type: "socialStep",
      props: {
        stepNumber: String(idx + 1).padStart(2, "0"),
        eyebrow: "PONTO-CHAVE",
        title: sec.heading.slice(0, 100),
        body: sec.body.join(" ").slice(0, 260) || "Complete com um exemplo prático.",
      },
    });
  });

  if (sections.length === 0 && paragraphs.length > 1) {
    paragraphs.slice(1, 5).forEach((p, idx) => {
      blocks.push({
        type: "socialStep",
        props: {
          stepNumber: String(idx + 1).padStart(2, "0"),
          eyebrow: "PARTE " + String(idx + 1).padStart(2, "0"),
          title: p.slice(0, 72),
          body: p.slice(0, 240),
        },
      });
    });
  }

  if (listItems.length >= 2) {
    blocks.push({
      type: "socialChecklist",
      props: {
        eyebrow: "RESUMO",
        title: "Pontos principais",
        itemsJson: JSON.stringify(listItems.slice(0, 6)),
        footerNote: "Salve este checklist para consultar depois.",
      },
    });
  }

  blocks.push({
    type: "socialCta",
    props: {
      eyebrow: "FECHAMENTO",
      title: "Gostou deste resumo?",
      body: "Salve para revisar depois e compartilhe com quem também precisa.",
      buttonLabel: "Salvar post",
    },
  });

  return blocks;
}

export default function DocumentWorkspace({ document, accountKey }: { document: SavedDocument; accountKey: string }) {
  const router = useRouter();
  const initial = { content: { title: document.title, blocks: document.blocks }, revision: document.revision };
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(saved.content);
  const [status, setStatus] = useState<SaveStatus>({ state: "saved" });
  const [editorKey, setEditorKey] = useState(0);
  const [backupFailed, setBackupFailed] = useState(false);
  const [converting, setConverting] = useState(false);
  const current = useRef(draft);
  const dirty = draft !== saved.content;
  const titleEmpty = !draft.title.trim();
  const { toast, show, clear } = useToast();

  const saver = useRef<ReturnType<typeof createDocumentSaver> | null>(null);

  const save = useCallback(() => {
    if (!current.current.title.trim()) {
      setStatus({ state: "failed", message: "Dê um título ao documento antes de salvar.", conflict: false });
      return Promise.resolve(false);
    }
    saver.current ??= createDocumentSaver({
      initial: saved,
      read: () => current.current,
      send: body => api(`/api/admin/documents/${document.id}`, { method: "PUT", body }),
      onSaved: setSaved,
      onStatus: setStatus,
    });
    return saver.current();
  }, [document.id, saved]);

  // Debounced autosave (1.5s) whenever content changes and title is valid.
  useEffect(() => {
    if (!dirty || titleEmpty || status.state === "saving" || (status.state === "failed" && status.conflict)) return;
    const timer = window.setTimeout(() => {
      void save();
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [dirty, titleEmpty, status, save, draft]);

  function edit(value: DocumentContent) {
    current.current = value;
    setDraft(value);
  }

  function replace(value: DocumentContent) {
    edit(value);
    setEditorKey(key => key + 1);
    setStatus({ state: "saved" });
  }

  function exportMarkdown() {
    const md = documentToMarkdown(current.current);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement("a");
    a.href = url;
    a.download = `${(current.current.title.trim() || "documento").toLowerCase().replace(/[^a-z0-9]+/gi, "-").slice(0, 60)}.md`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    show("Markdown (.md) baixado!", "good");
  }

  async function convertToStudioPost() {
    if (converting) return;
    setConverting(true);
    try {
      const studioBlocks = documentToStudioBlocks(current.current);
      const canvas = canvasFromCompiled(compileDocToSlides(studioBlocks), "carousel", DEFAULT_PALETTE_ID);
      const now = new Date().toISOString();
      const post: SocialPost = {
        id: `studio_${Date.parse(now).toString(36)}`,
        title: current.current.title.trim() || "Post do documento",
        format: "studio_doc",
        status: "draft_ai",
        slides: [],
        studioDoc: {
          artDirection: "editorial",
          aspect: "carousel",
          blocks: studioBlocks,
          canvas,
        },
        caption: "",
        createdAt: now,
        updatedAt: now,
      };
      const res = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post }),
      });
      if (!res.ok) throw new Error("Não foi possível criar o post a partir deste documento.");
      router.push(`/admin/estudio/${encodeURIComponent(post.id)}`);
    } catch (err) {
      show(err);
      setConverting(false);
    }
  }

  const saving = status.state === "saving";
  const failure = dirty && status.state === "failed" ? status : null;
  const statusLabel = saving ? "Salvando…" : failure ? "Falha ao salvar" : titleEmpty ? "Informe um título" : dirty ? "Salvando em instantes…" : "✓ Salvo";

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
    <MediaProvider folder="estudio" slug={document.id} source="social">
      <div className={styles.workspace}>
        <header className={styles.editorHeader}>
          <h1 className={admin.title}>Editar documento</h1>
          <div className={styles.actions}>
            <span className={admin.saveState} data-dirty={dirty} data-saving={saving || undefined} role="status">{statusLabel}</span>
            <button type="button" className={admin.button} disabled={converting} onClick={() => void convertToStudioPost()}>
              <SparkIcon />{converting ? "Convertendo…" : "Transformar em Post"}
            </button>
            <button type="button" className={admin.button} onClick={exportMarkdown}>
              Exportar .md
            </button>
            <TrashDocumentButton id={document.id} title={draft.title} redirect disabled={saving} />
            {failure?.conflict ? (
              <button type="button" className={`${admin.button} ${admin.primary}`} onClick={() => { if (guard.keep()) window.location.reload(); else setBackupFailed(true); }}>Reabrir versão salva</button>
            ) : (
              <button type="button" className={`${admin.button} ${admin.primary}`} disabled={!dirty || saving || titleEmpty} onClick={() => void save()}>
                {failure ? "Tentar novamente" : "Salvar agora"}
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
            aria-invalid={titleEmpty || undefined}
            value={draft.title}
            maxLength={DOCUMENT_TITLE_LIMIT}
            placeholder="Digite o título do documento…"
            onChange={event => edit({ ...current.current, title: event.target.value })}
          />
          {titleEmpty ? <p className={styles.error} style={{ marginInline: "clamp(20px, 6vw, 52px)", marginTop: 6 }}>O título não pode ficar vazio.</p> : null}
          <WritingEditor key={editorKey} blocks={draft.blocks} onChange={blocks => edit({ ...current.current, blocks })} />
        </div>
      </div>
      <Toast toast={toast} onClose={clear} />
    </MediaProvider>
  );
}
