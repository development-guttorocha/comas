"use client";

import { useState } from "react";
import { GENERAL_NICHE, NICHES, type NicheKit } from "@/lib/social/niches";
import { api } from "../client";
import styles from "../admin.module.css";
import p from "./nichePicker.module.css";
import { ORIGINAL, type useNiche } from "./useNiche";

const OTHER = "outro";

/** Escolha do nicho: troca textos, objetos, fontes e cores de todos os modelos. "Outro nicho" é escrito pela IA. */
export default function NichePicker({ niche, onError }: { niche: ReturnType<typeof useNiche>; onError: (err: unknown) => void }) {
  const [asking, setAsking] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function create() {
    const wanted = name.trim();
    if (wanted.length < 3 || busy) return;
    setBusy(true);
    try {
      const { niche: kit } = await api<{ niche: NicheKit }>("/api/social/generate", { method: "POST", body: { kind: "niche_kit", idea: wanted } });
      niche.add(kit);
      setAsking(false);
      setName("");
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={p.picker}>
      <label className={p.field}>
        <span>Nicho</span>
        <select
          value={asking ? OTHER : niche.id}
          disabled={busy}
          onChange={event => {
            const next = event.target.value;
            setAsking(next === OTHER);
            if (next !== OTHER) niche.choose(next);
          }}
        >
          <option value={GENERAL_NICHE.id}>{GENERAL_NICHE.label}</option>
          {NICHES.map(n => <option key={n.id} value={n.id}>{n.label}</option>)}
          {niche.custom.length ? (
            <optgroup label="Criados por você">
              {niche.custom.map(n => <option key={n.id} value={n.id}>{n.label}</option>)}
            </optgroup>
          ) : null}
          <option value={ORIGINAL}>Textos originais dos modelos</option>
          <option value={OTHER}>Outro nicho…</option>
        </select>
      </label>
      {asking ? (
        <div className={p.other}>
          <input
            aria-label="Qual é o nicho?"
            value={name}
            maxLength={60}
            autoFocus
            disabled={busy}
            placeholder="Ex.: fotógrafa de casamentos"
            onChange={event => setName(event.target.value)}
            onKeyDown={event => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              void create();
            }}
          />
          <button type="button" className={`${styles.button} ${styles.primary}`} disabled={busy || name.trim().length < 3} onClick={() => void create()}>
            {busy ? "Escrevendo…" : "Criar com IA"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
