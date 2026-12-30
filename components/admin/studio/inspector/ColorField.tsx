"use client";

import type { CanvasColor } from "@/lib/social/canvas";
import { resolveColor } from "@/lib/social/canvas";
import type { SocialPalette } from "@/lib/social/types";

export const PALETTE_TOKENS: Array<{ id: CanvasColor; label: string }> = [
  { id: "primary", label: "Principal" },
  { id: "accent", label: "Destaque" },
  { id: "accentSoft", label: "Suave" },
  { id: "background", label: "Fundo" },
  { id: "surface", label: "Superfície" },
  { id: "note", label: "Mostarda" },
  { id: "white", label: "Branco" },
  { id: "black", label: "Preto" },
];

type Props = {
  label: string;
  value: CanvasColor | undefined;
  palette: SocialPalette;
  onChange: (value: CanvasColor | undefined) => void;
  /** Extra tokens shown before the palette ones (ex.: "contrast" = Automático). */
  extra?: Array<{ id: CanvasColor; label: string }>;
  /** Shows a "Nenhuma" swatch that sets the value to undefined/transparent. */
  allowNone?: boolean;
};

/** Cores da paleta (tokens, recoloridas ao trocar a paleta) + cor livre em hex. */
export function ColorField({ label, value, palette, onChange, extra = [], allowNone }: Props) {
  const tokens = [...extra, ...PALETTE_TOKENS];
  const hex = typeof value === "string" && value.startsWith("#") ? value : resolveColor(value ?? "primary", palette);
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <span style={{ fontSize: 11.5, fontWeight: 600, opacity: 0.75 }}>{label}</span>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
        {allowNone ? (
          <button
            type="button"
            data-swatch=""
            title="Nenhuma"
            aria-label="Nenhuma"
            aria-pressed={value === undefined || value === "transparent"}
            onClick={() => onChange("transparent")}
            style={swatchStyle("transparent", value === undefined || value === "transparent", true)}
          />
        ) : null}
        {tokens.map(t => (
          <button
            key={t.id}
            type="button"
            data-swatch=""
            title={t.label}
            aria-label={t.label}
            aria-pressed={value === t.id}
            onClick={() => onChange(t.id)}
            style={swatchStyle(t.id === "contrast" ? "linear-gradient(135deg,#fff 50%,#111 50%)" : resolveColor(t.id, palette), value === t.id)}
          />
        ))}
        <label title="Cor livre" style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11 }}>
          <input
            type="color"
            data-swatch=""
            aria-label={`${label}: cor livre`}
            value={/^#[0-9a-f]{6}$/i.test(hex) ? hex : "#000000"}
            onChange={e => onChange(e.currentTarget.value as CanvasColor)}
            style={{ width: 28, height: 28, padding: 0, border: "1px solid #ccc", borderRadius: 6, background: "none" }}
          />
          {typeof value === "string" && value.startsWith("#") ? value : "livre"}
        </label>
      </div>
    </div>
  );
}

function swatchStyle(bg: string, active: boolean, none = false): React.CSSProperties {
  return {
    width: 26,
    height: 26,
    borderRadius: 999,
    background: none ? "repeating-linear-gradient(45deg,#fff 0 4px,#e33 4px 6px)" : bg,
    border: active ? "2px solid #111" : "1px solid rgba(0,0,0,.2)",
    boxShadow: active ? "0 0 0 2px #fff inset" : undefined,
    cursor: "pointer",
  };
}
