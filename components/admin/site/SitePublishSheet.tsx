"use client";

import { useEffect, useState } from "react";
import type {
  SitePublishChecklist,
  SitePublishChecklistItem,
} from "@/lib/site/publishReadiness";
import { Button } from "../ui/Button";

type Props = {
  open: boolean;
  checklist: SitePublishChecklist;
  hasPublished: boolean;
  hasDraftDiff: boolean;
  saving: boolean;
  publishedUrl: string | null;
  error?: string;
  onClose: () => void;
  onConfirm: (options: { confirmSamples: boolean }) => Promise<void> | void;
  onEditItem: (item: SitePublishChecklistItem) => void;
  onSwapBrand: () => void;
  onTogglePublishWithoutContact: (next: boolean) => void;
  onCopyLink: () => void;
};

function SheetItem({
  item,
  onEditItem,
}: {
  item: SitePublishChecklistItem;
  onEditItem: (item: SitePublishChecklistItem) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-comas-border bg-comas-surface px-3 py-2.5 text-sm text-comas-ink">
      <span className="min-w-0 flex-1">{item.label}</span>
      {item.actionLabel ? (
        <button
          type="button"
          onClick={() => onEditItem(item)}
          className="inline-flex min-h-11 items-center rounded-[10px] border border-comas-border px-3 text-xs font-semibold text-comas-ink hover:bg-comas-surface-hover"
        >
          {item.actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export default function SitePublishSheet({
  open,
  checklist,
  hasPublished,
  hasDraftDiff,
  saving,
  publishedUrl,
  error,
  onClose,
  onConfirm,
  onEditItem,
  onSwapBrand,
  onTogglePublishWithoutContact,
  onCopyLink,
}: Props) {
  const [confirmSamples, setConfirmSamples] = useState(false);

  useEffect(() => {
    if (open) setConfirmSamples(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const blockingCount = checklist.blocking.length;
  const warningCount = checklist.warnings.length;
  const needsSampleCheck = checklist.sampleCount > 0;
  const publishDisabled =
    saving ||
    blockingCount > 0 ||
    checklist.needsContactChoice ||
    (needsSampleCheck && !confirmSamples);
  const confirmLabel = needsSampleCheck
    ? "Publicar mesmo assim"
    : warningCount > 0
      ? `Publicar com ${warningCount} ${warningCount === 1 ? "aviso" : "avisos"}`
      : hasPublished && hasDraftDiff
        ? "Publicar alterações"
        : "Publicar";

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
        aria-labelledby="site-publish-sheet-title"
        data-site-publish-sheet="true"
        className="flex h-full w-full flex-col overflow-hidden bg-comas-surface shadow-2xl sm:h-auto sm:max-h-[85vh] sm:max-w-[560px] sm:rounded-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-comas-border px-4 py-3">
          <h2 id="site-publish-sheet-title" className="m-0 text-base font-bold text-comas-ink">
            {publishedUrl ? "Página publicada" : "Pronto para publicar?"}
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

        {publishedUrl ? (
          <div className="grid gap-4 overflow-y-auto px-4 py-5">
            <p className="m-0 text-sm text-comas-ink">
              {publishedUrl ? "Sua página está no ar e pode ser visitada agora." : ""}
            </p>
            <code className="block break-all rounded-xl border border-comas-border bg-comas-surface-muted px-3 py-2 text-xs text-comas-ink">
              {publishedUrl}
            </code>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" size="lg" onClick={onCopyLink}>
                Copiar link
              </Button>
              <a
                href={publishedUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center rounded-[10px] border border-comas-border px-3.5 text-xs font-semibold text-comas-ink hover:bg-comas-surface-hover"
              >
                Ver site
              </a>
              <Button variant="secondary" size="lg" onClick={onClose}>
                Continuar editando
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid gap-5 overflow-y-auto px-4 py-4">
            {blockingCount > 0 ? (
              <section className="grid gap-2" aria-labelledby="site-publish-blocking-title">
                <h3 id="site-publish-blocking-title" className="m-0 text-xs font-bold tracking-wide text-comas-ink uppercase">
                  Para publicar
                </h3>
                <ul className="m-0 grid list-none gap-2 p-0">
                  {checklist.blocking.map(item => (
                    <li key={item.id}>
                      <SheetItem item={item} onEditItem={onEditItem} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {warningCount > 0 ? (
              <section className="grid gap-2" aria-labelledby="site-publish-warnings-title">
                <h3 id="site-publish-warnings-title" className="m-0 text-xs font-bold tracking-wide text-comas-ink uppercase">
                  Vale revisar
                </h3>
                <ul className="m-0 grid list-none gap-2 p-0">
                  {checklist.warnings.map(item => (
                    <li key={item.id} className="grid gap-2">
                      <SheetItem item={item} onEditItem={onEditItem} />
                      {item.id === "samples" ? (
                        <button
                          type="button"
                          onClick={onSwapBrand}
                          className="inline-flex min-h-11 items-center justify-center rounded-[10px] border border-comas-border px-3 text-xs font-semibold text-comas-ink hover:bg-comas-surface-hover"
                        >
                          Trocar pela minha marca
                        </button>
                      ) : null}
                      {item.id === "samples" ? (
                        <label className="flex min-h-11 items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950">
                          <input
                            type="checkbox"
                            checked={confirmSamples}
                            onChange={event => setConfirmSamples(event.target.checked)}
                            className="h-4 w-4"
                          />
                          Sei que ainda há textos de exemplo nesta página
                        </label>
                      ) : null}
                      {item.id === "contact" ? (
                        <div className="grid gap-1.5">
                          {checklist.validEmail ? (
                            <p className="m-0 px-1 text-xs text-comas-ink-muted">
                              Sem WhatsApp, o e-mail {checklist.validEmail} vira o contato de fallback.
                            </p>
                          ) : null}
                          <label className="flex min-h-11 items-center gap-2 rounded-xl border border-comas-border bg-comas-surface px-3 py-2 text-xs font-medium text-comas-ink">
                            <input
                              type="checkbox"
                              checked={checklist.publishWithoutContact}
                              onChange={event => onTogglePublishWithoutContact(event.target.checked)}
                              className="h-4 w-4"
                            />
                            Publicar sem botões de contato
                          </label>
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {/* Com a opção marcada o aviso de contato some; o controle fica para poder desfazer. */}
            {checklist.publishWithoutContact ? (
              <label className="flex min-h-11 items-center gap-2 rounded-xl border border-comas-border bg-comas-surface px-3 py-2 text-xs font-medium text-comas-ink">
                <input
                  type="checkbox"
                  checked
                  onChange={event => onTogglePublishWithoutContact(event.target.checked)}
                  className="h-4 w-4"
                />
                Publicar sem botões de contato
              </label>
            ) : null}

            {blockingCount === 0 && warningCount === 0 ? (
              <p className="m-0 text-sm text-comas-ink">
                Tudo pronto: sua página não tem pendências para publicar.
              </p>
            ) : null}
          </div>
        )}

        {!publishedUrl && error ? (
          <p role="alert" className="m-0 border-t border-comas-danger/30 bg-comas-danger-soft px-4 py-2 text-sm font-medium text-comas-danger">
            {error}
          </p>
        ) : null}

        {!publishedUrl ? (
          <div className="mt-auto flex flex-wrap items-center justify-end gap-2 border-t border-comas-border bg-comas-surface px-4 py-3">
            <Button variant="secondary" size="lg" onClick={onClose} disabled={saving}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              size="lg"
              disabled={publishDisabled}
              aria-busy={saving || undefined}
              onClick={() => void onConfirm({ confirmSamples })}
            >
              {saving ? "Publicando…" : confirmLabel}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
