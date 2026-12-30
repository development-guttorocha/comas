"use client";

import { edgeCss, wavyBox, wavyOval } from "@/lib/social/edges";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type PointerEvent as ReactPointerEvent } from "react";
import {
  CANVAS_MARGIN,
  CANVAS_SIZE,
  clampToMargin,
  contrastRatio,
  fillPlaceholders,
  FONT_STACK,
  FONT_WEIGHTS,
  parseMarks,
  renderFont,
  photoIsDarkAt,
  resolveColor,
  stripMarks,
  type CanvasColor,
  type CanvasElement,
  type CanvasIconEl,
  type CanvasImageEl,
  type CanvasPathEl,
  type CanvasShadow,
  type CanvasShapeEl,
  type CanvasSlide,
  type CanvasTextEl,
} from "@/lib/social/canvas";
import { CONTOUR_THICK, isMesaShape, readEcho, type CanvasEcho, SHAPE_STROKE_WIDTH, variantCharFactor } from "@/lib/social/canvas";
import { nicheObjectById, type NicheObject } from "@/lib/social/nicheObjects";
import { CanvasImageArt, MaskedPhotoPlaceholder } from "./CanvasImageArt";
import { hasObjectPhoto, ObjectCutout, studioWall } from "./EnsaioShapes";
import { hasExactWidths, lineMetrics, measuredWidth } from "@/lib/social/fontMetrics";
import { staggerEm } from "@/lib/social/looseLines";
import { altVoice, mixedWidth, mixRuns, SWASH_TUCK, wordsIn, type TextMix } from "@/lib/social/textMix";
import { logoTone, signatureOf } from "@/lib/social/brandLook";
import { InkPhoto } from "./InkShapes";
import { MesaShapeArt, ObjectSticker } from "./MesaShapes";
import { textureCss } from "@/lib/social/textureCss";
import { copyMaskUrl, wornMaskUrl } from "@/lib/social/grainPng";
import { beadSrc } from "@/lib/social/letterBeads";
import { nearestWeight, webFontStack, webFontWeights } from "@/lib/social/webFonts";
import { warpPlate, warpText, type WarpPath } from "@/lib/social/warp";
import { PRICE_GAP, PRICE_SCALE, priceEm, priceLift, splitPrice, type PriceParts } from "@/lib/social/price";
import { LetterOverlay, PointOverlay, type FineEdit } from "./FineEdit";
import { SketchText } from "./SketchArt";
import { useGlyphs } from "./glyphLoader";
import { useWebFonts } from "./webFontLoader";
import { DrawOverlay, PathArtwork, type PenMode } from "./FreehandLayer";
import type { StudioAspect } from "@/lib/social/studioTypes";
import { isFrontCutout } from "@/lib/social/photoTrace";
import { horizonOf, walk } from "@/lib/social/perspective";
import { isPassiveDecor as isPassiveDecorEl, moveSelectedElements, scaleSelectedElements, selectedBounds, type SelectionBounds } from "@/lib/social/multiSelection";
import { SNAP_SCREEN_PX, snapGuides, snapMove, snapResize, snapTargets, STORY_SAFE, type SnapGuide, type SnapTargets } from "@/lib/social/snapping";
import type { SocialPalette, SocialTheme } from "@/lib/social/types";
import { PATH_VIEWBOX } from "@/lib/social/freehand";
import { curvePoints, followPath, insidePath, pathStrokes } from "@/lib/social/pathPoints";

type HandleKind = "move" | "rotate" | "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

const HANDLES: Array<{ id: Exclude<HandleKind, "move" | "rotate">; left: string; top: string; cursor: string }> = [
  { id: "nw", left: "0%", top: "0%", cursor: "nwse-resize" },
  { id: "n", left: "50%", top: "0%", cursor: "ns-resize" },
  { id: "ne", left: "100%", top: "0%", cursor: "nesw-resize" },
  { id: "e", left: "100%", top: "50%", cursor: "ew-resize" },
  { id: "se", left: "100%", top: "100%", cursor: "nwse-resize" },
  { id: "s", left: "50%", top: "100%", cursor: "ns-resize" },
  { id: "sw", left: "0%", top: "100%", cursor: "nesw-resize" },
  { id: "w", left: "0%", top: "50%", cursor: "ew-resize" },
];

function shadowCss(shadow: CanvasShadow | undefined, fallback?: string): string | undefined {
  if (shadow === "none") return undefined;
  if (shadow === "hard") return "8px 8px 0px #120E1A";
  if (shadow === "soft") return "0 22px 48px rgba(18, 14, 26, 0.13), 0 4px 12px rgba(18, 14, 26, 0.06)";
  if (shadow === "note") return "0 20px 38px rgba(18, 14, 26, 0.22), 0 3px 8px rgba(18, 14, 26, 0.1)";
  return fallback;
}

let ruler: CanvasRenderingContext2D | null | undefined;
/** Largura exata, em corpos, de uma fonte fora da tabela (as da marca); null antes de ela carregar. */
function liveWidth(el: CanvasTextEl, text: string): number | null {
  if (!el.webFont || typeof document === "undefined") return null;
  if (ruler === undefined) ruler = document.createElement("canvas").getContext("2d");
  const font = `${el.italic ? "italic " : ""}${nearestWeight(webFontWeights(el.webFontStyles), el.weight || 400)} 100px '${el.webFont}'`;
  if (!ruler || !document.fonts.check(font)) return null;
  ruler.font = font;
  return ruler.measureText(text).width / 100 + text.length * (el.letterSpacing ?? 0);
}

/** Linhas soltas: cada uma com o seu recuo e, se quiser, um fio embaixo. */
function LooseLines({ el, text, draw }: { el: CanvasTextEl; text: string; draw: (line: string) => ReactNode }) {
  const side = el.align === "right" ? "marginRight" : "marginLeft";
  return (
    <span style={{ display: "flex", flexDirection: "column", alignItems: el.align === "center" ? "center" : el.align === "right" ? "flex-end" : "flex-start", width: "100%" }}>
      {text.split("\n").filter(l => l.trim()).map((l, i) => (
        <span key={i} style={{ position: "relative", whiteSpace: "nowrap", [side]: el.stagger ? `${(el.align === "center" ? staggerEm(el.stagger, i) - 0.5 * (el.stagger / 100) : staggerEm(el.stagger, i)).toFixed(3)}em` : undefined }}>
          {draw(l.trim())}
          {el.lineRule ? <span aria-hidden style={{ position: "absolute", left: "-0.04em", right: "-0.04em", bottom: "0.02em", height: `${(el.lineRule / 100).toFixed(3)}em`, background: "currentColor" }} /> : null}
        </span>
      ))}
    </span>
  );
}

/** Maior corpo em que o texto, quebrado pela largura real das palavras, cabe na caixa. */
function wrappedSize(el: CanvasTextEl, plain: string): number {
  const em = (t: string) => measuredWidth(el.webFont, el.weight, Boolean(el.italic), t, el.letterSpacing ?? 0) ?? liveWidth(el, t) ?? t.length * 0.6;
  const words = (el.upper ? plain.toUpperCase() : plain).split(/\s+/).filter(Boolean).map(em), gap = em(" "), lh = el.lineHeight ?? 1.2;
  for (let size = el.size; size > 12; size -= 1) {
    const room = (el.w * 0.99) / size;
    if (words.some(w => w > room)) continue;
    let lines = 1, cur = 0;
    for (const w of words) {
      const next = cur ? cur + gap + w : w;
      if (next > room) { lines++; cur = w; } else cur = next;
    }
    if (lines * size * lh <= el.h * 1.02) return size;
  }
  return 12;
}

/** Largura, em corpos, da linha mais comprida que a pessoa escreveu. */
function widestRow(el: CanvasTextEl, plain: string): number {
  const rows = (el.upper ? plain.toUpperCase() : plain).split("\n").map(r => measuredWidth(el.webFont, el.weight, Boolean(el.italic), r, el.letterSpacing ?? 0) ?? liveWidth(el, r));
  return Math.max(...rows.map((r, i) => (r ?? 0) + staggerEm(el.stagger, i)));
}
/** O corpo escolhido só cabe se a linha quebrar (ver `wrappedSize`). */
const mustWrap = (el: CanvasTextEl, rawText: string, size: number) => el.measured === "lines" && widestRow(el, stripMarks(rawText).trim()) * size > el.w * 1.04;

/** Gently shrinks font size when text grows longer than its box, avoiding clipping or overlap. */
function autoFitFontSize(el: CanvasTextEl, rawText: string): number {
  const plain = stripMarks(rawText).trim();
  if (!plain) return el.size;
  // Etiqueta por linha: a mais comprida cabe na caixa, com a folga do papel e o recuo.
  if (el.variant === "tags") {
    const rows = plain.split("\n").filter(l => l.trim());
    const em = Math.max(...rows.map(r => { const t = el.upper ? r.trim().toUpperCase() : r.trim(); return measuredWidth(el.webFont, el.weight, Boolean(el.italic), t, el.letterSpacing ?? 0) ?? liveWidth(el, t) ?? t.length * 0.6; }));
    return Math.max(16, Math.min(el.size, Math.floor(el.w / (em + (rows.length > 1 ? 0.8 : 0.46))), Math.floor(el.h / (rows.length * 1.25))));
  }
  // Linha medida na fonte real: só encolhe quando o texto passa da caixa, e nunca por estimativa.
  if (el.measured === "lines") {
    const em = widestRow(el, plain);
    const whole = em > 0 ? Math.max(12, Math.min(el.size, Math.floor((el.w * 1.02) / em))) : el.size;
    // Texto novo, bem mais comprido que o do modelo: quebra em mais linhas em vez de virar uma linha miúda.
    return whole < el.size * 0.8 && !el.stagger && !el.lineRule ? Math.max(whole, wrappedSize(el, plain)) : whole;
  }
  if (el.measured) {
    const shown = el.upper ? plain.toUpperCase() : plain;
    const em = el.mix || el.swash ? mixedWidth(el, plain) : (hasExactWidths(el.webFont, el.weight, Boolean(el.italic)) ? null : liveWidth(el, shown)) ?? measuredWidth(el.webFont, el.weight, Boolean(el.italic), shown, el.letterSpacing ?? 0);
    if (em && !plain.includes("\n")) return Math.max(16, Math.min(el.size, Math.floor((el.w * 1.02) / em)));
  }
  const padX =
    el.variant === "note" ? 80 : el.variant === "card" ? 72 : el.variant === "bubble" ? 80 : el.variant === "tarja" || el.variant === "marker" ? 60 : el.variant === "pill" ? 56 : el.variant === "label" ? 44 : el.variant === "highlight" ? 26 : 8;
  const padY =
    el.variant === "note" ? 76 : el.variant === "card" ? 56 : el.variant === "bubble" ? 48 : el.variant === "tarja" ? 38 : el.variant === "marker" ? 42 : el.variant === "pill" ? 24 : el.variant === "label" ? 24 : el.variant === "highlight" ? 12 : 6;
  const baseFactor =
    el.font === "display" ? 0.68 : el.font === "hand" ? 0.48 : el.font === "serif" ? 0.56 : el.font === "condensed" ? 0.44 : el.font === "mono" ? 0.64 : 0.55;
  const charFactor = variantCharFactor(el.variant, Math.max(0.2, (el.upper ? baseFactor + 0.06 : baseFactor) + (el.letterSpacing ?? 0)));
  // Folga escolhida pela pessoa, no lugar da padrão da caixa.
  const own = el.variant === "card" && el.boxPad !== undefined ? 2 * el.boxPad + 8 : undefined;
  const listIndent = el.list ? el.size * 1.15 : 0;
  const availW = Math.max(100, el.w - (own ?? padX) - listIndent);
  const availH = Math.max(32, el.h - (own ?? padY));
  const lh = el.lineHeight ?? 1.2;

  let size = el.size;
  const minSize = Math.max(16, Math.round(el.size * 0.38));
  while (size > minSize) {
    const maxChars = Math.max(4, Math.floor(availW / (size * charFactor)));
    const paragraphs = plain.split("\n").filter(Boolean);
    let totalLines = 0;
    for (const para of paragraphs) {
      const words = para.split(/\s+/).filter(Boolean);
      let lines = 1;
      let cur = 0;
      for (const word of words) {
        if (word.length > maxChars) {
          if (cur > 0) {
            lines++;
            cur = 0;
          }
          const spans = Math.ceil(word.length / maxChars);
          lines += spans - 1;
          cur = word.length % maxChars || maxChars;
          continue;
        }
        const next = cur === 0 ? word.length : cur + 1 + word.length;
        if (cur > 0 && next > maxChars) {
          lines++;
          cur = word.length;
        } else {
          cur = next;
        }
      }
      totalLines += lines;
    }
    const listGaps = el.list && paragraphs.length > 1 ? (paragraphs.length - 1) * Math.round(size * 0.34) : 0;
    if (totalLines * size * lh + listGaps <= availH * 0.96) break;
    size -= 2;
  }
  return size;
}

function resolveParentSurface(
  elements: CanvasElement[],
  zIdx: number,
  el: CanvasElement,
  palette: SocialPalette,
  slideBg: string,
): string {
  const cx = el.x + el.w / 2;
  const cy = el.y + el.h / 2;
  let bg = slideBg;
  for (let k = 0; k < zIdx; k++) {
    const under = elements[k]!;
    const encloses = cx >= under.x && cx <= under.x + under.w && cy >= under.y && cy <= under.y + under.h;
    if (!encloses) continue;
    if (under.type === "shape" && (under.shape === "rect" || under.shape === "circle" || under.shape === "scrap") && (under.opacity ?? 1) >= 0.85) {
      const hex = resolveColor(under.fill, palette, bg);
      if (hex !== "transparent") bg = hex;
    } else if (under.type === "path" && under.closed && under.fill && (under.opacity ?? 1) >= 0.85 && !under.rotation && insidePath(under, cx, cy)) {
      const hex = resolveColor(under.fill, palette, bg);
      if (hex !== "transparent") bg = hex;
    } else if (under.type === "image" && photoIsDarkAt(under, cx, cy)) {
      bg = "#120E1A";
    }
  }
  return bg;
}

/**
 * Negrito em fontes de peso único (Archivo Black, Anton): em vez do negrito sintético borrado do
 * navegador, um contorno fino na cor da letra engrossa o traço de leve.
 */
const FAUX_BOLD: CSSProperties = { fontWeight: 400, WebkitTextStroke: "0.028em currentColor" };

