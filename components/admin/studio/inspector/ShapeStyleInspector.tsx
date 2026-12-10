"use client";

import type { CanvasShapeEl } from "@/lib/social/canvas";
import type { SocialPalette } from "@/lib/social/types";

export type ShapeInspectorProps = {
  el: CanvasShapeEl;
  palette: SocialPalette;
  /** Aplica um patch no elemento selecionado (com histórico de desfazer). */
  patch: (changes: Partial<CanvasShapeEl>) => void;
};

/** Controles avançados de shape no painel do estúdio. */
export function ShapeStyleInspector(_props: ShapeInspectorProps) {
  return null;
}
