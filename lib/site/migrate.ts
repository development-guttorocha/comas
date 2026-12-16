import { normalizeSitePage, type SiteOfferItem, type SitePage } from "./model";
import {
  createDefaultSiteThemeConfig,
  deterministicRevisionUuid,
  normalizeSiteDocumentV2,
  sanitizeSiteHref,
  sanitizeSiteImageUrl,
  type SiteBlock,
  type SiteContentBlock,
  type SiteDocumentV2,
  type SiteFaqBlock,
  type SiteHeroBlock,
  type SiteOffersBlock,
  type SitePageRecord,
  type SiteProofBlock,
  type SiteStudioFeedBlock,
} from "./schema";

function mapV1OfferToBlockItem(item: SiteOfferItem) {
  return {
    id: item.id,
    title: item.title,
    ...(item.badge ? { badge: item.badge } : {}),
    description: item.description,
    ...(item.price ? { price: item.price } : {}),
    ctaLabel: item.ctaLabel,
    ctaHref: sanitizeSiteHref(item.ctaHref),
    ...(item.whatsappMessage !== undefined ? { whatsappMessage: item.whatsappMessage } : {}),
    ...(item.featured ? { featured: true } : {}),
  };
}

function buildHeroBlockFromV1(page: SitePage): SiteHeroBlock {
  const imageUrl = sanitizeSiteImageUrl(page.hero.imageUrl);
  const hasSecondary = Boolean(
    page.hero.secondaryLabel ||
      page.hero.secondaryHref ||
      page.hero.secondaryWhatsappMessage !== undefined,
  );
  return {
    id: "hero-1",
    type: "hero",
    variant: page.template === "links" ? "editorial" : "split",
    surface: "default",
    props: {
      eyebrow: page.hero.eyebrow,
      title: page.hero.title,
      subtitle: page.hero.subtitle,
      ...(imageUrl ? { image: { url: imageUrl, alt: "" } } : {}),
      primaryCta: {
        label: page.hero.ctaLabel,
        href: sanitizeSiteHref(page.hero.ctaHref),
        ...(page.hero.ctaWhatsappMessage !== undefined
          ? { whatsappMessage: page.hero.ctaWhatsappMessage }
          : {}),
      },
      ...(hasSecondary
        ? {
            secondaryCta: {
              label: page.hero.secondaryLabel ?? "",
              href: sanitizeSiteHref(page.hero.secondaryHref),
              ...(page.hero.secondaryWhatsappMessage !== undefined
                ? { whatsappMessage: page.hero.secondaryWhatsappMessage }
                : {}),
            },
          }
        : {}),
    },
  };
}

function buildContentBlockFromV1(page: SitePage): SiteContentBlock {
  return {
    id: "content-manifesto",
    type: "content",
    variant: "reading",
    surface: "default",
    ...(page.manifesto.enabled ? {} : { hidden: true }),
    props: {
      eyebrow: page.manifesto.eyebrow,
      title: page.manifesto.title,
      body: page.manifesto.body,
      badges: [...page.manifesto.badges],
    },
  };
}

function buildOffersBlockFromV1(page: SitePage): SiteOffersBlock {
  return {
    id: "offers-1",
    type: "offers",
    variant: page.template === "links" ? "list" : "cards",
    surface: "default",
    ...(page.offers.enabled ? {} : { hidden: true }),
    props: {
      eyebrow: page.offers.eyebrow,
      title: page.offers.title,
      items: page.offers.items.map(mapV1OfferToBlockItem),
    },
  };
}

function buildProofBlockFromV1(page: SitePage): SiteProofBlock {
  return {
    id: "proof-1",
    type: "proof",
    variant: "grid",
    surface: "soft",
    ...(page.testimonials.enabled ? {} : { hidden: true }),
    props: {
      eyebrow: page.testimonials.eyebrow,
      title: page.testimonials.title,
      items: page.testimonials.items.map(item => ({
        id: item.id,
        quote: item.quote,
        author: item.author,
        ...(item.credential ? { credential: item.credential } : {}),
      })),
    },
  };
}

