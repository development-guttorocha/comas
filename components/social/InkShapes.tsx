import type { CSSProperties } from "react";
import { contrastRatio, FONT_STACK, resolveColor, type CanvasImageEl, type CanvasShapeEl } from "@/lib/social/canvas";
import { nicheObjectById, type NicheObject } from "@/lib/social/nicheObjects";
import type { SocialPalette } from "@/lib/social/types";
import { darkest } from "./darkest";
import { hasObjectPhoto, objectPhotoSrc } from "./EnsaioShapes";

/**
 * Peças do pacote Tiragem: impressão em poucas tintas. A retícula de cada objeto é um WebP só com o
 * canal alfa (`scripts/objetos-3d/reticula.py`), usado como máscara, então a tinta vem da paleta.
 */

const inkSrc = (id: string) => `/studio-resources/reticula/${id}.webp`;
const stencil = (src: string, color: string): CSSProperties => ({
  position: "absolute", width: "100%", height: "100%", backgroundColor: color,
  WebkitMaskImage: `url("${src}")`, maskImage: `url("${src}")`, WebkitMaskSize: "100% 100%", maskSize: "100% 100%", WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat",
});

/** Tinta chapada que ainda separa o objeto dos pontos escuros: nas paletas de fundo escuro, papel vira a cor clara. */
function flatInk(color: string, palette: SocialPalette): string {
  if (color === "transparent" || contrastRatio(color, darkest(palette)) >= 1.8) return color;
  return [palette.primary, palette.accentSoft, palette.accent].find(c => contrastRatio(c, darkest(palette)) >= 1.8) ?? color;
}

/** Objeto em duas tintas: a cor chapada sai um pouco fora de registro sob os pontos escuros. */
export function InkObject({ id, flat, dots }: { id: string; flat: string; dots: string }) {
  return (
    <div role="img" aria-label={nicheObjectById(id)?.label ?? ""} style={{ position: "relative", width: "100%", height: "100%" }}>
      {flat !== "transparent" ? <div style={{ ...stencil(objectPhotoSrc(id), flat), left: "1.7%", top: "1.3%" }} /> : null}
      <div style={{ ...stencil(inkSrc(id), dots), left: 0, top: 0 }} />
    </div>
  );
}

/** Pontos que crescem na direção pedida, num caminho só para o PNG sair leve. */
function fadePath(w: number, h: number, to: string): string {
  const step = 22;
  let d = "";
  for (let row = 0, y = step / 2; y < h; row++, y += step / 2) {
    for (let x = row % 2 ? 0 : step / 2; x < w + step / 2; x += step) {
      const t = to === "cima" ? 1 - y / h : to === "centro" ? 1 - Math.hypot(x / w - 0.5, y / h - 0.5) * 2 : y / h;
      const r = Math.sqrt(Math.max(0, t)) * step * 0.52;
      if (t > 0.03) d += `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0`;
    }
  }
  return d;
}

export function InkShapeArt({ el, palette, slideBg }: { el: CanvasShapeEl; palette: SocialPalette; slideBg: string }) {
  const { w, h } = el;
  const color = resolveColor(el.fill, palette, slideBg);
  const style: CSSProperties = { width: "100%", height: "100%", display: "block", opacity: el.opacity ?? 1 };
  switch (el.shape) {
    case "ink-object":
      return hasObjectPhoto(el.glyph) ? <div style={style}><InkObject id={el.glyph} flat={flatInk(color, palette)} dots={el.borderColor ? resolveColor(el.borderColor, palette, slideBg) : darkest(palette)} /></div> : null;
    case "dot-fade":
      return <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden style={style}><path d={fadePath(w, h, el.glyph || "baixo")} fill={color} /></svg>;
    case "crop-marks": {
      const m = 26;
      const l = 30;
      const corner = (x: number, y: number, sx: number, sy: number) => `M${x} ${y + sy * 8}v${sy * l}M${x + sx * 8} ${y}h${sx * l}`;
      const target = (x: number, y: number) => `M${x - 15} ${y}h30M${x} ${y - 15}v30M${x - 9} ${y}a9 9 0 1 0 18 0a9 9 0 1 0 -18 0`;
      return (
        <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden style={style}>
          <path d={corner(m, m, 1, 1) + corner(w - m, m, -1, 1) + corner(m, h - m, 1, -1) + corner(w - m, h - m, -1, -1) + target(w / 2, m + 6) + target(w / 2, h - m - 6)} fill="none" stroke={color} strokeWidth={2} />
        </svg>
      );
    }
    case "ink-bar": {
      const inks = [darkest(palette), palette.accent, palette.accentSoft, palette.surface];
      const s = w / inks.length;
      return (
        <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden style={style}>
          {inks.map((ink, i) => <rect key={i} x={i * s} width={s} height={h} fill={ink} />)}
        </svg>
      );
    }
    default:
      return null;
  }
}

/** Espaço de foto da Tiragem: o objeto do nicho impresso em retícula, até a pessoa pôr a foto dela. */
export function InkPhoto({ el, palette, objects, interactive }: { el: CanvasImageEl; palette: SocialPalette; objects: NicheObject[]; interactive: boolean }) {
  const { w, h } = el;
  const hero = objects.find(o => hasObjectPhoto(o.id));
  const size = Math.min(w, h) * (h > w * 1.2 ? 1.16 : 0.92);
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", background: resolveColor("accentSoft", palette) }}>
      <svg viewBox={`0 0 ${w} ${h}`} aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}><path d={fadePath(w, h, "baixo")} fill={palette.accent} opacity={0.55} /></svg>
      {hero ? <div style={{ position: "absolute", left: (w - size) / 2, top: (h - size) / 2, width: size, height: size }}><InkObject id={hero.id} flat={palette.accent} dots={darkest(palette)} /></div> : null}
      {interactive ? (
        <span style={{ position: "absolute", left: "50%", bottom: 18, transform: "translateX(-50%)", whiteSpace: "nowrap", background: "#190701", color: "#FFFFFF", borderRadius: 999, padding: "10px 22px", fontFamily: FONT_STACK.sans, fontSize: 24, fontWeight: 700 }}>
          Pôr minha foto
        </span>
      ) : null}
    </div>
  );
}
