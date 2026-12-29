"use client";

import type { CanvasPathEl } from "@/lib/social/canvas";
import { BRUSH_TIPS, TIP_LABELS } from "@/lib/social/brush";
import { pathStrokes, refitPath } from "@/lib/social/pathPoints";
import st from "../studioEditor.module.css";
import type { SocialPalette } from "@/lib/social/types";
import { ColorField } from "./ColorField";
import { Slider, TransformControls } from "./ShapeStyleInspector";

/** Controles do traço à mão livre: cor, espessura, opacidade, tremor, giro e espelho. */
export function PathStyleInspector({
  el,
  palette,
  patch,
  point,
  onPoint,
  onWrite,
}: {
  el: CanvasPathEl;
  palette: SocialPalette;
  patch: (changes: Partial<CanvasPathEl>) => void;
  /** Ponto escolhido (`traço-ponto`); `undefined` com a edição de pontos desligada. */
  point?: string | null;
  /** Troca a linha por um texto que segue o mesmo caminho. */
  onWrite?: () => void;
  onPoint?: (point: string | null | undefined) => void;
}) {
  const fine = point !== undefined;
  const erase = () => {
    const [s, i] = point!.split("-").map(Number);
    const next = pathStrokes(el.d).map((pts, n) => (n === s ? pts.filter((_, k) => k !== i) : pts)).filter(pts => pts.length > 1);
    onPoint?.(null);
    if (next.length) patch(refitPath(el, next));
  };
  /** Muda como os pontos se ligam e redesenha a linha. */
  const join = (change: Partial<Pick<CanvasPathEl, "closed" | "sharp">>) => {
    const next = { ...el, ...change };
    patch({ ...change, ...refitPath(next, pathStrokes(el.d)) });
  };
  return (
    <div style={{ display: "grid", gap: 14 }}>
      {onPoint ? (
        <div>
          <span className={st.sectionLabel}>Forma do traço</span>
          <div className={st.pillGrid}>
            <button type="button" className={st.softChip} aria-pressed={fine} onClick={() => onPoint(fine ? undefined : null)}>{fine ? "Terminar edição" : "Editar pontos"}</button>
            {onWrite && !el.fill ? <button type="button" className={st.softChip} onClick={onWrite}>Escrever neste traço</button> : null}
            {point ? <button type="button" className={st.softChip} onClick={erase}>Apagar este ponto</button> : null}
          </div>
          {fine ? <p style={{ fontSize: 11.5, opacity: 0.7, margin: "6px 0 0" }}>Arraste as bolinhas escuras para mudar o desenho. As claras, no meio, criam um ponto novo.</p> : null}
        </div>
      ) : null}
      <div>
        <span className={st.sectionLabel}>Ponta</span>
        <div className={st.pillGrid}>
          {BRUSH_TIPS.map(tip => <button key={tip} type="button" className={st.softChip} aria-pressed={(el.tip ?? "caneta") === tip} onClick={() => patch({ tip })}>{TIP_LABELS[tip]}</button>)}
        </div>
      </div>
      <ColorField label="Cor do traço" value={el.color} palette={palette} onChange={v => patch({ color: v ?? "primary" })} />
      <ColorField label="Cor de dentro" value={el.fill} palette={palette} allowNone onChange={v => patch({ fill: v === "transparent" ? undefined : v })} />
      <div>
        <span className={st.sectionLabel}>Forma</span>
        <div className={st.pillGrid}>
          <button type="button" className={st.softChip} aria-pressed={Boolean(el.closed)} onClick={() => join({ closed: !el.closed || undefined })}>Fechar a forma</button>
          <button type="button" className={st.softChip} aria-pressed={Boolean(el.sharp)} onClick={() => join({ sharp: !el.sharp || undefined })}>Quinas retas</button>
        </div>
      </div>
      <Slider
        label="Espessura"
        value={el.strokeWidth}
        min={1}
        max={Math.max(80, Math.ceil(el.strokeWidth))}
        step={1}
        unit="px"
        onChange={v => patch({ strokeWidth: v })}
      />
      <Slider
        label="Opacidade"
        value={Math.round((el.opacity ?? 1) * 100)}
        min={5}
        max={100}
        step={1}
        unit="%"
        onChange={v => patch({ opacity: v >= 100 ? undefined : v / 100 })}
      />
      <Slider label="Contorno em volta do traço" value={el.edge?.width ?? 0} min={0} max={40} step={1} unit="px" onChange={v => patch({ edge: v ? { color: el.edge?.color ?? "contrast", width: v } : undefined })} />
      {el.edge ? <ColorField label="Cor do contorno" value={el.edge.color} palette={palette} onChange={v => patch({ edge: { color: v ?? "contrast", width: el.edge!.width } })} /> : null}
      <Slider label="Afinar o fim do traço" value={Math.abs(el.taper ?? 0)} min={0} max={100} step={1} unit="%" onChange={v => patch({ taper: v ? ((el.taper ?? -1) < 0 ? -v : v) : undefined })} />
      <ColorField label="Tracinhos no meio" value={el.dash} palette={palette} allowNone onChange={v => patch({ dash: v === "transparent" ? undefined : v })} />
      <Slider label="Sombra deslocada" value={el.shade ?? 0} min={0} max={100} step={1} unit="%" onChange={v => patch({ shade: v || undefined })} />
      <Slider label="Riscado por dentro (distância das linhas)" value={el.hatch ?? 0} min={0} max={80} step={1} unit="px" onChange={v => patch({ hatch: v >= 6 ? v : undefined })} />
      <Slider
        label="Tremor (efeito feito à mão)"
        value={el.roughness ?? 0}
        min={0}
        max={10}
        step={1}
        unit=""
        onChange={v => patch({ roughness: v || undefined })}
      />
      <TransformControls el={el} patch={patch} />
    </div>
  );
}
