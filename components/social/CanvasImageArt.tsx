/* eslint-disable @next/next/no-img-element -- rendered directly into PNG via modern-screenshot; next/image breaks DOM capture. */
import type { CSSProperties, ReactNode } from "react";
import { cropFromText } from "@/lib/mediaCrop";
import { contrastRatio, resolveColor, type CanvasImageEl, type CanvasShadow, type PhotoShade } from "@/lib/social/canvas";
import { isExampleCut } from "@/lib/social/cutouts";
import { cropLayout, readFocus } from "@/lib/social/imageFrame";
import { browserGeometry, phoneGeometry, photoArea, photoMaskPath, photoMaskUrl, readPhotoMask, type PhotoMask } from "@/lib/social/photoMask";
import { photoTextureCss, textureFadeCss } from "@/lib/social/textureCss";
import type { SocialPalette } from "@/lib/social/types";

/**
 * Foto do canvas: recorte sem deformar, zoom e posição dentro da moldura, contorno, sombra,
 * escurecimento, textura e tratamentos (preto e branco, duas cores), e foto dentro de forma
 * (círculo, arco, coração, celular…). Tudo em CSS e SVG soltos que o modern-screenshot captura na
 * exportação (sem filtros SVG por `url(#id)`): a forma é um `mask-image` com SVG em data URL.
 */

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const abs: CSSProperties = { position: "absolute", inset: 0 };

