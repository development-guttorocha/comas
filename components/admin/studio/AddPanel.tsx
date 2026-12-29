"use client";
/* eslint-disable @next/next/no-img-element -- miniaturas do blob, do Supabase e de bancos de fotos. */

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { MediaFile } from "@/lib/admin/caseStore";
import { ADD_CATEGORIES, addItems, addSample, addSections, categoryLabel, type AddCategoryId, type AddItem, type AddSection } from "@/lib/social/addCatalog";
import { normalizeSearch, searchElements } from "@/lib/social/elementSearch";
import type { StockProvider } from "@/lib/social/stockPhotos";
import styles from "../admin.module.css";
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, SearchIcon, SparkIcon, StarIcon, UploadIcon } from "../icons";
import AddItemTile, { type ItemLook } from "./AddItemTile";
import StockCredit from "./StockCredit";
import { useSavedItems } from "./useSavedItems";
import { useStockPhotos } from "./useStockPhotos";
import lib from "./studioResources.module.css";
import st from "./addPanel.module.css";

/** Tela do menu: a inicial, uma categoria ou os favoritos. */
export type AddView = "inicio" | "favoritos" | AddCategoryId;

export const ADD_SEARCH_ID = "studio-add-search";

/** Quantas peças cada seção mostra antes do "Ver mais". */
const FIRST = 6;
const MORE = 24;
/** Quantos resultados a busca dentro de uma categoria mostra por vez. */
const PAGE_HITS = 60;

const STOCK_IDEAS = ["trabalho", "pessoas", "café", "natureza", "comida", "casa", "livros", "papel"];
const PROVIDERS: Array<{ id: StockProvider; label: string }> = [
  { id: "openverse", label: "Openverse" },
  { id: "unsplash", label: "Unsplash" },
  { id: "pexels", label: "Pexels" },
];

/** Depois de "Ver mais", o foco segue na primeira peça nova. */
function focusItem(list: () => HTMLElement | null, index: number) {
  requestAnimationFrame(() => list()?.children[index]?.querySelector("button")?.focus({ preventScroll: true }));
}

type Picker = { look: ItemLook; onPick: (item: AddItem) => void; isFavorite?: (item: AddItem) => boolean; onFavorite?: (item: AddItem) => void };

function Section({ section, only, ...picker }: { section: AddSection; only: boolean } & Picker) {
  const [limit, setLimit] = useState(only ? MORE : FIRST);
  const listRef = useRef<HTMLUListElement>(null);
  const { label, items } = section;
  const rest = items.length - limit;
  return (
    <section className={st.group} aria-label={label}>
      <h3 className={st.groupTitle}>{label}<span>{items.length}</span></h3>
      <ul className={lib.grid} ref={listRef}>
        {items.slice(0, limit).map(item => (
          <AddItemTile key={item.key} item={item} look={picker.look} onPick={picker.onPick} favorite={picker.isFavorite?.(item)} onFavorite={picker.onFavorite} />
        ))}
      </ul>
      {rest > 0 ? (
        <button type="button" className={st.more} aria-label={`Ver mais de ${label}`} onClick={() => { setLimit(n => n + MORE); focusItem(() => listRef.current, limit); }}>
          Ver mais {Math.min(rest, MORE)}
        </button>
      ) : null}
    </section>
  );
}

/** Seções de peças, uma abaixo da outra. Também usada pela ferramenta Texto. */
export function AddSections({ sections, ...picker }: { sections: AddSection[] } & Picker) {
  return <>{sections.map(section => <Section key={section.label} section={section} only={sections.length === 1} {...picker} />)}</>;
}

/**
 * Tudo o que se coloca na página. A tela inicial mostra uma amostra de cada categoria; ao abrir uma, a
 * busca passa a valer só para ela.
 */
