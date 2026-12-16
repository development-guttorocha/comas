"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import SitePageView from "@/components/site/SitePageView";
import { projectV2ToV1Page } from "@/lib/site/migrate";
import type { SiteDocumentV2 } from "@/lib/site/schema";
import { resolveSiteThemeTokens } from "@/lib/site/theme";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import type { SocialTheme } from "@/lib/social/types";

type SiteTemplateThumbProps = {
  doc: SiteDocumentV2;
  theme?: SocialTheme | null;
  viewport?: "desktop" | "mobile";
  aspectRatio?: string;
  maxBlocks?: number;
  className?: string;
  eager?: boolean;
};

const SYNTHETIC_THUMB_WHATSAPP = "5511999998888";

function SiteTemplateThumbInner({
  doc,
  theme,
  viewport = "desktop",
  aspectRatio,
  maxBlocks = 2,
  className = "",
  eager = false,
}: SiteTemplateThumbProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [inView, setInView] = useState(() => eager || typeof IntersectionObserver === "undefined");

  useEffect(() => {
    if (eager || inView) return;
    const el = frameRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [eager, inView]);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const measure = () => {
      setSize(prev =>
        prev.width === el.clientWidth && prev.height === el.clientHeight
          ? prev
          : { width: el.clientWidth, height: el.clientHeight },
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const baseTheme = theme ?? DEFAULT_SOCIAL_THEME;
  const resolvedTheme = useMemo(
    () => resolveSiteThemeTokens(doc.theme, baseTheme),
    [doc.theme, baseTheme],
  );
  const thumbTheme = useMemo<SocialTheme>(
    () => ({
      ...baseTheme,
      whatsappNumber: baseTheme.whatsappNumber?.trim() || SYNTHETIC_THUMB_WHATSAPP,
    }),
    [baseTheme],
  );
  const projectedPage = useMemo(() => projectV2ToV1Page(doc, false), [doc]);

  const resolvedAspectRatio = aspectRatio ?? (viewport === "mobile" ? "9 / 14" : "16 / 10");
  const isLinks = doc.layoutMode === "links";
  const virtualWidth = viewport === "mobile" || isLinks ? 390 : 1280;
  const boxWidth = size.width;
  const boxHeight = size.height || (boxWidth * 10) / 16;

  let scale = 0;
  let offsetLeft = 0;
  if (boxWidth > 0) {
    if (viewport === "mobile") {
      scale = boxWidth / 390;
    } else if (isLinks) {
      scale = Math.min(boxWidth / 390, boxHeight / 540);
      offsetLeft = Math.max(0, (boxWidth - 390 * scale) / 2);
    } else {
      scale = boxWidth / 1280;
    }
  }

  return (
    <div
      ref={frameRef}
      aria-hidden="true"
      inert
      className={`relative w-full overflow-hidden select-none pointer-events-none ${className}`}
      style={{
        aspectRatio: resolvedAspectRatio,
        contain: "layout style paint",
        backgroundColor: resolvedTheme.palette.background,
      }}
    >
      {inView && scale > 0 ? (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: offsetLeft,
            width: virtualWidth,
            transformOrigin: "top left",
            transform: `scale(${scale})`,
          }}
        >
          <SitePageView
            page={projectedPage}
            doc={doc}
            theme={thumbTheme}
            thumbnail
            maxBlocks={maxBlocks}
          />
        </div>
      ) : (
        <div className="grid h-full w-full content-between p-3 opacity-80">
          <div className="flex items-center justify-between gap-2">
            <span
              className="h-2 w-12 rounded-full opacity-25"
              style={{ backgroundColor: resolvedTheme.palette.primary }}
            />
            <span
              className="h-3 w-8 rounded-full opacity-25"
              style={{ backgroundColor: resolvedTheme.palette.accent }}
            />
          </div>
          <div className="grid gap-1.5">
            <span
              className="h-2.5 w-3/4 rounded-full opacity-20"
              style={{ backgroundColor: resolvedTheme.palette.primary }}
            />
            <span
              className="h-2 w-1/2 rounded-full opacity-15"
              style={{ backgroundColor: resolvedTheme.palette.muted }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

const SiteTemplateThumb = memo(SiteTemplateThumbInner);
export default SiteTemplateThumb;
