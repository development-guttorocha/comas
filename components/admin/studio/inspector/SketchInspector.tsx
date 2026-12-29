"use client";

import type { CanvasColor, CanvasTextEl } from "@/lib/social/canvas";
import { CURVE_LABELS, SKETCH_CURVES, sketchText, type LetterEdit, type SketchStyle, type WordEdit } from "@/lib/social/sketch";
import { TROCA } from "@/lib/social/sketchGlyphs";
import type { SocialPalette } from "@/lib/social/types";
import st from "../studioEditor.module.css";
import { ColorField } from "./ColorField";
import { Hint, SliderField, type TextInspectorProps } from "./TextStyleInspector";

/** Controles da letra desenhada: jeito, curva, traço, sombra e o ajuste de cada letra. */
export function SketchInspector({ el, sketch, palette, patch, letter, onLetter }: { el: CanvasTextEl; sketch: SketchStyle; palette: SocialPalette } & Pick<TextInspectorProps, "patch" | "letter" | "onLetter">) {
  const set = (changes: Partial<SketchStyle>, history = true) => patch({ sketch: { ...sketch, ...changes } }, { history });
  const percent = (label: string, key: "bend" | "bounce" | "swap" | "shade", max = 100) => (
    <SliderField label={label} unit="%" min={0} max={max} step={1} value={sketch[key] ?? 0} format={v => v.toFixed(0)} onChange={(v, history) => set({ [key]: Math.round(v) }, history)} />
  );
  const fine = letter !== undefined;
  const letters = fine ? sketchText(el.text, el.w, el.h, sketch, { upper: Boolean(el.upper), align: el.align }).letters : [];
  const picked = letters.find(l => String(l.at) === letter);
  const edit = letter ? sketch.letters?.[letter] ?? {} : {};
  const change = (changes: Partial<LetterEdit>, history = true) => { if (letter) set({ letters: { ...sketch.letters, [letter]: { ...edit, ...changes } } }, history); };
  const word = picked ? sketch.words?.[picked.word] ?? {} : {};
  const changeWord = (changes: Partial<WordEdit>, history = true) => { if (picked) set({ words: { ...sketch.words, [picked.word]: { ...word, ...changes } } }, history); };
  const spelled = picked ? letters.filter(l => l.word === picked.word).map(l => l.ch).join("") : "";
  const drop = () => {
    const rest = { ...sketch.letters };
    delete rest[letter!];
    set({ letters: Object.keys(rest).length ? rest : undefined });
  };
  const other = picked && TROCA[picked.ch.normalize("NFD")[0]!] !== undefined;

  return (
    <>
      <div>
        <span className={st.sectionLabel}>Jeito da letra</span>
        <div className={st.pillGrid}>
          <button type="button" className={st.softChip} aria-pressed={sketch.voice === "forma"} onClick={() => set({ voice: "forma" })}>Letra de forma</button>
          <button type="button" className={st.softChip} aria-pressed={sketch.voice === "corrida"} onClick={() => { set({ voice: "corrida" }); }}>Cursiva</button>
        </div>
      </div>
      <div>
        <span className={st.sectionLabel}>Caminho da frase</span>
        <div className={st.pillGrid}>
          {SKETCH_CURVES.map(c => <button key={c} type="button" className={st.softChip} aria-pressed={sketch.curve === c} onClick={() => set({ curve: c })}>{CURVE_LABELS[c]}</button>)}
        </div>
      </div>
      {sketch.curve === "reto" ? null : percent("Força da curva", "bend")}
      <SliderField label="Espessura do traço" min={4} max={24} step={0.5} value={sketch.thick ?? 11} format={v => v.toFixed(1)} onChange={(v, history) => set({ thick: v }, history)} />
      {percent("Letras fora do prumo", "bounce")}
      {sketch.voice === "forma" ? percent("Misturar formas de letra", "swap") : null}
      {percent("Sombra deslocada", "shade")}
      {onLetter ? (
        <div>
          <span className={st.sectionLabel}>Letra a letra</span>
          <div className={st.pillGrid}>
            <button type="button" className={st.softChip} aria-pressed={fine} onClick={() => onLetter(fine ? undefined : null)}>{fine ? "Terminar ajuste" : "Ajustar cada letra"}</button>
            {sketch.letters || sketch.words ? <button type="button" className={st.softChip} onClick={() => set({ letters: undefined, words: undefined })}>Desfazer todos os ajustes</button> : null}
          </div>
          {fine ? <Hint>Arraste uma letra na arte ou escolha abaixo para girar, aumentar e pintar.</Hint> : null}
          {fine ? (
            <div className={st.pillGrid} role="group" aria-label="Letras do texto" style={{ marginTop: 8 }}>
              {letters.map(l => <button key={l.at} type="button" className={st.softChip} aria-pressed={String(l.at) === letter} onClick={() => onLetter(String(l.at))} style={{ minWidth: 36, justifyContent: "center" }}>{l.ch}</button>)}
            </div>
          ) : null}
        </div>
      ) : null}
      {picked ? (
        <div key={letter} style={{ display: "grid", gap: 14, padding: 12, borderRadius: 12, background: "rgb(25 7 1 / 5%)" }}>
          <strong style={{ fontSize: 13 }}>Letra {picked.ch}</strong>
          <SliderField label="Tamanho" unit="%" min={30} max={300} step={1} value={edit.s ?? 100} format={v => v.toFixed(0)} onChange={(v, history) => change({ s: Math.round(v) }, history)} />
          <SliderField label="Giro" unit="°" min={-180} max={180} step={1} value={edit.r ?? 0} format={v => v.toFixed(0)} onChange={(v, history) => change({ r: Math.round(v) }, history)} />
          <SliderField label="Para os lados" unit="%" min={-200} max={200} step={1} value={edit.dx ?? 0} format={v => v.toFixed(0)} onChange={(v, history) => change({ dx: Math.round(v) }, history)} />
          <SliderField label="Para cima e para baixo" unit="%" min={-200} max={200} step={1} value={edit.dy ?? 0} format={v => v.toFixed(0)} onChange={(v, history) => change({ dy: Math.round(v) }, history)} />
          {other && sketch.voice === "forma" ? (
            <div className={st.pillGrid}>
              <button type="button" className={st.softChip} aria-pressed={edit.form === "forma"} onClick={() => change({ form: "forma" })}>Forma comum</button>
              <button type="button" className={st.softChip} aria-pressed={edit.form === "troca"} onClick={() => change({ form: "troca" })}>Outra forma</button>
            </div>
          ) : null}
          <ColorField label="Cor desta letra" value={(edit.color ?? picked.color ?? el.color) as CanvasColor} palette={palette} onChange={v => change({ color: v })} />
          <button type="button" className={st.softChip} onClick={drop}>Voltar esta letra ao normal</button>
          <strong style={{ fontSize: 13, marginTop: 6 }}>Palavra {spelled}</strong>
          <div className={st.pillGrid}>
            <button type="button" className={st.softChip} aria-pressed={(word.voice ?? sketch.voice) === "forma"} onClick={() => changeWord({ voice: "forma" })}>Letra de forma</button>
            <button type="button" className={st.softChip} aria-pressed={(word.voice ?? sketch.voice) === "corrida"} onClick={() => changeWord({ voice: "corrida" })}>Cursiva</button>
          </div>
          <SliderField label="Tamanho da palavra" unit="%" min={40} max={220} step={1} value={word.s ?? 100} format={v => v.toFixed(0)} onChange={(v, history) => changeWord({ s: Math.round(v) }, history)} />
          <ColorField label="Cor da palavra" value={(word.color ?? el.color) as CanvasColor} palette={palette} onChange={v => changeWord({ color: v })} />
        </div>
      ) : null}
    </>
  );
}
