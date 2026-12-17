"use client";
/* eslint-disable @next/next/no-img-element -- dynamic user-uploaded/remote media on published pages. */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { SiteMotionLevel, SiteProjectItem } from "@/lib/site/schema";
import { readableOn } from "@/lib/site/theme";
import { mediaImgProps } from "./shared";

export type ScrollFrameTask = {
  element: HTMLElement;
  read: () => unknown;
  write: (data: unknown) => void;
};

export type OpenProjectOptions = {
  triggerEl?: HTMLElement | null;
  fallbackFocus?: () => HTMLElement | null;
};

type SitePortfolioContextValue = {
  projects: ReadonlyArray<SiteProjectItem>;
  currentIndex: number;
  selectProject: (index: number) => void;
  openProject: (index: number, originEl?: HTMLElement | null, options?: OpenProjectOptions) => void;
  effectiveMotion: SiteMotionLevel;
  configuredMotion: SiteMotionLevel;
  isEditorPreview: boolean;
  thumbnail: boolean;
  registerScrollTask: (task: ScrollFrameTask) => () => void;
};

const SitePortfolioContext = createContext<SitePortfolioContextValue | null>(null);

const EASE = "cubic-bezier(.16,.85,.25,1)";

export function useSitePortfolio(): SitePortfolioContextValue {
  const ctx = useContext(SitePortfolioContext);
  if (!ctx) {
    throw new Error("useSitePortfolio must be used inside SitePortfolioProvider");
  }
  return ctx;
}

export function useScrollFrameTask(
  elementRef: React.RefObject<HTMLElement | null>,
  read: () => unknown,
  write: (data: unknown) => void,
  enabled: boolean,
) {
  const ctx = useContext(SitePortfolioContext);
  const readRef = useRef(read);
  const writeRef = useRef(write);

  useEffect(() => {
    readRef.current = read;
    writeRef.current = write;
  });

  useEffect(() => {
    if (!ctx || !enabled) return;
    const element = elementRef.current;
    if (!element) return;
    return ctx.registerScrollTask({
      element,
      read: () => readRef.current(),
      write: data => writeRef.current(data),
    });
  }, [ctx, elementRef, enabled]);
}

function ProjectVisual({ project }: { project: SiteProjectItem }) {
  if (project.image?.url) {
    const fitClass = project.imageFit === "cover" ? "object-cover" : "object-contain";
    return (
      <img
        {...mediaImgProps(project.image)}
        alt={project.image.decorative ? "" : project.image.alt || project.title}
        className={fitClass}
      />
    );
  }
  return (
    <div
      className="grid h-full w-full place-items-center p-8 text-center"
      style={{
        backgroundColor: project.accentBg || "var(--sp-soft, #e6e2fc)",
        color: "#181622",
      }}
    >
      <div className="grid gap-2">
        {project.category ? (
          <span className="text-[13px] font-semibold uppercase tracking-[0.08em] opacity-75">
            {project.category}
          </span>
        ) : null}
        <strong className="text-[36px] leading-none font-black tracking-[-0.04em]">
          {project.title || "Projeto"}
        </strong>
      </div>
    </div>
  );
}

