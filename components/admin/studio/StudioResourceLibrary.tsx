"use client";
/* eslint-disable @next/next/no-img-element -- static WebP thumbnails are already optimized. */

import { useState } from "react";
import { studioResources, studioResourceUrl, type StudioResource } from "@/lib/social/resources";
import { SearchIcon } from "../icons";
import styles from "../admin.module.css";
import st from "./studioResources.module.css";

const categories = ["icons", "photos", "illustrations"] as const;
const normalize = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");

export default function StudioResourceLibrary({ onInsert }: { onInsert: (asset: StudioResource) => void }) {
  const [category, setCategory] = useState<(typeof categories)[number]>("icons");
  const [query, setQuery] = useState("");
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  const source = studioResources.sources[category];
  const results = studioResources.assets.filter(asset =>
    asset.category === category && terms.every(term => normalize(`${asset.label} ${asset.keywords}`).includes(term)),
  );

  return (
    <div className={st.library}>
      <div className={st.categories} role="group" aria-label="Tipo de recurso">
        {categories.map(id => (
          <button
            key={id}
            type="button"
            className={st.category}
            aria-pressed={category === id}
            onClick={() => setCategory(id)}
          >
            {studioResources.sources[id].label}
          </button>
        ))}
      </div>
      <label className={`${styles.search} ${st.search}`}>
        <SearchIcon />
        <input
          type="search"
          aria-label={`Buscar ${source.label.toLowerCase()}`}
          placeholder={`Buscar ${source.label.toLowerCase()}`}
          value={query}
          onChange={event => setQuery(event.target.value)}
        />
      </label>
      <p className={st.source}>
        {source.provider} · <a href={source.licenseUrl} target="_blank" rel="noreferrer">{source.license}</a>
      </p>

      {results.length ? (
        <ul className={st.grid} aria-label={source.label}>
          {results.map(asset => (
            <li key={asset.id} className={st.item}>
              <button
                type="button"
                className={st.asset}
                data-photo={asset.category === "photos" || undefined}
                aria-label={`Adicionar ${asset.label} à arte`}
                onClick={() => onInsert(asset)}
              >
                <img src={studioResourceUrl(asset)} alt="" loading="lazy" decoding="async" />
                <span>{asset.label}</span>
              </button>
              <a
                href={asset.sourceUrl}
                className={st.credit}
                target="_blank"
                rel="noreferrer"
                title={asset.author}
                aria-label={`Abrir fonte de ${asset.label}, por ${asset.author}`}
              >
                {asset.author}
              </a>
            </li>
          ))}
        </ul>
      ) : <p className={styles.hint} role="status">Nenhum recurso nesta categoria para essa busca.</p>}
    </div>
  );
}
