"use client";

import { hasObjectPhoto, ObjectCutout } from "@/components/social/EnsaioShapes";
import { ObjectSticker } from "@/components/social/MesaShapes";
import { FONT_STACK, type SlideLook } from "@/lib/social/canvas";
import { NICHE_OBJECTS } from "@/lib/social/nicheObjects";
import { isBrandTypeSet, TYPE_SETS, typeSetById } from "@/lib/social/typeSets";
import type { SocialPalette } from "@/lib/social/types";
import { webFontStack } from "@/lib/social/webFonts";
import { useWebFonts } from "@/components/social/webFontLoader";
import p from "./lookPanel.module.css";
import st from "./studioEditor.module.css";

const MAX_OBJECTS = 4;

/** Grade com todos os objetos: desenhados na paleta do post ou, com `photo`, em foto. */
export function ObjectChoice({ label, chosen, palette, photo = false, onPick }: { photo?: boolean; label: string; chosen: readonly string[]; palette: SocialPalette; onPick: (id: string) => void }) {
  return (
    <div>
      <span className={st.sectionLabel}>{label}</span>
      <div className={p.objects}>
        {NICHE_OBJECTS.map(o => (
          <button key={o.id} type="button" title={o.label} aria-label={o.label} aria-pressed={chosen.includes(o.id)} onClick={() => onPick(o.id)}>
            {photo && hasObjectPhoto(o.id) ? <ObjectCutout id={o.id} shadow={false} /> : <ObjectSticker object={o} main="accent" soft="accentSoft" palette={palette} />}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Nome da combinação de fontes em uso. */
export function typeSetLabel(id: string | undefined): string {
  return typeSetById(id)?.label ?? "Do modelo";
}

/** Combinação de fontes do post inteiro. */
export function PostFonts({ brandSet, look, onChange }: { /** Id das fontes da marca (`brandTypeSetId`), quando ela tem fontes. */ brandSet?: string; look: SlideLook; onChange: (look: SlideLook) => void }) {
  useWebFonts(TYPE_SETS.flatMap(t => Object.values(t.fonts).map(f => ({ family: f.family, styles: f.styles }))));
  const brand = typeSetById(brandSet ?? (isBrandTypeSet(look.typeSet) ? look.typeSet : undefined));
  return (
    <div>
      <span className={st.sectionLabel}>Combinação usada em todas as páginas</span>
      <div className={p.sets}>
        <button type="button" className={st.paletteCard} aria-pressed={!look.typeSet} onClick={() => onChange({ typeSet: "" })}>
          <span className={p.setName}>Fontes do modelo</span>
        </button>
        {[...(brand ? [brand] : []), ...TYPE_SETS].map(t => {
          const plain = t.fonts.serif ?? t.fonts.sans;
          const script = t.fonts.script;
          return (
            <button key={t.id} type="button" className={st.paletteCard} aria-pressed={look.typeSet === t.id} title={t.hint} onClick={() => onChange({ typeSet: t.id })}>
              <span className={p.setName}>{t.label}</span>
              <span className={p.sample} aria-hidden>
                {plain ? <span style={{ fontFamily: webFontStack(plain.family, FONT_STACK.serif) }}>Feito </span> : null}
                {script ? <span style={{ fontFamily: webFontStack(script.family, FONT_STACK.script), fontSize: `${1.25 * script.scale}em`, fontStyle: script.italic ? "italic" : undefined }}>à mão</span> : null}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Objetos do nicho que o modelo mostra, trocados no post inteiro. */
export function PostObjects({ photo = false, look, palette, onChange }: { /** Mostra os objetos em foto (pacote Ensaio). */ photo?: boolean; look: SlideLook; palette: SocialPalette; onChange: (look: SlideLook) => void }) {
  const chosen = (look.art ?? "").split(",").filter(Boolean);
  const toggle = (id: string) => {
    const next = chosen.includes(id) ? chosen.filter(x => x !== id) : [...chosen, id].slice(-MAX_OBJECTS);
    onChange({ art: next.join(",") });
  };
  return (
    <>
      <p className={p.note}>Troca os objetos que o modelo já mostra, em todas as páginas. Para pôr um objeto a mais, use Adicionar.</p>
      <ObjectChoice photo={photo} label={`Escolha até ${MAX_OBJECTS}`} chosen={chosen} palette={palette} onPick={toggle} />
    </>
  );
}
