import { CANVAS_MARGIN, CANVAS_SIZE, DEFAULT_PALETTE_ID, imageEl, shapeEl, textEl, uid, type CanvasColor, type CanvasElement, type CanvasFont, type StudioCanvas } from "@/lib/social/canvas";
import type { StudioAspect } from "@/lib/social/studioTypes";

export const MAX_STUDIO_LAYOUT_BYTES = 2 * 1024 * 1024;
const MAX_LAYERS = 200;

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Pacote de layout inválido.");
  return value as Record<string, unknown>;
}

function number(value: unknown, fallback?: number) {
  if (value === undefined && fallback !== undefined) return fallback;
  if (typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > 50_000) throw new Error("Medidas do layout inválidas.");
  return value;
}

function color(value: unknown): CanvasColor | undefined {
  return typeof value === "string" && /^#[\da-f]{6}$/i.test(value) ? value as CanvasColor : undefined;
}

export function screenLayoutToStudio(value: unknown, aspect: StudioAspect) {
  const pkg = record(value);
  if (pkg.format !== "gutto-screen-layout" || pkg.version !== 1) throw new Error("Formato de layout incompatível.");
  const root = record(pkg.root);
  if (root.type !== "frame") throw new Error("O layout precisa de um frame principal.");
  const images = record(pkg.images);
  const width = number(root.w);
  const height = number(root.h);
  if (width <= 0 || height <= 0) throw new Error("Tamanho do layout inválido.");

  const art = CANVAS_SIZE[aspect];
  const scale = Math.min((art.width - CANVAS_MARGIN * 2) / width, (art.height - CANVAS_MARGIN * 2) / height);
  const left = (art.width - width * scale) / 2;
  const top = (art.height - height * scale) / 2;
  const title = (typeof pkg.name === "string" ? pkg.name.trim().slice(0, 120) : "") || "Layout importado";
  const font: CanvasFont = typeof pkg.family === "string" && /georgia|times|serif|baskerville|garamond/i.test(pkg.family.replace(/sans[- ]serif/gi, "")) ? "serif" : "sans";
  const elements: CanvasElement[] = [];
  const imageSources = new Map<string, string>();
  let nodes = 0;
  let flattened = 0;
  let embeddedBytes = 0;

  function imageSource(key: unknown) {
    if (typeof key !== "string" || !/^img\d+$/.test(key)) throw new Error("Referência de imagem inválida.");
    const existing = imageSources.get(key);
    if (existing) return existing;
    const data = images[key];
    if (typeof data !== "string" || data.length > MAX_STUDIO_LAYOUT_BYTES || !/^iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(data)) {
      throw new Error("O pacote contém uma imagem inválida.");
    }
    const source = `data:image/png;base64,${data}`;
    imageSources.set(key, source);
    return source;
  }

  function visit(node: Record<string, unknown>, parentX: number, parentY: number, depth: number) {
    if (++nodes > MAX_LAYERS || depth > 16) throw new Error("Layout complexo demais para importar.");
    const x = parentX + (depth ? number(node.x) : 0);
    const y = parentY + (depth ? number(node.y) : 0);
    const w = number(node.w);
    const h = number(node.h);
    if (w <= 0 || h <= 0) throw new Error("Uma camada tem tamanho inválido.");
    const box = { x: left + x * scale, y: top + y * scale, w: Math.max(1, w * scale), h: Math.max(1, h * scale) };
    const radius = Math.max(0, number(node.radius, 0) * scale);
    const fill = color(node.fill);
    const stroke = color(node.stroke);

    switch (node.type) {
      case "frame":
      case "rect":
        if (fill || stroke) {
          elements.push(shapeEl("free", "rect", box, fill ?? "transparent", {
            radius,
            ...(stroke ? { borderColor: stroke, borderWidth: Math.max(1, number(node.strokeWeight, 1) * scale) } : {}),
          }));
        }
        if (node.type === "frame" && node.children !== undefined) {
          if (!Array.isArray(node.children)) throw new Error("Camadas filhas inválidas.");
          if (depth && node.children.length) flattened++;
          for (const child of node.children) visit(record(child), x, y, depth + 1);
        }
        break;
      case "text":
        if (typeof node.text !== "string" || node.text.length > 4_000) throw new Error("Texto de camada inválido.");
        if (node.text.trim()) {
          elements.push(textEl("free", node.text, box, {
            font, size: Math.max(8, Math.min(400, number(node.fontSize, 16) * scale)),
            weight: Math.max(100, Math.min(900, number(node.weight, 400))),
            color: fill ?? "contrast",
          }));
        }
        break;
      case "image": {
        const src = imageSource(node.image);
        embeddedBytes += src.length;
        if (embeddedBytes > MAX_STUDIO_LAYOUT_BYTES) throw new Error("Layout grande demais para salvar no Estúdio.");
        elements.push(imageEl("free", src, box, { radius }));
        break;
      }
      default:
        throw new Error("O pacote contém um tipo de camada incompatível.");
    }
  }

  visit(root, 0, 0, 0);
  if (!elements.length) throw new Error("O layout não tem camadas visíveis.");
  const canvas: StudioCanvas = {
    version: 1,
    paletteId: DEFAULT_PALETTE_ID,
    slides: [{
      id: uid("slide"), layoutId: "free", background: "surface", texture: "none",
      content: { kind: "free", title },
      elements,
    }],
  };
  // The same crop can occur in multiple layers; account for its repeated serialized bytes.
  if (JSON.stringify(canvas).length > MAX_STUDIO_LAYOUT_BYTES) throw new Error("Layout grande demais para salvar no Estúdio.");
  return { title, canvas, flattened, count: elements.length };
}
