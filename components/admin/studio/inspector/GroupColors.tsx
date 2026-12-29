"use client";

import type { CanvasColor, CanvasElement } from "@/lib/social/canvas";
import { groupColors, recolorElement } from "@/lib/social/groupColors";
import type { SocialPalette } from "@/lib/social/types";
import st from "../studioEditor.module.css";
import { ColorField } from "./ColorField";

/** Cores de uma ilustração em partes: cada cor diferente do grupo muda de uma vez em todas as partes. */
export function GroupColors({ els, palette, onChange }: { els: readonly CanvasElement[]; palette: SocialPalette; onChange: (next: Map<string, CanvasElement>) => void }) {
  const colors = groupColors(els);
  if (!colors.length || colors.length > 8) return null;
  const swap = (from: CanvasColor, to: CanvasColor) => onChange(new Map(els.filter(el => !el.locked).map(el => [el.id, recolorElement(el, from, to)] as const)));
  return (
    <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
      <span className={st.sectionLabel}>Cores do grupo</span>
      {colors.map((color, i) => (
        <ColorField key={i} label={`Cor ${i + 1}`} value={color} palette={palette} onChange={v => v && swap(color, v)} />
      ))}
      {els.some(el => el.type === "path") ? <p style={{ fontSize: 11.5, opacity: 0.7, margin: 0 }}>Clique duas vezes numa parte do desenho para mudar só ela, ponto a ponto.</p> : null}
    </div>
  );
}
