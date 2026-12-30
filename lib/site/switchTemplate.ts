import { plainSiteText, publicPathForPage, type SitePage } from "./model";
import { isPorDentroPilotDocument, isSampleTextValue } from "./publishReadiness";
import {
  mergeGalleryItemsIntoProjects,
  mergeProjectsIntoGalleryItems,
  normalizeSiteDocumentV2,
  type SiteBlock,
  type SiteBlockType,
  type SiteDocumentV2,
  type SiteGalleryBlock,
  type SitePilotConfig,
  type SiteProjectItem,
} from "./schema";
import {
  findSiteTemplate,
  SITE_GALLERY_TEMPLATES,
  type SiteTemplate,
} from "./templates";

export type ApplySiteTemplateOptions = {
  preserveContent?: boolean;
  keepCurrentTheme?: boolean;
};

export type ApplySiteTemplateResult = {
  doc: SiteDocumentV2;
  preservedCount: number;
  hiddenExtraCount: number;
  hiddenExtraBlockIds: string[];
  addedSampleCount: number;
  truncatedProjectsCount: number;
};

function mergeBlockWithTemplate(
  sourceBlock: SiteBlock,
  templateBlock: SiteBlock,
  currentDoc: SiteDocumentV2,
  targetTemplate: SiteTemplate,
  isPilot: boolean,
): SiteBlock {
  const isHealth = targetTemplate.niche === "health";
  const hidden = sourceBlock.hidden && sourceBlock.type !== "hero" ? true : undefined;
  const baseMeta = {
    id: sourceBlock.id,
    ...(sourceBlock.anchorId ? { anchorId: sourceBlock.anchorId } : {}),
    ...(hidden ? { hidden: true } : {}),
  };

  if (sourceBlock.type === "hero" && templateBlock.type === "hero") {
    const props = structuredClone(sourceBlock.props);
    if (isPilot) {
      if (isSampleTextValue(props.brandLabel)) delete props.brandLabel;
      if (isSampleTextValue(props.megaWord)) delete props.megaWord;
    } else if (templateBlock.variant === "cinema") {
      if (!props.brandLabel?.trim() && currentDoc.name.trim()) {
        props.brandLabel = currentDoc.name.trim();
      }
      if (!props.megaWord?.trim() && currentDoc.name.trim()) {
        const firstWord = currentDoc.name.trim().split(/\s+/)[0] || currentDoc.name.trim();
        props.megaWord = firstWord.toUpperCase();
      }
    }
    if (isHealth) {
      props.staticOnly = true;
      props.decorativeEffect = "none";
    } else {
      delete props.staticOnly;
      const nextEffect = templateBlock.props.decorativeEffect ?? sourceBlock.props.decorativeEffect;
      if (nextEffect) props.decorativeEffect = nextEffect;
    }

    return {
      ...baseMeta,
      type: "hero",
      variant: templateBlock.variant,
      surface: templateBlock.surface,
      props,
    };
  }

  if (sourceBlock.type === "content" && templateBlock.type === "content") {
    const props = structuredClone(sourceBlock.props);
    if (typeof templateBlock.props.frameless === "boolean") {
      props.frameless = templateBlock.props.frameless;
    } else {
      delete props.frameless;
    }
    if (isPilot) {
      if (isSampleTextValue(props.watermark)) delete props.watermark;
    } else if (templateBlock.variant === "collage") {
      if (!props.watermark?.trim() && currentDoc.name.trim()) {
        props.watermark = currentDoc.name.trim().toUpperCase();
      }
      if (props.showWatermark === undefined && templateBlock.props.showWatermark !== undefined) {
        props.showWatermark = templateBlock.props.showWatermark;
      }
    }
    return {
      ...baseMeta,
      type: "content",
      variant: templateBlock.variant,
      surface: templateBlock.surface,
      props,
    };
  }

  if (sourceBlock.type === "offers" && templateBlock.type === "offers") {
    const props = structuredClone(sourceBlock.props);
    if (typeof templateBlock.props.frameless === "boolean") {
      props.frameless = templateBlock.props.frameless;
    } else {
      delete props.frameless;
    }
    return {
      ...baseMeta,
      type: "offers",
      variant: templateBlock.variant,
      surface: templateBlock.surface,
      props,
    };
  }

  if (sourceBlock.type === "proof" && templateBlock.type === "proof") {
    const props = structuredClone(sourceBlock.props);
    if (typeof templateBlock.props.frameless === "boolean") {
      props.frameless = templateBlock.props.frameless;
    } else {
      delete props.frameless;
    }
    return {
      ...baseMeta,
      type: "proof",
      variant: templateBlock.variant,
      surface: templateBlock.surface,
      props,
    };
  }

  if (sourceBlock.type === "gallery" && templateBlock.type === "gallery") {
    const props = structuredClone(sourceBlock.props);
    if (
      sourceBlock.variant === "showcase_rail" &&
      templateBlock.variant !== "showcase_rail" &&
      Array.isArray(currentDoc.projects)
    ) {
      props.items = mergeProjectsIntoGalleryItems(
        currentDoc.projects,
        props.items,
        props.imageFit,
        sourceBlock.props.syncedProjectsCount,
      );
    }
    if (templateBlock.variant !== "showcase_rail") {
      delete props.syncedProjectsCount;
    }
    if (typeof templateBlock.props.frameless === "boolean") {
      props.frameless = templateBlock.props.frameless;
    } else {
      delete props.frameless;
    }
    return {
      ...baseMeta,
      type: "gallery",
      variant: templateBlock.variant,
      surface: templateBlock.surface,
      props,
    };
  }

  if (sourceBlock.type === "faq" && templateBlock.type === "faq") {
    return {
      ...baseMeta,
      type: "faq",
      variant: templateBlock.variant,
      surface: templateBlock.surface,
      props: structuredClone(sourceBlock.props),
    };
  }

  if (sourceBlock.type === "studio_feed" && templateBlock.type === "studio_feed") {
    return {
      ...baseMeta,
      type: "studio_feed",
      variant: templateBlock.variant,
      surface: templateBlock.surface,
      props: structuredClone(sourceBlock.props),
    };
  }

  if (sourceBlock.type === "contact" && templateBlock.type === "contact") {
    const props = structuredClone(sourceBlock.props);
    if (isHealth) {
      props.decorativeEffect = "none";
    } else {
      const nextEffect = templateBlock.props.decorativeEffect ?? sourceBlock.props.decorativeEffect;
      if (nextEffect) props.decorativeEffect = nextEffect;
    }
    return {
      ...baseMeta,
      type: "contact",
      variant: templateBlock.variant,
      surface: templateBlock.surface,
      props,
    };
  }

  return structuredClone(sourceBlock);
}

