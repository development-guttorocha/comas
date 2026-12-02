"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { ArrowLeftIcon } from "../icons";

export type StudioDockItem = {
  id: string;
  label: string;
  icon: ReactNode;
  active?: boolean;
  onClick: () => void;
  ariaControls?: string;
  ariaLabel?: string;
};

type StudioTopBarProps = {
  backHref: string;
  backLabel: string;
  title: string;
  onTitleChange?: (value: string) => void;
  titlePlaceholder?: string;
  saving?: boolean;
  dirty?: boolean;
  saveError?: string;
  onRetrySave?: () => void;
  unavailable?: boolean;
  actions?: ReactNode;
};

/** Minimalist 4-zone studio top bar shared across Post and Video studios. */
export function StudioTopBar({
  backHref,
  backLabel,
  title,
  onTitleChange,
  titlePlaceholder = "Sem título",
  saving,
  dirty,
  saveError,
  onRetrySave,
  unavailable,
  actions,
}: StudioTopBarProps) {
  return (
    <header className="flex min-h-[54px] items-center justify-between gap-2.5 bg-comas-bg px-3 py-2 md:gap-3.5 md:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-2 md:gap-3">
        <Link
          href={backHref}
          aria-label={`Voltar para ${backLabel}`}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] border border-comas-border bg-comas-surface px-3 text-[13px] font-medium text-comas-ink-soft transition-colors hover:border-comas-border-strong hover:bg-comas-surface-hover hover:text-comas-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-comas-ink"
        >
          <span className="inline-flex h-[18px] w-[18px] rotate-180 items-center justify-center">
            <ArrowLeftIcon />
          </span>
          <span className="hidden sm:inline">{backLabel}</span>
        </Link>

        {onTitleChange ? (
          <input
            className="min-w-0 w-full max-w-[360px] rounded-lg border border-transparent bg-transparent px-2 py-1 text-[15px] font-semibold tracking-tight text-comas-ink-soft transition-colors outline-none hover:bg-comas-surface/75 hover:text-comas-ink focus:border-comas-ink focus:bg-comas-surface focus:text-comas-ink"
            value={title}
            onChange={e => onTitleChange(e.target.value)}
            placeholder={titlePlaceholder}
            aria-label="Nome do projeto"
          />
        ) : (
          <strong className="truncate text-[15px] font-semibold tracking-tight text-comas-ink">
            {title || titlePlaceholder}
          </strong>
        )}

        {saveError && !unavailable ? (
          <button
            type="button"
            onClick={onRetrySave}
            title={saveError}
            className="shrink-0 cursor-pointer rounded-full border border-comas-danger bg-comas-danger-soft px-2.5 py-1 text-xs font-semibold text-comas-danger transition-opacity hover:opacity-90"
          >
            Falha ao salvar · Tentar
          </button>
        ) : (
          <span className="shrink-0 whitespace-nowrap text-xs text-comas-ink-muted" role="status">
            {unavailable ? "Indisponível" : saving ? "Salvando…" : dirty ? "A salvar" : "✓ Salvo"}
          </span>
        )}
      </div>

      {actions ? (
        <div className="relative flex shrink-0 items-center gap-1.5 md:gap-2">
          {actions}
        </div>
      ) : null}
    </header>
  );
}

/** Shared Left-on-Desktop / Floating-Bottom-on-Mobile Dock for Studio tools. */
export function StudioDock({
  items,
  ariaLabel,
  className,
}: {
  items: StudioDockItem[];
  ariaLabel: string;
  className?: string;
}) {
  return (
    <nav
      aria-label={ariaLabel}
      className={cn(
        "flex items-center gap-1 rounded-2xl border border-comas-border bg-comas-surface/95 p-1.5 shadow-comas-float backdrop-blur-md",
        "min-[781px]:flex-col min-[781px]:items-stretch min-[781px]:bg-comas-surface min-[781px]:p-1.5 min-[781px]:shadow-comas-sm min-[781px]:backdrop-blur-none",
        className,
      )}
    >
      {items.map(item => (
        <button
          key={item.id}
          type="button"
          aria-controls={item.ariaControls}
          aria-expanded={item.ariaControls ? Boolean(item.active) : undefined}
          aria-pressed={!item.ariaControls && item.active !== undefined ? item.active : undefined}
          aria-label={item.ariaLabel ?? item.label}
          onClick={item.onClick}
          className={cn(
            "flex min-h-[44px] min-w-[52px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-medium transition-colors",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-comas-ink",
            "min-[781px]:min-h-[52px] min-[781px]:min-w-[58px]",
            item.active
              ? "bg-comas-ink text-comas-surface shadow-comas-sm"
              : "text-comas-ink-soft hover:bg-comas-surface-hover hover:text-comas-ink",
          )}
        >
          <span className="inline-flex h-[18px] w-[18px] items-center justify-center [&>svg]:h-[18px] [&>svg]:w-[18px]">
            {item.icon}
          </span>
          <span className="leading-none">{item.label}</span>
        </button>
      ))}
    </nav>
  );
}
