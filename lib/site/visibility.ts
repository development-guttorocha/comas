import type { SiteBlock, SiteContentBlock, SiteLayoutMode, SiteProjectItem } from "./schema";
import { resolveStudioFeedPosts, type SitePostPreview } from "./studioFeed";
import { resolveSiteCtaHref } from "./whatsapp";

type VisibilityContext = {
  layoutMode: SiteLayoutMode;
  recentPosts: ReadonlyArray<SitePostPreview>;
  effectiveWhatsApp: string;
  email?: string;
  fallbackEmail?: string;
  pilotContactChannel?: "whatsapp" | "email" | "none";
  projects?: ReadonlyArray<SiteProjectItem>;
};

/** Whether a content block has text of its own, beyond the badge strip. */
export function contentBlockHasBody(block: SiteContentBlock): boolean {
  const { title, body, image, steps, collageImages, cta } = block.props;
  return Boolean(
    title.trim() ||
      body.trim() ||
      image?.url ||
      steps?.length ||
      collageImages?.length ||
      cta?.label.trim(),
  );
}

/** Whether visitors see anything from this block. Menu, numbering and rendering all follow this one rule. */
export function isSiteBlockShown(block: SiteBlock, context: VisibilityContext): boolean {
  if (block.hidden) return false;
  const { layoutMode, recentPosts, effectiveWhatsApp, email, fallbackEmail, pilotContactChannel, projects } = context;
  const resolves = (href?: string, whatsappMessage?: string) =>
    Boolean(
      resolveSiteCtaHref({
        href,
        whatsappMessage,
        defaultMessage: "Olá!",
        effectiveWhatsApp,
        fallbackEmail,
        pilotContactChannel,
      }),
    );

  switch (block.type) {
    case "hero":
      return true;
    case "content":
      if (block.variant === "process_stack") {
        return (block.props.steps?.length ?? 0) > 0 || Boolean(block.props.body.trim());
      }
      return contentBlockHasBody(block) || (layoutMode === "page" && block.props.badges.length > 0);
    case "offers":
      if (layoutMode === "page") return block.props.items.length > 0;
      return block.props.items.some(item => Boolean(email?.trim()) || resolves(item.ctaHref, item.whatsappMessage));
    case "proof":
    case "faq":
      return block.props.items.length > 0;
    case "gallery":
      if (block.variant === "showcase_rail") return (projects?.length ?? 0) > 0;
      return block.props.items.length > 0;
    case "studio_feed":
      return resolveStudioFeedPosts(recentPosts, block.props).length > 0;
    case "contact": {
      const { title, description, address, hours, mapUrl, cta, secondaryCta } = block.props;
      if (block.variant === "poster") {
        if (title.trim() || description || address || hours || mapUrl || Boolean(email?.trim())) return true;
      }
      if (description || address || hours || mapUrl) return true;
      // A call to action whose buttons all lead nowhere has nothing to offer the visitor.
      const buttons = [cta, secondaryCta].filter(button => button?.label.trim());
      if (buttons.length > 0) return buttons.some(button => resolves(button?.href, button?.whatsappMessage));
      return Boolean(title.trim());
    }
  }
}
