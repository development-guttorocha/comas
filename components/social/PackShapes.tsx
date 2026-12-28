import type { CSSProperties } from "react";
import { contrastRatio, resolveColor, type CanvasShapeEl } from "@/lib/social/canvas";
import { darkest } from "./darkest";
import type { SocialPalette } from "@/lib/social/types";

/**
 * Peças dos pacotes Ateliê (tecido e costura) e Anos 70 (listras, disco, televisão, letreiro).
 * Como na Mesa Criativa, sem filtros por `url(#id)`, para sair igual no PNG exportado.
 */

const PAPER = "#FFFDF8";
const CREAM = "#FFF8E9";
const INK = "#201A1E";
const STEEL = "#B9BCC4";
const WOOD = "#C99A62";
const full: CSSProperties = { width: "100%", height: "100%", display: "block", overflow: "visible" };
const SHADE = "rgba(20,12,18,0.24)";

/** Trama do tecido por cima da cor da peça. */
function weave(pattern: string, second: string): CSSProperties {
  switch (pattern) {
    case "jeans":
      return {
        backgroundImage: [
          "radial-gradient(ellipse at 48% 44%, rgba(255,255,255,0.16), transparent 62%)",
          "repeating-linear-gradient(118deg, rgba(255,255,255,0.15) 0 4px, transparent 4px 11px)",
          "repeating-linear-gradient(118deg, rgba(10,14,30,0.12) 0 3px, transparent 3px 17px)",
        ].join(", "),
      };
    case "xadrez":
      return {
        backgroundImage: [
          `repeating-linear-gradient(90deg, ${second}59 0 44px, transparent 44px 108px)`,
          `repeating-linear-gradient(0deg, ${second}59 0 44px, transparent 44px 108px)`
        ,
        ].join(", "),
      };
    case "poa":
      return { backgroundImage: `radial-gradient(${second} 7px, transparent 8px), radial-gradient(${second} 7px, transparent 8px)`, backgroundSize: "64px 64px", backgroundPosition: "0 0, 32px 32px" };
    case "listra":
      return { backgroundImage: `repeating-linear-gradient(90deg, ${second}80 0 14px, transparent 14px 46px)` };
    default:
      return { backgroundImage: "radial-gradient(ellipse at 40% 30%, rgba(255,255,255,0.14), transparent 60%), radial-gradient(ellipse at 80% 90%, rgba(20,12,18,0.05), transparent 55%)" };
  }
}

/** Borda em zigue-zague de tesoura de picote. */
function pinked(w: number, h: number): string {
  const tooth = 13;
  const pts: string[] = [];
  const side = (len: number, at: (d: number, inset: number) => [number, number]) => {
    const n = Math.max(2, Math.round(len / (tooth * 2)));
    for (let i = 0; i < n; i++) {
      pts.push(at((len / n) * i, tooth).map(v => v.toFixed(1)).join(" "));
      pts.push(at((len / n) * (i + 0.5), 0).map(v => v.toFixed(1)).join(" "));
    }
  };
  side(w, (d, i) => [d, i]);
  side(h, (d, i) => [w - i, d]);
  side(w, (d, i) => [w - d, h - i]);
  side(h, (d, i) => [i, h - d]);
  return `M${pts.join(" L")} Z`;
}

const roundStar = (r1: number, r2: number) =>
  `M${Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? r2 : r1;
    const t = (i * Math.PI) / 5 - Math.PI / 2;
    return `${(500 + Math.cos(t) * r).toFixed(1)} ${(530 + Math.sin(t) * r).toFixed(1)}`;
  }).join(" L")} Z`;

function scallop(n: number, r: number, bump: number): string {
  const pt = (i: number) => {
    const t = (i / n) * Math.PI * 2;
    return `${(100 + Math.cos(t) * r).toFixed(2)} ${(100 + Math.sin(t) * r).toFixed(2)}`;
  };
  return `M${pt(0)} ${Array.from({ length: n }, (_, i) => `A${bump} ${bump} 0 0 1 ${pt(i + 1)}`).join(" ")} Z`;
}

