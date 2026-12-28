import { useId, type CSSProperties, type ReactElement } from "react";
import { veilCss, type VeilKind } from "@/lib/social/textureCss";
import { FONT_STACK, resolveColor, type CanvasShapeEl } from "@/lib/social/canvas";
import type { SocialPalette } from "@/lib/social/types";

/** Peças dos pacotes Letra à Mão, Papel Rasgado e Mural: traço de caneta, papel rasgado e degradê. */

/** Sorteio fixo por semente: a borda rasgada sai igual na tela e no PNG. */
function dice(seed: string): () => number {
  let s = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Borda rasgada entre dois pontos: ondas largas com dentes miúdos por cima. */
function tear(rand: () => number, from: [number, number], to: [number, number], depth: number): string {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const n = Math.max(4, Math.round(len / 13));
  const nx = -(to[1] - from[1]) / len;
  const ny = (to[0] - from[0]) / len;
  let slow = rand();
  let out = "";
  for (let i = 1; i <= n; i++) {
    if (i % 5 === 0) slow = slow * 0.35 + rand() * 0.65;
    const off = i === n ? 0 : (slow * 0.72 + rand() * 0.28) * depth;
    const t = i / n;
    out += ` L${(from[0] + (to[0] - from[0]) * t + nx * off).toFixed(1)},${(from[1] + (to[1] - from[1]) * t + ny * off).toFixed(1)}`;
  }
  return out;
}

const scrapPath = (w: number, h: number, seed: string, depth: number) => {
  const r = dice(seed);
  return `M0,0${tear(r, [0, 0], [w, 0], depth)}${tear(r, [w, 0], [w, h], depth)}${tear(r, [w, h], [0, h], depth)}${tear(r, [0, h], [0, 0], depth)} Z`;
};

/** Faixa que encosta na borda da página: só o lado de dentro é rasgado. `side` diz de que lado ela está presa. */
function ripPath(w: number, h: number, side: string, depth: number): string {
  const r = dice(side);
  if (side === "cima") return `M0,0 L${w},0 L${w},${h * 0.7}${tear(r, [w, h * 0.7], [0, h - depth], depth)} Z`;
  if (side === "esquerda") return `M0,${h} L0,0${tear(r, [0, 0], [w, h], depth)} Z`;
  if (side === "direita") return `M${w},${h} L0,${h}${tear(r, [0, h], [w, 0], depth)} Z`;
  return `M${w},${h} L0,${h} L0,${h * 0.3}${tear(r, [0, h * 0.3], [w, 0], depth)} Z`;
}

/**
 * Fita com uma palavra repetida: em onda, ou em volta de um objeto. Em volta são duas peças: `ribbon-back`
 * (o avesso, liso e mais escuro) fica atrás do objeto e `ribbon-front` passa pela frente dele.
 */
function Ribbon({ el, color, palette }: { el: CanvasShapeEl; color: string; palette: SocialPalette }): ReactElement {
  const id = useId();
  const { w, h } = el;
  const band = el.borderWidth ?? 92;
  const t = band / 2;
  const x = t * 0.35;
  const back = el.shape === "ribbon-back";
  const d =
    el.shape === "ribbon-wave"
      ? `M0,${h - t} C${w * 0.22},${h - t} ${w * 0.26},${t} ${w * 0.5},${h / 2} S${w * 0.78},${h - t} ${w},${t}`
      : back
        ? `M${x},${h - t} C${x},${t - (h - band) * 0.1} ${w - x},${t - (h - band) * 0.1} ${w - x},${h - t}`
        : `M${x},${t} C${x},${h - t + (h - band) * 0.1} ${w - x},${h - t + (h - band) * 0.1} ${w - x},${t}`;
  const size = band * 0.56;
  const word = `${(el.glyph || "sua palavra").trim()}  •  `;
  const words = word.repeat(Math.min(60, Math.ceil(((w + h) * 1.5) / (word.length * size * 0.42))));
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden style={{ width: "100%", height: "100%", display: "block", overflow: "visible", opacity: el.opacity ?? 1, filter: back ? undefined : "drop-shadow(0px 10px 9px rgba(18,14,26,0.26))" }}>
      <path id={id} d={d} fill="none" stroke={color} strokeWidth={band} />
      {back ? <path d={d} fill="none" stroke="#120E1A" strokeOpacity={0.3} strokeWidth={band + 0.6} /> : (
        <text fill={resolveColor(el.borderColor ?? "contrast", palette, color)} fontSize={size} fontWeight={700} dy={size * 0.34} style={{ fontFamily: FONT_STACK.sans, whiteSpace: "pre" }}>
          <textPath href={`#${id}`}>{words}</textPath>
        </text>
      )}
    </svg>
  );
}