function SiteProjectDialog({
  projects,
  openIndex,
  effectiveMotion,
  originRect,
  onClose,
  onSelectIndex,
}: {
  projects: ReadonlyArray<SiteProjectItem>;
  openIndex: number | null;
  effectiveMotion: SiteMotionLevel;
  originRect: DOMRect | null;
  onClose: () => void;
  onSelectIndex: (index: number) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const visualRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const prevOpenIndexRef = useRef<number | null>(null);

  const project = openIndex !== null ? projects[openIndex] : undefined;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (openIndex !== null && project) {
      const fresh = !dialog.open;
      if (fresh) {
        try {
          dialog.showModal();
        } catch {
          dialog.setAttribute("open", "");
        }
      }
      dialog.scrollTop = 0;
      closeBtnRef.current?.focus();

      if (effectiveMotion !== "off" && typeof dialog.animate === "function") {
        if (fresh) {
          dialog.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
        }
        const visual = visualRef.current;
        if (visual && typeof visual.animate === "function") {
          if (fresh && effectiveMotion === "expressive" && originRect && originRect.width > 0) {
            const targetRect = visual.getBoundingClientRect();
            if (targetRect.width > 0) {
              const dx = originRect.left - targetRect.left;
              const dy = originRect.top - targetRect.top;
              const s = originRect.width / targetRect.width;
              visual.animate(
                [
                  { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0.75 },
                  { transform: "none", opacity: 1 },
                ],
                { duration: 650, easing: EASE },
              );
            }
          } else {
            visual.animate(
              [
                { transform: "translateX(8%)", opacity: 0.75 },
                { transform: "none", opacity: 1 },
              ],
              { duration: effectiveMotion === "expressive" ? 650 : 350, easing: EASE },
            );
          }
        }
      }
      prevOpenIndexRef.current = openIndex;
    } else if (dialog.open) {
      dialog.close();
      prevOpenIndexRef.current = null;
    }
  }, [openIndex, project, effectiveMotion, originRect]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onDialogClose = () => {
      onClose();
    };
    dialog.addEventListener("close", onDialogClose);
    return () => dialog.removeEventListener("close", onDialogClose);
  }, [onClose]);

  useEffect(() => {
    if (openIndex === null || projects.length <= 1) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        onSelectIndex((openIndex - 1 + projects.length) % projects.length);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        onSelectIndex((openIndex + 1) % projects.length);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openIndex, projects.length, onSelectIndex]);

  const bg = project?.accentBg || "#FAF9F2";
  const fg = readableOn(bg, "#181622", "#FFFFFF");
  const totalLabel = String(projects.length).padStart(2, "0");
  const currentLabel = openIndex !== null ? String(openIndex + 1).padStart(2, "0") : "01";

  return (
    <dialog
      ref={dialogRef}
      className="pdc-dialog"
      aria-labelledby="pdc-dialog-title"
      style={{ backgroundColor: bg, color: fg }}
      onClick={event => {
        if (event.target === dialogRef.current) {
          onClose();
        }
      }}
    >
      <button
        ref={closeBtnRef}
        type="button"
        className="pdc-dialog-close"
        aria-label="Fechar"
        onClick={onClose}
      >
        ×
      </button>
      {project ? (
        <div className="pdc-dialog-case">
          <div ref={visualRef} className="pdc-dialog-visual">
            <ProjectVisual project={project} />
          </div>
          <div className="pdc-dialog-info">
            <small>
              Projeto {currentLabel} / {totalLabel}
            </small>
            <h2 id="pdc-dialog-title">{project.title}</h2>
            {(project.category || project.year) ? (
              <div className="pdc-dialog-meta">
                <span>{project.category || ""}</span>
                <span>{project.year || ""}</span>
              </div>
            ) : null}
            {project.description ? <p>{project.description}</p> : null}
            {projects.length > 1 && openIndex !== null ? (
              <button
                type="button"
                className="pdc-pill mt-4"
                onClick={() => onSelectIndex((openIndex + 1) % projects.length)}
              >
                Próximo projeto →
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </dialog>
  );
}

export function SitePortfolioProvider({
  projects = [],
  configuredMotion = "expressive",
  isEditorPreview = false,
  thumbnail = false,
  children,
}: {
  projects?: ReadonlyArray<SiteProjectItem>;
  configuredMotion?: SiteMotionLevel;
  isEditorPreview?: boolean;
  thumbnail?: boolean;
  children: ReactNode;
}) {
  const [prefersReduced, setPrefersReduced] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [originRect, setOriginRect] = useState<DOMRect | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const returnFocusFallbackRef = useRef<(() => HTMLElement | null) | null>(null);
  const returnScrollYRef = useRef<number | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReduced(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setPrefersReduced(event.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const effectiveMotion: SiteMotionLevel = thumbnail
    ? "off"
    : prefersReduced
      ? "off"
      : configuredMotion;

  const safeCurrentIndex = projects.length > 0 ? ((currentIndex % projects.length) + projects.length) % projects.length : 0;

  const selectProject = useCallback(
    (index: number) => {
      if (projects.length === 0) return;
      setCurrentIndex(((index % projects.length) + projects.length) % projects.length);
    },
    [projects.length],
  );

  const openProject = useCallback(
    (index: number, originEl?: HTMLElement | null, options?: OpenProjectOptions) => {
      if (thumbnail || isEditorPreview || projects.length === 0) return;
      const normalized = ((index % projects.length) + projects.length) % projects.length;
      const activeEl =
        typeof document !== "undefined" &&
        document.activeElement instanceof HTMLElement &&
        document.activeElement !== document.body
          ? document.activeElement
          : null;
      returnFocusRef.current = options?.triggerEl ?? activeEl ?? originEl ?? null;
      returnFocusFallbackRef.current = options?.fallbackFocus ?? null;
      returnScrollYRef.current = typeof window !== "undefined" ? window.scrollY : null;
      wasOpenRef.current = true;
      setOriginRect(originEl ? originEl.getBoundingClientRect() : null);
      setCurrentIndex(normalized);
      setOpenIndex(normalized);
    },
    [thumbnail, isEditorPreview, projects.length],
  );

  const closeProject = useCallback(() => {
    setOpenIndex(null);
  }, []);

  useEffect(() => {
    if (openIndex !== null) {
      wasOpenRef.current = true;
      return;
    }
    if (!wasOpenRef.current) return;
    wasOpenRef.current = false;

    const target = returnFocusRef.current;
    const fallback = returnFocusFallbackRef.current;
    const savedY = returnScrollYRef.current;
    returnFocusRef.current = null;
    returnFocusFallbackRef.current = null;
    returnScrollYRef.current = null;

    if (typeof window === "undefined") return;
    const rafId = window.requestAnimationFrame(() => {
      if (savedY !== null) {
        window.scrollTo({ top: savedY, behavior: "instant" as ScrollBehavior });
      }
      const isFocusable = (el: HTMLElement | null | undefined): el is HTMLElement =>
        Boolean(el && el.isConnected && el !== document.body && !el.hasAttribute("disabled"));
      const candidates: Array<HTMLElement | null | undefined> = [
        target,
        fallback?.(),
        typeof document !== "undefined"
          ? document.querySelector<HTMLElement>('.pdc-paper[data-active="true"], .pdc-controls .pdc-pill, .pdc-scene-btn')
          : null,
      ];
      const focusTarget = candidates.find(isFocusable);
      focusTarget?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [openIndex]);

  // Centralized single-rAF scheduler with read/write phase separation and IntersectionObserver visibility tracking.
  const tasksRef = useRef<Set<ScrollFrameTask>>(new Set());
  const visibleMapRef = useRef<WeakMap<Element, boolean>>(new WeakMap());
  const rafRef = useRef<number | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);

  const runBatch = useCallback(() => {
    rafRef.current = null;
    const vh = typeof window !== "undefined" ? window.innerHeight : 900;
    const active: ScrollFrameTask[] = [];
    for (const task of tasksRef.current) {
      const rect = task.element.getBoundingClientRect();
      const nearViewport = rect.bottom >= -200 && rect.top <= vh + 200;
      const wasVisible = visibleMapRef.current.get(task.element) === true;
      visibleMapRef.current.set(task.element, nearViewport);
      if (nearViewport || wasVisible) {
        active.push(task);
      }
    }
    if (active.length === 0) return;
    // Phase 1: all DOM measurements together.
    const measurements = active.map(task => task.read());
    // Phase 2: all DOM style writes together.
    active.forEach((task, i) => task.write(measurements[i]));
  }, []);

  const scheduleBatch = useCallback(() => {
    if (rafRef.current !== null || typeof window === "undefined") return;
    rafRef.current = window.requestAnimationFrame(runBatch);
  }, [runBatch]);

  useEffect(() => {
    if (effectiveMotion !== "expressive" || isEditorPreview || thumbnail) {
      return;
    }
    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            entries => {
              for (const entry of entries) {
                visibleMapRef.current.set(entry.target, entry.isIntersecting);
              }
              scheduleBatch();
            },
            { rootMargin: "150px 0px" },
          )
        : null;
    observerRef.current = io;
    for (const task of tasksRef.current) {
      io?.observe(task.element);
    }

    const onScrollOrResize = () => scheduleBatch();
    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize);
    scheduleBatch();

    return () => {
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
      io?.disconnect();
      observerRef.current = null;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [effectiveMotion, isEditorPreview, thumbnail, scheduleBatch]);

  const registerScrollTask = useCallback(
    (task: ScrollFrameTask) => {
      tasksRef.current.add(task);
      visibleMapRef.current.set(task.element, true);
      observerRef.current?.observe(task.element);
      scheduleBatch();
      return () => {
        tasksRef.current.delete(task);
        observerRef.current?.unobserve(task.element);
      };
    },
    [scheduleBatch],
  );

  const value = useMemo<SitePortfolioContextValue>(
    () => ({
      projects,
      currentIndex: safeCurrentIndex,
      selectProject,
      openProject,
      effectiveMotion,
      configuredMotion,
      isEditorPreview,
      thumbnail,
      registerScrollTask,
    }),
    [
      projects,
      safeCurrentIndex,
      selectProject,
      openProject,
      effectiveMotion,
      configuredMotion,
      isEditorPreview,
      thumbnail,
      registerScrollTask,
    ],
  );

  return (
    <SitePortfolioContext.Provider value={value}>
      {children}
      {!thumbnail && !isEditorPreview && projects.length > 0 ? (
        <SiteProjectDialog
          projects={projects}
          openIndex={openIndex}
          effectiveMotion={effectiveMotion}
          originRect={originRect}
          onClose={closeProject}
          onSelectIndex={idx => {
            selectProject(idx);
            setOpenIndex(idx);
          }}
        />
      ) : null}
    </SitePortfolioContext.Provider>
  );
}
