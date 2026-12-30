"use client";

import type { CanvasShadow, CanvasShapeEl } from "@/lib/social/canvas";
import { isMesaShape, SHAPE_STROKE_WIDTH, shapeStrokeKind, shapeStrokeWidth } from "@/lib/social/canvas";
import { VEILS } from "@/lib/social/textureCss";
import type { SocialPalette } from "@/lib/social/types";
import { PRINTS } from "@/components/social/CartazShapes";
import st from "../studioEditor.module.css";
import { ColorField } from "./ColorField";
import { DashChips } from "./DashChips";
import { ObjectChoice } from "../LookPanel";

export type ShapeInspectorProps = {
  el: CanvasShapeEl;
  palette: SocialPalette;
  /** Aplica um patch no elemento selecionado (com histórico de desfazer). */
  patch: (changes: Partial<CanvasShapeEl>) => void;
};

/** Opacidade padrão de formas que já nascem transparentes. */
const DEFAULT_OPACITY: Partial<Record<CanvasShapeEl["shape"], number>> = {
  frame: 0.16,
  "notebook-margin": 0.32,
  tape: 0.8,
};

/** Formas que já vêm com sombra própria (a escolha do painel substitui). */
const BUILT_IN_SHADOW = new Set<CanvasShapeEl["shape"]>(["receipt", "ticket", "stamp", "torn", "phone", "badge-star", "object-photo"]);

/** Peças desenhadas com duas cores. */
const SECOND_COLOR = new Set<CanvasShapeEl["shape"]>([
  "sticker", "lanyard", "pocket", "ornament", "punched",
  "fabric", "star-patch", "woven-label", "sew-button", "zipper", "hang-tag", "arches", "stripe-turn", "vinyl", "retro-tv", "cassette", "bulb-sign", "scallop", "menu", "alert", "menu-bar", "patch-oval", "patch-tag", "cut-object",
]);

/** Formas que repetem uma palavra ou um símbolo escolhido pela pessoa. */
const WORD_SHAPES = new Set<CanvasShapeEl["shape"]>(["ghost-text", "glyph-grid", "ribbon-wave", "ribbon-front", "menu", "alert", "menu-bar", "search-pill", "bracket-tag", "patch-oval", "patch-tag", "ring-stamp"]);
const RIBBONS = new Set<CanvasShapeEl["shape"]>(["ribbon-wave", "ribbon-front", "ribbon-back"]);
const FABRICS = [{ id: "jeans", label: "Jeans" }, { id: "xadrez", label: "Xadrez" }, { id: "poa", label: "Poá" }, { id: "listra", label: "Listra" }, { id: "liso", label: "Liso" }];
const WIRES = [{ id: "fio", label: "Fio" }, { id: "moldura", label: "Moldura" }];
const FADES = [{ id: "baixo", label: "Embaixo" }, { id: "cima", label: "Em cima" }, { id: "centro", label: "No centro" }];
const LIGHTS = [{ id: "janela", label: "Janela" }, { id: "folhas", label: "Folhas" }];

const SHADOWS: Array<{ id: CanvasShadow; label: string }> = [
  { id: "none", label: "Nenhuma" },
  { id: "soft", label: "Suave" },
  { id: "hard", label: "Dura" },
];