function RichRuns({
  text,
  markBg,
  markInk,
  isDisplay,
  runColor,
  mix,
}: {
  text: string;
  /** Voz de contraste do texto com duas letras. */
  mix?: { kind: TextMix["kind"]; style: CSSProperties };
  markBg: string;
  markInk: string;
  isDisplay: boolean;
  /** Resolve a cor de um trecho `{cor|…}` (token da paleta ou hex). */
  runColor?: (color: CanvasColor) => string;
}) {
  const runs = parseMarks(text);
  /** Palavras antes de cada trecho: a alternância continua de um trecho para o outro. */
  const before = runs.map((_, i) => wordsIn(runs.slice(0, i).map(r => r.text).join("")));
  return (
    <>
      {runs.map((run, idx) => {
        const words = mix && !run.font
          ? mixRuns(run.text, mix.kind, before[idx]).map((part, k) => (part.alt ? <span key={k} style={mix.style}>{part.text}</span> : part.text))
          : run.text;
        // Trecho com outra fonte: fontes de peso único (Archivo Black, Anton, Great Vibes) ficam em 400.
        const runDisplay = run.font ? run.font === "display" || run.font === "condensed" : isDisplay;
        const singleWeight = run.font ? (FONT_WEIGHTS[run.font] ?? [400]).length === 1 : isDisplay;
        const own: CSSProperties = {};
        if (run.font) {
          own.fontFamily = FONT_STACK[run.font];
          if (singleWeight) own.fontWeight = 400;
          // Cursiva e letra de mão são miúdas: um pouco maiores para acompanhar a frase.
          if (run.font === "script") {
            own.fontSize = "1.22em";
            own.lineHeight = 0.9;
            own.letterSpacing = "0";
            own.textTransform = "none";
          } else if (run.font === "hand") {
            own.fontSize = "1.1em";
          }
        }
        if (run.color && runColor) {
          const hex = runColor(run.color);
          if (hex !== "transparent") own.color = hex;
        }
        if (run.mark) {
          return (
            <mark
              key={idx}
              style={{
                background: markBg,
                color: markInk,
                padding: "0.03em 0.2em",
                borderRadius: "0.18em",
                boxDecorationBreak: "clone",
                WebkitBoxDecorationBreak: "clone",
                fontWeight: runDisplay || singleWeight ? 400 : 800,
                ...own,
              }}
            >
              {words}
            </mark>
          );
        }
        if (run.bold) {
          const bold: CSSProperties = runDisplay ? FAUX_BOLD : singleWeight ? { fontWeight: 400 } : { fontWeight: 800 };
          return (
            <strong key={idx} style={{ ...own, ...bold }}>
              {words}
            </strong>
          );
        }
        if (run.italic) {
          return (
            <em key={idx} style={{ ...own, fontStyle: "italic" }}>
              {words}
            </em>
          );
        }
        return (
          <span key={idx} style={run.font || run.color ? own : undefined}>
            {words}
          </span>
        );
      })}
    </>
  );
}

/** Inclinação e altura de cada peça colada (determinística, para a exportação sair igual à tela). */
const PIECE_TILT = [-5, 3, -2, 6, -4, 2, 5, -3];

/**
 * Texto montado em peças: uma etiqueta por palavra (`words`), papel recortado por letra (`tiles`)
 * ou miçanga por letra (`beads`). As cores das peças saem da paleta e a letra sempre contrasta.
 */
function PieceText({ text, el, palette, parentBg, fontSize }: { text: string; el: CanvasTextEl; palette: SocialPalette; parentBg: string; fontSize: number }) {
  const main = resolveColor(el.fill ?? "accent", palette, parentBg);
  const colors =
    el.variant === "words"
      ? [main]
      : el.variant === "beads"
        ? [main, "#FFFDF8", main, "#FFFDF8"]
        : [main, palette.surface, palette.accentSoft, palette.primary].filter((c, i, all) => all.indexOf(c) === i && contrastRatio(c, parentBg) >= 1.12);
  const pool = colors.length ? colors : [main];
  if (el.variant === "tags") {
    // Cada linha é uma etiqueta. A segunda cor, quando existe, alterna com a primeira.
    const second = el.fillAlt ? resolveColor(el.fillAlt, palette, parentBg) : main;
    const lines = stripMarks(text).split("\n").filter(l => l.trim());
    return (
      <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: el.align === "center" ? "center" : el.align === "right" ? "flex-end" : "flex-start" }}>
        {lines.map((line, i) => {
          const bg = i % 2 ? second : main;
          const own = el.color && el.color !== "contrast" ? resolveColor(el.color, palette, bg) : undefined;
          const step = lines.length > 1 && el.align !== "center" ? `${i % 2 ? 0.34 : 0}em` : undefined;
          return (
            <span key={i} style={{ position: "relative", zIndex: lines.length - i, whiteSpace: "nowrap", lineHeight: 1, background: bg, color: own && contrastRatio(own, bg) >= 3 ? own : resolveColor("contrast", palette, bg), padding: "0.13em 0.22em 0.15em", marginTop: i ? "-0.03em" : 0, marginLeft: el.align === "right" ? undefined : step, marginRight: el.align === "right" ? step : undefined, transform: `rotate(${(i % 2 ? 0.9 : -1.4).toFixed(1)}deg)`, boxShadow: shadowCss(el.shadow), borderRadius: el.corner, ...edgeCss(el.borderWidth, el.borderWidth ? resolveColor(el.borderColor ?? "contrast", palette, bg) : undefined, el.dash) }}>
              {el.upper ? line.trim().toUpperCase() : line.trim()}
            </span>
          );
        })}
      </div>
    );
  }
  const justify = el.align === "center" ? "center" : el.align === "right" ? "flex-end" : "flex-start";
  if (el.variant === "beads3d") {
    return (
      <div role="img" aria-label={stripMarks(text)} style={{ width: "100%", display: "flex", flexDirection: "column", fontSize }}>
        {stripMarks(text).split("\n").filter(l => l.trim()).map((line, li) => (
          <div key={li} style={{ display: "flex", flexWrap: "wrap", justifyContent: justify, columnGap: "0.42em" }}>
            {line.trim().split(/\s+/).map((word, wi) => (
              <span key={wi} style={{ display: "inline-flex" }}>
                {[...word].map((ch, i) => {
                  const src = beadSrc(ch);
                  const at = li * 5 + wi * 3 + i;
                  return (
                    <span key={i} aria-hidden style={{ position: "relative", width: "0.98em", height: "1.06em", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", transform: `translateY(${[0, 0.03, -0.03, 0.02, -0.02][at % 5]}em) rotate(${PIECE_TILT[at % PIECE_TILT.length]! * 1.6}deg)` }}>
                      {src ? (
                        // eslint-disable-next-line @next/next/no-img-element -- peça pequena, exportada em PNG junto com a página
                        <img src={src} alt="" draggable={false} style={{ position: "absolute", width: "1.28em", height: "1.28em", maxWidth: "none", left: "-0.15em", top: "-0.11em" }} />
                      ) : (
                        <span style={{ width: "0.96em", height: "0.96em", borderRadius: "50%", background: "#F8F6F1", color: "#17161B", display: "flex", alignItems: "center", justifyContent: "center" }}><span style={{ fontSize: "0.62em", lineHeight: 1 }}>{ch}</span></span>
                      )}
                    </span>
                  );
                })}
              </span>
            ))}
          </div>
        ))}
      </div>
    );
  }
  let k = 0;
  const piece = (chars: string, css: CSSProperties) => {
    const i = k++;
    const bg = pool[i % pool.length]!;
    const ink = el.color === "contrast" || pool.length > 1 ? resolveColor("contrast", palette, bg) : resolveColor(el.color, palette, bg);
    return (
      <span key={i} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0, lineHeight: 1, background: bg, color: ink, ...css, transform: `rotate(${PIECE_TILT[i % PIECE_TILT.length]! * (el.variant === "words" ? 0.45 : 1)}deg)` }}>
        {chars}
      </span>
    );
  };
  return (
    <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: `${Math.round(fontSize * 0.12)}px` }}>
      {stripMarks(text).split("\n").filter(l => l.trim()).map((line, li) => (
        <div key={li} style={{ display: "flex", flexWrap: "wrap", justifyContent: justify, gap: el.variant === "words" ? `${Math.round(fontSize * 0.13)}px ${Math.round(fontSize * 0.1)}px` : `${Math.round(fontSize * 0.14)}px ${Math.round(fontSize * 0.42)}px` }}>
          {line.trim().split(/\s+/).map((word, wi) =>
            el.variant === "words" ? (
              piece(word, { padding: "0.13em 0.24em 0.17em", borderRadius: "0.1em", boxShadow: "0 5px 10px rgba(18,14,26,0.16)" })
            ) : (
              <span key={wi} style={{ display: "inline-flex", gap: el.variant === "beads" ? 2 : `${Math.round(fontSize * 0.05)}px` }}>
                {[...word].map(ch =>
                  piece(ch, el.variant === "beads"
                    ? { width: "1.1em", height: "1.1em", fontSize: `${Math.round(fontSize * 0.98)}px`, borderRadius: "36%", boxShadow: "inset -4px -6px 9px rgba(18,14,26,0.2), inset 4px 5px 7px rgba(255,255,255,0.65), 0 5px 8px rgba(18,14,26,0.22)" }
                    : { width: "1em", height: "1.16em", borderRadius: 3, boxShadow: "0 4px 8px rgba(18,14,26,0.2)" }),
                )}
              </span>
            ),
          )}
        </div>
      ))}
    </div>
  );
}

/** Tinta da letra. A máscara tem folga em volta para não cortar acento nem perna de letra. */
function inked(el: CanvasTextEl, content: ReactNode): ReactNode {
  if (!el.ink || (el.variant !== "plain" && el.variant !== "contour")) return content;
  // A letra deformada mede a própria caixa: a folga em volta mudaria o desenho.
  const gap = el.warp || el.sketch ? 0 : Math.round(el.size * 0.5);
  const layer = (mask: CSSProperties, extra?: CSSProperties, key?: string) => (
    <div key={key} aria-hidden={key === "b" || undefined} style={{ position: "absolute", inset: -gap, padding: gap, boxSizing: "border-box", ...mask, ...extra }}>{content}</div>
  );
  const masked = (image: string, size = "100% 100%"): CSSProperties => ({ maskImage: image, WebkitMaskImage: image, maskSize: size, WebkitMaskSize: size });
  if (el.ink === "copy") return layer(masked(copyMaskUrl(), "480px 480px"));
  if (el.ink === "worn") return layer(masked(wornMaskUrl(), "340px 340px"));
  return [
    layer(masked("linear-gradient(98deg, #000 34%, transparent 62%)"), undefined, "a"),
    layer(masked("linear-gradient(98deg, transparent 34%, #000 62%)"), { filter: `blur(${Math.max(2, el.size * 0.055).toFixed(1)}px)` }, "b"),
  ];
}

/** Contorno de adesivo em volta das letras, feito com sombras (sai igual no PNG) e uma sombra curta embaixo. */
function contourShadow(fontSize: number, color: string, outer = 0, outerColor = color, thick = CONTOUR_THICK, flat = false): string {
  const base = Math.max(3, (fontSize * thick) / 100);
  const r = base + outer;
  const lap = (radius: number, hex: string, n: number) => Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    return `${(Math.cos(t) * radius).toFixed(1)}px ${(Math.sin(t) * radius).toFixed(1)}px 0 ${hex}`;
  });
  // O contorno de fora vem depois na lista: as sombras do começo ficam por cima. A volta de dentro fecha os vãos da letra fina.
  const turns = Math.round(Math.min(56, Math.max(24, base * 2.6)));
  const ring = [...lap(base, color, turns), ...lap(base * 0.55, color, 10), ...(outer ? [...lap(base + outer / 2, outerColor, 24), ...lap(r, outerColor, 32)] : [])];
  return [...ring, ...(flat ? [] : [`0 ${Math.round(r * 1.9)}px ${Math.round(r * 1.4)}px rgba(20,12,18,0.38)`])].join(", ");
}

/** Altura aproximada de uma linha: o relevo acompanha o tamanho da letra. */
const claySize = (text: string, w: number, h: number) => Math.min(h / Math.max(1, stripMarks(text).split("\n").length), w / 3);
/**
 * Massinha: a letra ganha corpo com um traço da própria cor, e dois traços desfocados, presos dentro dela,
 * fazem a luz de cima e a sombra de baixo. Só CSS e `clip-path` dentro do SVG, que saem iguais no PNG.
 */
function Clay({ id, paths, depth, size, fill }: { id: string; paths: WarpPath[]; depth: number; size: number; fill: (p: WarpPath) => string }) {
  const u = Math.max(2, (size * (0.25 + depth / 100)) / 30), clip = `clay-${id}`;
  const all = paths.map(p => p.d).join("");
  return (
    <g style={{ filter: `drop-shadow(${(u * 0.9).toFixed(1)}px ${(u * 1.7).toFixed(1)}px ${(u * 1.1).toFixed(1)}px rgba(10,6,14,0.42))` }}>
      <defs><clipPath id={clip}><path d={all} /></clipPath></defs>
      {paths.map((p, i) => <path key={i} d={p.d} fill={fill(p)} />)}
      <g clipPath={`url(#${clip})`} fill="none" strokeLinejoin="round">
        <path d={all} stroke="rgba(20,4,16,0.4)" strokeWidth={u * 1.9} transform={`translate(${-u * 0.7} ${-u * 0.95})`} style={{ filter: `blur(${(u * 0.55).toFixed(1)}px)` }} />
        <path d={all} stroke="rgba(255,255,255,0.72)" strokeWidth={u * 1.3} transform={`translate(${u * 0.62} ${u * 0.8})`} style={{ filter: `blur(${(u * 0.38).toFixed(1)}px)` }} />
      </g>
    </g>
  );
}

/** Texto deformado, desenhado pelos contornos da fonte: cada linha enche a largura e o bloco enche a caixa. */
/** Espessura do contorno que passa na frente da foto. */
const FRONT_LINE = 3;

/**
 * Camada do contorno da palavra: logo acima do recorte que a cobre. Sem recorte alinhado, vale a última imagem
 * grande por cima dela; emoji pequeno e cursiva continuam na frente do contorno.
 */
function frontLineLayer(elements: readonly CanvasElement[], at: number): number {
  const word = elements[at]!;
  const over = elements.flatMap((el, i) => (i > at && el.type === "image" && el.w >= word.w * 0.25
    && el.x < word.x + word.w && el.x + el.w > word.x && el.y < word.y + word.h && el.y + el.h > word.y ? [{ i, front: isFrontCutout(el.src) }] : []));
  return (over.findLast(o => o.front) ?? over.at(-1) ?? { i: at }).i + 1;
}