function ensureUniqueBlockIds(blocks: SiteBlock[]): SiteBlock[] {
  const used = new Set<string>();
  return blocks.map((block, index) => {
    const base = block.id.trim() || `${block.type}-${index + 1}`;
    let candidate = base;
    let suffix = 2;
    while (used.has(candidate)) {
      candidate = `${base}-${suffix++}`;
    }
    used.add(candidate);
    return candidate === block.id ? block : { ...block, id: candidate };
  });
}

function findMatchingBlockIndex(
  pool: ReadonlyArray<SiteBlock>,
  consumed: Set<number>,
  type: SiteBlockType,
): number {
  const visibleIdx = pool.findIndex((b, idx) => !consumed.has(idx) && b.type === type && !b.hidden);
  if (visibleIdx >= 0) return visibleIdx;
  return pool.findIndex((b, idx) => !consumed.has(idx) && b.type === type);
}

/**
 * Switches an existing draft document to `targetTemplate` while safely preserving user content,
 * photos, offers, WhatsApp settings, and SEO by default. Never mutates published versions.
 */
export function applySiteTemplateToDocument(
  currentDoc: SiteDocumentV2,
  targetTemplate: SiteTemplate,
  options: ApplySiteTemplateOptions = {},
): ApplySiteTemplateResult {
  const preserveContent = options.preserveContent ?? true;
  const keepCurrentTheme = options.keepCurrentTheme ?? false;
  const isPilot = isPorDentroPilotDocument(currentDoc);

  const nextTheme = keepCurrentTheme
    ? {
        ...structuredClone(currentDoc.theme),
        decorativeEffectsEnabled:
          targetTemplate.niche === "health" ? false : currentDoc.theme.decorativeEffectsEnabled,
        ...(targetTemplate.niche === "health"
          ? { motionLevel: "off" as const }
          : targetTemplate.theme.motionLevel && !currentDoc.theme.motionLevel
            ? { motionLevel: targetTemplate.theme.motionLevel }
            : {}),
        ...(targetTemplate.theme.finish === "refined"
          ? { finish: "refined" as const }
          : { finish: undefined }),
      }
    : structuredClone(targetTemplate.theme);

  const sourceUsesProjects = currentDoc.blocks.some(
    b => !b.hidden && ((b.type === "hero" && b.variant === "editorial_fan") || (b.type === "gallery" && b.variant === "showcase_rail")),
  );
  const targetUsesProjects =
    Boolean(targetTemplate.projects?.length) ||
    targetTemplate.blocks.some(
      b => (b.type === "hero" && b.variant === "editorial_fan") || (b.type === "gallery" && b.variant === "showcase_rail"),
    );

  let nextBlocks: SiteBlock[] = [];
  let preservedCount = 0;
  let hiddenExtraCount = 0;
  const hiddenExtraBlockIds: string[] = [];
  let addedSampleCount = 0;
  let matchedGalleryForProjects: SiteGalleryBlock | null = null;

  if (!preserveContent) {
    nextBlocks = structuredClone(
      isPilot && targetTemplate.pilotFlow && targetTemplate.blankBlocks
        ? [...targetTemplate.blankBlocks]
        : [...targetTemplate.blocks],
    );
    addedSampleCount = nextBlocks.filter(b => !b.hidden).length;
  } else {
    const pool = currentDoc.blocks.map(b => structuredClone(b));
    const consumed = new Set<number>();

    for (const templateBlock of targetTemplate.blocks) {
      const matchIdx = findMatchingBlockIndex(pool, consumed, templateBlock.type);
      if (matchIdx >= 0) {
        consumed.add(matchIdx);
        preservedCount += 1;
        const sourceBlock = pool[matchIdx]!;
        if (
          sourceBlock.type === "gallery" &&
          sourceBlock.variant !== "showcase_rail" &&
          (sourceBlock.props.items.length > 0 || Array.isArray(currentDoc.projects)) &&
          templateBlock.type === "gallery" &&
          templateBlock.variant === "showcase_rail" &&
          !matchedGalleryForProjects
        ) {
          matchedGalleryForProjects = sourceBlock;
        }
        nextBlocks.push(
          mergeBlockWithTemplate(sourceBlock, templateBlock, currentDoc, targetTemplate, isPilot),
        );
      } else if (!isPilot) {
        const added = structuredClone(templateBlock);
        nextBlocks.push(added);
        if (!added.hidden) addedSampleCount += 1;
      }
    }

    for (let i = 0; i < pool.length; i++) {
      if (consumed.has(i)) continue;
      const extra = pool[i]!;
      hiddenExtraCount += 1;
      if (!extra.hidden) {
        hiddenExtraBlockIds.push(extra.id);
      }
      nextBlocks.push({ ...extra, hidden: true });
    }
  }

  let nextProjects: SiteProjectItem[] | undefined;
  let truncatedProjectsCount = 0;

  if (!preserveContent) {
    nextProjects = targetTemplate.projects ? structuredClone([...targetTemplate.projects]) : undefined;
  } else if (sourceUsesProjects && Array.isArray(currentDoc.projects)) {
    nextProjects = structuredClone(currentDoc.projects);
  } else if (targetUsesProjects) {
    const gallerySource =
      matchedGalleryForProjects ??
      currentDoc.blocks.find(
        (b): b is SiteGalleryBlock =>
          b.type === "gallery" &&
          !b.hidden &&
          b.variant !== "showcase_rail" &&
          (b.props.items.length > 0 || Array.isArray(currentDoc.projects)),
      ) ??
      null;
    if (gallerySource) {
      const converted = mergeGalleryItemsIntoProjects(
        gallerySource.props.items,
        currentDoc.projects,
        gallerySource.props.imageFit,
      );
      nextProjects = converted.projects;
      truncatedProjectsCount = converted.truncatedCount;
      nextBlocks = nextBlocks.map(block => {
        if (block.id !== gallerySource.id || block.type !== "gallery" || block.variant !== "showcase_rail") {
          return block;
        }
        return {
          ...block,
          props: {
            ...block.props,
            syncedProjectsCount: converted.syncedGalleryCount,
          },
        };
      });
    } else if (Array.isArray(currentDoc.projects)) {
      nextProjects = structuredClone(currentDoc.projects);
    } else if (!isPilot && targetTemplate.projects?.length) {
      nextProjects = structuredClone([...targetTemplate.projects]);
    }
  } else if (Array.isArray(currentDoc.projects)) {
    nextProjects = structuredClone(currentDoc.projects);
  }

  if (nextProjects) {
    const validProjectIds = new Set(nextProjects.map(p => p.id));
    nextBlocks = nextBlocks.map(block => {
      if (
        block.type === "content" &&
        block.variant === "process_stack" &&
        block.props.projectId &&
        !validProjectIds.has(block.props.projectId)
      ) {
        const restProps = { ...block.props };
        delete restProps.projectId;
        return { ...block, props: restProps };
      }
      return block;
    });
  }

  const now = new Date().toISOString();
  const finalBlocks = ensureUniqueBlockIds(nextBlocks);
  const nextPilot: SitePilotConfig | undefined = currentDoc.pilot
    ? {
        flow: currentDoc.pilot.flow,
        originTemplateId: currentDoc.pilot.originTemplateId,
        startMode: currentDoc.pilot.startMode,
        ...(currentDoc.pilot.createdAt ? { createdAt: currentDoc.pilot.createdAt } : {}),
        ...(currentDoc.pilot.contactChannel ? { contactChannel: currentDoc.pilot.contactChannel } : {}),
        ...(hiddenExtraBlockIds.length > 0
          ? {
              lastSwitchHiddenBlockIds: hiddenExtraBlockIds,
              lastSwitchTemplateLabel: targetTemplate.label,
            }
          : {}),
      }
    : targetTemplate.pilotFlow
      ? {
          flow: targetTemplate.pilotFlow,
          originTemplateId: targetTemplate.id,
          startMode: preserveContent ? "blank" : "sample",
          createdAt: now,
        }
      : undefined;

  const normalized = normalizeSiteDocumentV2(
    {
      slug: currentDoc.slug,
      name: currentDoc.name,
      niche: targetTemplate.niche,
      templateId: targetTemplate.id,
      templateRevision: 3,
      ...(nextPilot ? { pilot: nextPilot } : {}),
      ...(currentDoc.brandDisplayName ? { brandDisplayName: currentDoc.brandDisplayName } : {}),
      legacyTemplate: targetTemplate.legacyTemplate,
      layoutMode: targetTemplate.layoutMode,
      theme: nextTheme,
      header: structuredClone(currentDoc.header),
      floatingWhatsApp: structuredClone(currentDoc.floatingWhatsApp),
      contact: structuredClone(currentDoc.contact),
      ...(currentDoc.publishWithoutContact ? { publishWithoutContact: true as const } : {}),
      seo: structuredClone(currentDoc.seo),
      ...(nextProjects !== undefined ? { projects: nextProjects } : {}),
      blocks: finalBlocks,
      updatedAt: now,
    },
    currentDoc.slug,
  );

  return {
    doc: normalized,
    preservedCount,
    hiddenExtraCount,
    hiddenExtraBlockIds,
    addedSampleCount,
    truncatedProjectsCount,
  };
}

