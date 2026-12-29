import type { CSSProperties } from "react";
import { FONT_STACK, resolveColor, type CanvasShapeEl } from "@/lib/social/canvas";
import { nicheObjectById } from "@/lib/social/nicheObjects";
import type { SocialPalette } from "@/lib/social/types";
import { darkest } from "./darkest";
import { hasObjectPhoto, objectPhotoSrc } from "./EnsaioShapes";

/**
 * Peças do pacote Palavra de Ordem: xilogravura, impressão gasta, arame farpado, fita transparente e carimbo.
 * A xilogravura e as texturas são WebP só com o canal alfa (`scripts/objetos-3d/xilogravura.py` e
 * `impressao.py`), usados como máscara: a tinta é sempre a cor escolhida no editor.
 */

const mask = (src: string, color: string, size: string): CSSProperties => ({
  backgroundColor: color, WebkitMaskImage: `url("${src}")`, maskImage: `url("${src}")`, WebkitMaskSize: size, maskSize: size,
  WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat", WebkitMaskPosition: "center", maskPosition: "center",
});

/** Fio torcido com farpas a cada passo, seguindo pontos já amostrados. */
function wire(points: Array<[number, number]>, thick: number): { strands: string; barbs: string } {
  const strands = [0, 1].map(k => points.map(([x, y], i) => {
    const [ax, ay] = points[Math.max(0, i - 1)]!, [bx, by] = points[Math.min(points.length - 1, i + 1)]!;
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const off = Math.sin(i * 0.62 + k * Math.PI) * thick * 0.8;
    return `${i ? "L" : "M"}${(x - ((by - ay) / len) * off).toFixed(1)} ${(y + ((bx - ax) / len) * off).toFixed(1)}`;
  }).join("")).join("");
  let barbs = "";
  for (let i = 9; i < points.length - 4; i += 17) {
    const [x, y] = points[i]!, [bx, by] = points[i + 1]!;
    const turn = Math.atan2(by - y, bx - x);
    const spike = (a: number, l: number, shift: number) => {
      const cx = x + Math.cos(turn) * shift, cy = y + Math.sin(turn) * shift;
      barbs += `M${(cx - Math.cos(turn + a) * l).toFixed(1)} ${(cy - Math.sin(turn + a) * l).toFixed(1)}L${(cx + Math.cos(turn + a) * l).toFixed(1)} ${(cy + Math.sin(turn + a) * l).toFixed(1)}`;
    };
    spike(1.05, thick * 4.6, -thick * 0.9);
    spike(-0.95, thick * 4.2, thick * 0.9);
    spike(1.5, thick * 1.6, 0);
  }
  return { strands, barbs };
}
const STEP = 8;
function wirePoints(w: number, h: number, kind: string): Array<Array<[number, number]>> {
  const run = (from: [number, number], to: [number, number], sag: number): Array<[number, number]> => {
    const len = Math.hypot(to[0] - from[0], to[1] - from[1]), n = Math.max(8, Math.round(len / STEP));
    const nx = -(to[1] - from[1]) / len, ny = (to[0] - from[0]) / len;
    return Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n, s = Math.sin(t * Math.PI) * sag + Math.sin(t * 21) * 2.4;
      return [from[0] + (to[0] - from[0]) * t + nx * s, from[1] + (to[1] - from[1]) * t + ny * s];
    });
  };
  if (kind !== "moldura") return [run([0, h * 0.2], [w, h * 0.2], h * 0.6)];
  const m = 30, over = 26;
  return [run([m - over, m], [w - m + over, m], 5), run([w - m, m - over], [w - m, h - m + over], 5), run([w - m + over, h - m], [m - over, h - m], 5), run([m, h - m + over], [m, m - over], 5)];
}

