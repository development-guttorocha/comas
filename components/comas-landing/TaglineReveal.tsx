"use client";

import { useEffect, useRef, useState } from "react";
import { t } from "./styles";

/**
 * Large tagline whose words go from muted to full ink one at a time as they cross a trigger line
 * (skill B11). One scroll listener throttled through requestAnimationFrame; with reduced motion the
 * text shows at full color right away.
 */
export default function TaglineReveal({ lines, className = "" }: { lines: string[]; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const words = lines.map((line) => line.split(" "));
  const total = words.reduce((n, w) => n + w.length, 0);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setActive(total);
      return;
    }
    let frame = 0;
    const measure = () => {
      frame = 0;
      const spans = el.querySelectorAll<HTMLElement>("[data-word]");
      const trigger = window.innerHeight * 0.7;
      let count = 0;
      spans.forEach((span) => {
        if (span.getBoundingClientRect().top < trigger) count += 1;
      });
      setActive(count);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [total]);

  let index = 0;
  return (
    <p ref={ref} className={`${t.heading2} m-0 max-w-[760px] ${className}`}>
      {words.map((line, li) => (
        <span key={li} className="block">
          {line.map((word, wi) => {
            const i = index++;
            const italic = /^_.+_[.,]?$/.test(word);
            const text = italic ? word.replace(/_/g, "") : word;
            return (
              <span
                key={wi}
                data-word
                className={`transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${italic ? t.accent : ""} ${i < active ? "opacity-100" : "opacity-30"}`}
              >
                {text}
                {wi < line.length - 1 ? " " : ""}
              </span>
            );
          })}
        </span>
      ))}
    </p>
  );
}
