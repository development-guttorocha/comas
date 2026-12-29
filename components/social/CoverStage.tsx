"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { paletteById } from "@/lib/social/canvas";
import type { CoverArt } from "@/lib/social/coverArt";
import CanvasSlideView from "./CanvasSlideView";
import { ensureGlyphs } from "./glyphLoader";
import { ensureWebFaces, facesOf } from "./webFontLoader";

declare global {
  interface Window {
    /** Posta pelo servidor antes de a página carregar. Para desenhar outra na mesma página, ele troca e avisa com o evento `capa`. */
    __cover?: { art: CoverArt; turn: number };
  }
}

const subscribe = (changed: () => void) => {
  window.addEventListener("capa", changed);
  return () => window.removeEventListener("capa", changed);
};

/** Aparece já com as fontes trocadas; as imagens quem espera é o servidor, que vê a rede inteira. */
export default function CoverStage() {
  const cover = useSyncExternalStore(subscribe, () => window.__cover ?? null, () => null);
  const [ready, setReady] = useState<typeof cover>(null);

  useEffect(() => {
    if (!cover) return;
    let current = true;
    const { art } = cover;
    const warped = art.slide.elements.flatMap(el => (el.type === "text" && el.warp ? [ensureGlyphs(el.webFont)] : []));
    void Promise.all([ensureWebFaces(facesOf(art.slide.elements)), ...warped]).then(() => { if (current) setReady(cover); });
    return () => { current = false; };
  }, [cover]);

  if (!cover || ready !== cover) return null;
  const { art, turn } = cover;
  return (
    <div key={turn} data-cover-ready={turn}>
      <CanvasSlideView
        slide={art.slide}
        index={0}
        total={art.total}
        handle={art.theme.handle}
        palette={paletteById(art.paletteId, art.theme)}
        aspect={art.aspect}
        theme={art.theme}
        still
      />
    </div>
  );
}
