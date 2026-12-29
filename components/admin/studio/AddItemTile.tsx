"use client";
/* eslint-disable @next/next/no-img-element -- miniaturas do public local. */

import type { CanvasElement } from "@/lib/social/canvas";
import type { AddItem } from "@/lib/social/addCatalog";
import { studioResourceUrl } from "@/lib/social/resources";
import type { SocialPalette } from "@/lib/social/types";
import type { VectorAsset } from "@/lib/social/vectorCatalog";
import { ElementPresetThumb } from "./ElementPresetThumb";
import { ObjectPreview } from "./ObjectPreview";
import lib from "./studioResources.module.css";
import st from "./addPanel.module.css";

/** Com que cores e em que fundo as miniaturas são desenhadas. */
export type ItemLook = {
  palette: SocialPalette;
  slideBg: string;
  samples: Map<string, { label: string; el: CanvasElement; all?: CanvasElement[] }>;
};

function VectorPreview({ asset }: { asset: VectorAsset }) {
  const isFill = asset.fillMode === "fill";
  const sw = asset.strokeWidth ?? 1.9;
  const kind = asset.kind === "graphic" ? lib.assetPreviewGraphic : asset.kind === "illustration" ? lib.assetPreviewIllus : "";
  return (
    <span className={`${lib.assetPreview} ${kind}`} aria-hidden>
      <svg viewBox={asset.viewBox} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {asset.paths.map((d, i) => (
          <path key={i} d={d} fill={isFill ? "currentColor" : "none"} stroke={isFill ? "none" : "currentColor"} strokeWidth={isFill ? 0 : sw} />
        ))}
        {asset.accentPaths?.map((d, i) => (
          <path key={`a_${i}`} d={d} fill={isFill ? "#9E3B1D" : "rgba(158, 59, 29, 0.16)"} stroke={isFill ? "none" : "#9E3B1D"} strokeWidth={isFill ? 0 : sw} />
        ))}
      </svg>
    </span>
  );
}

function ItemPreview({ item, look }: { item: AddItem; look: ItemLook }) {
  if (item.kind === "vector") return <VectorPreview asset={item.asset} />;
  if (item.kind === "resource") return <img src={studioResourceUrl(item.asset)} alt="" loading="lazy" decoding="async" />;
  if (item.kind === "object") return <ObjectPreview object={item.object} palette={look.palette} slideBg={look.slideBg} />;
  const sample = look.samples.get(item.presetId);
  return (
    <span className={st.presetArt} style={{ background: look.slideBg }}>
      {sample ? <ElementPresetThumb {...sample} palette={look.palette} slideBg={look.slideBg} /> : null}
    </span>
  );
}

/** Uma peça do menu Adicionar. `small` mostra só a imagem, para as prévias da tela inicial. */
export default function AddItemTile({
  item,
  look,
  onPick,
  small,
  favorite,
  onFavorite,
}: {
  item: AddItem;
  look: ItemLook;
  onPick: (item: AddItem) => void;
  small?: boolean;
  favorite?: boolean;
  onFavorite?: (item: AddItem) => void;
}) {
  return (
    <li className={lib.item}>
      <button
        type="button"
        className={lib.asset}
        data-small={small || undefined}
        data-photo={item.kind === "resource" && item.asset.category === "photos" ? "true" : undefined}
        title={item.label}
        aria-label={`Adicionar ${item.label}`}
        onClick={() => onPick(item)}
      >
        <ItemPreview item={item} look={look} />
        {small ? null : <span>{item.label}</span>}
      </button>
      {onFavorite && !small ? (
        <button
          type="button"
          className={lib.favBtn}
          aria-pressed={Boolean(favorite)}
          aria-label={favorite ? `Remover ${item.label} dos favoritos` : `Favoritar ${item.label}`}
          onClick={() => onFavorite(item)}
        >
          {favorite ? "★" : "☆"}
        </button>
      ) : null}
    </li>
  );
}
