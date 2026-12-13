"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Section that rises 32px and fades in once when it enters the viewport (skill B7). */
export default function Reveal({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section
      ref={ref}
      id={id}
      data-shown={shown || undefined}
      className={`motion-safe:translate-y-8 motion-safe:opacity-0 motion-safe:transition-[transform,opacity] motion-safe:duration-700 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] data-shown:translate-y-0 data-shown:opacity-100 ${className}`}
    >
      {children}
    </section>
  );
}
