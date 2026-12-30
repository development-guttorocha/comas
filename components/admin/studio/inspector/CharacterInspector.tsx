"use client";

import type { CanvasElement } from "@/lib/social/canvas";
import { HAIR_COLORS, personOf, SKINS, type CharacterLook } from "@/lib/social/characters";
import st from "../studioEditor.module.css";

type Choice = readonly [value: string | undefined, label: string];
const TRAITS: ReadonlyArray<{ key: "hair" | "eyes" | "mouth" | "glasses" | "hat" | "top"; label: string; options: readonly Choice[] }> = [
  { key: "hair", label: "Cabelo", options: [["curto", "Curto"], ["raspado", "Raspado"], ["chanel", "Chanel"], ["longo", "Longo"], ["ondulado", "Ondulado"], ["cacheado", "Cacheado"], ["coque", "Coque"]] },
  { key: "eyes", label: "Olhos", options: [["calmo", "De frente"], ["lado", "De lado"], ["fechado", "Fechados"]] },
  { key: "mouth", label: "Boca", options: [["sorriso", "Sorriso"], ["riso", "Riso"], ["serio", "Neutra"]] },
  { key: "glasses", label: "Óculos", options: [[undefined, "Sem"], ["redondo", "Redondo"], ["quadrado", "Quadrado"], ["gatinho", "Gatinho"]] },
  { key: "hat", label: "Na cabeça", options: [[undefined, "Nada"], ["bone", "Boné"], ["gorro", "Gorro"], ["lenco", "Lenço"]] },
  { key: "top", label: "Roupa", options: [["camisa", "Camisa"], ["gola", "Gola alta"], ["jaqueta", "Jaqueta"], ["regata", "Regata"]] },
];

/** Monta o personagem escolhido: cada troca redesenha o grupo no mesmo lugar e tamanho. */
export function CharacterInspector({ els, others, onChange, onEverywhere }: {
  els: readonly CanvasElement[];
  /** Há outro personagem diferente deste no post. */
  others: boolean;
  onChange: (headId: string, next: CharacterLook) => void;
  onEverywhere: (headId: string) => void;
}) {
  const head = personOf(els);
  if (!head) return null;
  const look = head.person, set = (patch: Partial<CharacterLook>) => onChange(head.id, { ...look, ...patch });
  const row = { display: "flex", flexWrap: "wrap", gap: 6 } as const;
  const swatches = (label: string, colors: readonly string[], value: number, pick: (i: number) => void) => (
    <div style={{ display: "grid", gap: 6 }}>
      <span className={st.sectionLabel}>{label}</span>
      <div style={row}>
        {colors.map((color, i) => (
          <button key={color} type="button" aria-label={`${label} ${i + 1}`} aria-pressed={value === i} onClick={() => pick(i)}
            style={{ width: 28, height: 28, borderRadius: 99, background: color, border: "2px solid #fff", outline: value === i ? "2px solid #1b1614" : "1px solid rgba(0,0,0,.2)", cursor: "pointer" }} />
        ))}
      </div>
    </div>
  );
  return (
    <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
      <strong style={{ fontSize: 12.5 }}>Montar o personagem</strong>
      {swatches("Tom de pele", SKINS, look.skin, i => set({ skin: i as CharacterLook["skin"] }))}
      {swatches("Cor do cabelo", HAIR_COLORS, look.hairColor, i => set({ hairColor: i as CharacterLook["hairColor"] }))}
      {TRAITS.map(({ key, label, options }) => (
        <div key={key} role="group" aria-label={label} style={{ display: "grid", gap: 6 }}>
          <span className={st.sectionLabel}>{label}</span>
          <div style={row}>
            {options.map(([value, name]) => (
              <button key={name} type="button" className={st.softChip} aria-pressed={look[key] === value} onClick={() => set({ [key]: value })}>{name}</button>
            ))}
          </div>
        </div>
      ))}
      <div style={row}>
        <button type="button" className={st.softChip} aria-pressed={Boolean(look.beard)} onClick={() => set({ beard: look.beard ? undefined : true })}>Barba</button>
        <button type="button" className={st.softChip} aria-pressed={Boolean(look.earring)} onClick={() => set({ earring: look.earring ? undefined : true })}>Brincos</button>
      </div>
      {others ? <button type="button" className={st.softChip} onClick={() => onEverywhere(head.id)}>Usar em todas as páginas</button> : null}
    </div>
  );
}
