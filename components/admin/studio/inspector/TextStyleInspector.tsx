"use client";

import type { CanvasTextEl } from "@/lib/social/canvas";
import type { SocialPalette } from "@/lib/social/types";

export type TextInspectorProps = {
  el: CanvasTextEl;
  palette: SocialPalette;
  /** Aplica um patch no elemento selecionado (com histórico de desfazer). */
  patch: (changes: Partial<CanvasTextEl>) => void;
};

/** Controles avançados de text no painel do estúdio. */
export function TextStyleInspector(_props: TextInspectorProps) {
  return null;
}
