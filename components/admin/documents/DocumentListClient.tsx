"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { DocumentSummary } from "@/lib/documents/model";
import { SearchIcon, StarIcon } from "../icons";
import { TrashDocumentButton } from "./DocumentActions";
import admin from "../admin.module.css";
import styles from "./documents.module.css";

const PIN_KEY = "comas.documents.pinned.v1";
const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "America/Sao_Paulo" });

function readPinned(): string[] {
  try {
    const raw = window.localStorage.getItem(PIN_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export default function DocumentListClient({ documents, page }: { documents: DocumentSummary[]; page: number }) {
  const [query, setQuery] = useState("");
  const [onlyPinned, setOnlyPinned] = useState(false);
  const [pinned, setPinned] = useState<string[]>([]);

  useEffect(() => {
    setPinned(readPinned());
  }, []);

  function togglePin(id: string) {
    setPinned(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [id, ...prev];
      try {
        window.localStorage.setItem(PIN_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  }

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = documents.filter(doc => {
      if (onlyPinned && !pinned.includes(doc.id)) return false;
      if (q && !doc.title.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...filtered].sort((a, b) => {
      const ap = pinned.includes(a.id) ? 1 : 0;
      const bp = pinned.includes(b.id) ? 1 : 0;
      if (ap !== bp) return bp - ap;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [documents, query, onlyPinned, pinned]);

  if (!documents.length) {
    return (
      <div className={styles.paper}>
        <p className={styles.empty}>{page === 1 ? "Seus documentos aparecerão aqui." : "Esta página está vazia."}</p>
      </div>
    );
  }

  return (
    <>
      <div className={admin.toolbar} style={{ gap: 8 }}>
        <label className={admin.search} style={{ flex: "1 1 220px", maxWidth: 360 }}>
          <SearchIcon />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Buscar documento por título…"
            aria-label="Buscar documento"
          />
        </label>
        <button
          type="button"
          className={`${admin.button} ${admin.small}`}
          aria-pressed={onlyPinned}
          onClick={() => setOnlyPinned(v => !v)}
        >
          <StarIcon filled={onlyPinned} />
          Fixados ({documents.filter(d => pinned.includes(d.id)).length})
        </button>
      </div>

      <div className={styles.paper}>
        {visible.length === 0 ? (
          <p className={styles.empty}>Nenhum documento encontrado com este filtro.</p>
        ) : (
          <ul className={styles.list}>
            {visible.map(doc => {
              const isPinned = pinned.includes(doc.id);
              return (
                <li key={doc.id}>
                  <div className={styles.documentRow}>
                    <button
                      type="button"
                      className={`${admin.button} ${admin.ghost} ${admin.small} ${admin.iconButton}`}
                      aria-label={isPinned ? `Desafixar ${doc.title}` : `Fixar ${doc.title} no topo`}
                      title={isPinned ? "Desafixar" : "Fixar no topo"}
                      onClick={() => togglePin(doc.id)}
                      style={{ marginLeft: 8, color: isPinned ? "#190701" : undefined }}
                    >
                      <StarIcon filled={isPinned} />
                    </button>
                    <Link href={`/admin/documentos/${doc.id}`} prefetch={false} className={styles.row}>
                      <span>{doc.title}</span>
                      <time dateTime={doc.updatedAt}>{dateFormat.format(new Date(doc.updatedAt))}</time>
                    </Link>
                    <TrashDocumentButton id={doc.id} title={doc.title} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
