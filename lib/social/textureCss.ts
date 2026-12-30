import type { CSSProperties } from "react";
import type { CanvasImageEl, CanvasTexture } from "./canvas";
import { GRAIN_TILE, PIXEL_COLS, photoGrainUrl, pixelMosaicUrl } from "./grainPng";

/** Ruído fotográfico (feTurbulence) usado como grão de impressão nos posts de colagem. */
export const GRAIN_URL = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='320' height='320'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.55 0'/></filter><rect width='100%' height='100%' filter='url(#n)' opacity='0.32'/></svg>",
)}")`;

export function textureCss(texture: CanvasTexture, ink: string): CSSProperties {
  // Grão em PNG (não feTurbulence): sai igual na tela e no PNG exportado.
  const grain = photoGrainUrl();
  const tile = `${GRAIN_TILE}px ${GRAIN_TILE}px`;
  const faint = `${ink}14`;
  const soft = `${ink}0E`;
  const ultraSoft = `${ink}08`;
  switch (texture) {
    case "paper":
      return {
        backgroundImage: `radial-gradient(circle at 20% 15%, rgba(255,255,255,0.28) 0%, transparent 55%), radial-gradient(${soft} 1px, transparent 0), radial-gradient(${ultraSoft} 1px, transparent 0)`,
        backgroundSize: "100% 100%, 26px 26px, 26px 26px",
        backgroundPosition: "0 0, 0 0, 13px 13px",
      };
    case "grid":
      return {
        backgroundImage: `linear-gradient(to right, ${soft} 1px, transparent 1px), linear-gradient(to bottom, ${soft} 1px, transparent 1px)`,
        backgroundSize: "52px 52px",
      };
    case "lines":
      return {
        backgroundImage: `repeating-linear-gradient(to bottom, transparent 0px, transparent 53px, ${faint} 54px)`,
      };
    case "dots":
      return {
        backgroundImage: `radial-gradient(${faint} 2px, transparent 2px)`,
        backgroundSize: "34px 34px",
      };
    case "grain":
      return {
        backgroundImage: `${grain}, radial-gradient(circle at 18% 12%, rgba(255,255,255,0.16) 0%, transparent 60%), radial-gradient(circle at 85% 90%, rgba(0,0,0,0.05) 0%, transparent 55%)`,
        backgroundSize: `${tile}, 100% 100%, 100% 100%`,
      };
    case "plastic":
      return {
        backgroundImage: `${grain}, linear-gradient(118deg, transparent 0%, rgba(255,255,255,0.32) 9%, transparent 16%, transparent 34%, rgba(255,255,255,0.22) 41%, transparent 47%, transparent 62%, rgba(255,255,255,0.3) 68%, transparent 73%), linear-gradient(32deg, transparent 0%, rgba(0,0,0,0.08) 18%, transparent 26%, rgba(255,255,255,0.26) 44%, transparent 52%, rgba(0,0,0,0.07) 70%, transparent 80%), linear-gradient(160deg, transparent 20%, rgba(255,255,255,0.18) 30%, transparent 36%, transparent 70%, rgba(255,255,255,0.2) 78%, transparent 84%)`,
        backgroundSize: `${tile}, 100% 100%, 100% 100%, 100% 100%`,
      };
    case "gingham":
      return {
        backgroundImage: `linear-gradient(to right, ${ink}1C 50%, transparent 50%), linear-gradient(to bottom, ${ink}1C 50%, transparent 50%)`,
        backgroundSize: "108px 108px",
      };
    case "halftone":
      return {
        backgroundImage: `${grain}, radial-gradient(${ink}24 2.2px, transparent 2.6px)`,
        backgroundSize: `${tile}, 14px 14px`,
      };
    case "weave":
    case "scan":
      return { ...veilCss(texture, ink, 0.13) };
    case "pixels":
      return veilCss("pixels", ink, 0.2);
    case "stripes":
      return { ...veilCss("stripes", ink, 0.055) };
    default:
      return {};
  }
}

