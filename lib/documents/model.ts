import type { documentSchema } from "./schema";

export type DocumentBlock = typeof documentSchema.Block;
export type DocumentContent = { title: string; blocks: DocumentBlock[] };
export type DocumentSummary = { id: string; title: string; updatedAt: string };
export type SavedDocument = DocumentContent & DocumentSummary & { revision: string };
export type DocumentWrite = DocumentContent & { baseRevision: string | null; revision: string };

export const DOCUMENT_TITLE_LIMIT = 160;
export const DOCUMENT_BODY_LIMIT = 3_000_000;
export const DOCUMENT_IMAGE_LIMIT = 512 * 1024;
export const DOCUMENTS_PER_PAGE = 40;

export const emptyDocument: DocumentContent = { title: "Sem título", blocks: [] };

export function isDocumentId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(value);
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseUrl(value: string, base?: string): URL | null {
  try { return new URL(value, base); } catch { return null; }
}

export function isDocumentImage(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (/^\/(?:uploads|api|media|brand|social-media)\/[^\s<>"]{1,2048}$/i.test(value)) {
    return true;
  }
  if (/^https?:\/\//i.test(value) && value.length <= 4096) {
    return Boolean(parseUrl(value)?.hostname);
  }
  // Only raster formats, with a matching file signature at the start of the encoded bytes.
  return value.length <= Math.ceil(DOCUMENT_IMAGE_LIMIT / 3) * 4 + 32 &&
    /^data:image\/(?:png;base64,iVBORw0KGgo|jpeg;base64,\/9j\/|gif;base64,R0lGOD[lh]|webp;base64,UklGR)[A-Za-z0-9+/]*={0,2}$/.test(value);
}

function isLink(value: unknown): boolean {
  if (typeof value !== "string" || value.length > 4096) return false;
  const url = parseUrl(value, "https://example.invalid");
  return !!url && ["http:", "https:", "mailto:", "tel:"].includes(url.protocol);
}

const styleKeys = new Set(["bold", "italic", "strike", "code", "underline"]);

function isText(value: unknown): boolean {
  return record(value) && value.type === "text" && typeof value.text === "string" && record(value.styles) &&
    Object.entries(value.styles).every(([key, flag]) => styleKeys.has(key) && typeof flag === "boolean");
}

function isInline(value: unknown): boolean {
  return isText(value) || (record(value) && value.type === "link" && isLink(value.href) &&
    Array.isArray(value.content) && value.content.every(isText));
}

const blockTypes = new Set(["paragraph", "heading", "bulletListItem", "numberedListItem", "image"]);

function validBlocks(value: unknown): value is DocumentBlock[] {
  const ids = new Set<string>();
  function walk(blocks: unknown, depth: number): boolean {
    return Array.isArray(blocks) && depth <= 32 && blocks.every(block => {
      if (!record(block) || typeof block.id !== "string" || !block.id || ids.has(block.id) ||
        typeof block.type !== "string" || !blockTypes.has(block.type) || !record(block.props)) return false;
      ids.add(block.id);
      const props = block.props;
      if (!Object.values(props).every(value => ["string", "number", "boolean"].includes(typeof value))) return false;
      if (block.type === "image" && props.url !== "" && !isDocumentImage(props.url)) return false;
      if (block.type === "heading" && (typeof props.level !== "number" || ![1, 2, 3, 4, 5, 6].includes(props.level))) return false;
      if (block.type !== "image" && (!Array.isArray(block.content) || !block.content.every(isInline))) return false;
      return walk(block.children, depth + 1);
    });
  }
  return walk(value, 0);
}

export function parseDocumentWrite(value: unknown): DocumentWrite | null {
  if (!record(value) || !isDocumentId(value.revision) || value.revision === value.baseRevision ||
    (value.baseRevision !== null && !isDocumentId(value.baseRevision)) || typeof value.title !== "string" ||
    value.title.length > DOCUMENT_TITLE_LIMIT || !value.title.trim() || !validBlocks(value.blocks)) return null;
  return { title: value.title, blocks: value.blocks, baseRevision: value.baseRevision, revision: value.revision };
}
