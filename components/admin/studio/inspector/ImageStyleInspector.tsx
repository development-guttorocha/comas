"use client";

import type { ReactNode } from "react";
import type { CanvasImageEl, CanvasShadow } from "@/lib/social/canvas";
import { imageMayBeTransparent } from "@/components/social/CanvasImageArt";
import { readFocus, ZOOM_MAX, ZOOM_MIN } from "@/lib/social/imageFrame";
import { phoneGeometry, PHOTO_MASKS, photoMaskPath, readPhotoMask, type PhotoMask } from "@/lib/social/photoMask";
import { horizonFor, swapVisitor, VISITORS, visitorOf, visitorSrc } from "@/lib/social/visitors";
import type { SocialPalette } from "@/lib/social/types";
import st from "../studioEditor.module.css";
import { ColorField } from "./ColorField";

export type ImageInspectorProps = {
  el: CanvasImageEl;
  palette: SocialPalette;
  /** Aplica um patch no elemento selecionado (com histórico de desfazer). */
  patch: (changes: Partial<CanvasImageEl>) => void;
  /** Põe mais uma pessoa ao lado da figura selecionada. */
  onCompany?: () => void;
};

const TONES: Array<{ id: CanvasImageEl["tone"]; label: string }> = [
  { id: undefined, label: "Original" },
  { id: "bw", label: "Preto e branco" },
  { id: "tint", label: "Um tom só" },
  { id: "duo", label: "Duas cores" },
  { id: "stamp", label: "Carimbo" },
];

const SHADOWS: Array<{ id: CanvasShadow; label: string }> = [
  { id: "none", label: "Nenhuma" },
  { id: "soft", label: "Suave" },
  { id: "hard", label: "Dura" },
];

const TEXTURES: Array<{ id: CanvasImageEl["texture"]; label: string }> = [
  { id: undefined, label: "Nenhuma" },
  { id: "grain", label: "Grão" },
  { id: "halftone", label: "Retícula" },
  { id: "weave", label: "Trama" },
  { id: "scan", label: "Varredura" },
];

const FADES: Array<{ id: CanvasImageEl["textureFade"]; label: string }> = [
  { id: undefined, label: "Na foto toda" },
  { id: "top", label: "Some para baixo" },
  { id: "bottom", label: "Some para cima" },
  { id: "left", label: "Some para a direita" },
  { id: "right", label: "Some para a esquerda" },
];

const SHAPES: Array<{ id: PhotoMask | undefined; label: string }> = [{ id: undefined, label: "Retângulo" }, ...PHOTO_MASKS];

