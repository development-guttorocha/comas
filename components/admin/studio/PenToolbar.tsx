"use client";

import type { CanvasColor } from "@/lib/social/canvas";
import { PEN_STYLES, type PenKind } from "@/lib/social/freehand";
import type { SocialPalette } from "@/lib/social/types";
import styles from "../admin.module.css";
import st from "./studioEditor.module.css";
import { ColorField } from "./inspector/ColorField";
import { Slider } from "./inspector/ShapeStyleInspector";

export type PenSettings = { kind: PenKind; color: CanvasColor; strokeWidth: number };

export const DEFAULT_PEN: PenSettings = { kind: "caneta", color: "primary", strokeWidth: PEN_STYLES.caneta.strokeWidth };

/** Converte a escolha da barra na configuração que a arte usa para desenhar. */
export function penMode(pen: PenSettings) {
  return { color: pen.color, strokeWidth: pen.strokeWidth, opacity: PEN_STYLES[pen.kind].opacity, tip: PEN_STYLES[pen.kind].tip, shade: PEN_STYLES[pen.kind].shade };
}

/** Barra da caneta: aparece acima da arte enquanto o modo desenho está ligado. */
export function PenToolbar({
  pen,
  palette,
  onChange,
  onDone,
}: {
  pen: PenSettings;
  palette: SocialPalette;
  onChange: (next: PenSettings) => void;
  onDone: () => void;
}) {
  const style = PEN_STYLES[pen.kind];
  return (
    <div
      role="toolbar"
      aria-label="Caneta de desenho"
      style={{
        display: "grid",
        gap: 10,
        width: "min(100%, 560px)",
        margin: "0 auto 8px",
        padding: "10px 12px",
        borderRadius: 12,
        background: "#ffffff",
        border: "1px solid rgb(25 7 1 / 14%)",
        boxShadow: "0 6px 18px rgb(25 7 1 / 10%)",
        boxSizing: "border-box",
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        <strong style={{ fontSize: 13 }}>✎ Desenhando</strong>
        <div className={st.pillGrid} style={{ flex: "1 1 auto" }}>
          {(Object.keys(PEN_STYLES) as PenKind[]).map(kind => (
            <button
              key={kind}
              type="button"
              className={st.softChip}
              aria-pressed={pen.kind === kind}
              onClick={() => onChange({ ...pen, kind, strokeWidth: PEN_STYLES[kind].strokeWidth })}
            >
              {PEN_STYLES[kind].label}
            </button>
          ))}
        </div>
        <button type="button" className={`${styles.button} ${styles.primary}`} onClick={onDone}>
          Pronto
        </button>
      </div>
      <Slider
        label="Espessura"
        value={pen.strokeWidth}
        min={style.min}
        max={style.max}
        step={1}
        unit="px"
        onChange={v => onChange({ ...pen, strokeWidth: v })}
      />
      <ColorField label="Cor" value={pen.color} palette={palette} onChange={v => onChange({ ...pen, color: v ?? "primary" })} />
      <span style={{ fontSize: 11.5, opacity: 0.7 }}>Arraste na arte para desenhar. Cada traço vira um elemento que dá para mover, aumentar ou apagar. Esc sai.</span>
    </div>
  );
}
