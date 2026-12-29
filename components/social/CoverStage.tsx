"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { paletteById } from "@/lib/social/canvas";
import type { CoverArt } from "@/lib/social/coverArt";
import CanvasSlideView from "./CanvasSlideView";
import { ensureGlyphs } from "./glyphLoader";
import { ensureWebFaces, facesOf } from "./webFontLoader";

declare global {
  interface Window {
    /** Posta pelo servidor antes de a página carregar. */
    __cover?: CoverArt;
  }
}

const subscribe = () => () => {};

/** Aparece já com as fontes trocadas; as imagens quem espera é o servidor, que vê a rede inteira. */
export default function CoverStage() {
  const art = useSyncExternalStore(subscribe, () => window.__cover ?? null, () => null);
  const [fonts, setFonts] = useState(false);

  useEffect(() => {
    if (!art) return;
    const warped = art.slide.elements.flatMap(el => (el.type === "text" && el.warp ? [ensureGlyphs(el.webFont)] : []));
    void Promise.all([ensureWebFaces(facesOf(art.slide.elements)), ...warped]).then(() => setFonts(true));
  }, [art]);

  if (!art || !fonts) return null;
  return (
    <div data-cover-ready>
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
