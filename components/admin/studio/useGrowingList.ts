"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { scrollParent } from "./SlideThumb";

const STEP = 24;

/**
 * Quantos itens de uma lista longa pôr na página: começa com um bloco e soma outro quando o marcador
 * (`ref`, depois do último item) chega perto. A página fica do tamanho do que foi rolado, não da biblioteca.
 */
export function useGrowingList(total: number): { count: number; ref: RefObject<HTMLDivElement | null> } {
  const ref = useRef<HTMLDivElement>(null);
  const [limit, setLimit] = useState(STEP);
  const more = limit < total;
  useEffect(() => {
    const el = ref.current;
    if (!el || !more) return;
    const io = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setLimit(n => n + STEP);
    }, { root: scrollParent(el), rootMargin: "1600px" });
    io.observe(el);
    return () => io.disconnect();
    // `limit` refaz a observação: se o marcador continua perto depois de um bloco, vem outro.
  }, [more, limit]);
  return { count: Math.min(limit, total), ref };
}
