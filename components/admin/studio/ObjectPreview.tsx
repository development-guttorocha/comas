/* eslint-disable @next/next/no-img-element -- miniatura do public local. */
import type { LibraryObject } from "@/lib/social/objectLibrary";
import { studioResourceUrl } from "@/lib/social/resources";
import type { SocialPalette } from "@/lib/social/types";
import { ElementPresetThumb } from "./ElementPresetThumb";
import st from "./addPanel.module.css";

/** Miniatura de um objeto da biblioteca: a imagem, ou a peça desenhada na paleta e no fundo da página. */
export function ObjectPreview({ object, palette, slideBg }: { object: LibraryObject; palette: SocialPalette; slideBg: string }) {
  if (object.kind === "image") return <img src={studioResourceUrl(object.asset)} alt="" loading="lazy" decoding="async" />;
  return (
    <span className={st.presetArt} style={{ background: slideBg }}>
      <ElementPresetThumb el={object.el} palette={palette} slideBg={slideBg} />
    </span>
  );
}
