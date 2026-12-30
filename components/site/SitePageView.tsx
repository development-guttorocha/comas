import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { isRefinedPage, resolveBlockEffects } from "@/lib/site/effects";
import { migrateV1PageToV2 } from "@/lib/site/migrate";
import type { SitePage } from "@/lib/site/model";
import {
  auditSitePublishReadiness,
  isPorDentroPilotDocument,
  resolvePilotBrand,
  resolvePilotContact,
} from "@/lib/site/publishReadiness";
import { isContactOptedOut, withoutContactLinks } from "@/lib/site/contactOptOut";
import type { SiteBlock, SiteBlockType, SiteDocumentV2 } from "@/lib/site/schema";
import type { SitePostPreview } from "@/lib/site/studioFeed";
import { resolveSiteThemeTokens } from "@/lib/site/theme";
import {
  auditSiteDocumentWhatsApp,
  buildWhatsAppUrl,
  resolveEffectiveWhatsAppNumber,
  resolvePilotCtaLabel,
  resolveSiteCtaHref,
} from "@/lib/site/whatsapp";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import type { SocialTheme } from "@/lib/social/types";
import { contentBlockHasBody, isSiteBlockShown } from "@/lib/site/visibility";
import { RefinedBlock, refinedContainer, refinedPadding, refinedSurfaceStyle } from "./RefinedBlocks";
import { CtaButton, SiteBlockRenderer, surfaceStyleFor } from "./SiteBlockRenderer";
import { SitePortfolioProvider } from "./SitePortfolioRuntime";
import { displayFont, externalLinkProps, instagramProfileUrl, monoFont } from "./shared";

export type { SitePostPreview };

type Props = {
  page: SitePage;
  doc?: SiteDocumentV2 | null;
  theme?: SocialTheme | null;
  recentPosts?: SitePostPreview[];
  previewBanner?: boolean;
  previewHasPublished?: boolean;
  /** Where the brand in the header leads: "/" on a domain, "/texto-em-ciclo" under the platform domain. */
  homeHref?: string;
  isEditorPreview?: boolean;
  thumbnail?: boolean;
  maxBlocks?: number;
  selectedBlockId?: string | null;
  renderBlockOverlay?: (block: SiteBlock, index: number, total: number) => ReactNode;
  renderInsertTrigger?: (afterBlockId: string) => ReactNode;
};

function legacySectionName(type: SiteBlockType): string {
  switch (type) {
    case "hero":
      return "hero";
    case "content":
      return "manifesto";
    case "offers":
      return "offers";
    case "proof":
      return "testimonials";
    case "faq":
      return "faq";
    case "studio_feed":
      return "posts";
    case "contact":
      return "contact";
    case "gallery":
      return "gallery";
  }
}

function defaultAnchorFor(type: SiteBlockType): string | undefined {
  switch (type) {
    case "content":
      return "metodo";
    case "offers":
      return "ofertas";
    case "proof":
      return "depoimentos";
    case "faq":
      return "duvidas";
    case "gallery":
      return "galeria";
    case "contact":
      return "contato";
    default:
      return undefined;
  }
}

function offersNavLabel(doc: SiteDocumentV2): string {
  if (doc.legacyTemplate === "course") return "Turma";
  return doc.niche === "health" || doc.niche === "aesthetics" ? "Serviços" : "Cursos";
}

/** Space above and below a block, so that neighbouring sections breathe the same whatever the order. */
function blockPadding(block: SiteBlock, previous: SiteBlock | undefined, next: SiteBlock | undefined, isLinks: boolean) {
  if (isLinks) {
    if (block.surface !== "default") return `${previous ? "pt-8" : "pt-12"} ${next ? "pb-8" : "pb-16"}`;
    return `${previous ? "pt-4" : "pt-12"} ${next ? "pb-4" : "pb-16"}`;
  }
  const flows = (other: SiteBlock | undefined) =>
    other !== undefined && isNumberedBlock(other) && other.surface === block.surface;
  const hasStrip = (other: SiteBlock | undefined) => other?.type === "content" && other.props.badges.length > 0;
  const top = flows(previous) && !hasStrip(block) ? "pt-10 @3xl:pt-14" : "pt-16 @3xl:pt-24";
  const bottom = flows(next) && !hasStrip(next) ? "pb-10 @3xl:pb-14" : "pb-16 @3xl:pb-24";
  return `${top} ${bottom}`;
}