export function WarpText({ el, text, color, runColor, line, plateHex }: { el: CanvasTextEl; text: string; color: string; runColor: (c: CanvasColor) => string; line?: number; plateHex?: string }) {
  const font = useGlyphs(el.webFont);
  const { w, h, warp, warpAmount, warpEdge, warpLoose, upper, letterSpacing } = el;
  const paths = useMemo(() => (font && warp ? warpText(text, font, w, h, { kind: warp, amount: warpAmount, edge: warpEdge, loose: warpLoose, upper, tracking: letterSpacing }) : []), [font, text, w, h, warp, warpAmount, warpEdge, warpLoose, upper, letterSpacing]);
  return (
    <svg role="img" aria-label={stripMarks(text)} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ display: "block", width: "100%", height: "100%", overflow: "visible" }}>
      {plateHex && warp && !line ? <path d={warpPlate(w, h, warp, warpAmount)} fill={plateHex} stroke={plateHex} strokeWidth={(el.platePad ?? 34) * 2} strokeLinejoin="round" /> : null}
      {!line && el.clay && paths.length ? <Clay id={el.id} paths={paths} depth={el.clay} size={claySize(text, w, h)} fill={p => (p.color ? runColor(p.color as CanvasColor) : color)} /> : paths.map((p, i) => <path key={i} d={p.d} {...(line ? { fill: "none", stroke: color, strokeWidth: line, strokeLinejoin: "round" as const } : { fill: p.color ? runColor(p.color as CanvasColor) : color })} />)}
    </svg>
  );
}

/** Preço: tudo na mesma linha de base, com as partes pequenas alinhadas pelo alto do número. */
function PriceText({ el, parts, weight }: { el: CanvasTextEl; parts: PriceParts; weight: number }) {
  const small = (text: string, scale: number, up: boolean) => (
    <span style={{ position: "relative", fontSize: `${scale}em`, letterSpacing: 0, lineHeight: 0, top: up ? `${-priceLift(el.webFont, weight, scale)}em` : undefined }}>{text}</span>
  );
  return (
    <span aria-label={el.text} style={{ whiteSpace: "nowrap", fontVariantNumeric: "lining-nums" }}>
      {parts.before ? <span style={{ marginRight: `${PRICE_GAP}em` }}>{small(parts.before, PRICE_SCALE.before, true)}</span> : null}
      {parts.whole}
      {parts.up || parts.down ? (
        <span style={{ display: "inline-grid", alignItems: "baseline", marginLeft: `${PRICE_GAP}em`, textAlign: "left" }}>
          {parts.up ? <span style={{ gridArea: "1 / 1" }}>{small(parts.up, PRICE_SCALE.up, true)}</span> : null}
          {parts.down ? <span style={{ gridArea: "1 / 1" }}>{small(parts.down, PRICE_SCALE.down, !parts.up)}</span> : null}
        </span>
      ) : null}
    </span>
  );
}

/** Risco de preço antigo: atravessa o texto na diagonal. */
const Struck = ({ color, size, children }: { color: string; size: number; children: ReactNode }) => (
  <span style={{ position: "relative", display: "inline-block" }}>
    {children}
    <span aria-hidden style={{ position: "absolute", left: "-3%", right: "-3%", top: "52%", height: Math.max(3, size * 0.075), background: color, borderRadius: 99, transform: "translateY(-50%) rotate(-5deg)" }} />
  </span>
);

