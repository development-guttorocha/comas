/**
 * Troca em massa de marca e exemplos (recorte pós-IZI-18, frente 1 / 1.2).
 *
 * Só troca automaticamente o que ainda é exatamente o texto do modelo. O que o
 * criador editou é preservado; o que não dá para trocar com segurança entra na
 * revisão bloco a bloco. Nada aqui salva nem publica.
 */
import { isContactOptedOut } from "./contactOptOut";
import {
  buildSitePublishChecklist,
  hasExplicitSampleMarker,
  isPlaceholderBrandName,
  isPorDentroPilotDocument,
  isSampleEmailValue,
} from "./publishReadiness";
import { BLOCK_REGISTRY, type BlockFieldDef } from "./registry";
import type { SiteBlock, SiteBlockType, SiteDocumentV2 } from "./schema";
import {
  DEMO_BRAND_PATTERN,
  findSiteTemplate,
  SITE_ARCHETYPE_TEMPLATES,
  SITE_PILOT_TEMPLATES,
  SITE_TEMPLATES,
} from "./templates";
import { applyThemePresetToConfig } from "./theme";
import type { SocialTheme } from "@/lib/social/types";

export type BrandSwapChange = {
  key: string;
  label: string;
  before: string;
  after: string;
  blockId: string | null;
};

export type BrandSwapPreserved = { key: string; label: string; value: string };

export type BrandSwapExample = {
  blockId: string;
  label: string;
  snippet: string;
  /** Caminho relativo às props do bloco, para levar o editor até o campo. */
  fieldPath: string | null;
  imageUrl: string | null;
  removable: boolean;
  /** Entra em "Remover todos os exemplos". Capa e contato ficam de fora. */
  bulkRemovable: boolean;
};

export type BrandSwapPlan = {
  /** Vazio quando a marca ainda não foi configurada: nada é trocado. */
  brandName: string;
  handle: string;
  changes: BrandSwapChange[];
  changedBlockCount: number;
  canSwapColors: boolean;
  preserved: BrandSwapPreserved[];
  examples: BrandSwapExample[];
  nextDoc: SiteDocumentV2;
};

const SAMPLE_IMAGE_PREFIX = "/site-modelos/";
const HANDLE_PATTERN = /^@?[A-Za-z0-9._]{1,30}$/;
// Só o valor inteiro conta como demonstração: "Casa Ipê Arquitetura" e
// "@solara.atelier" podem ser de alguém.
const DEMO_BRAND_ONLY = new RegExp(`^(?:${DEMO_BRAND_PATTERN.source})$`, "i");

const SKIPPED_KEYS = new Set([
  "id",
  "type",
  "variant",
  "surface",
  "anchorId",
  "url",
  "mobileUrl",
  "href",
  "ctaHref",
  "mapUrl",
  "projectId",
  "mode",
  "pinnedPostIds",
  "decorativeEffect",
  "imageFit",
  "presentation",
  "accentBg",
  "sceneBg",
  "sceneText",
  "span",
  "focus",
]);

type StringVisit = {
  value: string;
  /** Caminho com índices, ex.: `items.0.title`. */
  path: string;
  /** Caminho sem índices, ex.: `items.title`. */
  shape: string;
  key: string;
  set: (next: string) => void;
};

function walkStrings(node: unknown, visit: (entry: StringVisit) => void, path = "", shape = "") {
  if (!node || typeof node !== "object") return;
  const isArray = Array.isArray(node);
  const record = node as Record<string, unknown>;
  for (const [key, value] of Object.entries(record)) {
    if (!isArray && SKIPPED_KEYS.has(key)) continue;
    const nextPath = path ? `${path}.${key}` : key;
    const nextShape = isArray ? shape : shape ? `${shape}.${key}` : key;
    if (typeof value === "string") {
      visit({
        value,
        path: nextPath,
        shape: nextShape,
        key: isArray ? (shape.split(".").pop() ?? key) : key,
        set: next => {
          record[key] = next;
        },
      });
    } else {
      walkStrings(value, visit, nextPath, nextShape);
    }
  }
}

let cachedDefaults: Map<string, Set<string>> | null = null;

