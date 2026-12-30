"use client";

import { PathArtwork } from "@/components/social/FreehandLayer";
import { SketchText } from "@/components/social/SketchArt";
import { ShapeThumb, WarpText } from "@/components/social/CanvasSlideView";
import { FONT_STACK, resolveColor, stripMarks, type CanvasElement } from "@/lib/social/canvas";
import { photoMaskPath, readPhotoMask } from "@/lib/social/photoMask";
import type { SocialPalette } from "@/lib/social/types";

/** Miniatura leve de um elemento pronto do painel "Elementos". */
export function ElementPresetThumb({ el, all, palette, slideBg }: { el: CanvasElement; /** Peça em partes: todas elas. */ all?: CanvasElement[]; palette: SocialPalette; slideBg: string }) {
  const parts = all?.filter(p => p.type === "path");
  if (parts?.length) {
    const x = Math.min(...parts.map(p => p.x)), y = Math.min(...parts.map(p => p.y));
    const w = Math.max(...parts.map(p => p.x + p.w)) - x, h = Math.max(...parts.map(p => p.y + p.h)) - y, s = 46 / Math.max(w, h);
    return (
      <span aria-hidden style={{ width: w * s, height: h * s, display: "block" }}>
        <span style={{ display: "block", position: "relative", width: w, height: h, transform: `scale(${s})`, transformOrigin: "0 0" }}>
          {parts.map(p => (
            <span key={p.id} style={{ position: "absolute", left: p.x - x, top: p.y - y, width: p.w, height: p.h }}><PathArtwork el={p} palette={palette} slideBg={slideBg} /></span>
          ))}
        </span>
      </span>
    );
  }
  // Peça com texto por cima: a miniatura mostra o objeto.
  if (el.type === "image" && el.src.startsWith("/studio-resources/metaforas/")) return <img src={el.src} alt="" width={46} height={46} loading="lazy" style={{ width: 46, height: 46, objectFit: "contain" }} />; // eslint-disable-line @next/next/no-img-element
  if (el.type === "shape") return <ShapeThumb el={el} palette={palette} slideBg={slideBg} size={48} />;
  if (el.type === "image" && readPhotoMask(el.mask)) {
    // Foto dentro de forma: a forma em gradiente, com a moldura do celular quando for o caso.
    const mask = readPhotoMask(el.mask)!;
    const s = 44 / Math.max(el.w, el.h);
    const w = Math.round(el.w * s), h = Math.round(el.h * s);
    const id = `thumb-${mask}`;
    return (
      <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={palette.accent} />
            <stop offset="1" stopColor={palette.primary} />
          </linearGradient>
        </defs>
        {mask === "phone" ? <rect width={w} height={h} rx={w * 0.16} fill={resolveColor(el.borderColor ?? "black", palette)} /> : null}
        {mask === "browser" ? <rect width={w} height={h} rx={w * 0.05} fill={resolveColor(el.borderColor ?? "white", palette)} /> : null}
        <path d={photoMaskPath(mask, w, h, mask === "phone" ? 3 : undefined)} fill={`url(#${id})`} />
      </svg>
    );
  }
  if (el.type === "image") {
    return (
      <svg viewBox="0 0 24 24" width={34} height={34} fill="none" stroke={resolveColor("contrast", palette, slideBg)} strokeWidth={1.6} aria-hidden>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="9" cy="10" r="2" />
        <path d="M3 17l5-5 4 4 3-3 6 6" />
      </svg>
    );
  }
  if (el.type === "path") {
    const s = 44 / Math.max(el.w, el.h);
    return <span aria-hidden style={{ width: el.w * s, height: el.h * s, display: "block" }}><span style={{ display: "block", width: el.w, height: el.h, transform: `scale(${s})`, transformOrigin: "0 0" }}><PathArtwork el={{ ...el, strokeWidth: Math.max(el.strokeWidth, 2.2 / s) }} palette={palette} slideBg={slideBg} /></span></span>;
  }
  if (el.type === "text") {
    const ink = resolveColor(el.color, palette, el.fill ? resolveColor(el.fill, palette, slideBg) : slideBg);
    const bg = el.fill && el.variant !== "plain" ? resolveColor(el.fill, palette, slideBg) : undefined;
    if (el.sketch) {
      const s = 48 / Math.max(el.w, el.h);
      return <span aria-hidden style={{ width: el.w * s, height: el.h * s, display: "block" }}><span style={{ display: "block", width: el.w, height: el.h, transform: `scale(${s})`, transformOrigin: "0 0" }}><SketchText el={{ ...el, sketch: { ...el.sketch, tip: "caneta" } }} text={el.text} color={ink} runColor={c => resolveColor(c, palette, slideBg)} /></span></span>;
    }
    if (el.warp) {
      const s = 46 / Math.max(el.w, el.h);
      return <span aria-hidden style={{ width: el.w * s, height: el.h * s }}><WarpText el={el} text={el.text} color={ink} runColor={c => resolveColor(c, palette, slideBg)} /></span>;
    }
    const sample = stripMarks(el.text).replace(/\s+/g, " ").trim();
    return (
      <span
        aria-hidden
        style={{
          maxWidth: 52,
          overflow: "hidden",
          whiteSpace: "nowrap",
          textOverflow: "clip",
          fontFamily: FONT_STACK[el.font],
          fontWeight: el.weight,
          fontStyle: el.italic ? "italic" : undefined,
          textTransform: el.upper ? "uppercase" : undefined,
          fontSize: sample.length <= 2 ? 26 : 11,
          lineHeight: 1.1,
          color: ink,
          background: bg,
          padding: bg ? "2px 4px" : undefined,
          borderRadius: el.variant === "pill" ? 99 : el.variant === "bubble" ? (el.bubbleSide === "right" ? "8px 8px 2px 8px" : "8px 8px 8px 2px") : 3,
          transform: el.rotation ? `rotate(${Math.max(-8, Math.min(8, el.rotation))}deg)` : undefined,
        }}
      >
        {sample.slice(0, 14)}
      </span>
    );
  }
  return null;
}
