"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CANVAS_SIZE, canvasFromCompiled, paletteById, type CanvasSlide } from "@/lib/social/canvas";
import { compileDocToSlides } from "@/lib/social/compileDoc";
import { familyTemplates, packName } from "@/lib/social/familyPreview";
import type { NicheKit } from "@/lib/social/niches";
import type { StarterTemplate } from "@/lib/social/starterTemplates";
import type { SocialTheme } from "@/lib/social/types";
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon } from "../icons";
import { SlideArt, TemplateThumb } from "./SlideThumb";
import styles from "../admin.module.css";
import q from "./templateQuickView.module.css";

type Props = {
  /** O modelo como está na biblioteca. */
  base: StarterTemplate;
  /** O mesmo modelo já com o nicho, o título e a marca: exatamente o que vira post. */
  template: StarterTemplate;
  theme: SocialTheme;
  niche?: NicheKit | null;
  title?: string;
  busy: boolean;
  error?: string;
  onPick: (base: StarterTemplate) => void;
  onUse: () => void;
  onClose: () => void;
};

const pagesLabel = (n: number) => `${n} ${n === 1 ? "página" : "páginas"}`;
const calm = (): ScrollBehavior => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

/** Uma página do modelo. A arte só é montada quando ela chega perto da área visível, e depois fica. */
function Page({ slide, index, total, template, theme }: { slide: CanvasSlide; index: number; total: number; template: StarterTemplate; theme: SocialTheme }) {
  const box = useRef<HTMLLIElement>(null);
  const [near, setNear] = useState(false);
  const [width, setWidth] = useState(0);
  const aspect = template.aspect || "carousel";
  const { width: W, height: H } = CANVAS_SIZE[aspect];

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      setNear(true);
      io.disconnect();
    }, { root: el.parentElement, rootMargin: "0px 50%" });
    const ro = new ResizeObserver(entries => setWidth(entries[entries.length - 1]!.contentRect.width));
    io.observe(el);
    ro.observe(el);
    return () => {
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  return (
    <li ref={box} className={q.page} aria-label={`Página ${index + 1} de ${total}`}
      style={{ aspectRatio: `${W} / ${H}`, backgroundColor: paletteById(template.paletteId, theme).background }}>
      {near && width ? (
        <div className={q.art} style={{ width: W, height: H, transform: `scale(${width / W})` }} inert>
          <SlideArt slide={slide} index={index} total={total} aspect={aspect} paletteId={template.paletteId} theme={theme} />
        </div>
      ) : null}
    </li>
  );
}