/** Every string the catalogue ships, by block type and field. Equal to one of these means untouched. */
function catalogDefaults(): Map<string, Set<string>> {
  if (cachedDefaults) return cachedDefaults;
  const defaults = new Map<string, Set<string>>();
  const collect = (scope: string, node: unknown) =>
    walkStrings(node, ({ value, shape }) => {
      const key = `${scope}.${shape}`;
      const bucket = defaults.get(key);
      if (bucket) bucket.add(value);
      else defaults.set(key, new Set([value]));
    });
  for (const template of [...SITE_ARCHETYPE_TEMPLATES, ...SITE_TEMPLATES, ...SITE_PILOT_TEMPLATES]) {
    for (const block of [...template.blocks, ...(template.blankBlocks ?? [])]) {
      collect(block.type, block.props);
    }
    if (template.projects) collect("projects", template.projects);
  }
  for (const type of Object.keys(BLOCK_REGISTRY) as SiteBlockType[]) {
    for (const layoutMode of ["page", "links"] as const) {
      const sample = BLOCK_REGISTRY[type].createDefault({ pageName: "", layoutMode, niche: "custom" });
      collect(type, sample.props);
    }
  }
  cachedDefaults = defaults;
  return defaults;
}

const isDefaultValue = (scope: string, shape: string, value: string) =>
  Boolean(catalogDefaults().get(`${scope}.${shape}`)?.has(value));

function cleanBrandName(raw: string | null | undefined): string {
  const value = (raw ?? "").trim();
  if (!value || isPlaceholderBrandName(value)) return "";
  if (/^texto em ciclo$/i.test(value) || DEMO_BRAND_ONLY.test(value)) return "";
  return value;
}

function cleanHandle(raw: string | null | undefined): string {
  const value = (raw ?? "").trim();
  if (!HANDLE_PATTERN.test(value) || /^@?(?:textoemciclo|solara)$/i.test(value)) return "";
  return `@${value.replace(/^@/, "")}`;
}

function swapDemoBrand(value: string, key: string, brandName: string): string {
  const next = value.replace(new RegExp(DEMO_BRAND_PATTERN.source, "gi"), () => brandName);
  // Nomes monumentais nascem em caixa alta no modelo.
  if (key === "watermark") return next.toUpperCase();
  if (key === "megaWord") {
    const short = brandName.length <= 14 ? brandName : (brandName.split(/\s+/)[0] ?? brandName);
    return short.toUpperCase();
  }
  return next;
}

function fieldLabel(type: SiteBlockType, shape: string): string {
  let fields: ReadonlyArray<BlockFieldDef> = BLOCK_REGISTRY[type].fields;
  const labels: string[] = [];
  for (const segment of shape.split(".")) {
    const field = fields.find(item => item.path === segment);
    if (!field) break;
    labels.push(field.label);
    fields = field.itemFields ?? [];
  }
  return labels.length ? labels.join(" · ") : "Texto";
}

const blockLabel = (block: SiteBlock) => BLOCK_REGISTRY[block.type].label;

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function usesTemplateColors(doc: SiteDocumentV2): boolean {
  const template = findSiteTemplate(doc.templateId);
  if (!template || doc.theme.useBrandPalette || template.theme.useBrandPalette) return false;
  return doc.theme.presetId === template.theme.presetId && sameJson(doc.theme.palette, template.theme.palette);
}

function containsSampleContent(value: unknown): boolean {
  const json = JSON.stringify(value);
  return json.includes(SAMPLE_IMAGE_PREFIX) || /\(exemplo\)/i.test(json);
}

function findSampleImage(node: unknown): string | null {
  const match = JSON.stringify(node).match(/\/site-modelos\/[\w-]+\.svg/);
  return match?.[0] ?? null;
}

function describeExample(doc: SiteDocumentV2, block: SiteBlock): BrandSwapExample {
  const pilot = isPorDentroPilotDocument(doc);
  const ranked: Array<{ rank: number; value: string; path: string | null }> = [];
  walkStrings(block.props, ({ value, path, shape, key }) => {
    const text = value.trim();
    if (!text || key === "whatsappMessage" || key === "alt") return;
    if (hasExplicitSampleMarker(text)) ranked.push({ rank: 0, value: text, path });
    else if (isDefaultValue(block.type, shape, value)) {
      ranked.push({ rank: text.split(/\s+/).length >= 4 ? 1 : 3, value: text, path });
    }
  });
  const imageUrl = findSampleImage(block.props);
  if (imageUrl) ranked.push({ rank: 2, value: "Imagem de exemplo", path: "image" });
  ranked.sort((a, b) => a.rank - b.rank);
  const best = ranked[0];
  const snippet = (best?.value ?? "Conteúdo do modelo").replace(/_/g, "");
  return {
    blockId: block.id,
    label: blockLabel(block),
    snippet: snippet.length > 80 ? `${snippet.slice(0, 77)}…` : snippet,
    fieldPath: best?.path ?? null,
    imageUrl,
    removable: !pilot && block.type !== "hero",
    bulkRemovable: !pilot && block.type !== "hero" && block.type !== "contact",
  };
}

