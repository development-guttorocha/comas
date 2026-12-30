"use client";
/* eslint-disable @next/next/no-img-element -- dynamic user-uploaded/remote media on published pages. */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { plainSiteText, type SitePage } from "@/lib/site/model";
import type {
  SiteContactBlock,
  SiteContentBlock,
  SiteGalleryBlock,
  SiteHeroBlock,
  SiteMediaRef,
  SiteOffersBlock,
  SiteProjectItem,
} from "@/lib/site/schema";
import { isSafeGoogleMapsUrl } from "@/lib/site/schema";
import { contrastRatio, readableOn } from "@/lib/site/theme";
import { isSampleEmailValue, validateSiteEmail } from "@/lib/site/publishReadiness";
import { visibleSiteDescription } from "@/lib/site/previewCopy";
import { buildOfferWhatsAppMessage, resolvePilotCtaLabel, resolveSiteCtaHref } from "@/lib/site/whatsapp";
import { useScrollFrameTask, useSitePortfolio } from "./SitePortfolioRuntime";
import { MarkedSiteText, externalLinkProps, instagramProfileUrl, mediaImgProps } from "./shared";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const EASE = "cubic-bezier(.16,.85,.25,1)";

const DEFAULT_STAGE_BACKGROUNDS = ["#FAF8EF", "#FFB6DA", "#EDFA70", "#F8EFDC"] as const;

function renderProjectVisual(project: SiteProjectItem, className = "") {
  if (project.image?.url) {
    const fitClass = project.imageFit === "cover" ? "object-cover" : "object-contain";
    return (
      <img
        {...mediaImgProps(project.image)}
        alt={project.image.decorative ? "" : project.image.alt || project.title}
        className={`${fitClass} ${className}`}
        draggable={false}
      />
    );
  }
  return (
    <div
      className={`grid h-full w-full place-items-center p-5 text-center ${className}`}
      style={{
        backgroundColor: project.accentBg || "var(--sp-soft, #e6e2fc)",
        color: "#181622",
      }}
    >
      <div className="grid gap-1">
        {project.category ? (
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] opacity-75">
            {project.category}
          </span>
        ) : null}
        <strong className="text-[22px] leading-tight font-black tracking-[-0.03em]">
          {project.title || "Projeto"}
        </strong>
      </div>
    </div>
  );
}

function LogoMark() {
  return (
    <svg viewBox="-50 -50 100 100" aria-hidden="true" className="pdc-logo">
      {Array.from({ length: 9 }, (_, i) => (
        <ellipse
          key={i}
          rx="8"
          ry="49"
          transform={`rotate(${i * 20})`}
          fill="currentColor"
        />
      ))}
    </svg>
  );
}

/** Determine the active fan slots: max 3 active posters around `currentIndex`. */
function fanOffset(index: number, current: number, total: number): number | null {
  if (total === 1) return index === 0 ? 0 : null;
  if (total === 2) {
    if (index === current) return 0;
    return current === 0 ? 1 : -1;
  }
  const diff = (index - current + total) % total;
  if (diff === 0) return 0;
  if (diff === 1) return 1;
  if (diff === total - 1) return -1;
  return null;
}

