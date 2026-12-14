"use client";

import "@blocknote/ariakit/style.css";
import "../editor/blocknote-theme.css";
import { BlockNoteView } from "@blocknote/ariakit";
import { pt } from "@blocknote/core/locales";
import { SuggestionMenuController, getDefaultReactSlashMenuItems, useCreateBlockNote } from "@blocknote/react";
import { useRef, useState } from "react";
import { DOCUMENT_IMAGE_LIMIT, isDocumentImage, type DocumentBlock } from "@/lib/documents/model";
import { documentSchema } from "@/lib/documents/schema";
import { useMediaPicker } from "../MediaPicker";
import editorStyles from "../editor/editor.module.css";
import styles from "./documents.module.css";

const slashItems = new Set(["paragraph", "heading", "heading_2", "heading_3", "bullet_list", "numbered_list", "image"]);

async function uploadOrEncodeImage(file: File): Promise<string> {
  if (file.size > 15 * 1024 * 1024) throw new Error("Escolha uma imagem de até 15 MB.");
  // First try uploading to izibizi Media library so documents aren't bloated with base64.
  try {
    const form = new FormData();
    form.set("folder", "documentos");
    form.set("file", file);
    const res = await fetch("/api/social/media", { method: "POST", body: form });
    if (res.ok) {
      const data = (await res.json()) as { item?: { url?: string }; url?: string };
      const uploadedUrl = data.item?.url || data.url;
      if (uploadedUrl && isDocumentImage(uploadedUrl)) return uploadedUrl;
    }
  } catch {
    // fallback to data URL for tiny files
  }
  if (file.size > DOCUMENT_IMAGE_LIMIT) throw new Error("Não foi possível enviar a imagem para a biblioteca.");
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    reader.readAsDataURL(file);
  });
  if (!isDocumentImage(url)) throw new Error("Escolha uma imagem PNG, JPEG, GIF ou WebP.");
  return url;
}