export function planBrandSwap(
  doc: SiteDocumentV2,
  theme: SocialTheme,
  options: { useBrandColors?: boolean } = {},
): BrandSwapPlan {
  const brandName = cleanBrandName(doc.brandDisplayName) || cleanBrandName(theme.brandName);
  const handle = cleanHandle(theme.handle);
  const nextDoc = structuredClone(doc);
  const changes: BrandSwapChange[] = [];
  const preserved: BrandSwapPreserved[] = [];
  const changedBlocks = new Set<string>();
  const demo = new RegExp(DEMO_BRAND_PATTERN.source, "i");

  const visitScope = (scope: SiteBlockType | "projects", node: unknown, blockId: string | null, label: string) => {
    walkStrings(node, ({ value, path, shape, key, set }) => {
      if (!value.trim()) return;
      const where = `${label} · ${scope === "projects" ? "Projeto" : fieldLabel(scope, shape)}`;
      const entryKey = `${blockId ?? scope}.${path}`;
      if (!isDefaultValue(scope, shape, value)) {
        preserved.push({ key: entryKey, label: where, value });
        return;
      }
      if (!brandName || !demo.test(value)) return;
      const after = swapDemoBrand(value, key, brandName);
      // Sobrou "(exemplo)" ou outro marcador: não é confiável, vai para a revisão.
      // O próprio nome do criador não conta, mesmo que lembre um nome de demonstração.
      const rest = after.toLocaleLowerCase("pt-BR").replaceAll(brandName.toLocaleLowerCase("pt-BR"), "");
      if (hasExplicitSampleMarker(rest)) return;
      set(after);
      changes.push({ key: entryKey, label: where, before: value, after, blockId });
      if (blockId) changedBlocks.add(blockId);
    });
  };

  for (const block of nextDoc.blocks) visitScope(block.type, block.props, block.id, blockLabel(block));
  if (nextDoc.projects) visitScope("projects", nextDoc.projects, null, "Coleção");

  const pageBrand = nextDoc.brandDisplayName?.trim() ?? "";
  if (brandName && pageBrand && (DEMO_BRAND_ONLY.test(pageBrand) || isPlaceholderBrandName(pageBrand))) {
    changes.push({ key: "brandDisplayName", label: "Nome da marca na página", before: pageBrand, after: brandName, blockId: null });
    nextDoc.brandDisplayName = brandName;
  }
  if (handle && /^@?solara$/i.test(nextDoc.contact.instagramHandle.trim())) {
    changes.push({ key: "contact.instagramHandle", label: "Instagram", before: nextDoc.contact.instagramHandle, after: handle, blockId: null });
    nextDoc.contact = { ...nextDoc.contact, instagramHandle: handle };
  }
  if (isSampleEmailValue(nextDoc.contact.email) && !isContactOptedOut(nextDoc)) {
    changes.push({ key: "contact.email", label: "E-mail de exemplo", before: nextDoc.contact.email, after: "", blockId: null });
    nextDoc.contact = { ...nextDoc.contact, email: "" };
  }

  const canSwapColors = Boolean(brandName) && usesTemplateColors(doc);
  if (canSwapColors && (options.useBrandColors ?? true)) {
    nextDoc.theme = applyThemePresetToConfig(nextDoc.theme, "brand", theme);
    changes.push({ key: "theme", label: "Cores", before: "Cores do modelo", after: "Cores da sua marca", blockId: null });
  }

  const checklist = buildSitePublishChecklist(nextDoc, {
    brandName: theme.brandName,
    brandWhatsApp: theme.whatsappNumber,
  });
  const sampleIds = new Set(checklist.sampleBlockIds);
  const examples = nextDoc.blocks.filter(block => sampleIds.has(block.id)).map(block => describeExample(nextDoc, block));

  return {
    brandName,
    handle,
    changes,
    changedBlockCount: changedBlocks.size,
    canSwapColors,
    preserved,
    examples,
    nextDoc,
  };
}

/** Removes example blocks (and, with them, the example projects they showed). Undo restores everything. */
export function removeSampleBlocks(doc: SiteDocumentV2, blockIds: ReadonlyArray<string>): SiteDocumentV2 {
  const ids = new Set(blockIds);
  const removed = doc.blocks.filter(block => ids.has(block.id) && block.type !== "hero");
  const removedIds = new Set(removed.map(block => block.id));
  const dropProjects =
    ids.size > 1 || removed.some(block => block.type === "gallery" && block.variant === "showcase_rail");
  return {
    ...doc,
    blocks: doc.blocks.filter(block => !removedIds.has(block.id)),
    ...(doc.projects && dropProjects
      ? { projects: doc.projects.filter(project => !containsSampleContent(project)) }
      : {}),
  };
}
