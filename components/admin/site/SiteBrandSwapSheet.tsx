"use client";
/* eslint-disable @next/next/no-img-element -- admin image thumbnails. */

import Link from "next/link";
import { useEffect } from "react";
import type { BrandSwapExample, BrandSwapPlan } from "@/lib/site/brandSwap";
import { Button } from "../ui/Button";

type Props = {
  open: boolean;
  plan: BrandSwapPlan;
  useBrandColors: boolean;
  /** Aviso depois de uma remoção feita daqui, com opção de desfazer. */
  removedNotice: string;
  onToggleBrandColors: (next: boolean) => void;
  onClose: () => void;
  onApply: () => void;
  onEditExample: (example: BrandSwapExample) => void;
  onRemoveExamples: (blockIds: string[]) => void;
  onUndoRemove: () => void;
};

const rowButton =
  "inline-flex min-h-11 items-center rounded-[10px] border border-comas-border px-3 text-xs font-semibold text-comas-ink hover:bg-comas-surface-hover";
const sectionTitle = "m-0 text-xs font-bold tracking-wide text-comas-ink uppercase";

export default function SiteBrandSwapSheet({
  open,
  plan,
  useBrandColors,
  removedNotice,
  onToggleBrandColors,
  onClose,
  onApply,
  onEditExample,
  onRemoveExamples,
  onUndoRemove,
}: Props) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const { brandName, changes, changedBlockCount, canSwapColors, preserved, examples } = plan;
  const bulkIds = examples.filter(example => example.bulkRemovable).map(example => example.blockId);
  const applyLabel =
    changedBlockCount > 0
      ? `Aplicar marca em ${changedBlockCount} ${changedBlockCount === 1 ? "bloco" : "blocos"}`
      : "Aplicar marca";

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="site-brand-swap-title"
        data-site-brand-swap-sheet="true"
        className="flex h-full w-full flex-col overflow-hidden bg-comas-surface shadow-2xl sm:h-auto sm:max-h-[85vh] sm:max-w-[560px] sm:rounded-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-comas-border px-4 py-3">
          <h2 id="site-brand-swap-title" className="m-0 text-base font-bold text-comas-ink">
            Trocar marca e exemplos
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-comas-ink-muted hover:bg-comas-surface-hover hover:text-comas-ink"
          >
            ✕
          </button>
        </div>

        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-5 overflow-y-auto px-4 py-4">
          <section className="grid min-w-0 gap-2" aria-labelledby="site-brand-swap-brand-title">
            <h3 id="site-brand-swap-brand-title" className={sectionTitle}>
              Sua marca em todos os blocos
            </h3>
            {!brandName ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-950">
                <span className="min-w-0 flex-1">
                  Falta o nome da sua marca. Sem ele, nada é trocado automaticamente.
                </span>
                <Link href="/admin/marca" className={rowButton}>
                  Configurar em Identidade
                </Link>
              </div>
            ) : null}
            {brandName && changes.length === 0 && !canSwapColors ? (
              <p className="m-0 text-sm text-comas-ink-muted">
                Não há texto do modelo com marca de demonstração para trocar.
              </p>
            ) : null}
            {canSwapColors ? (
              <label className="flex min-h-11 items-center gap-2 rounded-xl border border-comas-border px-3 py-2 text-sm text-comas-ink">
                <input
                  type="checkbox"
                  checked={useBrandColors}
                  onChange={event => onToggleBrandColors(event.target.checked)}
                  className="h-4 w-4"
                />
                Usar as cores da minha marca
              </label>
            ) : null}
            {changes.length > 0 ? (
              <ul className="m-0 grid min-w-0 list-none gap-2 p-0">
                {changes.map(change => (
                  <li key={change.key} className="min-w-0 rounded-xl border border-comas-border px-3 py-2 text-sm break-words">
                    <span className="block text-xs text-comas-ink-muted">{change.label}</span>
                    <span className="text-comas-ink-muted line-through">{change.before}</span>
                    <span aria-hidden> → </span>
                    <span className="sr-only"> passa a ser </span>
                    <strong className="text-comas-ink">{change.after || "vazio"}</strong>
                  </li>
                ))}
              </ul>
            ) : null}
            {preserved.length > 0 ? (
              <details className="min-w-0 rounded-xl border border-comas-border px-3 text-sm">
                <summary className="min-h-11 cursor-pointer py-3 font-medium text-comas-ink">
                  {preserved.length}{" "}
                  {preserved.length === 1 ? "campo personalizado preservado" : "campos personalizados preservados"}
                </summary>
                <ul className="m-0 grid min-w-0 list-none gap-1.5 p-0 pb-3">
                  {preserved.map(entry => (
                    <li key={entry.key} className="min-w-0 break-words">
                      <span className="block text-xs text-comas-ink-muted">{entry.label}</span>
                      <span className="line-clamp-2 text-comas-ink">{entry.value}</span>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </section>

          <section className="grid min-w-0 gap-2" aria-labelledby="site-brand-swap-examples-title">
            <h3 id="site-brand-swap-examples-title" className={sectionTitle}>
              Textos de exemplo ({examples.length})
            </h3>
            {removedNotice ? (
              <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-comas-border bg-comas-surface-muted px-3 py-2 text-sm text-comas-ink">
                <span>{removedNotice}</span>
                <button type="button" className={rowButton} onClick={onUndoRemove}>
                  Desfazer
                </button>
              </div>
            ) : null}
            {examples.length === 0 ? (
              <p className="m-0 text-sm text-comas-ink-muted">Nenhum bloco com texto de exemplo.</p>
            ) : (
              <ul className="m-0 grid min-w-0 list-none gap-2 p-0">
                {examples.map(example => (
                  <li key={example.blockId} className="grid min-w-0 gap-2 rounded-xl border border-comas-border px-3 py-2.5">
                    <div className="flex min-w-0 items-start gap-3">
                      {example.imageUrl ? (
                        <img src={example.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                      ) : null}
                      <div className="min-w-0 flex-1 text-sm break-words text-comas-ink">
                        <strong className="block">{example.label}</strong>
                        <span className="text-comas-ink-muted">“{example.snippet}”</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className={rowButton} onClick={() => onEditExample(example)}>
                        Editar neste bloco
                      </button>
                      {example.removable ? (
                        <button type="button" className={rowButton} onClick={() => onRemoveExamples([example.blockId])}>
                          Remover bloco
                        </button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {bulkIds.length > 1 ? (
              <div className="grid gap-1">
                <button type="button" className={`${rowButton} justify-center`} onClick={() => onRemoveExamples(bulkIds)}>
                  Remover todos os exemplos
                </button>
                <p className="m-0 text-xs text-comas-ink-muted">A capa e o contato ficam. Dá para desfazer.</p>
              </div>
            ) : null}
          </section>
        </div>

        <div className="mt-auto grid gap-2 border-t border-comas-border bg-comas-surface px-4 py-3">
          <p className="m-0 text-xs text-comas-ink-muted">Muda só o rascunho. Nada é publicado.</p>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="secondary" size="lg" onClick={onClose}>
              Fechar
            </Button>
            <Button variant="primary" size="lg" disabled={changes.length === 0} onClick={onApply}>
              {applyLabel}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
