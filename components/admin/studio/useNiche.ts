"use client";

import { useMemo, useSyncExternalStore } from "react";
import { nicheById, readNicheKit, type NicheKit } from "@/lib/social/niches";

/**
 * O nicho escolhido para ver os modelos. Fica no navegador e vale para Modelos, Início e Estúdio.
 * `original` mostra os textos com que cada modelo foi escrito. Os nichos criados com IA são guardados
 * junto, para não pedir (nem gastar) de novo.
 */
const KEY = "izibizi:nicho";
export const ORIGINAL = "original";
const LEGACY_HANDLE = "@textoemciclo";

type Stored = { id: string; custom: NicheKit[] };

let cachedRaw: string | null | undefined;
let cached: Stored = { id: "", custom: [] };
const listeners = new Set<() => void>();
const EMPTY: Stored = { id: "", custom: [] };

function read(): Stored {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return cached;
  }
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try {
    const v = JSON.parse(raw ?? "{}") as { id?: unknown; custom?: unknown };
    cached = {
      id: typeof v.id === "string" ? v.id : "",
      custom: (Array.isArray(v.custom) ? v.custom : []).flatMap(k => readNicheKit(k, String((k as { label?: unknown })?.label ?? "")) ?? []),
    };
  } catch {
    cached = EMPTY;
  }
  return cached;
}

function write(next: Stored) {
  cached = next;
  cachedRaw = JSON.stringify(next);
  try {
    window.localStorage.setItem(KEY, cachedRaw);
  } catch {
    // Sem armazenamento (aba privada): vale só até recarregar.
  }
  listeners.forEach(fn => fn());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
}

/** `preferred` é o nicho salvo na marca. Sem escolha: o Texto em Ciclo vê os textos originais (são dele); os outros espaços, um assunto neutro. */
export function useNiche(handle: string, preferred?: string) {
  const stored = useSyncExternalStore(subscribe, read, () => EMPTY);
  const id = stored.id || preferred || (handle === LEGACY_HANDLE ? ORIGINAL : "geral");
  const kit = useMemo(
    () => (id === ORIGINAL ? null : (stored.custom.find(k => k.id === id) ?? nicheById(id) ?? null)),
    [id, stored.custom],
  );
  return {
    id: kit ? kit.id : ORIGINAL,
    kit,
    custom: stored.custom,
    choose: (next: string) => write({ ...read(), id: next }),
    add: (created: NicheKit) => {
      const now = read();
      write({ id: created.id, custom: [created, ...now.custom.filter(k => k.id !== created.id)].slice(0, 12) });
    },
  };
}
