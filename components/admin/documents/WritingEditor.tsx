"use client";

import "@blocknote/ariakit/style.css";
import "../editor/blocknote-theme.css";
import { BlockNoteView } from "@blocknote/ariakit";
import { pt } from "@blocknote/core/locales";
import { SuggestionMenuController, getDefaultReactSlashMenuItems, useCreateBlockNote } from "@blocknote/react";
import { useState } from "react";
import { DOCUMENT_IMAGE_LIMIT, isDocumentImage, type DocumentBlock } from "@/lib/documents/model";
import { documentSchema } from "@/lib/documents/schema";
import editorStyles from "../editor/editor.module.css";
import styles from "./documents.module.css";

const slashItems = new Set(["paragraph", "heading", "heading_2", "heading_3", "bullet_list", "numbered_list", "image"]);

async function imageData(file: File): Promise<string> {
  if (file.size > DOCUMENT_IMAGE_LIMIT) throw new Error("Escolha uma imagem de até 512 KB.");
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
  const [imageError, setImageError] = useState("");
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
      try {
        return { props: { url: await imageData(file), name: file.name } };
      } catch (error) {
        setImageError(error instanceof Error ? error.message : "Não foi possível inserir a imagem.");
        return {};
      }
    },
    resolveFileUrl: async url => isDocumentImage(url) ? url : "about:blank",
  });

  return (
    <div className={`${editorStyles.doc} ${styles.writing}`}>
      {imageError && <p className={styles.error} role="alert">{imageError}</p>}
      <BlockNoteView editor={editor} theme="light" slashMenu={false} onChange={() => onChange(editor.document)}>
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
