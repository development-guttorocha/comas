"use client";
/* eslint-disable @next/next/no-img-element -- dynamic user-uploaded/remote media on published pages. */

import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import type { SiteMediaRef } from "@/lib/site/schema";
import { mediaImgProps } from "./shared";

const clamp = (n: number) => Math.min(95, Math.max(5, n));

/**
 * Interactive Before/After image comparator adapted from CaseImageCompare.
 * Supports mouse drag, touch horizontal drag (keeping vertical scroll free via touch-pan-y),
 * and keyboard slider controls (arrows, Shift+arrows, Home/End).
 */
export default function SiteImageCompare({
  before,
  after,
  beforeLabel = "Antes",
  afterLabel = "Depois",
  caption,
  frameless = false,
  isEditorPreview = false,
}: {
  before: SiteMediaRef;
  after: SiteMediaRef;
  beforeLabel?: string;
  afterLabel?: string;
  caption?: string;
  frameless?: boolean;
  isEditorPreview?: boolean;
}) {
  const [pos, setPos] = useState(50);
  const frameRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const moveTo = (clientX: number) => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (rect?.width) {
      setPos(clamp(Math.round(((clientX - rect.left) / rect.width) * 100)));
    }
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic events */
    }
    if (e.pointerType === "mouse") {
      moveTo(e.clientX);
    }
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (draggingRef.current) moveTo(e.clientX);
  };

  const stop = () => {
    draggingRef.current = false;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const step = e.shiftKey ? 10 : 5;
    const next =
      e.key === "ArrowLeft" || e.key === "ArrowDown"
        ? pos - step
        : e.key === "ArrowRight" || e.key === "ArrowUp"
          ? pos + step
          : e.key === "Home"
            ? 5
            : e.key === "End"
              ? 95
              : null;
    if (next === null) return;
    e.preventDefault();
    setPos(clamp(next));
  };

  const beforeText = beforeLabel.trim() || "Antes";
  const afterText = afterLabel.trim() || "Depois";
  const hideBefore = pos < 18;
  const hideAfter = pos > 82;

  return (
    <figure className="m-0 grid gap-3">
      <div
        ref={frameRef}
        data-site-compare="true"
        className={`relative aspect-[4/3] w-full max-w-[880px] cursor-ew-resize touch-pan-y select-none overflow-hidden rounded-[var(--sp-radius-card)] bg-(--sp-surface) @3xl:aspect-[16/10] ${
          frameless ? "" : "border border-(--sp-line) shadow-[0_18px_44px_rgba(0,0,0,0.12)]"
        }`}
        style={{ "--pos": `${pos}%` } as CSSProperties}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={stop}
        onPointerCancel={stop}
      >
        <img
          {...mediaImgProps(before)}
          alt={before.decorative ? "" : before.alt || beforeText}
          draggable={false}
          className="pointer-events-none absolute inset-0 block h-full w-full object-cover"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{ clipPath: "inset(0 0 0 var(--pos))" }}
        >
          <img
            {...mediaImgProps(after)}
            alt={after.decorative ? "" : after.alt || afterText}
            draggable={false}
            className="pointer-events-none absolute inset-0 block h-full w-full object-cover"
          />
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-[var(--pos)] w-0.5 -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.18)]"
        />
        <button
          type="button"
          role="slider"
          aria-label={`Comparar ${beforeText} e ${afterText}`}
          aria-valuemin={5}
          aria-valuemax={95}
          aria-valuenow={Math.round(pos)}
          aria-valuetext={`${Math.round(pos)}%`}
          onKeyDown={onKeyDown}
          onClick={e => {
            if (isEditorPreview) e.stopPropagation();
          }}
          className="absolute top-1/2 left-[var(--pos)] grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize place-items-center rounded-full border-0 bg-white text-[#141416] shadow-[0_6px_20px_rgba(0,0,0,0.28)]"
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
            <path d="M7 5 2 10l5 5M13 5l5 5-5 5" />
          </svg>
        </button>
        <span
          className={`pointer-events-none absolute bottom-3.5 left-3.5 rounded-full bg-black/80 px-3 py-1.5 text-[12px] leading-none font-semibold text-white backdrop-blur-sm transition-opacity ${
            hideBefore ? "opacity-0" : "opacity-100"
          }`}
        >
          {beforeText}
        </span>
        <span
          className={`pointer-events-none absolute right-3.5 bottom-3.5 rounded-full bg-black/80 px-3 py-1.5 text-[12px] leading-none font-semibold text-white backdrop-blur-sm transition-opacity ${
            hideAfter ? "opacity-0" : "opacity-100"
          }`}
        >
          {afterText}
        </span>
      </div>
      {caption ? <figcaption className="text-[15px] leading-[1.5] text-(--sp-muted)">{caption}</figcaption> : null}
    </figure>
  );
}
