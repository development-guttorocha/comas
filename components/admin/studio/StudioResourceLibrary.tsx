"use client";
/* eslint-disable @next/next/no-img-element -- static WebP thumbnails and stock photo previews. */

import { useCallback, useEffect, useMemo, useState } from "react";
import { studioResources, studioResourceUrl, type StudioResource } from "@/lib/social/resources";
import type { ResourceCollectionsState } from "@/lib/social/resourceCollections";
import { OBJECT_GROUPS, OBJECT_LIBRARY, type LibraryObject } from "@/lib/social/objectLibrary";
import type { StockProvider } from "@/lib/social/stockPhotos";
import type { SocialPalette } from "@/lib/social/types";
import {
  ALL_VECTOR_ASSETS,
  VECTOR_GRAPHICS,
  VECTOR_ICONS,
  VECTOR_ILLUSTRATIONS,
  type VectorAsset,
} from "@/lib/social/vectorCatalog";
import { api } from "../client";
import { SearchIcon } from "../icons";
import { ObjectPreview } from "./ObjectPreview";
import { useStockPhotos } from "./useStockPhotos";
import styles from "../admin.module.css";
import st from "./studioResources.module.css";

type ResourceTab = "objects" | "icons" | "graphics" | "illustrations" | "photos" | "favorites";

const TABS: Array<{ id: ResourceTab; label: string }> = [
  { id: "objects", label: `Objetos (${OBJECT_LIBRARY.length})` },
  { id: "icons", label: `Ícones (${VECTOR_ICONS.length})` },
  { id: "graphics", label: `Grafismos (${VECTOR_GRAPHICS.length})` },
  { id: "illustrations", label: `Ilustrações (${VECTOR_ILLUSTRATIONS.length + 6})` },
  { id: "photos", label: "Fotos" },
  { id: "favorites", label: "★ Favoritos" },
];

/** Quantos objetos a aba desenha de uma vez; o resto entra pelo botão, para a lista poder crescer. */
const OBJECT_PAGE = 24;

const ICON_GROUPS = ["Todos", "Estudo", "Organização", "Ideias", "Comunicação", "Sinais", "Pessoas", "Cultura", "Dados"];

const STOCK_SUGGESTIONS = ["trabalho", "pessoas", "café", "natureza", "comida", "casa", "livros", "papel"];

const normalize = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");

export function VectorPreview({ asset }: { asset: VectorAsset }) {
  const isFill = asset.fillMode === "fill";
  const sw = asset.strokeWidth ?? 1.9;
  const cls =
    asset.kind === "graphic"
      ? `${st.assetPreview} ${st.assetPreviewGraphic}`
      : asset.kind === "illustration"
        ? `${st.assetPreview} ${st.assetPreviewIllus}`
        : st.assetPreview;
  return (
    <span className={cls} aria-hidden>
      <svg viewBox={asset.viewBox} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {asset.paths.map((d, i) => (
          <path
            key={i}
            d={d}
            fill={isFill ? "currentColor" : "none"}
            stroke={isFill ? "none" : "currentColor"}
            strokeWidth={isFill ? 0 : sw}
          />
        ))}
        {asset.accentPaths?.map((d, i) => (
          <path
            key={`a_${i}`}
            d={d}
            fill={isFill ? "#9E3B1D" : "rgba(158, 59, 29, 0.16)"}
            stroke={isFill ? "none" : "#9E3B1D"}
            strokeWidth={isFill ? 0 : sw}
          />
        ))}
      </svg>
    </span>
  );
}

