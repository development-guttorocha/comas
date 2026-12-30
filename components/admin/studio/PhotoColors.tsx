"use client";

import { useEffect, useState } from "react";
import type { CanvasSlide } from "@/lib/social/canvas";
import { photoColorOf, photoColors, photoPaletteId, tonalPalette } from "@/lib/social/photoPalette";
import st from "./studioEditor.module.css";

/** A foto que manda na página: a de conteúdo; sem ela, a maior. */
function mainPhoto(slide: CanvasSlide): string | undefined {
  const photos = slide.elements.flatMap(el => (el.type === "image" && el.src ? [el] : [])), area = (el: { w: number; h: number }) => el.w * el.h;
  return photos.sort((a, b) => Number(b.role === "image") - Number(a.role === "image") || area(b) - area(a))[0]?.src;
}

async function readColors(src: string): Promise<string[]> {
  const img = new Image();
  if (/^https?:\/\//i.test(src)) img.crossOrigin = "anonymous";
  img.src = src;
  await img.decode();
  const k = 72 / Math.max(img.naturalWidth, img.naturalHeight, 1), w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h }), ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  ctx.drawImage(img, 0, 0, w, h);
  return photoColors(ctx.getImageData(0, 0, w, h).data);
}

/** Paletas de um tom só tiradas da foto da página aberta. */
export function PhotoColors({ slide, paletteId, onPick }: { slide: CanvasSlide; paletteId: string; onPick: (paletteId: string) => void }) {
  const src = mainPhoto(slide);
  const [found, setFound] = useState<{ src: string; colors: string[] } | null>(null);
  useEffect(() => {
    if (!src) return;
    let alive = true;
    readColors(src).catch(() => []).then(colors => { if (alive) setFound({ src, colors }); });
    return () => { alive = false; };
  }, [src]);

  const current = photoColorOf(paletteId), read = found && found.src === src ? found.colors : null;
  const colors = [...new Set([...(read ?? []), ...(current ? [current] : [])])];
  return (
    <div>
      <span className={st.sectionLabel}>Cores da foto</span>
      {!src && !current ? <p style={{ fontSize: 12.5, margin: "6px 0 0", opacity: 0.7 }}>Ponha uma foto nesta página para tirar as cores dela.</p> : null}
      {src && !read ? <p style={{ fontSize: 12.5, margin: "6px 0 0", opacity: 0.7 }}>Lendo a foto…</p> : null}
      {src && read && !read.length ? <p style={{ fontSize: 12.5, margin: "6px 0 0", opacity: 0.7 }}>Não deu para ler as cores desta foto.</p> : null}
      <div className={st.paletteList}>
        {colors.map((hex, i) => {
          const p = tonalPalette(hex), id = photoPaletteId(hex);
          return (
            <button key={id} type="button" className={st.paletteCard} aria-pressed={paletteId === id} onClick={() => onPick(id)}>
              <span style={{ fontSize: 13, fontWeight: 600, color: "#190701" }}>{read?.includes(hex) ? `Tom ${i + 1} da foto` : "Tom escolhido antes"}</span>
              <span className={st.swatches}>
                {[p.background, p.accent, p.primary].map((c, k) => <i key={k} className={st.swatchDot} style={{ background: c }} />)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
