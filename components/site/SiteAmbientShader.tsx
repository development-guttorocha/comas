"use client";

import { useEffect, useRef } from "react";

/**
 * Lightweight 2D Canvas ambient shader for hero/contact surfaces.
 * Automatically disabled on mobile viewports (<1024px), reduced motion, reduced data,
 * off-screen containers, and hidden tabs. Zero WebGL dependency.
 */
export default function SiteAmbientShader({
  className = "",
  opacity = 0.24,
}: {
  className?: string;
  opacity?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const reducedData = window.matchMedia("(prefers-reduced-data: reduce)");
    const wideViewport = window.matchMedia("(min-width: 1024px)");

    if (reducedMotion.matches || reducedData.matches || !wideViewport.matches) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = 160;
    canvas.height = 90;

    const readTokens = () => {
      const host = canvas.closest(".comas-site-root") ?? document.documentElement;
      const styles = getComputedStyle(host);
      return {
        soft: styles.getPropertyValue("--sp-soft").trim() || "#F5E8DA",
        accent: styles.getPropertyValue("--sp-accent").trim() || "#7F1C21",
        band: styles.getPropertyValue("--sp-band").trim() || "#2F1518",
      };
    };

    let colors = readTokens();
    let frameId = 0;
    let visible = true;
    let lastDraw = 0;
    const controller = new AbortController();

    const draw = (now: number) => {
      frameId = 0;
      if (
        controller.signal.aborted ||
        !visible ||
        document.hidden ||
        reducedMotion.matches ||
        reducedData.matches ||
        !wideViewport.matches
      ) {
        return;
      }

      if (now - lastDraw >= 40) {
        lastDraw = now;
        const t = now * 0.00035;
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        const g1 = ctx.createRadialGradient(
          w * (0.28 + Math.sin(t) * 0.14),
          h * (0.34 + Math.cos(t * 0.8) * 0.14),
          4,
          w * 0.3,
          h * 0.35,
          w * 0.65,
        );
        g1.addColorStop(0, colors.soft);
        g1.addColorStop(1, "transparent");
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, w, h);

        const g2 = ctx.createRadialGradient(
          w * (0.76 + Math.cos(t * 1.1) * 0.12),
          h * (0.68 + Math.sin(t * 0.9) * 0.14),
          4,
          w * 0.75,
          h * 0.7,
          w * 0.6,
        );
        g2.addColorStop(0, colors.accent);
        g2.addColorStop(1, "transparent");
        ctx.fillStyle = g2;
        ctx.fillRect(0, 0, w, h);
      }

      frameId = window.requestAnimationFrame(draw);
    };

    const start = () => {
      if (reducedMotion.matches || reducedData.matches || !wideViewport.matches) {
        window.cancelAnimationFrame(frameId);
        frameId = 0;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }
      colors = readTokens();
      if (!frameId && visible && !document.hidden) {
        frameId = window.requestAnimationFrame(draw);
      }
    };

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(([entry]) => {
            visible = Boolean(entry?.isIntersecting);
            if (visible) start();
            else {
              window.cancelAnimationFrame(frameId);
              frameId = 0;
            }
          })
        : null;
    observer?.observe(canvas);

    document.addEventListener("visibilitychange", start, { signal: controller.signal });
    reducedMotion.addEventListener("change", start, { signal: controller.signal });
    wideViewport.addEventListener("change", start, { signal: controller.signal });

    start();

    return () => {
      controller.abort();
      window.cancelAnimationFrame(frameId);
      observer?.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ opacity }}
      className={`sp-shader-canvas pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
