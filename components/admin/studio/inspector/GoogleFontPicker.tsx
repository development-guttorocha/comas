"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ensureWebFontPreview, previewFamily } from "@/components/social/webFontLoader";
import {
  FALLBACK_WEB_FONTS,
  WEB_FONT_CATEGORIES,
  searchWebFonts,
  type WebFontCategory,
  type WebFontEntry,
} from "@/lib/social/webFonts";
import st from "../studioEditor.module.css";

let catalogPromise: Promise<WebFontEntry[]> | null = null;

export function loadCatalog(): Promise<WebFontEntry[]> {
  if (!catalogPromise) {
    catalogPromise = fetch("/api/social/fonts", { cache: "force-cache" })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { fonts?: WebFontEntry[] }) => (d.fonts?.length ? d.fonts : FALLBACK_WEB_FONTS))
      .catch(() => {
        catalogPromise = null;
        return FALLBACK_WEB_FONTS;
      });
  }
  return catalogPromise;
}

/** Um nome de fonte desenhado nela mesma; baixa a prévia só quando aparece na lista. */
function FontOption({ font, selected, onPick }: { font: WebFontEntry; selected: boolean; onPick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    let alive = true;
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      io.disconnect();
      ensureWebFontPreview(font.family).then(() => alive && setReady(true));
    });
    io.observe(node);
    return () => {
      alive = false;
      io.disconnect();
    };
  }, [font.family]);
  return (
    <button
      ref={ref}
      type="button"
      role="option"
      aria-selected={selected}
      onClick={onPick}
      style={{
        display: "block",
        width: "100%",
        // A lista rola: sem altura fixa e sem encolher, o nome some cortado pela metade.
        flexShrink: 0,
        minHeight: 42,
        boxSizing: "border-box",
        textAlign: "left",
        padding: "8px 10px",
        border: 0,
        borderRadius: 8,
        background: selected ? "var(--panel-hover, #eef0f7)" : "transparent",
        cursor: "pointer",
        fontSize: 19,
        lineHeight: 1.25,
        color: "var(--ink, #120E1A)",
        fontFamily: ready ? `'${previewFamily(font.family)}', system-ui, sans-serif` : "system-ui, sans-serif",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
      }}
    >
      {font.family}
    </button>
  );
}

/**
 * Seletor de fontes do Google Fonts no painel do texto: busca por nome, filtra por categoria
 * e aplica a família escolhida. `onPick(null)` volta para a fonte da casa.
 */
export function GoogleFontPicker({ value, onPick }: { value?: string; onPick: (font: WebFontEntry | null) => void }) {
  const [open, setOpen] = useState(false);
  const [catalog, setCatalog] = useState<WebFontEntry[] | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<WebFontCategory | "all">("all");
  const listId = useId();

  useEffect(() => {
    if (!open || catalog) return;
    let alive = true;
    loadCatalog().then(list => alive && setCatalog(list));
    return () => {
      alive = false;
    };
  }, [open, catalog]);

  const results = useMemo(() => (catalog ? searchWebFonts(catalog, query, category, 60) : []), [catalog, query, category]);

  return (
    <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
      <div className={st.pillGrid}>
        <button
          type="button"
          className={st.softChip}
          aria-expanded={open}
          aria-controls={listId}
          aria-pressed={Boolean(value)}
          onClick={() => setOpen(o => !o)}
        >
          {value ? `Google Fonts: ${value}` : "Mais fontes (Google Fonts)"}
        </button>
        {value ? (
          <button type="button" className={st.softChip} onClick={() => onPick(null)}>
            Tirar fonte do Google
          </button>
        ) : null}
      </div>
      {open ? (
        <div id={listId} style={{ display: "grid", gap: 8, padding: 10, border: "1px solid #e2e5f1", borderRadius: 12 }}>
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Buscar fonte (ex.: Playfair, Bebas, Lobster)"
            aria-label="Buscar fonte no Google Fonts"
            autoFocus
            style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #d6d9e6", font: "inherit", fontSize: 14 }}
          />
          <div className={st.pillGrid} role="group" aria-label="Categoria">
            {WEB_FONT_CATEGORIES.map(c => (
              <button
                key={c.id}
                type="button"
                className={st.softChip}
                aria-pressed={category === c.id}
                onClick={() => setCategory(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div role="listbox" aria-label="Fontes do Google Fonts" style={{ maxHeight: 280, overflowY: "auto", display: "flex", flexDirection: "column", gap: 2 }}>
            {!catalog ? (
              <p className={st.railHint}>Carregando fontes…</p>
            ) : results.length ? (
              results.map(f => (
                <FontOption key={f.family} font={f} selected={value === f.family} onPick={() => onPick(f)} />
              ))
            ) : (
              <p className={st.railHint}>Nenhuma fonte com esse nome.</p>
            )}
          </div>
          {catalog ? (
            <p className={st.railHint} style={{ fontSize: 12 }}>
              {catalog.length} fontes. A escolhida fica salva no post e sai igual no PNG.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
