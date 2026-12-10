"use client";

import type { ReactNode } from "react";
import type { CanvasImageEl, CanvasShadow } from "@/lib/social/canvas";
import { readFocus, ZOOM_MAX, ZOOM_MIN } from "@/lib/social/imageFrame";
import type { SocialPalette } from "@/lib/social/types";
import st from "../studioEditor.module.css";
import { ColorField } from "./ColorField";

export type ImageInspectorProps = {
  el: CanvasImageEl;
  palette: SocialPalette;
  /** Aplica um patch no elemento selecionado (com histórico de desfazer). */
  patch: (changes: Partial<CanvasImageEl>) => void;
};

const TONES: Array<{ id: CanvasImageEl["tone"]; label: string }> = [
  { id: undefined, label: "Original" },
  { id: "bw", label: "Preto e branco" },
  { id: "duo", label: "Duas cores" },
];

const SHADOWS: Array<{ id: CanvasShadow; label: string }> = [
  { id: "none", label: "Nenhuma" },
  { id: "soft", label: "Suave" },
  { id: "hard", label: "Dura" },
];

function Slider({ label, value, min, max, step = 1, suffix = "", onChange }: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (value: number) => void;
}) {
  const shown = step < 1 ? value.toFixed(1) : String(Math.round(value));
  return (
    <label style={{ display: "grid", gap: 4 }}>
      <span style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, fontWeight: 600 }}>
        <span style={{ opacity: 0.75 }}>{label}</span>
        <span style={{ opacity: 0.6, fontVariantNumeric: "tabular-nums" }}>{shown}{suffix}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.currentTarget.value))} />
    </label>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <span className={st.sectionLabel}>{title}</span>
      {children}
    </div>
  );
}

/** Controles avançados da foto no painel do estúdio. */
export function ImageStyleInspector({ el, palette, patch }: ImageInspectorProps) {
  const focus = readFocus(el);
  const centered = focus.fx === 0.5 && focus.fy === 0.5;
  const shadow: CanvasShadow = el.shadow === "hard" ? "hard" : el.shadow && el.shadow !== "none" ? "soft" : "none";
  const border = el.borderWidth ?? 0;

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <Section title="Enquadrar na moldura">
        <Slider label="Zoom" value={focus.zoom} min={ZOOM_MIN} max={ZOOM_MAX} step={0.05} suffix="×" onChange={v => patch({ zoom: v <= 1 ? undefined : v })} />
        <Slider label="Posição horizontal" value={focus.fx * 100} min={0} max={100} suffix="%" onChange={v => patch({ focusX: v })} />
        <Slider label="Posição vertical" value={focus.fy * 100} min={0} max={100} suffix="%" onChange={v => patch({ focusY: v })} />
        <div className={st.pillGrid}>
          <button type="button" className={st.softChip} disabled={centered} onClick={() => patch({ focusX: undefined, focusY: undefined })}>
            Centralizar
          </button>
          <button type="button" className={st.softChip} disabled={centered && focus.zoom === 1} onClick={() => patch({ focusX: undefined, focusY: undefined, zoom: undefined })}>
            Mostrar foto toda
          </button>
        </div>
      </Section>

      <Section title="Tratamento">
        <div className={st.pillGrid}>
          {TONES.map(t => (
            <button key={t.label} type="button" className={st.softChip} aria-pressed={el.tone === t.id} onClick={() => patch({ tone: t.id })}>
              {t.label}
            </button>
          ))}
        </div>
        {el.tone === "duo" ? (
          <>
            <ColorField label="Cor clara (luzes)" value={el.duoLight ?? "accent"} palette={palette} onChange={v => patch({ duoLight: v })} />
            <ColorField label="Cor escura (sombras)" value={el.duoDark ?? "primary"} palette={palette} onChange={v => patch({ duoDark: v })} />
          </>
        ) : null}
      </Section>

      <Section title="Aparência">
        <Slider label="Escurecer" value={Math.round((el.overlay ?? 0) * 100)} min={0} max={90} suffix="%" onChange={v => patch({ overlay: v > 0 ? v / 100 : undefined })} />
        <Slider label="Opacidade" value={Math.round((el.opacity ?? 1) * 100)} min={10} max={100} suffix="%" onChange={v => patch({ opacity: v >= 100 ? undefined : v / 100 })} />
        <Slider label="Cantos arredondados" value={el.radius ?? 0} min={0} max={Math.round(Math.min(el.w, el.h) / 2)} suffix=" px" onChange={v => patch({ radius: v > 0 ? v : undefined })} />
      </Section>

      <Section title="Contorno">
        <Slider label="Espessura" value={border} min={0} max={80} suffix=" px" onChange={v => patch({ borderWidth: v > 0 ? v : undefined })} />
        {border > 0 ? (
          <ColorField label="Cor do contorno" value={el.borderColor ?? "white"} palette={palette} onChange={v => patch({ borderColor: v })} />
        ) : null}
        <div className={st.pillGrid}>
          <button
            type="button"
            className={st.softChip}
            onClick={() => patch({ borderWidth: Math.max(16, Math.round(Math.min(el.w, el.h) * 0.05)), borderColor: "white", radius: undefined, shadow: "soft" })}
          >
            Estilo polaroide
          </button>
        </div>
      </Section>

      <Section title="Sombra">
        <div className={st.pillGrid}>
          {SHADOWS.map(s => (
            <button key={s.id} type="button" className={st.softChip} aria-pressed={shadow === s.id} onClick={() => patch({ shadow: s.id === "none" ? undefined : s.id })}>
              {s.label}
            </button>
          ))}
        </div>
      </Section>
    </div>
  );
}