export const applyTemplateToDocument = applySiteTemplateToDocument;

/** Updates the cover title/brand labels on a template document for live gallery previews. */
export function withPreviewBrand(doc: SiteDocumentV2, brandName: string): SiteDocumentV2 {
  const clean = brandName.trim();
  if (!clean) return doc;

  const blocks = doc.blocks.map(block => {
    if (block.type !== "hero") return block;
    if (block.variant === "cinema") {
      if (clean.length <= 14) {
        return {
          ...block,
          props: {
            ...block.props,
            brandLabel: clean,
            megaWord: clean,
          },
        };
      }
      const firstWord = clean.split(/\s+/)[0] || clean.slice(0, 12);
      return {
        ...block,
        props: {
          ...block.props,
          brandLabel: clean,
          megaWord: firstWord,
          title: clean,
        },
      };
    }
    return {
      ...block,
      props: {
        ...block.props,
        title: clean,
      },
    };
  });

  return {
    ...doc,
    name: clean,
    blocks,
  };
}

export type SitePageListItem = {
  page: SitePage;
  templateId?: string | null;
  isPublished: boolean;
  hasPendingChanges?: boolean;
};

export type SitePageTemplateGroup<T extends SitePageListItem = SitePageListItem> = {
  id: string;
  label: string;
  description: string;
  template?: SiteTemplate;
  isClassicLegacy: boolean;
  items: T[];
};