/** Controles de cor, traço, transparência, cantos, sombra, giro e espelho das formas. */
export function ShapeStyleInspector({ el, palette, patch }: ShapeInspectorProps) {
  const kind = shapeStrokeKind(el.shape);
  const opacity = el.opacity ?? DEFAULT_OPACITY[el.shape] ?? 1;
  const isBox = el.shape === "rect" || el.shape === "circle";
  const hasRadius = el.shape === "rect" || el.shape === "frame" || el.shape === "phone";
  const strokeDefault = SHAPE_STROKE_WIDTH[el.shape] ?? 0;
  const strokeMax = Math.max(24, Math.ceil(strokeDefault), Math.ceil(kind === "stroke" ? shapeStrokeWidth(el) : 0));
  const shadowValue: CanvasShadow | undefined = el.shadow ?? (BUILT_IN_SHADOW.has(el.shape) ? undefined : "none");

  return (
    <div style={{ display: "grid", gap: 14 }}>
      {kind === "stroke" ? (
        <>
          <ColorField label="Cor do traço" value={el.fill} palette={palette} onChange={v => patch({ fill: v ?? "primary" })} />
          <Slider
            label="Espessura do traço"
            value={shapeStrokeWidth(el)}
            min={1}
            max={strokeMax}
            step={el.shape === "notebook-margin" || el.shape === "frame" ? 0.5 : 1}
            unit="px"
            onChange={v => patch({ borderWidth: v })}
          />
        </>
      ) : el.shape === "object-photo" || el.shape === "window-light" ? null : (
        <ColorField label="Cor de preenchimento" value={el.fill} palette={palette} allowNone onChange={v => patch({ fill: v ?? "transparent" })} />
      )}

      {el.shape === "object-photo" || el.shape === "ink-object" || el.shape === "cut-object" ? <ObjectChoice photo label="Objeto" chosen={el.glyph ? [el.glyph] : []} palette={palette} onPick={id => patch({ glyph: id })} /> : null}
      {el.shape === "sticker" ? <ObjectChoice label="Objeto" chosen={el.glyph ? [el.glyph] : []} palette={palette} onPick={id => patch({ glyph: id })} /> : null}
      {el.shape === "dot-fade" ? (
        <div>
          <span className={st.sectionLabel}>Pontos mais cheios</span>
          <div className={st.pillGrid}>
            {FADES.map(f => (
              <button key={f.id} type="button" className={st.softChip} aria-pressed={(el.glyph || "baixo") === f.id} onClick={() => patch({ glyph: f.id })}>{f.label}</button>
            ))}
          </div>
        </div>
      ) : null}
      {el.shape === "window-light" ? (
        <div>
          <span className={st.sectionLabel}>Desenho da luz</span>
          <div className={st.pillGrid}>
            {LIGHTS.map(l => (
              <button key={l.id} type="button" className={st.softChip} aria-pressed={(el.glyph || "janela") === l.id} onClick={() => patch({ glyph: l.id })}>{l.label}</button>
            ))}
          </div>
        </div>
      ) : null}
      {WORD_SHAPES.has(el.shape) ? (
        <label style={{ display: "grid", gap: 6, fontSize: 11.5, fontWeight: 600 }}>
          {el.shape === "glyph-grid" ? "Símbolo repetido" : el.shape === "alert" ? "Lembrete: título / frase / botão / *botão em destaque" : el.shape === "menu-bar" || el.shape === "menu" ? "Itens do menu (separe com / e marque o escolhido com *)" : el.shape === "ring-stamp" ? "Texto do carimbo" : el.shape.startsWith("patch-") ? "Texto da etiqueta" : "Texto repetido"}
          <input style={{ minHeight: 40, padding: "0 10px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--panel)", color: "var(--ink)", font: "inherit", fontSize: 14 }} value={el.glyph ?? ""} maxLength={60} onChange={event => patch({ glyph: event.target.value })} />
        </label>
      ) : null}
      {el.shape === "select-frame" || el.shape === "bracket-tag" ? <Slider label="Espessura" value={el.borderWidth ?? 4} min={2} max={10} step={1} unit="px" onChange={v => patch({ borderWidth: v })} /> : null}
      {RIBBONS.has(el.shape) ? (
        <>
          <Slider label="Largura da fita" value={el.borderWidth ?? 92} min={36} max={180} step={2} unit="px" onChange={v => patch({ borderWidth: v })} />
          {el.shape !== "ribbon-back" ? <ColorField label="Cor da letra" value={el.borderColor ?? "contrast"} palette={palette} onChange={v => patch({ borderColor: v })} /> : null}
        </>
      ) : null}
      {el.shape === "print-wear" ? (
        <div>
          <span className={st.sectionLabel}>Textura de impressão</span>
          <div className={st.pillGrid}>
            {PRINTS.map(p => (
              <button key={p.id} type="button" className={st.softChip} aria-pressed={(el.glyph || "nuvem") === p.id} onClick={() => patch({ glyph: p.id })}>{p.label}</button>
            ))}
          </div>
        </div>
      ) : null}
      {el.shape === "barbed-wire" ? (
        <>
          <div>
            <span className={st.sectionLabel}>Arame</span>
            <div className={st.pillGrid}>
              {WIRES.map(w => (
                <button key={w.id} type="button" className={st.softChip} aria-pressed={(el.glyph || "fio") === w.id} onClick={() => patch({ glyph: w.id })}>{w.label}</button>
              ))}
            </div>
          </div>
          <Slider label="Espessura" value={el.borderWidth ?? 5} min={2} max={16} step={1} unit="px" onChange={v => patch({ borderWidth: v })} />
        </>
      ) : null}
      {el.shape === "veil" ? (
        <div>
          <span className={st.sectionLabel}>Textura</span>
          <div className={st.pillGrid}>
            {VEILS.map(v => (
              <button key={v.id} type="button" className={st.softChip} aria-pressed={(el.glyph || "weave") === v.id} onClick={() => patch({ glyph: v.id })}>{v.label}</button>
            ))}
          </div>
        </div>
      ) : null}
      {el.shape === "fabric" ? (
        <div>
          <span className={st.sectionLabel}>Estampa do tecido</span>
          <div className={st.pillGrid}>
            {FABRICS.map(f => {
              const [current, ...edges] = (el.glyph ?? "liso").split("+");
              return (
                <button key={f.id} type="button" className={st.softChip} aria-pressed={current === f.id} onClick={() => patch({ glyph: [f.id, ...edges].join("+") })}>
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
      {isMesaShape(el.shape) && SECOND_COLOR.has(el.shape) ? (
        <ColorField label="Segunda cor" value={el.borderColor ?? (el.shape === "cut-object" ? "black" : "accentSoft")} palette={palette} onChange={v => patch({ borderColor: v ?? "accentSoft" })} />
      ) : null}

      {kind === "outline" ? (
        <>
          <ColorField
            label="Cor do contorno"
            value={el.borderColor ?? (el.shape === "badge-star" ? "black" : "primary")}
            palette={palette}
            onChange={v => {
              const changes: Partial<CanvasShapeEl> = { borderColor: v ?? "primary" };
              // Ao escolher uma cor sem contorno visível, já mostra um contorno fino.
              if (!el.borderWidth && el.shape !== "badge-star") changes.borderWidth = 3;
              patch(changes);
            }}
          />
          <Slider
            label="Espessura do contorno"
            value={el.borderWidth ?? (el.shape === "badge-star" ? 3.5 : 0)}
            min={0}
            max={24}
            step={1}
            unit="px"
            onChange={v => patch({ borderWidth: v })}
          />
          {isBox && el.borderWidth ? <DashChips value={el.dash} onChange={dash => patch({ dash })} /> : null}
        </>
      ) : null}

      {isBox ? (
        <Slider label="Borda ondulada" value={el.wave ?? 0} min={0} max={160} step={2} unit="px" onChange={v => patch({ wave: v || undefined })} />
      ) : null}
      {el.shape === "circle" && !el.wave && Math.abs(el.w - el.h) > 4 ? (
        <div className={st.pillGrid}>
          <button type="button" className={st.softChip} aria-pressed={!el.oval} onClick={() => patch({ oval: undefined })}>Pílula</button>
          <button type="button" className={st.softChip} aria-pressed={Boolean(el.oval)} onClick={() => patch({ oval: true })}>Oval</button>
        </div>
      ) : null}

      {(el.shape === "rect" && !el.wave) || el.shape === "frame" ? (
        <div className={st.pillGrid}>
          <button type="button" className={st.softChip} aria-pressed={Boolean(el.arch)} onClick={() => patch({ arch: el.arch ? undefined : true })}>Alto em arco</button>
          {el.shape === "frame" ? <button type="button" className={st.softChip} aria-pressed={Boolean(el.single)} onClick={() => patch({ single: el.single ? undefined : true })}>Um fio só</button> : null}
        </div>
      ) : null}

      <Slider
        label="Opacidade"
        value={Math.round(opacity * 100)}
        min={0}
        max={100}
        step={1}
        unit="%"
        onChange={v => patch({ opacity: v / 100 })}
      />

      {hasRadius && !el.wave ? (
        <Slider
          label="Cantos arredondados"
          value={el.radius ?? (el.shape === "frame" ? 22 : el.shape === "phone" ? 68 : 24)}
          min={0}
          max={Math.max(40, Math.round(Math.min(el.w, el.h) / 2))}
          step={1}
          unit="px"
          onChange={v => patch({ radius: v })}
        />
      ) : null}

      <div>
        <span className={st.sectionLabel}>Sombra</span>
        <div className={st.pillGrid}>
          {SHADOWS.map(s => (
            <button
              key={s.id}
              type="button"
              className={st.softChip}
              aria-pressed={shadowValue === s.id}
              onClick={() => patch({ shadow: s.id })}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <TransformControls el={el} patch={patch} />
    </div>
  );
}

/** Giro em graus + espelhar. Exportado para reaproveitar em ícones. */
export function TransformControls({
  el,
  patch,
}: {
  el: Pick<CanvasShapeEl, "rotation" | "flipX" | "flipY">;
  patch: (changes: { rotation?: number; flipX?: boolean; flipY?: boolean }) => void;
}) {
  const rotation = Math.round(el.rotation || 0);
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11.5, fontWeight: 600 }}>
        <span style={{ opacity: 0.75 }}>Girar</span>
        <input
          type="number"
          inputMode="numeric"
          aria-label="Girar (graus)"
          value={rotation}
          min={-180}
          max={180}
          step={1}
          onChange={e => {
            const n = Number(e.currentTarget.value);
            if (!Number.isFinite(n)) return;
            const wrapped = ((((n + 180) % 360) + 360) % 360) - 180;
            patch({ rotation: wrapped });
          }}
          style={{ width: 72, padding: "4px 6px", border: "1px solid #ccc", borderRadius: 6, fontSize: 13 }}
        />
        <span style={{ opacity: 0.6, fontWeight: 400 }}>graus</span>
        {rotation !== 0 ? (
          <button type="button" className={st.softChip} onClick={() => patch({ rotation: 0 })}>
            Endireitar
          </button>
        ) : null}
      </label>
      <div className={st.pillGrid}>
        <button type="button" className={st.softChip} aria-pressed={!!el.flipX} onClick={() => patch({ flipX: !el.flipX })}>
          ⇋ Espelhar para o lado
        </button>
        <button type="button" className={st.softChip} aria-pressed={!!el.flipY} onClick={() => patch({ flipY: !el.flipY })}>
          ⇵ Virar de cabeça para baixo
        </button>
      </div>
    </div>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
}) {
  return (
    <label style={{ display: "grid", gap: 4 }}>
      <span style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, fontWeight: 600 }}>
        <span style={{ opacity: 0.75 }}>{label}</span>
        <span style={{ opacity: 0.6, fontVariantNumeric: "tabular-nums" }}>
          {Number.isInteger(value) ? value : value.toFixed(1)}
          {unit}
        </span>
      </span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={e => onChange(Number(e.currentTarget.value))}
      />
    </label>
  );
}
