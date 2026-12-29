import type { CSSProperties } from "react";
import { contrastRatio, FONT_STACK, resolveColor, type CanvasColor, type CanvasShapeEl } from "@/lib/social/canvas";
import { nicheObjectById, type NicheObject, type ObjectTone } from "@/lib/social/nicheObjects";
import { darkest } from "./darkest";
import { EnsaioShapeArt } from "./EnsaioShapes";
import { CartazShapeArt } from "./CartazShapes";
import { InkShapeArt } from "./InkShapes";
import { RecorteShapeArt } from "./RecorteShapes";
import { PackShapeArt } from "./PackShapes";
import type { SocialPalette } from "@/lib/social/types";

/**
 * Objetos de papelaria da Mesa Criativa (adesivo de nicho, crachá, envelope, pasta, selo…).
 * Tudo em SVG solto, sem filtros por `url(#id)`, para sair igual no PNG exportado.
 */

const PAPER = "#FFFDF8";
const STEEL = "#B9BCC4";
const fill: CSSProperties = { width: "100%", height: "100%", display: "block", overflow: "visible" };

/** Objeto em adesivo recortado: contorno branco em volta e sombra curta. */
export function ObjectSticker({ object, main, soft, palette, outline = true }: {
  object: NicheObject;
  main: CanvasColor;
  soft: CanvasColor;
  palette: SocialPalette;
  outline?: boolean;
}) {
  const a = resolveColor(main, palette);
  let b = resolveColor(soft, palette);
  // Duas cores iguais ou quase apagam o desenho: usa outra da paleta.
  if (contrastRatio(a, b) < 1.35) b = [palette.accentSoft, palette.surface, palette.muted].find(c => contrastRatio(a, c) >= 1.6) ?? "#F4E3C1";
  const c = darkest(palette);
  const tones: Record<ObjectTone, string> = {
    a, b,
    c: contrastRatio(a, c) < 1.25 ? "#2A2226" : c,
    w: PAPER, s: "rgba(20,12,18,0.16)", h: "rgba(255,255,255,0.45)", l: "#2A2226", k: PAPER,
  };
  const draw = (tone: ObjectTone) => tone === "l" || tone === "k";
  return (
    <svg viewBox="-10 -10 220 220" aria-hidden style={{ ...fill, filter: "drop-shadow(0 7px 7px rgba(20,12,18,0.24))" }}>
      {outline ? (
        <g stroke={PAPER} strokeLinejoin="round" strokeLinecap="round">
          {object.parts.map(([tone, d, w], i) => (
            <path key={i} d={d} fill={draw(tone) ? "none" : PAPER} strokeWidth={draw(tone) ? (w ?? 5) + 15 : 15} />
          ))}
        </g>
      ) : null}
      {object.parts.map(([tone, d, w], i) =>
        draw(tone)
          ? <path key={i} d={d} fill="none" stroke={tones[tone]} strokeWidth={w ?? 5} strokeLinecap="round" strokeLinejoin="round" />
          : <path key={i} d={d} fill={tones[tone]} />,
      )}
    </svg>
  );
}

/** Estrela de cinco pontas com cantos cheios, como um adesivo de espuma. */
const STAR = (() => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 27 : 46;
    const t = (i * Math.PI) / 5 - Math.PI / 2;
    return [50 + Math.cos(t) * r, 53 + Math.sin(t) * r] as const;
  });
  return `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L")} Z`;
})();

/** Papel com picote de selo nas quatro bordas. */
function postagePath(w: number, h: number): string {
  const step = 40;
  const nx = Math.max(3, Math.round(w / step));
  const ny = Math.max(3, Math.round(h / step));
  const sx = w / nx;
  const sy = h / ny;
  const r = 10;
  let d = "M0 0";
  for (let i = 0; i < nx; i++) d += ` h${sx / 2 - r} a${r} ${r} 0 0 0 ${2 * r} 0 h${sx / 2 - r}`;
  for (let i = 0; i < ny; i++) d += ` v${sy / 2 - r} a${r} ${r} 0 0 0 0 ${2 * r} v${sy / 2 - r}`;
  for (let i = 0; i < nx; i++) d += ` h${-(sx / 2 - r)} a${r} ${r} 0 0 0 ${-2 * r} 0 h${-(sx / 2 - r)}`;
  for (let i = 0; i < ny; i++) d += ` v${-(sy / 2 - r)} a${r} ${r} 0 0 0 0 ${-2 * r} v${-(sy / 2 - r)}`;
  return `${d} Z`;
}