/** Linha em curva: cada letra gira em volta do centro do arco. A largura vem da medida da fonte, então o PNG sai igual. */
function ArcText({ el, text, fontSize, tracking }: { el: CanvasTextEl; text: string; fontSize: number; tracking: number }) {
  const chars = [...(el.upper ? text.toUpperCase() : text)];
  const advance = chars.map(c => (measuredWidth(el.webFont, el.weight, Boolean(el.italic), c, tracking) ?? liveWidth(el, c) ?? (measuredWidth("Inter Tight", 400, false, c, tracking) ?? 0.55 + tracking) * 1.06) * fontSize);
  const total = advance.reduce((a, b) => a + b, 0);
  const angle = ((el.arc ?? 0) * Math.PI) / 180;
  const radius = total / angle;
  const sag = radius * (1 - Math.cos(angle / 2));
  // Volta quase inteira: a linha é mais larga que a caixa, então o círculo fica no centro dela.
  const around = Math.abs(el.arc ?? 0) > 120;
  let run = -total / 2;
  return (
    <span aria-label={text} style={{ whiteSpace: "nowrap", fontKerning: "none", textTransform: "none", ...(around ? { position: "absolute", left: "50%", top: "50%", width: total, transform: "translate(-50%, -50%)", textAlign: "left" } : {}) }}>
      {chars.map((c, i) => {
        const s = run + advance[i]! / 2;
        run += advance[i]!;
        const a = s / radius;
        const x = radius * Math.sin(a) - s;
        const y = radius * (1 - Math.cos(a)) - (Math.abs(angle) > Math.PI ? radius : sag / 2);
        return (
          <span key={i} aria-hidden style={{ display: "inline-block", width: advance[i], textAlign: "center", whiteSpace: "pre", transformOrigin: "50% 78%", transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${((a * 180) / Math.PI).toFixed(2)}deg)` }}>
            {c}
          </span>
        );
      })}
    </span>
  );
}

/** Texto que segue um traço livre: uma letra por vez, com a base na linha. */
function FollowText({ el, text, tracking }: { el: CanvasTextEl; text: string; tracking: number }) {
  const { follow, w, h } = el;
  const line = useMemo(() => {
    const pts = pathStrokes(follow ?? "").flatMap(s => curvePoints(s, w / PATH_VIEWBOX, h / PATH_VIEWBOX, 10));
    const at = [0];
    for (let i = 1; i < pts.length; i++) at.push(at[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
    return { pts, at, total: at.at(-1) ?? 0 };
  }, [follow, w, h]);
  const chars = [...(el.upper ? text.toUpperCase() : text)];
  const em = chars.map(c => measuredWidth(el.webFont, el.weight, Boolean(el.italic), c, tracking) ?? liveWidth(el, c) ?? (measuredWidth("Inter Tight", 400, false, c, tracking) ?? 0.55 + tracking));
  const sum = em.reduce((a, b) => a + b, 0);
  if (!sum || line.pts.length < 2) return null;
  const size = Math.min(el.size, line.total / sum), spare = line.total - sum * size;
  const gap = el.spread ? spare / Math.max(1, chars.length - 1) : 0;
  let run = el.spread || el.align === "left" ? 0 : el.align === "right" ? spare : spare / 2, seg = 0;
  return (
    <span aria-label={text} style={{ position: "absolute", inset: 0, fontSize: size, lineHeight: 1, fontKerning: "none", textTransform: "none" }}>
      {chars.map((c, i) => {
        const wide = em[i]! * size, s = run + wide / 2;
        run += wide + gap;
        while (seg < line.pts.length - 2 && line.at[seg + 1]! < s) seg++;
        const [ax, ay] = line.pts[seg]!, [bx, by] = line.pts[seg + 1]!;
        const k = (s - line.at[seg]!) / Math.max(0.001, line.at[seg + 1]! - line.at[seg]!), x = ax + (bx - ax) * k, y = ay + (by - ay) * k;
        // O giro usa um trecho do tamanho da letra: em curva fechada a letra não treme de um ponto para o outro.
        let p = seg, q = seg + 1;
        while (p > 0 && line.at[p]! > s - wide * 0.6) p--;
        while (q < line.pts.length - 1 && line.at[q]! < s + wide * 0.6) q++;
        const turn = Math.atan2(line.pts[q]![1] - line.pts[p]![1], line.pts[q]![0] - line.pts[p]![0]);
        return (
          <span key={i} aria-hidden style={{ position: "absolute", left: (x - wide / 2).toFixed(2) + "px", top: (y - size * 0.8).toFixed(2) + "px", width: wide, textAlign: "center", whiteSpace: "pre", transformOrigin: "50% 80%", transform: `rotate(${((turn * 180) / Math.PI).toFixed(2)}deg)` }}>{c}</span>
        );
      })}
    </span>
  );
}

/** Cópias da cascata, da mais distante para a mais próxima, atrás do elemento. */
function echoes(echo: CanvasEcho | undefined, draw: () => ReactNode): ReactNode {
  if (!echo) return null;
  return Array.from({ length: echo.n }, (_, k) => {
    const i = echo.n - k;
    return (
      <div key={i} aria-hidden style={{ position: "absolute", inset: 0, transform: `translate(${echo.dx * i}px, ${echo.dy * i}px)${echo.turn ? ` rotate(${echo.turn * Math.ceil(i / 2) * (i % 2 ? 1 : -1)}deg)` : ""}`, opacity: echo.fade ? 1 - (i / (echo.n + 1)) * 0.9 : undefined, pointerEvents: "none" }}>
        {draw()}
      </div>
    );
  });
}

/** Letra capitular de três linhas: o topo alinha com a primeira linha e a base com a terceira. */
function DropCap({ el, letter, fontSize, fontFamily, color }: { el: CanvasTextEl; letter: string; fontSize: number; fontFamily: string; color: string }) {
  const family = el.dropCap?.family;
  const weight = el.dropCap?.weight ?? el.weight;
  const line = fontSize * (el.lineHeight ?? 1.2);
  const m = lineMetrics(family ?? el.webFont, weight, false);
  const size = (2 * line + fontSize * 0.7) / m.cap;
  const box = 3 * line;
  const top = 2 * line + line / 2 + fontSize * 0.35 - (box / 2 + ((m.asc - m.desc) / 2) * size);
  return (
    <span style={{ float: "left", position: "relative", top, height: box, lineHeight: `${box}px`, fontSize: size, fontWeight: weight, fontFamily: family ? webFontStack(family, fontFamily) : fontFamily, letterSpacing: 0, color, marginRight: fontSize * 0.28 }}>
      {letter}
    </span>
  );
}

/** Largura reservada para a ponta do balão de mensagem. */
const BUBBLE_TAIL = 24;

/**
 * Contorno do balão de mensagem: caixa arredondada com a ponta no canto de baixo do lado escolhido.
 * A ponta fica dentro da caixa do elemento (o corpo encolhe `BUBBLE_TAIL` do lado dela).
 */
function bubblePath(w: number, h: number, side: "left" | "right", tail: boolean): string {
  const r = Math.max(8, Math.min(40, h / 2 - 1, (w - BUBBLE_TAIL) / 2 - 1));
  const x0 = tail ? BUBBLE_TAIL : 0;
  const x1 = w;
  const fx = (x: number) => (side === "left" ? x : w - x);
  const P = (x: number, y: number) => `${fx(x).toFixed(1)},${y.toFixed(1)}`;
  if (!tail) {
    return [
      `M${P(x0 + r, 0)}`, `L${P(x1 - r, 0)}`, `Q${P(x1, 0)} ${P(x1, r)}`, `L${P(x1, h - r)}`, `Q${P(x1, h)} ${P(x1 - r, h)}`,
      `L${P(x0 + r, h)}`, `Q${P(x0, h)} ${P(x0, h - r)}`, `L${P(x0, r)}`, `Q${P(x0, 0)} ${P(x0 + r, 0)}`, "Z",
    ].join(" ");
  }
  const tailTop = Math.max(r, h - Math.min(44, h * 0.5));
  return [
    `M${P(x0 + r, 0)}`, `L${P(x1 - r, 0)}`, `Q${P(x1, 0)} ${P(x1, r)}`, `L${P(x1, h - r)}`, `Q${P(x1, h)} ${P(x1 - r, h)}`,
    `L${P(x0 + 22, h)}`,
    // ponta: sai pela base, faz a curva para fora e volta pela lateral
    `C${P(x0 + 8, h)} ${P(6, h + 1)} ${P(0, h)}`,
    `C${P(x0 * 0.6, h - 6)} ${P(x0, h - 16)} ${P(x0, tailTop)}`,
    `L${P(x0, r)}`, `Q${P(x0, 0)} ${P(x0 + r, 0)}`, "Z",
  ].join(" ");
}

function bubbleShadowFilter(shadow: CanvasShadow | undefined): string | undefined {
  if (shadow === "hard") return "drop-shadow(8px 8px 0px #120E1A)";
  if (shadow === "soft") return "drop-shadow(0 14px 22px rgba(18,14,26,0.14)) drop-shadow(0 3px 6px rgba(18,14,26,0.06))";
  if (shadow === "note") return "drop-shadow(0 16px 20px rgba(18,14,26,0.22))";
  return undefined;
}

function BubbleBack({ el, fill, border }: { el: CanvasTextEl; fill: string; border?: string }) {
  const side = el.bubbleSide ?? "left";
  const tail = el.bubbleTail !== false;
  const bw = el.borderWidth && border ? el.borderWidth : 0;
  const d = bubblePath(el.w, el.h, side, tail);
  return (
    <svg
      aria-hidden
      width={el.w}
      height={el.h}
      viewBox={`0 0 ${el.w} ${el.h}`}
      style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none", filter: bubbleShadowFilter(el.shadow) }}
    >
      <path d={d} fill={fill} stroke={bw ? border : "none"} strokeWidth={bw} strokeLinejoin="round" />
    </svg>
  );
}

const STARBURST_PATH = (() => {
  const pts: string[] = [];
  const spikes = 12;
  const cx = 60;
  const cy = 60;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? 55 : 39;
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    const x = (cx + Math.cos(angle) * r).toFixed(1);
    const y = (cy + Math.sin(angle) * r).toFixed(1);
    pts.push(`${i === 0 ? "M" : "L"}${x},${y}`);
  }
  return `${pts.join(" ")} Z`;
})();

/** Explosão chapada de pôster: 16 pontas irregulares, sem contorno. */
const FLAT_BURST_PATH = (() => {
  const pts: string[] = [];
  const spikes = 16;
  const jitter = [0, 6, -4, 8, -2, 5, -6, 3, 7, -5, 2, -3, 6, -7, 4, -1];
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? 58 + (jitter[(i / 2) % spikes] ?? 0) * 0.3 : 38 + (jitter[((i - 1) / 2) % spikes] ?? 0) * 0.6;
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    pts.push(`${i === 0 ? "M" : "L"}${(60 + Math.cos(angle) * r).toFixed(1)},${(60 + Math.sin(angle) * r).toFixed(1)}`);
  }
  return `${pts.join(" ")} Z`;
})();

/** Padrão fixo de blocos de pixel (x, y, opacidade) numa grade 8×8. */
const PIXEL_CELLS: Array<[number, number, number]> = [
  [3, 0, 1], [4, 0, 0.55], [2, 1, 1], [3, 1, 1], [5, 1, 0.55], [1, 2, 0.55], [2, 2, 1], [4, 2, 1], [6, 2, 1],
  [0, 3, 1], [3, 3, 0.55], [5, 3, 1], [6, 3, 0.55], [1, 4, 1], [2, 4, 0.55], [4, 4, 1], [7, 4, 1], [0, 5, 0.55],
  [3, 5, 1], [5, 5, 0.55], [6, 5, 1], [2, 6, 1], [4, 6, 0.55], [1, 7, 1], [5, 7, 1],
];

/** Folha com bordas superior e inferior rasgadas. */
const TORN_PATH = (() => {
  const top: string[] = [];
  const bottom: string[] = [];
  const jag = [0, 7, 2, 9, 4, 11, 1, 8, 3, 10, 5, 12, 2, 7, 0, 9, 3, 6, 1, 8, 4];
  for (let i = 0; i <= 20; i++) {
    const x = (i * 20).toFixed(0);
    top.push(`${i === 0 ? "M" : "L"}${x},${jag[i]}`);
    bottom.push(`L${(400 - i * 20).toFixed(0)},${300 - (jag[(i + 5) % jag.length] ?? 0)}`);
  }
  return `${top.join(" ")} ${bottom.join(" ")} Z`;
})();

/** Desenhos à mão livre (rabisco, coroa, raio etc.) usados como camada de colagem. */
const DOODLES: Partial<Record<CanvasShapeEl["shape"], { viewBox: string; d: string[]; width: number }>> = {
  hatch: {
    viewBox: "0 0 150 100",
    width: 7,
    d: ["M14 70 L46 22", "M50 84 L86 30", "M88 76 L128 18"],
  },
  "star-sketch": {
    viewBox: "0 0 120 120",
    width: 5,
    d: ["M60 8 L74 46 L114 48 L82 72 L94 112 L60 88 L26 112 L38 72 L6 48 L46 46 Z M58 16 L70 50"],
  },
  zigzag: {
    viewBox: "0 0 200 60",
    width: 6,
    d: ["M6 40 L30 16 L54 42 L78 14 L102 44 L126 16 L150 42 L174 14 L194 34"],
  },
  "chart-arrow": {
    viewBox: "0 0 400 240",
    width: 10,
    d: ["M8 220 L80 150 L130 182 L200 96 L250 128 L336 34", "M296 30 L340 30 L340 76"],
  },
  scribble: {
    viewBox: "0 0 300 200",
    width: 6,
    d: [
      "M152 22 C 72 14 18 58 26 108 C 34 160 118 186 190 172 C 262 158 292 110 270 70 C 246 26 170 12 110 30 C 52 48 38 104 74 138 C 112 172 214 170 250 124 C 280 86 246 44 186 40 C 128 36 70 70 92 118",
    ],
  },
  squiggle: {
    viewBox: "0 0 400 140",
    width: 26,
    d: ["M-10 110 C 40 30, 90 20, 120 70 S 170 140, 220 80 S 290 -10, 330 50 S 390 120, 420 40"],
  },
  crown: {
    viewBox: "0 0 120 80",
    width: 6,
    d: ["M10 68 L 16 18 L 40 46 L 60 10 L 80 46 L 104 18 L 110 68 Z", "M14 70 L 108 72"],
  },
  bolt: {
    viewBox: "0 0 100 220",
    width: 9,
    d: ["M58 6 L 24 70 L 70 82 L 22 150 L 74 160 L 34 214"],
  },
  flames: {
    viewBox: "0 0 200 180",
    width: 6,
    d: [
      "M40 172 C 8 132, 28 100, 46 70 C 50 100, 62 104, 66 90 C 72 60, 60 40, 70 8 C 98 50, 112 92, 96 132 C 90 152, 70 172, 40 172 Z",
      "M112 172 C 90 140, 100 110, 122 78 C 126 104, 138 108, 142 94 C 154 120, 174 142, 162 162 C 152 174, 128 178, 112 172 Z",
      "M58 160 C 54 140, 64 126, 74 114 C 78 132, 90 136, 92 152",
      "M140 30 C 150 46, 156 58, 150 72",
    ],
  },
  hands: {
    viewBox: "0 0 400 300",
    width: 6,
    d: [
      "M40 300 L 60 170 L 40 90 C 36 76, 56 72, 60 86 L 80 150 L 76 50 C 76 36, 96 36, 96 50 L 100 140 L 110 40 C 112 26, 132 28, 130 42 L 124 145 L 140 70 C 144 56, 164 60, 160 74 L 144 170 L 150 300",
      "M250 300 L 256 170 L 240 74 C 236 60, 256 56, 260 70 L 276 145 L 270 42 C 268 28, 288 26, 290 40 L 300 140 L 304 50 C 304 36, 324 36, 324 50 L 320 150 L 340 86 C 344 72, 364 76, 360 90 L 340 170 L 360 300",
    ],
  },
  strike: {
    viewBox: "0 0 400 60",
    width: 9,
    d: ["M6 38 C 90 18, 160 44, 230 26 S 350 18, 394 30", "M14 22 C 110 40, 220 12, 300 36 S 370 44, 392 20"],
  },
};

/** Miniatura de uma forma (a própria arte, em escala) para o painel de elementos. */
export function ShapeThumb({ el, palette, slideBg, size = 56 }: { el: CanvasShapeEl; palette: SocialPalette; slideBg: string; size?: number }) {
  const scale = Math.min(size / el.w, size / el.h);
  // Linhas finas sumiriam na miniatura: engrossa só a amostra.
  const art = el.shape === "line" || el.shape === "dashed" ? { ...el, borderWidth: Math.max(el.borderWidth ?? 0, 2.5 / scale) } : el;
  return (
    <span aria-hidden style={{ position: "relative", display: "block", width: size, height: size, overflow: "visible", pointerEvents: "none" }}>
      <span
        style={{
          position: "absolute",
          left: (size - el.w * scale) / 2,
          top: (size - el.h * scale) / 2,
          width: el.w,
          height: el.h,
          transform: `scale(${scale})`,
          transformOrigin: "0 0",
          display: "block",
        }}
      >
        <ShapeArtwork el={art} palette={palette} slideBg={slideBg} />
      </span>
    </span>
  );
}

/** Sombra escolhida no painel para formas que não são caixa (rect/circle usam box-shadow). */
function shapeDropShadow(shadow: CanvasShadow | undefined): string | undefined {
  if (shadow === "soft") return "drop-shadow(0 18px 30px rgba(18, 14, 26, 0.28))";
  if (shadow === "hard") return "drop-shadow(8px 8px 0px #120E1A)";
  if (shadow === "note") return "drop-shadow(0 20px 38px rgba(18, 14, 26, 0.22))";
  return undefined;
}

/** Forma + espelhamento e sombra escolhidos no painel. */
function ShapeArtwork(props: { el: CanvasShapeEl; palette: SocialPalette; slideBg: string }) {
  const { el } = props;
  const isBox = el.shape === "rect" || el.shape === "circle";
  const filter = isBox ? undefined : shapeDropShadow(el.shadow);
  const transform = el.flipX || el.flipY ? `scale(${el.flipX ? -1 : 1}, ${el.flipY ? -1 : 1})` : undefined;
  if (!filter && !transform) return <ShapeArtworkInner {...props} />;
  return (
    <div style={{ width: "100%", height: "100%", transform, filter }}>
      <ShapeArtworkInner {...props} />
    </div>
  );
}

/** Fundo de borda ondulada, com contorno liso ou tracejado. A sombra acompanha as ondas. */
function WavyBack({ el, fill, border, oval }: { el: Pick<CanvasShapeEl, "w" | "h" | "wave" | "dash" | "borderWidth" | "shadow">; fill: string; border?: string; oval?: boolean }) {
  const draw = oval ? wavyOval : wavyBox, wave = el.wave ?? 40, bw = border && el.borderWidth ? el.borderWidth : 0;
  // Por dentro: a mesma onda numa caixa menor, para o traço correr paralelo à beira.
  const gap = wave * 0.34 + bw, inside = bw > 0 && el.dash === "inside";
  const strokeProps = { stroke: border, strokeWidth: bw, strokeLinejoin: "round" as const, strokeDasharray: el.dash ? `${bw * 3} ${bw * 2.2}` : undefined };
  return (
    <svg aria-hidden viewBox={`0 0 ${el.w} ${el.h}`} width="100%" height="100%" style={{ position: "absolute", inset: 0, overflow: "visible", filter: shapeDropShadow(el.shadow) }}>
      <path d={draw(el.w, el.h, wave)} fill={fill} {...(bw && !inside ? strokeProps : {})} />
      {inside ? <path transform={`translate(${gap} ${gap})`} d={draw(el.w - 2 * gap, el.h - 2 * gap, (wave * (el.w - 2 * gap)) / el.w)} fill="none" {...strokeProps} /> : null}
    </svg>
  );
}

/** Alto em meio círculo; embaixo, o canto comum. */
const archRadius = (w: number, r: number) => `${Math.max(0, w / 2)}px ${Math.max(0, w / 2)}px ${r}px ${r}px`;

function ShapeArtworkInner({ el, palette, slideBg }: { el: CanvasShapeEl; palette: SocialPalette; slideBg: string }) {
  const color = resolveColor(el.fill, palette, slideBg);
  const borderHex = el.borderWidth ? resolveColor(el.borderColor ?? "primary", palette, slideBg) : undefined;
  /** Contorno opcional das formas chapadas (SVG). */
  const outline =
    borderHex && el.borderWidth
      ? { stroke: borderHex, strokeWidth: el.borderWidth, strokeLinejoin: "round" as const, vectorEffect: "non-scaling-stroke" as const }
      : {};
  /** Sombra embutida da forma; some quando o usuário escolhe uma sombra no painel. */
  const builtIn = (css: string) => (el.shadow === undefined ? css : undefined);
  const opacity = el.opacity ?? 1;

  if (el.shape === "beam") {
    return (
      <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="none" aria-hidden style={{ opacity: el.opacity ?? 1, overflow: "visible" }}>
        <polygon points="10,82 50,-2 102,-2 102,32" fill={color} />
        <polygon points="10,82 42,-2 46,-2" fill={color} opacity={0.55} />
        <polygon points="10,82 102,37 102,41" fill={color} opacity={0.5} />
        <polygon points="10,82 102,46 102,47.5" fill={color} opacity={0.35} />
      </svg>
    );
  }
  if (isMesaShape(el.shape)) return <MesaShapeArt el={el} palette={palette} slideBg={slideBg} />;
  const doodle = DOODLES[el.shape];
  if (doodle) {
    return (
      <svg
        viewBox={doodle.viewBox}
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        fill="none"
        stroke={color}
        strokeWidth={el.borderWidth ?? doodle.width}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ opacity: el.opacity ?? 1, overflow: "visible" }}
        aria-hidden
      >
        {doodle.d.map((d, i) => (
          <path key={i} d={d} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
    );
  }
  if (el.shape === "asterisk-bold") {
    return (
      <svg viewBox="0 0 120 120" width="100%" height="100%" aria-hidden style={{ opacity: el.opacity ?? 1, overflow: "visible" }}>
        {[0, 60, 120].map(a => (
          <path key={a} d="M47 0 H73 L70 120 H50 Z" fill={color} transform={`rotate(${a} 60 60)`} {...outline} />
        ))}
      </svg>
    );
  }
  if (el.shape === "glyph-grid") {
    const glyph = el.glyph || "*";
    const cell = 64;
    const cols = Math.ceil(el.w / cell) + 1;
    const rows = Math.ceil(el.h / (cell * 1.15)) + 1;
    const cells: Array<[number, number]> = [];
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) cells.push([k * cell + (r % 2 ? cell / 2 : 0), r * cell * 1.15]);
    return (
      <svg viewBox={`0 0 ${el.w} ${el.h}`} width="100%" height="100%" aria-hidden style={{ opacity: el.opacity ?? 1 }}>
        {cells.map(([x, y], i) => (
          <text key={i} x={x} y={y + cell * 0.8} fontSize={cell * 0.9} fontFamily={FONT_STACK.condensed} fill={color} textAnchor="middle">
            {glyph}
          </text>
        ))}
      </svg>
    );
  }
  if (el.shape === "ripples") {
    const n = 9;
    return (
      <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="none" aria-hidden style={{ opacity: el.opacity ?? 1 }}>
        {Array.from({ length: n }, (_, i) => {
          const k = (n - i) / n;
          return <rect key={i} x={50 - 50 * k} y={50 - 50 * k} width={100 * k} height={100 * k} rx={50 * k} ry={50 * k} fill="none" stroke={color} strokeWidth={2.2} vectorEffect="non-scaling-stroke" style={{ strokeWidth: el.borderWidth ?? SHAPE_STROKE_WIDTH.ripples }} />;
        })}
      </svg>
    );
  }
  if (el.shape === "receipt") {
    const t = 22;
    const w = Math.max(el.w, 2 * t);
    const h = Math.max(el.h, 4 * t);
    let d = `M0 ${t}`;
    for (let x = 0; x < w; x += 2 * t) d += ` L${Math.min(w, x + t)} 0 L${Math.min(w, x + 2 * t)} ${t}`;
    d += ` L${w} ${h - t}`;
    for (let x = w; x > 0; x -= 2 * t) d += ` L${Math.max(0, x - t)} ${h} L${Math.max(0, x - 2 * t)} ${h - t}`;
    d += " Z";
    return (
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="100%" preserveAspectRatio="none" aria-hidden style={{ overflow: "visible", opacity, filter: builtIn("drop-shadow(0 22px 30px rgba(18,14,26,0.3))") }}>
        <path d={d} fill={color} {...outline} />
      </svg>
    );
  }
  if (el.shape === "ticket") {
    const w = el.w;
    const h = el.h;
    const r = Math.min(48, Math.round(w * 0.06));
    const ny = Math.round(h * 0.74);
    const d = `M0 0 H${w} V${ny - r} A${r} ${r} 0 0 0 ${w} ${ny + r} V${h} H0 V${ny + r} A${r} ${r} 0 0 0 0 ${ny - r} Z`;
    return (
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="100%" preserveAspectRatio="none" aria-hidden style={{ overflow: "visible", opacity, filter: builtIn("drop-shadow(0 20px 28px rgba(18,14,26,0.32))") }}>
        <path d={d} fill={color} {...outline} />
      </svg>
    );
  }
  if (el.shape === "stamp") {
    const w = el.w;
    const h = el.h;
    const r = 9;
    const holes: Array<[number, number]> = [];
    const nx = Math.max(2, Math.round(w / (r * 3)));
    const ny = Math.max(2, Math.round(h / (r * 3)));
    for (let i = 0; i <= nx; i++) holes.push([(w * i) / nx, 0], [(w * i) / nx, h]);
    for (let j = 1; j < ny; j++) holes.push([0, (h * j) / ny], [w, (h * j) / ny]);
    const maskId = `stamp-${el.id}`;
    return (
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="100%" aria-hidden style={{ overflow: "visible", opacity, filter: builtIn("drop-shadow(0 8px 12px rgba(18,14,26,0.25))") }}>
        <defs>
          <mask id={maskId}>
            <rect width={w} height={h} fill="#fff" />
            {holes.map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={r} fill="#000" />
            ))}
          </mask>
        </defs>
        <rect width={w} height={h} fill={color} mask={`url(#${maskId})`} {...outline} />
        <rect x={16} y={16} width={w - 32} height={h - 32} fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth={3} />
      </svg>
    );
  }
  if (el.shape === "dashed") {
    const horizontal = el.w >= el.h;
    const thick = el.borderWidth ?? Math.max(2, Math.min(el.w, el.h));
    return (
      <svg width="100%" height="100%" aria-hidden style={{ overflow: "visible", opacity: el.opacity ?? 1 }}>
        <line
          x1={horizontal ? 0 : el.w / 2}
          y1={horizontal ? el.h / 2 : 0}
          x2={horizontal ? el.w : el.w / 2}
          y2={horizontal ? el.h / 2 : el.h}
          stroke={color}
          strokeWidth={thick}
          strokeDasharray={`${thick * 4} ${thick * 3}`}
        />
      </svg>
    );
  }
  if (el.shape === "sparkle") {
    return (
      <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden style={{ opacity: el.opacity ?? 1 }}>
        <path d="M50 0 C 54 34, 66 46, 100 50 C 66 54, 54 66, 50 100 C 46 66, 34 54, 0 50 C 34 46, 46 34, 50 0 Z" fill={color} {...outline} />
      </svg>
    );
  }
  if (el.shape === "plus") {
    return (
      <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden style={{ opacity: el.opacity ?? 1 }}>
        <path d="M50 8 V 92 M8 50 H 92" stroke={color} strokeWidth={el.borderWidth ?? SHAPE_STROKE_WIDTH.plus} strokeLinecap="square" />
      </svg>
    );
  }
  if (el.shape === "pixels") {
    return (
      <svg viewBox="0 0 8 8" width="100%" height="100%" shapeRendering="crispEdges" aria-hidden style={{ opacity: el.opacity ?? 1 }}>
        {PIXEL_CELLS.map(([x, y, o], i) => (
          <rect key={i} x={x} y={y} width={1} height={1} fill={color} opacity={o} />
        ))}
      </svg>
    );
  }
  if (el.shape === "torn") {
    return (
      <svg viewBox="0 0 400 300" width="100%" height="100%" preserveAspectRatio="none" aria-hidden style={{ filter: builtIn("drop-shadow(0 18px 26px rgba(18,14,26,0.28))"), overflow: "visible", opacity }}>
        <path d={TORN_PATH} fill={color} {...outline} />
      </svg>
    );
  }
  if (el.shape === "bubble") {
    return (
      <svg viewBox="0 0 300 190" width="100%" height="100%" preserveAspectRatio="none" fill="none" aria-hidden style={{ overflow: "visible", opacity: el.opacity ?? 1 }}>
        <path
          d="M150 14 C 70 10 14 42 18 90 C 22 132 76 156 140 152 L 112 184 L 178 148 C 248 140 290 112 284 76 C 278 34 222 16 150 14 Z M146 22 C 78 22 30 50 30 92"
          stroke={color}
          strokeWidth={el.borderWidth ?? 5}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    );
  }
  if (el.shape === "phone") {
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          position: "relative",
          boxSizing: "border-box",
          background: color,
          opacity,
          borderRadius: el.radius ?? 68,
          border: el.borderWidth && borderHex ? `${el.borderWidth}px solid ${borderHex}` : undefined,
          boxShadow: builtIn("0 30px 60px rgba(18,14,26,0.28)"),
        }}
      >
        <div style={{ position: "absolute", top: 40, left: "50%", width: 150, height: 40, marginLeft: -75, borderRadius: 40, background: "#08060E", zIndex: 2 }} />
      </div>
    );
  }
  if (el.shape === "blob") {
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: `radial-gradient(closest-side, ${color} 0%, ${color}CC 35%, transparent 100%)`,
          filter: "blur(40px)",
          opacity: el.opacity ?? 1,
        }}
      />
    );
  }
  if (el.shape === "burst") {
    return (
      <svg viewBox="0 0 120 120" width="100%" height="100%" preserveAspectRatio="none" aria-hidden style={{ opacity: el.opacity ?? 1 }}>
        <path d={FLAT_BURST_PATH} fill={color} {...outline} />
      </svg>
    );
  }
  if (el.shape === "asterisk") {
    return (
      <svg viewBox="0 0 120 120" width="100%" height="100%" aria-hidden style={{ opacity: el.opacity ?? 1 }}>
        {[0, 60, 120].map(a => (
          <rect key={a} x="50" y="4" width="20" height="112" rx="3" fill={color} transform={`rotate(${a} 60 60)`} {...outline} />
        ))}
      </svg>
    );
  }

  if (el.shape === "arrow") {
    return (
      <svg viewBox="0 0 220 80" width="100%" height="100%" fill="none" stroke={color} strokeWidth={el.borderWidth ?? SHAPE_STROKE_WIDTH.arrow} strokeLinecap="round" strokeLinejoin="round" style={{ opacity, overflow: "visible" }}>
        <path d="M14 54 C 72 18, 138 18, 198 42" />
        <path d="M168 18 L 202 43 L 166 64" />
      </svg>
    );
  }
  if (el.shape === "underline") {
    return (
      <svg viewBox="0 0 320 26" width="100%" height="100%" fill="none" stroke={color} strokeWidth={el.borderWidth ?? SHAPE_STROKE_WIDTH.underline} strokeLinecap="round" style={{ opacity, overflow: "visible" }}>
        <path d="M8 17 Q 162 4 312 15" />
      </svg>
    );
  }
  if (el.shape === "quote-mark") {
    return (
      <svg viewBox="0 0 120 88" width="100%" height="100%" fill={color} style={{ opacity: el.opacity ?? 1, overflow: "visible" }}>
        <path {...outline} d="M31 84C14 84 4 71 4 53C4 30 20 12 48 4L53 16C34 23 26 34 25 46C27 45 31 44 35 44C47 44 55 52 55 64C55 76 45 84 31 84ZM93 84C76 84 66 71 66 53C66 30 82 12 110 4L115 16C96 23 88 34 87 46C89 45 93 44 97 44C109 44 117 52 117 64C117 76 107 84 93 84Z" />
      </svg>
    );
  }
  if (el.shape === "badge-star") {
    return (
      <svg viewBox="0 0 120 120" width="100%" height="100%" style={{ opacity, overflow: "visible", filter: builtIn("drop-shadow(5px 5px 0px #120E1A)") }}>
        <path
          d={STARBURST_PATH}
          fill={color}
          stroke={el.borderColor ? resolveColor(el.borderColor, palette, slideBg) : "#120E1A"}
          strokeWidth={el.borderWidth ?? 3.5}
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (el.shape === "frame") {
    const r = el.radius ?? 22;
    const fw = el.borderWidth ?? SHAPE_STROKE_WIDTH.frame!;
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          position: "relative",
          boxSizing: "border-box",
          border: `${fw}px solid ${color}`,
          borderRadius: el.arch ? archRadius(el.w, r) : `${r}px`,
          opacity: el.opacity ?? 0.16,
          pointerEvents: "none",
        }}
      >
        {el.single ? null : <div
          style={{
            position: "absolute",
            inset: 8 + fw,
            border: `${Math.max(1, fw / 2)}px solid ${color}`,
            borderRadius: el.arch ? archRadius(el.w - 16 - 4 * fw, Math.max(8, r - 8)) : `${Math.max(8, r - 8)}px`,
          }}
        />}
      </div>
    );
  }
  if (el.shape === "notebook-margin") {
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          boxSizing: "border-box",
          borderLeft: `${el.borderWidth ?? SHAPE_STROKE_WIDTH["notebook-margin"]}px solid ${color}`,
          borderRight: `${el.borderWidth === undefined ? 1 : Math.max(1, el.borderWidth * 0.4)}px solid ${color}`,
          opacity: el.opacity ?? 0.32,
        }}
      />
    );
  }
  if (el.shape === "line") {
    if (el.borderWidth !== undefined) {
      const vertical = el.h > el.w;
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", opacity }}>
          <div
            style={{
              width: vertical ? Math.max(1, el.borderWidth) : "100%",
              height: vertical ? "100%" : Math.max(1, el.borderWidth),
              background: color,
              borderRadius: 99,
            }}
          />
        </div>
      );
    }
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          minHeight: Math.min(el.h, 2),
          background: color,
          opacity: el.opacity ?? 1,
          borderRadius: 99,
        }}
      />
    );
  }
  if (el.shape === "tape") {
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: color,
          opacity: el.opacity ?? 0.8,
          borderRadius: 3,
          borderLeft: "2px dashed rgba(18,14,26,0.16)",
          borderRight: "2px dashed rgba(18,14,26,0.16)",
          boxShadow: "0 4px 12px rgba(18,14,26,0.12)",
        }}
      />
    );
  }
  if (el.wave && (el.shape === "rect" || el.shape === "circle")) {
    return <div style={{ width: "100%", height: "100%", position: "relative", opacity }}><WavyBack el={el} fill={color} border={borderHex} oval={el.shape === "circle"} /></div>;
  }
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        boxSizing: "border-box",
        background: color,
        opacity: el.opacity ?? 1,
        borderRadius: el.shape === "circle" ? (el.oval ? "50%" : "9999px") : el.arch ? archRadius(el.w, el.radius ?? 0) : `${el.radius ?? 24}px`,
        ...edgeCss(el.borderWidth, borderHex, el.dash),
        boxShadow: shadowCss(el.shadow),
      }}
    />
  );
}

