/* eslint-disable @next/next/no-img-element -- rendered directly into PNG via modern-screenshot; next/image breaks DOM capture. */
import type { CSSProperties, ReactNode } from "react";
import { cropFromText } from "@/lib/mediaCrop";
import { resolveColor, type CanvasImageEl, type CanvasShadow } from "@/lib/social/canvas";
import { cropLayout, readFocus } from "@/lib/social/imageFrame";
import type { SocialPalette } from "@/lib/social/types";

/**
 * Foto do canvas: recorte sem deformar, zoom e posição dentro da moldura, contorno, sombra,
 * escurecimento e tratamentos (preto e branco, duas cores). Tudo em CSS que o modern-screenshot
 * captura na exportação (sem filtros SVG por `url(#id)`).
 */

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const abs: CSSProperties = { position: "absolute", inset: 0 };

/** Foto que pode ter partes transparentes: fundo removido, PNG ou encaixada inteira na moldura. */
export function imageMayBeTransparent(el: CanvasImageEl): boolean {
  return Boolean(el.backgroundOriginalSrc) || el.fit === "contain" || /\.png(?:[?#]|$)/i.test(el.src) || /^data:image\/(png|webp)/i.test(el.src);
}

function boxShadowCss(shadow: CanvasShadow | undefined): string | undefined {
  if (shadow === "hard") return "8px 8px 0px #120E1A";
  if (shadow === "soft") return "0 22px 48px rgba(18, 14, 26, 0.13), 0 4px 12px rgba(18, 14, 26, 0.06)";
  if (shadow === "note") return "0 20px 38px rgba(18, 14, 26, 0.22), 0 3px 8px rgba(18, 14, 26, 0.1)";
  return undefined;
}

/** A mesma sombra, mas seguindo o contorno dos pixels (foto recortada). */
function dropShadowCss(shadow: CanvasShadow | undefined): string | undefined {
  if (shadow === "hard") return "drop-shadow(8px 8px 0px #120E1A)";
  if (shadow === "soft") return "drop-shadow(0px 18px 20px rgba(18, 14, 26, 0.2)) drop-shadow(0px 4px 5px rgba(18, 14, 26, 0.1))";
  if (shadow === "note") return "drop-shadow(0px 18px 16px rgba(18, 14, 26, 0.28)) drop-shadow(0px 3px 4px rgba(18, 14, 26, 0.14))";
  return undefined;
}

function overlayCss(overlay: number): string {
  const top = overlay * 0.65;
  const bottom = Math.min(Math.max(0.75, overlay), overlay * 1.45);
  return `linear-gradient(180deg, rgba(14,12,24,${top.toFixed(2)}) 0%, rgba(14,12,24,${bottom.toFixed(2)}) 100%)`;
}

const cssUrl = (src: string) => `url("${src.replace(/["\\\n]/g, c => encodeURIComponent(c))}")`;

export function CanvasImageArt({ el, palette }: { el: CanvasImageEl; palette: SocialPalette }) {
  const bw = Math.max(0, el.borderWidth ?? 0);
  const crop = el.crop ? cropFromText(el.crop) : undefined;
  const focus = readFocus(el);
  const fit = el.fit === "contain" ? "contain" : "cover";
  const transparent = imageMayBeTransparent(el);
  const duo = el.tone === "duo";
  const overlay = clamp(el.overlay ?? 0, 0, 0.9);
  // Em foto com transparência, a cor do duotone e o escurecimento só valem onde há pixels.
  const masked = transparent && (duo || overlay > 0);
  const isRemote = /^https?:\/\//i.test(el.src);

  const imgStyle: CSSProperties = { display: "block", maxWidth: "none", width: "100%", height: "100%" };
  if (el.tone === "bw") imgStyle.filter = "grayscale(1) contrast(1.35) brightness(1.04)";
  if (duo) {
    imgStyle.filter = "grayscale(1) contrast(1.25) brightness(1.06)";
    imgStyle.mixBlendMode = "multiply";
  }

  const position = `${(focus.fx * 100).toFixed(2)}% ${(focus.fy * 100).toFixed(2)}%`;
  if (!crop) {
    imgStyle.objectFit = fit;
    imgStyle.objectPosition = position;
  }
  const mediaStyle: CSSProperties = { position: "absolute", isolation: "isolate" };
  if (masked) {
    mediaStyle.WebkitMaskImage = cssUrl(el.src);
    mediaStyle.WebkitMaskRepeat = "no-repeat";
    mediaStyle.WebkitMaskSize = crop ? "100% 100%" : fit;
    mediaStyle.WebkitMaskPosition = crop ? "0% 0%" : position;
  }

  let media: ReactNode;
  const layers = (
    <>
      {duo ? <div style={{ ...abs, background: resolveColor(el.duoLight ?? "accent", palette) }} /> : null}
      <img src={el.src} alt="" draggable={false} crossOrigin={isRemote ? "anonymous" : undefined} style={imgStyle} />
      {duo ? <div style={{ ...abs, background: resolveColor(el.duoDark ?? "primary", palette), mixBlendMode: "lighten", pointerEvents: "none" }} /> : null}
      {masked && overlay > 0 ? <div style={{ ...abs, background: overlayCss(overlay), pointerEvents: "none" }} /> : null}
    </>
  );

  if (crop) {
    const { region, image } = cropLayout({ w: el.w - bw * 2, h: el.h - bw * 2 }, crop, focus, fit);
    media = (
      <div style={{ position: "absolute", left: region.left, top: region.top, width: region.width, height: region.height, overflow: "hidden" }}>
        <div style={{ ...mediaStyle, left: image.left, top: image.top, width: image.width, height: image.height }}>{layers}</div>
      </div>
    );
  } else {
    media = (
      <div
        style={{
          ...mediaStyle,
          inset: 0,
          transform: focus.zoom > 1 ? `scale(${focus.zoom.toFixed(3)})` : undefined,
          transformOrigin: position,
        }}
      >
        {layers}
      </div>
    );
  }

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        position: "relative",
        opacity: el.opacity !== undefined && el.opacity < 1 ? clamp(el.opacity, 0, 1) : undefined,
        filter: transparent && !bw ? dropShadowCss(el.shadow) : undefined,
      }}
    >
      <div
        style={{
          ...abs,
          overflow: "hidden",
          boxSizing: "border-box",
          borderRadius: el.radius ?? 0,
          border: bw ? `${bw}px solid ${resolveColor(el.borderColor ?? "white", palette)}` : undefined,
          background: bw ? resolveColor(el.borderColor ?? "white", palette) : undefined,
          boxShadow: transparent && !bw ? undefined : boxShadowCss(el.shadow),
        }}
      >
        {media}
        {overlay > 0 && !masked ? <div style={{ ...abs, background: overlayCss(overlay), pointerEvents: "none" }} /> : null}
      </div>
    </div>
  );
}
