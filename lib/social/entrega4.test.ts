import assert from "node:assert/strict";
import test from "node:test";
import { blankSlide, paletteById, textEl, type StudioCanvas } from "./canvas";
import { compileDocToSlides } from "./compileDoc";
import { reviewStudioCanvas } from "./studioReview";

test("compileDocToSlides compiles CaseChart, CaseComparison, CaseFlowDiagram, and CasePanel into rich slides", () => {
  const slides = compileDocToSlides([
    {
      type: "caseComponent",
      props: {
        name: "CaseChart",
        data: JSON.stringify({
          heading: "Desempenho ENEM",
          bars: [
            { label: "Competência 1", value: 180 },
            { label: "Competência 3", value: 200 },
          ],
        }),
      },
    },
    {
      type: "caseComponent",
      props: {
        name: "CaseComparison",
        data: JSON.stringify({
          heading: "ENEM vs FUVEST",
          left: { title: "ENEM", body: "Proposta de intervenção obrigatória" },
          right: { title: "FUVEST", body: "Análise filosófica sem intervenção" },
        }),
      },
    },
    {
      type: "caseComponent",
      props: {
        name: "CaseFlowDiagram",
        data: JSON.stringify({
          heading: "Roteiro de revisão",
          stages: [
            { title: "Leitura", body: "Identifique o recorte temático" },
            { title: "Projeto", body: "Liste 2 argumentos e repertórios" },
          ],
        }),
      },
    },
    {
      type: "caseComponent",
      props: {
        name: "CasePanel",
        data: JSON.stringify({
          heading: "Regra de ouro",
          body: "Conecte o repertório diretamente à tese.",
          callout: "Repertório produtivo = 200 pontos",
        }),
      },
    },
  ]);

  assert.equal(slides.length, 4);
  assert.equal(slides[0]?.kind, "checklist");
  assert.ok(slides[0]?.kind === "checklist" && slides[0].items.length === 2);
  assert.equal(slides[1]?.kind, "before_after");
  assert.equal(slides[2]?.kind, "checklist");
  assert.equal(slides[3]?.kind, "step");
});

test("reviewStudioCanvas flags low contrast, dense copy, bounds overflow, and missing caption", () => {
  const palette = paletteById("papel_tinta");
  const slide = blankSlide("carousel");
  slide.background = "background";
  slide.elements = [
    textEl(
      "body",
      "Palavra ".repeat(60),
      { x: 4, y: 100, w: 900, h: 400 },
      { color: "#F2EFE9", size: 32 },
    ),
  ];
  const canvas: StudioCanvas = { version: 1, paletteId: "papel_tinta", slides: [slide] };
  const issues = reviewStudioCanvas(canvas, palette, "carousel", "");
  assert.ok(issues.some(i => i.id.startsWith("dense_")));
  assert.ok(issues.some(i => i.id.startsWith("contrast_")));
  assert.ok(issues.some(i => i.id.startsWith("bounds_")));
  assert.ok(issues.some(i => i.id === "missing_caption"));
});
