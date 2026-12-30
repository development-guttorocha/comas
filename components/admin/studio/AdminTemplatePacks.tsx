"use client";

import { useRouter } from "next/navigation";
import { memo, startTransition, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { templateForBrand } from "@/lib/social/brandLook";
import type { StyleFamily } from "@/lib/social/canvas";
import { PACK_FAMILIES, PACK_INFO, packName, templateWithTitle } from "@/lib/social/familyPreview";
import { bestTemplates, rankPacks, rankTemplates } from "@/lib/social/nicheRanking";
import { templateForNiche, type NicheKit } from "@/lib/social/niches";
import { postFromTemplate } from "@/lib/social/postFromTemplate";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import type { StarterTemplate, TemplateFormatKind } from "@/lib/social/starterTemplates";
import type { SocialTheme } from "@/lib/social/types";
import AdminShell from "../AdminShell";
import { BrandSwitch } from "../brand/BrandSwitch";
import BusyOverlay from "../BusyOverlay";
import { api, Toast, useToast } from "../client";
import NichePicker from "./NichePicker";
import { TemplateThumb } from "./SlideThumb";
import TemplateQuickView from "./TemplateQuickView";
import { useGrowingList } from "./useGrowingList";
import { useNiche } from "./useNiche";
import styles from "../admin.module.css";
import m from "./templatePacks.module.css";

const FORMATS: Array<{ id: TemplateFormatKind; label: string }> = [
  { id: "carousel", label: "Carrossel 4:5" },
  { id: "single", label: "Post único" },
  { id: "story", label: "Story 9:16" },
];

const ROW = 5;
/** Quantos pacotes montar na abertura e a cada bloco rolado. */
const PACK_INITIAL = 3;
const PACK_STEP = 3;
/** Pausa curta ao digitar o título antes de redesenhar as prévias visíveis. */
const TITLE_DEBOUNCE_MS = 220;
/** Duas linhas cheias no computador. */
const BEST: Record<TemplateFormatKind, number> = { carousel: 10, single: 10, story: 12 };

const PACK_HASH = "#pacote-";
const onHash = (fn: () => void) => {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
};
/** O pacote pedido no endereço (`#pacote-cena`, dos atalhos de Meus posts). */
const readPackHash = () => (window.location.hash.startsWith(PACK_HASH) ? window.location.hash.slice(PACK_HASH.length) : "");
const dropPackHash = () => {
  if (readPackHash()) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
};

/** O botão que abre os outros pacotes some: o foco segue para o título deles. */
const focusOnMount = (el: HTMLElement | null) => el?.focus({ preventScroll: true });

type ResultsProps = {
  format: TemplateFormatKind;
  theme: SocialTheme;
  niche: NicheKit | null;
  title?: string;
  wait: boolean;
  disabled: boolean;
  onView: (template: StarterTemplate) => void;
};

const Cards = memo(function Cards({ id, templates, withPack = false, format, theme, niche, title, wait, disabled, onView }: ResultsProps & { id?: string; templates: StarterTemplate[]; withPack?: boolean }) {
  return (
    <ul id={id} className={m.grid} data-story={format === "story" || undefined}>
      {templates.map(template => (
        <li key={template.id}>
          <button type="button" className={m.card} aria-label={`Ver o modelo ${template.name}`} aria-haspopup="dialog" onClick={() => onView(template)} disabled={disabled}>
            <span className={m.art}><TemplateThumb template={template} theme={theme} title={title} niche={niche} wait={wait} /></span>
            <span className={m.cardName}>{withPack ? packName(template.family) : template.name}</span>
            <span className={m.cardMeta}>{template.blocks.length} {template.blocks.length === 1 ? "página" : "páginas"}</span>
          </button>
        </li>
      ))}
    </ul>
  );
});

const Pack = memo(function Pack({ family, ...props }: ResultsProps & { family: StyleFamily }) {
  const [expanded, setExpanded] = useState(false);
  const list = useMemo(() => rankTemplates(family, props.format, props.niche), [family, props.format, props.niche]);
  if (!list.length) return null;
  return (
    <section id={`pacote-${family}`} className={m.pack} aria-labelledby={`pack-${family}`}>
      <div className={m.packInfo}>
        <h2 id={`pack-${family}`} className={m.packName}>{packName(family)}</h2>
        <p>{PACK_INFO[family]?.blurb}</p>
        <span className={m.count}>{list.length} {list.length === 1 ? "modelo" : "modelos"} neste formato</span>
        {list.length > ROW ? (
          <button type="button" className={`${styles.button} ${styles.small}`} aria-expanded={expanded} aria-controls={`pack-grid-${family}`} onClick={() => setExpanded(!expanded)}>
            {expanded ? "Mostrar menos" : `Ver os ${list.length}`}
          </button>
        ) : null}
      </div>
      <Cards {...props} id={`pack-grid-${family}`} templates={expanded ? list : list.slice(0, ROW)} />
    </section>
  );
});

/**
 * A lista de modelos de um nicho: os melhores primeiro, depois os pacotes que combinam e, a pedido, os demais.
 * Quem usa troca a `key` com o nicho e o formato: a lista recomeça do zero, sem capa do nicho anterior na tela.
 */
const PackResults = memo(function PackResults(props: ResultsProps) {
  const { niche, format } = props;
  const wanted = useSyncExternalStore(onHash, readPackHash, () => "");
  const [all, setAll] = useState(false);
  const { best, others } = useMemo(() => rankPacks(niche), [niche]);
  const picks = useMemo(() => bestTemplates(niche, format, BEST[format]), [niche, format]);
  const wantedInBest = wanted ? best.indexOf(wanted as StyleFamily) : -1;
  const wantedInOthers = wanted ? others.indexOf(wanted as StyleFamily) : -1;
  const showOthers = all || !best.length || wantedInOthers >= 0;

  const { count: bestCount, ref: bestRef } = useGrowingList(best.length, {
    initial: PACK_INITIAL,
    step: PACK_STEP,
    rootMargin: "1200px",
    minCount: wantedInBest >= 0 ? wantedInBest + 1 : 0,
  });
  const { count: othersCount, ref: othersRef } = useGrowingList(showOthers ? others.length : 0, {
    initial: PACK_INITIAL,
    step: PACK_STEP,
    rootMargin: "1200px",
    minCount: wantedInOthers >= 0 ? wantedInOthers + 1 : 0,
  });

  useEffect(() => {
    if (wanted) document.getElementById(`pacote-${wanted}`)?.scrollIntoView({ block: "start" });
  }, [wanted]);

  return (
    <>
      {picks.length ? (
        <section className={m.best} aria-labelledby="melhores">
          <div className={m.sectionHead}>
            <h2 id="melhores">Melhores para {niche!.label}</h2>
            <p>Um de cada estilo que combina com o tema, já com textos e imagens dele.</p>
          </div>
          <Cards {...props} templates={picks} withPack />
        </section>
      ) : null}
      {best.length ? (
        <div className={m.sectionHead}>
          <h2>Pacotes que combinam</h2>
          <p>Do mais ao menos indicado para {niche!.label}.</p>
        </div>
      ) : null}
      {best.slice(0, bestCount).map(family => <Pack key={family} family={family} {...props} />)}
      {bestCount < best.length ? <div ref={bestRef} aria-hidden /> : null}
      {best.length && showOthers ? <div className={m.sectionHead}><h2 ref={all ? focusOnMount : undefined} tabIndex={-1}>Outros estilos</h2></div> : null}
      {showOthers ? (
        <>
          {others.slice(0, othersCount).map(family => <Pack key={family} family={family} {...props} />)}
          {othersCount < others.length ? <div ref={othersRef} aria-hidden /> : null}
        </>
      ) : (
        <button type="button" className={`${styles.button} ${m.more}`} onClick={() => setAll(true)}>Ver outros {others.length} pacotes</button>
      )}
    </>
  );
});

/**
 * Modelos: os melhores para o nicho escolhido e, abaixo, um pacote por linha (tipografia, cores e jeito de tratar a foto próprios),
 * e todas as prévias com o título que a pessoa escrever no topo, para comparar estilos
 * com o próprio assunto em vez de com textos de exemplo. Tocar numa capa abre a visualização rápida
 * com todas as páginas; o post só é criado quando a pessoa escolhe usar o modelo.
 */
export default function AdminTemplatePacks() {
  const router = useRouter();
  const [theme, setTheme] = useState<SocialTheme>(DEFAULT_SOCIAL_THEME);
  const [themeLoaded, setThemeLoaded] = useState(false);
  const [brandReady, setBrandReady] = useState(false);
  const [format, setFormat] = useState<TemplateFormatKind>("carousel");
  const [title, setTitle] = useState("");
  const [viewing, setViewing] = useState<StarterTemplate | null>(null);
  const [busy, setBusy] = useState("");
  const { toast, show, clear } = useToast();
  const niche = useNiche(theme.handle, theme.niche);
  const [previewTitle, setPreviewTitle] = useState("");
  useEffect(() => {
    const trimmed = title.trim();
    if (trimmed === previewTitle) return;
    const timer = window.setTimeout(() => {
      startTransition(() => setPreviewTitle(trimmed));
    }, TITLE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [title, previewTitle]);
  const view = useCallback((template: StarterTemplate) => { clear(); setViewing(template); }, [clear]);
  /** Trocar de nicho é uma busca nova: o pacote que veio no endereço deixa de valer. */
  const picker = { ...niche, choose: (id: string) => { dropPackHash(); niche.choose(id); }, add: (kit: NicheKit) => { dropPackHash(); niche.add(kit); } };

  useEffect(() => {
    api<{ theme?: SocialTheme }>("/api/social/posts?view=theme")
      .then(data => { if (data.theme) { setTheme(data.theme); setBrandReady(data.theme.useInPosts === true); } })
      .catch(() => {})
      .finally(() => setThemeLoaded(true));
  }, []);

  /** O modelo aberto, com o nicho, o título e a marca: a visualização mostra o mesmo que vira post. */
  const ready = useMemo(
    () => viewing && templateForBrand(templateWithTitle(templateForNiche(viewing, niche.kit), title), theme),
    [viewing, niche.kit, title, theme],
  );

  async function use(template: StarterTemplate) {
    clear();
    setBusy(`Preparando ${template.name.toLowerCase()}…`);
    try {
      const post = postFromTemplate(template, title);
      const res = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post }),
      });
      if (!res.ok) throw new Error("Não foi possível criar o post a partir do modelo.");
      router.push(`/admin/estudio/${encodeURIComponent(post.id)}`);
    } catch (err) {
      show(err);
      setBusy("");
    }
  }

  return (
    <AdminShell crumbs={[{ label: "Modelos" }]}>
      <div className={styles.sheet}>
        <div className={`${styles.page} ${m.page}`} data-wide>
          <header className={m.header}>
            <div className={m.intro}>
              <h1 className={styles.title}>Modelos</h1>
              <p>{PACK_FAMILIES.length} pacotes, cada um com a sua tipografia e o seu jeito de tratar a foto. Escolha o seu nicho para ver primeiro o que funciona melhor nele.</p>
            </div>
            <div className={m.segmented} role="radiogroup" aria-label="Formato">
              {FORMATS.map(f => (
                <button key={f.id} type="button" role="radio" aria-checked={format === f.id} onClick={() => setFormat(f.id)}>{f.label}</button>
              ))}
            </div>
          </header>

          <NichePicker niche={picker} onError={show} />
          <BrandSwitch theme={theme} ready={brandReady} onChange={setTheme} />

          <label className={m.titleField}>
            <span>Seu título</span>
            <input value={title} onChange={event => setTitle(event.target.value)} placeholder={`Ex.: ${niche.kit?.covers[0]?.[0] ?? "Uma troca que deixa sua frase mais clara"}`} />
          </label>

          <PackResults key={`${niche.id}-${format}`} format={format} theme={theme} niche={niche.kit} title={previewTitle || undefined}
            wait={!themeLoaded} disabled={Boolean(busy)} onView={view} />
        </div>
      </div>
      {viewing && ready ? (
        <TemplateQuickView
          base={viewing}
          template={ready}
          theme={theme}
          niche={niche.kit}
          title={title.trim() || undefined}
          busy={Boolean(busy)}
          error={toast?.tone === "bad" ? toast.text : undefined}
          onPick={next => { clear(); setViewing(next); }}
          onUse={() => void use(ready)}
          onClose={() => setViewing(null)}
        />
      ) : null}
      <BusyOverlay label={busy} />
      <Toast toast={toast} onClose={clear} />
    </AdminShell>
  );
}
