"use client";
/* eslint-disable @next/next/no-img-element -- miniaturas do blob, do Supabase, de bancos de fotos ou do public local. */

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import type { MediaFile } from "@/lib/admin/caseStore";
import type { CanvasElement } from "@/lib/social/canvas";
import { normalizeSearch, searchElements, type SearchHit } from "@/lib/social/elementSearch";
import type { LibraryObject } from "@/lib/social/objectLibrary";
import { studioResourceUrl, type StudioResource } from "@/lib/social/resources";
import type { SocialPalette } from "@/lib/social/types";
import type { VectorAsset } from "@/lib/social/vectorCatalog";
import styles from "../admin.module.css";
import { CloseIcon, SearchIcon } from "../icons";
import { ElementPresetThumb } from "./ElementPresetThumb";
import { ObjectPreview } from "./ObjectPreview";
import { VectorPreview } from "./StudioResourceLibrary";
import lib from "./studioResources.module.css";
import st from "./addPanel.module.css";
import { useStockPhotos } from "./useStockPhotos";

export type AddTab = "elementos" | "recursos" | "fotos";

export const ADD_SEARCH_ID = "studio-add-search";

const TABS: Array<{ id: AddTab; label: string }> = [
  { id: "elementos", label: "Elementos" },
  { id: "recursos", label: "Objetos, ícones e fotos" },
  { id: "fotos", label: "Suas fotos" },
];

