"use client";

import { ShapeThumb } from "@/components/social/CanvasSlideView";
import { FONT_STACK, resolveColor, stripMarks, type CanvasElement } from "@/lib/social/canvas";
import type { SocialPalette } from "@/lib/social/types";

/** Miniatura leve de um elemento pronto do painel "Elementos". */
export function ElementPresetThumb({ el, palette, slideBg }: { el: CanvasElement; palette: SocialPalette; slideBg: string }) {
  if (el.type === "shape") return <ShapeThumb el={el} palette={palette} slideBg={slideBg} size={48} />;
  if (el.type === "image") {
    return (
      <svg viewBox="0 0 24 24" width={34} height={34} fill="none" stroke={resolveColor("contrast", palette, slideBg)} strokeWidth={1.6} aria-hidden>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="9" cy="10" r="2" />
        <path d="M3 17l5-5 4 4 3-3 6 6" />
      </svg>
    );
  }
  if (el.type === "text") {
    const ink = resolveColor(el.color, palette, el.fill ? resolveColor(el.fill, palette, slideBg) : slideBg);
    const bg = el.fill && el.variant !== "plain" ? resolveColor(el.fill, palette, slideBg) : undefined;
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
