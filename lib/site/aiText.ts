import { BLOCK_REGISTRY } from "./registry";
import type { SiteBlock, SiteContentStep, SiteDocumentV2, SiteFaqBlockItem, SiteOfferBlockItem } from "./schema";
import { buildOfferWhatsAppMessage } from "./whatsapp";

/**
 * The part of a page that the AI may read and write: plain copy. Credentials, prices, testimonials, addresses,
 * hours, links, pictures and WhatsApp numbers are facts of the business, so they never leave here nor come back.
 */
type Fields = Record<string, unknown>;

const MAX_ITEMS = 8;

const TEXT_FIELDS: Record<SiteBlock["type"], ReadonlyArray<string>> = {
  hero: ["eyebrow", "title", "subtitle"],
  content: ["eyebrow", "title", "body"],
  offers: ["eyebrow", "title"],
  proof: ["eyebrow", "title"],
  gallery: ["eyebrow", "title"],
  faq: ["eyebrow", "title", "intro"],
  studio_feed: ["eyebrow", "title"],
  contact: ["eyebrow", "title", "description"],
};

const LIMITS: Record<string, number> = { eyebrow: 60, title: 120, label: 40, question: 160 };

function text(value: unknown, field: string): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  return value.trim().slice(0, LIMITS[field] ?? 900);
}

