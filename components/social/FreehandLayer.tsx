"use client";

import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { resolveColor, type CanvasColor, type CanvasPathEl } from "@/lib/social/canvas";
import { cleanStroke, pathElFromStroke, PATH_VIEWBOX, smoothPathD, type StrokePoint } from "@/lib/social/freehand";
import { brushLayers, type BrushTip } from "@/lib/social/brush";
import { curvePoints, hatchStrokes, pathStrokes } from "@/lib/social/pathPoints";
import { tubeLayers } from "@/lib/social/tube";
import { StrokeSheet } from "./SketchArt";
import type { SocialPalette } from "@/lib/social/types";

/** Configuração da caneta enquanto o modo desenho está ativo. */
export type PenMode = { color: CanvasColor; strokeWidth: number; opacity?: number; tip?: BrushTip; shade?: number };

/** Traço com ponta de giz ou pincel, sombra deslocada ou riscado por dentro: desenhado em px da página. */
function BrushedPath({ el, color }: { el: CanvasPathEl; color: string }) {
  const { d, w, h, strokeWidth, tip = "caneta", hatch, closed, sharp } = el;
  const layers = useMemo(() => {
    const lines = pathStrokes(d).map(s => curvePoints(s, w / PATH_VIEWBOX, h / PATH_VIEWBOX, 8, { closed, sharp }));
    const out = lines.flatMap((pts, i) => brushLayers(pts, strokeWidth, tip, i + 1));
    if (hatch) for (const [n, line] of lines.flatMap(pts => hatchStrokes(pts, Math.max(6, hatch))).entries()) out.push(...brushLayers(line, strokeWidth * 0.62, tip, n + 40));
    const by = new Map<number, string>();
    for (const l of out) by.set(l.width, (by.get(l.width) ?? "") + l.d);
    return [...by].map(([width, d]) => ({ width, d }));
  }, [d, w, h, strokeWidth, tip, hatch, closed, sharp]);
  return <StrokeSheet w={w} h={h} paint={[{ color, layers }]} tip={tip} shade={el.shade} reach={strokeWidth * 0.7} />;
}

/** Traço grosso com contorno e ponta fina: pedaços pintados do começo ao fim. */
function TubePath({ el, color, edge, dash }: { el: CanvasPathEl; color: string; edge: string; dash: string }) {
  const { d, w, h, strokeWidth, taper, closed, sharp, butt } = el;
  const edgeWidth = el.edge?.width ?? 0, dashed = Boolean(el.dash);
  const layers = useMemo(
    () => pathStrokes(d).flatMap(s => tubeLayers(curvePoints(s, w / PATH_VIEWBOX, h / PATH_VIEWBOX, 10, { closed, sharp }), { width: strokeWidth, edge: edgeWidth, taper, dash: dashed, loop: closed, butt })),
    [d, w, h, strokeWidth, edgeWidth, taper, dashed, closed, sharp, butt],
  );
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="100%" preserveAspectRatio="none" overflow="visible" aria-hidden style={{ display: "block", overflow: "visible", pointerEvents: "none" }}>
      {layers.map((l, i) => l.kind === "dash"
        ? <path key={i} d={l.d} fill="none" stroke={dash} strokeWidth={l.width} strokeLinecap="round" />
        : <path key={i} d={l.d} fill={l.kind === "edge" ? edge : color} />)}
    </svg>
  );
}

/**
 * Traço à mão livre. O `d` vive num viewBox 0..1000 esticado na caixa do elemento;
 * `vector-effect: non-scaling-stroke` mantém a espessura em px do slide.
 * Com `hitArea`, só o traço (com folga) recebe o clique — o miolo de um círculo não tapa o que está embaixo.
 */