function IconArtwork({ el, palette, slideBg }: { el: CanvasIconEl; palette: SocialPalette; slideBg: string }) {
  const mainColor = resolveColor(el.color, palette, slideBg);
  const secondaryColor = el.accentColor
    ? resolveColor(el.accentColor, palette, slideBg)
    : resolveColor("accent", palette, slideBg);
  const isFill = el.fillMode === "fill";
  const sw = el.strokeWidth ?? 1.9;

  return (
    <svg
      viewBox={el.viewBox || "0 0 24 24"}
      width="100%"
      height="100%"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: "block", opacity: el.opacity ?? 1 }}
      aria-hidden
    >
      {el.paths.map((d, idx) => (
        <path
          key={idx}
          d={d}
          fill={isFill ? mainColor : "none"}
          stroke={isFill ? "none" : mainColor}
          strokeWidth={isFill ? 0 : sw}
        />
      ))}
      {el.accentPaths?.map((d, idx) => (
        <path
          key={`a_${idx}`}
          d={d}
          fill={isFill ? secondaryColor : `${secondaryColor}26`}
          stroke={isFill ? "none" : secondaryColor}
          strokeWidth={isFill ? 0 : sw}
        />
      ))}
    </svg>
  );
}

/** Espaço de foto ainda sem foto: os objetos do nicho posados sobre um fundo da paleta. */
function ObjectPhoto({ el, palette, objects, interactive }: { el: CanvasImageEl; palette: SocialPalette; objects: NicheObject[]; interactive: boolean }) {
  const free = el.fit === "contain";
  const bg = resolveColor("accentSoft", palette);
  const border = el.borderWidth ? `${el.borderWidth}px solid ${resolveColor(el.borderColor ?? "white", palette)}` : undefined;
  const side = Math.min(el.w, el.h);
  const [hero, ...rest] = objects;
  const big = side * (free ? 0.98 : rest.length ? 0.7 : 0.78);
  const small = side * 0.36;
  const at = (x: number, y: number, s: number, r: number): CSSProperties => ({ position: "absolute", left: x - s / 2, top: y - s / 2, width: s, height: s, transform: `rotate(${r}deg)` });
  const { w, h } = el;
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", boxSizing: "border-box", overflow: free ? "visible" : "hidden", borderRadius: el.mask === "circle" || el.mask === "oval" ? "50%" : (el.radius ?? 0), background: free ? undefined : bg, border, boxShadow: free ? undefined : shadowCss(el.shadow) }}>
      {free ? null : <div style={{ position: "absolute", left: "-20%", right: "-20%", top: "64%", bottom: "-40%", background: "rgba(20,12,18,0.09)", borderRadius: "50% 50% 0 0 / 22% 22% 0 0" }} />}
      {rest[0] && !free ? <div style={at(w * 0.2, h * 0.28, small, -14)}><ObjectSticker object={rest[0]} main="primary" soft="accent" palette={palette} /></div> : null}
      {rest[1] && !free ? <div style={at(w * 0.82, h * 0.26, small * 0.92, 12)}><ObjectSticker object={rest[1]} main="accent" soft="surface" palette={palette} /></div> : null}
      <div style={at(w * 0.5, h * (free ? 0.5 : 0.57), big, -5)}><ObjectSticker object={hero!} main="accent" soft={free ? "accentSoft" : "surface"} palette={palette} /></div>
      {interactive ? (
        <span style={{ position: "absolute", left: "50%", bottom: 18, transform: "translateX(-50%)", whiteSpace: "nowrap", background: "#190701", color: "#FFFFFF", borderRadius: 999, padding: "10px 22px", fontFamily: FONT_STACK.sans, fontSize: 24, fontWeight: 700 }}>
          Pôr minha foto
        </span>
      ) : null}
    </div>
  );
}

/** Espaço de foto do pacote Ensaio: o objeto do nicho fotografado em estúdio, até a pessoa pôr a foto dela. */
function StudioPhoto({ el, palette, objects, interactive }: { el: CanvasImageEl; palette: SocialPalette; objects: NicheObject[]; interactive: boolean }) {
  const { w, h } = el;
  const full = h > 1200;
  const bg = resolveColor(el.artWall ?? (full ? "background" : "accentSoft"), palette);
  const onDark = contrastRatio(bg, "#FFFFFF") > 4.5;
  const [hero, second] = objects.filter(o => hasObjectPhoto(o.id));
  const big = full ? w * 0.72 : Math.min(w, h) * (h > w ? 0.92 : 0.86);
  const small = big * 0.56;
  const at = (x: number, y: number, s: number, r: number): CSSProperties => ({ position: "absolute", left: x - s / 2, top: y - s / 2, width: s, height: s, transform: `rotate(${r}deg)` });
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", borderRadius: el.mask === "circle" || el.mask === "oval" ? "50%" : (el.radius ?? 0), backgroundColor: bg, backgroundImage: studioWall(el.artWall ? 1.2 : full ? 0.8 : 0.66), boxShadow: shadowCss(el.shadow) }}>
      {second && !full && w > h * 0.7 ? <div style={at(w * 0.17, h * 0.6, small, -8)}><ObjectCutout id={second.id} onDark={onDark} /></div> : null}
      {hero ? <div style={at(w * (full ? 0.57 : 0.54), h * (full && !el.artWall ? 0.66 : full ? 0.43 : 0.54), big, 0)}><ObjectCutout id={hero.id} onDark={onDark} /></div> : null}
      {/* eslint-disable-next-line @next/next/no-img-element -- a arte é exportada em PNG a partir do DOM */}
      <img src="/studio-resources/luz/janela.webp" alt="" draggable={false} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.45 }} />
      {interactive ? (
        <span style={{ position: "absolute", left: "50%", bottom: full && el.artWall ? "47%" : full ? 130 : 18, transform: "translateX(-50%)", whiteSpace: "nowrap", background: "#190701", color: "#FFFFFF", borderRadius: 999, padding: "10px 22px", fontFamily: FONT_STACK.sans, fontSize: 24, fontWeight: 700 }}>
          Pôr minha foto
        </span>
      ) : null}
    </div>
  );
}

