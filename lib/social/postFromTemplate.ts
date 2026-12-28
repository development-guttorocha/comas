import { canvasFromCompiled } from "./canvas";
import { compileDocToSlides } from "./compileDoc";
import type { StarterTemplate } from "./starterTemplates";
import type { SocialPost } from "./types";

/** Um post novo montado a partir de um modelo já ajustado ao nicho, à marca e ao título. */
export function postFromTemplate(template: StarterTemplate, title: string, caption = ""): SocialPost {
  const now = new Date().toISOString();
  const aspect = template.aspect || "carousel";
  return {
    id: `studio_${Date.now().toString(36)}`,
    title: title.trim().slice(0, 80) || template.name,
    format: "studio_doc",
    status: "draft_ai",
    slides: [],
    studioDoc: {
      artDirection: "editorial",
      aspect,
      blocks: template.blocks,
      canvas: canvasFromCompiled(compileDocToSlides(template.blocks), aspect, template.paletteId, 0, template.family, template.layouts, template.look),
    },
    caption,
    createdAt: now,
    updatedAt: now,
  };
}