export function PackShapeArt({ el, palette, slideBg }: { el: CanvasShapeEl; palette: SocialPalette; slideBg: string }) {
  const main = resolveColor(el.fill, palette, slideBg);
  const second = resolveColor(el.borderColor ?? "accentSoft", palette, slideBg);
  const { w, h } = el;
  const style: CSSProperties = { ...full, opacity: el.opacity ?? 1 };
  const px = { viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: "none", "aria-hidden": true } as const;
  const inkOn = (bg: string) => (contrastRatio(bg, PAPER) >= 3 ? PAPER : INK);

  switch (el.shape) {
    case "fabric": {
      const [pattern = "liso", ...extras] = (el.glyph ?? "liso").split("+");
      const cut = extras.includes("picote");
      const sewn = extras.includes("costura");
      return (
        <div aria-hidden style={{ position: "relative", width: "100%", height: "100%", opacity: el.opacity ?? 1, filter: cut || sewn ? "drop-shadow(0 8px 9px rgba(20,12,18,0.26))" : undefined }}>
          <div style={{ position: "absolute", inset: 0, backgroundColor: main, borderRadius: el.radius ?? 0, clipPath: cut ? `path("${pinked(w, h)}")` : undefined, ...weave(pattern, second) }} />
          {sewn ? (
            <svg {...px} style={{ ...full, position: "absolute", inset: 0 }}>
              <rect x={26} y={26} width={Math.max(1, w - 52)} height={Math.max(1, h - 52)} rx={Math.max(0, (el.radius ?? 0) - 14)} fill="none" stroke={inkOn(main)} strokeWidth={4.5} strokeDasharray="18 11" strokeLinecap="round" opacity={0.85} />
            </svg>
          ) : null}
        </div>
      );
    }
    case "star-patch": {
      const d = roundStar(440, 282);
      return (
        <svg viewBox="0 0 1000 1000" aria-hidden style={{ ...style, filter: "drop-shadow(0 12px 12px rgba(20,12,18,0.3))" }}>
          <path d={d} fill={main} stroke={main} strokeWidth={104} strokeLinejoin="round" />
          {/* Fios desfiados na borda e trama por dentro. */}
          <path d={d} fill="none" stroke={PAPER} strokeWidth={114} strokeLinejoin="round" strokeDasharray="3 9" opacity={0.55} />
          <path d={d} fill={main} stroke={main} strokeWidth={90} strokeLinejoin="round" />
          <path d={d} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth={86} strokeLinejoin="round" strokeDasharray="2 6" />
          <path d={d} fill="none" stroke={second} strokeWidth={8} strokeLinejoin="round" strokeLinecap="round" strokeDasharray="26 17" transform="translate(500 530) scale(1.045) translate(-500 -530)" />
        </svg>
      );
    }
    case "woven-label":
      return (
        <svg {...px} style={{ ...style, filter: "drop-shadow(0 12px 13px rgba(20,12,18,0.28))" }}>
          <rect width={w} height={h} rx={6} fill={main} />
          <path d={Array.from({ length: Math.floor(h / 14) }, (_, i) => `M0 ${i * 14 + 7} H${w}`).join(" ")} stroke="rgba(20,12,18,0.03)" strokeWidth={6} />
          <rect width={34} height={h} fill="rgba(20,12,18,0.08)" /><rect x={w - 34} width={34} height={h} fill="rgba(20,12,18,0.08)" />
          <rect x={56} y={22} width={w - 112} height={h - 44} fill="none" stroke={second} strokeWidth={5} />
          {[17, w - 17].map(x => (
            <path key={x} d={Array.from({ length: Math.floor((h - 30) / 26) }, (_, i) => `M${x - 9} ${22 + i * 26} l18 13 M${x + 9} ${22 + i * 26} l-18 13`).join(" ")} stroke={second} strokeWidth={4} strokeLinecap="round" />
          ))}
        </svg>
      );
    case "hoop":
      return (
        <svg viewBox="0 0 1000 1060" aria-hidden style={{ ...style, filter: "drop-shadow(0 16px 18px rgba(20,12,18,0.3))" }}>
          <rect x={462} y={0} width={76} height={54} rx={9} fill={STEEL} /><path d="M476 12 H524 M476 27 H524 M476 42 H524" stroke="rgba(20,12,18,0.3)" strokeWidth={5} />
          <rect x={440} y={42} width={48} height={40} rx={7} fill={WOOD} /><rect x={512} y={42} width={48} height={40} rx={7} fill={WOOD} />
          <circle cx={500} cy={560} r={458} fill={main} />
          <circle cx={500} cy={560} r={468} fill="none" stroke={WOOD} strokeWidth={50} />
          <circle cx={500} cy={560} r={486} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={7} />
          <circle cx={500} cy={560} r={464} fill="none" stroke="rgba(70,38,14,0.42)" strokeWidth={5} />
          <circle cx={500} cy={560} r={441} fill="none" stroke="rgba(20,12,18,0.13)" strokeWidth={10} />
        </svg>
      );
    case "measure-tape": {
      const vertical = h >= w;
      const len = vertical ? h : w;
      const thick = vertical ? w : h;
      const unit = 21;
      const marks = Math.floor(len / unit);
      const ink = inkOn(main);
      return (
        <svg {...px} style={{ ...style, filter: "drop-shadow(0 6px 7px rgba(20,12,18,0.26))" }}>
          <rect width={w} height={h} fill={main} />
          {Array.from({ length: marks }, (_, i) => {
            const at = i * unit + unit / 2;
            const size = thick * (i % 5 === 0 ? 0.42 : 0.2);
            return <path key={i} d={vertical ? `M${w} ${at} h${-size}` : `M${at} ${h} v${-size}`} stroke={ink} strokeWidth={i % 5 === 0 ? 5 : 3} />;
          })}
          {Array.from({ length: Math.floor(marks / 5) }, (_, i) => {
            const at = (i + 1) * 5 * unit + unit / 2;
            return <text key={i} x={vertical ? thick * 0.3 : at} y={vertical ? at + 14 : thick * 0.4} fill={ink} fontFamily="var(--font-dm-sans), sans-serif" fontWeight={800} fontSize={Math.min(40, thick * 0.3)} textAnchor="middle">{i + 1}</text>;
          })}
        </svg>
      );
    }
    case "sew-button":
      return (
        <svg viewBox="0 0 100 100" aria-hidden style={{ ...style, filter: "drop-shadow(0 5px 5px rgba(20,12,18,0.32))" }}>
          <circle cx={50} cy={50} r={46} fill={main} /><circle cx={50} cy={50} r={46} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth={4} />
          <circle cx={50} cy={50} r={33} fill="rgba(20,12,18,0.1)" stroke="rgba(20,12,18,0.18)" strokeWidth={3} />
          {[[39, 39], [61, 39], [39, 61], [61, 61]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={6} fill="rgba(20,12,18,0.6)" />)}
          <path d="M39 39 L61 61 M61 39 L39 61" stroke={second} strokeWidth={6} strokeLinecap="round" />
        </svg>
      );
    case "zipper": {
      const n = Math.floor(h / 24);
      const cx = w / 2;
      return (
        <svg {...px} style={{ ...style, filter: "drop-shadow(0 5px 6px rgba(20,12,18,0.3))" }}>
          <rect x={w * 0.12} width={w * 0.76} height={h} fill={main} />
          <path d={`M${w * 0.2} 0 V${h} M${w * 0.8} 0 V${h}`} stroke={second} strokeWidth={4} strokeDasharray="15 10" />
          {Array.from({ length: n }, (_, i) => <rect key={i} x={i % 2 ? cx - 25 : cx - 7} y={i * 24 + 4} width={32} height={15} rx={5} fill={i % 2 ? "#D9DBE1" : STEEL} stroke="rgba(20,12,18,0.3)" strokeWidth={2} />)}
          <path d={`M${cx - 32} 66 h64 l-9 78 h-46 Z`} fill={STEEL} stroke="rgba(20,12,18,0.35)" strokeWidth={4} strokeLinejoin="round" />
          <rect x={cx - 17} y={130} width={34} height={122} rx={16} fill="#D9DBE1" stroke="rgba(20,12,18,0.35)" strokeWidth={4} /><rect x={cx - 7} y={206} width={14} height={30} rx={7} fill="rgba(20,12,18,0.5)" />
        </svg>
      );
    }
    case "hang-tag": {
      const c = Math.min(w, h) * 0.2;
      return (
        <svg {...px} style={{ ...style, filter: "drop-shadow(0 16px 18px rgba(20,12,18,0.26))" }}>
          <path fillRule="evenodd" fill={main} d={`M${c} 0 H${w - c} L${w} ${c} V${h - 24} Q${w} ${h} ${w - 24} ${h} H24 Q0 ${h} 0 ${h - 24} V${c} Z M${w / 2 - 30} 78 a30 30 0 1 0 60 0 a30 30 0 1 0 -60 0 Z`} />
          <circle cx={w / 2} cy={78} r={38} fill="none" stroke={second} strokeWidth={14} />
          <path d={`M${c + 14} 26 H${w - c - 14} L${w - 26} ${c + 14} V${h - 26} H26 V${c + 14} Z`} fill="none" stroke={second} strokeWidth={4} strokeDasharray="17 11" />
        </svg>
      );
    }
    case "clothespin":
      return (
        <svg viewBox="0 0 60 150" aria-hidden style={{ ...style, filter: "drop-shadow(3px 6px 4px rgba(20,12,18,0.3))" }}>
          <path d="M8 4 Q18 -2 28 4 V148 H16 Q10 90 8 4 Z" fill={WOOD} /><path d="M32 4 Q42 -2 52 4 Q50 90 44 148 H32 Z" fill={WOOD} /><path d="M32 4 Q42 -2 52 4 Q50 90 44 148 H32 Z" fill="rgba(70,38,14,0.18)" />
          <path d="M4 56 H56 M4 66 H56" stroke={STEEL} strokeWidth={6} strokeLinecap="round" />
        </svg>
      );
    case "needle-thread":
      return (
        <svg viewBox="0 0 420 220" aria-hidden style={style}>
          <path d="M24 176 C88 60 150 226 212 128 S292 22 352 52" fill="none" stroke={main} strokeWidth={7} strokeLinecap="round" />
          <path d="M318 82 L404 10" stroke="#8B8F99" strokeWidth={11} strokeLinecap="round" /><path d="M322 78 L400 13" stroke="#E6E8ED" strokeWidth={4} strokeLinecap="round" /><path d="M334 69 L352 54" stroke="rgba(20,12,18,0.6)" strokeWidth={4} strokeLinecap="round" />
        </svg>
      );
    case "care-symbols":
      return (
        <svg viewBox="0 0 520 90" aria-hidden style={style} fill="none" stroke={main} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 26 Q18 14 28 26 T48 26 T68 26 T88 26 M8 26 L20 78 H78 L88 26" /><path d="M168 12 L208 78 H128 Z" />
          <rect x={250} y={12} width={68} height={68} rx={4} /><circle cx={284} cy={46} r={24} />
          <path d="M352 74 Q356 38 396 38 H424 L434 74 Z M372 38 Q374 20 392 20 H420" /><circle cx={484} cy={46} r={30} />
        </svg>
      );

    /* ---- Anos 70 */
    case "arches": {
      const colors = [main, second, CREAM, darkest(palette)];
      const t = w * 0.085;
      return (
        <svg {...px} style={style}>
          {colors.map((c, i) => {
            const r = w / 2 - t * (i + 0.5);
            return <path key={i} d={`M${w / 2 - r} ${h} V${w / 2} A${r} ${r} 0 0 1 ${w / 2 + r} ${w / 2} V${h}`} fill="none" stroke={c} strokeWidth={t + 1} />;
          })}
        </svg>
      );
    }
    case "sunrays": {
      const n = 22;
      const r = Math.hypot(w, h);
      const at = (k: number) => `${(w / 2 + Math.cos(k) * r).toFixed(0)} ${(h / 2 + Math.sin(k) * r).toFixed(0)}`;
      return (
        <svg {...px} style={{ ...style, overflow: "hidden" }}>
          <path d={Array.from({ length: n }, (_, i) => `M${w / 2} ${h / 2} L${at(((i - 0.25) / n) * Math.PI * 2)} L${at(((i + 0.25) / n) * Math.PI * 2)} Z`).join(" ")} fill={main} />
        </svg>
      );
    }
    case "stripe-turn": {
      const colors = [main, second, CREAM, darkest(palette)];
      const t = Math.min(w, h) * 0.11;
      return (
        <svg {...px} style={style}>
          {colors.map((c, i) => {
            const off = t * (i + 0.5);
            const r = Math.min(w, h) * 0.72 - off;
            return <path key={i} d={`M0 ${off} H${w - off - r} A${r} ${r} 0 0 1 ${w - off} ${off + r} V${h}`} fill="none" stroke={c} strokeWidth={t + 1} />;
          })}
        </svg>
      );
    }
    case "checker": {
      const s = h / 2;
      const n = Math.ceil(w / s);
      const c = w / n;
      return (
        <svg {...px} style={style}>
          <path d={Array.from({ length: n }, (_, i) => `M${i * c} ${i % 2 ? s : 0} h${c} v${s} h${-c} Z`).join(" ")} fill={main} />
        </svg>
      );
    }
    case "vinyl":
      return (
        <svg viewBox="0 0 200 200" aria-hidden style={{ ...style, filter: "drop-shadow(0 12px 14px rgba(20,12,18,0.32))" }}>
          <circle cx={100} cy={100} r={99} fill="#1B1718" />
          {[90, 82, 74, 66, 58, 50].map(r => <circle key={r} cx={100} cy={100} r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={1.2} />)}
          <path d="M100 100 L30 30 A99 99 0 0 1 62 9 Z M100 100 L170 170 A99 99 0 0 1 138 191 Z" fill="rgba(255,255,255,0.1)" />
          <circle cx={100} cy={100} r={36} fill={main} /><circle cx={100} cy={100} r={27} fill="none" stroke={second} strokeWidth={5} /><circle cx={100} cy={100} r={5} fill={PAPER} />
        </svg>
      );
    case "retro-tv":
      return (
        <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden style={{ ...style, filter: "drop-shadow(0 18px 18px rgba(20,12,18,0.3))" }}>
          <path d="M470 170 L330 14 M500 170 L668 24" stroke={INK} strokeWidth={13} strokeLinecap="round" /><circle cx={330} cy={16} r={17} fill={second} /><circle cx={668} cy={24} r={17} fill={second} />
          <path d="M200 900 L150 996 M800 900 L850 996" stroke={INK} strokeWidth={30} strokeLinecap="round" />
          <rect y={150} width={1000} height={780} rx={92} fill={main} /><rect x={18} y={168} width={964} height={744} rx={78} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth={8} />
          <rect x={48} y={212} width={690} height={656} rx={92} fill={INK} />
          <rect x={776} y={226} width={180} height={628} rx={34} fill={second} />
          {[320, 462].map((y, i) => <g key={y}><circle cx={866} cy={y} r={54} fill={INK} /><path d={i ? `M866 ${y} L900 ${y - 26}` : `M866 ${y} L836 ${y - 32}`} stroke={PAPER} strokeWidth={11} strokeLinecap="round" /></g>)}
          <path d={Array.from({ length: 7 }, (_, i) => `M806 ${570 + i * 38} H926`).join(" ")} stroke={INK} strokeWidth={13} strokeLinecap="round" opacity={0.75} />
        </svg>
      );
    case "cassette":
      return (
        <svg viewBox="0 0 900 540" preserveAspectRatio="none" aria-hidden style={{ ...style, filter: "drop-shadow(0 14px 15px rgba(20,12,18,0.3))" }}>
          <rect width={900} height={540} rx={42} fill={main} /><rect x={12} y={12} width={876} height={516} rx={34} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth={6} />
          <rect x={54} y={46} width={792} height={352} rx={22} fill={PAPER} />
          <rect x={54} y={346} width={792} height={52} fill={second} /><rect x={54} y={328} width={792} height={12} fill={main} />
          <path d="M210 540 L246 436 H654 L690 540 Z" fill="rgba(20,12,18,0.28)" />
          {[[34, 34], [866, 34], [34, 506], [866, 506]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={10} fill="rgba(20,12,18,0.45)" />)}
          <circle cx={320} cy={490} r={15} fill={INK} /><circle cx={580} cy={490} r={15} fill={INK} />
        </svg>
      );
    case "bulb-sign": {
      const b = 34;
      const bodyH = h * 0.8;
      const nx = Math.round((w - 2 * b) / 66);
      const ny = Math.round((bodyH - 2 * b) / 66);
      const bulbs: Array<[number, number]> = [];
      for (let i = 0; i <= nx; i++) { const x = b + ((w - 2 * b) / nx) * i; bulbs.push([x, b], [x, bodyH - b]); }
      for (let i = 1; i < ny; i++) { const y = b + ((bodyH - 2 * b) / ny) * i; bulbs.push([b, y], [w - b, y]); }
      return (
        <svg {...px} style={{ ...style, filter: "drop-shadow(0 16px 16px rgba(20,12,18,0.32))" }}>
          <path d={`M40 0 H${w - 40} Q${w} 0 ${w} 40 V${bodyH - 40} Q${w} ${bodyH} ${w - 40} ${bodyH} H${w * 0.4} L${w * 0.14} ${h} L${w * 0.2} ${bodyH} H40 Q0 ${bodyH} 0 ${bodyH - 40} V40 Q0 0 40 0 Z`} fill={main} />
          <rect x={64} y={64} width={w - 128} height={bodyH - 128} rx={16} fill="none" stroke={second} strokeWidth={6} />
          {bulbs.map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r={14} fill={second} /><circle cx={x} cy={y} r={8} fill={PAPER} /></g>)}
        </svg>
      );
    }
    case "scallop":
      return (
        <svg viewBox="0 0 200 200" aria-hidden style={{ ...style, filter: `drop-shadow(0 6px 7px ${SHADE})` }}>
          <path d={scallop(18, 88, 15.6)} fill={main} /><circle cx={100} cy={100} r={78} fill="none" stroke={second} strokeWidth={3.5} />
        </svg>
      );
    default:
      return null;
  }
}