/** Sections with a running number: everything but the cover, the closing call and a lone badge strip. */
function isNumberedBlock(block: SiteBlock): boolean {
  if (block.type === "hero" || block.type === "contact") return false;
  return block.type !== "content" || contentBlockHasBody(block);
}

function defaultNavLabelFor(block: SiteBlock, doc: SiteDocumentV2): { href: string; label: string } | null {
  const customHref = block.anchorId ? `#${block.anchorId}` : undefined;
  switch (block.type) {
    case "content":
      if (block.variant === "manifesto") return { href: customHref ?? "#metodo", label: "Sobre" };
      if (block.variant === "process_stack") return { href: customHref ?? "#metodo", label: "Processo" };
      return {
        href: customHref ?? "#metodo",
        label: isRefinedPage(doc) && doc.niche === "health" ? "Como funciona" : "Método",
      };
    case "offers":
      return {
        href: customHref ?? "#ofertas",
        label: block.variant === "accordion_list" ? "Serviços" : offersNavLabel(doc),
      };
    case "gallery":
      return {
        href: customHref ?? "#galeria",
        label: block.variant === "showcase_rail" ? "Projetos" : "Galeria",
      };
    case "proof":
      return { href: customHref ?? "#depoimentos", label: "Depoimentos" };
    case "faq":
      return { href: customHref ?? "#duvidas", label: "Dúvidas" };
    default:
      return null;
  }
}

