import type { CSSProperties } from "react";
import { contrastRatio, resolveColor, type CanvasShapeEl } from "@/lib/social/canvas";
import { nicheObjectById, OBJECT_PHOTOS } from "@/lib/social/nicheObjects";
import type { SocialPalette } from "@/lib/social/types";

/**
 * Peças do pacote Ensaio. Os objetos são renders 3D próprios com fundo transparente em
 * `public/studio-resources/objetos` (script em `scripts/objetos-3d/obj.py`), sem foto de terceiros.
 */

export const objectPhotoSrc = (id: string) => `/studio-resources/objetos/${id}.webp`;
export const hasObjectPhoto = (id: string | undefined): id is string => Boolean(id && (OBJECT_PHOTOS as readonly string[]).includes(id));

/** Objeto com cara de foto de estúdio, com sombra de contato. */
export function ObjectCutout({ id, onDark = false, shadow = true }: { id: string; onDark?: boolean; shadow?: boolean }) {
  const lift = onDark ? "brightness(1.08) " : "";
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a arte é exportada em PNG a partir do DOM
    <img
      src={objectPhotoSrc(id)}
      alt={nicheObjectById(id)?.label ?? ""}
      draggable={false}
      style={{ width: "100%", height: "100%", objectFit: "contain", display: "block", filter: `${lift}${shadow ? "drop-shadow(0 26px 22px rgba(16,10,8,0.3)) drop-shadow(0 4px 5px rgba(16,10,8,0.22))" : ""}` || undefined }}
    />
  );
}

/** Parede e piso de estúdio na cor dada: luz vinda do alto à esquerda e um horizonte macio. */
export function studioWall(floor = 0.7): string {
  const at = Math.round(floor * 100);
  const horizon = floor < 1 ? `linear-gradient(180deg, rgba(16,10,8,0) ${at - 9}%, rgba(16,10,8,0.13) ${at}%, rgba(16,10,8,0.03) ${at + 7}%, rgba(16,10,8,0.1) 100%), ` : "";
  return `${horizon}radial-gradient(120% 90% at 24% 8%, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0) 58%), radial-gradient(120% 100% at 50% 40%, rgba(16,10,8,0) 60%, rgba(16,10,8,0.12) 100%)`;
}

export function EnsaioShapeArt({ el, palette, slideBg }: { el: CanvasShapeEl; palette: SocialPalette; slideBg: string }) {
  const color = resolveColor(el.fill, palette, slideBg);
  const style: CSSProperties = { width: "100%", height: "100%", display: "block", opacity: el.opacity ?? 1 };
  switch (el.shape) {
    case "object-photo":
      return hasObjectPhoto(el.glyph) ? <div style={style}><ObjectCutout id={el.glyph} onDark={contrastRatio(slideBg, "#FFFFFF") > 4.5} shadow={el.shadow !== "none"} /></div> : null;
    case "backdrop":
      return <div style={{ ...style, backgroundColor: color, backgroundImage: studioWall(Number(el.glyph) || 0.7) }} />;
    case "window-light":
      return (
        // eslint-disable-next-line @next/next/no-img-element -- a arte é exportada em PNG a partir do DOM
        <img src={`/studio-resources/luz/${el.glyph === "folhas" ? "folhas" : "janela"}.webp`} alt="" draggable={false} style={{ ...style, objectFit: "cover" }} />
      );
    case "plinth": {
      const { w, h } = el;
      const ry = Math.min(h * 0.2, w * 0.09);
      const side = `M0 ${ry} V${h - ry} A${w / 2} ${ry} 0 0 0 ${w} ${h - ry} V${ry} Z`;
      const id = `pl-${el.id}`;
      return (
        <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden style={{ ...style, overflow: "visible", filter: "drop-shadow(0 24px 26px rgba(16,10,8,0.28))" }}>
          <defs>
            <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.12" /><stop offset="0.28" stopColor="#FFFFFF" stopOpacity="0.26" />
              <stop offset="0.62" stopColor="#100A08" stopOpacity="0.1" /><stop offset="1" stopColor="#100A08" stopOpacity="0.42" />
            </linearGradient>
          </defs>
          <path d={side} fill={color} /><path d={side} fill={`url(#${id})`} />
          <ellipse cx={w / 2} cy={ry} rx={w / 2} ry={ry} fill={color} />
          <ellipse cx={w / 2} cy={ry} rx={w / 2} ry={ry} fill="rgba(255,255,255,0.3)" />
          <ellipse cx={w * 0.54} cy={ry * 1.1} rx={w * 0.3} ry={ry * 0.5} fill="rgba(16,10,8,0.2)" />
        </svg>
      );
    }
    default:
      return null;
  }
}
