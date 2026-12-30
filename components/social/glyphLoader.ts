"use client";

import { useEffect, useState } from "react";
import { posterFont, type GlyphFile } from "@/lib/social/warp";

/** Contornos das fontes de cartaz, baixados só quando uma página tem letra deformada. */
const FILES: Record<string, () => Promise<{ default: unknown }>> = {
  "Londrina Solid": () => import("@/content/social/contornos/londrina-solid.json"),
  "Protest Strike": () => import("@/content/social/contornos/protest-strike.json"),
  "Protest Guerrilla": () => import("@/content/social/contornos/protest-guerrilla.json"),
  Anton: () => import("@/content/social/contornos/anton.json"),
  "Dela Gothic One": () => import("@/content/social/contornos/dela-gothic-one.json"),
  "Pirata One": () => import("@/content/social/contornos/pirata-one.json"),
  "New Rocker": () => import("@/content/social/contornos/new-rocker.json"),
  Modak: () => import("@/content/social/contornos/modak.json"),
  Chango: () => import("@/content/social/contornos/chango.json"),
  "Bagel Fat One": () => import("@/content/social/contornos/bagel-fat-one.json"),
  Caprasimo: () => import("@/content/social/contornos/caprasimo.json"),
  Ranchers: () => import("@/content/social/contornos/ranchers.json"),
  "Rammetto One": () => import("@/content/social/contornos/rammetto-one.json"),
};
const ready = new Map<string, GlyphFile>();
const waiting = new Map<string, Promise<void>>();

export const glyphsOf = (family: string | undefined): GlyphFile | undefined => ready.get(posterFont(family));

export function ensureGlyphs(familyRaw: string | undefined): Promise<void> {
  const family = posterFont(familyRaw);
  const held = waiting.get(family);
  if (held) return held;
  const p = FILES[family]!().then(file => { ready.set(family, file.default as GlyphFile); }, () => { waiting.delete(family); });
  waiting.set(family, p);
  return p;
}

export function useGlyphs(family: string | undefined): GlyphFile | undefined {
  const [, arrived] = useState(0);
  const file = glyphsOf(family);
  useEffect(() => {
    if (file) return;
    let alive = true;
    void ensureGlyphs(family).then(() => { if (alive) arrived(n => n + 1); });
    return () => { alive = false; };
  }, [family, file]);
  return file;
}