/** Foto que pode ter partes transparentes: fundo removido, PNG ou encaixada inteira na moldura. */
export function imageMayBeTransparent(el: CanvasImageEl): boolean {
  return Boolean(el.backgroundOriginalSrc) || el.fit === "contain" || isExampleCut(el.src) || /\.png(?:[?#]|$)/i.test(el.src) || /^data:image\/(png|webp)/i.test(el.src);
}

function boxShadowCss(shadow: CanvasShadow | undefined): string | undefined {
  if (shadow === "hard") return "8px 8px 0px #120E1A";
  if (shadow === "soft") return "0 22px 48px rgba(18, 14, 26, 0.13), 0 4px 12px rgba(18, 14, 26, 0.06)";
  if (shadow === "note") return "0 20px 38px rgba(18, 14, 26, 0.22), 0 3px 8px rgba(18, 14, 26, 0.1)";
  return undefined;
}

/** A mesma sombra, mas seguindo o contorno dos pixels (foto recortada). */
function dropShadowCss(shadow: CanvasShadow | undefined): string | undefined {
  if (shadow === "hard") return "drop-shadow(8px 8px 0px #120E1A)";
  if (shadow === "soft") return "drop-shadow(0px 18px 20px rgba(18, 14, 26, 0.2)) drop-shadow(0px 4px 5px rgba(18, 14, 26, 0.1))";
  if (shadow === "note") return "drop-shadow(0px 18px 16px rgba(18, 14, 26, 0.28)) drop-shadow(0px 3px 4px rgba(18, 14, 26, 0.14))";
  return undefined;
}

/** Contorno de papel em volta do recorte: sombras secas em oito direções, que somadas fazem a borda. */
function cutlineCss(width: number, color: string): string {
  const s = width / 2;
  const d = s * 0.7;
  return [[s, 0], [-s, 0], [0, s], [0, -s], [d, d], [-d, -d], [d, -d], [-d, d]].map(([x, y]) => `drop-shadow(${x!.toFixed(1)}px ${y!.toFixed(1)}px 0px ${color})`).join(" ");
}

function overlayCss(overlay: number): string {
  const top = overlay * 0.65;
  const bottom = Math.min(Math.max(0.75, overlay), overlay * 1.45);
  return `linear-gradient(180deg, rgba(14,12,24,${top.toFixed(2)}) 0%, rgba(14,12,24,${bottom.toFixed(2)}) 100%)`;
}

const ink = (stops: Array<[alpha: number, at: number]>, angle: string) => `linear-gradient(${angle}, ${stops.map(([a, at]) => `rgba(14,11,12,${a}) ${at}%`).join(", ")})`;
/** Degradês da sombra de texto. Onde `photoIsDarkAt` diz que há sombra, ela passa de 0,56: branco se lê até sobre foto branca. */
const SHADE_CSS: Record<PhotoShade, string> = {
  bottom: ink([[0.62, 0], [0.57, 13], [0.3, 27], [0.22, 36], [0.3, 43], [0.57, 54], [0.72, 74], [0.86, 100]], "180deg"),
  top: ink([[0.76, 0], [0.66, 20], [0.57, 38], [0.3, 52], [0.22, 61], [0.3, 72], [0.57, 84], [0.8, 100]], "180deg"),
  head: ink([[0.68, 0], [0.57, 26], [0.2, 50], [0, 78]], "180deg"),
  foot: ink([[0, 42], [0.3, 72], [0.57, 88], [0.7, 100]], "180deg"),
  ends: ink([[0.74, 0], [0.62, 20], [0.57, 36], [0.34, 45], [0.57, 54], [0.72, 74], [0.86, 100]], "180deg"),
  left: ink([[0.78, 0], [0.62, 46], [0.3, 64], [0, 88]], "90deg"),
};

const cssUrl = (src: string) => `url("${src.replace(/["\\\n]/g, c => encodeURIComponent(c))}")`;

export function CanvasImageArt({ el, palette }: { el: CanvasImageEl; palette: SocialPalette }) {
  const mask = readPhotoMask(el.mask);
  const bw = Math.max(0, el.borderWidth ?? 0);
  const crop = el.crop ? cropFromText(el.crop) : undefined;
  const focus = readFocus(el);
  const fit = el.fit === "contain" ? "contain" : "cover";
  const transparent = imageMayBeTransparent(el);
  const stamp = el.tone === "stamp";
  const duo = el.tone === "duo" || stamp;
  const tint = el.tone === "tint";
  const overlay = clamp(el.overlay ?? 0, 0, 0.9);
  const shade = el.shade ? SHADE_CSS[el.shade] : undefined;
  const texture = el.texture && ["grain", "halftone", "weave", "scan"].includes(el.texture) ? el.texture : undefined;
  // Em foto com transparência, a cor do duotone, o escurecimento e a textura só valem onde há pixels.
  const masked = transparent && (duo || tint || overlay > 0 || Boolean(texture));
  const isRemote = /^https?:\/\//i.test(el.src);
  const borderColor = resolveColor(el.borderColor ?? (mask === "phone" ? "black" : "white"), palette);
  const textureStyle = texture ? { ...abs, ...photoTextureCss(texture), ...textureFadeCss(el.textureFade), pointerEvents: "none" as const } : undefined;

  const imgStyle: CSSProperties = { display: "block", maxWidth: "none", width: "100%", height: "100%" };
  if (el.tone === "bw") imgStyle.filter = "grayscale(1) contrast(1.35) brightness(1.04)";
  if (tint) imgStyle.filter = "grayscale(1) contrast(1.06) brightness(1.08)";
  if (duo) {
    // Carimbo: o brilho escolhe o corte e o contraste alto apaga o meio-tom.
    const cutoff = 0.55 + clamp(el.stampLevel ?? 50, 0, 100) * 0.012;
    imgStyle.filter = stamp ? `grayscale(1) brightness(${cutoff.toFixed(2)}) contrast(11)` : "grayscale(1) contrast(1.25) brightness(1.06)";
    imgStyle.mixBlendMode = "multiply";
  }

  const position = `${(focus.fx * 100).toFixed(2)}% ${(focus.fy * 100).toFixed(2)}%`;
  if (!crop) {
    imgStyle.objectFit = fit;
    imgStyle.objectPosition = position;
  }
  const mediaStyle: CSSProperties = { position: "absolute", isolation: "isolate" };
  if (masked) {
    mediaStyle.WebkitMaskImage = cssUrl(el.src);
    mediaStyle.WebkitMaskRepeat = "no-repeat";
    mediaStyle.WebkitMaskSize = crop ? "100% 100%" : fit;
    mediaStyle.WebkitMaskPosition = crop ? "0% 0%" : position;
  }

  const layers = (
    <>
      {duo ? <div style={{ ...abs, background: resolveColor(el.duoLight ?? "accent", palette) }} /> : null}
      <img src={el.src} alt="" draggable={false} crossOrigin={isRemote ? "anonymous" : undefined} style={imgStyle} />
      {duo ? <div style={{ ...abs, background: resolveColor(el.duoDark ?? "primary", palette), mixBlendMode: "lighten", pointerEvents: "none" }} /> : null}
      {tint ? <div style={{ ...abs, background: resolveColor(el.duoDark ?? "accent", palette), mixBlendMode: "color", opacity: 0.62, pointerEvents: "none" }} /> : null}
      {masked && texture ? <div style={textureStyle} /> : null}
      {masked && overlay > 0 ? <div style={{ ...abs, background: overlayCss(overlay), pointerEvents: "none" }} /> : null}
    </>
  );

  // Área onde a foto aparece: descontado o contorno (retângulo), a moldura toda (formas) ou a tela (celular).
  const frame = photoArea({ w: el.w, h: el.h, borderWidth: el.borderWidth, mask });
  // Foto deitada: ela é montada na moldura com os lados trocados e gira por dentro.
  const turn = el.turn === 90 || el.turn === 180 || el.turn === 270 ? el.turn : 0;
  const area = turn % 180 ? { ...frame, w: frame.h, h: frame.w } : frame;
  let media: ReactNode;
  if (crop) {
    const { region, image } = cropLayout(area, crop, focus, fit);
    media = (
      <div style={{ position: "absolute", left: region.left, top: region.top, width: region.width, height: region.height, overflow: "hidden" }}>
        <div style={{ ...mediaStyle, left: image.left, top: image.top, width: image.width, height: image.height }}>{layers}</div>
      </div>
    );
  } else {
    media = (
      <div
        style={{
          ...mediaStyle,
          inset: 0,
          transform: focus.zoom > 1 ? `scale(${focus.zoom.toFixed(3)})` : undefined,
          transformOrigin: position,
        }}
      >
        {layers}
      </div>
    );
  }
  if (turn) {
    media = (
      <div style={{ position: "absolute", left: (frame.w - area.w) / 2, top: (frame.h - area.h) / 2, width: area.w, height: area.h, transform: `rotate(${turn}deg)` }}>{media}</div>
    );
  }
  // Textura e escurecimento por cima da foto inteira (quando a foto não tem transparência).
  const above = (
    <>
      {texture && !masked ? <div style={textureStyle} /> : null}
      {shade ? <div style={{ ...abs, background: shade, pointerEvents: "none" }} /> : null}
      {overlay > 0 && !masked ? <div style={{ ...abs, background: overlayCss(overlay), pointerEvents: "none" }} /> : null}
    </>
  );
  const outerStyle: CSSProperties = {
    width: "100%",
    height: "100%",
    position: "relative",
    opacity: el.opacity !== undefined && el.opacity < 1 ? clamp(el.opacity, 0, 1) : undefined,
  };

  if (mask === "phone") {
    const g = phoneGeometry(el.w, el.h, el.borderWidth);
    return (
      <div style={{ ...outerStyle, filter: dropShadowCss(el.shadow) }}>
        <div style={{ ...abs, borderRadius: g.radius, background: borderColor }} />
        <div
          style={{
            position: "absolute",
            left: g.screen.left,
            top: g.screen.top,
            width: g.screen.width,
            height: g.screen.height,
            borderRadius: g.screenRadius,
            overflow: "hidden",
            background: "#08060E",
          }}
        >
          {media}
          {above}
        </div>
        <div style={{ position: "absolute", left: g.notch.left, top: g.notch.top, width: g.notch.width, height: g.notch.height, borderRadius: 999, background: "#08060E" }} />
      </div>
    );
  }

  if (mask === "browser") {
    const g = browserGeometry(el.w, el.h, el.borderWidth), dark = contrastRatio(borderColor, "#FFFFFF") > contrastRatio(borderColor, "#1A161F");
    const soft = dark ? "rgba(255,255,255,0.16)" : "rgba(18,14,26,0.1)";
    return (
      <div style={{ ...outerStyle, filter: dropShadowCss(el.shadow) }}>
        <div style={{ ...abs, borderRadius: g.radius, background: borderColor, overflow: "hidden" }}>
          {[0, 1, 2].map(i => (
            <div key={i} style={{ position: "absolute", left: g.left + i * (g.dot + g.gap), top: g.edge + (g.bar - g.dot) / 2, width: g.dot, height: g.dot, borderRadius: 999, background: dark ? "rgba(255,255,255,0.42)" : "rgba(18,14,26,0.3)" }} />
          ))}
          <div
            style={{
              position: "absolute", left: g.address.left, top: g.address.top, width: g.address.width, height: g.address.height, borderRadius: 999, background: soft, boxSizing: "border-box",
              padding: `0 ${g.address.size}px`, fontFamily: "var(--font-dm-sans), 'DM Sans', system-ui, sans-serif", fontSize: g.address.size, lineHeight: `${g.address.height}px`, fontWeight: 500, color: dark ? "#FFFFFF" : "#1A161F", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
            }}
          >
            {el.address}
          </div>
          <div style={{ position: "absolute", left: g.screen.left, top: g.screen.top, width: g.screen.width, height: g.screen.height, borderRadius: g.screenRadius, overflow: "hidden", background: "#FFFFFF" }}>
            {media}
            {above}
          </div>
        </div>
      </div>
    );
  }

  if (mask) {
    const shapeMask = photoMaskUrl(mask, el.w, el.h);
    return (
      <div style={{ ...outerStyle, filter: dropShadowCss(el.shadow) }}>
        <div
          style={{
            ...abs,
            overflow: "hidden",
            WebkitMaskImage: shapeMask,
            maskImage: shapeMask,
            WebkitMaskSize: "100% 100%",
            maskSize: "100% 100%",
            WebkitMaskRepeat: "no-repeat",
            maskRepeat: "no-repeat",
          }}
        >
          {media}
          {above}
          {/* Contorno: traço com o dobro da espessura, cortado pela própria forma = espessura toda por dentro. */}
          {bw ? <MaskOutline mask={mask} w={el.w} h={el.h} width={bw * 2} color={borderColor} /> : null}
        </div>
      </div>
    );
  }

  return (
    <div style={{ ...outerStyle, filter: transparent && !bw ? [el.cutline ? cutlineCss(el.cutline, borderColor) : "", dropShadowCss(el.shadow) ?? ""].join(" ").trim() || undefined : undefined }}>
      <div
        style={{
          ...abs,
          overflow: "hidden",
          boxSizing: "border-box",
          borderRadius: el.radius ?? 0,
          border: bw ? `${bw}px solid ${borderColor}` : undefined,
          background: bw ? borderColor : undefined,
          boxShadow: transparent && !bw ? undefined : boxShadowCss(el.shadow),
        }}
      >
        {media}
        {above}
      </div>
    </div>
  );
}

function MaskOutline({ mask, w, h, width, color }: { mask: PhotoMask; w: number; h: number; width: number; color: string }) {
  return (
    <svg viewBox={`0 0 ${Math.max(1, w)} ${Math.max(1, h)}`} width="100%" height="100%" preserveAspectRatio="none" aria-hidden style={{ ...abs, pointerEvents: "none" }}>
      <path d={photoMaskPath(mask, w, h)} fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" />
    </svg>
  );
}

/** Lugar de foto vazio numa forma: a própria forma tracejada (editor) ou chapada em gradiente (exportação). */
export function MaskedPhotoPlaceholder({ el, palette, interactive, ink }: { el: CanvasImageEl; palette: SocialPalette; interactive: boolean; ink: string }) {
  const mask = readPhotoMask(el.mask) ?? "oval";
  const phone = mask === "phone" ? phoneGeometry(el.w, el.h, el.borderWidth) : mask === "browser" ? browserGeometry(el.w, el.h, el.borderWidth) : null;
  const gradId = `ph-${el.id}`;
  return (
    <div style={{ width: "100%", height: "100%", position: "relative" }}>
      <svg viewBox={`0 0 ${Math.max(1, el.w)} ${Math.max(1, el.h)}`} width="100%" height="100%" preserveAspectRatio="none" aria-hidden style={{ ...abs, overflow: "visible" }}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={palette.primary} />
            <stop offset="1" stopColor={palette.accent} />
          </linearGradient>
        </defs>
        {phone ? (
          <rect width={el.w} height={el.h} rx={phone.radius} fill={resolveColor(el.borderColor ?? (mask === "phone" ? "black" : "white"), palette)} />
        ) : null}
        <path
          d={photoMaskPath(mask, el.w, el.h, el.borderWidth)}
          fill={interactive ? `${ink}12` : `url(#${gradId})`}
          stroke={interactive ? (mask === "phone" ? "#FFFFFF88" : `${ink}88`) : "none"}
          strokeWidth={4}
          strokeDasharray={interactive ? "14 10" : undefined}
        />
      </svg>
      {interactive ? (
        <div style={{ ...abs, display: "grid", placeItems: "center", textAlign: "center", padding: "18%", color: mask === "phone" ? "#FFFFFF" : ink, fontSize: 26, fontWeight: 700, lineHeight: 1.2 }}>
          Clique para escolher uma foto
        </div>
      ) : null}
    </div>
  );
}
