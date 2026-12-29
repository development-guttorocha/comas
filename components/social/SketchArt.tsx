"use client";

import { useMemo, type CSSProperties } from "react";
import { stripMarks, type CanvasColor, type CanvasTextEl } from "@/lib/social/canvas";
import type { BrushLayer, BrushTip } from "@/lib/social/brush";
import { chalkMaskUrl } from "@/lib/social/grainPng";
import { paintSketch, sketchText } from "@/lib/social/sketch";

/** Folga em volta da caixa para a máscara de giz não cortar letra nem traço que sai dela. */
const ROOM = 160;

/** O grão do giz fura o traço. É máscara de CSS com PNG: filtro de SVG não sai na exportação. */
export function chalkStyle(tip: BrushTip | undefined): CSSProperties {
  if (tip !== "giz") return {};
  const image = chalkMaskUrl();
  return { maskImage: image, WebkitMaskImage: image, maskSize: "200px 200px", WebkitMaskSize: "200px 200px" };
}

/** Traços prontos numa caixa de `w` × `h` px, com a sombra de cor deslocada por baixo. */
export function StrokeSheet({ w, h, paint, tip, shade = 0, reach, label }: { w: number; h: number; paint: Array<{ color: string; layers: BrushLayer[] }>; tip?: BrushTip; shade?: number; /** Distância da sombra, em px. */ reach: number; label?: string }) {
  const sheet = paint.map((p, i) => (
    <g key={i} stroke={p.color}>{p.layers.map(l => <path key={l.width} d={l.d} strokeWidth={l.width} />)}</g>
  ));
  return (
    <div role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} style={{ position: "absolute", inset: -ROOM, pointerEvents: "none", ...chalkStyle(tip) }}>
      <svg viewBox={`${-ROOM} ${-ROOM} ${w + ROOM * 2} ${h + ROOM * 2}`} width="100%" height="100%" preserveAspectRatio="none" fill="none" strokeLinecap="round" strokeLinejoin="round" style={{ display: "block", overflow: "visible" }}>
        {shade > 0 ? <g opacity={(shade / 100) * 0.62} transform={`translate(${reach.toFixed(1)} ${(reach * 0.8).toFixed(1)})`}>{sheet}</g> : null}
        {sheet}
      </svg>
    </div>
  );
}

/** Texto desenhado à mão: continua sendo texto, mas sai em traços. */
export function SketchText({ el, text, color, runColor }: { el: CanvasTextEl; text: string; color: string; runColor: (c: CanvasColor) => string }) {
  const { w, h, sketch, upper, align } = el;
  const made = useMemo(() => {
    if (!sketch) return null;
    const s = sketchText(text, w, h, sketch, { upper: Boolean(upper), align });
    const widest = s.strokes.reduce((a, x) => Math.max(a, x.width), 0);
    return { paint: paintSketch(s, sketch.tip), widest };
  }, [text, w, h, sketch, upper, align]);
  if (!sketch || !made) return null;
  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <StrokeSheet
        w={w} h={h} tip={sketch.tip} shade={sketch.shade} reach={made.widest * 0.62} label={stripMarks(text)}
        paint={made.paint.map(p => ({ color: p.color ? runColor(p.color as CanvasColor) : color, layers: p.layers }))}
      />
    </div>
  );
}
