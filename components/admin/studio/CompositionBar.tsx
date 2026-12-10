"use client";

import type { ReactNode } from "react";
import type { AlignMode } from "@/lib/social/composition";
import st from "./studioEditor.module.css";

const mod = "Ctrl/⌘+";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flex: "none" }}>
      {children}
    </svg>
  );
}

const ALIGN: Array<{ id: AlignMode; label: string; icon: ReactNode }> = [
  { id: "left", label: "Esquerda", icon: <><path d="M2 1.5v13" /><rect x="4" y="3.5" width="9" height="3" rx=".6" /><rect x="4" y="9.5" width="5.5" height="3" rx=".6" /></> },
  { id: "center", label: "Centro", icon: <><path d="M8 1.5v13" /><rect x="3" y="3.5" width="10" height="3" rx=".6" /><rect x="5" y="9.5" width="6" height="3" rx=".6" /></> },
  { id: "right", label: "Direita", icon: <><path d="M14 1.5v13" /><rect x="3" y="3.5" width="9" height="3" rx=".6" /><rect x="6.5" y="9.5" width="5.5" height="3" rx=".6" /></> },
  { id: "top", label: "Topo", icon: <><path d="M1.5 2h13" /><rect x="3.5" y="4" width="3" height="9" rx=".6" /><rect x="9.5" y="4" width="3" height="5.5" rx=".6" /></> },
  { id: "middle", label: "Meio", icon: <><path d="M1.5 8h13" /><rect x="3.5" y="3" width="3" height="10" rx=".6" /><rect x="9.5" y="5" width="3" height="6" rx=".6" /></> },
  { id: "bottom", label: "Base", icon: <><path d="M1.5 14h13" /><rect x="3.5" y="3" width="3" height="9" rx=".6" /><rect x="9.5" y="6.5" width="3" height="5.5" rx=".6" /></> },
];

const chip = { display: "inline-flex", alignItems: "center", gap: 6 } as const;

/** Ações de composição da seleção: duplicar, copiar/colar, travar, agrupar, alinhar e distribuir. */
export function CompositionBar({
  count, units, allLocked, isGroup, hasGroup, canPaste,
  onDuplicate, onCopy, onPaste, onLock, onGroup, onUngroup, onAlign, onDistribute,
}: {
  /** Elementos selecionados. */
  count: number;
  /** Peças independentes (um grupo conta como uma). */
  units: number;
  allLocked: boolean;
  /** A seleção é exatamente um grupo. */
  isGroup: boolean;
  /** A seleção toca algum grupo. */
  hasGroup: boolean;
  canPaste: boolean;
  onDuplicate: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onLock: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onAlign: (mode: AlignMode) => void;
  onDistribute: (axis: "horizontal" | "vertical") => void;
}) {
  if (!count) return null;
  const alignHint = units > 1 ? "Alinhar entre si" : "Alinhar na página";
  return (
    <div role="group" aria-label="Composição" style={{ display: "grid", gap: 8 }}>
      <span className={st.sectionLabel}>Composição</span>
      <div className={st.layersActions}>
        <button type="button" className={st.softChip} style={chip} onClick={onDuplicate} title={`Duplicar (${mod}D)`}>
          <Icon><rect x="5" y="5" width="9" height="9" rx="1.5" /><path d="M11 3V2.5A1.5 1.5 0 0 0 9.5 1h-7A1.5 1.5 0 0 0 1 2.5v7A1.5 1.5 0 0 0 2.5 11H3" /></Icon>
          Duplicar
        </button>
        <button type="button" className={st.softChip} style={chip} onClick={onCopy} title={`Copiar (${mod}C)`}>
          <Icon><rect x="4" y="4" width="9" height="10" rx="1.5" /><path d="M6 2h6.5A1.5 1.5 0 0 1 14 3.5" /></Icon>
          Copiar
        </button>
        <button type="button" className={st.softChip} style={chip} onClick={onPaste} disabled={!canPaste} title={`Colar (${mod}V)`}>
          <Icon><rect x="3" y="3" width="10" height="11.5" rx="1.5" /><rect x="5.5" y="1.5" width="5" height="3" rx=".8" /></Icon>
          Colar
        </button>
        <button type="button" className={st.softChip} style={chip} onClick={onLock} aria-pressed={allLocked}
          title={allLocked ? "Destravar: volta a mexer pela arte" : "Travar: não mexe nem é escolhido por clique na arte"}>
          <Icon>
            <rect x="3" y="7" width="10" height="7.5" rx="1.5" />
            {allLocked ? <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" /> : <path d="M5.5 7V5a2.5 2.5 0 0 1 4.8-1" />}
          </Icon>
          {allLocked ? "Destravar" : "Travar"}
        </button>
        {count > 1 && !isGroup ? (
          <button type="button" className={st.softChip} style={chip} onClick={onGroup} title={`Agrupar (${mod}G)`}>
            <Icon><rect x="1.5" y="1.5" width="13" height="13" rx="1.5" strokeDasharray="2 2" /><rect x="4" y="4" width="4" height="4" /><rect x="8.5" y="8.5" width="3.5" height="3.5" /></Icon>
            Agrupar
          </button>
        ) : null}
        {hasGroup ? (
          <button type="button" className={st.softChip} style={chip} onClick={onUngroup} title={`Desagrupar (${mod}Shift+G)`}>
            <Icon><rect x="1.5" y="1.5" width="6" height="6" rx="1" /><rect x="8.5" y="8.5" width="6" height="6" rx="1" /></Icon>
            Desagrupar
          </button>
        ) : null}
      </div>

      <span className={st.sectionLabel}>{alignHint}</span>
      <div className={st.layersActions}>
        {ALIGN.map(a => (
          <button key={a.id} type="button" className={st.softChip} style={chip} onClick={() => onAlign(a.id)}
            title={`${alignHint}: ${a.label.toLocaleLowerCase("pt-BR")}`} aria-label={`${alignHint}: ${a.label}`}>
            <Icon>{a.icon}</Icon>
            {a.label}
          </button>
        ))}
      </div>
      {units >= 3 ? (
        <div className={st.layersActions}>
          <button type="button" className={st.softChip} style={chip} onClick={() => onDistribute("horizontal")}
            title="Mesmo espaço entre os elementos, da esquerda para a direita">
            <Icon><path d="M1.5 2v12M14.5 2v12" /><rect x="6" y="4.5" width="4" height="7" rx=".6" /></Icon>
            Distribuir na horizontal
          </button>
          <button type="button" className={st.softChip} style={chip} onClick={() => onDistribute("vertical")}
            title="Mesmo espaço entre os elementos, de cima para baixo">
            <Icon><path d="M2 1.5h12M2 14.5h12" /><rect x="4.5" y="6" width="7" height="4" rx=".6" /></Icon>
            Distribuir na vertical
          </button>
        </div>
      ) : null}
      <p style={{ margin: 0, fontSize: 11.5, opacity: .7 }}>
        Setas movem 1 px (Shift + seta: 10 px).
      </p>
    </div>
  );
}