export function RecorteShapeArt({ el, palette, slideBg }: { el: CanvasShapeEl; palette: SocialPalette; slideBg: string }) {
  const { w, h } = el;
  const color = resolveColor(el.fill, palette, slideBg);
  const style: CSSProperties = { width: "100%", height: "100%", display: "block", overflow: "visible", opacity: el.opacity ?? 1 };
  const box = { viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: "none", "aria-hidden": true } as const;
  const pen = { fill: "none", stroke: color, strokeWidth: el.borderWidth ?? 9, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  switch (el.shape) {
    case "ribbon-wave":
    case "ribbon-front":
    case "ribbon-back":
      return <Ribbon el={el} color={color} palette={palette} />;
    case "veil":
      return <div aria-hidden style={{ width: "100%", height: "100%", opacity: el.opacity ?? 1, ...veilCss((el.glyph as VeilKind) || "weave", color) }} />;
    case "scrap":
    case "rip": {
      const depth = Math.min(22, Math.max(9, Math.min(w, h) * 0.12));
      const seed = el.glyph || "a";
      const d = el.shape === "rip" ? ripPath(w, h, seed, 30) : scrapPath(w, h, seed + Math.round(w), depth);
      // Miolo do papel: aparece como um filete claro onde a folha rasgou.
      return (
        <svg {...box} style={{ ...style, filter: "drop-shadow(0px 7px 7px rgba(18,14,26,0.24))" }}>
          <path d={d} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth={el.shape === "rip" ? 14 : 7} strokeLinejoin="round" />
          <path d={d} fill={color} />
        </svg>
      );
    }
    case "ticks":
      return (
        <svg {...box} style={style}>
          <path {...pen} d={`M${w * 0.06} ${h * 0.62} Q${w * 0.2} ${h * 0.7} ${w * 0.4} ${h * 0.94} M${w * 0.32} ${h * 0.1} Q${w * 0.42} ${h * 0.36} ${w * 0.58} ${h * 0.7} M${w * 0.8} ${h * 0.02} Q${w * 0.82} ${h * 0.28} ${w * 0.84} ${h * 0.56}`} />
        </svg>
      );
    case "loop":
      return (
        <svg {...box} style={style}>
          <path {...pen} d={`M${w * 0.62} ${h * 0.05} C${w * 0.2} ${-h * 0.04} ${-w * 0.02} ${h * 0.3} ${w * 0.03} ${h * 0.58} C${w * 0.09} ${h * 0.98} ${w * 0.6} ${h * 1.03} ${w * 0.86} ${h * 0.84} C${w * 1.06} ${h * 0.66} ${w * 1.03} ${h * 0.22} ${w * 0.78} ${h * 0.09} C${w * 0.62} ${h * 0.01} ${w * 0.4} ${h * 0.02} ${w * 0.26} ${h * 0.12}`} />
        </svg>
      );
    case "swash":
      return (
        <svg {...box} style={style}>
          <path {...pen} d={`M${w * 0.01} ${h * 0.34} Q${w * 0.5} ${-h * 0.06} ${w * 0.99} ${h * 0.2} Q${w * 0.5} ${h * 0.3} ${w * 0.16} ${h * 0.72} Q${w * 0.5} ${h * 0.5} ${w * 0.8} ${h * 0.66}`} />
        </svg>
      );
    case "fade": {
      const to = el.glyph === "cima" ? "to top" : "to bottom";
      return <div style={{ ...style, background: `linear-gradient(${to}, ${color}00 0%, ${color}8C 26%, ${color}F0 50%, ${color} 66%)` }} />;
    }
    default:
      return null;
  }
}
