"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { GENERAL_NICHE, NICHES, type NicheKit } from "@/lib/social/niches";
import { api } from "../client";
import styles from "../admin.module.css";
import p from "./nichePicker.module.css";
import { ORIGINAL, type useNiche } from "./useNiche";

const QUICK_NICHE_IDS = [
  "geral",
  "creator",
  "estetica",
  "nutricao",
  "psicologia",
  "arquitetura",
  "confeitaria",
  "cursos",
] as const;

const ORIGINAL_LABEL = "Textos originais dos modelos";

type OptionItem = {
  id: string;
  label: string;
  group?: string;
};

/**
 * Escolha do nicho: troca textos, objetos, fontes e cores de todos os modelos.
 * Não usa `<select>` nativo para evitar troca silenciosa ao rolar a página.
 */
export default function NichePicker({
  niche,
  onError,
  variant = "compact",
  selectedId,
  onSelect,
}: {
  niche: ReturnType<typeof useNiche>;
  onError: (err: unknown) => void;
  variant?: "compact" | "chips";
  selectedId?: string;
  onSelect?: (id: string) => void;
}) {
  const activeId = selectedId ?? niche.id;
  const pick = onSelect ?? niche.choose;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const [asking, setAsking] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const labelId = useId();

  const allOptions = useMemo<OptionItem[]>(() => [
    { id: GENERAL_NICHE.id, label: GENERAL_NICHE.label },
    ...NICHES.map(n => ({ id: n.id, label: n.label })),
    ...niche.custom.map(n => ({ id: n.id, label: n.label, group: "Criados por você" })),
    { id: ORIGINAL, label: ORIGINAL_LABEL },
  ], [niche.custom]);

  const activeLabel = useMemo(() => {
    if (asking) return "Outro nicho com IA…";
    return allOptions.find(opt => opt.id === activeId)?.label ?? GENERAL_NICHE.label;
  }, [activeId, allOptions, asking]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allOptions;
    return allOptions.filter(opt => opt.label.toLowerCase().includes(q) || opt.id.toLowerCase().includes(q));
  }, [allOptions, query]);

  const quickChips = useMemo(() => {
    const base = QUICK_NICHE_IDS
      .map(id => allOptions.find(opt => opt.id === id))
      .filter((item): item is OptionItem => Boolean(item));
    if (!asking && activeId && !base.some(item => item.id === activeId)) {
      const current = allOptions.find(item => item.id === activeId);
      if (current) base.push(current);
    }
    return base;
  }, [activeId, allOptions, asking]);

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setQuery("");
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function chooseOption(id: string, returnFocus = true) {
    setAsking(false);
    setOpen(false);
    setQuery("");
    pick(id);
    if (returnFocus) triggerRef.current?.focus();
  }

  function startCustom() {
    setAsking(true);
    setOpen(false);
    setQuery("");
  }

  async function create() {
    const wanted = name.trim();
    if (wanted.length < 3 || busy) return;
    setBusy(true);
    try {
      const { niche: kit } = await api<{ niche: NicheKit }>("/api/social/generate", {
        method: "POST",
        body: { kind: "niche_kit", idea: wanted },
      });
      niche.add(kit);
      onSelect?.(kit.id);
      setAsking(false);
      setName("");
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  }

  function handleSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlight(i => Math.min(i + 1, filtered.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlight(i => Math.max(i - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (highlight < filtered.length && filtered[highlight]) {
        chooseOption(filtered[highlight]!.id);
      } else {
        startCustom();
      }
    }
  }

  return (
    <div ref={rootRef} className={p.picker} data-variant={variant}>
      <span id={labelId} className={variant === "chips" ? styles.label : p.compactLabel}>
        Nicho
      </span>

      {variant === "chips" ? (
        <div className={p.chips} role="group" aria-labelledby={labelId}>
          {quickChips.map(chip => {
            const pressed = !asking && activeId === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                className={p.chip}
                aria-pressed={pressed}
                disabled={busy}
                onClick={() => {
                  setAsking(false);
                  pick(chip.id);
                }}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className={p.control}>
        <button
          ref={triggerRef}
          type="button"
          className={p.trigger}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-labelledby={`${labelId} ${listId}-value`}
          disabled={busy}
          onClick={() => {
            setOpen(prev => {
              const next = !prev;
              if (next) {
                setQuery("");
                const idx = allOptions.findIndex(opt => opt.id === activeId);
                setHighlight(idx >= 0 ? idx : 0);
              }
              return next;
            });
          }}
        >
          <span id={`${listId}-value`} className={p.triggerText}>
            {variant === "chips" ? `Todos os nichos · ${activeLabel}` : activeLabel}
          </span>
          <span className={p.chevron} aria-hidden="true">▾</span>
        </button>

        {open ? (
          <div className={p.popover}>
            <input
              ref={searchRef}
              type="search"
              className={p.search}
              aria-label="Buscar nicho"
              placeholder="Buscar nicho…"
              value={query}
              onChange={event => {
                setQuery(event.target.value);
                setHighlight(0);
              }}
              onKeyDown={handleSearchKeyDown}
            />
            <ul id={listId} role="listbox" aria-label="Lista de nichos" className={p.list}>
              {filtered.map((opt, idx) => {
                const selected = !asking && opt.id === activeId;
                return (
                  <li key={opt.id} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      className={p.option}
                      data-active={idx === highlight || undefined}
                      data-selected={selected || undefined}
                      onMouseEnter={() => setHighlight(idx)}
                      onClick={event => chooseOption(opt.id, event.detail === 0)}
                    >
                      <span>{opt.label}</span>
                      {opt.group ? <small className={p.group}>{opt.group}</small> : null}
                      {selected ? <span className={p.check} aria-hidden="true">✓</span> : null}
                    </button>
                  </li>
                );
              })}
              {!filtered.length ? (
                <li className={p.empty}>Nenhum nicho encontrado para “{query.trim()}”.</li>
              ) : null}
              <li role="option" aria-selected={asking}>
                <button
                  type="button"
                  className={p.option}
                  data-custom
                  data-active={highlight === filtered.length || undefined}
                  onMouseEnter={() => setHighlight(filtered.length)}
                  onClick={startCustom}
                >
                  <span>Outro nicho com IA…</span>
                </button>
              </li>
            </ul>
          </div>
        ) : null}
      </div>

      {asking ? (
        <div className={p.other}>
          <input
            aria-label="Qual é o nicho?"
            value={name}
            maxLength={60}
            autoFocus
            disabled={busy}
            placeholder="Ex.: fotógrafa de casamentos"
            onChange={event => setName(event.target.value)}
            onKeyDown={event => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              void create();
            }}
          />
          <button
            type="button"
            className={`${styles.button} ${styles.primary} ${p.createBtn}`}
            disabled={busy || name.trim().length < 3}
            onClick={() => void create()}
          >
            {busy ? "Escrevendo…" : "Criar com IA"}
          </button>
          <button
            type="button"
            className={`${styles.button} ${styles.ghost} ${p.createBtn}`}
            disabled={busy}
            onClick={() => {
              setAsking(false);
              setName("");
            }}
          >
            Cancelar
          </button>
        </div>
      ) : null}
    </div>
  );
}
