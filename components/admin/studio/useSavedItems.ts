"use client";

import { useEffect, useRef, useState } from "react";
import type { ResourceCollectionsState } from "@/lib/social/resourceCollections";
import { api } from "../client";

/** Favoritos e usados há pouco, guardados no espaço. */
export function useSavedItems() {
  const [state, setState] = useState<ResourceCollectionsState>({ favorites: [], recents: [], collections: [] });
  // Antes de ler o que já existe, gravar apagaria os favoritos guardados.
  const current = useRef<ResourceCollectionsState | null>(null);

  useEffect(() => {
    let active = true;
    api<ResourceCollectionsState>("/api/social/collections")
      .then(data => {
        if (!active) return;
        current.current = data;
        setState(data);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  function save(change: (now: ResourceCollectionsState) => Partial<ResourceCollectionsState>) {
    if (!current.current) return;
    const next = { ...current.current, ...change(current.current) };
    current.current = next;
    setState(next);
    void api("/api/social/collections", { method: "PUT", body: next }).catch(() => {});
  }

  return {
    favorites: state.favorites,
    recents: state.recents,
    toggleFavorite: (id: string) =>
      save(now => ({ favorites: now.favorites.includes(id) ? now.favorites.filter(x => x !== id) : [id, ...now.favorites].slice(0, 200) })),
    trackRecent: (id: string) => save(now => ({ recents: [id, ...now.recents.filter(x => x !== id)].slice(0, 24) })),
  };
}