export default function StudioResourceLibrary({
  onInsert,
  onInsertObject,
  palette,
  slideBg,
  onInsertVector,
  onInsertStockUrl,
}: {
  onInsert: (asset: StudioResource) => void;
  onInsertObject: (object: LibraryObject) => void;
  palette: SocialPalette;
  slideBg: string;
  onInsertVector?: (asset: VectorAsset) => void;
  onInsertStockUrl?: (url: string, label: string) => void;
}) {
  const [tab, setTab] = useState<ResourceTab>("objects");
  const [iconGroup, setIconGroup] = useState("Todos");
  const [objectGroup, setObjectGroup] = useState("Todos");
  const [objectLimit, setObjectLimit] = useState(OBJECT_PAGE);
  const [query, setQuery] = useState("");
  const [collections, setCollections] = useState<ResourceCollectionsState>({ favorites: [], recents: [], collections: [] });

  // Live stock photo search (Openverse CC0 + optional Unsplash / Pexels)
  const [stockQuery, setStockQuery] = useState("");
  const [stockProvider, setStockProvider] = useState<StockProvider | "all">("all");
  const stock = useStockPhotos(onInsertStockUrl);
  const { loading: stockLoading, importingId: stockImportingId, error: stockError, result: stockResult, pick: handlePickStockPhoto } = stock;

  useEffect(() => {
    let active = true;
    api<ResourceCollectionsState>("/api/social/collections")
      .then(data => {
        if (active) setCollections(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const persistCollections = useCallback((next: ResourceCollectionsState) => {
    setCollections(next);
    void api("/api/social/collections", { method: "PUT", body: next }).catch(() => {});
  }, []);

  const toggleFavorite = useCallback(
    (id: string) => {
      const exists = collections.favorites.includes(id);
      const favorites = exists
        ? collections.favorites.filter(x => x !== id)
        : [id, ...collections.favorites].slice(0, 200);
      persistCollections({ ...collections, favorites });
    },
    [collections, persistCollections],
  );

  const trackRecent = useCallback(
    (id: string) => {
      const recents = [id, ...collections.recents.filter(x => x !== id)].slice(0, 24);
      persistCollections({ ...collections, recents });
    },
    [collections, persistCollections],
  );

  const terms = useMemo(() => normalize(query).trim().split(/\s+/).filter(Boolean), [query]);

  const filteredIcons = useMemo(
    () =>
      VECTOR_ICONS.filter(
        a =>
          (iconGroup === "Todos" || a.group === iconGroup) &&
          terms.every(term => normalize(a.keywords).includes(term)),
      ),
    [iconGroup, terms],
  );

  const filteredGraphics = useMemo(
    () => VECTOR_GRAPHICS.filter(a => terms.every(term => normalize(a.keywords).includes(term))),
    [terms],
  );

  const filteredVectorIllustrations = useMemo(
    () => VECTOR_ILLUSTRATIONS.filter(a => terms.every(term => normalize(a.keywords).includes(term))),
    [terms],
  );

  const curatedDoodles = useMemo(
    () =>
      studioResources.assets.filter(
        a => a.category === "illustrations" && terms.every(term => normalize(`${a.label} ${a.keywords}`).includes(term)),
      ),
    [terms],
  );

  const curatedPhotos = useMemo(
    () =>
      studioResources.assets.filter(
        a => a.category === "photos" && terms.every(term => normalize(`${a.label} ${a.keywords}`).includes(term)),
      ),
    [terms],
  );

  const favoriteVectors = useMemo(
    () => ALL_VECTOR_ASSETS.filter(a => collections.favorites.includes(a.id)),
    [collections.favorites],
  );
  const favoriteCurated = useMemo(
    () => studioResources.assets.filter(a => collections.favorites.includes(`cur_${a.id}`)),
    [collections.favorites],
  );

  const objects = useMemo(
    () => OBJECT_LIBRARY.filter(o => (objectGroup === "Todos" || o.group === objectGroup) && terms.every(term => normalize(`${o.label} ${o.keywords}`).includes(term))),
    [objectGroup, terms],
  );
  const favoriteObjects = useMemo(
    () => OBJECT_LIBRARY.filter(o => collections.favorites.includes(`obj_${o.id}`)),
    [collections.favorites],
  );

  async function runStockSearch(searchTerm: string, provider: StockProvider | "all" = stockProvider) {
    const q = searchTerm.trim();
    if (!q) return;
    setStockQuery(q);
    await stock.search(q, provider);
  }

  function handleVectorClick(asset: VectorAsset) {
    trackRecent(asset.id);
    onInsertVector?.(asset);
  }

  function handleCuratedClick(asset: StudioResource) {
    trackRecent(`cur_${asset.id}`);
    onInsert(asset);
  }

  function objectItem(object: LibraryObject) {
    const favId = `obj_${object.id}`;
    const fav = collections.favorites.includes(favId);
    return (
      <li key={favId} className={st.item}>
        <button
          type="button"
          className={st.favBtn}
          aria-pressed={fav}
          aria-label={fav ? `Remover ${object.label} dos favoritos` : `Favoritar ${object.label}`}
          onClick={() => toggleFavorite(favId)}
        >
          {fav ? "★" : "☆"}
        </button>
        <button
          type="button"
          className={st.asset}
          aria-label={`Adicionar ${object.label} à arte`}
          onClick={() => {
            trackRecent(favId);
            onInsertObject(object);
          }}
        >
          <ObjectPreview object={object} palette={palette} slideBg={slideBg} />
          <span>{object.label}</span>
        </button>
      </li>
    );
  }

  return (
    <div className={st.library}>
      <div className={st.categories} role="group" aria-label="Tipo de recurso">
        {TABS.map(item => (
          <button
            key={item.id}
            type="button"
            className={st.category}
            aria-pressed={tab === item.id}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab !== "photos" && tab !== "favorites" ? (
        <label className={`${styles.search} ${st.search}`}>
          <SearchIcon />
          <input
            type="search"
            aria-label="Buscar recursos"
            placeholder={
              tab === "icons"
                ? "Buscar entre 154 ícones (ex: livro, tempo, seta)…"
                : tab === "graphics"
                  ? "Buscar grafismos (ex: grifo, seta, círculo)…"
                  : tab === "objects"
                    ? "Buscar objetos (ex: porta, café, cachorro)…"
                    : "Buscar ilustrações (ex: café, planta, mesa)…"
            }
            value={query}
            onChange={event => {
              setQuery(event.target.value);
              setObjectLimit(OBJECT_PAGE);
            }}
          />
        </label>
      ) : null}

      {tab === "objects" ? (
        <>
          <div className={st.subChips} role="group" aria-label="Tipo de objeto">
            {["Todos", ...OBJECT_GROUPS].map(g => (
              <button
                key={g}
                type="button"
                className={st.subChip}
                aria-pressed={objectGroup === g}
                onClick={() => {
                  setObjectGroup(g);
                  setObjectLimit(OBJECT_PAGE);
                }}
              >
                {g}
              </button>
            ))}
          </div>
          <p className={st.source}>Todos os objetos dos modelos, soltos e com o fundo transparente. Adesivos e retículas mudam de cor com a sua paleta.</p>
          {objects.length ? (
            <ul className={`${st.grid} ${st.gridWide}`} aria-label="Objetos">{objects.slice(0, objectLimit).map(objectItem)}</ul>
          ) : (
            <p className={styles.hint} role="status">Nenhum objeto encontrado para essa busca.</p>
          )}
          {objects.length > objectLimit ? (
            <button type="button" className={`${styles.button} ${styles.small}`} onClick={() => setObjectLimit(n => n + OBJECT_PAGE)}>
              Mostrar mais ({objects.length - objectLimit})
            </button>
          ) : null}
        </>
      ) : null}

      {tab === "icons" ? (
        <>
          <div className={st.subChips} role="group" aria-label="Grupo de ícones">
            {ICON_GROUPS.map(g => (
              <button
                key={g}
                type="button"
                className={st.subChip}
                aria-pressed={iconGroup === g}
                onClick={() => setIconGroup(g)}
              >
                {g}
              </button>
            ))}
          </div>
          <p className={st.source}>
            Ícones vetoriais recoloríveis (MIT/ISC) · toque para inserir e troque a cor pela paleta ou marca.
          </p>
          {filteredIcons.length ? (
            <ul className={st.grid} aria-label="Ícones vetoriais">
              {filteredIcons.map(asset => {
                const fav = collections.favorites.includes(asset.id);
                return (
                  <li key={asset.id} className={st.item}>
                    <button
                      type="button"
                      className={st.favBtn}
                      aria-pressed={fav}
                      aria-label={fav ? `Remover ${asset.label} dos favoritos` : `Favoritar ${asset.label}`}
                      onClick={() => toggleFavorite(asset.id)}
                    >
                      {fav ? "★" : "☆"}
                    </button>
                    <button
                      type="button"
                      className={st.asset}
                      aria-label={`Adicionar ícone ${asset.label} à arte`}
                      onClick={() => handleVectorClick(asset)}
                    >
                      <VectorPreview asset={asset} />
                      <span>{asset.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className={styles.hint} role="status">Nenhum ícone encontrado para essa busca.</p>
          )}
        </>
      ) : null}

      {tab === "graphics" ? (
        <>
          <p className={st.source}>
            Grafismos desenhados e detalhes editoriais recoloríveis (setas, grifos, selos, molduras).
          </p>
          {filteredGraphics.length ? (
            <ul className={`${st.grid} ${st.gridWide}`} aria-label="Grafismos editoriais">
              {filteredGraphics.map(asset => {
                const fav = collections.favorites.includes(asset.id);
                return (
                  <li key={asset.id} className={st.item}>
                    <button
                      type="button"
                      className={st.favBtn}
                      aria-pressed={fav}
                      aria-label={fav ? `Remover ${asset.label} dos favoritos` : `Favoritar ${asset.label}`}
                      onClick={() => toggleFavorite(asset.id)}
                    >
                      {fav ? "★" : "☆"}
                    </button>
                    <button
                      type="button"
                      className={st.asset}
                      aria-label={`Adicionar grafismo ${asset.label} à arte`}
                      onClick={() => handleVectorClick(asset)}
                    >
                      <VectorPreview asset={asset} />
                      <span>{asset.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className={styles.hint} role="status">Nenhum grafismo encontrado para essa busca.</p>
          )}
        </>
      ) : null}

      {tab === "illustrations" ? (
        <>
          <p className={st.source}>
            48 ilustrações vetoriais em dois tons (acompanham sua paleta) + 6 ilustrações Open Doodles (CC0).
          </p>
          <ul className={`${st.grid} ${st.gridWide}`} aria-label="Ilustrações">
            {filteredVectorIllustrations.map(asset => {
              const fav = collections.favorites.includes(asset.id);
              return (
                <li key={asset.id} className={st.item}>
                  <button
                    type="button"
                    className={st.favBtn}
                    aria-pressed={fav}
                    aria-label={fav ? `Remover ${asset.label} dos favoritos` : `Favoritar ${asset.label}`}
                    onClick={() => toggleFavorite(asset.id)}
                  >
                    {fav ? "★" : "☆"}
                  </button>
                  <button
                    type="button"
                    className={st.asset}
                    aria-label={`Adicionar ilustração ${asset.label} à arte`}
                    onClick={() => handleVectorClick(asset)}
                  >
                    <VectorPreview asset={asset} />
                    <span>{asset.label}</span>
                  </button>
                </li>
              );
            })}
            {curatedDoodles.map(asset => {
              const favId = `cur_${asset.id}`;
              const fav = collections.favorites.includes(favId);
              return (
                <li key={asset.id} className={st.item}>
                  <button
                    type="button"
                    className={st.favBtn}
                    aria-pressed={fav}
                    aria-label={fav ? `Remover ${asset.label} dos favoritos` : `Favoritar ${asset.label}`}
                    onClick={() => toggleFavorite(favId)}
                  >
                    {fav ? "★" : "☆"}
                  </button>
                  <button
                    type="button"
                    className={st.asset}
                    aria-label={`Adicionar ilustração ${asset.label} à arte`}
                    onClick={() => handleCuratedClick(asset)}
                  >
                    <img src={studioResourceUrl(asset)} alt="" loading="lazy" decoding="async" />
                    <span>{asset.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      ) : null}

      {tab === "photos" ? (
        <>
          <form
            className={st.searchRow}
            onSubmit={e => {
              e.preventDefault();
              void runStockSearch(stockQuery);
            }}
          >
            <label className={`${styles.search} ${st.search}`}>
              <SearchIcon />
              <input
                type="search"
                aria-label="Buscar fotos gratuitas online"
                placeholder="Buscar fotos (ex: livros, café, mesa)…"
                value={stockQuery}
                onChange={e => setStockQuery(e.target.value)}
              />
            </label>
            <button type="submit" className={`${styles.button} ${styles.small} ${styles.primary}`} disabled={stockLoading || !stockQuery.trim()}>
              {stockLoading ? "…" : "Buscar"}
            </button>
          </form>

          <div className={st.subChips} role="group" aria-label="Sugestões rápidas de fotos">
            {STOCK_SUGGESTIONS.map(term => (
              <button
                key={term}
                type="button"
                className={st.subChip}
                aria-pressed={stockQuery.toLowerCase() === term}
                onClick={() => void runStockSearch(term)}
              >
                {term}
              </button>
            ))}
          </div>

          <div className={st.subChips} role="group" aria-label="Banco de fotos">
            {(
              [
                { id: "all", label: "Todos os bancos" },
                { id: "openverse", label: "Openverse (CC0)" },
                ...(stockResult?.providers.unsplash ? [{ id: "unsplash", label: "Unsplash" }] : []),
                ...(stockResult?.providers.pexels ? [{ id: "pexels", label: "Pexels" }] : []),
              ] as Array<{ id: StockProvider | "all"; label: string }>
            ).map(p => (
              <button
                key={p.id}
                type="button"
                className={st.subChip}
                aria-pressed={stockProvider === p.id}
                onClick={() => {
                  setStockProvider(p.id);
                  if (stockQuery.trim()) void runStockSearch(stockQuery, p.id);
                }}
              >
                {p.label}
              </button>
            ))}
          </div>

          <p className={st.source}>
            Openverse (CC0) ativo sem chave · adicione Unsplash ou Pexels em <a href="/admin/chaves">Conexões</a> para ampliar ainda mais. Ao escolher, a foto é salva na sua biblioteca para exportar sem falhas.
          </p>

          {stockError ? (
            <p className={styles.hint} role="alert" style={{ color: "var(--bad)", margin: 0 }}>{stockError}</p>
          ) : null}

          {stockResult && stockResult.items.length > 0 ? (
            <ul className={`${st.grid} ${st.gridWide}`} aria-label="Resultados de fotos gratuitas">
              {stockResult.items.map(photo => (
                <li key={photo.id} className={st.item}>
                  <button
                    type="button"
                    className={st.asset}
                    data-photo="true"
                    disabled={stockImportingId === photo.id}
                    aria-label={`Importar e adicionar foto ${photo.title}`}
                    onClick={() => void handlePickStockPhoto(photo)}
                  >
                    <img src={photo.thumbUrl} alt="" loading="lazy" decoding="async" />
                    <span>{stockImportingId === photo.id ? "Salvando foto…" : photo.title}</span>
                  </button>
                  <div className={st.stockMeta}>
                    <span className={st.providerBadge}>{photo.provider}</span>
                    <a href={photo.sourceUrl} className={st.credit} target="_blank" rel="noreferrer">
                      {photo.author}
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          ) : stockResult && !stockLoading ? (
            <p className={styles.hint} role="status">Nenhuma foto encontrada para “{stockQuery}”. Tente um termo mais amplo ou em inglês.</p>
          ) : null}

          <p className={st.source} style={{ marginTop: 4 }}>
            <strong>Seleção local instantânea (fotos CC0):</strong>
          </p>
          <ul className={`${st.grid} ${st.gridWide}`} aria-label="Fotos locais curadas">
            {curatedPhotos.map(asset => {
              const favId = `cur_${asset.id}`;
              const fav = collections.favorites.includes(favId);
              return (
                <li key={asset.id} className={st.item}>
                  <button
                    type="button"
                    className={st.favBtn}
                    aria-pressed={fav}
                    aria-label={fav ? `Remover ${asset.label} dos favoritos` : `Favoritar ${asset.label}`}
                    onClick={() => toggleFavorite(favId)}
                  >
                    {fav ? "★" : "☆"}
                  </button>
                  <button
                    type="button"
                    className={st.asset}
                    data-photo="true"
                    aria-label={`Adicionar foto ${asset.label} à arte`}
                    onClick={() => handleCuratedClick(asset)}
                  >
                    <img src={studioResourceUrl(asset)} alt="" loading="lazy" decoding="async" />
                    <span>{asset.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      ) : null}

      {tab === "favorites" ? (
        <>
          <p className={st.source}>
            Seus objetos, ícones, grafismos e ilustrações favoritos ficam salvos na sua conta para reencontrar em segundos.
          </p>
          {favoriteVectors.length + favoriteCurated.length + favoriteObjects.length === 0 ? (
            <p className={styles.hint} role="status">
              Toque na estrela (☆) de qualquer objeto, ícone, grafismo, ilustração ou foto para guardar aqui.
            </p>
          ) : (
            <ul className={`${st.grid} ${st.gridWide}`} aria-label="Recursos favoritos">
              {favoriteObjects.map(objectItem)}
              {favoriteVectors.map(asset => (
                <li key={asset.id} className={st.item}>
                  <button
                    type="button"
                    className={st.favBtn}
                    aria-pressed
                    aria-label={`Remover ${asset.label} dos favoritos`}
                    onClick={() => toggleFavorite(asset.id)}
                  >
                    ★
                  </button>
                  <button
                    type="button"
                    className={st.asset}
                    onClick={() => handleVectorClick(asset)}
                  >
                    <VectorPreview asset={asset} />
                    <span>{asset.label}</span>
                  </button>
                </li>
              ))}
              {favoriteCurated.map(asset => (
                <li key={asset.id} className={st.item}>
                  <button
                    type="button"
                    className={st.favBtn}
                    aria-pressed
                    aria-label={`Remover ${asset.label} dos favoritos`}
                    onClick={() => toggleFavorite(`cur_${asset.id}`)}
                  >
                    ★
                  </button>
                  <button
                    type="button"
                    className={st.asset}
                    data-photo={asset.category === "photos" || undefined}
                    onClick={() => handleCuratedClick(asset)}
                  >
                    <img src={studioResourceUrl(asset)} alt="" loading="lazy" decoding="async" />
                    <span>{asset.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
    </div>
  );
}