function buildFaqBlockFromV1(page: SitePage): SiteFaqBlock {
  return {
    id: "faq-1",
    type: "faq",
    variant: "single",
    surface: "default",
    ...(page.faq.enabled ? {} : { hidden: true }),
    props: {
      eyebrow: page.faq.eyebrow,
      title: page.faq.title,
      items: page.faq.items.map(item => ({
        id: item.id,
        question: item.question,
        answer: item.answer,
      })),
    },
  };
}

function buildStudioFeedBlockFromV1(page: SitePage): SiteStudioFeedBlock {
  return {
    id: "studio-feed-1",
    type: "studio_feed",
    variant: page.template === "links" ? "list" : "cards",
    surface: "default",
    ...(page.recentPosts.enabled ? {} : { hidden: true }),
    props: {
      eyebrow: page.recentPosts.eyebrow,
      title: page.recentPosts.title,
      mode: "auto",
      pinnedPostIds: [],
      limit: page.recentPosts.limit,
    },
  };
}

/** Converts a legacy 7-section SitePage into a modular SiteDocumentV2 without losing content or WhatsApp state. */
export function migrateV1PageToV2(v1: SitePage): SiteDocumentV2 {
  const page = normalizeSitePage(v1);
  const ogImageUrl = sanitizeSiteImageUrl(page.seo.ogImageUrl);

  const blocks: SiteBlock[] = [
    buildHeroBlockFromV1(page),
    buildContentBlockFromV1(page),
    buildOffersBlockFromV1(page),
    buildProofBlockFromV1(page),
    buildFaqBlockFromV1(page),
    buildStudioFeedBlockFromV1(page),
    {
      id: "contact-1",
      type: "contact",
      variant: "banner",
      surface: "contrast",
      props: {
        title: page.contact.footerNote || page.name,
      },
    },
  ];

  return {
    schemaVersion: 2,
    slug: page.slug,
    name: page.name,
    niche: "education",
    templateId: page.template,
    legacyTemplate: page.template,
    layoutMode: page.template === "links" ? "links" : "page",
    theme: createDefaultSiteThemeConfig(),
    header: {},
    floatingWhatsApp: { enabled: false },
    contact: { ...page.contact },
    seo: {
      title: page.seo.title,
      description: page.seo.description,
      ...(ogImageUrl ? { ogImageUrl } : {}),
    },
    blocks,
    updatedAt: page.updatedAt,
  };
}