export function PortfolioHeroFan({
  block,
  brand,
  navItems = [],
  homeHref = "/",
  effectiveWhatsApp,
  fallbackEmail,
  pilotContactChannel,
  isPilot = false,
  isEditorPreview,
}: {
  block: SiteHeroBlock;
  brand: string;
  navItems?: ReadonlyArray<{ label: string; href: string }>;
  homeHref?: string;
  effectiveWhatsApp: string;
  fallbackEmail?: string;
  pilotContactChannel?: "whatsapp" | "email" | "none";
  isPilot?: boolean;
  isEditorPreview: boolean;
}) {
  const { projects, currentIndex, selectProject, openProject, effectiveMotion, thumbnail } = useSitePortfolio();
  const stageRef = useRef<HTMLDivElement>(null);
  const paperRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const viewBtnRef = useRef<HTMLButtonElement>(null);
  const dragRef = useRef<{
    el: HTMLButtonElement;
    x0: number;
    t0: number;
    swipe: boolean;
    pointerId: number;
  } | null>(null);
  const suppressClickUntilRef = useRef(0);

  const count = projects.length;
  const activeProject = count > 0 ? projects[currentIndex % count] : undefined;
  const displayName = (block.props.title || brand || (isPilot ? "" : "Estúdio")).trim();
  const plainDisplayName = plainSiteText(displayName);
  const nameLen = Math.max(4, plainDisplayName.length);

  const coverBg = activeProject?.accentBg || "var(--sp-bg)";
  const coverInk = activeProject?.accentBg ? readableOn(activeProject.accentBg, "#181622", "#FFFFFF") : "var(--sp-ink)";

  const primaryCta = block.props.primaryCta;
  const primaryHref = primaryCta.label.trim()
    ? resolveSiteCtaHref({
        href: primaryCta.href,
        whatsappMessage: primaryCta.whatsappMessage,
        defaultMessage: "Olá! Vim pelo site e gostaria de falar sobre um projeto.",
        effectiveWhatsApp,
        fallbackEmail,
        pilotContactChannel,
      })
    : null;
  const primaryLabel = isPilot
    ? resolvePilotCtaLabel(primaryCta.label, primaryHref, pilotContactChannel)
    : primaryCta.label;

  const navLinks = navItems.slice(0, 3);
  const isExpressive = effectiveMotion === "expressive" && !thumbnail && !isEditorPreview;

  useEffect(() => {
    if (!isExpressive && stageRef.current) {
      stageRef.current.style.removeProperty("--rx");
      stageRef.current.style.removeProperty("--ry");
    }
  }, [isExpressive]);

  useEffect(() => {
    if (thumbnail || isEditorPreview || count <= 1 || typeof window === "undefined") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (document.querySelector("dialog[open]")) return;
      if (
        e.target instanceof HTMLElement &&
        e.target.closest("input, textarea, select, [contenteditable='true']")
      ) {
        return;
      }
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect || rect.bottom <= 0 || rect.top >= window.innerHeight) return;
      e.preventDefault();
      selectProject(currentIndex + (e.key === "ArrowRight" ? 1 : -1));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [thumbnail, isEditorPreview, count, currentIndex, selectProject]);

  const clearDragStyles = (el: HTMLButtonElement) => {
    el.removeAttribute("data-dragging");
    el.style.translate = "";
    el.style.rotate = "";
  };

  const onStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (thumbnail || isEditorPreview || count <= 1 || e.button !== 0) return;
    const btn = (e.target instanceof Element ? e.target.closest<HTMLButtonElement>(".pdc-paper") : null);
    if (!btn) return;
    if (dragRef.current) clearDragStyles(dragRef.current.el);
    try {
      btn.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic */
    }
    dragRef.current = {
      el: btn,
      x0: e.clientX,
      t0: e.timeStamp,
      swipe: false,
      pointerId: e.pointerId,
    };
  };

  const onStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const stage = stageRef.current;
    if (drag) {
      const dx = e.clientX - drag.x0;
      if (Math.abs(dx) > 7) drag.swipe = true;
      if (isExpressive && drag.swipe) {
        drag.el.setAttribute("data-dragging", "true");
        drag.el.style.translate = `${dx}px -10px`;
        drag.el.style.rotate = `${dx * 0.055}deg`;
      }
      return;
    }
    if (isExpressive && stage && e.pointerType === "mouse") {
      const r = stage.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        stage.style.setProperty("--rx", `${(0.5 - (e.clientY - r.top) / r.height) * 15}deg`);
        stage.style.setProperty("--ry", `${(e.clientX / r.width - 0.5) * 21}deg`);
      }
    }
  };

  const onStagePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.x0;
    const v = dx / Math.max(20, e.timeStamp - drag.t0);
    const wasSwipe = drag.swipe;
    const el = drag.el;
    clearDragStyles(el);
    dragRef.current = null;
    if (wasSwipe) {
      suppressClickUntilRef.current = Date.now() + 260;
      if (Math.abs(dx + v * 130) > 42) {
        selectProject(currentIndex + (dx > 0 ? -1 : 1));
        if (isExpressive && typeof el.animate === "function") {
          el.animate(
            [
              { translate: `${dx}px -10px` },
              { translate: `${Math.sign(dx) * -16}px 3px`, offset: 0.68 },
              { translate: "0px 0px" },
            ],
            { duration: 600, easing: EASE },
          );
        }
      }
    }
  };

  const onStagePointerCancel = () => {
    if (dragRef.current) {
      clearDragStyles(dragRef.current.el);
      dragRef.current = null;
    }
  };

  const onStagePointerLeave = () => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.style.removeProperty("--rx");
    stage.style.removeProperty("--ry");
  };

  const totalLabel = String(count).padStart(2, "0");
  const currentLabel = String(currentIndex + 1).padStart(2, "0");
  const coverFallbackFocus = () =>
    stageRef.current?.querySelector<HTMLButtonElement>('.pdc-paper[data-active="true"]') ??
    stageRef.current?.querySelector<HTMLButtonElement>(".pdc-paper") ??
    viewBtnRef.current;

  return (
    <section
      className="pdc-cover"
      style={
        {
          "--pdc-cover-bg": coverBg,
          "--pdc-cover-ink": coverInk,
        } as CSSProperties
      }
    >
      <header className="pdc-header">
        <a href={homeHref} className="pdc-mark">
          <LogoMark />
          <span>
            {isPilot ? (
              <>
                {brand}
                {block.props.subtitle ? (
                  <>
                    {brand ? <br /> : null}
                    {block.props.subtitle}
                  </>
                ) : null}
              </>
            ) : (
              <>
                {block.props.eyebrow ? (
                  <>
                    {block.props.eyebrow}
                    {block.props.subtitle ? <br /> : null}
                  </>
                ) : null}
                {block.props.subtitle || (!block.props.eyebrow ? brand : "")}
              </>
            )}
          </span>
        </a>
        <nav className="pdc-nav" aria-label="Navegação principal">
          {navLinks.map((item, idx) => (
            <a
              key={`${item.href}-${item.label}`}
              href={item.href}
              {...externalLinkProps(item.href)}
              className={idx < navLinks.length - 1 ? "pdc-wide" : undefined}
            >
              {item.label}
            </a>
          ))}
          {primaryHref ? (
            <a href={primaryHref} {...externalLinkProps(primaryHref)} className="pdc-pill">
              {primaryLabel}
            </a>
          ) : isEditorPreview && primaryCta.label.trim() ? (
            <span className="pdc-pill opacity-70">
              {primaryLabel} · {isPilot ? "contato pendente" : "falta WhatsApp"}
            </span>
          ) : null}
        </nav>
      </header>

      <h1
        className="pdc-cover-title"
        style={{ "--name-len": nameLen } as CSSProperties}
      >
        <MarkedSiteText text={displayName} />
      </h1>

      {block.props.credential ? (
        <p className="m-0 pt-2 text-center text-[15px] font-semibold opacity-80">{block.props.credential}</p>
      ) : null}

      {count === 0 ? (
        <div className="px-[5cqi] py-10 text-center">
          {isEditorPreview ? (
            <p className="mx-auto max-w-[34rem] rounded-2xl border border-dashed border-current/40 p-6 text-[16px]">
              Adicione seus projetos no painel ao lado para montar o leque da capa e a exposição.
            </p>
          ) : null}
        </div>
      ) : (
        <>
          <div
            ref={stageRef}
            className="pdc-stage"
            role="group"
            aria-label="Projetos selecionados"
            data-single={count === 1 ? "true" : undefined}
            onPointerDown={onStagePointerDown}
            onPointerMove={onStagePointerMove}
            onPointerUp={onStagePointerUp}
            onPointerCancel={onStagePointerCancel}
            onPointerLeave={onStagePointerLeave}
          >
            {projects.map((proj, idx) => {
              const p = fanOffset(idx, currentIndex, count);
              if (p === null) return null;
              const abs = Math.abs(p);
              return (
                <button
                  key={proj.id}
                  ref={el => {
                    paperRefs.current[idx] = el;
                  }}
                  type="button"
                  className="pdc-paper"
                  data-active={p === 0 ? "true" : undefined}
                  style={
                    {
                      "--p": p,
                      "--a": abs,
                    } as CSSProperties
                  }
                  aria-label={`${p === 0 ? "Abrir" : "Selecionar"} ${proj.title || `projeto ${idx + 1}`}`}
                  onClick={e => {
                    if (Date.now() < suppressClickUntilRef.current) return;
                    if (idx === currentIndex) {
                      openProject(idx, paperRefs.current[idx], {
                        triggerEl: e.currentTarget,
                        fallbackFocus: coverFallbackFocus,
                      });
                    } else {
                      selectProject(idx);
                    }
                  }}
                >
                  <span className="pdc-paper-inner">{renderProjectVisual(proj)}</span>
                </button>
              );
            })}
          </div>

          <div className="pdc-controls">
            <div className="pdc-label" aria-live="polite">
              {activeProject ? (
                <>
                  <strong>{activeProject.title}</strong>
                  {(activeProject.category || activeProject.year) ? (
                    <small>
                      {[activeProject.category, activeProject.year].filter(Boolean).join(" · ")}
                    </small>
                  ) : null}
                </>
              ) : null}
            </div>

            {count > 1 ? (
              <div className="pdc-arrows">
                <button
                  type="button"
                  className="pdc-arrow-btn"
                  aria-label="Anterior"
                  onClick={() => selectProject(currentIndex - 1)}
                >
                  ←
                </button>
                <span>
                  {currentLabel} / {totalLabel}
                </span>
                <button
                  type="button"
                  className="pdc-arrow-btn"
                  aria-label="Próximo"
                  onClick={() => selectProject(currentIndex + 1)}
                >
                  →
                </button>
              </div>
            ) : null}

            <button
              ref={viewBtnRef}
              type="button"
              className="pdc-pill"
              onClick={e =>
                openProject(currentIndex, paperRefs.current[currentIndex], {
                  triggerEl: e.currentTarget,
                  fallbackFocus: coverFallbackFocus,
                })
              }
            >
              Ver projeto ↗
            </button>
          </div>

          {count > 3 ? (
            <nav aria-label="Índice de projetos" className="pdc-index">
              {projects.map((proj, idx) => (
                <button
                  key={proj.id}
                  type="button"
                  className="pdc-index-btn"
                  aria-current={idx === currentIndex ? "true" : undefined}
                  onClick={() => selectProject(idx)}
                >
                  {String(idx + 1).padStart(2, "0")} · {proj.title}
                </button>
              ))}
            </nav>
          ) : null}
        </>
      )}
    </section>
  );
}

