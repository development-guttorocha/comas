import type { StockPhoto } from "@/lib/social/stockPhotos";
import { unsplashLink } from "@/lib/social/stockCredit";
import lib from "./studioResources.module.css";

/** Crédito da foto do banco gratuito. O Unsplash pede fotógrafo e banco, cada um com o seu link. */
export default function StockCredit({ photo }: { photo: StockPhoto }) {
  const badge = photo.provider === "unsplash"
    ? <a href={unsplashLink(undefined)} className={lib.providerBadge} target="_blank" rel="noreferrer">Unsplash</a>
    : <span className={lib.providerBadge}>{photo.provider}</span>;
  return (
    <div className={lib.stockMeta}>
      {badge}
      <a href={photo.authorUrl ?? photo.sourceUrl} className={lib.credit} target="_blank" rel="noreferrer">{photo.author}</a>
    </div>
  );
}
