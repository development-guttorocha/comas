"use client";

import {
  BLOCK_REGISTRY,
  canDuplicateBlock,
  canMoveBlock,
  canRemoveBlock,
  variantsForDocument,
} from "@/lib/site/registry";
import type { SiteBlock, SiteDocumentV2 } from "@/lib/site/schema";
import {
  CopyIcon,
  DownIcon,
  EyeIcon,
  EyeOffIcon,
  PlusIcon,
  TrashIcon,
  UpIcon,
} from "../icons";
import se from "./siteEditor.module.css";

export function SiteCanvasQuickBar({
  doc,
  block,
  index,
  onMoveUp,
  onMoveDown,
  onCycleVariant,
  onDuplicate,
  onToggleHidden,
  onRemove,
}: {
  doc: SiteDocumentV2;
  block: SiteBlock;
  index: number;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onCycleVariant: () => void;
  onDuplicate: () => void;
  onToggleHidden: () => void;
  onRemove: () => void;
}) {
  const def = BLOCK_REGISTRY[block.type];
  const variants = variantsForDocument(block.type, doc);
  const currentVariant = variants.find(v => v.id === block.variant) ?? variants[0];
  const canDup = canDuplicateBlock(doc, block.id);
  const canRem = canRemoveBlock(doc, block.id);

  return (
    <div
      className={se.quickBar}
      role="toolbar"
      aria-label={`Ações rápidas de ${def.label}`}
      onClick={e => e.stopPropagation()}
    >
      <span className={se.quickBarLabel}>
        {def.shortLabel}
        {block.hidden ? " · oculto" : ""}
      </span>

      <button
        type="button"
        className={se.quickBtn}
        disabled={!canMoveBlock(doc, index, index - 1)}
        title="Subir bloco"
        aria-label={`Subir ${def.label}`}
        onClick={onMoveUp}
      >
        <UpIcon />
      </button>

      <button
        type="button"
        className={se.quickBtn}
        disabled={!canMoveBlock(doc, index, index + 1)}
        title="Descer bloco"
        aria-label={`Descer ${def.label}`}
        onClick={onMoveDown}
      >
        <DownIcon />
      </button>

      {variants.length > 1 ? (
        <button
          type="button"
          className={se.quickTextBtn}
          title={`Trocar variação (atual: ${currentVariant?.label ?? block.variant})`}
          aria-label={`Trocar variação de ${def.label}`}
          onClick={onCycleVariant}
        >
          {currentVariant?.label ?? "Variante"}
        </button>
      ) : null}

      <button
        type="button"
        className={se.quickBtn}
        disabled={!canDup}
        title={canDup ? "Duplicar bloco" : "Este bloco aparece apenas uma vez na página"}
        aria-label={`Duplicar ${def.label}`}
        onClick={onDuplicate}
      >
        <CopyIcon />
      </button>

      <button
        type="button"
        className={se.quickBtn}
        title={block.hidden ? "Mostrar na página" : "Ocultar da página"}
        aria-label={block.hidden ? `Mostrar ${def.label}` : `Ocultar ${def.label}`}
        onClick={onToggleHidden}
      >
        {block.hidden ? <EyeIcon /> : <EyeOffIcon />}
      </button>

      <button
        type="button"
        className={`${se.quickBtn} ${se.danger}`}
        disabled={!canRem}
        title={canRem ? "Remover bloco" : "A página precisa manter a capa"}
        aria-label={`Remover ${def.label}`}
        onClick={onRemove}
      >
        <TrashIcon />
      </button>
    </div>
  );
}

export function SiteCanvasInsertTrigger({
  afterBlockId,
  label,
  onInsertAfter,
}: {
  afterBlockId: string;
  label?: string;
  onInsertAfter: (afterBlockId: string) => void;
}) {
  return (
    <div className={se.insertTriggerWrap} onClick={e => e.stopPropagation()}>
      <button
        type="button"
        className={se.insertTriggerBtn}
        onClick={() => onInsertAfter(afterBlockId)}
      >
        <PlusIcon />
        <span>{label ?? "Adicionar bloco aqui"}</span>
      </button>
    </div>
  );
}