/** Projects a SiteDocumentV2 back into the SitePage v1 contract for the current SitePageView and AdminSiteEditor. */
export function projectV2ToV1Page(doc: SiteDocumentV2, published: boolean): SitePage {
  const heroBlock = doc.blocks.find((b): b is SiteHeroBlock => b.type === "hero");
  const contentBlock = doc.blocks.find((b): b is SiteContentBlock => b.type === "content");
  const offersBlock = doc.blocks.find((b): b is SiteOffersBlock => b.type === "offers");
  const proofBlock = doc.blocks.find((b): b is SiteProofBlock => b.type === "proof");
  const faqBlock = doc.blocks.find((b): b is SiteFaqBlock => b.type === "faq");
  const feedBlock = doc.blocks.find((b): b is SiteStudioFeedBlock => b.type === "studio_feed");

  const template = doc.layoutMode === "links" ? "links" : doc.legacyTemplate;
  const secondary = heroBlock?.props.secondaryCta;

  return normalizeSitePage(
    {
      slug: doc.slug,
      name: doc.name,
      template,
      published,
      hero: heroBlock
        ? {
            eyebrow: heroBlock.props.eyebrow,
            title: heroBlock.props.title,
            subtitle: heroBlock.props.subtitle,
            ...(heroBlock.props.image?.url ? { imageUrl: heroBlock.props.image.url } : {}),
            ctaLabel: heroBlock.props.primaryCta.label,
            ctaHref: heroBlock.props.primaryCta.href,
            ctaWhatsappMessage: heroBlock.props.primaryCta.whatsappMessage,
            ...(secondary
              ? {
                  secondaryLabel: secondary.label,
                  secondaryHref: secondary.href,
                  secondaryWhatsappMessage: secondary.whatsappMessage,
                }
              : template === "links"
                ? { secondaryWhatsappMessage: undefined }
                : { secondaryLabel: "", secondaryHref: "", secondaryWhatsappMessage: undefined }),
          }
        : undefined,
      manifesto: contentBlock
        ? {
            enabled: !contentBlock.hidden,
            eyebrow: contentBlock.props.eyebrow,
            title: contentBlock.props.title,
            body: contentBlock.props.body,
            badges: [...contentBlock.props.badges],
          }
        : { enabled: false, eyebrow: "", title: "", body: "", badges: [] },
      offers: offersBlock
        ? {
            enabled: !offersBlock.hidden,
            eyebrow: offersBlock.props.eyebrow,
            title: offersBlock.props.title,
            items: offersBlock.props.items.map(item => ({
              id: item.id,
              title: item.title,
              ...(item.badge ? { badge: item.badge } : {}),
              description: item.description,
              ...(item.price ? { price: item.price } : {}),
              ctaLabel: item.ctaLabel,
              ctaHref: item.ctaHref,
              ...(item.whatsappMessage !== undefined ? { whatsappMessage: item.whatsappMessage } : {}),
              ...(item.featured ? { featured: true } : {}),
            })),
          }
        : { enabled: false, eyebrow: "", title: "", items: [] },
      testimonials: proofBlock
        ? {
            enabled: !proofBlock.hidden,
            eyebrow: proofBlock.props.eyebrow,
            title: proofBlock.props.title,
            items: proofBlock.props.items.map(item => ({
              id: item.id,
              quote: item.quote,
              author: item.author,
              ...(item.credential ? { credential: item.credential } : {}),
            })),
          }
        : { enabled: false, eyebrow: "", title: "", items: [] },
      faq: faqBlock
        ? {
            enabled: !faqBlock.hidden,
            eyebrow: faqBlock.props.eyebrow,
            title: faqBlock.props.title,
            items: faqBlock.props.items.map(item => ({
              id: item.id,
              question: item.question,
              answer: item.answer,
            })),
          }
        : { enabled: false, eyebrow: "", title: "", items: [] },
      recentPosts: feedBlock
        ? {
            enabled: !feedBlock.hidden,
            eyebrow: feedBlock.props.eyebrow,
            title: feedBlock.props.title,
            limit: feedBlock.props.limit,
          }
        : { enabled: false, eyebrow: "", title: "", limit: 4 },
      contact: { ...doc.contact },
      seo: {
        title: doc.seo.title,
        description: doc.seo.description,
        ...(doc.seo.ogImageUrl ? { ogImageUrl: doc.seo.ogImageUrl } : {}),
      },
      updatedAt: doc.updatedAt,
    },
    doc.slug,
  );
}

