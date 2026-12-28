"use client";
/* eslint-disable @next/next/no-img-element -- prévia do logo, muitas vezes ainda um arquivo local. */

import { useId, useRef, useState } from "react";
import { webFontStack } from "@/lib/social/webFonts";
import type { WebFontEntry } from "@/lib/social/webFonts";
import type { BrandFonts } from "@/lib/social/typeSets";
import type { SocialTheme } from "@/lib/social/types";
import { useWebFonts } from "@/components/social/webFontLoader";
import { GoogleFontPicker } from "../studio/inspector/GoogleFontPicker";
import styles from "../admin.module.css";
import { measureFont, readLogo, type LogoFile } from "./brandClient";
import b from "./brand.module.css";

/** Pares que funcionam em qualquer pacote, para quem não tem fonte definida. */
const PAIRS: Array<{ title: WebFontEntry; body: WebFontEntry; hint: string }> = [
  { title: { family: "Fraunces", category: "serif", styles: "400,600,700" }, body: { family: "Work Sans", category: "sans-serif", styles: "400,500,600,700" }, hint: "Acolhedora" },
  { title: { family: "Playfair Display", category: "serif", styles: "400,600,700" }, body: { family: "Lato", category: "sans-serif", styles: "400,700" }, hint: "Elegante" },
  { title: { family: "Poppins", category: "sans-serif", styles: "400,600,700" }, body: { family: "Poppins", category: "sans-serif", styles: "400,500,600,700" }, hint: "Direta" },
  { title: { family: "Bricolage Grotesque", category: "sans-serif", styles: "400,600,700,800" }, body: { family: "Inter", category: "sans-serif", styles: "400,500,600,700" }, hint: "Atual" },
  { title: { family: "Oswald", category: "sans-serif", styles: "400,500,600,700" }, body: { family: "Open Sans", category: "sans-serif", styles: "400,600,700" }, hint: "Forte" },
];

export function LogoField({ logo, signature, onLogo, onSignature, onError }: {
  logo: { src: string } | null;
  signature: NonNullable<SocialTheme["signature"]>;
  onLogo: (logo: LogoFile | null) => void;
  onSignature: (mode: NonNullable<SocialTheme["signature"]>) => void;
  onError: (err: unknown) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const name = useId();
  const take = (file: File | undefined) => {
    if (file) readLogo(file).then(onLogo).catch(onError);
  };
  return (
    <div className={styles.field}>
      <span className={styles.label}>Logo</span>
      <div
        className={b.drop}
        data-over={over || undefined}
        onDragOver={e => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]); }}
      >
        {logo ? <span className={b.logo}><img src={logo.src} alt="Logo da marca" /></span> : <span className={styles.hint}>Solte o arquivo aqui, em PNG, JPG ou SVG.</span>}
        <span className={b.dropActions}>
          <button type="button" className={`${styles.button} ${styles.small}`} onClick={() => input.current?.click()}>{logo ? "Trocar" : "Enviar logo"}</button>
          {logo ? <button type="button" className={`${styles.button} ${styles.small} ${styles.ghost}`} onClick={() => onLogo(null)}>Tirar</button> : null}
        </span>
        <input ref={input} type="file" accept="image/*,.svg" hidden aria-label="Arquivo do logo" onChange={e => { take(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      {logo ? (
        <fieldset className={b.choices}>
          <legend className={styles.label}>Quem assina as páginas</legend>
          {([["both", "Logo e @"], ["logo", "Só o logo"], ["handle", "Só o @"]] as const).map(([id, label]) => (
            <label key={id} className={b.choice}><input type="radio" name={name} checked={signature === id} onChange={() => onSignature(id)} />{label}</label>
          ))}
        </fieldset>
      ) : null}
    </div>
  );
}

export function FontsField({ fonts, onChange, onError }: { fonts: BrandFonts | null; onChange: (fonts: BrandFonts | null) => void; onError: (err: unknown) => void }) {
  const [busy, setBusy] = useState(false);
  useWebFonts(PAIRS.map(p => ({ family: p.title.family, styles: p.title.styles })).concat(fonts ? [fonts.title, fonts.body] : []));

  async function pick(title: WebFontEntry | null, body: WebFontEntry | null) {
    if (busy) return;
    setBusy(true);
    try {
      const [t, d] = [title ? await measureFont(title, "title") : fonts?.title, body ? await measureFont(body, "body") : fonts?.body];
      const only = t ?? d;
      if (only) onChange({ title: t ?? only, body: d ?? only });
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  }
  const current = fonts ? `${fonts.title.family}|${fonts.body.family}` : "";
  const known = PAIRS.some(p => `${p.title.family}|${p.body.family}` === current);
  return (
    <div className={styles.field} aria-busy={busy}>
      <span className={styles.label}>Fontes</span>
      <div className={b.pairs} role="group" aria-label="Par de fontes">
        <button type="button" className={b.pair} aria-pressed={!fonts} onClick={() => onChange(null)}><strong>As do modelo</strong><small>Cada estilo com a sua</small></button>
        {fonts && !known ? (
          <button type="button" className={b.pair} aria-pressed><strong style={{ fontFamily: webFontStack(fonts.title.family, "serif") }}>{fonts.title.family}</strong><small>com {fonts.body.family}</small></button>
        ) : null}
        {PAIRS.map(p => (
          <button key={p.title.family} type="button" className={b.pair} disabled={busy} aria-pressed={current === `${p.title.family}|${p.body.family}`} onClick={() => void pick(p.title, p.body)}>
            <strong style={{ fontFamily: webFontStack(p.title.family, "serif") }}>{p.title.family}</strong><small>{p.hint}</small>
          </button>
        ))}
      </div>
      <details className={b.more}>
        <summary>Escolher outra fonte</summary>
        <span className={styles.label}>Títulos</span>
        <GoogleFontPicker value={fonts?.title.family} onPick={f => (f ? void pick(f, null) : onChange(null))} />
        <span className={styles.label}>Textos</span>
        <GoogleFontPicker value={fonts?.body.family} onPick={f => (f ? void pick(null, f) : onChange(null))} />
      </details>
    </div>
  );
}
