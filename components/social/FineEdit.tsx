"use client";

import { useMemo, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import type { CanvasElement, CanvasPathEl, CanvasTextEl } from "@/lib/social/canvas";
import { sketchText } from "@/lib/social/sketch";
import { pathStrokes, refitPath, strokesD } from "@/lib/social/pathPoints";
import { PATH_VIEWBOX, type StrokePoint } from "@/lib/social/freehand";

/** Ajuste fino na arte: letras de um texto desenhado ou pontos de um traço. */
export type FineEdit = { id: string; pick: string | null };
type Props<T> = { el: T; scale: number; pick: string | null; onPick: (pick: string | null) => void; onChange: (patch: Partial<CanvasElement>, history: boolean) => void };

type GripProps = {
  scale: number; rotation: number; label: string; pressed?: boolean; style: CSSProperties;
  onStart: () => void; onMove: (dx: number, dy: number, first: boolean) => void; onEnd?: () => void;
};
/** Alça que se arrasta: devolve o movimento na escala da página e sem o giro do elemento. */
function Grip({ scale, rotation, label, pressed, style, onStart, onMove, onEnd }: GripProps) {
  const at = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const down = (e: ReactPointerEvent) => {
    if (e.button) return;
    e.stopPropagation(); e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    at.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    onStart();
  };
  const move = (e: ReactPointerEvent) => {
    const s = at.current;
    if (!s || s.id !== e.pointerId) return;
    e.stopPropagation();
    if (!s.moved && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 3) return;
    const x = (e.clientX - s.x) / (scale || 1), y = (e.clientY - s.y) / (scale || 1), a = (-(rotation || 0) * Math.PI) / 180;
    const first = !s.moved;
    s.moved = true;
    onMove(x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), first);
  };
  const up = (e: ReactPointerEvent) => { const s = at.current; at.current = null; if (s?.moved) { e.stopPropagation(); onEnd?.(); } };
  return <div role="button" aria-label={label} aria-pressed={pressed} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { at.current = null; }} style={style} />;
}
const frame = (el: CanvasElement) => ({ position: "absolute", left: el.x, top: el.y, width: el.w, height: el.h, transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined, zIndex: 1400, touchAction: "none" }) as const;

/** Uma caixa por letra: toque para escolher, arraste para mover. */
export function LetterOverlay({ el, scale, pick, onPick, onChange }: Props<CanvasTextEl>) {
  const sketch = el.sketch!;
  const letters = useMemo(() => sketchText(el.text, el.w, el.h, sketch, { upper: Boolean(el.upper), align: el.align }).letters, [el.text, el.w, el.h, sketch, el.upper, el.align]);
  const base = useRef({ dx: 0, dy: 0, unit: 1 });
  const rotation = el.rotation ?? 0;
  const line = 1.5 / (scale || 1);
  return (
    <div style={frame(el)} data-fine="letras">
      {letters.map(l => {
        const key = String(l.at), on = pick === key, pad = l.unit * 0.06;
        return (
          <Grip
            key={key} scale={scale} rotation={rotation} label={`Letra ${l.ch}`} pressed={on}
            onStart={() => { onPick(key); base.current = { dx: sketch.letters?.[key]?.dx ?? 0, dy: sketch.letters?.[key]?.dy ?? 0, unit: l.unit }; }}
            onMove={(dx, dy, first) => {
              const b = base.current;
              onChange({ sketch: { ...sketch, letters: { ...sketch.letters, [key]: { ...sketch.letters?.[key], dx: Math.round(b.dx + (dx / b.unit) * 100), dy: Math.round(b.dy + (dy / b.unit) * 100) } } } }, first);
            }}
            style={{
              position: "absolute", left: l.box.x - pad, top: l.box.y - pad, width: Math.max(l.box.w, l.unit * 0.18) + pad * 2, height: l.box.h + pad * 2, boxSizing: "border-box",
              border: on ? `${line * 2}px solid #190701` : `${line}px dashed rgb(25 7 1 / 55%)`, outline: `${line}px solid rgb(255 255 255 / ${on ? 1 : 0.55})`,
              borderRadius: 6 / (scale || 1), background: on ? "rgb(255 255 255 / 18%)" : "transparent", cursor: "grab", touchAction: "none",
            }}
          />
        );
      })}
    </div>
  );
}

