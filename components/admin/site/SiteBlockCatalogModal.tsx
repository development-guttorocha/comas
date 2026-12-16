"use client";

import { useEffect, useRef } from "react";
import {
  BLOCK_CATALOG_ORDER,
  BLOCK_CATEGORY_LABELS,
  BLOCK_REGISTRY,
  canAddBlockType,
  type BlockCategory,
} from "@/lib/site/registry";
import type { SiteBlockType, SiteDocumentV2 } from "@/lib/site/schema";
import { CloseIcon } from "../icons";
import se from "./siteEditor.module.css";

function BlockThumb({ type }: { type: SiteBlockType }) {
  switch (type) {
    case "hero":
      return (
        <svg viewBox="0 0 120 68" className={se.catalogSvg} aria-hidden>
          <rect x="8" y="14" width="54" height="7" rx="2" fill="currentColor" opacity=".82" />
          <rect x="8" y="25" width="46" height="4" rx="1.5" fill="currentColor" opacity=".35" />
          <rect x="8" y="32" width="38" height="4" rx="1.5" fill="currentColor" opacity=".35" />
          <rect x="8" y="42" width="28" height="9" rx="4.5" fill="currentColor" opacity=".82" />
          <rect x="72" y="10" width="40" height="48" rx="4" fill="currentColor" opacity=".16" />
        </svg>
      );
    case "content":
      return (
        <svg viewBox="0 0 120 68" className={se.catalogSvg} aria-hidden>
          <rect x="16" y="12" width="28" height="4" rx="1.5" fill="currentColor" opacity=".4" />
          <rect x="16" y="21" width="84" height="7" rx="2" fill="currentColor" opacity=".8" />
          <rect x="16" y="34" width="88" height="4" rx="1.5" fill="currentColor" opacity=".35" />
          <rect x="16" y="42" width="76" height="4" rx="1.5" fill="currentColor" opacity=".35" />
          <rect x="16" y="51" width="24" height="6" rx="3" fill="currentColor" opacity=".22" />
          <rect x="44" y="51" width="24" height="6" rx="3" fill="currentColor" opacity=".22" />
        </svg>
      );
    case "offers":
      return (
        <svg viewBox="0 0 120 68" className={se.catalogSvg} aria-hidden>
          <rect x="8" y="10" width="40" height="5" rx="1.5" fill="currentColor" opacity=".7" />
          <rect x="8" y="21" width="32" height="38" rx="4" fill="currentColor" opacity=".14" />
          <rect x="44" y="21" width="32" height="38" rx="4" fill="currentColor" opacity=".82" />
          <rect x="80" y="21" width="32" height="38" rx="4" fill="currentColor" opacity=".14" />
        </svg>
      );
    case "gallery":
      return (
        <svg viewBox="0 0 120 68" className={se.catalogSvg} aria-hidden>
          <rect x="8" y="10" width="32" height="5" rx="1.5" fill="currentColor" opacity=".7" />
          <rect x="8" y="21" width="32" height="36" rx="3" fill="currentColor" opacity=".2" />
          <rect x="44" y="21" width="32" height="36" rx="3" fill="currentColor" opacity=".3" />
          <rect x="80" y="21" width="32" height="36" rx="3" fill="currentColor" opacity=".2" />
        </svg>
      );
    case "proof":
      return (
        <svg viewBox="0 0 120 68" className={se.catalogSvg} aria-hidden>
          <rect x="10" y="14" width="46" height="40" rx="4" fill="currentColor" opacity=".14" />
          <rect x="16" y="22" width="34" height="4" rx="1.5" fill="currentColor" opacity=".6" />
          <rect x="16" y="30" width="30" height="4" rx="1.5" fill="currentColor" opacity=".35" />
          <rect x="64" y="14" width="46" height="40" rx="4" fill="currentColor" opacity=".14" />
          <rect x="70" y="22" width="34" height="4" rx="1.5" fill="currentColor" opacity=".6" />
          <rect x="70" y="30" width="30" height="4" rx="1.5" fill="currentColor" opacity=".35" />
        </svg>
      );
    case "faq":
      return (
        <svg viewBox="0 0 120 68" className={se.catalogSvg} aria-hidden>
          <rect x="12" y="12" width="36" height="6" rx="2" fill="currentColor" opacity=".75" />
          <rect x="12" y="25" width="96" height="8" rx="2" fill="currentColor" opacity=".16" />
          <rect x="12" y="37" width="96" height="8" rx="2" fill="currentColor" opacity=".16" />
          <rect x="12" y="49" width="96" height="8" rx="2" fill="currentColor" opacity=".16" />
        </svg>
      );
    case "studio_feed":
      return (
        <svg viewBox="0 0 120 68" className={se.catalogSvg} aria-hidden>
          <rect x="8" y="10" width="44" height="5" rx="1.5" fill="currentColor" opacity=".7" />
          <rect x="8" y="20" width="23" height="32" rx="3" fill="currentColor" opacity=".24" />
          <rect x="35" y="20" width="23" height="32" rx="3" fill="currentColor" opacity=".16" />
          <rect x="62" y="20" width="23" height="32" rx="3" fill="currentColor" opacity=".24" />
          <rect x="89" y="20" width="23" height="32" rx="3" fill="currentColor" opacity=".16" />
        </svg>
      );
    case "contact":
      return (
        <svg viewBox="0 0 120 68" className={se.catalogSvg} aria-hidden>
          <rect x="8" y="12" width="104" height="44" rx="6" fill="currentColor" opacity=".82" />
          <rect x="16" y="22" width="48" height="7" rx="2" fill="#fff" opacity=".9" />
          <rect x="16" y="34" width="36" height="4" rx="1.5" fill="#fff" opacity=".45" />
          <rect x="76" y="30" width="28" height="10" rx="5" fill="#fff" opacity=".92" />
        </svg>
      );
  }
}