/** Updates the 7 v1-backed sections inside an existing SiteDocumentV2 while preserving theme, niche, and extra blocks. */
export function mergeV1IntoV2Document(existing: SiteDocumentV2 | null, rawV1: SitePage): SiteDocumentV2 {
  const v1 = normalizeSitePage(rawV1, existing?.slug ?? rawV1.slug);
  if (!existing) {
    return migrateV1PageToV2(v1);
  }

  const base = normalizeSiteDocumentV2(existing, v1.slug);
  const nextHero = buildHeroBlockFromV1(v1);
  const nextContent = buildContentBlockFromV1(v1);
  const nextOffers = buildOffersBlockFromV1(v1);
  const nextProof = buildProofBlockFromV1(v1);
  const nextFaq = buildFaqBlockFromV1(v1);
  const nextFeed = buildStudioFeedBlockFromV1(v1);

  const updatedTypes = new Set<SiteBlock["type"]>();
  const nextBlocks = base.blocks.map(block => {
    if (block.type === "hero" && !updatedTypes.has("hero")) {
      updatedTypes.add("hero");
      const preservedImage =
        nextHero.props.image && block.props.image && block.props.image.url === nextHero.props.image.url
          ? block.props.image
          : nextHero.props.image;
      return {
        ...block,
        props: {
          ...block.props,
          ...nextHero.props,
          image: preservedImage,
          secondaryCta: nextHero.props.secondaryCta,
        },
      };
    }
    if (block.type === "content" && !updatedTypes.has("content")) {
      updatedTypes.add("content");
      return {
        ...block,
        hidden: nextContent.hidden,
        props: {
          ...block.props,
          ...nextContent.props,
        },
      };
    }
    if (block.type === "offers" && !updatedTypes.has("offers")) {
      updatedTypes.add("offers");
      const existingById = new Map(block.props.items.map(item => [item.id, item]));
      return {
        ...block,
        hidden: nextOffers.hidden,
        props: {
          ...block.props,
          eyebrow: nextOffers.props.eyebrow,
          title: nextOffers.props.title,
          items: nextOffers.props.items.map(item => {
            const prev = existingById.get(item.id);
            return {
              ...item,
              ...(prev?.image ? { image: prev.image } : {}),
              ...(prev?.tags ? { tags: prev.tags } : {}),
            };
          }),
        },
      };
    }
    if (block.type === "proof" && !updatedTypes.has("proof")) {
      updatedTypes.add("proof");
      const existingById = new Map(block.props.items.map(item => [item.id, item]));
      return {
        ...block,
        hidden: nextProof.hidden,
        props: {
          ...block.props,
          eyebrow: nextProof.props.eyebrow,
          title: nextProof.props.title,
          items: nextProof.props.items.map(item => {
            const prev = existingById.get(item.id);
            return {
              ...item,
              ...(prev?.rating !== undefined ? { rating: prev.rating } : {}),
            };
          }),
        },
      };
    }
    if (block.type === "faq" && !updatedTypes.has("faq")) {
      updatedTypes.add("faq");
      return {
        ...block,
        hidden: nextFaq.hidden,
        props: {
          ...block.props,
          ...nextFaq.props,
        },
      };
    }
    if (block.type === "studio_feed" && !updatedTypes.has("studio_feed")) {
      updatedTypes.add("studio_feed");
      return {
        ...block,
        hidden: nextFeed.hidden,
        props: {
          ...block.props,
          eyebrow: nextFeed.props.eyebrow,
          title: nextFeed.props.title,
          limit: nextFeed.props.limit,
        },
      };
    }
    return block;
  });

  if (!updatedTypes.has("hero")) nextBlocks.unshift(nextHero);
  if (!updatedTypes.has("content")) nextBlocks.push(nextContent);
  if (!updatedTypes.has("offers")) nextBlocks.push(nextOffers);
  if (!updatedTypes.has("proof")) nextBlocks.push(nextProof);
  if (!updatedTypes.has("faq")) nextBlocks.push(nextFaq);
  if (!updatedTypes.has("studio_feed")) nextBlocks.push(nextFeed);

  const ogImageUrl = sanitizeSiteImageUrl(v1.seo.ogImageUrl);

  return normalizeSiteDocumentV2(
    {
      ...base,
      name: v1.name,
      legacyTemplate: v1.template,
      layoutMode: v1.template === "links" ? "links" : "page",
      contact: { ...v1.contact },
      seo: {
        title: v1.seo.title,
        description: v1.seo.description,
        ...(ogImageUrl ? { ogImageUrl } : {}),
      },
      blocks: nextBlocks,
      updatedAt: v1.updatedAt,
    },
    v1.slug,
  );
}

/** Converts a legacy v1 SitePage into a persisted SitePageRecord with a deterministic initial revision UUID. */
export function migrateLegacyV1ToRecord(v1: SitePage): SitePageRecord {
  const normalized = normalizeSitePage(v1);
  const doc = migrateV1PageToV2(normalized);
  const published = Boolean(normalized.published);
  return {
    slug: normalized.slug,
    schemaVersion: 2,
    niche: doc.niche,
    templateId: doc.templateId,
    draftDoc: doc,
    publishedDoc: published ? doc : null,
    previousPublishedDoc: null,
    draftRevision: deterministicRevisionUuid(`${normalized.slug}:${normalized.updatedAt}`),
    hasUnpublishedChanges: !published,
    publishedAt: published ? normalized.updatedAt : null,
    createdAt: normalized.updatedAt,
    updatedAt: normalized.updatedAt,
  };
}