const near = (p: StrokePoint, q: StrokePoint, kx: number, ky: number) => Math.hypot((p.x - q.x) * kx, (p.y - q.y) * ky);

/** Uma bolinha por ponto do traço. Arrastar muda a curva; o + no meio de dois pontos cria outro. */
export function PointOverlay({ el, scale, pick, onPick, onChange }: Props<CanvasPathEl>) {
  const strokes = useMemo(() => pathStrokes(el.d), [el.d]);
  const base = useRef<{ strokes: StrokePoint[][]; s: number; i: number } | null>(null);
  const last = useRef<StrokePoint[][] | null>(null);
  const rotation = el.rotation ?? 0;
  const kx = el.w / PATH_VIEWBOX, ky = el.h / PATH_VIEWBOX, u = 1 / (scale || 1);
  const fx = (x: number) => (el.flipX ? PATH_VIEWBOX - x : x) * kx, fy = (y: number) => (el.flipY ? PATH_VIEWBOX - y : y) * ky;
  const move = (dx: number, dy: number, first: boolean) => {
    const b = base.current;
    if (!b) return;
    const from = b.strokes[b.s]![b.i]!;
    const next = b.strokes.map((s, si) => (si !== b.s ? s : s.map((p, i) => (i === b.i ? { x: from.x + (el.flipX ? -dx : dx) / kx, y: from.y + (el.flipY ? -dy : dy) / ky } : p))));
    last.current = next;
    onChange({ d: strokesD(next, el) }, first);
  };
  // A caixa só se ajusta ao soltar: assim a régua do arrasto não muda no meio.
  const end = () => { if (last.current) onChange(refitPath(el, last.current), false); last.current = null; };
  const dot = (x: number, y: number, size: number) => ({ position: "absolute", left: x - (size * u) / 2, top: y - (size * u) / 2, width: size * u, height: size * u, borderRadius: 999, boxSizing: "border-box", touchAction: "none" }) as const;
  return (
    <div style={{ ...frame(el), pointerEvents: "none" }} data-fine="pontos">
      {strokes.flatMap((s, si) => s.slice(1).flatMap((q, k) => {
        const p = s[k]!, i = k + 1;
        if (near(p, q, kx, ky) < 46 * u) return [];
        const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
        const added = strokes.map((x, n) => (n === si ? [...x.slice(0, i), mid, ...x.slice(i)] : x));
        return [<Grip key={`m${si}-${i}`} scale={scale} rotation={rotation} label="Criar ponto" onStart={() => { base.current = { strokes: added, s: si, i }; onPick(`${si}-${i}`); }} onMove={move} onEnd={end} style={{ ...dot(fx(mid.x), fy(mid.y), 13), background: "rgb(255 255 255 / 75%)", border: `${1.5 * u}px dashed #190701`, cursor: "copy", pointerEvents: "auto" }} />];
      }))}
      {strokes.flatMap((s, si) => s.map((p, i) => {
        const key = `${si}-${i}`, on = pick === key;
        return (
          <Grip
            key={key} scale={scale} rotation={rotation} label="Ponto do traço" pressed={on}
            onStart={() => { base.current = { strokes, s: si, i }; onPick(key); }} onMove={move} onEnd={end}
            style={{ ...dot(fx(p.x), fy(p.y), on ? 22 : 17), background: on ? "#D6006C" : "#190701", border: `${3 * u}px solid #FFFFFF`, cursor: "grab", pointerEvents: "auto", boxShadow: "0 2px 8px rgb(0 0 0 / 30%)" }}
          />
        );
      }))}
    </div>
  );
}
