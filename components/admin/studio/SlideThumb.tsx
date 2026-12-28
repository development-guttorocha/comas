"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CANVAS_SIZE, canvasFromCompiled, paletteById, readCanvas, type CanvasSlide, type StudioCanvas } from "@/lib/social/canvas";
import { compileDocToSlides } from "@/lib/social/compileDoc";
import { templateWithTitle } from "@/lib/social/familyPreview";
import { templateForBrand } from "@/lib/social/brandLook";
import { templateForNiche, type NicheKit } from "@/lib/social/niches";
import type { StarterTemplate } from "@/lib/social/starterTemplates";
import { readAspect, type StudioAspect } from "@/lib/social/studioTypes";
import type { SocialPost, SocialTheme } from "@/lib/social/types";
import CanvasSlideView from "@/components/social/CanvasSlideView";
import st from "./slideThumb.module.css";

/**
 * Uma página do estúdio desenhada de verdade, na largura de quem a contém
 * (a arte em 1080 px é reduzida por escala). Só para olhar: não recebe cliques.
 */
export function ScaledSlide({ slide, total, aspect, paletteId, theme, index = 0 }: {
  slide: CanvasSlide;
  total: number;
  aspect: StudioAspect;
  paletteId: string;
  theme: SocialTheme;
  index?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const { width: W, height: H } = CANVAS_SIZE[aspect];

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={box} className={st.frame} style={{ aspectRatio: `${W} / ${H}` }} aria-hidden>
      {width ? (
        <div style={{ position: "absolute", top: 0, left: 0, width: W, height: H, transformOrigin: "top left", transform: `scale(${width / W})` }}>
          <CanvasSlideView
            slide={slide}
            index={index}
            total={total}
            handle={theme.handle}
            palette={paletteById(paletteId, theme)}
            aspect={aspect}
            theme={theme}
          />
        </div>
      ) : null}
    </div>
  );
}

/** A capa de um modelo, opcionalmente no nicho e com o título de quem escolhe. */
export function TemplateThumb({ template: base, theme, title, niche }: { template: StarterTemplate; theme: SocialTheme; title?: string; niche?: NicheKit | null }) {
  const template = useMemo(() => templateForBrand(templateForNiche(base, niche), theme), [base, niche, theme]);
  const canvas = useMemo<StudioCanvas>(() => {
    const t = title ? templateWithTitle(template, title) : template;
    return canvasFromCompiled(compileDocToSlides(t.blocks), t.aspect || "carousel", t.paletteId, 0, t.family, t.layouts, t.look);
  }, [template, title]);
  const first = canvas.slides[0];
  if (!first) return null;
  return <ScaledSlide slide={first} total={canvas.slides.length} aspect={template.aspect || "carousel"} paletteId={template.paletteId} theme={theme} />;
}

/** A primeira página de um post salvo; sem arte, um quadro vazio do mesmo tamanho. */
export function PostThumb({ post, theme }: { post: SocialPost; theme: SocialTheme }) {
  const canvas = readCanvas(post.studioDoc?.canvas);
  const aspect = readAspect(post.studioDoc?.aspect);
  const first = canvas?.slides[0];
  if (!canvas || !first) {
    const { width: W, height: H } = CANVAS_SIZE[aspect];
    return <div className={st.frame} style={{ aspectRatio: `${W} / ${H}` }} aria-hidden />;
  }
  return <ScaledSlide slide={first} total={canvas.slides.length} aspect={aspect} paletteId={canvas.paletteId} theme={theme} />;
}
