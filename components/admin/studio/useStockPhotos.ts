"use client";

import { useRef, useState } from "react";
import type { StockPhoto, StockProvider, StockSearchResult } from "@/lib/social/stockPhotos";
import { api } from "../client";

/** Busca no banco gratuito de fotos. A escolhida vai para a biblioteca do espaço; a do Unsplash fica no endereço original (`linked`). */
export function useStockPhotos(onInsert?: (url: string, label: string, linked?: boolean) => void) {
  const [loading, setLoading] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState<StockSearchResult | null>(null);
  const requestRef = useRef(0);

  async function search(term: string, provider: StockProvider | "all" = "all") {
    const q = term.trim();
    if (!q) return;
    const request = ++requestRef.current;
    setLoading(true);
    setError("");
    try {
      const data = await api<StockSearchResult>(`/api/social/stock?q=${encodeURIComponent(q)}&provider=${encodeURIComponent(provider)}`);
      if (request === requestRef.current) setResult(data);
    } catch (err) {
      if (request === requestRef.current) setError(err instanceof Error ? err.message : "Não foi possível consultar o banco gratuito agora.");
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }

  async function pick(photo: StockPhoto) {
    if (importingId) return;
    setImportingId(photo.id);
    setError("");
    try {
      const saved = await api<{ url: string; linked?: boolean }>("/api/social/stock", { method: "POST", body: { url: photo.fullUrl, title: photo.title, downloadLocation: photo.downloadLocation } });
      onInsert?.(saved.url, photo.title, saved.linked);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível importar essa foto. Tente outra.");
    } finally {
      setImportingId(null);
    }
  }

  /** Esquece o resultado anterior (a busca mudou). */
  function reset() {
    requestRef.current += 1;
    setResult(null);
    setError("");
    setLoading(false);
  }

  return { loading, importingId, error, result, search, pick, reset };
}