export function CartazShapeArt({ el, palette, slideBg }: { el: CanvasShapeEl; palette: SocialPalette; slideBg: string }) {
  const { w, h } = el;
  const color = resolveColor(el.fill, palette, slideBg);
  const style: CSSProperties = { width: "100%", height: "100%", display: "block", opacity: el.opacity ?? 1 };
  switch (el.shape) {
    case "cut-object": {
      if (!hasObjectPhoto(el.glyph)) return null;
      const ink = el.borderColor ? resolveColor(el.borderColor, palette, slideBg) : darkest(palette);
      const layer: CSSProperties = { position: "absolute", width: "100%", height: "100%" };
      return (
        <div role="img" aria-label={nicheObjectById(el.glyph)?.label ?? ""} style={{ ...style, position: "relative" }}>
          {color !== "transparent" ? <div style={{ ...layer, ...mask(objectPhotoSrc(el.glyph), color, "contain"), left: "1%", top: "0.8%" }} /> : null}
          <div style={{ ...layer, ...mask(`/studio-resources/xilogravura/${el.glyph}.webp`, ink, "contain"), left: 0, top: 0 }} />
        </div>
      );
    }
    case "print-wear":
      return <div aria-hidden style={{ ...style, ...mask(`/studio-resources/impressao/${PRINTS.some(p => p.id === el.glyph) ? el.glyph : "nuvem"}.webp`, color, "100% 100%") }} />;
    case "barbed-wire": {
      const thick = el.borderWidth ?? 5;
      const runs = wirePoints(w, h, el.glyph || "fio").map(p => wire(p, thick));
      return (
        <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden style={{ ...style, overflow: "visible" }}>
          <path d={runs.map(r => r.strands).join("")} fill="none" stroke={color} strokeWidth={thick} strokeLinejoin="round" />
          <path d={runs.map(r => r.barbs).join("")} fill="none" stroke={color} strokeWidth={thick * 0.86} strokeLinecap="square" />
        </svg>
      );
    }
    case "clear-tape": {
      const teeth = (x: number, dir: number) => Array.from({ length: 9 }, (_, i) => `L${x + (i % 2 ? dir * 9 : 0)} ${((dir > 0 ? 8 - i : i) / 8) * h}`).join(" ");
      return (
        <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden style={{ ...style, overflow: "visible" }}>
          <path d={`M0 0 L${w} 0 ${teeth(w, -1)} L0 ${h} ${teeth(0, 1)} Z`} fill={color} fillOpacity={0.17} />
          <path d={`M14 3 H${w - 14} M14 ${h - 3} H${w - 14}`} stroke={color} strokeOpacity={0.42} strokeWidth={2.5} />
          <path d={`M${w * 0.06} ${h * 0.24} L${w * 0.44} ${h * 0.17} L${w * 0.4} ${h * 0.36} Z M${w * 0.58} ${h * 0.84} L${w * 0.95} ${h * 0.62} L${w * 0.9} ${h * 0.86} Z M${w * 0.7} ${h * 0.1} L${w * 0.74} ${h * 0.1} L${w * 0.66} ${h * 0.9} L${w * 0.63} ${h * 0.9} Z`} fill={color} fillOpacity={0.2} />
        </svg>
      );
    }
    case "ring-stamp": {
      const word = `${(el.glyph || "organizar e lutar").trim()} ★ `.toUpperCase();
      const id = `rs-${el.id}`;
      const loops = Math.max(1, Math.round(30 / word.length));
      return (
        <svg viewBox="0 0 200 200" aria-hidden style={{ ...style, overflow: "visible" }}>
          <circle cx={100} cy={100} r={96} fill="none" stroke={color} strokeWidth={5} />
          <circle cx={100} cy={100} r={60} fill="none" stroke={color} strokeWidth={3} />
          <path id={id} d="M100 100 m-71 0 a71 71 0 1 1 142 0 a71 71 0 1 1 -142 0" fill="none" />
          <text fill={color} fontSize={19} fontWeight={800} textLength={438} lengthAdjust="spacing" style={{ fontFamily: FONT_STACK.sans, whiteSpace: "pre" }}>
            <textPath href={`#${id}`}>{word.repeat(loops)}</textPath>
          </text>
          <path d="M100 62 L109 88 L137 88 L114.500 104 L123 130 L100 114 L77 130 L85.500 104 L63 88 L91 88 Z" fill={color} />
        </svg>
      );
    }
    default:
      return null;
  }
}

/** Texturas de impressão, com o nome do botão no editor. */
export const PRINTS = [
  { id: "nuvem", label: "Nuvem de spray" }, { id: "fumaca", label: "Fumaça" }, { id: "fotocopia", label: "Fotocópia" },
  { id: "riscos", label: "Riscos" }, { id: "respingo", label: "Respingo" }, { id: "papel-gasto", label: "Papel gasto" },
] as const;