const CATEGORIES: BlockCategory[] = ["abertura", "conteudo", "conversao", "prova"];

export default function SiteBlockCatalogModal({
  open,
  doc,
  afterBlockId,
  onSelectType,
  onClose,
}: {
  open: boolean;
  doc: SiteDocumentV2;
  afterBlockId: string | null;
  onSelectType: (type: SiteBlockType, afterBlockId: string | null) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) dialog.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className={se.catalogDialog}
      aria-labelledby="site-block-catalog-title"
      onClose={onClose}
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div>
        <div className={se.dialogHead}>
          <div>
            <h2 id="site-block-catalog-title">Adicionar bloco</h2>
            <p className={se.hint}>Escolha o tipo de bloco para inserir na página.</p>
          </div>
          <button type="button" className={se.iconBtn} aria-label="Fechar catálogo" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>

        <div className={se.catalogGroups}>
          {CATEGORIES.map(category => {
            const items = BLOCK_CATALOG_ORDER.map(type => BLOCK_REGISTRY[type]).filter(
              def => def.category === category,
            );
            if (!items.length) return null;

            return (
              <section key={category} className={se.catalogGroup}>
                <h3 className={se.catalogGroupTitle}>{BLOCK_CATEGORY_LABELS[category]}</h3>
                <div className={se.catalogGrid}>
                  {items.map(def => {
                    const allowed = canAddBlockType(doc, def.type);
                    return (
                      <button
                        key={def.type}
                        type="button"
                        disabled={!allowed}
                        className={se.catalogCard}
                        onClick={() => {
                          onSelectType(def.type, afterBlockId);
                          onClose();
                        }}
                      >
                        <div className={se.catalogThumb}>
                          <BlockThumb type={def.type} />
                        </div>
                        <div className={se.catalogText}>
                          <span className={se.catalogTitleRow}>
                            <strong>{def.label}</strong>
                            {!allowed ? <span className={se.catalogTag}>Já na página</span> : null}
                          </span>
                          <small>{def.description}</small>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </dialog>
  );
}
