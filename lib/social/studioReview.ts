import {
  CANVAS_SIZE,
  contrastRatio,
  resolveColor,
  stripMarks,
  type CanvasElement,
  type CanvasTextEl,
  type StudioCanvas,
} from "./canvas";
import type { StudioAspect } from "./studioTypes";
import type { SocialPalette } from "./types";

export type StudioReviewIssue = {
  id: string;
  severity: "warn" | "tip";
  slideIndex?: number;
  title: string;
  detail: string;
};

function isEditableText(el: CanvasElement): el is CanvasTextEl {
  return el.type === "text" && el.role !== "chrome";
}

/**
 * Deterministic A01/A02 review for Dot Comas Studio canvases:
 * checks WCAG AA text contrast, reading density, safe-area overflow, and caption readiness.
 */
export function reviewStudioCanvas(
  canvas: StudioCanvas,
  palette: SocialPalette,
  aspect: StudioAspect,
  caption: string,
): StudioReviewIssue[] {
  const issues: StudioReviewIssue[] = [];
  const { width: W, height: H } = CANVAS_SIZE[aspect];

  canvas.slides.forEach((slide, idx) => {
    const bgHex = resolveColor(slide.background, palette, palette.background);
    const texts = slide.elements.filter(isEditableText);
    const combinedText = texts.map(t => stripMarks(t.text).trim()).filter(Boolean).join(" ");
    const wordCount = combinedText ? combinedText.split(/\s+/).length : 0;

    if (combinedText.length === 0) {
      issues.push({
        id: `empty_${slide.id}`,
        severity: "tip",
        slideIndex: idx,
        title: `Página ${idx + 1} sem texto`,
        detail: "Adicione uma manchete ou legenda curta para orientar a leitura.",
      });
    } else if (combinedText.length > 280 || wordCount > 52) {
      issues.push({
        id: `dense_${slide.id}`,
        severity: "warn",
        slideIndex: idx,
        title: `Página ${idx + 1} com texto longo (${wordCount} palavras)`,
        detail: "Carrosséis performam melhor com até 40–45 palavras por página. Considere dividir em 2 páginas.",
      });
    }

    let lowContrastReported = false;
    let overflowReported = false;
    for (const el of texts) {
      const surfaceHex = el.fill ? resolveColor(el.fill, palette, bgHex) : bgHex;
      const fgHex = resolveColor(el.color, palette, surfaceHex);
      const ratio = contrastRatio(fgHex, surfaceHex);
      if (ratio < 4.5 && !lowContrastReported) {
        lowContrastReported = true;
        issues.push({
          id: `contrast_${slide.id}`,
          severity: "warn",
          slideIndex: idx,
          title: `Contraste baixo na página ${idx + 1} (${ratio.toFixed(1)}:1)`,
          detail: "Ajuste a cor do texto ou do fundo para atingir pelo menos 4,5:1 (padrão WCAG AA).",
        });
      }

      if ((el.x < 16 || el.x + el.w > W - 16 || el.y < 16 || el.y + el.h > H - 24) && !overflowReported) {
        overflowReported = true;
        issues.push({
          id: `bounds_${slide.id}`,
          severity: "warn",
          slideIndex: idx,
          title: `Elemento muito perto da borda na página ${idx + 1}`,
          detail: "Mantenha textos dentro da margem de segurança para evitar cortes no feed do Instagram.",
        });
      }
    }
  });

  if (!caption.trim()) {
    issues.push({
      id: "missing_caption",
      severity: "tip",
      title: "Legenda do Instagram vazia",
      detail: "Abra a aba Roteiro → Legenda para escrever uma chamada ou convite de salvamento.",
    });
  }

  return issues;
}