export type TextSelectionRange = { elementId: string; start: number; end: number };

export default function CanvasSlideView({
  slide,
  index,
  total,
  handle,
  palette,
  aspect,
  theme,
  scale = 1,
  still = false,
  interactive = false,
  selectedElementId = null,
  selectedElementIds = [],
  multiSelectMode = false,
  editingElementId = null,
  showSafeGuides = false,
  onSelectElement,
  onChangeSelection,
  onStartEditing,
  onStopEditing,
  onChangeElement,
  onPickImage,
  onSelectionRange,
  fineEdit = null,
  onFineEdit,
  drawMode = null,
  onDrawPath,
}: {
  slide: CanvasSlide;
  index: number;
  total: number;
  handle: string;
  palette: SocialPalette;
  aspect: StudioAspect;
  theme?: Pick<SocialTheme, "displayFont" | "showSlideNumbers" | "showFooterHandle" | "logo" | "signature"> | null;
  scale?: number;
  /** Miniatura: quem desenha já carregou as fontes usadas (`SlideArt`), sem baixar as famílias inteiras. */
  still?: boolean;
  interactive?: boolean;
  selectedElementId?: string | null;
  selectedElementIds?: string[];
  multiSelectMode?: boolean;
  editingElementId?: string | null;
  showSafeGuides?: boolean;
  onSelectElement?: (id: string | null, options?: { toggle?: boolean; keepGroup?: boolean }) => void;
  onChangeSelection?: (elements: CanvasElement[], recordHistory: boolean) => void;
  onStartEditing?: (id: string) => void;
  onStopEditing?: () => void;
  onChangeElement?: (id: string, patch: Partial<CanvasElement>, recordHistory: boolean) => void;
  onPickImage?: (id: string, currentSrc: string) => void;
  onSelectionRange?: (range: TextSelectionRange | null) => void;
  /** Ajuste fino do elemento selecionado: letra a letra (texto desenhado) ou ponto a ponto (traço). */
  fineEdit?: FineEdit | null;
  onFineEdit?: (next: FineEdit) => void;
  /** Caneta ativa: arrastar na arte desenha um traço em vez de mover elementos. */
  drawMode?: PenMode | null;
  /** Recebe cada traço desenhado (um traço = um passo de desfazer). */
  onDrawPath?: (el: CanvasPathEl) => void;
}) {
  const { width: W, height: H } = CANVAS_SIZE[aspect];
  const rootRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const textChanged = useRef(false);
  const [dragging, setDragging] = useState(false);
  /** Linhas de alinhamento mostradas enquanto o elemento está grudado nelas. */
  const [guides, setGuides] = useState<SnapGuide[]>([]);

  const dragRef = useRef<{
    id: string;
    kind: HandleKind;
    startClientX: number;
    startClientY: number;
    startBox: { x: number; y: number; w: number; h: number; rotation: number };
    fullBleed: boolean;
    moved: boolean;
    groupBase?: CanvasElement[];
    groupIds?: string[];
    snap: SnapTargets;
  } | null>(null);

  const groupResizeRef = useRef<{
    startX: number;
    startY: number;
    base: CanvasElement[];
    ids: string[];
    bounds: SelectionBounds;
    moved: boolean;
  } | null>(null);
  const selectionBox = interactive ? selectedBounds(slide.elements, selectedElementIds) : null;
  const selectionGroupId = slide.elements.find(el => el.id === selectedElementIds[0])?.groupId;
  const selectionIsGroup = Boolean(selectionGroupId) && selectedElementIds.length > 1
    && selectedElementIds.every(id => slide.elements.find(el => el.id === id)?.groupId === selectionGroupId);

  useEffect(() => {
    textChanged.current = false;
    if (editingElementId && textareaRef.current) {
      textareaRef.current.focus();
      const len = textareaRef.current.value.length;
      textareaRef.current.setSelectionRange(len, len);
    }
  }, [editingElementId]);

  // Fontes do Google Fonts escolhidas no editor: carregam sob demanda.
  useWebFonts(
    still ? [] : slide.elements.flatMap(el => (el.type === "text" && el.webFont ? [{ family: el.webFont, styles: el.webFontStyles }] : [])),
  );

  const slideBg = resolveColor(slide.background, palette);
  const slideContrast = resolveColor("contrast", palette, slideBg);

  function beginDrag(e: ReactPointerEvent, el: CanvasElement, kind: HandleKind) {
    if (!interactive || editingElementId === el.id) return;
    e.stopPropagation();
    e.preventDefault();
    // FigCraft's Shift-toggle pattern, also available through the explicit mobile mode.
    if (kind === "move" && (e.shiftKey || e.metaKey || e.ctrlKey || multiSelectMode)) {
      onSelectElement?.(el.id, { toggle: true });
      return;
    }
    // Um membro de grupo arrasta o grupo todo, mesmo antes de a seleção ser atualizada.
    const members = el.groupId ? slide.elements.filter(x => x.groupId === el.groupId).map(x => x.id) : [el.id];
    const inSelection = selectedElementIds.length > 1 && selectedElementIds.includes(el.id);
    const inGroup = kind === "move" && (inSelection || members.length > 1);
    const dragIds = inSelection ? [...new Set([...selectedElementIds, ...members])] : members;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    onSelectElement?.(el.id, { keepGroup: inGroup });
    dragRef.current = {
      id: el.id,
      kind,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startBox: { x: el.x, y: el.y, w: el.w, h: el.h, rotation: el.rotation },
      fullBleed: el.type === "image" && el.x === 0 && el.y === 0 && el.w === W && el.h === H,
      moved: false,
      groupBase: inGroup ? slide.elements : undefined,
      groupIds: inGroup ? dragIds : undefined,
      snap: snapTargets(slide.elements, inGroup ? dragIds : [el.id], aspect),
    };
    setDragging(true);
  }

  function moveDrag(e: ReactPointerEvent) {
    const d = dragRef.current;
    if (!d || !onChangeElement) return;
    const dx = (e.clientX - d.startClientX) / (scale || 1);
    const dy = (e.clientY - d.startClientY) / (scale || 1);
    if (!d.moved && Math.hypot(e.clientX - d.startClientX, e.clientY - d.startClientY) < 3) return;
    const recordHistory = !d.moved;
    d.moved = true;

    // Ctrl/Cmd durante o arrasto solta o elemento das linhas, para ajuste fino.
    const snapping = !(e.ctrlKey || e.metaKey);
    const threshold = SNAP_SCREEN_PX / (scale || 1);

    if (d.groupBase && d.groupIds && d.kind === "move" && onChangeSelection) {
      const ids = d.groupIds;
      const start = snapping ? selectedBounds(d.groupBase.filter(el => !el.locked), ids, 1) : null;
      const snapped = start ? snapMove({ ...start, x: start.x + dx, y: start.y + dy }, d.snap, threshold) : null;
      const next = moveSelectedElements(
        d.groupBase, ids, start && snapped ? snapped.x - start.x : dx, start && snapped ? snapped.y - start.y : dy, aspect,
      );
      const end = start ? selectedBounds(next.filter(el => !el.locked), ids, 1) : null;
      setGuides(end ? snapGuides(end, d.snap) : []);
      onChangeSelection(next, recordHistory);
      return;
    }

    const s = d.startBox;
    if (d.kind === "rotate") {
      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect) return;
      const cx = rect.left + (s.x + s.w / 2) * scale;
      const cy = rect.top + (s.y + s.h / 2) * scale;
      let deg = Math.round((Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI + 90);
      if (deg > 180) deg -= 360;
      if (Math.abs(deg) <= 2) deg = 0;
      onChangeElement(d.id, { rotation: deg }, recordHistory);
      return;
    }

    if (d.kind === "move") {
      if (d.fullBleed) return;
      const mover = slide.elements.find(x => x.id === d.id), horizon = mover && horizonOf(mover);
      if (horizon !== undefined) {
        // Quem anda pela sala encolhe ao subir e cresce ao descer, com os pés onde a pessoa soltou.
        setGuides([]);
        onChangeElement(d.id, clampToMargin(walk(s, horizon, dx, dy), aspect), recordHistory);
        return;
      }
      const free = { x: s.x + dx, y: s.y + dy, w: s.w, h: s.h };
      const rotated = Boolean(s.rotation);
      const clamped = clampToMargin(snapping ? snapMove(free, d.snap, threshold, rotated) : free, aspect);
      setGuides(snapping ? snapGuides(clamped, d.snap, { rotated }) : []);
      onChangeElement(d.id, { x: clamped.x, y: clamped.y }, recordHistory);
      return;
    }

    const MIN_W = 90;
    const MIN_H = 44;
    let { x, y, w, h } = s;
    if (d.kind.includes("e")) w = Math.max(MIN_W, s.w + dx);
    if (d.kind.includes("s")) h = Math.max(MIN_H, s.h + dy);
    if (d.kind.includes("w")) {
      const nextW = Math.max(MIN_W, s.w - dx);
      x = s.x + (s.w - nextW);
      w = nextW;
    }
    if (d.kind.includes("n")) {
      const nextH = Math.max(MIN_H, s.h - dy);
      y = s.y + (s.h - nextH);
      h = nextH;
    }
    // Com o elemento girado, as bordas não são paralelas às linhas.
    const snapEdges = snapping && !s.rotation;
    const clamped = clampToMargin(snapEdges ? snapResize({ x, y, w, h }, d.kind, d.snap, threshold, { w: MIN_W, h: MIN_H }) : { x, y, w, h }, aspect);
    setGuides(snapEdges ? snapGuides(clamped, d.snap, { handle: d.kind }) : []);
    onChangeElement(d.id, clamped, recordHistory);
  }

  function endDrag(e: ReactPointerEvent, el: CanvasElement) {
    const d = dragRef.current;
    if (!d) return;
    const wasSelected = selectedElementId === el.id;
    const moved = d.moved;
    dragRef.current = null;
    setDragging(false);
    setGuides([]);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }

    if (!moved && selectedElementIds.length <= 1 && d.kind === "move" && el.type === "text" && el.role !== "chrome" && wasSelected) {
      onStartEditing?.(el.id);
    }
    if (!moved && selectedElementIds.length <= 1 && el.type === "image" && !el.src) {
      onPickImage?.(el.id, el.src);
    }
  }

  function startGroupResize(e: ReactPointerEvent) {
    if (!selectionBox || !onChangeSelection || selectedElementIds.length < 2) return;
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    groupResizeRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      base: slide.elements,
      ids: [...selectedElementIds],
      bounds: selectionBox,
      moved: false,
    };
    setDragging(true);
  }

  function moveGroupResize(e: ReactPointerEvent) {
    const d = groupResizeRef.current;
    if (!d || !onChangeSelection) return;
    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 3) return;
    const recordHistory = !d.moved;
    d.moved = true;
    const dx = (e.clientX - d.startX) / (scale || 1);
    const dy = (e.clientY - d.startY) / (scale || 1);
    const factor = Math.max(.05, 1 + ((dx / Math.max(d.bounds.w, 1)) + (dy / Math.max(d.bounds.h, 1))) / 2);
    onChangeSelection(scaleSelectedElements(d.base, d.ids, factor, aspect), recordHistory);
  }

  function endGroupResize(e: ReactPointerEvent) {
    groupResizeRef.current = null;
    setDragging(false);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch { /* pointer capture may already have been released */ }
  }

  function renderTextElement(el: CanvasTextEl, zIdx: number, lineOnly = false) {
    if (el.role === "chrome") {
      if (el.text.includes("{{handle}}") && theme?.showFooterHandle === false) return null;
      if (el.text.includes("{{counter}}") && theme?.showSlideNumbers === false) return null;
    }
    const signature = el.role === "chrome" && el.text.includes("{{handle}}") ? signatureOf(theme) : null;
    const resolved = fillPlaceholders(el.text, { handle: signature && !signature.handle ? "" : handle, index, total });
    if (!interactive && el.role === "chrome" && !resolved.trim() && !signature?.logo) return null;

    const parentBg = resolveParentSurface(slide.elements, zIdx, el, palette, slideBg);
    const fillHex = el.fill ? resolveColor(el.fill, palette, parentBg) : "transparent";
    const behind = fillHex !== "transparent" ? fillHex : el.plate && el.warp ? resolveColor(el.plate, palette, parentBg) : parentBg;
    const textHex = resolveColor(el.color, palette, behind);
    const borderHex = el.borderWidth ? resolveColor(el.borderColor ?? "black", palette, parentBg) : undefined;

    const tone = signature?.logo ? logoTone(signature.logo.ink, behind) : "own";
    const logoMark = signature?.logo ? (
      // eslint-disable-next-line @next/next/no-img-element -- a arte é exportada como imagem; o otimizador do Next não entra aqui
      <img
        src={signature.logo.src}
        alt=""
        draggable={false}
        style={{
          display: "inline-block",
          verticalAlign: "middle",
          // Símbolo quadrado aparece maior que logotipo comprido, para os dois terem o mesmo peso.
          height: signature.logo.ratio > 2.2 ? "1.5em" : "2.1em",
          width: "auto",
          maxWidth: "9em",
          objectFit: "contain",
          margin: `-0.7em ${resolved.trim() ? "0.5em" : "0"} -0.7em 0`,
          borderRadius: signature.logo.ink ? 0 : "0.35em",
          filter: tone === "white" ? "brightness(0) invert(1)" : tone === "black" ? "brightness(0)" : undefined,
        }}
      />
    ) : null;

    // Highlight color: warm mustard marker on light and dark surfaces; invert only on yellow/mustard fills
    const onYellow = ["#e5b314", "#f8e07a", "#f5bd1f"].includes(behind.toLowerCase());
    const customMark = el.markColor ? resolveColor(el.markColor, palette, behind) : null;
    const markBg = customMark && customMark !== "transparent" ? customMark : onYellow ? "#120E1A" : "#F5C836";
    const markInk = customMark && customMark !== "transparent" ? resolveColor("contrast", palette, customMark) : onYellow ? "#FFFFFF" : "#120E1A";

    const resolvedFont = renderFont(el, slide.layoutId, theme?.displayFont);
    const cols = el.columns && el.columns > 1 && el.variant === "plain" && !el.list ? el.columns : 1;
    // Em colunas, o texto tem a largura de uma e a altura de todas somadas.
    const fontSize = autoFitFontSize({ ...el, font: resolvedFont, ...(cols > 1 ? { w: (el.w * 0.94) / cols, h: el.h * cols } : {}) }, resolved || el.text);
    const runColor = (c: CanvasColor) => resolveColor(c, palette, behind);
    const slabCss = el.slab ? `0 ${el.slab}px 0 ${resolveColor(el.borderColor ?? "contrast", palette, parentBg)}` : undefined;
    const isEditing = interactive && editingElementId === el.id;
    const isDisplay = !el.webFont && (resolvedFont === "display" || resolvedFont === "condensed");
    // Archivo Black only ships weight 400; never apply synthetic bold smearing.
    // Fonte do Google: o peso mais próximo que a família tem.
    const fontWeight = el.webFont ? nearestWeight(webFontWeights(el.webFontStyles), el.weight || 400) : isDisplay ? 400 : el.weight;

    const tracking =
      el.letterSpacing !== undefined && Number.isFinite(el.letterSpacing)
        ? `${el.letterSpacing}em`
        : el.role === "chrome"
        ? "0.02em"
        : el.upper && el.variant === "pill"
          ? "0.07em"
          : el.upper && resolvedFont === "condensed"
            ? "0.005em"
            : el.upper && isDisplay
            ? "-0.015em"
            : resolvedFont === "mono"
              ? "-0.01em"
            : el.upper
              ? "0.05em"
              : resolvedFont === "serif"
                ? "-0.024em"
                : isDisplay
                  ? "-0.02em"
                  : "-0.012em";

    const hugActive = Boolean(el.hug && (el.variant === "pill" || el.variant === "tarja" || el.variant === "label") && !isEditing);

    const wavy = Boolean(el.wave) && el.variant === "card" && !isEditing;
    const surfaceDecoration: CSSProperties =
      el.variant === "pill"
        ? {
            background: fillHex,
            borderRadius: 999,
            padding: "11px 26px",
            ...edgeCss(el.borderWidth, borderHex, el.dash),
            boxShadow: slabCss ?? shadowCss(el.shadow),
          }
        : el.variant === "tarja"
          ? {
              background: fillHex,
              borderRadius: 14,
              padding: "16px 28px",
              ...edgeCss(el.borderWidth, borderHex, el.dash),
              boxShadow: slabCss ?? shadowCss(el.shadow, "0 10px 26px rgba(18,14,26,0.14)"),
            }
          : el.variant === "note"
            ? {
                position: "relative",
                background: fillHex || "#F8E07A",
                borderRadius: "6px 6px 28px 6px",
                padding: "38px 40px",
                ...edgeCss(el.borderWidth, borderHex, el.dash),
                boxShadow: shadowCss(el.shadow, "0 20px 38px rgba(18,14,26,0.22)"),
              }
            : el.variant === "card"
              ? {
                  background: wavy ? undefined : fillHex,
                  borderRadius: wavy ? undefined : el.oval ? "50%" : el.corner ?? 24,
                  padding: el.boxPad !== undefined ? el.boxPad : "26px 32px",
                  ...(wavy ? {} : edgeCss(el.borderWidth, borderHex, el.dash)),
                  boxShadow: wavy ? undefined : slabCss ?? shadowCss(el.shadow),
                }
              : el.variant === "bubble"
                ? {
                    position: "relative",
                    padding:
                      el.bubbleTail === false
                        ? "22px 30px"
                        : (el.bubbleSide ?? "left") === "left"
                          ? `22px 30px 22px ${30 + BUBBLE_TAIL}px`
                          : `22px ${30 + BUBBLE_TAIL}px 22px 30px`,
                  }
              : el.variant === "marker"
                ? {
                    background: fillHex,
                    borderLeft: `8px solid ${resolveColor("accent", palette, parentBg)}`,
                    borderRadius: "0 18px 18px 0",
                    padding: "20px 26px",
                    boxShadow: slabCss ?? shadowCss(el.shadow),
                  }
                : el.variant === "label"
                  ? {
                      background: fillHex,
                      borderRadius: 0,
                      padding: "10px 20px",
                      ...edgeCss(el.borderWidth, borderHex, el.dash),
                      boxShadow: slabCss ?? shadowCss(el.shadow),
                    }
                  : {};

    const typographyStyle: CSSProperties = {
      fontFamily: el.webFont ? webFontStack(el.webFont, FONT_STACK[resolvedFont]) : FONT_STACK[resolvedFont],
      fontSize: `${fontSize}px`,
      fontWeight,
      fontStyle: el.italic ? "italic" : "normal",
      textTransform: el.upper ? "uppercase" : "none",
      lineHeight: el.lineHeight ?? 1.2,
      letterSpacing: tracking,
      color: lineOnly ? "transparent" : textHex,
      WebkitTextFillColor: lineOnly ? "transparent" : undefined,
      WebkitTextStroke: lineOnly ? `${FRONT_LINE}px ${textHex}` : undefined,
      textAlign: el.justify ? "justify" : el.align,
      textAlignLast: el.justify === "spread" ? "justify" : undefined,
      wordBreak: "break-word",
      whiteSpace: "pre-wrap",
      textWrap: el.measured && !isEditing && !mustWrap(el, resolved || el.text, fontSize) ? "nowrap" : fontSize >= 48 && !el.justify && !el.list ? "balance" : undefined,
      fontVariantNumeric: el.role === "chrome" || el.role === "step" ? "tabular-nums" : undefined,
    };

    if (isEditing) {
      return (
        <textarea
          ref={textareaRef}
          aria-label="Editar texto na arte"
          value={el.text}
          onChange={e => {
            onChangeElement?.(el.id, { text: e.target.value }, !textChanged.current);
            textChanged.current = true;
          }}
          onSelect={e => {
            const t = e.currentTarget;
            onSelectionRange?.({ elementId: el.id, start: t.selectionStart, end: t.selectionEnd });
          }}
          onBlur={() => onStopEditing?.()}
          onKeyDown={e => {
            if (e.key === "Escape") {
              e.preventDefault();
              onStopEditing?.();
            }
          }}
          style={{
            width: "100%",
            height: "100%",
            boxSizing: "border-box",
            ...typographyStyle,
            ...surfaceDecoration,
            border: "none",
            outline: "none",
            resize: "none",
            overflow: "hidden",
            cursor: "text",
            background: fillHex !== "transparent" ? fillHex : "rgba(0,0,0,0.06)",
          }}
        />
      );
    }

    if (hugActive) {
      return (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: el.align === "center" ? "center" : el.align === "right" ? "flex-end" : "flex-start",
          }}
        >
          <div
            style={{
              boxSizing: "border-box",
              width: "fit-content",
              maxWidth: "100%",
              maxHeight: "100%",
              overflow: logoMark ? "visible" : "hidden",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              ...typographyStyle,
              ...surfaceDecoration,
            }}
          >
            <span>
              {logoMark}
              {el.prefix ? <span style={{ marginRight: 6 }}>{el.prefix}</span> : null}
              <RichRuns text={resolved} markBg={markBg} markInk={markInk} isDisplay={isDisplay} runColor={runColor} />
            </span>
          </div>
        </div>
      );
    }

    // Balão de mensagem: o desenho fica atrás da caixa de texto, fora do `overflow: hidden` (a sombra não é cortada).
    const withBubble = (content: ReactNode) =>
      wavy ? (
        <div style={{ position: "relative", width: "100%", height: "100%" }}>
          <WavyBack el={el} fill={fillHex} border={borderHex} oval={el.oval} />
          <div style={{ position: "absolute", inset: 0 }}>{content}</div>
        </div>
      ) : el.variant === "bubble" ? (
        <div style={{ position: "relative", width: "100%", height: "100%" }}>
          <BubbleBack el={el} fill={fillHex} border={borderHex} />
          <div style={{ position: "absolute", inset: 0 }}>{content}</div>
        </div>
      ) : (
        content
      );

    const boxStyle: CSSProperties = {
      width: "100%",
      height: "100%",
      overflow: el.measured || logoMark ? "visible" : "hidden",
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      justifyContent:
        el.variant === "pill" || el.variant === "tarja" || el.variant === "card" || el.variant === "note" || el.variant === "marker" || el.variant === "label" || el.variant === "bubble"
          ? "center"
          : "flex-start",
      alignItems: el.align === "center" ? "center" : el.align === "right" ? "flex-end" : "stretch",
      ...typographyStyle,
      ...surfaceDecoration,
    };

    if (el.list) {
      const lines = resolved
        .split("\n")
        .map(l => l.replace(/^[•\-–✓✔️]\s*/, "").trim())
        .filter(Boolean);
      const bulletHex =
        contrastRatio(resolveColor("accent", palette, behind), behind) >= 3.2
          ? resolveColor("accent", palette, behind)
          : textHex;
      return withBubble(
        <div style={{ ...boxStyle, justifyContent: "center", gap: `${Math.round(fontSize * 0.34)}px` }}>
          {lines.map((line, li) => (
            <div key={li} style={{ display: "flex", alignItems: "flex-start", gap: "16px", textAlign: "left" }}>
              <span
                style={{
                  flexShrink: 0,
                  fontWeight: 800,
                  color: bulletHex,
                }}
              >
                {el.list === "check" ? "✓" : el.list === "number" ? `${li + 1}.` : "•"}
              </span>
              <span style={{ flex: 1 }}>
                <RichRuns text={line} markBg={markBg} markInk={markInk} isDisplay={isDisplay} runColor={runColor} />
              </span>
            </div>
          ))}
        </div>,
      );
    }

    if (el.spread && el.variant === "plain" && !el.follow) {
      return (
        <div style={{ ...boxStyle, overflow: "visible", alignItems: "stretch" }}>
          {resolved.split("\n").map((line, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", whiteSpace: "nowrap" }}>
              {(line.match(/==.+?==\S*|\*\*.+?\*\*\S*|\S+/g) ?? []).map((word, k) => (
                <span key={k}><RichRuns text={word} markBg={markBg} markInk={markInk} isDisplay={isDisplay} runColor={runColor} /></span>
              ))}
            </div>
          ))}
        </div>
      );
    }

    if (el.variant === "words" || el.variant === "tags" || el.variant === "tiles" || el.variant === "beads" || el.variant === "beads3d") {
      return (
        <div style={{ ...boxStyle, overflow: "visible", justifyContent: "center" }}>
          <PieceText text={resolved} el={el} palette={palette} parentBg={parentBg} fontSize={fontSize} />
        </div>
      );
    }

    if (el.variant === "contour") {
      return (
        <div style={{ ...boxStyle, overflow: "visible" }}>
          {/* O contorno fica numa camada só dele: a linha de baixo não cobre a letra da linha de cima. */}
          <span style={{ position: "relative", display: "block", width: "100%" }}>
            <span aria-hidden style={{ position: "absolute", inset: 0, textShadow: contourShadow(fontSize, fillHex === "transparent" ? palette.surface : fillHex, el.borderWidth, el.borderWidth ? borderHex : undefined, el.rim, el.rimFlat) }}>
              <RichRuns text={resolved} markBg={markBg} markInk={markInk} isDisplay={isDisplay} runColor={runColor} />
            </span>
            <span style={{ position: "relative" }}><RichRuns text={resolved} markBg={markBg} markInk={markInk} isDisplay={isDisplay} runColor={runColor} /></span>
          </span>
        </div>
      );
    }

    if (el.variant === "highlight") {
      return (
        <div style={{ ...boxStyle, display: "block", padding: "6px 12px" }}>
          <span
            style={{
              background: fillHex,
              padding: "0.02em 0.24em",
              boxDecorationBreak: "clone",
              WebkitBoxDecorationBreak: "clone",
              boxShadow: shadowCss(el.shadow),
            }}
          >
            {el.prefix ? <span style={{ marginRight: 4 }}>{el.prefix}</span> : null}
            <RichRuns text={resolved} markBg={markBg} markInk={markInk} isDisplay={isDisplay} runColor={runColor} />
          </span>
        </div>
      );
    }

    if (el.follow && el.variant === "plain") {
      return <div style={{ ...boxStyle, overflow: "visible", position: "relative" }}><FollowText el={el} text={stripMarks(resolved).replace(/\s*\n\s*/g, " ")} tracking={el.letterSpacing ?? 0} /></div>;
    }

    if (el.sketch && el.variant === "plain") return <SketchText el={el} text={resolved} color={textHex} runColor={runColor} />;

    if (el.warp && el.variant === "plain") {
      return <div style={{ position: "relative", width: "100%", height: "100%" }}><WarpText el={el} text={resolved} color={textHex} runColor={runColor} line={lineOnly ? FRONT_LINE : undefined} plateHex={el.plate ? behind : undefined} /></div>;
    }

    if (el.arc && el.variant === "plain" && !resolved.includes("\n")) {
      return (
        <div style={{ ...boxStyle, overflow: "visible" }}>
          <ArcText el={el} text={stripMarks(resolved)} fontSize={fontSize} tracking={el.letterSpacing ?? 0} />
        </div>
      );
    }

    const price = el.price ? splitPrice(stripMarks(resolved)) : null;
    if (price) {
      const size = Math.min(el.size, el.w / priceEm(price, el.webFont, fontWeight, el.letterSpacing ?? 0));
      const node = <PriceText el={el} parts={price} weight={fontWeight} />;
      return withBubble(<div style={{ ...boxStyle, overflow: "visible", justifyContent: "center", fontSize: `${size}px` }}>{el.struck ? <Struck color={textHex} size={size}>{node}</Struck> : node}</div>);
    }

    const cap = (el.dropCap || el.swash) && el.variant === "plain" ? /^\p{L}/u.exec(resolved)?.[0] : undefined;
    const alt = altVoice(el);
    const mix = el.mix && el.variant === "plain" ? {
      kind: el.mix.kind,
      style: {
        fontFamily: el.mix.family ? webFontStack(el.mix.family, typographyStyle.fontFamily as string) : undefined,
        fontWeight: alt.weight, fontStyle: alt.italic ? "italic" : "normal",
      } as CSSProperties,
    } : undefined;
    const loose = Boolean(el.stagger || el.lineRule) && el.variant === "plain" && !el.list && !cap;
    const body = (
      <div style={boxStyle}>
        <span style={loose ? { display: "block", width: "100%" } : cols > 1 ? { display: "block", width: "100%", columnCount: cols, columnGap: "6%" } : undefined}>
          {cap && el.swash ? (
            <span style={{ fontFamily: webFontStack(el.swash.family, FONT_STACK.script), fontWeight: 400, fontStyle: "normal", fontSize: `${el.swash.scale ?? 1.4}em`, lineHeight: 0, letterSpacing: 0, marginRight: `${-SWASH_TUCK / (el.swash.scale ?? 1.4)}em` }}>
              {el.upper ? cap.toUpperCase() : cap}
            </span>
          ) : cap ? <DropCap el={el} letter={cap} fontSize={fontSize} fontFamily={typographyStyle.fontFamily as string} color={runColor("pop")} /> : null}
          {logoMark}
          {el.prefix ? <span style={{ marginRight: 4 }}>{el.prefix}</span> : null}
          {loose ? <LooseLines el={el} text={resolved} draw={l => <RichRuns mix={mix} text={l} markBg={markBg} markInk={markInk} isDisplay={isDisplay} runColor={runColor} />} /> : el.struck ? <Struck color={textHex} size={fontSize}><RichRuns text={resolved} markBg={markBg} markInk={markInk} isDisplay={isDisplay} runColor={runColor} /></Struck> : <RichRuns mix={mix} text={cap ? (el.swash ? resolved.slice(cap.length) : resolved.slice(cap.length).trimStart()) : resolved} markBg={markBg} markInk={markInk} isDisplay={isDisplay} runColor={runColor} />}
        </span>
        {el.variant === "note" ? (
          <span
            aria-hidden
            style={{
              position: "absolute",
              right: 0,
              bottom: 0,
              width: 30,
              height: 30,
              background: "linear-gradient(135deg, rgba(18,14,26,0.14) 0%, rgba(18,14,26,0.04) 50%, transparent 51%)",
              borderTopLeftRadius: 8,
              pointerEvents: "none",
            }}
          />
        ) : null}
      </div>
    );
    return withBubble(body);
  }

  function renderImageElement(el: CanvasImageEl) {
    const objects = el.src ? [] : (el.art ?? "").split(",").flatMap(id => nicheObjectById(id) ?? []);
    if (objects.length && el.artInk) return <InkPhoto el={el} palette={palette} objects={objects} interactive={Boolean(interactive)} />;
    if (objects.length && el.artPhoto) return <StudioPhoto el={el} palette={palette} objects={objects} interactive={Boolean(interactive)} />;
    if (objects.length) return <ObjectPhoto el={el} palette={palette} objects={objects} interactive={Boolean(interactive)} />;
    if (!el.src && el.mask) return <MaskedPhotoPlaceholder el={el} palette={palette} interactive={Boolean(interactive)} ink={slideContrast} />;
    if (!el.src) {
      if (!interactive) {
        return (
          <div
            style={{
              width: "100%",
              height: "100%",
              borderRadius: el.radius ?? 0,
              background: `linear-gradient(135deg, ${palette.primary} 0%, ${palette.accent} 100%)`,
              boxShadow: shadowCss(el.shadow),
            }}
          />
        );
      }
      return (
        <div
          style={{
            width: "100%",
            height: "100%",
            borderRadius: el.radius ?? 0,
            border: `4px dashed ${slideContrast}55`,
            background: `${slideContrast}12`,
            color: slideContrast,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
            padding: 32,
            boxSizing: "border-box",
            textAlign: "center",
            fontFamily: FONT_STACK.sans,
          }}
        >
          <span style={{ fontSize: 54, lineHeight: 1 }}>🖼️</span>
          <strong style={{ fontSize: 28 }}>Clique para escolher uma foto</strong>
        </div>
      );
    }

    return <CanvasImageArt el={el} palette={palette} />;
  }

  /** Brilho neon: duas sombras de luz em volta do desenho da letra. */
  function lit(el: CanvasTextEl, node: ReactNode): ReactNode {
    if (!el.glow) return node;
    const hex = resolveColor(el.glowColor ?? el.color, palette, slideBg), r = 4 + el.glow * 0.42;
    return <div style={{ width: "100%", height: "100%", filter: `drop-shadow(0 0 ${(r * 0.35).toFixed(1)}px ${hex}) drop-shadow(0 0 ${r.toFixed(1)}px ${hex})` }}>{node}</div>;
  }

  function art(el: CanvasElement, zIdx: number) {
    if (el.type === "shape") return <ShapeArtwork el={el} palette={palette} slideBg={slideBg} />;
    if (el.type === "path") return <PathArtwork el={el} palette={palette} slideBg={slideBg} hitArea={interactive && selectedElementId !== el.id && !selectedElementIds.includes(el.id)} />;
    if (el.type === "icon") return <IconArtwork el={el} palette={palette} slideBg={slideBg} />;
    return el.type === "image" ? renderImageElement(el) : editingElementId === el.id ? renderTextElement(el, zIdx) : lit(el, inked(el, renderTextElement(el, zIdx)));
  }

  const guidesVisible = interactive && (showSafeGuides || dragging);

  return (
    <div
      ref={rootRef}
      onPointerCancel={() => {
        dragRef.current = null;
        setDragging(false);
        setGuides([]);
      }}
      onPointerDown={e => {
        if (!interactive) return;
        if (e.target === rootRef.current) {
          onStopEditing?.();
          onSelectElement?.(null);
        }
      }}
      style={{
        width: `${W}px`,
        height: `${H}px`,
        position: "relative",
        overflow: "hidden",
        backgroundColor: slideBg,
        userSelect: "none",
        ...textureCss(slide.texture, slideContrast),
      }}
    >
      {slide.elements.map((el, zIdx) => {
        const isSelected = interactive && (selectedElementId === el.id || selectedElementIds.includes(el.id));
        const isEditing = interactive && editingElementId === el.id;
        const isFullBleedImg = el.type === "image" && el.x === 0 && el.y === 0 && el.w === W && el.h === H;
        // Só a primeira foto de página inteira é o fundo: a que vem depois (recorte na frente do texto) fica na ordem dela.
        const isBackdrop = isFullBleedImg && !slide.elements.slice(0, zIdx).some(b => b.type === "image" && b.x === 0 && b.y === 0 && b.w === W && b.h === H);
        // O recorte alinhado deixa o clique passar para a palavra e a foto; ele se escolhe na lista de camadas.
        const isClickThrough = el.type === "image" && !isSelected && isFrontCutout(el.src);
        const isPassiveDecor = isPassiveDecorEl(el);
        // Traço não selecionado: só a linha recebe clique (o miolo de um círculo não tapa o que está embaixo).
        const strokeOnlyHit = el.type === "path" && !isSelected;
        // Travado: o clique atravessa (só se escolhe pela lista de camadas) e nada o arrasta.
        const isLocked = interactive && Boolean(el.locked);
        const oneGroupSelected = Boolean(el.groupId) && selectedElementIds.length > 1
          && selectedElementIds.every(id => slide.elements.find(x => x.id === id)?.groupId === el.groupId);

        return (
          <div
            key={el.id}
            data-locked={isLocked ? "" : undefined}
            onPointerDown={isPassiveDecor || isLocked ? undefined : e => beginDrag(e, el, "move")}
            onPointerMove={isPassiveDecor || isLocked ? undefined : moveDrag}
            onPointerUp={isPassiveDecor || isLocked ? undefined : e => endDrag(e, el)}
            onDoubleClick={e => {
              if (!interactive || isPassiveDecor || isLocked) return;
              e.stopPropagation();
              if (multiSelectMode || (selectedElementIds.length > 1 && !oneGroupSelected)) return;
              if ((el.type === "text" && el.role !== "chrome") || el.type === "path") onStartEditing?.(el.id);
              if (el.type === "image") onPickImage?.(el.id, el.src);
            }}
            style={{
              position: "absolute",
              left: `${el.x}px`,
              top: `${el.y}px`,
              width: `${el.w}px`,
              height: `${el.h}px`,
              transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
              transformOrigin: "center center",
              zIndex: isBackdrop ? 0 : zIdx + 1,
              pointerEvents: isPassiveDecor || strokeOnlyHit || isClickThrough || isLocked ? "none" : undefined,
              cursor: !interactive ? "default" : isEditing ? "text" : isFullBleedImg ? "pointer" : "grab",
              touchAction: interactive && !isEditing ? "none" : undefined,
              outline: isSelected ? "3px dashed #FFFFFF" : undefined,
              boxShadow: isSelected ? "0 0 0 3px #190701" : undefined,
              borderRadius: isSelected ? 6 : undefined,
            }}
          >
            {isEditing ? null : echoes(readEcho(el.echo), () => art(el, zIdx))}
            {art(el, zIdx)}

            {isSelected && isLocked ? (
              <span
                aria-label="Elemento travado"
                style={{
                  position: "absolute", right: 12, top: 12,
                  background: "#190701", color: "#FFFFFF", borderRadius: 999,
                  border: "3px solid #FFFFFF", padding: "6px 14px",
                  fontFamily: FONT_STACK.sans, fontWeight: 700,
                  fontSize: Math.min(44, Math.max(18, 13 / (scale || 1))),
                  whiteSpace: "nowrap", boxShadow: "0 2px 8px rgba(0,0,0,.3)",
                }}
              >
                Travado
              </span>
            ) : null}

            {isSelected && !isLocked && selectedElementIds.length <= 1 && !isEditing && !isFullBleedImg ? (
              <>
                <div
                  onPointerDown={e => beginDrag(e, el, "rotate")}
                  onPointerMove={moveDrag}
                  onPointerUp={e => endDrag(e, el)}
                  title="Girar"
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: -54,
                    transform: "translateX(-50%)",
                    width: 36,
                    height: 36,
                    borderRadius: 999,
                    background: "#FFFFFF",
                    border: "3px solid #190701",
                    color: "#190701",
                    display: "grid",
                    placeItems: "center",
                    fontSize: 20,
                    fontWeight: 700,
                    cursor: "grab",
                    touchAction: "none",
                    boxShadow: "0 4px 14px rgba(0,0,0,0.22)",
                  }}
                >
                  ↻
                </div>

                {HANDLES.map(h => (
                  <div
                    key={h.id}
                    onPointerDown={e => beginDrag(e, el, h.id)}
                    onPointerMove={moveDrag}
                    onPointerUp={e => endDrag(e, el)}
                    style={{
                      position: "absolute",
                      left: h.left,
                      top: h.top,
                      transform: "translate(-50%, -50%)",
                      width: 22,
                      height: 22,
                      borderRadius: 999,
                      background: "#190701",
                      border: "3px solid #FFFFFF",
                      cursor: h.cursor,
                      touchAction: "none",
                      boxShadow: "0 2px 8px rgba(0,0,0,0.25)",
                    }}
                  />
                ))}
              </>
            ) : null}
          </div>
        );
      })}

      {/* O contorno passa por cima das fotos que cobrem a palavra; o que vem depois delas (cursiva, emoji) fica na frente. */}
      {slide.elements.map((el, zIdx) => (el.type === "text" && el.frontLine && editingElementId !== el.id ? (
        <div key={`linha-${el.id}`} aria-hidden style={{ position: "absolute", left: el.x, top: el.y, width: el.w, height: el.h, transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined, zIndex: frontLineLayer(slide.elements, zIdx), pointerEvents: "none", opacity: 0.9 }}>
          {renderTextElement(el, zIdx, true)}
        </div>
      ) : null))}

      {selectionBox ? (
        <div
          aria-label={`${selectedElementIds.length} elementos selecionados`}
          style={{
            position: "absolute",
            left: selectionBox.x,
            top: selectionBox.y,
            width: selectionBox.w,
            height: selectionBox.h,
            boxSizing: "border-box",
            border: "3px dashed #190701",
            boxShadow: "0 0 0 2px #ffffff",
            pointerEvents: "none",
            zIndex: 950,
          }}
        >
          <span style={{
            position: "absolute", left: 6, top: 6,
            background: "#190701", color: "white", borderRadius: 6,
            fontWeight: 700, padding: "5px 10px",
            fontSize: Math.min(52, Math.max(16, 12 / (scale || 1))),
            whiteSpace: "nowrap",
          }}>{selectionIsGroup ? "Grupo" : `${selectedElementIds.length} selecionados`}</span>
          <button type="button" title="Redimensionar elementos proporcionalmente"
            aria-label="Redimensionar seleção proporcionalmente"
            onPointerDown={startGroupResize}
            onPointerMove={moveGroupResize}
            onPointerUp={endGroupResize}
            onPointerCancel={endGroupResize}
            style={{
              position: "absolute", right: 0, bottom: 0,
              transform: "translate(50%, 50%)",
              width: Math.max(28, Math.round(44 / (scale || 1))),
              height: Math.max(28, Math.round(44 / (scale || 1))),
              borderRadius: 999, background: "#190701",
              border: "3px solid white", cursor: "nwse-resize",
              boxShadow: "0 2px 8px rgba(0,0,0,.3)",
              touchAction: "none", pointerEvents: "auto",
            }}
          />
        </div>
      ) : null}

      {interactive && fineEdit && !drawMode && !editingElementId ? slide.elements.filter(el => el.id === fineEdit.id && !el.locked).map(el => {
        const shared = { scale, pick: fineEdit.pick, onPick: (pick: string | null) => onFineEdit?.({ id: el.id, pick }), onChange: (patch: Partial<CanvasElement>, history: boolean) => onChangeElement?.(el.id, patch, history) };
        if (el.type === "text" && el.sketch) return <LetterOverlay key={el.id} el={el} {...shared} />;
        if (el.type === "text" && el.follow) return <PointOverlay key={el.id} el={followPath(el)} {...shared} onChange={(patch, history) => { const { d, ...box } = patch as Partial<CanvasPathEl>; onChangeElement?.(el.id, { ...box, ...(d ? { follow: d } : {}) }, history); }} />;
        return el.type === "path" ? <PointOverlay key={el.id} el={el} {...shared} /> : null;
      }) : null}

      {interactive && drawMode && onDrawPath ? (
        <DrawOverlay width={W} height={H} pen={drawMode} palette={palette} slideBg={slideBg} onStroke={onDrawPath} />
      ) : null}

      {guidesVisible ? (
        <div
          aria-hidden
          style={{
            position: "absolute",
            left: CANVAS_MARGIN,
            top: aspect === "story" ? STORY_SAFE.top : CANVAS_MARGIN,
            right: CANVAS_MARGIN,
            bottom: aspect === "story" ? STORY_SAFE.bottom : CANVAS_MARGIN,
            border: `3px dashed ${slideContrast}44`,
            borderRadius: 16,
            pointerEvents: "none",
            zIndex: 999,
          }}
        />
      ) : null}

      {interactive && guides.length ? (
        <svg
          aria-hidden
          data-snap-guides=""
          width={W}
          height={H}
          viewBox={`0 0 ${W} ${H}`}
          style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 1000 }}
        >
          {guides.map(g => {
            const line = g.axis === "x" ? { x1: g.at, x2: g.at, y1: g.from, y2: g.to } : { x1: g.from, x2: g.to, y1: g.at, y2: g.at };
            const width = 1.5 / (scale || 1);
            return (
              <g key={`${g.axis}${g.at}`}>
                <line {...line} stroke="#FFFFFF" strokeOpacity={0.85} strokeWidth={width * 2.4} />
                <line {...line} stroke="#D6006C" strokeWidth={width} />
              </g>
            );
          })}
        </svg>
      ) : null}
    </div>
  );
}
