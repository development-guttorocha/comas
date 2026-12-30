"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { scrollParent } from "./SlideThumb";

const STEP = 24;

export type GrowingListOptions = {
  /** Quantos itens montar na abertura. */
  initial?: number;
  /** Quantos itens somar a cada aproximação do fim. */
  step?: number;
  /** Distância antes do marcador para antecipar o próximo bloco. */
  rootMargin?: string;
  /** Mínimo imediato (ex.: âncora `#pacote-...` mais abaixo na página). */
  minCount?: number;
};

/**
 * Quantos itens de uma lista longa pôr na página: começa com um bloco e soma outro quando o marcador
 * (`ref`, depois do último item) chega perto. A página fica do tamanho do que foi rolado, não da biblioteca.
 */
export function useGrowingList(
  total: number,
  { initial = STEP, step = STEP, rootMargin = "1600px", minCount = 0 }: GrowingListOptions = {},
): { count: number; ref: RefObject<HTMLDivElement | null> } {
  const ref = useRef<HTMLDivElement>(null);
  const [limit, setLimit] = useState(initial);
  const effective = Math.max(limit, minCount);
  const more = effective < total;
  useEffect(() => {
    const el = ref.current;
    if (!el || !more) return;
    const io = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setLimit(n => Math.max(n, minCount) + step);
      }
    }, { root: scrollParent(el), rootMargin });
    io.observe(el);
    return () => io.disconnect();
    // `effective` refaz a observação: se o marcador continua perto depois de um bloco, vem outro.
  }, [more, effective, minCount, step, rootMargin]);
  return { count: Math.min(effective, total), ref };
}