/** Um lugar só para pôr coisas na arte: a busca olha tudo, e sem busca aparecem as três coleções. */
export default function AddPanel({
  tab,
  onTab,
  photos,
  palette,
  slideBg,
  samples,
  onPreset,
  onVector,
  onResource,
  onObject,
  onPhoto,
  onStockPhoto,
  children,
}: {
  tab: AddTab;
  onTab: (tab: AddTab) => void;
  photos: MediaFile[];
  palette: SocialPalette;
  slideBg: string;
  samples: Map<string, { label: string; el: CanvasElement }>;
  onPreset: (id: string) => void;
  onVector: (asset: VectorAsset) => void;
  onResource: (asset: StudioResource) => void;
  onObject: (object: LibraryObject) => void;
  onPhoto: (url: string) => void;
  onStockPhoto: (url: string, label: string) => void;
  children: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const stock = useStockPhotos(onStockPhoto);
  const term = query.trim();
  const groups = useMemo(() => searchElements(term), [term]);
  const ownPhotos = useMemo(() => {
    const words = normalizeSearch(term).split(/\s+/).filter(Boolean);
    return words.length ? photos.filter(p => words.every(w => normalizeSearch(p.name).includes(w))).slice(0, 9) : [];
  }, [photos, term]);

  function change(value: string) {
    setQuery(value);
    if (stock.result || stock.error || stock.loading) stock.reset();
  }

  function insert(hit: SearchHit) {
    if (hit.kind === "preset") onPreset(hit.presetId);
    else if (hit.kind === "vector") onVector(hit.asset);
    else if (hit.kind === "object") onObject(hit.object);
    else onResource(hit.asset);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const first = groups[0]?.hits[0];
    if (first) insert(first);
    else if (term) void stock.search(term);
  }

  return (
    <div className={st.panel}>
      <form role="search" onSubmit={submit}>
        <label className={`${styles.search} ${lib.search}`}>
          <SearchIcon />
          <input
            id={ADD_SEARCH_ID}
            type="text"
            autoComplete="off"
            enterKeyHint="search"
            aria-label="Buscar textos, formas, objetos, ícones, ilustrações e fotos"
            placeholder="Buscar seta, balão, café…"
            value={query}
            onChange={event => change(event.target.value)}
            onKeyDown={event => {
              if (event.key !== "Escape" || !query) return;
              event.preventDefault();
              change("");
            }}
          />
          {query ? (
            <button type="button" className={st.clear} aria-label="Limpar busca" onClick={() => change("")}><CloseIcon /></button>
          ) : (
            <kbd className={st.key} aria-hidden>/</kbd>
          )}
        </label>
      </form>

      {!term ? (
        <>
          <div className={lib.categories} role="group" aria-label="O que adicionar">
            {TABS.map(item => (
              <button key={item.id} type="button" className={lib.category} aria-pressed={tab === item.id} onClick={() => onTab(item.id)}>
                {item.label}
              </button>
            ))}
          </div>
          {children}
        </>
      ) : (
        <>
          <p className={st.status} role="status">
            {groups.length || ownPhotos.length
              ? "Clique para colocar na página. Enter coloca o primeiro."
              : `Nada com “${term}” por aqui. Procure no banco de fotos.`}
          </p>

          {ownPhotos.length ? (
            <section className={st.group} aria-label="Suas fotos">
              <h3 className={st.groupTitle}>Suas fotos</h3>
              <ul className={lib.grid}>
                {ownPhotos.map(photo => (
                  <li key={photo.url} className={lib.item}>
                    <button type="button" className={lib.asset} data-photo="true" aria-label={`Adicionar foto ${photo.name}`} onClick={() => onPhoto(photo.url)}>
                      <img src={photo.url} alt="" loading="lazy" decoding="async" />
                      <span>{photo.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {groups.map(({ group, hits, total }) => (
            <section key={group} className={st.group} aria-label={group}>
              <h3 className={st.groupTitle}>
                {group}
                {total > hits.length ? <span>{hits.length} de {total}</span> : null}
              </h3>
              <ul className={lib.grid}>
                {hits.map(hit => (
                  <li key={hit.key} className={lib.item}>
                    <button
                      type="button"
                      className={lib.asset}
                      data-photo={hit.kind === "resource" && hit.asset.category === "photos" ? "true" : undefined}
                      aria-label={`Adicionar ${hit.label}`}
                      onClick={() => insert(hit)}
                    >
                      {hit.kind === "vector" ? <VectorPreview asset={hit.asset} /> : null}
                      {hit.kind === "resource" ? <img src={studioResourceUrl(hit.asset)} alt="" loading="lazy" decoding="async" /> : null}
                      {hit.kind === "object" ? <ObjectPreview object={hit.object} palette={palette} slideBg={slideBg} /> : null}
                      {hit.kind === "preset" && samples.has(hit.presetId) ? (
                        <span className={st.presetArt} style={{ background: slideBg }}>
                          <ElementPresetThumb el={samples.get(hit.presetId)!.el} palette={palette} slideBg={slideBg} />
                        </span>
                      ) : null}
                      <span>{hit.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <section className={st.group} aria-label="Banco de fotos grátis">
            <h3 className={st.groupTitle}>Banco de fotos grátis</h3>
            {stock.error ? <p className={styles.hint} role="alert" style={{ margin: 0, color: "var(--bad)" }}>{stock.error}</p> : null}
            {stock.result?.items.length ? (
              <ul className={`${lib.grid} ${lib.gridWide}`}>
                {stock.result.items.map(photo => (
                  <li key={photo.id} className={lib.item}>
                    <button type="button" className={lib.asset} data-photo="true" disabled={stock.importingId !== null}
                      aria-label={`Adicionar foto ${photo.title}`} onClick={() => void stock.pick(photo)}>
                      <img src={photo.thumbUrl} alt="" loading="lazy" decoding="async" />
                      <span>{stock.importingId === photo.id ? "Salvando foto…" : photo.title}</span>
                    </button>
                    <div className={lib.stockMeta}>
                      <span className={lib.providerBadge}>{photo.provider}</span>
                      <a href={photo.sourceUrl} className={lib.credit} target="_blank" rel="noreferrer">{photo.author}</a>
                    </div>
                  </li>
                ))}
              </ul>
            ) : stock.result ? (
              <p className={styles.hint} role="status" style={{ margin: 0 }}>Nenhuma foto encontrada. Tente uma palavra mais geral ou em inglês.</p>
            ) : (
              <button type="button" className={`${styles.button} ${st.stockButton}`} disabled={stock.loading} onClick={() => void stock.search(term)}>
                {stock.loading ? "Buscando fotos…" : `Buscar fotos de “${term.slice(0, 24)}”`}
              </button>
            )}
          </section>
        </>
      )}
    </div>
  );
}
