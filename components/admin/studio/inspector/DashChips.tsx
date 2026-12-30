"use client";

import type { DashKind } from "@/lib/social/edges";
import st from "../studioEditor.module.css";

const DASHES: Array<{ id: DashKind | undefined; label: string }> = [
  { id: undefined, label: "Liso" },
  { id: "edge", label: "Tracejado" },
  { id: "inside", label: "Tracejado por dentro" },
];

/** Traço do contorno de caixas e formas chapadas. */
export function DashChips({ value, onChange }: { value?: DashKind; onChange: (dash: DashKind | undefined) => void }) {
  return (
    <div className={st.pillGrid} role="group" aria-label="Traço do contorno">
      {DASHES.map(d => (
        <button key={d.label} type="button" className={st.softChip} aria-pressed={value === d.id} onClick={() => onChange(d.id)}>
          {d.label}
        </button>
      ))}
    </div>
  );
}