export type VeilKind = "weave" | "scan" | "stripes" | "halftone" | "leak" | "pixels";
export const VEILS: ReadonlyArray<{ id: VeilKind; label: string }> = [
  { id: "weave", label: "Trama" },
  { id: "scan", label: "Varredura" },
  { id: "stripes", label: "Listras" },
  { id: "halftone", label: "Retícula" },
  { id: "leak", label: "Luz vazada" },
  { id: "pixels", label: "Mosaico" },
];

/** Textura de impressão numa cor só, para o fundo, para a foto ou por cima da página inteira. */
export function veilCss(kind: VeilKind, hex: string, strength = 1): CSSProperties {
  const at = (k: number) => `${hex}${Math.round(Math.min(1, strength * k) * 255).toString(16).padStart(2, "0")}`;
  if (kind === "scan")
    return {
      backgroundImage: `repeating-linear-gradient(to bottom, ${at(1)} 0px, ${at(1)} 2px, transparent 2px, transparent 6px), repeating-linear-gradient(to bottom, transparent 0px, transparent 210px, ${at(0.55)} 212px, ${at(0.2)} 238px, transparent 240px, transparent 330px)`,
    };
  // Luz que entra pela borda do filme: miolo quase branco e a cor em volta.
  if (kind === "leak")
    return {
      backgroundImage: `radial-gradient(26% 44% at -4% 66%, rgba(255,246,214,${0.95 * strength}) 0%, rgba(255,246,214,0) 100%), radial-gradient(62% 58% at -8% 64%, ${at(0.95)} 0%, ${at(0.5)} 45%, ${at(0)} 100%), radial-gradient(18% 34% at 104% 14%, rgba(255,246,214,${0.8 * strength}) 0%, rgba(255,246,214,0) 100%), radial-gradient(46% 44% at 108% 12%, ${at(0.85)} 0%, ${at(0.35)} 50%, ${at(0)} 100%)`,
    };
  if (kind === "pixels") return { backgroundImage: pixelMosaicUrl(strength), backgroundSize: `${PIXEL_COLS * 45}px auto`, imageRendering: "pixelated" };
  if (kind === "stripes")
    return { backgroundImage: `repeating-linear-gradient(to right, ${at(1)} 0px, ${at(1)} 46px, transparent 46px, transparent 92px)` };
  if (kind === "halftone") return { backgroundImage: `radial-gradient(${at(1)} 2.4px, transparent 2.9px)`, backgroundSize: "13px 13px" };
  // Trama: fios de pé e deitados que se alternam, como tecido visto de perto.
  return {
    backgroundImage: `linear-gradient(to right, ${at(1)} 50%, transparent 50%), linear-gradient(to bottom, ${at(0.8)} 50%, transparent 50%), linear-gradient(to right, transparent 50%, ${at(0.5)} 50%)`,
    backgroundSize: "8px 4px, 4px 8px, 16px 8px",
  };
}

/** A textura cheia de um lado, sumindo até o outro. */
export function textureFadeCss(from: CanvasImageEl["textureFade"]): CSSProperties {
  if (!from) return {};
  const to = { top: "bottom", bottom: "top", left: "right", right: "left" }[from];
  if (!to) return {};
  const fade = `linear-gradient(to ${to}, #000 12%, transparent 62%)`;
  return { WebkitMaskImage: fade, maskImage: fade };
}

/**
 * Grão e retícula por cima de uma foto: a mesma retícula das páginas e o mesmo tamanho de grão,
 * mas com o grão em PNG (`photoGrainUrl`) para sair igual na exportação.
 */
export function photoTextureCss(texture: NonNullable<CanvasImageEl["texture"]>): CSSProperties {
  if (texture === "weave" || texture === "scan") return veilCss(texture, "#120E1A", 0.3);
  const grain = photoGrainUrl();
  if (texture === "halftone") {
    return {
      backgroundImage: `${grain}, radial-gradient(rgba(18,14,26,0.34) 2.2px, transparent 2.6px)`,
      backgroundSize: `${GRAIN_TILE}px ${GRAIN_TILE}px, 14px 14px`,
    };
  }
  return { backgroundImage: grain, backgroundSize: `${GRAIN_TILE}px ${GRAIN_TILE}px` };
}