/** Losango florido em ponto-cruz, gerado por simetria num quadro 21×21. */
const STITCHES = (() => {
  const out: Array<[number, number, 0 | 1]> = [];
  for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) {
    const p = Math.abs(x);
    const q = Math.abs(y);
    const m = p + q;
    const petal = Math.max(p, q) <= 5 && Math.min(p, q) >= 2 && m <= 8;
    if (m === 10) out.push([x, y, 0]);
    else if (petal) out.push([x, y, 0]);
    else if (m <= 1 || (p === 0 && q >= 4 && q <= 7) || (q === 0 && p >= 4 && p <= 7)) out.push([x, y, 1]);
  }
  return out;
})();

export function MesaShapeArt({ el, palette, slideBg }: { el: CanvasShapeEl; palette: SocialPalette; slideBg: string }) {
  const main = resolveColor(el.fill, palette, slideBg);
  const second = resolveColor(el.borderColor ?? "accentSoft", palette, slideBg);
  const { w, h } = el;
  const style: CSSProperties = { ...fill, opacity: el.opacity ?? 1 };
  const px = { viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: "none", "aria-hidden": true } as const;

  switch (el.shape) {
    case "sticker": {
      const object = nicheObjectById(el.glyph) ?? nicheObjectById("lapis")!;
      return (
        <div style={{ width: "100%", height: "100%", opacity: el.opacity ?? 1 }}>
          <ObjectSticker object={object} main={el.fill} soft={el.borderColor ?? "accentSoft"} palette={palette} />
        </div>
      );
    }
    case "object-photo":
    case "backdrop":
    case "window-light":
    case "plinth":
      return <EnsaioShapeArt el={el} palette={palette} slideBg={slideBg} />;
    case "ink-object":
    case "dot-fade":
    case "crop-marks":
    case "ink-bar":
      return <InkShapeArt el={el} palette={palette} slideBg={slideBg} />;
    case "cut-object":
    case "print-wear":
    case "barbed-wire":
    case "clear-tape":
    case "ring-stamp":
      return <CartazShapeArt el={el} palette={palette} slideBg={slideBg} />;
    case "scrap":
    case "rip":
    case "ticks":
    case "loop":
    case "ribbon-wave":
    case "ribbon-front":
    case "ribbon-back":
    case "veil":
    case "alert":
    case "menu-bar":
    case "search-pill":
    case "text-select":
    case "bracket-tag":
    case "select-frame":
    case "menu":
    case "patch-oval":
    case "patch-tag":
    case "swash":
    case "fade":
      return <RecorteShapeArt el={el} palette={palette} slideBg={slideBg} />;
    case "star-puffy":
      return (
        <svg viewBox="0 0 100 100" aria-hidden style={{ ...style, filter: "drop-shadow(0 5px 5px rgba(20,12,18,0.24))" }}>
          <path d={STAR} fill={main} stroke={main} strokeWidth={13} strokeLinejoin="round" />
          <path d={STAR} fill="none" stroke="rgba(20,12,18,0.13)" strokeWidth={3} strokeLinejoin="round" transform="translate(50 53) scale(.8) translate(-50 -53)" />
          <path d="M31 40 Q42 38 46 25" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth={6} strokeLinecap="round" />
          <circle cx={27.5} cy={46} r={2.8} fill="rgba(255,255,255,0.75)" />
        </svg>
      );
    case "lanyard":
      return (
        <svg viewBox="0 0 300 460" preserveAspectRatio="none" aria-hidden style={style}>
          <path d="M20 0 H84 L176 372 H124 Z" fill={main} />
          <path d="M20 0 H84 L176 372 H124 Z" fill="rgba(20,12,18,0.2)" />
          <path d="M216 0 H280 L176 372 H124 Z" fill={main} />
          <path d="M248 0 L150 366" stroke={second} strokeWidth={9} strokeDasharray="26 20" />
          <rect x={114} y={360} width={72} height={34} rx={8} fill={STEEL} />
          <path d="M150 394 V412" stroke={STEEL} strokeWidth={16} />
          <path d="M150 408 c-24 0 -24 46 0 46 c24 0 24 -46 0 -46" fill="none" stroke={STEEL} strokeWidth={11} />
          <rect x={122} y={366} width={56} height={7} rx={3} fill="rgba(255,255,255,0.6)" />
        </svg>
      );
    case "envelope-back":
      return (
        <svg viewBox="0 0 820 760" preserveAspectRatio="none" aria-hidden style={style}>
          <path d="M0 330 L382 18 Q410 -4 438 18 L820 330 V740 Q820 760 800 760 H20 Q0 760 0 740 Z" fill={main} />
          <path d="M0 330 L382 18 Q410 -4 438 18 L820 330 V740 Q820 760 800 760 H20 Q0 760 0 740 Z" fill="rgba(20,12,18,0.24)" />
        </svg>
      );
    case "envelope-front":
      return (
        <svg viewBox="0 0 820 480" preserveAspectRatio="none" aria-hidden style={{ ...style, filter: "drop-shadow(0 16px 18px rgba(20,12,18,0.2))" }}>
          <path d="M0 50 L410 330 L820 50 V460 Q820 480 800 480 H20 Q0 480 0 460 Z" fill={main} />
          <path d="M0 50 L330 276 L6 472 Q0 468 0 460 Z M820 50 L490 276 L814 472 Q820 468 820 460 Z" fill="rgba(20,12,18,0.09)" />
          <path d="M8 474 L372 244 Q410 222 448 244 L812 474" fill="none" stroke="rgba(20,12,18,0.18)" strokeWidth={4} />
        </svg>
      );
    case "folder":
      return (
        <svg {...px} style={{ ...style, filter: "drop-shadow(0 -8px 14px rgba(20,12,18,0.16))" }}>
          <path d={`M0 28 Q0 0 28 0 H${w * 0.34} q22 0 34 20 l22 34 q8 12 24 12 H${w - 28} Q${w} 66 ${w} 94 V${h - 28} Q${w} ${h} ${w - 28} ${h} H28 Q0 ${h} 0 ${h - 28} Z`} fill={main} />
          <path d={`M4 88 H${w - 4}`} stroke="rgba(255,255,255,0.22)" strokeWidth={4} />
        </svg>
      );
    case "player":
      return (
        <svg viewBox="0 0 640 190" preserveAspectRatio="none" aria-hidden style={style}>
          <rect x={0} y={14} width={640} height={12} rx={6} fill={main} opacity={0.22} />
          <rect x={0} y={14} width={262} height={12} rx={6} fill={main} />
          <circle cx={262} cy={20} r={17} fill={main} />
          <circle cx={320} cy={128} r={56} fill={main} />
          <g fill={contrastRatio(main, PAPER) >= 3 ? PAPER : "#201A1E"}><rect x={299} y={102} width={15} height={52} rx={4} /><rect x={326} y={102} width={15} height={52} rx={4} /></g>
          <g fill={main}>
            <path d="M206 100 L166 128 L206 156 Z" /><rect x={154} y={100} width={10} height={56} rx={4} />
            <path d="M434 100 L474 128 L434 156 Z" /><rect x={476} y={100} width={10} height={56} rx={4} />
            <path d="M36 112 H72 L98 146 M36 146 H72 L98 112 M88 108 L102 111 L98 124 M88 150 L102 147 L98 134" fill="none" stroke={main} strokeWidth={8} strokeLinecap="round" />
            <path d="M574 152 C530 122 548 96 574 114 C600 96 618 122 574 152 Z" />
          </g>
        </svg>
      );
    case "pushpin":
      return (
        <svg viewBox="0 0 90 110" aria-hidden style={{ ...style, filter: "drop-shadow(6px 8px 4px rgba(20,12,18,0.3))" }}>
          <path d="M44 62 L40 106" stroke={STEEL} strokeWidth={6} strokeLinecap="round" />
          <ellipse cx={45} cy={56} rx={33} ry={16} fill={main} /><ellipse cx={45} cy={56} rx={33} ry={16} fill="rgba(20,12,18,0.18)" />
          <path d="M28 20 L25 52 Q45 64 65 52 L62 20 Z" fill={main} />
          <ellipse cx={45} cy={20} rx={27} ry={14} fill={main} /><ellipse cx={45} cy={18} rx={20} ry={8} fill="rgba(255,255,255,0.35)" />
        </svg>
      );
    case "paper-clip":
      return (
        <svg viewBox="0 0 84 200" aria-hidden style={{ ...style, filter: "drop-shadow(3px 5px 3px rgba(20,12,18,0.25))" }}>
          <path d="M62 60 V150 a24 24 0 0 1 -48 0 V40 a30 30 0 0 1 60 0 V158 a40 40 0 0 1 -4 14 M62 60 M30 60 V146 a8 8 0 0 0 16 0 V54" fill="none" stroke={main} strokeWidth={9} strokeLinecap="round" />
        </svg>
      );
    case "binder-rings": {
      const n = Math.max(2, Math.round(h / 190));
      const gap = h / n;
      return (
        <svg {...px} style={style}>
          {Array.from({ length: n }, (_, i) => {
            const y = gap * (i + 0.5);
            return (
              <g key={i}>
                <circle cx={14} cy={y + 14} r={13} fill="rgba(20,12,18,0.55)" /><circle cx={w - 14} cy={y + 14} r={13} fill="rgba(20,12,18,0.55)" />
                <path d={`M14 ${y + 12} C14 ${y - 46} ${w - 14} ${y - 46} ${w - 14} ${y + 12}`} fill="none" stroke="#7D818B" strokeWidth={17} strokeLinecap="round" />
                <path d={`M16 ${y + 8} C18 ${y - 44} ${w - 18} ${y - 44} ${w - 16} ${y + 8}`} fill="none" stroke="#E6E8ED" strokeWidth={7} strokeLinecap="round" />
              </g>
            );
          })}
        </svg>
      );
    }
    case "pocket": {
      const d = (i: number) => `M${i} ${i} H${w - i} V${h * 0.74} L${w / 2} ${h - i} L${i} ${h * 0.74} Z`;
      return (
        <svg {...px} style={{ ...style, filter: "drop-shadow(0 12px 14px rgba(20,12,18,0.28))" }}>
          <path d={d(6)} fill={main} stroke={main} strokeWidth={14} strokeLinejoin="round" />
          <path d={`M0 0 H${w} V92 H0 Z`} fill="rgba(255,255,255,0.1)" />
          <path d={d(22)} fill="none" stroke={second} strokeWidth={5} strokeDasharray="17 11" strokeLinejoin="round" />
          <path d={`M22 92 H${w - 22} M22 78 H${w - 22}`} stroke={second} strokeWidth={5} strokeDasharray="17 11" />
        </svg>
      );
    }
    case "postage":
      return (
        <svg {...px} style={{ ...style, filter: "drop-shadow(0 14px 16px rgba(20,12,18,0.2))" }}>
          <path d={postagePath(w, h)} fill={main} />
        </svg>
      );
    case "ornament":
      return (
        <svg viewBox="-11 -11 22 22" aria-hidden style={style}>
          {STITCHES.map(([x, y, k], i) => (
            <path key={i} d={`M${x - 0.36} ${y - 0.36} l.72 .72 m0 -.72 l-.72 .72`} stroke={k ? second : main} strokeWidth={0.27} strokeLinecap="round" />
          ))}
        </svg>
      );
    case "ghost-text": {
      const phrase = (el.glyph || "sua frase aqui").trim();
      const size = 30;
      const rows = Math.max(1, Math.floor(h / (size * 1.32)));
      const line = `${phrase}   `.repeat(Math.max(2, Math.ceil((w * 1.6) / (phrase.length * size * 0.46))));
      return (
        <div aria-hidden style={{ width: "100%", height: "100%", overflow: "hidden", opacity: el.opacity ?? 0.22, color: main, fontFamily: FONT_STACK.sans, fontSize: size, fontWeight: 500, lineHeight: 1.32, whiteSpace: "pre" }}>
          {Array.from({ length: rows }, (_, i) => <div key={i} style={{ marginLeft: -((i * 97) % 260) }}>{line}</div>)}
        </div>
      );
    }
    case "barcode": {
      const bars = [3, 1, 2, 4, 1, 1, 3, 2, 1, 4, 2, 1, 3, 1, 1, 2, 4, 1, 2, 3, 1, 2, 1, 4, 1, 3, 2, 1];
      let x = 0;
      const total = bars.reduce((acc, b) => acc + b + 1.6, 0);
      return (
        <svg viewBox={`0 0 ${total} 30`} preserveAspectRatio="none" aria-hidden style={style}>
          {bars.map((b, i) => { const at = x; x += b + 1.6; return <rect key={i} x={at} y={0} width={b} height={30} fill={main} />; })}
        </svg>
      );
    }
    case "punched": {
      const holes = Math.max(3, Math.round(h / 130));
      const lines = Math.floor((h - 150) / 62);
      return (
        <svg {...px} style={{ ...style, filter: "drop-shadow(0 14px 18px rgba(20,12,18,0.2))" }}>
          <path
            fillRule="evenodd"
            fill={main}
            d={`M14 0 H${w - 14} Q${w} 0 ${w} 14 V${h - 14} Q${w} ${h} ${w - 14} ${h} H14 Q0 ${h} 0 ${h - 14} V14 Q0 0 14 0 Z ${Array.from({ length: holes }, (_, i) => `M24 ${(h / holes) * (i + 0.5)} a17 17 0 1 0 34 0 a17 17 0 1 0 -34 0 Z`).join(" ")}`}
          />
          <path d={Array.from({ length: lines }, (_, i) => `M82 ${128 + i * 62} H${w - 24}`).join(" ")} stroke={second} strokeWidth={2.5} opacity={0.6} />
          <path d={`M92 0 V${h}`} stroke={second} strokeWidth={4} />
        </svg>
      );
    }
    default:
      return <PackShapeArt el={el} palette={palette} slideBg={slideBg} />;
  }
}