function isRecord(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function pick(source: Fields, fields: ReadonlyArray<string>): Fields {
  return Object.fromEntries(fields.map(field => [field, source[field] ?? ""]));
}

function merge<T extends object>(current: T, reply: Fields, fields: ReadonlyArray<string>): T {
  const next: Fields = {};
  for (const field of fields) {
    const value = text(reply[field], field);
    if (value) next[field] = value;
  }
  return { ...current, ...next };
}

export function blockTextForAi(block: SiteBlock): Fields {
  const base: Fields = {
    id: block.id,
    bloco: BLOCK_REGISTRY[block.type].label,
    ...pick(block.props as unknown as Fields, TEXT_FIELDS[block.type]),
  };
  switch (block.type) {
    case "hero":
      return {
        ...base,
        primaryLabel: block.props.primaryCta.label,
        ...(block.props.secondaryCta ? { secondaryLabel: block.props.secondaryCta.label } : {}),
      };
    case "content":
      return {
        ...base,
        ...(block.props.subtitle !== undefined ? { subtitle: block.props.subtitle } : {}),
        ...(block.props.cta ? { ctaLabel: block.props.cta.label } : {}),
        badges: block.props.badges,
        steps: (block.props.steps ?? []).map(step => ({ id: step.id, title: step.title, description: step.description })),
      };
    case "offers":
      return {
        ...base,
        ...(block.props.subtitle !== undefined ? { subtitle: block.props.subtitle } : {}),
        ...(block.props.footerCta ? { footerCtaLabel: block.props.footerCta.label } : {}),
        items: block.props.items.map(item => ({
          id: item.id,
          title: item.title,
          description: item.description,
          ctaLabel: item.ctaLabel,
        })),
      };
    case "gallery":
      return {
        ...base,
        ...(block.props.subtitle !== undefined ? { subtitle: block.props.subtitle } : {}),
      };
    case "faq":
      return { ...base, items: block.props.items.map(item => ({ id: item.id, question: item.question, answer: item.answer })) };
    case "contact":
      return { ...base, ...(block.props.cta ? { primaryLabel: block.props.cta.label } : {}) };
    default:
      return base;
  }
}

/** Follows the reply's list, keeping what the AI may not see of each known item. `keep` items are never dropped. */
function mergeList<T extends { id: string }>(
  current: ReadonlyArray<T>,
  reply: unknown,
  update: (item: T | undefined, entry: Fields, id: string) => T | null,
  keep: (item: T) => boolean = () => false,
): T[] {
  if (!Array.isArray(reply)) return [...current];
  const byId = new Map(current.map(item => [item.id, item]));
  const used = new Set<string>();
  const next: T[] = [];
  reply.filter(isRecord).slice(0, MAX_ITEMS).forEach((entry, index) => {
    const known = typeof entry.id === "string" && !used.has(entry.id) ? byId.get(entry.id) : undefined;
    let id = known?.id ?? `ia-${index + 1}`;
    while (!known && (byId.has(id) || used.has(id))) id += "-1";
    const item = update(known, entry, id);
    if (!item) return;
    used.add(id);
    next.push(item);
  });
  if (next.length === 0) return [...current];
  return [...next, ...current.filter(item => !used.has(item.id) && keep(item))];
}

function mergeOffer(item: SiteOfferBlockItem | undefined, entry: Fields, id: string): SiteOfferBlockItem | null {
  if (!item) {
    const title = text(entry.title, "title");
    if (!title) return null;
    return {
      id,
      title,
      description: text(entry.description, "description") ?? "",
      ctaLabel: text(entry.ctaLabel, "label") ?? "Saber mais",
      ctaHref: "",
      whatsappMessage: buildOfferWhatsAppMessage(title),
    };
  }
  const next = merge(item, entry, ["title", "description"]);
  next.ctaLabel = text(entry.ctaLabel, "label") ?? item.ctaLabel;
  // The button must not ask about an offer that no longer has that name.
  if (next.title !== item.title && item.whatsappMessage?.toLowerCase().includes(item.title.toLowerCase())) {
    next.whatsappMessage = buildOfferWhatsAppMessage(next.title);
  }
  return next;
}

function mergeStep(step: SiteContentStep | undefined, entry: Fields, id: string): SiteContentStep | null {
  const next = merge(step ?? { id, title: "", description: "" }, entry, ["title", "description"]);
  return next.title ? next : null;
}

function mergeQuestion(item: SiteFaqBlockItem | undefined, entry: Fields, id: string): SiteFaqBlockItem | null {
  const next = merge(item ?? { id, question: "", answer: "" }, entry, ["question", "answer"]);
  return next.question && next.answer ? next : null;
}

export function applyAiTextToBlock(block: SiteBlock, reply: Fields): SiteBlock {
  const fields = TEXT_FIELDS[block.type];
  const primaryLabel = text(reply.primaryLabel, "label");
  switch (block.type) {
    case "hero": {
      const props = merge(block.props, reply, fields);
      const secondaryLabel = text(reply.secondaryLabel, "label");
      return {
        ...block,
        props: {
          ...props,
          primaryCta: { ...props.primaryCta, label: primaryLabel ?? props.primaryCta.label },
          ...(props.secondaryCta
            ? { secondaryCta: { ...props.secondaryCta, label: secondaryLabel ?? props.secondaryCta.label } }
            : {}),
        },
      };
    }
    case "content": {
      const badges = Array.isArray(reply.badges)
        ? reply.badges.map(badge => text(badge, "label")).filter((badge): badge is string => Boolean(badge)).slice(0, MAX_ITEMS)
        : [];
      const contentFields = block.props.subtitle !== undefined ? [...fields, "subtitle"] : fields;
      const ctaLabel = text(reply.ctaLabel, "label");
      return {
        ...block,
        props: {
          ...merge(block.props, reply, contentFields),
          ...(block.props.cta ? { cta: { ...block.props.cta, label: ctaLabel ?? block.props.cta.label } } : {}),
          badges: block.props.badges.length > 0 && badges.length > 0 ? badges : block.props.badges,
          ...(block.props.steps?.length ? { steps: mergeList(block.props.steps, reply.steps, mergeStep) } : {}),
        },
      };
    }
    case "offers": {
      const offerFields = block.props.subtitle !== undefined ? [...fields, "subtitle"] : fields;
      const footerCtaLabel = text(reply.footerCtaLabel, "label");
      return {
        ...block,
        props: {
          ...merge(block.props, reply, offerFields),
          ...(block.props.footerCta
            ? { footerCta: { ...block.props.footerCta, label: footerCtaLabel ?? block.props.footerCta.label } }
            : {}),
          items: mergeList(
            block.props.items,
            reply.items,
            mergeOffer,
            item => Boolean(item.price || item.image || item.ctaHref),
          ),
        },
      };
    }
    case "gallery": {
      const galleryFields = block.props.subtitle !== undefined ? [...fields, "subtitle"] : fields;
      return {
        ...block,
        props: merge(block.props, reply, galleryFields),
      };
    }
    case "faq":
      return {
        ...block,
        props: { ...merge(block.props, reply, fields), items: mergeList(block.props.items, reply.items, mergeQuestion) },
      };
    case "contact": {
      const props = merge(block.props, reply, fields);
      return {
        ...block,
        props: { ...props, ...(props.cta ? { cta: { ...props.cta, label: primaryLabel ?? props.cta.label } } : {}) },
      };
    }
    default:
      return { ...block, props: merge(block.props, reply, fields) } as SiteBlock;
  }
}

/** Puts the AI's copy on the page. With `blockId`, only that block changes, whatever else the reply brings. */
export function applyAiText(doc: SiteDocumentV2, reply: Fields, blockId?: string): SiteDocumentV2 {
  const replies = new Map<string, Fields>();
  for (const entry of Array.isArray(reply.blocks) ? reply.blocks : []) {
    if (isRecord(entry) && typeof entry.id === "string") replies.set(entry.id, entry);
  }
  const seo = !blockId && isRecord(reply.seo) ? merge(doc.seo, reply.seo, ["title", "description"]) : doc.seo;
  return {
    ...doc,
    seo,
    blocks: doc.blocks.map(block => {
      const entry = replies.get(block.id);
      return entry && (!blockId || block.id === blockId) ? applyAiTextToBlock(block, entry) : block;
    }),
  };
}
