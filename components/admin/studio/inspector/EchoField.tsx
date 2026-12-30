"use client";

import { ECHO_MAX, readEcho, type CanvasEcho } from "@/lib/social/canvas";
import st from "../studioEditor.module.css";
import { Slider } from "./ShapeStyleInspector";

/** Repetir em cascata: vale para texto, foto, forma e ícone. */
export function EchoField({ echo, onChange }: { echo: CanvasEcho | undefined; onChange: (echo: CanvasEcho | undefined) => void }) {
  const on = readEcho(echo);
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <span className={st.sectionLabel}>Repetir em cascata</span>
      <div className={st.pillGrid}>
        <button type="button" className={st.softChip} aria-pressed={!on} onClick={() => onChange(undefined)}>Não</button>
        <button type="button" className={st.softChip} aria-pressed={Boolean(on)} onClick={() => onChange(on ?? { n: 4, dx: 28, dy: 28 })}>Repetir</button>
        {on ? (
          <button type="button" className={st.softChip} aria-pressed={Boolean(on.fade)} onClick={() => onChange({ ...on, fade: on.fade ? undefined : true })}>Apagar aos poucos</button>
        ) : null}
      </div>
      {on ? (
        <>
          <Slider label="Cópias" value={on.n} min={1} max={ECHO_MAX} step={1} unit="" onChange={n => onChange({ ...on, n })} />
          <Slider label="Passo para o lado" value={on.dx} min={-160} max={160} step={2} unit="px" onChange={dx => onChange({ ...on, dx: dx || (on.dy ? 0 : 2) })} />
          <Slider label="Passo para baixo" value={on.dy} min={-160} max={160} step={2} unit="px" onChange={dy => onChange({ ...on, dy: dy || (on.dx ? 0 : 2) })} />
          <Slider label="Giro das folhas" value={on.turn ?? 0} min={-20} max={20} step={1} unit="°" onChange={turn => onChange({ ...on, turn: turn || undefined })} />
        </>
      ) : null}
    </div>
  );
}