/** Public modular page renderer for the workspace's site (used both live and inside the 3-zone editor stage). */
export default function SitePageView({
  page,
  doc,
  theme,
  recentPosts = [],
  previewBanner = false,
  previewHasPublished = false,
  isEditorPreview = false,
  thumbnail = false,
  maxBlocks,
  homeHref = "/",
  selectedBlockId = null,
  renderBlockOverlay,
  renderInsertTrigger,
}: Props) {
  const sourceDoc = doc ?? migrateV1PageToV2(page);
  const contactHidden = isContactOptedOut(sourceDoc);
  const activeDoc = contactHidden ? withoutContactLinks(sourceDoc) : sourceDoc;
  const activeTheme = theme ?? DEFAULT_SOCIAL_THEME;
  const resolvedTheme = resolveSiteThemeTokens(activeDoc.theme, activeTheme);
  const isPilot = isPorDentroPilotDocument(activeDoc);
  const pilotContact = isPilot ? resolvePilotContact(activeDoc, theme?.whatsappNumber) : null;
  const pilotBrand = isPilot ? resolvePilotBrand(activeDoc, theme?.brandName) : null;
  const pilotReadiness = isPilot && previewBanner && !thumbnail
    ? auditSitePublishReadiness(sourceDoc, {
        brandName: theme?.brandName,
        brandWhatsApp: theme?.whatsappNumber,
      })
    : null;

  const handle = isPilot
    ? activeDoc.contact.instagramHandle.trim()
    : activeDoc.contact.instagramHandle || activeTheme.handle || (theme ? "" : "@textoemciclo");
  const rawSpaceBrand =
    theme !== undefined && theme !== null
      ? (theme.brandName ?? "").trim()
      : DEFAULT_SOCIAL_THEME.brandName;
  const resolvedBrand = activeDoc.brandDisplayName?.trim() || rawSpaceBrand;
  const brand = isPilot
    ? (pilotBrand && !pilotBrand.isSample ? pilotBrand.value : "") || (isEditorPreview ? "Marca pendente" : "")
    : resolvedBrand || "Texto em Ciclo";
  const isLinks = activeDoc.layoutMode === "links";
  const refined = isRefinedPage(activeDoc);
  const revisedTemplate = activeDoc.templateRevision === 3;
  const revisedBio = revisedTemplate && activeDoc.templateId === "links_bio" && isLinks;
  const container = refined ? refinedContainer : "mx-auto max-w-[1180px] px-5 @3xl:px-10";
  const effectiveWhatsApp = pilotContact
    ? pilotContact.channel === "whatsapp"
      ? pilotContact.effectiveWhatsApp
      : ""
    : activeDoc.publishWithoutContact
      ? ""
      : resolveEffectiveWhatsAppNumber(activeDoc, activeTheme.whatsappNumber);
  const pilotFallbackEmail =
    pilotContact && pilotContact.channel === "email" ? pilotContact.validEmail : undefined;
  const footerEmail = isPilot
    ? pilotContact && pilotContact.channel !== "none"
      ? pilotContact.validEmail
      : ""
    : activeDoc.contact.email;

  const heroBlock = activeDoc.blocks.filter(b => b.type === "hero").find(b => !b.hidden);
  const rawHeaderCtaLabel = activeDoc.header.ctaLabel?.trim() || heroBlock?.props.primaryCta.label || "";
  const headerCtaHref = rawHeaderCtaLabel
    ? resolveSiteCtaHref({
        href: activeDoc.header.ctaHref || heroBlock?.props.primaryCta.href,
        whatsappMessage:
          activeDoc.header.ctaHref ? undefined : heroBlock?.props.primaryCta.whatsappMessage,
        defaultMessage: "Olá! Vim pelo site e gostaria de mais informações.",
        effectiveWhatsApp,
        fallbackEmail: pilotFallbackEmail,
        pilotContactChannel: pilotContact?.channel,
      })
    : null;
  const headerCtaLabel = isPilot
    ? resolvePilotCtaLabel(rawHeaderCtaLabel, headerCtaHref, pilotContact?.channel)
    : rawHeaderCtaLabel;

  const footerWhatsAppHref =
    (!isPilot || pilotContact?.channel === "whatsapp") && effectiveWhatsApp
      ? buildWhatsAppUrl(effectiveWhatsApp, "Olá! Vim pelo site e gostaria de falar no WhatsApp.")
      : null;

  const floatingWhatsAppHref =
    (!isPilot || pilotContact?.channel === "whatsapp") &&
    !activeDoc.publishWithoutContact &&
    activeDoc.floatingWhatsApp.enabled &&
    effectiveWhatsApp
      ? buildWhatsAppUrl(
          effectiveWhatsApp,
          activeDoc.floatingWhatsApp.message?.trim() || "Olá! Vim pelo site e gostaria de falar no WhatsApp.",
        )
      : null;

  const previewHiddenWhatsAppCount =
    previewBanner && !thumbnail && !effectiveWhatsApp && !pilotFallbackEmail
      ? auditSiteDocumentWhatsApp(sourceDoc, "").unconfiguredLocations.length
      : 0;

  const banner = previewBanner && !thumbnail ? (
    <div className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-3 bg-[#190701] px-4 py-2 text-xs text-[#f7f5f3]">
      <span className="flex flex-wrap items-center gap-2">
        <span>
          {previewHasPublished
            ? "Pré-visualização do rascunho (existem alterações ainda não publicadas)."
            : "Pré-visualização do rascunho. Só você vê esta versão."}
        </span>
        {pilotReadiness?.hasSampleContent ? (
          <span className="rounded-full border border-amber-300/60 bg-amber-300/20 px-2 py-0.5 text-[11px] font-semibold text-amber-100">
            Exemplo fictício
          </span>
        ) : null}
        {pilotContact?.channel === "none" && !contactHidden ? (
          <span className="rounded-full border border-rose-300/60 bg-rose-300/20 px-2 py-0.5 text-[11px] font-semibold text-rose-100">
            Contato pendente
          </span>
        ) : null}
      </span>
      <Link
        href={`/admin/site/${encodeURIComponent(activeDoc.slug)}`}
        className="rounded-full bg-[#f7f5f3] px-3 py-1 font-semibold text-[#190701]"
      >
        Voltar ao editor
      </Link>
    </div>
  ) : null;

  // Build navigation anchors (custom header anchors win; otherwise derive from first visible block per type).
  const autoNavSeen = new Set<SiteBlockType>();
  const autoNavItems: Array<{ href: string; label: string }> = [];
  const shownBlocks = activeDoc.blocks.filter(block =>
    isSiteBlockShown(block, {
      layoutMode: activeDoc.layoutMode,
      recentPosts,
      effectiveWhatsApp,
      email: footerEmail,
      fallbackEmail: pilotFallbackEmail,
      pilotContactChannel: pilotContact?.channel,
      projects: activeDoc.projects,
    }),
  );
  for (const block of shownBlocks) {
    if (autoNavSeen.has(block.type) || !isNumberedBlock(block)) continue;
    const item = defaultNavLabelFor(block, activeDoc);
    if (item) {
      autoNavSeen.add(block.type);
      autoNavItems.push(item);
    }
  }
  const rawNavItems =
    activeDoc.header.navAnchors && activeDoc.header.navAnchors.length > 0
      ? activeDoc.header.navAnchors
      : autoNavItems;
  const navItems = isPilot
    ? rawNavItems.flatMap(item => {
        const href = resolveSiteCtaHref({
          href: item.href,
          defaultMessage: "Olá! Vim pelo site e gostaria de mais informações.",
          effectiveWhatsApp,
          fallbackEmail: pilotFallbackEmail,
          pilotContactChannel: pilotContact?.channel,
        });
        if (!href) return [];
        return [{ ...item, href, label: resolvePilotCtaLabel(item.label, href, pilotContact?.channel) }];
      })
    : rawNavItems;

  const rawEffects = resolveBlockEffects(activeDoc, shownBlocks);
  const effects = thumbnail
    ? new Map(
        [...rawEffects.entries()]
          .filter(([, value]) => value !== "shader")
          .map(([key, value]) => [key, value === "motion" ? ("static" as const) : value]),
      )
    : rawEffects;
  const servicesLink = revisedTemplate && activeDoc.templateId === "estetica_portfolio"
    && shownBlocks.find(block => block.type === "offers")?.id === "servicos"
    ? "#ofertas"
    : undefined;
  const hasFullBleedHero =
    refined &&
    !isLinks &&
    shownBlocks[0]?.type === "hero" &&
    (shownBlocks[0].variant === "cinema" || shownBlocks[0].variant === "editorial_fan");
  const usesPortfolioRuntime =
    refined &&
    !isLinks &&
    (activeDoc.theme.motionLevel !== undefined ||
      activeDoc.blocks.some(
        block =>
          (block.type === "hero" && block.variant === "editorial_fan") ||
          (block.type === "gallery" && block.variant === "showcase_rail") ||
          (block.type === "content" && (block.variant === "manifesto" || block.variant === "process_stack")) ||
          (block.type === "offers" && block.variant === "accordion_list") ||
          (block.type === "contact" && block.variant === "poster"),
      ));
  const lastShownBlock = shownBlocks.at(-1);
  const hasIntegratedPosterFooter =
    !thumbnail &&
    !isLinks &&
    refined &&
    lastShownBlock?.type === "contact" &&
    lastShownBlock.variant === "poster";
  const hasStickyPortfolioSection =
    usesPortfolioRuntime &&
    !thumbnail &&
    !isEditorPreview &&
    (activeDoc.theme.motionLevel ?? "expressive") === "expressive" &&
    shownBlocks.some(
      block =>
        (block.type === "gallery" && block.variant === "showcase_rail") ||
        (block.type === "content" && block.variant === "process_stack"),
    );
  const seenAnchors = new Set<SiteBlockType>();
  const usedAnchorIds = new Set<string>();
  let counter = 0;
  const visibleBlocks = thumbnail
    ? shownBlocks.slice(0, maxBlocks ?? 2)
    : isEditorPreview
      ? activeDoc.blocks
      : shownBlocks;
  // On a links page the cover buttons sit below the list, which comes first for the visitor.
  const hasCoverButton = [heroBlock?.props.primaryCta, heroBlock?.props.secondaryCta].some(
    cta =>
      cta?.label.trim() &&
      (isEditorPreview ||
        resolveSiteCtaHref({
          href: cta.href,
          whatsappMessage: cta.whatsappMessage,
          defaultMessage: "Olá!",
          effectiveWhatsApp,
          fallbackEmail: pilotFallbackEmail,
          pilotContactChannel: pilotContact?.channel,
        })),
  );
  const buttonsAfterId = isLinks && heroBlock && hasCoverButton
    ? (shownBlocks.find(block => block.type === "offers") ?? heroBlock).id
    : null;

  const blocksMarkup = visibleBlocks.map((block, index) => {
    const shownIndex = shownBlocks.indexOf(block);
    const isShown = shownIndex >= 0;
    const previous = isShown ? shownBlocks[shownIndex - 1] : undefined;
    const next = isShown ? shownBlocks[shownIndex + 1] : undefined;
    const isAnchorTarget = isShown && (block.type === "contact" || block.type === "hero" || isNumberedBlock(block));
    const isFirstOfType = isAnchorTarget && !seenAnchors.has(block.type);
    if (isFirstOfType) seenAnchors.add(block.type);
    const customAnchor = isShown ? block.anchorId?.trim() : undefined;
    let anchorId: string | undefined;
    if (block.type === "hero" && block.variant === "editorial_fan" && !usedAnchorIds.has("inicio")) {
      usedAnchorIds.add("inicio");
      anchorId = "inicio";
    } else if (customAnchor && !usedAnchorIds.has(customAnchor)) {
      usedAnchorIds.add(customAnchor);
      anchorId = customAnchor;
    } else if (isFirstOfType) {
      const defaultAnchor = defaultAnchorFor(block.type);
      if (defaultAnchor && !usedAnchorIds.has(defaultAnchor)) {
        usedAnchorIds.add(defaultAnchor);
        anchorId = defaultAnchor;
      }
    }
    const sectionNumber =
      isShown && isNumberedBlock(block)
        ? String(++counter).padStart(2, "0")
        : "";
    const isSelected = selectedBlockId === block.id;

    return (
      <div key={block.id} className="relative">
        <div
          id={anchorId}
          tabIndex={servicesLink && anchorId === "ofertas" ? -1 : undefined}
          data-site-block-id={block.id}
          data-site-block-type={block.type}
          data-site-section={legacySectionName(block.type)}
          data-selected={isSelected ? "true" : undefined}
          data-hidden-block={block.hidden ? "true" : undefined}
          style={refined ? refinedSurfaceStyle(block.surface) : {
            ...surfaceStyleFor(block.surface),
            ...(revisedTemplate ? { "--sp-section-number": block.surface === "contrast" ? "var(--sp-on-ink)" : "var(--sp-ink)" } : {}),
          } as CSSProperties}
          className={`relative scroll-mt-24 transition-opacity ${
            block.hidden && isEditorPreview ? "opacity-45" : ""
          }`}
        >
          {renderBlockOverlay?.(block, index, visibleBlocks.length)}
          {block.hidden && isEditorPreview ? (
            <div className={`${container} pt-4`}>
              <span
                className={`${monoFont} inline-block rounded-full border border-current/25 px-2.5 py-0.5 text-[10px] tracking-[0.1em] uppercase opacity-80`}
              >
                Bloco oculto no site público
              </span>
            </div>
          ) : null}
          {refined ? (
            <RefinedBlock
              block={block}
              servicesLink={servicesLink}
              navItems={navItems}
              homeHref={homeHref}
              groupCredential={revisedTemplate && activeDoc.templateId === "saude_terapia"}
              effect={effects.get(block.id)}
              brand={brand}
              handle={handle}
              email={footerEmail}
              contact={activeDoc.contact}
              asPosterFooter={hasIntegratedPosterFooter && block.id === lastShownBlock?.id}
              recentPosts={recentPosts}
              effectiveWhatsApp={effectiveWhatsApp}
              isPilot={isPilot}
              pilotFallbackEmail={pilotFallbackEmail}
              pilotContactChannel={pilotContact?.channel}
              isEditorPreview={isEditorPreview}
              pad={refinedPadding(block, previous)}
            />
          ) : (
            <SiteBlockRenderer
              block={block}
              revisedBio={revisedBio}
              number={sectionNumber}
              brand={brand}
              handle={handle}
              email={footerEmail}
              layoutMode={activeDoc.layoutMode}
              recentPosts={recentPosts}
              effectiveWhatsApp={effectiveWhatsApp}
              isPilot={isPilot}
              pilotFallbackEmail={pilotFallbackEmail}
              pilotContactChannel={pilotContact?.channel}
              isEditorPreview={isEditorPreview}
              decorative={activeDoc.theme.decorativeEffectsEnabled}
              pad={blockPadding(block, previous, next ?? (block.id === buttonsAfterId ? block : undefined), isLinks)}
            />
          )}
        </div>
        {heroBlock && block.id === buttonsAfterId ? (
          <div
            data-site-block-id={heroBlock.id}
            data-site-section="hero"
            className={`mx-auto grid max-w-[520px] gap-3 px-5 pt-4 ${next ? "pb-4" : "pb-16"}`}
          >
            <CtaButton
              cta={heroBlock.props.primaryCta}
              defaultMessage="Olá! Vim pelo site e gostaria de mais informações."
              effectiveWhatsApp={effectiveWhatsApp}
              isPilot={isPilot}
              pilotFallbackEmail={pilotFallbackEmail}
              pilotContactChannel={pilotContact?.channel}
              isEditorPreview={isEditorPreview}
            />
            <CtaButton
              cta={heroBlock.props.secondaryCta}
              defaultMessage="Olá! Vim pelo site e gostaria de falar no WhatsApp."
              effectiveWhatsApp={effectiveWhatsApp}
              isPilot={isPilot}
              pilotFallbackEmail={pilotFallbackEmail}
              pilotContactChannel={pilotContact?.channel}
              isEditorPreview={isEditorPreview}
              variant="secondary"
            />
          </div>
        ) : null}
        {isEditorPreview ? renderInsertTrigger?.(block.id) : null}
      </div>
    );
  });

  const rootInner = (
    <>
      {banner}

      {previewHiddenWhatsAppCount > 0 ? (
        <div
          data-preview-whatsapp-strip="true"
          className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-[11px] text-amber-950"
        >
          <span>
            Prévia fiel: {previewHiddenWhatsAppCount}{" "}
            {previewHiddenWhatsAppCount === 1 ? "botão de WhatsApp oculto" : "botões de WhatsApp ocultos"}
            {contactHidden ? " por sua escolha" : ""}
          </span>
          <Link
            href={`/admin/site/${encodeURIComponent(activeDoc.slug)}`}
            className="font-semibold underline underline-offset-2"
          >
            {contactHidden ? "Alterar escolha" : "Adicionar WhatsApp"}
          </Link>
        </div>
      ) : null}

      {!isLinks && !hasFullBleedHero ? (
        // Na prévia, quem fica preso no topo é o aviso; o cabeçalho rola para não ficar escondido atrás dele.
        <header
          className={
            thumbnail
              ? "relative z-30 border-b border-(--sp-line) bg-(--sp-bg)"
              : `${banner ? "relative" : "sticky top-0"} z-30 border-b border-(--sp-line) bg-(--sp-bg)/90 backdrop-blur-md`
          }
        >
          <div className={`${container} flex items-center justify-between gap-4 ${refined ? "py-2" : "py-3.5"}`}>
            {brand ? (
              <Link href={homeHref} className={`flex min-w-0 gap-2.5 text-(--sp-ink) ${refined ? "min-h-11 items-center" : "items-baseline"}`}>
                <span className={`${displayFont} truncate text-[21px] leading-none tracking-[-0.01em]`}>
                  {brand}
                </span>
                {handle && !refined ? (
                  <span className={`${monoFont} hidden text-[10px] tracking-[0.12em] uppercase text-(--sp-muted) @xl:inline`}>
                    {handle}
                  </span>
                ) : null}
              </Link>
            ) : <span />}
            <nav className="flex items-center gap-1 text-[13.5px] font-medium">
              {navItems.slice(0, 4).map(item => (
                <a
                  key={`${item.href}-${item.label}`}
                  href={item.href}
                  {...externalLinkProps(item.href)}
                  className={`hidden rounded-[var(--sp-radius-btn)] px-3 text-(--sp-muted) transition-colors hover:text-(--sp-ink) ${
                    refined ? "min-h-11 items-center @4xl:inline-flex" : "py-1.5 @4xl:inline"
                  }`}
                >
                  {item.label}
                </a>
              ))}
              {headerCtaLabel && headerCtaHref ? (
                <a
                  href={headerCtaHref}
                  {...externalLinkProps(headerCtaHref)}
                  className={`ml-2 hidden items-center rounded-[var(--sp-radius-btn)] px-4 font-semibold whitespace-nowrap @2xl:inline-flex ${
                    refined ? "min-h-11 bg-(--sp-fill) text-(--sp-on-fill)" : "min-h-9 bg-(--sp-ink) text-(--sp-on-ink)"
                  }`}
                >
                  {headerCtaLabel}
                </a>
              ) : null}
            </nav>
          </div>
        </header>
      ) : null}

      <main>{blocksMarkup}</main>

      {/* Rodapé fixo institucional */}
      {thumbnail || hasIntegratedPosterFooter ? null : isLinks ? (
        <footer
          data-site-section="contact"
          className={`${monoFont} flex flex-wrap justify-center gap-x-5 gap-y-2 px-5 pb-10 text-[11px] tracking-[0.08em] uppercase text-(--sp-muted)`}
        >
          {handle ? (
            <a href={instagramProfileUrl(handle)} target="_blank" rel="noreferrer" className="hover:text-(--sp-ink)">
              {handle}
            </a>
          ) : null}
          {footerWhatsAppHref ? (
            <a href={footerWhatsAppHref} target="_blank" rel="noreferrer" className="hover:text-(--sp-ink)">
              WhatsApp
            </a>
          ) : null}
          {footerEmail ? (
            <a href={`mailto:${footerEmail}`} className="hover:text-(--sp-ink)">
              {footerEmail}
            </a>
          ) : null}
          {activeDoc.contact.footerNote ? (
            <span className="w-full text-center normal-case tracking-normal">
              {activeDoc.contact.footerNote}
            </span>
          ) : null}
        </footer>
      ) : (
        <footer data-site-section="contact" className="border-t border-(--sp-line)">
          <div className={`${container} grid gap-6 py-10 @3xl:grid-cols-[minmax(0,1fr)_auto] @3xl:items-center`}>
            <div className="grid gap-1">
              {brand ? <span className={`${displayFont} text-[22px] leading-none`}>{brand}</span> : null}
              {activeDoc.contact.footerNote ? (
                <span className="text-[13px] text-(--sp-muted)">{activeDoc.contact.footerNote}</span>
              ) : null}
            </div>
            <nav
              aria-label="Contato"
              className={`flex flex-wrap gap-x-6 ${
                refined
                  ? "text-[16px] [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center [&>a]:underline [&>a]:underline-offset-4"
                  : `${monoFont} gap-y-2 text-[11px] tracking-[0.1em] uppercase`
              }`}
            >
              {handle ? (
                <a href={instagramProfileUrl(handle)} target="_blank" rel="noreferrer" className="hover:text-(--sp-accent)">
                  Instagram {handle}
                </a>
              ) : null}
              {footerWhatsAppHref ? (
                <a href={footerWhatsAppHref} target="_blank" rel="noreferrer" className="hover:text-(--sp-accent)">
                  WhatsApp
                </a>
              ) : null}
              {footerEmail ? (
                <a href={`mailto:${footerEmail}`} className="normal-case tracking-normal hover:text-(--sp-accent)">
                  {footerEmail}
                </a>
              ) : null}
            </nav>
          </div>
        </footer>
      )}

      {/* Botão flutuante de WhatsApp */}
      {!thumbnail && !contactHidden && activeDoc.floatingWhatsApp.enabled ? (
        floatingWhatsAppHref ? (
          <a
            href={floatingWhatsAppHref}
            target="_blank"
            rel="noreferrer"
            className={`${
              isEditorPreview ? "sticky right-5 bottom-5 z-30 ml-auto mr-5 w-fit" : "fixed right-5 bottom-5 z-40"
            } inline-flex min-h-12 items-center gap-2 rounded-full bg-[#15805c] px-5 text-[14px] font-semibold text-white shadow-lg transition-transform hover:-translate-y-0.5`}
          >
            WhatsApp
          </a>
        ) : isEditorPreview ? (
          <span
            className="sticky right-5 bottom-5 z-30 ml-auto mr-5 inline-flex min-h-11 w-fit items-center rounded-full border border-dashed border-(--sp-ink)/45 bg-(--sp-surface) px-4 text-xs text-(--sp-muted)"
          >
            Botão flutuante · WhatsApp pendente
          </span>
        ) : null
      ) : null}
    </>
  );

  const motionAttr = usesPortfolioRuntime
    ? thumbnail
      ? "off"
      : activeDoc.theme.motionLevel ?? "expressive"
    : undefined;

  return (
    <div
      data-site-thumbnail={thumbnail ? "true" : undefined}
      data-editor-preview={isEditorPreview && usesPortfolioRuntime ? "true" : undefined}
      data-motion-level={motionAttr}
      className={
        thumbnail
          ? "comas-site-root @container relative w-full [color-scheme:light]"
          : `comas-site-root @container relative min-h-dvh w-full [color-scheme:light]${hasStickyPortfolioSection ? " pdc-sticky-host" : ""}`
      }
      style={resolvedTheme.cssVars as CSSProperties}
    >
      {usesPortfolioRuntime ? (
        <SitePortfolioProvider
          projects={activeDoc.projects}
          configuredMotion={activeDoc.theme.motionLevel ?? "expressive"}
          isEditorPreview={isEditorPreview}
          thumbnail={thumbnail}
        >
          {rootInner}
        </SitePortfolioProvider>
      ) : (
        rootInner
      )}
    </div>
  );
}
