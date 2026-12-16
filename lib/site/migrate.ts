import { normalizeSitePage, type SiteOfferItem, type SitePage } from "./model";
import {
  createDefaultSiteThemeConfig,
  normalizeSiteDocumentV2,
  sanitizeSiteHref,
  sanitizeSiteImageUrl,
  type SiteBlock,
  type SiteContactBlock,
  type SiteContentBlock,
  type SiteDocumentV2,
  type SiteFaqBlock,
  type SiteHeroBlock,
  type SiteOffersBlock,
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
    surface: "default",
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
    variant: "split",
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
    variant: "cards",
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

/** The closing call of the legacy page repeats the cover: same eyebrow, title and buttons. */
function buildContactBlockFromHero(hero: SiteHeroBlock, isLinks: boolean): SiteContactBlock {
  const { eyebrow, title, primaryCta, secondaryCta } = hero.props;
  return {
    id: "contact-1",
    type: "contact",
    variant: "banner",
    surface: "contrast",
    ...(isLinks || !primaryCta.label.trim() ? { hidden: true } : {}),
    props: {
      ...(eyebrow ? { eyebrow } : {}),
      title,
      cta: { ...primaryCta },
      ...(secondaryCta ? { secondaryCta: { ...secondaryCta } } : {}),
    },
  };
}

const MANIFESTO_ID = "content-manifesto";
const BADGES_ID = "content-badges";

function findBadgesBlock(blocks: SiteBlock[]): SiteContentBlock | undefined {
  return blocks.find((b): b is SiteContentBlock => b.type === "content" && b.id === BADGES_ID);
}

/**
 * Puts the legacy sections in the order and shape the legacy page showed them.
 * The badge strip used to appear even with the text section off, so there it becomes a block of its own;
 * a links page only ever showed cover, offers, main button and posts, so the other sections start hidden.
 */
function arrangeLegacyBlocks(parts: {
  hero: SiteHeroBlock;
  content: SiteContentBlock;
  offers: SiteOffersBlock;
  feed: SiteStudioFeedBlock;
  proof: SiteProofBlock;
  faq: SiteFaqBlock;
  isLinks: boolean;
}): SiteBlock[] {
  const { hero, content, offers, feed, proof, faq, isLinks } = parts;
  if (isLinks) {
    const heroProps = { ...hero.props };
    delete heroProps.secondaryCta;
    const linksHero = { ...hero, props: heroProps };
    return [
      linksHero,
      { ...content, hidden: true },
      offers,
      feed,
      { ...proof, hidden: true },
      { ...faq, hidden: true },
      buildContactBlockFromHero(linksHero, true),
    ];
  }
  const splitBadges = content.hidden && content.props.badges.length > 0;
  return [
    hero,
    ...(splitBadges
      ? [
          {
            id: BADGES_ID,
            type: "content" as const,
            variant: "reading" as const,
            surface: "default" as const,
            props: { eyebrow: "", title: "", body: "", badges: content.props.badges },
          },
          { ...content, props: { ...content.props, badges: [] } },
        ]
      : [content]),
    offers,
    feed,
    proof,
    faq,
    buildContactBlockFromHero(hero, false),
  ];
}

const FIRST_V2_BLOCK_IDS = [
  "hero-1",
  MANIFESTO_ID,
  "offers-1",
  "proof-1",
  "faq-1",
  "studio-feed-1",
  "contact-1",
].join();

/**
 * Documents saved while the public page was still drawn by the legacy view carry a block order, and a closing block
 * with only a title, that visitors never saw. Recognises that exact shape and rearranges it to match the legacy page.
 * Anything already touched by the modular editor has another shape and is returned as is.
 */
export function upgradeFirstV2Document(doc: SiteDocumentV2): SiteDocumentV2 {
  if (doc.blocks.map(block => block.id).join() !== FIRST_V2_BLOCK_IDS) return doc;
  const [hero, content, offers, proof, faq, feed, contact] = doc.blocks;
  if (
    hero?.type !== "hero" ||
    content?.type !== "content" ||
    offers?.type !== "offers" ||
    proof?.type !== "proof" ||
    faq?.type !== "faq" ||
    feed?.type !== "studio_feed" ||
    contact?.type !== "contact" ||
    proof.surface !== "soft" ||
    faq.variant !== "single" ||
    Object.keys(contact.props).join() !== "title"
  ) {
    return doc;
  }
  return {
    ...doc,
    blocks: arrangeLegacyBlocks({
      hero,
      content,
      offers,
      feed: { ...feed, variant: "cards" },
      proof: { ...proof, surface: "default" },
      faq: { ...faq, variant: "split" },
      isLinks: doc.layoutMode === "links",
    }),
  };
}

/** Converts a legacy 7-section SitePage into a modular SiteDocumentV2 without losing content or WhatsApp state. */
export function migrateV1PageToV2(v1: SitePage): SiteDocumentV2 {
  const page = normalizeSitePage(v1);
  const ogImageUrl = sanitizeSiteImageUrl(page.seo.ogImageUrl);

  const blocks = arrangeLegacyBlocks({
    hero: buildHeroBlockFromV1(page),
    content: buildContentBlockFromV1(page),
    offers: buildOffersBlockFromV1(page),
    feed: buildStudioFeedBlockFromV1(page),
    proof: buildProofBlockFromV1(page),
    faq: buildFaqBlockFromV1(page),
    isLinks: page.template === "links",
  });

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
  const contentBlock = doc.blocks.find((b): b is SiteContentBlock => b.type === "content" && b.id !== BADGES_ID);
  const badgesBlock = findBadgesBlock(doc.blocks);
  const offersBlock = doc.blocks.find((b): b is SiteOffersBlock => b.type === "offers");
  const proofBlock = doc.blocks.find((b): b is SiteProofBlock => b.type === "proof");
  const faqBlock = doc.blocks.find((b): b is SiteFaqBlock => b.type === "faq");
  const feedBlock = doc.blocks.find((b): b is SiteStudioFeedBlock => b.type === "studio_feed");

  const template = doc.layoutMode === "links" ? "links" : doc.legacyTemplate === "course" ? "course" : "landing";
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
            badges: [...(contentBlock.props.badges.length > 0 ? contentBlock : badgesBlock ?? contentBlock).props.badges],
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

  const badgesBlock = findBadgesBlock(base.blocks);
  const previousHero = base.blocks.find((b): b is SiteHeroBlock => b.type === "hero");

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
    if (block.type === "content" && block.id === BADGES_ID) {
      return { ...block, props: { ...block.props, badges: nextContent.props.badges } };
    }
    if (block.type === "content" && !updatedTypes.has("content")) {
      updatedTypes.add("content");
      return {
        ...block,
        hidden: nextContent.hidden,
        props: {
          ...block.props,
          ...nextContent.props,
          ...(badgesBlock ? { badges: block.props.badges } : {}),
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
    // The closing call follows the cover title for as long as it still repeats it.
    if (block.type === "contact" && previousHero && block.props.title === previousHero.props.title) {
      return { ...block, props: { ...block.props, title: nextHero.props.title } };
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
