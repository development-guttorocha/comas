"use client";

import type { CanvasPathEl } from "@/lib/social/canvas";
import type { SocialPalette } from "@/lib/social/types";
import { ColorField } from "./ColorField";
import { Slider, TransformControls } from "./ShapeStyleInspector";

/** Controles do traço à mão livre: cor, espessura, opacidade, tremor, giro e espelho. */
export function PathStyleInspector({
  el,
  palette,
  patch,
}: {
  el: CanvasPathEl;
  palette: SocialPalette;
  patch: (changes: Partial<CanvasPathEl>) => void;
}) {
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <ColorField label="Cor do traço" value={el.color} palette={palette} onChange={v => patch({ color: v ?? "primary" })} />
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