/** As páginas lado a lado, da capa ao fim. Arrasta com o dedo, com as setas da tela ou do teclado. */
function Pages({ template, theme }: { template: StarterTemplate; theme: SocialTheme }) {
  const track = useRef<HTMLUListElement>(null);
  const [shown, setShown] = useState({ first: 1, last: 1 });
  const [ends, setEnds] = useState({ start: true, end: true });
  const slides = useMemo(
    () => canvasFromCompiled(compileDocToSlides(template.blocks), template.aspect || "carousel", template.paletteId, 0, template.family, template.layouts, template.look).slides,
    [template],
  );

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const view = el.getBoundingClientRect();
    const start = el.scrollLeft <= 2;
    const end = el.scrollLeft >= el.scrollWidth - el.clientWidth - 2;
    // Conta como à vista a página com mais da metade dentro da trilha: no computador cabem várias.
    const seen = [...el.children].flatMap((child, i) => {
      const box = child.getBoundingClientRect();
      const inside = Math.min(box.right, view.right) - Math.max(box.left, view.left);
      return inside > box.width / 2 ? [i + 1] : [];
    });
    const first = seen[0] ?? 1;
    const last = seen[seen.length - 1] ?? first;
    setShown(prev => (prev.first === first && prev.last === last ? prev : { first, last }));
    setEnds(prev => (prev.start === start && prev.end === end ? prev : { start, end }));
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  function step(by: 1 | -1) {
    const el = track.current;
    const [first, second] = el ? [...el.children] : [];
    if (!el || !first || !second) return;
    el.scrollBy({ left: by * (second.getBoundingClientRect().left - first.getBoundingClientRect().left), behavior: calm() });
  }

  return (
    <div className={q.stage} role="group" aria-label="Páginas do modelo">
      <ul ref={track} className={q.track} data-story={template.aspect === "story" || undefined} tabIndex={0} onScroll={measure}
        onKeyDown={event => {
          if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
          event.preventDefault();
          step(event.key === "ArrowRight" ? 1 : -1);
        }}>
        {slides.map((slide, i) => <Page key={slide.id} slide={slide} index={i} total={slides.length} template={template} theme={theme} />)}
      </ul>
      {slides.length > 1 ? (
        <div className={q.pager}>
          <button type="button" className={`${styles.button} ${styles.iconButton} ${q.round}`} aria-label="Página anterior" disabled={ends.start} onClick={() => step(-1)}><ChevronLeftIcon /></button>
          <span className={q.position}>{shown.first === shown.last ? `Página ${shown.first}` : `Páginas ${shown.first} a ${shown.last}`} de {slides.length}</span>
          <button type="button" className={`${styles.button} ${styles.iconButton} ${q.round}`} aria-label="Próxima página" disabled={ends.end} onClick={() => step(1)}><ChevronRightIcon /></button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Visualização rápida: o post inteiro antes de virar rascunho, com os outros modelos do mesmo pacote
 * à mão para trocar sem fechar. Nada é criado até a pessoa escolher usar.
 */
export default function TemplateQuickView({ base, template, theme, niche, title, busy, error, onPick, onUse, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const family = base.family;
  const others = useMemo(() => (family ? familyTemplates(family).filter(t => t.format === base.format) : []), [family, base.format]);

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
  }, []);

  function pick(next: StarterTemplate) {
    if (next.id === base.id) return;
    onPick(next);
    body.current?.scrollTo({ top: 0, behavior: calm() });
  }

  return (
    <dialog ref={dialog} className={`${styles.dialog} ${q.dialog}`} aria-labelledby="quick-view-title"
      onCancel={event => { if (busy) event.preventDefault(); }}
      onClose={onClose}
      onClick={event => { if (event.target === event.currentTarget && !busy) dialog.current?.close(); }}>
      <div className={q.box}>
        <header className={q.head}>
          <div className={q.heading} aria-live="polite">
            <h2 id="quick-view-title">{base.name}</h2>
            <p>{family ? `${packName(family)} · ` : ""}{pagesLabel(template.blocks.length)}</p>
          </div>
          <button type="button" className={`${styles.button} ${styles.ghost} ${styles.iconButton} ${q.round}`} aria-label="Fechar" disabled={busy} onClick={() => dialog.current?.close()}><CloseIcon /></button>
        </header>

        <div ref={body} className={q.body}>
          <Pages key={base.id} template={template} theme={theme} />
          {others.length > 1 ? (
            <section className={q.others} aria-labelledby="quick-view-others">
              <h3 id="quick-view-others">Outros do mesmo pacote</h3>
              <ul className={q.strip}>
                {others.map(t => (
                  <li key={t.id}>
                    <button type="button" className={q.other} aria-label={`Ver o modelo ${t.name}`} aria-current={t.id === base.id || undefined} disabled={busy} onClick={() => pick(t)}>
                      <span className={q.otherArt}><TemplateThumb template={t} theme={theme} niche={niche} title={title} /></span>
                      <span className={q.otherName}>{t.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <footer className={q.foot}>
          {error ? <p className={styles.error} role="alert">{error}</p> : null}
          <button type="button" className={`${styles.button} ${q.action}`} disabled={busy} onClick={() => dialog.current?.close()}>Voltar</button>
          <button type="button" className={`${styles.button} ${styles.primary} ${q.action}`} disabled={busy} onClick={onUse}>Usar este modelo</button>
        </footer>
      </div>
    </dialog>
  );
}