/** Miniatura do formato: a forma chapada numa caixinha. */
function ShapeIcon({ mask }: { mask: PhotoMask | undefined }) {
  const w = mask === "phone" ? 20 : mask === "arch" || mask === "oval" ? 26 : 32;
  const h = 32;
  const x = (32 - w) / 2;
  return (
    <svg viewBox="0 0 32 32" width={26} height={26} aria-hidden style={{ width: 26, height: 26 }}>
      <g transform={`translate(${x} 0)`}>
        {!mask ? <rect width={w} height={h} rx={3} fill="currentColor" /> : null}
        {mask === "browser" ? <path d="M3 4h26a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM2.500 11v13.500h27V11z" fill="currentColor" fillRule="evenodd" /> : null}
        {mask === "phone" ? (
          <>
            <rect width={w} height={h} rx={phoneGeometry(w, h, 2).radius} fill="currentColor" />
            <path d={photoMaskPath("phone", w, h, 2)} fill="#fff" opacity={0.55} />
          </>
        ) : mask && mask !== "browser" ? (
          <path d={photoMaskPath(mask, w, h)} fill="currentColor" />
        ) : null}
      </g>
    </svg>
  );
}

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
export function ImageStyleInspector({ el, palette, patch, onCompany }: ImageInspectorProps) {
  const focus = readFocus(el);
  const centered = focus.fx === 0.5 && focus.fy === 0.5;
  const shadow: CanvasShadow = el.shadow === "hard" ? "hard" : el.shadow && el.shadow !== "none" ? "soft" : "none";
  const border = el.borderWidth ?? 0;
  const mask = readPhotoMask(el.mask);
  const person = visitorOf(el.src);
  const phone = mask === "phone", browser = mask === "browser";

  return (
    <div style={{ display: "grid", gap: 18 }}>
      {person ? (
        <Section title="Público">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 6 }} role="group" aria-label="Quem aparece">
            {VISITORS.map(v => (
              <button key={v.id} type="button" className={st.softChip} title={v.label} aria-label={v.label} aria-pressed={v.id === person.id} onClick={() => patch(swapVisitor(el, v.id))} style={{ display: "grid", placeItems: "center", padding: 4, minHeight: 60 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={visitorSrc(v.id)} alt="" width={34} height={50} loading="lazy" style={{ width: 34, height: 50, objectFit: "contain" }} />
              </button>
            ))}
          </div>
          <div className={st.pillGrid}>
            <button type="button" className={st.softChip} aria-pressed={el.horizon !== undefined} onClick={() => patch({ horizon: el.horizon === undefined ? horizonFor(el) : undefined })}>
              Muda de tamanho ao andar
            </button>
            {onCompany ? <button type="button" className={st.softChip} onClick={onCompany}>Mais gente</button> : null}
          </div>
        </Section>
      ) : null}

      <Section title="Formato da foto">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 6 }}>
          {SHAPES.map(m => (
            <button
              key={m.label}
              type="button"
              className={st.softChip}
              title={m.label}
              aria-label={m.label}
              aria-pressed={mask === m.id}
              onClick={() => patch({ mask: m.id, ...(m.id === "phone" && !el.borderColor ? { borderColor: "black" } : {}) })}
              style={{ display: "grid", placeItems: "center", padding: 4, minHeight: 40 }}
            >
              <ShapeIcon mask={m.id} />
            </button>
          ))}
        </div>
      </Section>

      {browser ? (
        <Section title="Barra de endereço">
          <input className={st.inspectorInput} type="text" value={el.address ?? ""} maxLength={80} placeholder="seusite.com.br" aria-label="Texto da barra de endereço" onChange={e => patch({ address: e.currentTarget.value || undefined })} />
        </Section>
      ) : null}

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
          <button type="button" className={st.softChip} aria-pressed={Boolean(el.turn)} title="A moldura fica reta e só a foto gira" onClick={() => patch({ turn: el.turn === 90 ? 180 : el.turn === 180 ? 270 : el.turn === 270 ? undefined : 90 })}>
            Deitar a foto{el.turn ? ` (${el.turn}°)` : ""}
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
        {el.tone === "tint" ? <ColorField label="Cor do tom" value={el.duoDark ?? "accent"} palette={palette} onChange={v => patch({ duoDark: v })} /> : null}
        {el.tone === "duo" || el.tone === "stamp" ? (
          <>
            {el.tone === "stamp" ? <Slider label="Tinta clara" value={el.stampLevel ?? 50} min={0} max={100} suffix="%" onChange={v => patch({ stampLevel: v })} /> : null}
            <ColorField label="Cor clara (luzes)" value={el.duoLight ?? "accent"} palette={palette} onChange={v => patch({ duoLight: v })} />
            <ColorField label="Cor escura (sombras)" value={el.duoDark ?? "primary"} palette={palette} onChange={v => patch({ duoDark: v })} />
          </>
        ) : null}
      </Section>

      <Section title="Aparência">
        <Slider label="Escurecer" value={Math.round((el.overlay ?? 0) * 100)} min={0} max={90} suffix="%" onChange={v => patch({ overlay: v > 0 ? v / 100 : undefined })} />
        <Slider label="Opacidade" value={Math.round((el.opacity ?? 1) * 100)} min={10} max={100} suffix="%" onChange={v => patch({ opacity: v >= 100 ? undefined : v / 100 })} />
        {mask ? null : (
          <Slider label="Cantos arredondados" value={el.radius ?? 0} min={0} max={Math.round(Math.min(el.w, el.h) / 2)} suffix=" px" onChange={v => patch({ radius: v > 0 ? v : undefined })} />
        )}
      </Section>

      <Section title="Textura na foto">
        <div className={st.pillGrid}>
          {TEXTURES.map(t => (
            <button key={t.label} type="button" className={st.softChip} aria-pressed={el.texture === t.id} onClick={() => patch({ texture: t.id })}>
              {t.label}
            </button>
          ))}
        </div>
        {el.texture ? (
          <div className={st.pillGrid} role="group" aria-label="Onde a textura aparece">
            {FADES.map(f => (
              <button key={f.label} type="button" className={st.softChip} aria-pressed={el.textureFade === f.id} onClick={() => patch({ textureFade: f.id })}>
                {f.label}
              </button>
            ))}
          </div>
        ) : null}
      </Section>

      <Section title={phone ? "Aparelho" : browser ? "Janela" : "Contorno"}>
        <Slider
          label={phone ? "Borda do aparelho" : "Espessura"}
          value={phone ? Math.round(phoneGeometry(el.w, el.h, el.borderWidth).bezel) : border}
          min={0}
          max={phone ? Math.round(Math.min(el.w, el.h) / 4) : 80}
          suffix=" px"
          onChange={v => patch({ borderWidth: v > 0 ? v : undefined })}
        />
        {border > 0 || phone || browser ? (
          <ColorField label={phone ? "Cor do aparelho" : browser ? "Cor da janela" : "Cor do contorno"} value={el.borderColor ?? (phone ? "black" : "white")} palette={palette} onChange={v => patch({ borderColor: v })} />
        ) : null}
        {!mask && imageMayBeTransparent(el) ? (
          <>
            <Slider label="Contorno do recorte" value={el.cutline ?? 0} min={0} max={40} suffix=" px" onChange={v => patch({ cutline: v > 0 ? v : undefined, ...(v > 0 ? { borderWidth: undefined } : {}) })} />
            {el.cutline && !border ? <ColorField label="Cor do recorte" value={el.borderColor ?? "white"} palette={palette} onChange={v => patch({ borderColor: v })} /> : null}
          </>
        ) : null}
        {mask ? null : (
          <div className={st.pillGrid}>
            <button
              type="button"
              className={st.softChip}
              onClick={() => patch({ borderWidth: Math.max(16, Math.round(Math.min(el.w, el.h) * 0.05)), borderColor: "white", radius: undefined, shadow: "soft" })}
            >
              Estilo polaroide
            </button>
          </div>
        )}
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