const SCENE_COLORS = [
  { bg: "#272331", text: "#E6E2FC" },
  { bg: "#80364B", text: "#FFD6E8" },
  { bg: "#133E3B", text: "#D6F9DA" },
] as const;

export function PortfolioExhibition({
  block,
  isEditorPreview,
}: {
  block: SiteGalleryBlock;
  isEditorPreview: boolean;
}) {
  const { projects, openProject, effectiveMotion, thumbnail } = useSitePortfolio();
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const meterRef = useRef<HTMLDivElement>(null);
  const progressTextRef = useRef<HTMLSpanElement>(null);
  const sceneRefs = useRef<Array<HTMLElement | null>>([]);
  const sceneBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const wordRefs = useRef<Array<HTMLElement | null>>([]);
  const mockRefs = useRef<Array<HTMLDivElement | null>>([]);
  const discRefs = useRef<Array<HTMLDivElement | null>>([]);

  const count = projects.length;
  const stickyActive = effectiveMotion === "expressive" && !isEditorPreview && !thumbnail && count > 1;
  const railHeightSvh = Math.max(220, count * 105 + 5);

  useEffect(() => {
    if (stickyActive) return;
    if (trackRef.current) trackRef.current.style.transform = "";
    if (meterRef.current) meterRef.current.style.transform = "";
    wordRefs.current.forEach(w => {
      if (w) w.style.transform = "";
    });
    mockRefs.current.forEach(m => {
      if (m) m.style.transform = "";
    });
    discRefs.current.forEach(d => {
      if (d) d.style.transform = "";
    });
  }, [stickyActive]);

  useScrollFrameTask(
    sectionRef,
    () => {
      const sec = sectionRef.current;
      const pin = pinRef.current;
      if (!sec || !pin || count <= 1) return { p: 0, secTop: 0 };
      const secRect = sec.getBoundingClientRect();
      const pinH = pin.offsetHeight;
      const span = Math.max(1, sec.offsetHeight - pinH);
      const raw = clamp01(-secRect.top / span);
      return { p: raw * (count - 1), secTop: secRect.top };
    },
    rawData => {
      if (!stickyActive || count <= 1) return;
      const { p, secTop } = rawData as { p: number; secTop: number };
      const k = Math.min(count - 1, Math.round(p));
      if (trackRef.current) {
        trackRef.current.style.transform = `translate3d(${-100 * p}%, 0, 0)`;
      }
      if (meterRef.current) {
        meterRef.current.style.transform = `scaleX(${(p + 1) / count})`;
      }
      if (progressTextRef.current) {
        progressTextRef.current.textContent = `${String(k + 1).padStart(2, "0")} / ${String(count).padStart(2, "0")}`;
      }
      for (let i = 0; i < count; i++) {
        const d = p - i;
        const word = wordRefs.current[i];
        const mock = mockRefs.current[i];
        const disc = discRefs.current[i];
        if (word) word.style.transform = `translateX(${d * 45}vw)`;
        if (mock) mock.style.transform = `rotate(${-d * 24}deg) scale(${1 - 0.26 * Math.abs(d)})`;
        if (disc) disc.style.transform = `rotate(${p * 240 + secTop * -0.09}deg)`;
      }
    },
    stickyActive,
  );

  if (count === 0) {
    if (!isEditorPreview) return null;
    return (
      <section className="pdc-exhibition p-8 text-center">
        <p className="mx-auto max-w-[34rem] rounded-2xl border border-dashed border-white/35 p-6 text-[16px]">
          Exposição vazia. Adicione projetos no painel para exibir as peças aqui.
        </p>
      </section>
    );
  }

  const jumpToProject = (idx: number) => {
    const sec = sectionRef.current;
    const pin = pinRef.current;
    if (!sec) return;
    if (stickyActive && pin && count > 1) {
      const span = Math.max(0, sec.offsetHeight - pin.offsetHeight);
      const secTop = sec.getBoundingClientRect().top + window.scrollY;
      const top = secTop + (idx * span) / (count - 1);
      window.scrollTo({ top, behavior: "instant" as ScrollBehavior });
      return;
    }
    sceneRefs.current[idx]?.scrollIntoView({ behavior: "instant" as ScrollBehavior, block: "center" });
  };

  const titleLabel = block.props.title.trim() || block.props.eyebrow.trim() || "Projetos selecionados";
  const totalLabel = String(count).padStart(2, "0");

  return (
    <section
      ref={sectionRef}
      className="pdc-exhibition"
      data-sticky={stickyActive ? "true" : "false"}
      data-has-jump={count > 3 ? "true" : undefined}
      style={{ "--pdc-rail-height": `${railHeightSvh}svh` } as CSSProperties}
    >
      <div ref={pinRef} className="pdc-pin">
        <div className="pdc-cap">
          <span>{titleLabel}</span>
          {stickyActive ? (
            <span ref={progressTextRef} className="pdc-progress-counter">
              01 / {totalLabel}
            </span>
          ) : null}
        </div>

        <div ref={trackRef} className="pdc-track">
          {projects.map((proj, idx) => {
            const fallbackPalette = SCENE_COLORS[idx % SCENE_COLORS.length]!;
            const bg = proj.sceneBg || fallbackPalette.bg;
            const candidateFg = proj.sceneText || fallbackPalette.text;
            const fg = contrastRatio(bg, candidateFg) >= 4.5 ? candidateFg : readableOn(bg, "#FFFFFF", "#181622");
            const presentation = proj.presentation || "image";
            return (
              <article
                key={proj.id}
                ref={el => {
                  sceneRefs.current[idx] = el;
                }}
                className="pdc-scene"
                style={{ backgroundColor: bg, color: fg }}
              >
                <b
                  ref={el => {
                    wordRefs.current[idx] = el;
                  }}
                  aria-hidden="true"
                  className="pdc-scene-word"
                >
                  {proj.title}
                </b>

                <div
                  ref={el => {
                    mockRefs.current[idx] = el;
                  }}
                  className="pdc-mock"
                >
                  {presentation === "disc" ? (
                    <>
                      <div
                        ref={el => {
                          discRefs.current[idx] = el;
                        }}
                        className="pdc-disc"
                      />
                      <div className="pdc-sleeve">{renderProjectVisual(proj)}</div>
                    </>
                  ) : presentation === "book" ? (
                    <div className="pdc-book">{renderProjectVisual(proj)}</div>
                  ) : presentation === "posters" ? (
                    <div className="pdc-flags">
                      {[0, 1, 2].map(copy => (
                        <div key={copy} className="pdc-flags-item">
                          {renderProjectVisual(proj)}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="pdc-plain-frame">{renderProjectVisual(proj)}</div>
                  )}
                </div>

                <button
                  ref={el => {
                    sceneBtnRefs.current[idx] = el;
                  }}
                  type="button"
                  className="pdc-pill pdc-scene-btn"
                  onClick={e =>
                    openProject(idx, mockRefs.current[idx], {
                      triggerEl: e.currentTarget,
                      fallbackFocus: () => sceneBtnRefs.current[idx] ?? sceneBtnRefs.current.find(Boolean) ?? null,
                    })
                  }
                  onFocus={e => {
                    if (stickyActive && e.currentTarget.matches(":focus-visible") && sectionRef.current && pinRef.current && count > 1) {
                      const sec = sectionRef.current;
                      const pin = pinRef.current;
                      const secTop = sec.getBoundingClientRect().top + window.scrollY;
                      const top = secTop + (idx * (sec.offsetHeight - pin.offsetHeight)) / (count - 1);
                      window.scrollTo({ top, behavior: "instant" as ScrollBehavior });
                    }
                  }}
                >
                  Ver {proj.title || `projeto ${idx + 1}`} ↗
                </button>
              </article>
            );
          })}
        </div>

        {count > 3 ? (
          <nav aria-label="Ir para projeto na exposição" className="pdc-rail-jump">
            {projects.map((proj, idx) => (
              <button
                key={proj.id}
                type="button"
                className="pdc-index-btn"
                onClick={() => jumpToProject(idx)}
              >
                {String(idx + 1).padStart(2, "0")} · {proj.title}
              </button>
            ))}
          </nav>
        ) : null}

        {stickyActive ? <div ref={meterRef} className="pdc-meter" /> : null}
      </div>
    </section>
  );
}

type ManifestoToken =
  | { kind: "word"; text: string; italic: boolean }
  | { kind: "space"; text: string }
  | { kind: "photo" };

function parseManifestoTokens(body: string, hasImage: boolean): ManifestoToken[] {
  const tokens: ManifestoToken[] = [];
  const hasExplicitPhoto = hasImage && body.includes("[foto]");
  const segments = body.split(/(\[foto\]|_[^_]+_)/g).filter(Boolean);
  let wordCount = 0;
  let insertedAutoPhoto = false;

  for (const seg of segments) {
    if (seg === "[foto]") {
      if (hasImage) tokens.push({ kind: "photo" });
      continue;
    }
    const italic = /^_[^_]+_$/.test(seg);
    const content = italic ? seg.slice(1, -1) : seg;
    for (const part of content.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        tokens.push({ kind: "space", text: part });
      } else {
        tokens.push({ kind: "word", text: part, italic });
        wordCount += 1;
        if (hasImage && !hasExplicitPhoto && !insertedAutoPhoto && wordCount === 3) {
          tokens.push({ kind: "space", text: " " }, { kind: "photo" });
          insertedAutoPhoto = true;
        }
      }
    }
  }
  if (hasImage && !hasExplicitPhoto && !insertedAutoPhoto) {
    tokens.push({ kind: "space", text: " " }, { kind: "photo" });
  }
  return tokens;
}

export function PortfolioManifesto({ block }: { block: SiteContentBlock }) {
  const { effectiveMotion, thumbnail, isEditorPreview } = useSitePortfolio();
  const sectionRef = useRef<HTMLElement>(null);
  const stampRef = useRef<HTMLButtonElement>(null);
  const [stampGlyph, setStampGlyph] = useState<"✳" | "✿">("✳");

  const tokens = useMemo(
    () => parseManifestoTokens(block.props.body || block.props.title, Boolean(block.props.image?.url)),
    [block.props.body, block.props.title, block.props.image?.url],
  );

  const revealTargetsCount = useMemo(
    () => tokens.filter(t => t.kind !== "space").length,
    [tokens],
  );

  const scrollActive = effectiveMotion === "expressive" && !thumbnail && !isEditorPreview;

  useEffect(() => {
    if (scrollActive) return;
    sectionRef.current?.querySelectorAll<HTMLElement>(".pdc-manifesto-word").forEach(el => {
      el.style.opacity = "";
    });
    if (stampRef.current) stampRef.current.style.rotate = "";
  }, [scrollActive]);

  useScrollFrameTask(
    sectionRef,
    () => {
      const el = sectionRef.current;
      if (!el || typeof window === "undefined") return 1;
      const rect = el.getBoundingClientRect();
      return clamp01((window.innerHeight * 0.88 - rect.top) / Math.max(1, rect.height + window.innerHeight * 0.22));
    },
    rawQ => {
      if (!scrollActive) return;
      const q = rawQ as number;
      if (stampRef.current) {
        stampRef.current.style.rotate = `${q * 215}deg`;
      }
      const total = Math.max(1, revealTargetsCount);
      const nodes = sectionRef.current?.querySelectorAll<HTMLElement>(".pdc-manifesto-word") ?? [];
      nodes.forEach((el, idx) => {
        // Minimum opacity 0.58 keeps white (6.69:1) and pink #FFB6DA (4.52:1) WCAG AA compliant on #16151B.
        const t = clamp01(q * (total + 2) - idx);
        el.style.opacity = (0.58 + 0.42 * t).toFixed(3);
      });
    },
    scrollActive,
  );

  const onStampClick = () => {
    const btn = stampRef.current;
    if (!btn) return;
    if (effectiveMotion !== "off" && typeof btn.animate === "function") {
      btn.animate(
        [
          { transform: "rotate(0deg)" },
          { transform: "rotate(230deg) scale(1.35)" },
          { transform: "rotate(360deg)" },
        ],
        { duration: 720, easing: EASE },
      );
    } else {
      setStampGlyph(curr => (curr === "✳" ? "✿" : "✳"));
    }
  };

  return (
    <section ref={sectionRef} className="pdc-manifesto">
      <div className="pdc-cap">
        <span>{block.props.eyebrow || "Sobre"}</span>
        <button
          ref={stampRef}
          type="button"
          className="pdc-stamp"
          aria-label="Girar adesivo"
          onClick={onStampClick}
        >
          {stampGlyph}
        </button>
      </div>

      <p className="pdc-manifesto-text">
        {tokens.map((tok, idx) => {
          if (tok.kind === "space") return tok.text;
          if (tok.kind === "photo" && block.props.image?.url) {
            return (
              <img
                key={`img-${idx}`}
                {...mediaImgProps(block.props.image)}
                alt={block.props.image.decorative ? "" : block.props.image.alt || "Retrato"}
                className="pdc-inline-photo pdc-manifesto-word"
              />
            );
          }
          if (tok.kind === "word") {
            return tok.italic ? (
              <em key={`w-${idx}`} className="pdc-manifesto-word">
                {tok.text}
              </em>
            ) : (
              <span key={`w-${idx}`} className="pdc-manifesto-word">
                {tok.text}
              </span>
            );
          }
          return null;
        })}
      </p>

      {block.props.badges?.length ? (
        <ul aria-label="Destaques" className="m-0 flex list-none flex-wrap gap-3 p-0 pt-2">
          {block.props.badges.map((b, i) => (
            <li
              key={`${b}-${i}`}
              className="rounded-full border border-current/35 px-4 py-1.5 text-[14px] font-semibold"
            >
              {b}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export function PortfolioServices({
  block,
  brand,
  effectiveWhatsApp,
  fallbackEmail,
  pilotContactChannel,
  isPilot = false,
  isEditorPreview,
}: {
  block: SiteOffersBlock;
  brand: string;
  effectiveWhatsApp: string;
  fallbackEmail?: string;
  pilotContactChannel?: "whatsapp" | "email" | "none";
  isPilot?: boolean;
  isEditorPreview: boolean;
}) {
  const { effectiveMotion, thumbnail } = useSitePortfolio();
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>({});
  const [hoveredImage, setHoveredImage] = useState<SiteMediaRef | null>(null);
  const flyRef = useRef<HTMLDivElement>(null);
  const detailRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const canFloat = effectiveMotion === "expressive" && !thumbnail && !isEditorPreview;

  const toggleItem = (id: string, img?: SiteMediaRef) => {
    setExpandedMap(prev => {
      const nextOpen = !prev[id];
      if (flyRef.current) flyRef.current.style.opacity = "0";
      if (nextOpen && effectiveMotion !== "off") {
        requestAnimationFrame(() => {
          const detail = detailRefs.current[id];
          if (detail && typeof detail.animate === "function") {
            detail.animate(
              [
                { opacity: 0, transform: "translateY(-10px)" },
                { opacity: 1, transform: "translateY(0)" },
              ],
              { duration: 350 },
            );
          }
        });
      }
      if (!img) setHoveredImage(null);
      return { ...prev, [id]: nextOpen };
    });
  };

  const onRowPointerMove = (e: ReactPointerEvent<HTMLButtonElement>, isOpen: boolean, img?: SiteMediaRef) => {
    if (!canFloat || isOpen || e.pointerType !== "mouse" || !img?.url || !flyRef.current) return;
    const fly = flyRef.current;
    const maxX = typeof window !== "undefined" ? window.innerWidth * 0.77 : 900;
    const tx = Math.min(maxX, e.clientX + 24);
    const ty = e.clientY - (fly.offsetHeight || 160) / 2;
    const rot = Math.max(-15, Math.min(15, e.movementX + 7));
    fly.style.opacity = "1";
    fly.style.transform = `translate(${tx}px, ${ty}px) rotate(${rot}deg)`;
  };

  return (
    <section className="pdc-services">
      <div className="pdc-cap">
        <span>{block.props.title || "Serviços"}</span>
        {block.props.subtitle ? <span>{block.props.subtitle}</span> : null}
      </div>

      <div className="pdc-rows">
        {block.props.items.map((item, idx) => {
          const isOpen = Boolean(expandedMap[item.id]);
          const panelId = `pdc-srv-${block.id}-${item.id}`;
          const itemImg = item.image?.url ? item.image : undefined;
          const ctaHref = item.ctaLabel?.trim()
            ? resolveSiteCtaHref({
                href: item.ctaHref,
                whatsappMessage: item.whatsappMessage,
                defaultMessage: buildOfferWhatsAppMessage(item.title, brand),
                effectiveWhatsApp,
                fallbackEmail,
                pilotContactChannel,
              })
            : null;
          const ctaLabel = isPilot
            ? resolvePilotCtaLabel(item.ctaLabel || "Saber mais", ctaHref, pilotContactChannel)
            : item.ctaLabel || "Saber mais";

          return (
            <div key={item.id}>
              <button
                type="button"
                className="pdc-row"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggleItem(item.id, itemImg)}
                onPointerEnter={() => {
                  if (canFloat && !isOpen && itemImg?.url) {
                    setHoveredImage(itemImg);
                  } else {
                    if (flyRef.current) flyRef.current.style.opacity = "0";
                    setHoveredImage(null);
                  }
                }}
                onPointerMove={e => onRowPointerMove(e, isOpen, itemImg)}
                onPointerLeave={() => {
                  if (flyRef.current) flyRef.current.style.opacity = "0";
                }}
              >
                <small>{String(idx + 1).padStart(2, "0")}</small>
                <span>
                  <MarkedSiteText text={item.title} />
                </span>
                <i className="pdc-row-sign" aria-hidden="true">
                  {isOpen ? "−" : "+"}
                </i>
              </button>

              <div
                id={panelId}
                ref={el => {
                  detailRefs.current[item.id] = el;
                }}
                hidden={!isOpen}
                className="pdc-detail"
              >
                {itemImg?.url ? (
                  <div className="pdc-detail-img">
                    <img
                      {...mediaImgProps(itemImg)}
                      alt={itemImg.decorative ? "" : itemImg.alt || item.title}
                      className="object-cover"
                    />
                  </div>
                ) : null}
                <div className="grid gap-3">
                  {visibleSiteDescription(item.description) ? <p className="m-0">{visibleSiteDescription(item.description)}</p> : null}
                  {item.price ? <p className="m-0 text-[18px] font-bold">{item.price}</p> : null}
                  {item.tags?.length ? (
                    <div className="flex flex-wrap gap-2 text-[14px]">
                      {item.tags.map((t, ti) => (
                        <span key={ti} className="rounded-full border border-current/35 px-3 py-0.5">
                          {t}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {ctaHref ? (
                    <a href={ctaHref} {...externalLinkProps(ctaHref)} className="pdc-pill w-fit text-[15px]">
                      {ctaLabel}
                    </a>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {canFloat ? (
        <div ref={flyRef} className="pdc-fly" aria-hidden="true">
          {hoveredImage?.url ? (
            <img src={hoveredImage.url} alt="" className="object-cover" />
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

export function PortfolioProcessStack({ block }: { block: SiteContentBlock }) {
  const { projects, effectiveMotion, thumbnail, isEditorPreview } = useSitePortfolio();
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const sheetRefs = useRef<Array<HTMLElement | null>>([]);
  const stepTextRef = useRef<HTMLSpanElement>(null);
  const [overflowForcedVertical, setOverflowForcedVertical] = useState(false);

  const steps = useMemo(() => block.props.steps ?? [], [block.props.steps]);
  const bodyText = block.props.body.trim();
  const titleText = block.props.title.trim();
  const eyebrowText = block.props.eyebrow.trim();
  const linkedProject = block.props.projectId
    ? projects.find(p => p.id === block.props.projectId)
    : undefined;

  const headingTitle =
    titleText ||
    (linkedProject?.title ? `Bastidores de ${linkedProject.title}` : eyebrowText || "Processo");

  const sheets = useMemo(() => {
    const items: Array<{
      id: string;
      eyebrow?: string;
      title: string;
      description?: string;
      image?: SiteMediaRef;
      isBodyIntro?: boolean;
    }> = [];
    if (bodyText) {
      items.push({
        id: "__body__",
        eyebrow: eyebrowText || (steps.length > 0 ? "Resumo" : undefined),
        title: titleText || headingTitle,
        description: bodyText,
        isBodyIntro: true,
      });
    }
    for (const step of steps) {
      items.push({
        id: step.id,
        eyebrow: step.tag,
        title: step.title,
        description: step.description,
        image: step.image,
      });
    }
    return items;
  }, [bodyText, eyebrowText, titleText, headingTitle, steps]);

  const count = sheets.length;
  const capTitle =
    steps.length === 0 && bodyText && titleText
      ? eyebrowText || (linkedProject?.title ? `Bastidores de ${linkedProject.title}` : "Processo")
      : headingTitle;

  // Detect small height or overflowing copy inside any sheet and safely fall back to vertical flow without clipping.
  useEffect(() => {
    if (effectiveMotion !== "expressive" || thumbnail || isEditorPreview || count <= 1) {
      setOverflowForcedVertical(false);
      return;
    }
    const checkOverflow = () => {
      if (typeof window === "undefined") return;
      if (window.innerHeight < 560) {
        setOverflowForcedVertical(true);
        return;
      }
      const containerW = sectionRef.current?.clientWidth || window.innerWidth;
      const isNarrow = containerW <= 850;
      const stackW = stackRef.current?.clientWidth || (isNarrow ? containerW * 0.86 : Math.min(containerW * 0.8, 1120));
      const budgetH = isNarrow
        ? window.innerHeight * 0.67
        : Math.min(window.innerHeight * 0.64, containerW * 0.58);
      const padY = isNarrow ? stackW * 0.14 : stackW * 0.1;
      const anyOverflow = sheetRefs.current.some(el => {
        if (!el) return false;
        const textEl = el.children[0] as HTMLElement | undefined;
        const imgEl = el.children[1] as HTMLElement | undefined;
        const textH = textEl?.scrollHeight ?? 0;
        const imgH = imgEl ? Math.min(imgEl.offsetHeight || imgEl.scrollHeight || 0, window.innerHeight * 0.46) : 0;
        const neededH = isNarrow
          ? textH + (imgEl ? window.innerHeight * 0.3 + 14 : 0) + padY
          : Math.max(textH, imgH) + padY;
        return neededH > budgetH - 4;
      });
      setOverflowForcedVertical(anyOverflow);
    };
    checkOverflow();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(checkOverflow);
    if (sectionRef.current) ro.observe(sectionRef.current);
    window.addEventListener("resize", checkOverflow);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", checkOverflow);
    };
  }, [effectiveMotion, thumbnail, isEditorPreview, count, sheets]);

  const stickyActive =
    effectiveMotion === "expressive" && !thumbnail && !isEditorPreview && !overflowForcedVertical && count > 1;
  const processHeightSvh = Math.max(240, count * 85 + 10);

  useEffect(() => {
    if (stickyActive) return;
    sheetRefs.current.forEach(el => {
      if (!el) return;
      el.style.transform = "";
      el.style.visibility = "";
    });
  }, [stickyActive]);

  useScrollFrameTask(
    sectionRef,
    () => {
      const sec = sectionRef.current;
      const pin = pinRef.current;
      if (!sec || !pin || count <= 1) return 0;
      const span = Math.max(1, sec.offsetHeight - pin.offsetHeight);
      const raw = clamp01(-sec.getBoundingClientRect().top / span);
      return raw * (count - 0.82);
    },
    rawJ => {
      if (!stickyActive || count <= 1) return;
      const j = rawJ as number;
      if (stepTextRef.current) {
        const cur = Math.min(count, Math.floor(j + 0.33) + 1);
        stepTextRef.current.textContent = `${String(cur).padStart(2, "0")} / ${String(count).padStart(2, "0")}`;
      }
      for (let i = 0; i < count; i++) {
        const el = sheetRefs.current[i];
        if (!el) continue;
        const isLast = i === count - 1;
        const t = isLast ? 0 : clamp01((j - i - 0.12) / 0.83);
        const d = Math.max(0, i - j);
        el.style.transform = `translate(${(-125 * t).toFixed(2)}%, ${(-62 * t).toFixed(2)}%) rotate(${((i % 2 ? -1 : 1) * d * 1.9 - 34 * t).toFixed(2)}deg)`;
        el.style.visibility = t === 1 ? "hidden" : "visible";
      }
    },
    stickyActive,
  );

  if (count === 0) {
    if (!isEditorPreview) return null;
    return (
      <section className="pdc-process p-8 text-center">
        <p className="mx-auto max-w-[34rem] rounded-2xl border border-dashed border-current/40 p-6 text-[16px]">
          Adicione etapas do processo no painel ao lado.
        </p>
      </section>
    );
  }
  const totalLabel = String(count).padStart(2, "0");

  return (
    <section
      ref={sectionRef}
      className="pdc-process"
      data-sticky={stickyActive ? "true" : "false"}
      style={{ "--pdc-process-height": `${processHeightSvh}svh` } as CSSProperties}
    >
      <div ref={pinRef} className="pdc-pin">
        <div className="pdc-cap">
          <span>{capTitle}</span>
          {stickyActive ? (
            <span ref={stepTextRef} className="pdc-step-counter">
              01 / {totalLabel}
            </span>
          ) : null}
        </div>

        <div ref={stackRef} className="pdc-stack">
          {sheets.map((sheet, i) => {
            const bg = DEFAULT_STAGE_BACKGROUNDS[i % DEFAULT_STAGE_BACKGROUNDS.length]!;
            const showCounter = !(count === 1 && sheet.isBodyIntro);
            return (
              <article
                key={sheet.id}
                ref={el => {
                  sheetRefs.current[i] = el;
                }}
                className="pdc-sheet"
                style={{
                  backgroundColor: bg,
                  zIndex: count - i,
                  ...(!sheet.image?.url ? { gridTemplateColumns: "1fr" } : {}),
                }}
              >
                <div>
                  {showCounter ? (
                    <span className="font-mono text-[14px]">
                      {String(i + 1).padStart(2, "0")} / {totalLabel}
                    </span>
                  ) : sheet.eyebrow ? (
                    <span className="font-mono text-[14px]">{sheet.eyebrow}</span>
                  ) : null}
                  <h3>{sheet.title}</h3>
                  {sheet.description ? (
                    <p
                      className="whitespace-pre-line"
                      style={sheet.isBodyIntro ? { maxWidth: "56ch" } : undefined}
                    >
                      {sheet.description}
                    </p>
                  ) : null}
                </div>
                {sheet.image?.url ? (
                  <div className="pdc-sheet-img">
                    <img
                      {...mediaImgProps(sheet.image)}
                      alt={sheet.image.decorative ? "" : sheet.image.alt || sheet.title}
                      className="object-cover"
                    />
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function PortfolioContactPoster({
  block,
  brand,
  handle,
  contact,
  footerNote,
  effectiveWhatsApp,
  fallbackEmail,
  pilotContactChannel,
  isPilot = false,
  isEditorPreview,
  asFooter = false,
}: {
  block: SiteContactBlock;
  brand: string;
  handle: string;
  contact?: SitePage["contact"];
  footerNote?: string;
  effectiveWhatsApp: string;
  fallbackEmail?: string;
  pilotContactChannel?: "whatsapp" | "email" | "none";
  isPilot?: boolean;
  isEditorPreview: boolean;
  asFooter?: boolean;
}) {
  const { effectiveMotion, thumbnail } = useSitePortfolio();
  const rootRef = useRef<HTMLElement>(null);
  const glyphRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const magnetBtnRef = useRef<HTMLAnchorElement>(null);

  const plainTitle = plainSiteText(block.props.title || "Vamos criar?");
  const words = useMemo(() => plainTitle.split(/\s+/).filter(Boolean), [plainTitle]);
  const isExpressive = effectiveMotion === "expressive" && !thumbnail && !isEditorPreview;

  useEffect(() => {
    if (isExpressive) return;
    glyphRefs.current.forEach(g => {
      if (!g) return;
      g.style.translate = "";
      g.style.rotate = "";
      g.style.transform = "";
    });
    if (rootRef.current) {
      rootRef.current.style.setProperty("--lift", "0px");
      rootRef.current.style.setProperty("--angle", "0deg");
    }
  }, [isExpressive]);

  useScrollFrameTask(
    rootRef,
    () => {
      const el = rootRef.current;
      if (!el || typeof window === "undefined") return 1;
      return clamp01((window.innerHeight - el.getBoundingClientRect().top) / Math.max(1, el.offsetHeight));
    },
    rawF => {
      if (!isExpressive || !rootRef.current) return;
      const f = rawF as number;
      rootRef.current.style.setProperty("--lift", `${(35 * (1 - f)).toFixed(1)}px`);
      rootRef.current.style.setProperty("--angle", `${(f * 180).toFixed(1)}deg`);
      glyphRefs.current.forEach((g, i) => {
        if (!g) return;
        const t = clamp01((f - 0.2 - i * 0.026) * 2.3);
        g.style.translate = `0 ${((1 - t) * 70).toFixed(1)}%`;
        g.style.rotate = `${((1 - t) * 24).toFixed(1)}deg`;
      });
    },
    isExpressive,
  );

  const primaryCta = block.props.cta;
  const emailCheck = validateSiteEmail(contact?.email);
  const validContactEmail = emailCheck.valid ? emailCheck.normalized : "";
  const fallbackMail = isPilot
    ? pilotContactChannel === "email" && validContactEmail
      ? `mailto:${validContactEmail}`
      : null
    : contact?.email?.trim()
      ? `mailto:${contact.email.trim()}`
      : null;
  const ctaHref = primaryCta?.label?.trim()
    ? resolveSiteCtaHref({
        href: primaryCta.href,
        whatsappMessage: primaryCta.whatsappMessage,
        defaultMessage: "Olá! Vim pelo site e gostaria de conversar sobre um projeto.",
        effectiveWhatsApp,
        fallbackEmail,
        pilotContactChannel,
      }) || fallbackMail
    : fallbackMail;
  const rawCtaLabel =
    primaryCta?.label?.trim() || (isPilot ? validContactEmail : contact?.email?.trim() || "");
  const ctaLabel = isPilot
    ? resolvePilotCtaLabel(rawCtaLabel, ctaHref, pilotContactChannel)
    : rawCtaLabel;

  const safeMapUrl = isSafeGoogleMapsUrl(block.props.mapUrl) ? block.props.mapUrl!.trim() : "";

  let charCursor = 0;

  const content = (
    <>
      <div className="pdc-cap pdc-poster-top">
        <span>{block.props.eyebrow || block.props.description || "Tem um projeto em mente?"}</span>
        {!thumbnail ? (
          <a href="#inicio" className="min-h-11 inline-flex items-center">
            Voltar ao topo ↑
          </a>
        ) : null}
      </div>

      <h2 className="pdc-poster-title" aria-label={plainTitle}>
        {words.map((word, wIdx) => (
          <span key={`${word}-${wIdx}`} aria-hidden="true">
            {wIdx > 0 ? " " : null}
            <span className="inline-block">
              {[...word].map((ch, cIdx) => {
                const idx = charCursor++;
                return (
                  <span
                    key={`${wIdx}-${cIdx}`}
                    ref={el => {
                      glyphRefs.current[idx] = el;
                    }}
                    className="pdc-poster-glyph"
                    onPointerEnter={e => {
                      if (isExpressive) e.currentTarget.style.transform = "scaleY(1.4) rotate(-7deg)";
                    }}
                    onPointerLeave={e => {
                      e.currentTarget.style.transform = "";
                    }}
                  >
                    {ch}
                  </span>
                );
              })}
            </span>
          </span>
        ))}
      </h2>

      <div className="pdc-magnet-wrap">
        {ctaHref && ctaLabel ? (
          <div
            className="pdc-magnet"
            onPointerMove={e => {
              if (!isExpressive || e.pointerType !== "mouse" || !magnetBtnRef.current) return;
              const r = e.currentTarget.getBoundingClientRect();
              const ox = (e.clientX - r.left - r.width / 2) * 0.19;
              const oy = (e.clientY - r.top - r.height / 2) * 0.4;
              magnetBtnRef.current.style.transform = `translate(${ox.toFixed(1)}px, ${oy.toFixed(1)}px)`;
            }}
            onPointerLeave={() => {
              if (magnetBtnRef.current) magnetBtnRef.current.style.transform = "";
            }}
          >
            <a
              ref={magnetBtnRef}
              href={ctaHref}
              {...externalLinkProps(ctaHref)}
              className="pdc-pill pdc-magnet-pill"
            >
              {ctaLabel} ↗
            </a>
          </div>
        ) : isEditorPreview && ctaLabel ? (
          <span className="pdc-pill pdc-magnet-pill opacity-75">
            {ctaLabel} · {isPilot ? "contato pendente" : "falta WhatsApp"}
          </span>
        ) : null}
      </div>

      {!thumbnail ? (
        <div className="pdc-poster-foot">
          <span>{footerNote || brand}</span>
          <div className="flex flex-wrap items-center gap-4">
            {block.props.hours ? <span>{block.props.hours}</span> : null}
            {block.props.address ? <span>{block.props.address}</span> : null}
            {safeMapUrl ? (
              <a href={safeMapUrl} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                Abrir no Google Maps
              </a>
            ) : null}
            {handle ? (
              <a href={instagramProfileUrl(handle)} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                Instagram {handle}
              </a>
            ) : null}
            {contact?.email?.trim() &&
            (!isPilot || (pilotContactChannel !== "none" && validContactEmail && !isSampleEmailValue(validContactEmail))) ? (
              <a href={`mailto:${isPilot ? validContactEmail : contact.email.trim()}`} className="underline underline-offset-4">
                {isPilot ? validContactEmail : contact.email.trim()}
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );

  if (asFooter) {
    return (
      <footer ref={rootRef} data-site-section="contact" className="pdc-poster">
        {content}
      </footer>
    );
  }

  return (
    <section ref={rootRef} className="pdc-poster">
      {content}
    </section>
  );
}