const CLASSIC_LEGACY_GROUP_ID = "__legacy_classic__";

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function groupSitePagesByTemplate<T extends SitePageListItem>(
  items: ReadonlyArray<T>,
  options: {
    status?: "all" | "published" | "draft";
    query?: string;
    publicBase?: string;
  } = {},
): SitePageTemplateGroup<T>[] {
  const status = options.status ?? "all";
  const normalizedQuery = normalizeSearch(options.query ?? "");

  const filtered = items.filter(item => {
    if (status === "published" && !item.isPublished) return false;
    if (status === "draft" && item.isPublished) return false;
    if (!normalizedQuery) return true;

    const template = findSiteTemplate(item.templateId);
    const path = publicPathForPage(item.page.slug, options.publicBase);
    const haystack = normalizeSearch(
      [
        item.page.name,
        plainSiteText(item.page.hero.title),
        path,
        item.page.slug,
        template?.label ?? "Modelos clássicos",
      ].join(" "),
    );
    return haystack.includes(normalizedQuery);
  });

  const groupsById = new Map<string, T[]>();
  const legacyItems: T[] = [];

  for (const item of filtered) {
    const template = findSiteTemplate(item.templateId);
    if (template) {
      const bucket = groupsById.get(template.id);
      if (bucket) bucket.push(item);
      else groupsById.set(template.id, [item]);
    } else {
      legacyItems.push(item);
    }
  }

  const groups: SitePageTemplateGroup<T>[] = [];
  for (const template of SITE_GALLERY_TEMPLATES) {
    const groupItems = groupsById.get(template.id);
    if (!groupItems || groupItems.length === 0) continue;
    groups.push({
      id: template.id,
      label: template.label,
      description: template.goodFor?.length
        ? template.goodFor.slice(0, 3).join(" · ")
        : template.nicheLabel,
      template,
      isClassicLegacy: false,
      items: groupItems,
    });
  }

  if (legacyItems.length > 0) {
    groups.push({
      id: CLASSIC_LEGACY_GROUP_ID,
      label: "Modelos clássicos",
      description: "Páginas anteriores aos arquétipos atuais. Você pode trocar para um modelo novo sem perder textos.",
      isClassicLegacy: true,
      items: legacyItems,
    });
  }

  return groups;
}