export function PathArtwork({ el, palette, slideBg, hitArea = false }: { el: CanvasPathEl; palette: SocialPalette; slideBg: string; hitArea?: boolean }) {
  const color = resolveColor(el.color, palette, slideBg);
  const rough = el.roughness ?? 0;
  const filterId = rough > 0 ? `rough-${el.id}` : undefined;
  const tube = Boolean(el.edge || el.taper || el.dash);
  const brushed = tube || Boolean(el.shade || el.hatch || (el.tip && el.tip !== "caneta"));
  const fill = el.fill ? resolveColor(el.fill, palette, slideBg) : "none";
  const flip = el.flipX || el.flipY ? `scale(${el.flipX ? -1 : 1}, ${el.flipY ? -1 : 1})` : undefined;
  const svg = (
    <svg
      viewBox={`0 0 ${PATH_VIEWBOX} ${PATH_VIEWBOX}`}
      preserveAspectRatio="none"
      width="100%"
      height="100%"
      overflow="visible"
      aria-hidden
      style={{ display: "block", overflow: "visible", transform: brushed ? undefined : flip, pointerEvents: "none" }}
    >
      {filterId ? (
        <filter id={filterId} filterUnits="userSpaceOnUse" x={-200} y={-200} width={PATH_VIEWBOX + 400} height={PATH_VIEWBOX + 400}>
          <feTurbulence type="fractalNoise" baseFrequency={0.02} numOctaves={2} seed={3} />
          <feDisplacementMap in="SourceGraphic" scale={rough * 4} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      ) : null}
      {brushed ? null : <path
        d={el.d}
        fill={fill}
        stroke={el.strokeWidth ? color : "none"}
        strokeWidth={el.strokeWidth}
        opacity={el.opacity ?? 1}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        filter={filterId ? `url(#${filterId})` : undefined}
      />}
      {hitArea ? (
        <path
          d={el.d}
          fill={el.fill ? "transparent" : "none"}
          stroke="transparent"
          strokeWidth={Math.max(28, el.strokeWidth + 16)}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          style={{ pointerEvents: el.fill ? "all" : "stroke", cursor: "grab" }}
        />
      ) : null}
    </svg>
  );
  if (!brushed) return svg;
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", transform: flip }}>
      <div style={{ position: "absolute", inset: 0, opacity: el.opacity ?? 1 }}>
        {el.fill ? (
          <svg viewBox={`0 0 ${PATH_VIEWBOX} ${PATH_VIEWBOX}`} preserveAspectRatio="none" width="100%" height="100%" overflow="visible" aria-hidden style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}>
            <path d={el.d} fill={fill} />
          </svg>
        ) : null}
        {tube
          ? <TubePath el={el} color={color} edge={el.edge ? resolveColor(el.edge.color, palette, slideBg) : color} dash={el.dash ? resolveColor(el.dash, palette, slideBg) : color} />
          : <BrushedPath el={el} color={color} />}
      </div>
      {svg}
    </div>
  );
}

/**
 * Camada de desenho: cobre o slide inteiro enquanto a caneta está ativa.
 * Arrastar (mouse, caneta ou dedo) desenha com prévia ao vivo; ao soltar, entrega um elemento path.
 */
export function DrawOverlay({
  width,
  height,
  pen,
  palette,
  slideBg,
  onStroke,
}: {
  width: number;
  height: number;
  pen: PenMode;
  palette: SocialPalette;
  slideBg: string;
  onStroke: (el: CanvasPathEl) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const strokeRef = useRef<{ pointerId: number; points: StrokePoint[] } | null>(null);
  const [live, setLive] = useState<StrokePoint[] | null>(null);

  function toSlide(e: { clientX: number; clientY: number }): StrokePoint {
    const rect = ref.current!.getBoundingClientRect();
    const sx = rect.width / width || 1;
    const sy = rect.height / height || 1;
    return { x: (e.clientX - rect.left) / sx, y: (e.clientY - rect.top) / sy };
  }

  function down(e: ReactPointerEvent<HTMLDivElement>) {
    if (strokeRef.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    strokeRef.current = { pointerId: e.pointerId, points: [toSlide(e)] };
    setLive(strokeRef.current.points.slice());
  }

  function move(e: ReactPointerEvent<HTMLDivElement>) {
    const s = strokeRef.current;
    if (!s || s.pointerId !== e.pointerId) return;
    e.preventDefault();
    const events = typeof e.nativeEvent.getCoalescedEvents === "function" ? e.nativeEvent.getCoalescedEvents() : [];
    for (const ev of events.length ? events : [e.nativeEvent]) s.points.push(toSlide(ev));
    setLive(s.points.slice());
  }

  function up(e: ReactPointerEvent<HTMLDivElement>) {
    const s = strokeRef.current;
    if (!s || s.pointerId !== e.pointerId) return;
    strokeRef.current = null;
    setLive(null);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (e.type === "pointercancel") return;
    const el = pathElFromStroke(s.points, pen);
    if (el) onStroke(el);
  }

  const color = resolveColor(pen.color, palette, slideBg);
  return (
    <div
      ref={ref}
      data-draw-overlay=""
      aria-label="Área de desenho: arraste para desenhar"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      style={{ position: "absolute", inset: 0, zIndex: 1500, cursor: "crosshair", touchAction: "none" }}
    >
      {live ? (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0, pointerEvents: "none" }} aria-hidden>
          <path
            d={smoothPathD(live.length > 3 ? cleanStroke(live, 0.8) : live)}
            fill="none"
            stroke={color}
            strokeWidth={pen.strokeWidth}
            strokeOpacity={pen.opacity ?? 1}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : null}
    </div>
  );
}
