"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { CANVAS_SIZE, canvasFromCompiled, paletteById, type CanvasSlide, type StudioCanvas } from "@/lib/social/canvas";
import { compileDocToSlides } from "@/lib/social/compileDoc";
import { templateWithTitle } from "@/lib/social/familyPreview";
import { templateForBrand } from "@/lib/social/brandLook";
import { templateForNiche, type NicheKit } from "@/lib/social/niches";
import type { StarterTemplate } from "@/lib/social/starterTemplates";
import type { StudioAspect } from "@/lib/social/studioTypes";
import type { PostSummary } from "@/lib/social/postSummary";
import type { SocialTheme } from "@/lib/social/types";
import CanvasSlideView from "@/components/social/CanvasSlideView";
import st from "./slideThumb.module.css";

/** Quanto antes de aparecer a arte começa a ser desenhada, para a rolagem não mostrar quadros vazios. */
const NEAR = "600px";

function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight) return node;
  }
  return null;
}

/** Vira true quando o elemento chega perto da tela, e continua true depois disso. */
function useNearViewport(ref: RefObject<HTMLElement | null>): boolean {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    // A margem só vale para o `root`, e o admin rola dentro de uma área própria, não na página.
    const io = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setNear(true);
    }, { root: scrollParent(el), rootMargin: NEAR });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, near]);
  return near;
}

/**
 * Caixa de tamanho já definido cujo conteúdo só é desenhado perto da tela. Cada arte traz
 * centenas de elementos, fotos e fontes; desenhar todas de uma vez travava as listas.
 */
export function LazyArt({ className, style, children }: { className?: string; style?: CSSProperties; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const near = useNearViewport(box);
  return <div ref={box} className={className} style={style}>{near ? children : null}</div>;
}

type SlideArtProps = {
  slide: CanvasSlide;
  total: number;
  aspect: StudioAspect;
  paletteId: string;
  theme: SocialTheme;
  index?: number;
};

function SlideArt({ slide, total, aspect, paletteId, theme, index = 0 }: SlideArtProps) {
  return (
    <CanvasSlideView
      slide={slide}
      index={index}
      total={total}
      handle={theme.handle}
      palette={paletteById(paletteId, theme)}
      aspect={aspect}
      theme={theme}
    />
  );
}

/** Quadro na largura de quem o contém; a arte em 1080 px entra reduzida por escala, só perto da tela. */
function ScaledFrame({ aspect, children }: { aspect: StudioAspect; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const near = useNearViewport(box);
  const [width, setWidth] = useState(0);
  const { width: W, height: H } = CANVAS_SIZE[aspect];

  useEffect(() => {
    const el = box.current;
    if (!el || !near) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [near]);

  return (
    <div ref={box} className={st.frame} style={{ aspectRatio: `${W} / ${H}` }} aria-hidden>
      {width ? (
        <div style={{ position: "absolute", top: 0, left: 0, width: W, height: H, transformOrigin: "top left", transform: `scale(${width / W})` }}>
          {children}
        </div>
      ) : null}
    </div>
  );
}

type TemplateThumbProps = { template: StarterTemplate; theme: SocialTheme; title?: string; niche?: NicheKit | null };

function TemplateArt({ template: base, theme, title, niche }: TemplateThumbProps) {
  const template = useMemo(() => templateForBrand(templateForNiche(base, niche), theme), [base, niche, theme]);
  const canvas = useMemo<StudioCanvas>(() => {
    const t = title ? templateWithTitle(template, title) : template;
    return canvasFromCompiled(compileDocToSlides(t.blocks), t.aspect || "carousel", t.paletteId, 0, t.family, t.layouts, t.look);
  }, [template, title]);
  const first = canvas.slides[0];
  if (!first) return null;
  return <SlideArt slide={first} total={canvas.slides.length} aspect={template.aspect || "carousel"} paletteId={template.paletteId} theme={theme} />;
}

/** A capa de um modelo, opcionalmente no nicho e com o título de quem escolhe. Só para olhar: não recebe cliques. */
export function TemplateThumb(props: TemplateThumbProps) {
  return <ScaledFrame aspect={props.template.aspect || "carousel"}><TemplateArt {...props} /></ScaledFrame>;
}

/** A primeira página de um post salvo; sem arte, um quadro vazio do mesmo tamanho. */
export function PostThumb({ post, theme }: { post: PostSummary; theme: SocialTheme }) {
  return (
    <ScaledFrame aspect={post.aspect}>
      {post.cover ? <SlideArt slide={post.cover} total={post.pageCount} aspect={post.aspect} paletteId={post.paletteId} theme={theme} /> : null}
    </ScaledFrame>
  );
}