export default function WritingEditor({ blocks, onChange }: {
  blocks: DocumentBlock[];
  onChange: (blocks: DocumentBlock[]) => void;
}) {
  const pickMedia = useMediaPicker();
  const [imageError, setImageError] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkDraft, setLinkDraft] = useState("https://");
  const [linkSelectionText, setLinkSelectionText] = useState("");
  const imageInput = useRef<HTMLInputElement>(null);
  const [selection, setSelection] = useState({ type: "paragraph", level: 1, bold: false, italic: false, link: false, hasText: false, canUndo: false, canRedo: false });
  const editor = useCreateBlockNote({
    schema: documentSchema,
    initialContent: blocks.length ? blocks : undefined,
    dictionary: {
      ...pt,
      placeholders: { ...pt.placeholders, default: 'Escreva ou digite "/" para inserir um bloco' },
    },
    domAttributes: { editor: { role: "textbox", "aria-multiline": "true", "aria-label": "Conteúdo do documento" } },
    uploadFile: async file => {
      setImageError("");
      setUploadingImage(true);
      try {
        return { props: { url: await uploadOrEncodeImage(file), name: file.name } };
      } catch (error) {
        setImageError(error instanceof Error ? error.message : "Não foi possível inserir a imagem.");
        return {};
      } finally {
        setUploadingImage(false);
      }
    },
    resolveFileUrl: async url => isDocumentImage(url) ? url : "about:blank",
  });

  function refreshSelection() {
    const block = editor.getTextCursorPosition().block;
    const styles = editor.getActiveStyles();
    const history = editor.extensions.get("history") as unknown as {
      undoCommand: (state: typeof editor._tiptapEditor.state) => boolean;
      redoCommand: (state: typeof editor._tiptapEditor.state) => boolean;
    } | undefined;
    setSelection({
      type: block.type,
      level: block.type === "heading" ? block.props.level : 1,
      bold: !!styles.bold,
      italic: !!styles.italic,
      link: !!editor.getSelectedLinkUrl(),
      hasText: !!editor.getSelectedText(),
      canUndo: history?.undoCommand(editor._tiptapEditor.state) ?? false,
      canRedo: history?.redoCommand(editor._tiptapEditor.state) ?? false,
    });
  }

  function setBlock(type: "paragraph" | "heading" | "bulletListItem" | "numberedListItem", level = 1) {
    const block = editor.getTextCursorPosition().block;
    editor.updateBlock(block, type === "heading" ? { type, props: { level } } : { type });
    editor.focus();
    refreshSelection();
  }

  function openLinkBar() {
    const text = editor.getSelectedText();
    if (!text) return;
    setLinkSelectionText(text);
    setLinkDraft(editor.getSelectedLinkUrl() || "https://");
    setLinkOpen(true);
  }

  function applyLink(event: React.FormEvent) {
    event.preventDefault();
    try {
      const url = new URL(linkDraft.trim());
      if (!["http:", "https:", "mailto:", "tel:"].includes(url.protocol)) throw new Error();
      editor.createLink(url.toString(), linkSelectionText || editor.getSelectedText());
      setImageError("");
      setLinkOpen(false);
      refreshSelection();
    } catch {
      setImageError("Use um endereço https, http, mailto ou tel válido.");
    }
  }

  async function addImage(file: File | null) {
    if (!file) return;
    setImageError("");
    setUploadingImage(true);
    try {
      const url = await uploadOrEncodeImage(file);
      editor.insertBlocks([{ type: "image", props: { url, name: file.name } }], editor.getTextCursorPosition().block, "after");
      refreshSelection();
    } catch (error) {
      setImageError(error instanceof Error ? error.message : "Não foi possível inserir a imagem.");
    } finally {
      setUploadingImage(false);
    }
  }

  async function pickFromLibrary() {
    setImageError("");
    const picked = await pickMedia("");
    if (!picked) return;
    if (!isDocumentImage(picked)) {
      setImageError("Esse arquivo não pode ser inserido neste documento.");
      return;
    }
    editor.insertBlocks([{ type: "image", props: { url: picked, name: "imagem" } }], editor.getTextCursorPosition().block, "after");
    refreshSelection();
  }

  function travel(action: "undo" | "redo") {
    if (action === "undo") editor.undo();
    else editor.redo();
    refreshSelection();
  }

  const keepFocus = (event: React.SyntheticEvent) => event.preventDefault();

  return (
    <div className={`${editorStyles.doc} ${styles.writing}`}>
      <div className={styles.formatBar} role="toolbar" aria-label="Formatação do documento">
        <label className={styles.formatSelectLabel}>
          <span className={styles.visuallyHidden}>Tipo de bloco</span>
          <select aria-label="Tipo de bloco" value={selection.type === "heading" ? `heading-${selection.level}` : selection.type}
            onChange={event => {
              const value = event.target.value;
              if (value.startsWith("heading-")) setBlock("heading", Number(value.slice(8)));
              else setBlock(value as "paragraph" | "bulletListItem" | "numberedListItem");
            }}>
            <option value="paragraph">Parágrafo</option>
            <option value="heading-1">Título 1</option>
            <option value="heading-2">Título 2</option>
            <option value="heading-3">Título 3</option>
            <option value="heading-4">Título 4</option>
            <option value="heading-5">Título 5</option>
            <option value="heading-6">Título 6</option>
            <option value="bulletListItem">Lista com marcadores</option>
            <option value="numberedListItem">Lista numerada</option>
            <option value="image" disabled>Imagem</option>
          </select>
        </label>
        <span className={styles.formatSeparator} aria-hidden="true" />
        <button type="button" className={styles.formatButton} aria-label="Negrito" title="Negrito · Ctrl+B"
          aria-pressed={selection.bold} onMouseDown={keepFocus} onPointerDown={keepFocus}
          onClick={() => { editor.toggleStyles({ bold: true }); refreshSelection(); }}><strong>B</strong></button>
        <button type="button" className={styles.formatButton} aria-label="Itálico" title="Itálico · Ctrl+I"
          aria-pressed={selection.italic} onMouseDown={keepFocus} onPointerDown={keepFocus}
          onClick={() => { editor.toggleStyles({ italic: true }); refreshSelection(); }}><em>I</em></button>
        <button type="button" className={styles.formatButton} aria-label="Criar link" title="Criar link para o texto selecionado"
          aria-pressed={selection.link || linkOpen} disabled={!selection.hasText} onMouseDown={keepFocus} onPointerDown={keepFocus}
          onClick={openLinkBar}>Link</button>
        <span className={styles.formatSeparator} aria-hidden="true" />
        <button type="button" className={styles.formatButton} aria-label="Enviar imagem" title="Enviar foto do dispositivo"
          disabled={uploadingImage} onClick={() => imageInput.current?.click()}>
          {uploadingImage ? "Enviando…" : "Enviar foto"}
        </button>
        <button type="button" className={styles.formatButton} aria-label="Escolher da biblioteca de fotos" title="Escolher imagem salva em Fotos"
          disabled={uploadingImage} onClick={() => void pickFromLibrary()}>
          Fotos
        </button>
        <input ref={imageInput} className={styles.visuallyHidden} type="file" accept="image/png,image/jpeg,image/gif,image/webp"
          tabIndex={-1} onChange={event => { const file = event.target.files?.[0] ?? null; event.target.value = ""; void addImage(file); }} />
        <span className={styles.formatSpacer} />
        <button type="button" className={styles.formatButton} aria-label="Desfazer" title="Desfazer · Ctrl+Z"
          disabled={!selection.canUndo} onMouseDown={keepFocus} onPointerDown={keepFocus}
          onClick={() => travel("undo")}>↶</button>
        <button type="button" className={styles.formatButton} aria-label="Refazer" title="Refazer · Ctrl+Shift+Z"
          disabled={!selection.canRedo} onMouseDown={keepFocus} onPointerDown={keepFocus}
          onClick={() => travel("redo")}>↷</button>
      </div>
      {linkOpen ? (
        <form onSubmit={applyLink} style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: "8px 14px", borderBottom: "1px solid var(--line)", background: "var(--field)" }}>
          <input
            type="url"
            value={linkDraft}
            onChange={e => setLinkDraft(e.target.value)}
            placeholder="https://..."
            aria-label="Endereço do link"
            autoFocus
            style={{ flex: "1 1 200px", minHeight: 38, padding: "0 10px", borderRadius: 8, border: "1px solid var(--line-strong)", background: "#fff", color: "var(--ink)", font: "inherit", fontSize: 14 }}
          />
          <button type="submit" className={styles.formatButton} style={{ background: "#190701", color: "#fff", paddingInline: 12 }}>Aplicar link</button>
          <button type="button" className={styles.formatButton} onClick={() => setLinkOpen(false)}>Cancelar</button>
        </form>
      ) : null}
      {imageError && <p className={styles.error} role="alert">{imageError}</p>}
      <BlockNoteView editor={editor} theme="light" slashMenu={false} formattingToolbar={false}
        onSelectionChange={refreshSelection} onChange={() => { onChange(editor.document); refreshSelection(); }}>
        <SuggestionMenuController triggerCharacter="/" getItems={async query => {
          const fold = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
          const search = fold(query.trim());
          return getDefaultReactSlashMenuItems(editor).filter(item =>
            "key" in item && typeof item.key === "string" && slashItems.has(item.key) && [item.title, ...(item.aliases ?? [])].some(text => fold(text).includes(search)));
        }} />
      </BlockNoteView>
    </div>
  );
}
