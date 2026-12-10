"use client";

import type { CanvasImageEl } from "@/lib/social/canvas";
import type { SocialPalette } from "@/lib/social/types";

export type ImageInspectorProps = {
  el: CanvasImageEl;
  palette: SocialPalette;
  /** Aplica um patch no elemento selecionado (com histórico de desfazer). */
  patch: (changes: Partial<CanvasImageEl>) => void;
};

/** Controles avançados de image no painel do estúdio. */
export function ImageStyleInspector(_props: ImageInspectorProps) {
  return null;
}