export default function AddPanel({
  view,
  onView,
  photos,
  photoDragType,
  uploading,
  drawing,
  emojis,
  look,
  onItem,
  onEmoji,
  onDraw,
  onPhoto,
  onStockPhoto,
  onUpload,
  onMedia,
  onCreateImage,
  onCreateObject,
}: {
  view: AddView;
  onView: (view: AddView) => void;
  photos: MediaFile[];
  photoDragType: string;
  uploading: boolean;
  drawing: boolean;
  emojis: string[];
  look: ItemLook;
  onItem: (item: AddItem) => void;
  onEmoji: (emoji: string) => void;
  onDraw: () => void;
  onPhoto: (url: string) => void;
  onStockPhoto: (url: string, label: string, linked?: boolean) => void;
  onUpload: (files: FileList | null) => void;
  onMedia: () => void;
  onCreateImage: () => void;
  /** Sem ela, Objetos não mostra o botão de criar com IA. */
  onCreateObject?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [photoTab, setPhotoTab] = useState<"suas" | "banco" | "molduras">("suas");
  const [hitLimit, setHitLimit] = useState(PAGE_HITS);
  const [seenView, setSeenView] = useState(view);
  const [photoLimit, setPhotoLimit] = useState(MORE);
  const [provider, setProvider] = useState<StockProvider | "all">("all");
  const rootRef = useRef<HTMLDivElement>(null);
  // Categoria aberta por fora do menu (o botão "Forma" da lateral) começa sem a busca anterior.
  if (view !== seenView) {
    setSeenView(view);
    setQuery("");
  }
  const saved = useSavedItems();
  const stock = useStockPhotos(onStockPhoto);
  const term = query.trim();
  const scope = view === "inicio" || view === "favoritos" ? undefined : view;
  const results = useMemo(() => searchElements(term, scope ? hitLimit : 6, scope), [term, scope, hitLimit]);
  const ownPhotos = useMemo(() => {
    const words = normalizeSearch(term).split(/\s+/).filter(Boolean);
    return words.length ? photos.filter(p => words.every(w => normalizeSearch(p.name).includes(w))).slice(0, 9) : [];
  }, [photos, term]);
  const byFav = useMemo(() => new Map(addItems().map(item => [item.fav, item])), []);
  const known = (ids: string[]) => ids.flatMap(id => byFav.get(id) ?? []);
  const favorites = known(saved.favorites);
  const recents = known(saved.recents).slice(0, 4);
  const showPhotos = !scope || scope === "fotos";

  useEffect(() => {
    for (let el = rootRef.current?.parentElement; el; el = el.parentElement) if (el.scrollTop) el.scrollTop = 0;
  }, [view]);

  function change(value: string) {
    setQuery(value);
    setHitLimit(PAGE_HITS);
    if (stock.result || stock.error || stock.loading) stock.reset();
  }

  /** Troca de tela levando a busca junto. */
  function searchIn(next: AddView) {
    setHitLimit(PAGE_HITS);
    setSeenView(next);
    onView(next);
    document.getElementById(ADD_SEARCH_ID)?.focus({ preventScroll: true });
  }

  function go(next: AddView) {
    change("");
    onView(next);
    // O botão clicado some com a troca de tela: o foco vai para o "voltar", ou para a categoria de onde se veio.
    requestAnimationFrame(() => rootRef.current?.querySelector<HTMLElement>(next === "inicio" ? `[data-open="${view}"]` : "[data-back]")?.focus({ preventScroll: true }));
  }

  function pick(item: AddItem) {
    saved.trackRecent(item.fav);
    onItem(item);
  }

  function searchStock(value: string, from: StockProvider | "all" = provider) {
    setProvider(from);
    void stock.search(value, from);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const first = results[0]?.hits[0];
    if (term && (scope === "fotos" || !first)) {
      if (showPhotos) searchStock(term);
    } else if (first) pick(first);
  }

  const picker: Picker = { look, onPick: pick, isFavorite: item => saved.favorites.includes(item.fav), onFavorite: item => saved.toggleFavorite(item.fav) };
  const title = view === "favoritos" ? "Favoritos" : scope ? categoryLabel(scope) : "";

  const upload = (
    <label className={st.quick} data-busy={uploading || undefined}>
      <UploadIcon />
      {uploading ? "Enviando…" : "Enviar foto"}
      <input
        type="file"
        accept="image/*"
        multiple
        disabled={uploading}
        onChange={event => {
          onUpload(event.target.files);
          event.target.value = "";
        }}
      />
    </label>
  );
  const draw = (
    <button type="button" className={st.quick} aria-pressed={drawing} onClick={onDraw}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M3 16c4-8 7-9 8-4s4 5 6 0 3-4 4-2" /></svg>
      {drawing ? "Parar" : "Desenhar"}
    </button>
  );

  const photoGrid = (list: MediaFile[]) => (
    <ul className={lib.grid}>
      {list.map(photo => (
        <li key={photo.url} className={lib.item}>
          <button
            type="button"
            className={st.photo}
            title={photo.name}
            aria-label={`Adicionar foto ${photo.name}`}
            draggable
            onDragStart={event => {
              event.dataTransfer.setData(photoDragType, photo.url);
              event.dataTransfer.effectAllowed = "copy";
            }}
            onClick={() => onPhoto(photo.url)}
          >
            <img src={photo.url} alt="" loading="lazy" decoding="async" draggable={false} />
          </button>
        </li>
      ))}
    </ul>
  );

  const available = PROVIDERS.filter(p => p.id === "openverse" || stock.result?.providers[p.id]);

  return (
    <div className={st.panel} ref={rootRef}>
      <form role="search" onSubmit={submit}>
        {title ? (
          <div className={st.head}>
            <button type="button" className={st.back} data-back onClick={() => go("inicio")}><ChevronLeftIcon />Tudo</button>
            <strong>{title}</strong>
          </div>
        ) : null}
        <label className={`${styles.search} ${lib.search}`}>
          <SearchIcon />
          <input
            id={ADD_SEARCH_ID}
            type="text"
            autoComplete="off"
            enterKeyHint="search"
            aria-label={scope ? `Buscar em ${title}` : "Buscar em tudo o que dá para adicionar"}
            placeholder={scope ? `Buscar em ${title}…` : "Buscar seta, balão, café…"}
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

      {term ? (
        <>
          <p className={st.status} role="status">
            {results.length || ownPhotos.length
              ? scope === "fotos" ? "Clique para colocar na página. Enter procura no banco grátis." : "Clique para colocar na página. Enter coloca o primeiro."
              : scope && scope !== "fotos" ? `Nada com “${term}” em ${title}.` : `Nada com “${term}” por aqui. Procure no banco de fotos.`}
          </p>
          {scope ? (
            <button type="button" className={st.more} onClick={() => searchIn("inicio")}>Procurar “{term.slice(0, 24)}” em tudo</button>
          ) : null}

          {showPhotos && ownPhotos.length ? (
            <section className={st.group} aria-label="Suas fotos">
              <h3 className={st.groupTitle}>Suas fotos</h3>
              {photoGrid(ownPhotos)}
            </section>
          ) : null}

          {results.map(({ category, group, hits, total }) => (
            <section key={category} className={st.group} aria-label={group}>
              <h3 className={st.groupTitle}>{group}<span>{total > hits.length ? `${hits.length} de ${total}` : total}</span></h3>
              <ul className={lib.grid}>
                {hits.map(item => <AddItemTile key={item.key} item={item} look={look} onPick={pick} favorite={picker.isFavorite!(item)} onFavorite={picker.onFavorite} />)}
              </ul>
              {/* Letras com efeito moram na ferramenta Texto, então não têm tela aqui. */}
              {total > hits.length && !scope && category !== "letras" ? <button type="button" className={st.more} onClick={() => searchIn(category)}>Ver todos em {group}</button> : null}
              {total > hits.length && scope ? (
                <button type="button" className={st.more} onClick={event => {
                  const list = event.currentTarget.parentElement!.querySelector("ul");
                  setHitLimit(n => n + PAGE_HITS);
                  focusItem(() => list, hits.length);
                }}>Ver mais {Math.min(PAGE_HITS, total - hits.length)}</button>
              ) : null}
            </section>
          ))}

          {showPhotos ? (
            <section className={st.group} aria-label="Banco de fotos grátis">
              <h3 className={st.groupTitle}>Banco de fotos grátis</h3>
              {stock.error ? <p className={styles.hint} role="alert" style={{ margin: 0, color: "var(--bad)" }}>{stock.error}</p> : null}
              {stock.result && available.length > 1 ? (
                <div className={lib.categories} role="group" aria-label="Banco de fotos">
                  {[{ id: "all" as const, label: "Todos" }, ...available].map(p => (
                    <button key={p.id} type="button" className={lib.subChip} aria-pressed={provider === p.id} onClick={() => searchStock(term, p.id)}>{p.label}</button>
                  ))}
                </div>
              ) : null}
              {stock.result?.items.length ? (
                <ul className={`${lib.grid} ${lib.gridWide}`}>
                  {stock.result.items.map(photo => (
                    <li key={photo.id} className={lib.item}>
                      <button type="button" className={lib.asset} data-photo="true" disabled={stock.importingId !== null}
                        aria-label={`Adicionar foto ${photo.title}`} onClick={() => void stock.pick(photo)}>
                        <img src={photo.thumbUrl} alt="" loading="lazy" decoding="async" />
                        <span>{stock.importingId === photo.id ? "Salvando foto…" : photo.title}</span>
                      </button>
                      <StockCredit photo={photo} />
                    </li>
                  ))}
                </ul>
              ) : stock.result ? (
                <p className={styles.hint} role="status" style={{ margin: 0 }}>Nenhuma foto encontrada. Tente uma palavra mais geral ou em inglês.</p>
              ) : (
                <button type="button" className={`${styles.button} ${st.stockButton}`} disabled={stock.loading} onClick={() => searchStock(term)}>
                  {stock.loading ? "Buscando fotos…" : `Buscar fotos de “${term.slice(0, 24)}”`}
                </button>
              )}
            </section>
          ) : null}
        </>
      ) : view === "inicio" ? (
        <>
          <div className={st.quickRow}>
            {upload}
            {draw}
            <button type="button" className={st.quick} data-open="favoritos" onClick={() => go("favoritos")}><StarIcon />Favoritos</button>
          </div>
          {recents.length ? (
            <section className={st.group} aria-label="Usados há pouco">
              <h3 className={st.groupTitle}>Usados há pouco</h3>
              <ul className={`${lib.grid} ${st.strip}`}>{recents.map(item => <AddItemTile key={item.key} small item={item} look={look} onPick={pick} />)}</ul>
            </section>
          ) : null}
          {ADD_CATEGORIES.map(category => {
            const own = category.id === "fotos" ? photos.slice(0, 2) : [];
            const sample = category.id === "fotos" ? addSections("fotos").find(s => s.label === "Fotos prontas")!.items.slice(0, 4 - own.length) : addSample(category.id, 4);
            return (
              <section key={category.id} className={st.group} aria-label={category.label}>
                <button type="button" className={st.open} data-open={category.id} onClick={() => go(category.id)}>
                  <span><strong>{category.label}</strong><small>{category.hint}</small></span>
                  <ChevronRightIcon />
                </button>
                <ul className={`${lib.grid} ${st.strip}`}>
                  {own.map(photo => (
                    <li key={photo.url} className={lib.item}>
                      <button type="button" className={st.photo} title={photo.name} aria-label={`Adicionar foto ${photo.name}`} onClick={() => onPhoto(photo.url)}>
                        <img src={photo.url} alt="" loading="lazy" decoding="async" />
                      </button>
                    </li>
                  ))}
                  {sample.map(item => <AddItemTile key={item.key} small item={item} look={look} onPick={pick} />)}
                </ul>
              </section>
            );
          })}
        </>
      ) : view === "favoritos" ? (
        favorites.length ? (
          <ul className={lib.grid} aria-label="Favoritos">
            {favorites.map(item => <AddItemTile key={item.key} item={item} look={look} onPick={pick} favorite onFavorite={() => {
              saved.toggleFavorite(item.fav);
              rootRef.current?.querySelector<HTMLElement>("[data-back]")?.focus({ preventScroll: true });
            }} />)}
          </ul>
        ) : (
          <p className={styles.hint} style={{ margin: 0 }}>Toque na estrela (☆) de qualquer peça para guardar aqui.</p>
        )
      ) : view === "fotos" ? (
        <>
          <div className={st.tabs} role="group" aria-label="De onde vem a foto">
            {([["suas", "Suas fotos"], ["banco", "Banco grátis"], ["molduras", "Molduras"]] as const).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={photoTab === id} onClick={() => setPhotoTab(id)}>{label}</button>
            ))}
          </div>
          {photoTab === "suas" ? (
            <>
              <div className={st.quickRow}>
                {upload}
                <button type="button" className={st.quick} onClick={onCreateImage}><SparkIcon />Criar com IA</button>
              </div>
              {photos.length ? (
                <>
                  {photoGrid(photos.slice(0, photoLimit))}
                  {photos.length > photoLimit ? <button type="button" className={st.more} onClick={() => setPhotoLimit(n => n + MORE)}>Ver mais {Math.min(MORE, photos.length - photoLimit)}</button> : null}
                </>
              ) : (
                <p className={styles.hint} style={{ margin: 0 }}>As fotos que você enviar e as imagens que criar aparecem aqui.</p>
              )}
              <button type="button" className={st.more} onClick={onMedia}>Abrir a biblioteca completa</button>
            </>
          ) : photoTab === "banco" ? (
            <>
              <div className={lib.categories} role="group" aria-label="Ideias de busca">
                {STOCK_IDEAS.map(idea => (
                  <button key={idea} type="button" className={lib.subChip} onClick={() => { setQuery(idea); searchStock(idea); }}>{idea}</button>
                ))}
              </div>
              <AddSections key="banco" sections={addSections("fotos").filter(s => s.label === "Fotos prontas")} {...picker} />
              <p className={lib.source}>Para mais fotos, conecte o Unsplash em <Link href="/admin/chaves">Conexões</Link>.</p>
            </>
          ) : (
            <AddSections key="molduras" sections={addSections("fotos").filter(s => s.label !== "Fotos prontas")} {...picker} />
          )}
        </>
      ) : (
        <>
          {view === "objetos" && onCreateObject ? <div className={st.quickRow}><button type="button" className={st.quick} onClick={onCreateObject}><SparkIcon />Criar objeto com IA</button></div> : null}
          {view === "formas" ? <div className={st.quickRow}>{draw}</div> : null}
          <AddSections key={view} sections={addSections(view)} {...picker} />
          {view === "icones" ? (
            <section className={st.group} aria-label="Emojis">
              <h3 className={st.groupTitle}>Emojis</h3>
              <div className={st.emojis}>
                {emojis.map(emoji => <button key={emoji} type="button" aria-label={`Adicionar ${emoji}`} onClick={() => onEmoji(emoji)}>{emoji}</button>)}
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
