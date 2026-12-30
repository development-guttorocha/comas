/* eslint-disable @next/next/no-img-element -- dynamic user-uploaded/remote media on published pages. */
import type { CSSProperties, ReactNode } from "react";
import { NOTEBOOK_WAVE_PATHS, type ResolvedBlockEffect } from "@/lib/site/effects";
import { plainSiteText, type SitePage } from "@/lib/site/model";
import {
  isSafeGoogleMapsUrl,
  type SiteBlock,
  type SiteContactBlock,
  type SiteContentBlock,
  type SiteCtaLink,
  type SiteFaqBlock,
  type SiteGalleryBlock,
  type SiteHeroBlock,
  type SiteMediaRef,
  type SiteOfferBlockItem,
  type SiteOffersBlock,
  type SiteProofBlock,
  type SiteProofItem,
  type SiteStudioFeedBlock,
  type SiteSurface,
  type SiteTrustBadge,
} from "@/lib/site/schema";
import { resolveStudioFeedPosts, type SitePostPreview } from "@/lib/site/studioFeed";
import { visibleSiteDescription } from "@/lib/site/previewCopy";
import { offerEmailHref } from "@/lib/site/publishReadiness";
import { buildOfferWhatsAppMessage, resolvePilotCtaLabel, resolveSiteCtaHref } from "@/lib/site/whatsapp";
import {
  PortfolioContactPoster,
  PortfolioExhibition,
  PortfolioHeroFan,
  PortfolioManifesto,
  PortfolioProcessStack,
  PortfolioServices,
} from "./PortfolioBlocks";
import SiteAmbientShader from "./SiteAmbientShader";
import SiteImageCompare from "./SiteImageCompare";
import { MarkedSiteText, SitePicture, displayFont, externalLinkProps, instagramProfileUrl, mediaImgProps } from "./shared";

export const refinedContainer = "mx-auto w-full max-w-[1120px] px-4 @xl:px-6 @4xl:px-8";

/** A contrast band rewrites the tokens, so every block reads well on it without knowing where it is. */
export function refinedSurfaceStyle(surface: SiteSurface): CSSProperties | undefined {
  if (surface === "soft") return { backgroundColor: "var(--sp-soft)" };
  if (surface !== "contrast") return undefined;
  const mix = (share: number) => `color-mix(in srgb, var(--sp-on-band) ${share}%, var(--sp-band))`;
  return {
    backgroundColor: "var(--sp-band)",
    color: "var(--sp-on-band)",
    "--sp-ink": "var(--sp-on-band)",
    "--sp-muted": mix(84),
    "--sp-line": mix(30),
    "--sp-surface": mix(8),
    "--sp-panel": mix(14),
    "--sp-fill": "var(--sp-on-band)",
    "--sp-on-fill": "var(--sp-band)",
  } as CSSProperties;
}

/** Space above and below a block. Neighbours on the same background share one gap instead of adding two. */
export function refinedPadding(block: SiteBlock, previous: SiteBlock | undefined): string {
  if (block.type === "hero" && (block.variant === "cinema" || block.variant === "editorial_fan")) return "";
  if (
    (block.type === "gallery" && block.variant === "showcase_rail") ||
    (block.type === "content" && (block.variant === "manifesto" || block.variant === "process_stack")) ||
    (block.type === "offers" && block.variant === "accordion_list") ||
    (block.type === "contact" && block.variant === "poster")
  ) {
    return "";
  }
  if (block.type === "hero" && !previous) return "pt-9 pb-12 @3xl:pt-16 @3xl:pb-20";
  const flows = previous?.surface === block.surface;
  return `${flows ? "pt-0" : "pt-12 @3xl:pt-20"} pb-12 @3xl:pb-20`;
}

type Shared = {
  pad: string;
  brand: string;
  effectiveWhatsApp: string;
  isEditorPreview: boolean;
  isPilot?: boolean;
  pilotFallbackEmail?: string;
  pilotContactChannel?: "whatsapp" | "email" | "none";
};

const bodyText = "m-0 text-[16px] leading-[1.6] text-(--sp-muted)";
const buttonBase =
  "inline-flex min-h-12 max-w-full items-center justify-center rounded-[var(--sp-radius-btn)] px-5 py-2.5 text-center text-[16px] leading-tight font-semibold transition-opacity hover:opacity-85";
const primaryButton = `${buttonBase} bg-(--sp-fill) text-(--sp-on-fill)`;
const secondaryButton = `${buttonBase} border border-current text-(--sp-ink)`;
const textLink =
  "inline-flex min-h-11 items-center text-[16px] font-semibold text-(--sp-ink) underline decoration-1 underline-offset-[5px] hover:decoration-2";

function Media({
  media,
  fallbackAlt,
  className,
  defaultPosition,
}: {
  media: SiteMediaRef;
  fallbackAlt: string;
  className: string;
  defaultPosition?: string;
}) {
  return (
    <SitePicture
      media={media}
      fallbackAlt={fallbackAlt}
      className={className}
      defaultPosition={defaultPosition}
    />
  );
}

function TrustBadge({ badge, onDark = false }: { badge?: SiteTrustBadge; onDark?: boolean }) {
  if (!badge || badge.enabled === false) return null;
  if (!badge.metric.trim() && !badge.label.trim()) return null;
  const avatars = badge.avatars?.slice(0, 3) ?? [];

  return (
    <div className="inline-flex flex-wrap items-center gap-3">
      <div className="flex items-center" aria-hidden="true">
        {avatars.length > 0
          ? avatars.map((avatar, idx) => (
              <img
                key={`${avatar.url}-${idx}`}
                src={avatar.url}
                alt=""
                className={`-ml-2.5 h-8 w-8 rounded-full border-2 object-cover first:ml-0 ${
                  onDark ? "border-[#1D1712]" : "border-(--sp-bg)"
                }`}
              />
            ))
          : [0, 1, 2].map(idx => (
              <span
                key={idx}
                className={`-ml-2.5 grid h-8 w-8 place-items-center rounded-full border-2 first:ml-0 ${
                  onDark
                    ? "border-[#1D1712] bg-white/20 text-white"
                    : "border-(--sp-bg) bg-(--sp-soft) text-(--sp-ink)"
                }`}
              >
                <svg viewBox="0 0 16 16" fill="currentColor" className="h-4 w-4 opacity-80">
                  <circle cx="8" cy="5.5" r="2.75" />
                  <path d="M3 13.5c.6-2.4 2.5-3.8 5-3.8s4.4 1.4 5 3.8Z" />
                </svg>
              </span>
            ))}
      </div>
      <div className={`text-[13.5px] leading-[1.35] ${onDark ? "text-white/90" : "text-(--sp-muted)"}`}>
        {badge.metric.trim() ? (
          <strong className={`block font-semibold ${onDark ? "text-white" : "text-(--sp-ink)"}`}>
            {badge.metric}
          </strong>
        ) : null}
        {badge.label.trim() ? <span>{badge.label}</span> : null}
      </div>
    </div>
  );
}

function Button({
  cta,
  defaultMessage,
  shared,
  secondary = false,
}: {
  cta?: SiteCtaLink;
  defaultMessage: string;
  shared: Shared;
  secondary?: boolean;
}) {
  if (!cta?.label.trim()) return null;
  const href = resolveSiteCtaHref({
    href: cta.href,
    whatsappMessage: cta.whatsappMessage,
    defaultMessage,
    effectiveWhatsApp: shared.effectiveWhatsApp,
    fallbackEmail: shared.pilotFallbackEmail,
    pilotContactChannel: shared.pilotContactChannel,
  });
  const displayLabel = shared.isPilot
    ? resolvePilotCtaLabel(cta.label, href, shared.pilotContactChannel)
    : cta.label;
  if (!href) return shared.isEditorPreview ? <PendingButton label={displayLabel} isPilot={shared.isPilot} /> : null;
  return (
    <a href={href} {...externalLinkProps(href)} className={secondary ? secondaryButton : primaryButton}>
      {displayLabel}
    </a>
  );
}

function PendingButton({ label, isPilot }: { label: string; isPilot?: boolean }) {
  return (
    <span className={`${buttonBase} border border-dashed border-current opacity-75`}>
      {label} {isPilot ? "(contato pendente)" : "(falta o WhatsApp)"}
    </span>
  );
}

function Heading({
  title,
  eyebrow,
  dualVoice = false,
  children,
}: {
  title: string;
  eyebrow?: string;
  dualVoice?: boolean;
  children?: ReactNode;
}) {
  if (!title.trim() && !eyebrow?.trim() && !children) return null;
  return (
    <div className="grid content-start justify-items-start gap-3">
      {eyebrow?.trim() ? <p className="m-0 text-[16px] font-semibold text-(--sp-muted)">{eyebrow}</p> : null}
      {title.trim() ? (
        <h2
          className={`${displayFont} m-0 max-w-[24ch] text-[28px] leading-[1.14] font-normal tracking-[-0.015em] text-balance @3xl:text-[40px]`}
        >
          <MarkedSiteText text={title} dualVoice={dualVoice} />
        </h2>
      ) : null}
      {children}
    </div>
  );
}

function EmptyBlock({ pad, title, children }: { pad: string; title: string; children: ReactNode }) {
  return (
    <section className={`${refinedContainer} grid gap-6 ${pad}`}>
      <Heading title={title} />
      <p className="m-0 rounded-[var(--sp-radius-card)] border border-dashed border-current/40 p-5 text-[16px] text-(--sp-muted)">
        {children}
      </p>
    </section>
  );
}

function NotebookLines({ effect, className }: { effect: ResolvedBlockEffect; className: string }) {
  return (
    <svg
      aria-hidden
      focusable="false"
      data-effect={effect}
      viewBox="0 0 480 360"
      preserveAspectRatio="xMidYMid slice"
      className={`sp-lines block w-full ${className}`}
    >
      {NOTEBOOK_WAVE_PATHS.map((path, row) => (
        <path key={row} d={path} pathLength={1} style={{ "--row": row } as CSSProperties} />
      ))}
    </svg>
  );
}

function Hero({
  block,
  shared,
  effect,
  groupCredential,
  navItems,
  homeHref,
}: {
  block: SiteHeroBlock;
  shared: Shared;
  effect?: ResolvedBlockEffect;
  groupCredential?: boolean;
  navItems?: ReadonlyArray<{ label: string; href: string }>;
  homeHref?: string;
}) {
  const {
    eyebrow,
    brandLabel,
    megaWord,
    credential,
    title,
    subtitle,
    image,
    primaryCta,
    secondaryCta,
    floatingCard,
    steps,
    showStepBar,
    trustBadge,
    staticOnly,
  } = block.props;
  const effectiveOrnament = staticOnly ? undefined : effect;
  const shouldGroupCredential = Boolean(groupCredential || block.variant === "split_warm");
  const credentialParts = shouldGroupCredential && credential
    ? /^(.*?)(CRP +[0-9]+(?:[-/][0-9]+)+)(.*)$/u.exec(credential)
    : null;
  const fallbackAlt = plainSiteText(title) || shared.brand;

  if (block.variant === "editorial_fan") {
    return (
      <PortfolioHeroFan
        block={block}
        brand={shared.brand}
        navItems={navItems}
        homeHref={homeHref}
        effectiveWhatsApp={shared.effectiveWhatsApp}
        fallbackEmail={shared.pilotFallbackEmail}
        pilotContactChannel={shared.pilotContactChannel}
        isPilot={shared.isPilot}
        isEditorPreview={shared.isEditorPreview}
      />
    );
  }

  if (block.variant === "cinema") {
    const navCtaHref = primaryCta.label.trim()
      ? resolveSiteCtaHref({
          href: primaryCta.href,
          whatsappMessage: primaryCta.whatsappMessage,
          defaultMessage: "Olá! Vim pelo site e gostaria de mais informações.",
          effectiveWhatsApp: shared.effectiveWhatsApp,
          fallbackEmail: shared.pilotFallbackEmail,
          pilotContactChannel: shared.pilotContactChannel,
        })
      : null;
    const navCtaLabel = shared.isPilot
      ? resolvePilotCtaLabel(primaryCta.label, navCtaHref, shared.pilotContactChannel)
      : primaryCta.label;
    const secondaryHref = secondaryCta?.label.trim()
      ? resolveSiteCtaHref({
          href: secondaryCta.href,
          whatsappMessage: secondaryCta.whatsappMessage,
          defaultMessage: "Olá! Vim pelo site e gostaria de falar no WhatsApp.",
          effectiveWhatsApp: shared.effectiveWhatsApp,
          fallbackEmail: shared.pilotFallbackEmail,
          pilotContactChannel: shared.pilotContactChannel,
        })
      : null;
    const showFloat = floatingCard?.enabled !== false && Boolean(floatingCard?.title.trim() || floatingCard?.eyebrow.trim());
    const showSteps = showStepBar !== false && Boolean(steps?.length);
    const displayWord = shared.isPilot ? "" : megaWord?.trim() || brandLabel?.trim();
    const displayBrand = shared.isPilot ? shared.brand : brandLabel?.trim() || shared.brand;

    return (
      <section className="relative flex min-h-[540px] flex-col justify-between overflow-hidden bg-[#1D1712] text-white @3xl:min-h-[680px]">
        {image ? (
          <SitePicture
            media={image}
            fallbackAlt={fallbackAlt}
            defaultPosition="65% 24%"
            className="absolute inset-0 h-full w-full !rounded-none object-cover"
          />
        ) : null}
        {effectiveOrnament === "shader" ? <SiteAmbientShader opacity={0.28} /> : null}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(16,12,10,0.82) 0%, rgba(16,12,10,0.42) 52%, rgba(16,12,10,0.18) 100%), linear-gradient(180deg, rgba(16,12,10,0.56) 0%, rgba(16,12,10,0.14) 34%, rgba(16,12,10,0.8) 100%)",
          }}
        />

        <header className="relative z-[3]">
          <div className={`${refinedContainer} flex items-center justify-between gap-4 py-5 @3xl:py-6`}>
            {displayBrand ? (
              <a
                href={homeHref || "#"}
                className={`${displayFont} min-w-0 truncate text-[17px] tracking-[0.18em] uppercase text-white`}
              >
                {displayBrand}
              </a>
            ) : <span />}
            {navItems?.length ? (
              <nav aria-label="Navegação principal" className="hidden items-center gap-6 text-[14px] font-medium text-white/90 @4xl:flex">
                {navItems.slice(0, 4).map(item => (
                  <a
                    key={`${item.href}-${item.label}`}
                    href={item.href}
                    {...externalLinkProps(item.href)}
                    className="transition-opacity hover:text-white hover:opacity-85"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            ) : null}
            {navCtaHref ? (
              <a
                href={navCtaHref}
                {...externalLinkProps(navCtaHref)}
                className="inline-flex min-h-10 shrink-0 items-center rounded-[var(--sp-radius-btn)] bg-white px-4 py-2 text-[13px] font-semibold text-[#181412] transition-opacity hover:opacity-90"
              >
                {navCtaLabel}
              </a>
            ) : shared.isEditorPreview && primaryCta.label.trim() ? (
              <PendingButton label={navCtaLabel} isPilot={shared.isPilot} />
            ) : null}
          </div>
        </header>

        <div className={`relative z-[3] ${refinedContainer} grid gap-6 py-8 @3xl:grid-cols-[minmax(0,1fr)_auto] @3xl:items-center @3xl:py-12`}>
          <div className="grid max-w-[30rem] justify-items-start gap-4">
            {eyebrow.trim() ? <p className="m-0 text-[13px] font-semibold tracking-[0.06em] uppercase text-white/85">{eyebrow}</p> : null}
            {subtitle.trim() ? <p className="m-0 text-[16px] leading-[1.6] text-white/92">{subtitle}</p> : null}
            <div className="flex flex-wrap gap-3">
              {secondaryHref && secondaryCta ? (
                <a
                  href={secondaryHref}
                  {...externalLinkProps(secondaryHref)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-[var(--sp-radius-btn)] border border-white/40 bg-black/35 px-5 py-2.5 text-[14px] font-semibold text-white backdrop-blur-sm transition-opacity hover:opacity-90"
                >
                  {shared.isPilot
                    ? resolvePilotCtaLabel(secondaryCta.label, secondaryHref, shared.pilotContactChannel)
                    : secondaryCta.label}
                </a>
              ) : null}
            </div>
            <TrustBadge badge={trustBadge} onDark />
          </div>

          {showFloat && floatingCard ? (
            <div className="inline-flex max-w-[290px] items-center gap-3 self-start rounded-[var(--sp-radius-card)] border border-white/25 bg-black/50 p-2.5 pr-4 text-white backdrop-blur-md">
              {floatingCard.image ? (
                <img
                  {...mediaImgProps(floatingCard.image)}
                  alt={floatingCard.image.alt || floatingCard.title}
                  className="h-11 w-11 shrink-0 rounded-[var(--sp-radius-media)] object-cover"
                />
              ) : null}
              <div className="min-w-0">
                {floatingCard.eyebrow ? <small className="block truncate text-[12px] text-white/80">{floatingCard.eyebrow}</small> : null}
                {floatingCard.title ? <strong className="block truncate text-[14px] font-semibold text-white">{floatingCard.title}</strong> : null}
              </div>
            </div>
          ) : null}
        </div>

        <div className={`relative z-[3] ${refinedContainer} grid gap-4 pb-7 @3xl:pb-9`}>
          <div className="flex flex-col items-start justify-between gap-3 @3xl:flex-row @3xl:items-end @3xl:gap-8">
            {displayWord ? (
              <p
                aria-hidden={Boolean(title.trim())}
                className={`${displayFont} m-0 text-[clamp(44px,12cqi,128px)] leading-[0.9] font-normal tracking-[0.02em] text-white/95`}
              >
                {displayWord}
              </p>
            ) : null}
            {title.trim() ? (
              <h1
                className={`${displayFont} m-0 font-normal text-balance text-white ${
                  displayWord
                    ? "max-w-[22ch] text-[22px] leading-[1.22] @3xl:text-[28px]"
                    : "max-w-[16ch] text-[clamp(2rem,8cqi,3.25rem)] leading-[1.06]"
                }`}
              >
                <MarkedSiteText text={title} dualVoice />
              </h1>
            ) : null}
          </div>

          {showSteps && steps ? (
            <ul className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-2 border-t border-white/25 p-0 pt-3.5 text-[13px] text-white/90 @3xl:grid-cols-4">
              {steps.map((step, i) => (
                <li key={`${step}-${i}`} className="truncate">
                  {step}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </section>
    );
  }

  const hasResolvedButton = (cta?: SiteCtaLink) =>
    Boolean(
      cta?.label.trim() &&
        (shared.isEditorPreview ||
          resolveSiteCtaHref({
            href: cta.href,
            whatsappMessage: cta.whatsappMessage,
            defaultMessage: "Olá!",
            effectiveWhatsApp: shared.effectiveWhatsApp,
            fallbackEmail: shared.pilotFallbackEmail,
            pilotContactChannel: shared.pilotContactChannel,
          })),
    );
  const showButtonsRow = hasResolvedButton(primaryCta) || hasResolvedButton(secondaryCta);

  if (block.variant === "split_warm" || block.variant === "split_card") {
    const isArch = block.variant === "split_warm";
    const showFloat =
      !isArch &&
      floatingCard?.enabled !== false &&
      Boolean(floatingCard?.eyebrow.trim() || floatingCard?.title.trim());

    const copy = (
      <div className="grid justify-items-start gap-5">
        {eyebrow.trim() ? (
          <p className="m-0 inline-flex w-fit rounded-full bg-(--sp-soft) px-3.5 py-1.5 text-[13px] font-semibold text-(--sp-ink)">
            {eyebrow}
          </p>
        ) : null}
        {credential ? (
          <p className="m-0 min-w-0 text-[15px] font-semibold wrap-anywhere text-(--sp-ink)">
            {credentialParts ? <>{credentialParts[1]}<span className="whitespace-nowrap">{credentialParts[2]}</span>{credentialParts[3]}</> : credential}
          </p>
        ) : null}
        {title.trim() ? (
          <h1
            className={`${displayFont} m-0 max-w-[16ch] text-[clamp(2rem,8cqi,2.5rem)] leading-[1.06] font-normal tracking-[-0.02em] text-balance @3xl:text-[50px] @5xl:text-[58px]`}
          >
            <MarkedSiteText text={title} dualVoice />
          </h1>
        ) : null}
        {subtitle ? <p className="m-0 max-w-[46ch] text-[17px] leading-[1.6] text-(--sp-muted) @3xl:text-[18px]">{subtitle}</p> : null}
        {showButtonsRow ? (
          <div className="mt-1 flex flex-wrap gap-3">
            <Button cta={primaryCta} defaultMessage="Olá! Vim pelo site e gostaria de mais informações." shared={shared} />
            <Button cta={secondaryCta} defaultMessage="Olá! Vim pelo site e gostaria de falar no WhatsApp." shared={shared} secondary />
          </div>
        ) : null}
        <TrustBadge badge={trustBadge} />
      </div>
    );

    const mediaBlock = image ? (
      <div className="relative">
        {effectiveOrnament === "motion" ? (
          <div className="relative overflow-hidden rounded-[var(--sp-radius-card)]">
            <NotebookLines effect={effectiveOrnament} className="absolute inset-0 h-full" />
            <div className="relative p-[7%]">
              <Media
                media={image}
                fallbackAlt={fallbackAlt}
                defaultPosition={isArch ? "50% 20%" : undefined}
                className={
                  isArch
                    ? "aspect-[4/4.5] object-cover !rounded-t-[240px] !rounded-b-[var(--sp-radius-media)]"
                    : "aspect-[4/3.3] object-cover"
                }
              />
            </div>
          </div>
        ) : (
          <Media
            media={image}
            fallbackAlt={fallbackAlt}
            defaultPosition={isArch ? "50% 20%" : undefined}
            className={
              isArch
                ? "aspect-[4/4.5] object-cover !rounded-t-[240px] !rounded-b-[var(--sp-radius-media)]"
                : "aspect-[4/3.3] object-cover"
            }
          />
        )}
        {showFloat && floatingCard ? (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-[var(--sp-radius-card)] border border-(--sp-line) bg-(--sp-surface) px-4 py-3 text-(--sp-ink) shadow-[0_14px_32px_rgba(0,0,0,0.12)] @xl:absolute @xl:right-4 @xl:bottom-4 @xl:left-4 @xl:mt-0 @3xl:right-auto @3xl:min-w-[240px]">
            <div className="min-w-0">
              {floatingCard.eyebrow ? (
                <small className="block truncate text-[12px] font-semibold tracking-[0.04em] uppercase text-(--sp-accent)">
                  {floatingCard.eyebrow}
                </small>
              ) : null}
              {floatingCard.title ? (
                <strong className="block truncate text-[14.5px] font-bold text-(--sp-ink)">
                  {floatingCard.title}
                </strong>
              ) : null}
            </div>
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#22A06B]" />
          </div>
        ) : null}
      </div>
    ) : effectiveOrnament ? (
      <NotebookLines effect={effectiveOrnament} className="aspect-[16/9] rounded-[var(--sp-radius-card)] @4xl:aspect-[1/1]" />
    ) : null;

    return (
      <section
        className={`${refinedContainer} grid gap-8 @3xl:gap-12 ${shared.pad} ${
          mediaBlock ? "@4xl:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] @4xl:items-center @4xl:gap-14" : ""
        }`}
      >
        {copy}
        {mediaBlock}
      </section>
    );
  }

  const centered = block.variant === "editorial";
  const hasArt = Boolean(image || effect);

  const copy = (
    <div className={`grid gap-5 ${centered ? "mx-auto max-w-[46rem] justify-items-center text-center" : "justify-items-start"}`}>
      {eyebrow.trim() ? <p className="m-0 text-[16px] font-semibold text-(--sp-muted)">{eyebrow}</p> : null}
      {credential ? (
        <p className={`m-0 text-[16px] font-semibold${groupCredential ? " min-w-0 wrap-anywhere" : ""}`}>
          {credentialParts ? <>{credentialParts[1]}<span className="whitespace-nowrap">{credentialParts[2]}</span>{credentialParts[3]}</> : credential}
        </p>
      ) : null}
      {title.trim() ? (
        <h1
          className={`${displayFont} m-0 max-w-[16ch] text-[clamp(2rem,10cqi,2.5rem)] leading-[1.06] font-normal tracking-[-0.02em] text-balance @3xl:text-[52px] @5xl:text-[62px]`}
        >
          <MarkedSiteText text={title} />
        </h1>
      ) : null}
      {subtitle ? <p className="m-0 max-w-[46ch] text-[18px] leading-[1.5] text-(--sp-muted) @3xl:text-[20px]">{subtitle}</p> : null}
      {showButtonsRow ? (
        <div className={`mt-1 flex flex-wrap gap-3 ${centered ? "justify-center" : ""}`}>
          <Button cta={primaryCta} defaultMessage="Olá! Vim pelo site e gostaria de mais informações." shared={shared} />
          <Button cta={secondaryCta} defaultMessage="Olá! Vim pelo site e gostaria de falar no WhatsApp." shared={shared} secondary />
        </div>
      ) : null}
      <TrustBadge badge={trustBadge} />
    </div>
  );

  // The lines stay inside the illustration area, so the title and the button always sit on plain paper.
  const art = !hasArt ? null : effect && image ? (
    <div className="relative overflow-hidden rounded-[var(--sp-radius-card)]">
      <NotebookLines effect={effect} className="absolute inset-0 h-full" />
      <div className="relative p-[9%]">
        <Media media={image} fallbackAlt={fallbackAlt} className={`object-cover ${centered ? "aspect-[16/9]" : "aspect-[5/4] @4xl:aspect-[4/5]"}`} />
      </div>
    </div>
  ) : effect ? (
    <NotebookLines
      effect={effect}
      className={`rounded-[var(--sp-radius-card)] ${centered ? "aspect-[16/7]" : "aspect-[16/9] @4xl:aspect-[1/1]"}`}
    />
  ) : (
    <Media
      media={image!}
      fallbackAlt={fallbackAlt}
      className={`object-cover ${centered ? "aspect-[4/5] @xl:aspect-[16/9]" : "aspect-[5/4] @4xl:aspect-[4/5]"}`}
    />
  );

  return (
    <section
      className={`${refinedContainer} grid gap-9 @3xl:gap-12 ${shared.pad} ${
        centered || !hasArt ? "" : "@4xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] @4xl:items-center @4xl:gap-16"
      }`}
    >
      {copy}
      {art}
    </section>
  );
}

function Content({ block, shared }: { block: SiteContentBlock; shared: Shared }) {
  const {
    eyebrow,
    title,
    subtitle,
    body,
    image,
    watermark,
    showWatermark,
    collageImages = [],
    cta,
    trustBadge,
    frameless,
    badges,
    steps = [],
  } = block.props;
  if (
    !title.trim() &&
    !body.trim() &&
    !image &&
    steps.length === 0 &&
    badges.length === 0 &&
    collageImages.length === 0 &&
    !cta?.label.trim()
  ) {
    return <EmptyBlock pad={shared.pad} title="Conteúdo">Escreva um título ou texto no painel ao lado. Vazio, este bloco não aparece no site.</EmptyBlock>;
  }

  if (block.variant === "manifesto") {
    return <PortfolioManifesto block={block} />;
  }

  if (block.variant === "process_stack") {
    return <PortfolioProcessStack block={block} />;
  }

  if (block.variant === "collage") {
    const showWm = showWatermark !== false && Boolean(watermark?.trim());
    const slotClass = [
      "@4xl:col-start-1 @4xl:row-start-1 @4xl:max-w-[150px] @4xl:justify-self-start @4xl:-translate-y-4",
      "@4xl:col-start-3 @4xl:row-start-1 @4xl:max-w-[145px] @4xl:justify-self-end @4xl:-translate-y-2",
      "@4xl:col-start-1 @4xl:row-start-2 @4xl:max-w-[160px] @4xl:justify-self-end",
      "@4xl:col-start-3 @4xl:row-start-2 @4xl:max-w-[145px] @4xl:justify-self-start",
    ];
    return (
      <section className={`relative overflow-hidden ${shared.pad}`}>
        {showWm ? (
          <div
            aria-hidden="true"
            className={`${displayFont} pointer-events-none absolute inset-0 grid place-items-center select-none text-[clamp(72px,18cqi,210px)] leading-none tracking-[0.06em] text-(--sp-ink) opacity-[0.045]`}
          >
            {watermark}
          </div>
        ) : null}
        <div className={`relative z-[2] ${refinedContainer}`}>
          <div className="grid grid-cols-1 items-center gap-7 @4xl:grid-cols-[200px_minmax(0,1fr)_200px] @4xl:gap-8">
            {collageImages.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 @sm:grid-cols-3 @4xl:contents">
                {collageImages.slice(0, 4).map((item, idx) => (
                  <figure key={item.id} className={`m-0 ${slotClass[idx] ?? ""}`}>
                    <Media
                      media={item.image}
                      fallbackAlt={item.caption || plainSiteText(title) || "Detalhe"}
                      className="aspect-square object-cover"
                    />
                    {item.caption ? (
                      <figcaption className="mt-1.5 text-[12.5px] leading-[1.35] text-(--sp-muted)">{item.caption}</figcaption>
                    ) : null}
                  </figure>
                ))}
              </div>
            ) : null}

            <div className="mx-auto grid max-w-[34rem] justify-items-center gap-5 text-center @4xl:col-start-2 @4xl:row-span-2">
              {eyebrow.trim() ? <p className="m-0 text-[15px] font-semibold text-(--sp-muted)">{eyebrow}</p> : null}
              {title.trim() ? (
                <h2 className={`${displayFont} m-0 text-[28px] leading-[1.15] font-normal text-balance @3xl:text-[38px]`}>
                  <MarkedSiteText text={title} dualVoice />
                </h2>
              ) : null}
              {body ? <p className="m-0 text-[17px] leading-[1.7] whitespace-pre-line text-(--sp-ink)">{body}</p> : null}
              <Button cta={cta} defaultMessage="Olá! Vim pelo site e gostaria de saber mais." shared={shared} />
              <div className="@4xl:hidden">
                <TrustBadge badge={trustBadge} />
              </div>
            </div>

            {trustBadge && trustBadge.enabled !== false && (trustBadge.metric || trustBadge.label) ? (
              <div className="hidden @4xl:col-start-3 @4xl:row-start-2 @4xl:flex @4xl:justify-end">
                <TrustBadge badge={trustBadge} />
              </div>
            ) : null}
          </div>
        </div>
      </section>
    );
  }

  if (block.variant === "bento") {
    const hasWide = steps.some(s => s.span === "wide");
    const isContrastSurface = block.surface === "contrast";
    const wideSurfaceStyle = isContrastSurface
      ? ({
          backgroundColor: "var(--sp-on-band)",
          color: "var(--sp-band)",
          "--sp-muted": "color-mix(in srgb, var(--sp-band) 82%, var(--sp-on-band))",
        } as CSSProperties)
      : ({
          backgroundColor: "var(--sp-band)",
          color: "var(--sp-on-band)",
          "--sp-muted": "color-mix(in srgb, var(--sp-on-band) 86%, var(--sp-band))",
        } as CSSProperties);

    return (
      <section className={`${refinedContainer} grid gap-8 @4xl:gap-10 ${shared.pad}`}>
        <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] @3xl:items-end @3xl:gap-8">
          <Heading title={title} eyebrow={eyebrow} dualVoice />
          {subtitle?.trim() ? (
            <p className="m-0 max-w-[38ch] text-[16px] leading-[1.6] text-(--sp-muted) @3xl:justify-self-end">{subtitle}</p>
          ) : steps.length > 0 && body.trim() ? (
            <p className="m-0 max-w-[38ch] text-[16px] leading-[1.6] text-(--sp-muted) @3xl:justify-self-end">{body}</p>
          ) : null}
        </div>
        {steps.length > 0 && subtitle?.trim() && body.trim() ? (
          <p className="m-0 max-w-[65ch] text-[17px] leading-[1.65] whitespace-pre-line text-(--sp-muted)">{body}</p>
        ) : null}
        {steps.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-2">
            {steps.map((step, idx) => {
              const isWide = step.span === "wide" || (!hasWide && steps.length === 3 && idx === 0);
              return (
                <article
                  key={step.id}
                  style={isWide ? wideSurfaceStyle : undefined}
                  className={`flex flex-col justify-between gap-3 ${
                    isWide
                      ? "rounded-[var(--sp-radius-card)] p-6 @3xl:col-span-2 @3xl:grid @3xl:grid-cols-[1.1fr_1fr] @3xl:items-end @3xl:gap-8 @3xl:p-8"
                      : frameless
                        ? "border-t border-(--sp-line) pt-5 pb-2"
                        : "rounded-[var(--sp-radius-card)] border border-(--sp-line) bg-(--sp-surface) p-6"
                  }`}
                >
                  <div>
                    {step.tag ? (
                      <span
                        className={`block text-[12px] font-semibold tracking-[0.06em] uppercase ${
                          isWide ? "opacity-90" : "text-(--sp-accent)"
                        }`}
                      >
                        {step.tag}
                      </span>
                    ) : null}
                    <h3 className={`${displayFont} m-0 mt-1.5 text-[23px] leading-[1.2] font-normal`}>{step.title}</h3>
                  </div>
                  {step.description ? <p className="m-0 text-[15px] leading-[1.6] text-(--sp-muted)">{step.description}</p> : null}
                </article>
              );
            })}
          </div>
        ) : body.trim() ? (
          <p className="m-0 max-w-[65ch] text-[17px] leading-[1.65] whitespace-pre-line text-(--sp-muted)">{body}</p>
        ) : null}
      </section>
    );
  }

  const split = block.variant === "split" && image;

  const details = (
    <div className="grid max-w-[65ch] content-start gap-7">
      {body ? <p className="m-0 text-[17px] leading-[1.65] whitespace-pre-line text-(--sp-muted)">{body}</p> : null}
      {steps.length > 0 ? (
        <ol className="m-0 grid list-none p-0">
          {steps.map((step, i) => (
            <li key={step.id} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-2 border-t border-(--sp-line) py-4">
              <span aria-hidden className={`${displayFont} text-[22px] leading-[1.25]`}>{i + 1}</span>
              <div className="grid gap-1">
                <h3 className="m-0 text-[17px] leading-[1.4] font-semibold">{step.title}</h3>
                {step.description ? <p className={bodyText}>{step.description}</p> : null}
              </div>
            </li>
          ))}
        </ol>
      ) : null}
      {badges.length > 0 ? (
        <ul aria-label="Destaques" className="m-0 flex list-none flex-wrap gap-x-5 gap-y-2 p-0">
          {badges.map((badge, i) => (
            <li key={`${badge}-${i}`} className="border-b border-current pb-0.5 text-[16px] font-semibold">{badge}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );

  if (split) {
    return (
      <section className={`${refinedContainer} grid gap-8 @4xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] @4xl:items-center @4xl:gap-16 ${shared.pad}`}>
        <div className="grid gap-6">
          <Heading title={title} eyebrow={eyebrow} />
          {details}
        </div>
        <Media media={image} fallbackAlt={plainSiteText(title) || "Imagem"} className="aspect-[4/3] object-cover @4xl:aspect-[4/5]" />
      </section>
    );
  }
  return (
    <section className={`${refinedContainer} grid gap-6 @4xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] @4xl:gap-16 ${shared.pad}`}>
      <Heading title={title} eyebrow={eyebrow} />
      {details}
    </section>
  );
}

function OfferFacts({ item }: { item: SiteOfferBlockItem }) {
  if (!item.tags?.length) return null;
  return (
    <ul aria-label="Formato, data e duração" className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-[16px] font-semibold">
      {item.tags.map((tag, i) => <li key={`${tag}-${i}`}>{tag}</li>)}
    </ul>
  );
}

function Offers({ block, shared, email }: { block: SiteOffersBlock; shared: Shared; email?: string }) {
  const { eyebrow, title, subtitle, frameless, footerCta, items } = block.props;
  if (items.length === 0) {
    return <EmptyBlock pad={shared.pad} title={title}>Adicione ofertas ou serviços no painel ao lado. Sem itens, este bloco não aparece no site.</EmptyBlock>;
  }

  const resolveHref = (item: SiteOfferBlockItem) =>
    resolveSiteCtaHref({
      href: item.ctaHref,
      whatsappMessage: item.whatsappMessage,
      defaultMessage: buildOfferWhatsAppMessage(item.title, shared.brand),
      effectiveWhatsApp: shared.effectiveWhatsApp,
      fallbackEmail: shared.pilotFallbackEmail,
      pilotContactChannel: shared.pilotContactChannel,
    }) ?? (shared.isPilot ? null : offerEmailHref(email));
  const actionableItems = shared.isEditorPreview
    ? items
    : items.filter(item => Boolean(resolveHref(item)));

  const action = (item: SiteOfferBlockItem, className: string) => {
    const href = resolveHref(item);
    const rawLabel = item.ctaLabel || "Saber mais";
    const label = resolvePilotCtaLabel(rawLabel, href, shared.isPilot ? shared.pilotContactChannel : "email");
    if (!href) return shared.isEditorPreview ? <PendingButton label={label} isPilot={shared.isPilot} /> : null;
    return (
      <a href={href} {...externalLinkProps(href)} aria-label={`${label}: ${plainSiteText(item.title)}`} className={className}>
        {label}
      </a>
    );
  };

  if (block.variant === "accordion_list") {
    return (
      <PortfolioServices
        block={block}
        brand={shared.brand}
        effectiveWhatsApp={shared.effectiveWhatsApp}
        fallbackEmail={shared.pilotFallbackEmail}
        pilotContactChannel={shared.pilotContactChannel}
        isPilot={shared.isPilot}
        isEditorPreview={shared.isEditorPreview}
      />
    );
  }

  if (block.variant === "showcase") {
    const isFrameless = frameless !== false;
    const cols =
      items.length === 4 || (items.length >= 4 && items.length % 4 === 0)
        ? "@xl:grid-cols-2 @4xl:grid-cols-4"
        : items.length === 1
          ? "max-w-[26rem]"
          : "@xl:grid-cols-2 @4xl:grid-cols-3";

    return (
      <section className={`${refinedContainer} grid gap-7 @4xl:gap-10 ${shared.pad}`}>
        <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] @3xl:items-end @3xl:gap-8">
          <Heading title={title} eyebrow={eyebrow} dualVoice />
          {subtitle?.trim() ? (
            <p className="m-0 max-w-[38ch] text-[16px] leading-[1.6] text-(--sp-muted) @3xl:justify-self-end">{subtitle}</p>
          ) : null}
        </div>
        <ul className={`m-0 grid list-none gap-6 p-0 ${cols}`}>
          {items.map(item => (
            <li
              key={item.id}
              className={`flex flex-col gap-3 ${
                isFrameless
                  ? ""
                  : "rounded-[var(--sp-radius-card)] border border-(--sp-line) bg-(--sp-surface) p-4"
              }`}
            >
              {item.image ? (
                <Media media={item.image} fallbackAlt={plainSiteText(item.title)} className="aspect-[3/3.7] object-cover" />
              ) : (
                <div aria-hidden="true" className="aspect-[3/3.7] rounded-[var(--sp-radius-media)] bg-(--sp-soft)" />
              )}
              <div className="grid gap-1">
                {item.badge ? <span className="text-[12.5px] font-semibold text-(--sp-accent)">{item.badge}</span> : null}
                <h3 className={`${displayFont} m-0 text-[21px] leading-[1.2] font-normal`}>
                  <MarkedSiteText text={item.title} dualVoice />
                </h3>
                {visibleSiteDescription(item.description) ? <p className="m-0 text-[14.5px] leading-[1.5] text-(--sp-muted)">{visibleSiteDescription(item.description)}</p> : null}
              </div>
            </li>
          ))}
        </ul>
        {footerCta?.label.trim() ? (
          <div className="flex justify-center pt-2">
            <Button cta={footerCta} defaultMessage="Olá! Vim pelo site e gostaria de mais informações." shared={shared} />
          </div>
        ) : null}
      </section>
    );
  }

  if (block.variant === "list") {
    if (actionableItems.length === 0 && !shared.isEditorPreview) return null;
    return (
      <section className={`${refinedContainer} grid gap-7 @4xl:gap-10 ${shared.pad}`}>
        <Heading title={title} eyebrow={eyebrow} />
        <ul className="m-0 grid list-none border-b border-(--sp-line) p-0">
          {actionableItems.map(item => (
            <li
              key={item.id}
              className="grid gap-4 border-t border-(--sp-line) py-6 @3xl:grid-cols-[minmax(0,1fr)_auto] @3xl:items-center @3xl:gap-10"
            >
              <div className="grid gap-2">
                <h3 className={`${displayFont} m-0 text-[22px] leading-[1.25] font-normal @3xl:text-[25px]`}>
                  <MarkedSiteText text={item.title} />
                </h3>
                {item.badge ? <p className="m-0 text-[16px] font-semibold">{item.badge}</p> : null}
                {visibleSiteDescription(item.description) ? <p className={`${bodyText} max-w-[60ch]`}>{visibleSiteDescription(item.description)}</p> : null}
                <OfferFacts item={item} />
              </div>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 @3xl:justify-end">
                {item.price ? <p className="m-0 text-[18px] font-semibold">{item.price}</p> : null}
                {action(item, item.featured ? primaryButton : secondaryButton)}
              </div>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  if (actionableItems.length === 0 && !shared.isEditorPreview) return null;
  const columns =
    actionableItems.length === 1 ? "max-w-[34rem]" : actionableItems.length % 3 === 0 ? "@2xl:grid-cols-2 @4xl:grid-cols-3" : "@2xl:grid-cols-2";
  const cardsFrameless = frameless === true;
  return (
    <section className={`${refinedContainer} grid gap-7 @4xl:gap-10 ${shared.pad}`}>
      <Heading title={title} eyebrow={eyebrow} />
      <ul className={`m-0 grid list-none gap-4 p-0 @4xl:gap-5 ${columns}`}>
        {actionableItems.map(item => (
          <li
            key={item.id}
            className={`flex flex-col gap-5 overflow-hidden ${
              cardsFrameless
                ? "py-2"
                : "rounded-[var(--sp-radius-card)] border border-(--sp-line) bg-(--sp-surface) p-5 @3xl:p-6"
            }`}
          >
            {item.image ? <Media media={item.image} fallbackAlt={plainSiteText(item.title)} className="aspect-[3/2] object-cover" /> : null}
            <div className="grid flex-1 content-start gap-2.5">
              {item.badge ? (
                <p className="m-0 w-fit rounded-[var(--sp-radius-chip)] bg-(--sp-panel,var(--sp-soft)) px-2.5 py-1 text-[14px] font-semibold">{item.badge}</p>
              ) : null}
              <h3 className={`${displayFont} m-0 text-[24px] leading-[1.2] font-normal`}>
                <MarkedSiteText text={item.title} />
              </h3>
              <OfferFacts item={item} />
              {visibleSiteDescription(item.description) ? <p className={bodyText}>{visibleSiteDescription(item.description)}</p> : null}
              {item.price ? <p className="m-0 text-[18px] font-semibold">{item.price}</p> : null}
            </div>
            {action(item, item.featured ? primaryButton : secondaryButton)}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Quote({ item, large = false, frameless = false }: { item: SiteProofItem; large?: boolean; frameless?: boolean }) {
  return (
    <figure className={`m-0 grid content-start gap-4 ${large || frameless ? "" : "border-t border-(--sp-line) pt-5"}`}>
      <blockquote
        className={`${displayFont} m-0 ${
          large ? "max-w-[30ch] text-[25px] leading-[1.3] tracking-[-0.01em] @3xl:text-[36px]" : "text-[20px] leading-[1.45]"
        }`}
      >
        “{item.quote}”
      </blockquote>
      <figcaption className="grid gap-0.5 text-[16px]">
        <strong className="font-semibold">{item.author}</strong>
        {item.credential ? <span className="text-(--sp-muted)">{item.credential}</span> : null}
      </figcaption>
    </figure>
  );
}

function Proof({ block, shared }: { block: SiteProofBlock; shared: Shared }) {
  const { eyebrow, title, frameless, items } = block.props;
  if (items.length === 0) {
    return <EmptyBlock pad={shared.pad} title={title}>Adicione um depoimento autorizado no painel ao lado. Sem itens, este bloco não aparece no site.</EmptyBlock>;
  }
  const [first, ...rest] = items;
  const featured = block.variant === "featured";
  const list = featured ? rest : items;
  return (
    <section className={`${refinedContainer} grid gap-8 @4xl:gap-10 ${shared.pad}`}>
      <Heading title={title} eyebrow={eyebrow} />
      {featured && first ? <Quote item={first} large /> : null}
      {list.length > 0 ? (
        <div className={`grid gap-x-10 gap-y-8 ${list.length > 1 ? "@3xl:grid-cols-2" : "max-w-[38rem]"} ${list.length % 3 === 0 ? "@5xl:grid-cols-3" : ""}`}>
          {list.map(item => <Quote key={item.id} item={item} frameless={Boolean(frameless)} />)}
        </div>
      ) : null}
    </section>
  );
}

function Gallery({ block, shared, servicesLink }: { block: SiteGalleryBlock; shared: Shared; servicesLink?: string }) {
  const { eyebrow, title, subtitle, frameless, items, imageFit } = block.props;
  if (block.variant === "showcase_rail") {
    return <PortfolioExhibition block={block} isEditorPreview={shared.isEditorPreview} />;
  }

  if (items.length === 0) {
    return <EmptyBlock pad={shared.pad} title={title}>Adicione fotos da Biblioteca no painel ao lado. Sem fotos, este bloco não aparece no site.</EmptyBlock>;
  }

  if (block.variant === "compare") {
    const compareSingleFull = Boolean(shared.isPilot) && imageFit === "full";
    return (
      <section className={`${refinedContainer} grid gap-7 @4xl:gap-10 ${shared.pad}`}>
        <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] @3xl:items-end @3xl:gap-8">
          <div className="grid gap-2">
            <Heading title={title} eyebrow={eyebrow} dualVoice />
            {servicesLink ? (
              <a href={servicesLink} className={`${textLink} inline-flex min-h-11 w-fit items-center @4xl:hidden`}>Ver serviços</a>
            ) : null}
          </div>
          {subtitle?.trim() ? (
            <p className="m-0 max-w-[38ch] text-[16px] leading-[1.6] text-(--sp-muted) @3xl:justify-self-end">{subtitle}</p>
          ) : null}
        </div>
        <div className="grid justify-items-center gap-8">
          {items.map(item =>
            item.pairAfterImage ? (
              <div key={item.id} className="w-full max-w-[880px]">
                <SiteImageCompare
                  before={item.image}
                  after={item.pairAfterImage}
                  beforeLabel={item.beforeLabel}
                  afterLabel={item.afterLabel}
                  caption={item.caption || item.pairLabel}
                  frameless={Boolean(frameless)}
                  isEditorPreview={shared.isEditorPreview}
                />
              </div>
            ) : (
              <figure key={item.id} className="m-0 grid w-full max-w-[880px] gap-2.5">
                <Media
                  media={item.image}
                  fallbackAlt={item.caption || item.pairLabel || "Foto da galeria"}
                  className={compareSingleFull ? "h-auto w-full object-contain bg-(--sp-panel,var(--sp-soft))" : "aspect-[16/10] object-cover"}
                />
                {shared.isEditorPreview ? (
                  <figcaption className="text-[14px] text-(--sp-muted)">
                    Adicione a imagem “Depois” no painel ao lado para ativar o comparador arrastável.
                  </figcaption>
                ) : item.caption ? (
                  <figcaption className="text-[15px] text-(--sp-muted)">{item.caption}</figcaption>
                ) : null}
              </figure>
            ),
          )}
        </div>
      </section>
    );
  }

  const fit = imageFit === "full" ? "object-contain bg-(--sp-panel,var(--sp-soft))" : "object-cover";
  const opening = block.variant === "featured" && items.length > 2;

  // No celular, a foto de abertura ocupa a largura e as demais vão em duas
  // colunas; se sobrar uma, ela fecha a grade na largura toda.
  const compact = opening && !items.some(item => item.pairAfterImage);
  const closesGrid = (index: number) => compact && items.length % 2 === 0 && index === items.length - 1;

  const figure = (item: SiteGalleryBlock["props"]["items"][number], index: number) => {
    const lead = opening && index === 0;
    const closing = closesGrid(index);
    const after = item.pairAfterImage;
    const name = item.caption || item.pairLabel || "Foto da galeria";
    const singleFull = Boolean(shared.isPilot) && items.length === 1 && imageFit === "full" && !after;
    const shape = singleFull
      ? "h-auto w-full"
      : lead
        ? "aspect-[4/5] @3xl:aspect-auto @3xl:h-full @3xl:min-h-0"
        : closing
          ? "aspect-[4/3] @3xl:aspect-[4/5]"
          : "aspect-[4/5]";
    return (
      <figure
        key={item.id}
        className={`m-0 grid gap-2.5 ${
          lead
            ? `${compact ? "col-span-2" : "@md:col-span-2"} @3xl:row-span-2 @3xl:grid-rows-[minmax(0,1fr)_auto]`
            : `content-start ${closing ? "col-span-2 @3xl:col-span-1" : ""}`
        }`}
      >
        {after ? (
          <div className="grid grid-cols-2 gap-1.5">
            {([["Antes", item.image], ["Depois", after]] as const).map(([label, media]) => (
              <div key={label} className="grid content-start gap-1.5">
                <span className="text-[16px] font-semibold">{label}</span>
                <Media media={media} fallbackAlt={`${label}: ${name}`} className={`aspect-[4/5] ${fit}`} />
              </div>
            ))}
          </div>
        ) : (
          <Media media={item.image} fallbackAlt={name} className={`${shape} ${fit}`} />
        )}
        {item.caption || item.pairLabel ? (
          <figcaption className="text-[16px] leading-[1.45]">
            {item.caption}
            {item.pairLabel ? <span className="block text-(--sp-muted)">{item.pairLabel}</span> : null}
          </figcaption>
        ) : null}
      </figure>
    );
  };

  const columns = compact
    ? "grid-cols-2 @3xl:grid-cols-3"
    : opening || items.length % 3 === 0
      ? "@md:grid-cols-2 @3xl:grid-cols-3"
      : items.length > 1
        ? "@md:grid-cols-2"
        : Boolean(shared.isPilot) && imageFit === "full"
          ? "max-w-[56rem]"
          : "max-w-[34rem]";
  return (
    <section className={`${refinedContainer} grid gap-7 @4xl:gap-10 ${shared.pad}`}>
      {servicesLink ? (
        <div className="grid gap-2">
          <Heading title={title} eyebrow={eyebrow} />
          <a href={servicesLink} className={`${textLink} inline-flex min-h-11 w-fit items-center @4xl:hidden`}>Ver serviços</a>
        </div>
      ) : <Heading title={title} eyebrow={eyebrow} />}
      <div className={`grid gap-x-4 gap-y-7 @4xl:gap-x-5 ${columns}`}>
        {items.map(figure)}
      </div>
    </section>
  );
}

function Faq({ block, shared }: { block: SiteFaqBlock; shared: Shared }) {
  const { eyebrow, title, intro, items } = block.props;
  if (items.length === 0) {
    return <EmptyBlock pad={shared.pad} title={title}>Adicione uma pergunta no painel ao lado. Sem itens, este bloco não aparece no site.</EmptyBlock>;
  }
  return (
    <section
      className={`${refinedContainer} grid gap-6 ${shared.pad} ${
        block.variant === "split" ? "@4xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] @4xl:gap-16" : ""
      }`}
    >
      <Heading title={title} eyebrow={eyebrow}>
        {intro ? <p className={`${bodyText} max-w-[46ch]`}>{intro}</p> : null}
      </Heading>
      <div className="max-w-[46rem] border-b border-(--sp-line)">
        {items.map(item => (
          <details key={item.id} className="group border-t border-(--sp-line)">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-5 py-3.5 text-[17px] leading-[1.4] font-semibold [&::-webkit-details-marker]:hidden">
              <span className="min-w-0">{item.question}</span>
              <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none">
                <path d="M2.5 5.5 8 11l5.5-5.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            </summary>
            <p className={`${bodyText} max-w-[62ch] pr-8 pb-6 whitespace-pre-line`}>{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function Posts({ block, shared, handle, recentPosts }: {
  block: SiteStudioFeedBlock;
  shared: Shared;
  handle: string;
  recentPosts: SitePostPreview[];
}) {
  const { eyebrow, title, mode, linkHref, linkLabel } = block.props;
  const posts = resolveStudioFeedPosts(recentPosts, block.props);
  if (posts.length === 0) {
    return (
      <EmptyBlock pad={shared.pad} title={title}>
        {mode === "manual"
          ? "Escolha no painel ao lado os posts que devem aparecer aqui. Sem posts, este bloco não aparece no site."
          : "Quando você exportar um post no Estúdio, ele aparece aqui. Até lá, este bloco não aparece no site."}
      </EmptyBlock>
    );
  }
  const rawHref = linkHref || (handle ? instagramProfileUrl(handle) : "");
  const href = shared.isPilot
    ? resolveSiteCtaHref({
        href: rawHref,
        defaultMessage: "Olá! Vim pelo site e gostaria de mais informações.",
        effectiveWhatsApp: shared.effectiveWhatsApp,
        fallbackEmail: shared.pilotFallbackEmail,
        pilotContactChannel: shared.pilotContactChannel,
      }) || ""
    : rawHref;
  const resolvedLinkLabel = shared.isPilot
    ? resolvePilotCtaLabel(linkLabel || "Ver no Instagram", href || null, shared.pilotContactChannel)
    : linkLabel || "Ver no Instagram";
  const isList = block.variant === "list";

  const cover = (post: SitePostPreview, className: string) =>
    post.coverImage ? (
      <img src={post.coverImage} alt="" loading="lazy" className={`block w-full rounded-[var(--sp-radius-media)] object-cover ${className}`} />
    ) : (
      <span aria-hidden className={`block w-full rounded-[var(--sp-radius-media)] bg-(--sp-panel,var(--sp-soft)) ${className}`} />
    );
  const inner = (post: SitePostPreview) =>
    isList ? (
      <span className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-4">
        {cover(post, "aspect-[4/5]")}
        <span className="grid gap-1">
          <strong className="line-clamp-2 text-[17px] leading-[1.35] font-semibold">{post.title}</strong>
          {post.caption ? <span className="line-clamp-2 text-[16px] leading-[1.45] text-(--sp-muted)">{post.caption}</span> : null}
        </span>
      </span>
    ) : (
      <span className="grid gap-2.5">
        {cover(post, "aspect-[4/5]")}
        <span className="line-clamp-3 text-[16px] leading-[1.4] font-semibold">{post.title}</span>
      </span>
    );

  return (
    <section className={`${refinedContainer} grid gap-6 @4xl:gap-9 ${shared.pad}`}>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <Heading title={title} eyebrow={eyebrow} />
        {href ? (
          <a href={href} {...externalLinkProps(href)} className={textLink}>{resolvedLinkLabel}</a>
        ) : null}
      </div>
      <ul
        className={`m-0 grid list-none p-0 ${
          isList
            ? "gap-x-10 @3xl:grid-cols-2"
            : `grid-cols-2 gap-x-3 gap-y-7 @3xl:gap-x-5 ${posts.length % 4 === 0 ? "@3xl:grid-cols-4" : "@3xl:grid-cols-3"}`
        }`}
      >
        {posts.map(post => (
          <li key={post.id} className={isList ? "border-t border-(--sp-line) py-4" : ""}>
            {href ? <a href={href} {...externalLinkProps(href)} className="block hover:opacity-85">{inner(post)}</a> : inner(post)}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Contact({
  block,
  shared,
  effect,
  handle,
  contact,
  asPosterFooter,
}: {
  block: SiteContactBlock;
  shared: Shared;
  effect?: ResolvedBlockEffect;
  handle: string;
  contact?: SitePage["contact"];
  asPosterFooter?: boolean;
}) {
  if (block.variant === "poster") {
    return (
      <PortfolioContactPoster
        block={block}
        brand={shared.brand}
        handle={handle}
        contact={contact}
        footerNote={contact?.footerNote}
        effectiveWhatsApp={shared.effectiveWhatsApp}
        fallbackEmail={shared.pilotFallbackEmail}
        pilotContactChannel={shared.pilotContactChannel}
        isPilot={shared.isPilot}
        isEditorPreview={shared.isEditorPreview}
        asFooter={asPosterFooter}
      />
    );
  }
  const { eyebrow, title, description, cta, secondaryCta, address, hours, mapUrl } = block.props;
  // Never an iframe: the map opens on Google, and only on its own hosts.
  const safeMapUrl = isSafeGoogleMapsUrl(mapUrl) ? mapUrl!.trim() : "";
  const isCard = block.variant === "card";
  const hasDetails = Boolean(address || hours || safeMapUrl);
  const fallback = "Olá! Vim pelo site e gostaria de falar no WhatsApp.";

  return (
    <section className={`relative overflow-hidden ${shared.pad}`}>
      {effect === "shader" ? <SiteAmbientShader opacity={0.22} /> : null}
      {effect ? <span aria-hidden data-effect={effect === "shader" ? "static" : effect} className="sp-light" /> : null}
      <div className={`relative ${refinedContainer}`}>
        <div
          className={`grid gap-8 ${hasDetails ? "@4xl:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] @4xl:gap-16" : ""} ${
            isCard
              ? "rounded-[var(--sp-radius-card)] border border-(--sp-line) bg-(--sp-surface) p-5 text-(--sp-ink) @3xl:p-10"
              : ""
          }`}
        >
          <div className="grid content-start justify-items-start gap-4">
            <Heading title={title} eyebrow={eyebrow} />
            {description ? <p className={`${bodyText} max-w-[52ch]`}>{description}</p> : null}
            <div className="mt-2 flex flex-wrap gap-3">
              <Button cta={cta} defaultMessage={fallback} shared={shared} />
              <Button cta={secondaryCta} defaultMessage={fallback} shared={shared} secondary />
            </div>
          </div>
          {hasDetails ? (
            <dl className="m-0 grid content-start gap-5 text-[16px] leading-[1.55]">
              {hours ? (
                <div className="grid gap-0.5 border-t border-(--sp-line) pt-4">
                  <dt className="font-semibold">Horários</dt>
                  <dd className="m-0 whitespace-pre-line text-(--sp-muted)">{hours}</dd>
                </div>
              ) : null}
              {address || safeMapUrl ? (
                <div className="grid gap-0.5 border-t border-(--sp-line) pt-4">
                  <dt className="font-semibold">Onde</dt>
                  {address ? <dd className="m-0 whitespace-pre-line text-(--sp-muted)">{address}</dd> : null}
                  {safeMapUrl ? (
                    <dd className="m-0">
                      <a href={safeMapUrl} target="_blank" rel="noreferrer" className={textLink}>Abrir no Google Maps</a>
                    </dd>
                  ) : null}
                </div>
              ) : null}
            </dl>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** The eight shared blocks in the refined finish. Pages published before it keep `SiteBlockRenderer`. */
export function RefinedBlock({
  block,
  effect,
  groupCredential,
  servicesLink,
  navItems,
  homeHref,
  handle,
  email,
  contact,
  asPosterFooter,
  recentPosts,
  ...shared
}: Shared & {
  block: SiteBlock;
  effect?: ResolvedBlockEffect;
  groupCredential?: boolean;
  servicesLink?: string;
  navItems?: ReadonlyArray<{ label: string; href: string }>;
  homeHref?: string;
  handle: string;
  email?: string;
  contact?: SitePage["contact"];
  asPosterFooter?: boolean;
  recentPosts: SitePostPreview[];
}) {
  switch (block.type) {
    case "hero":
      return (
        <Hero
          block={block}
          shared={shared}
          effect={effect}
          groupCredential={groupCredential}
          navItems={navItems}
          homeHref={homeHref}
        />
      );
    case "content":
      return <Content block={block} shared={shared} />;
    case "offers":
      return <Offers block={block} shared={shared} email={email} />;
    case "proof":
      return <Proof block={block} shared={shared} />;
    case "gallery":
      return <Gallery block={block} shared={shared} servicesLink={servicesLink} />;
    case "faq":
      return <Faq block={block} shared={shared} />;
    case "studio_feed":
      return <Posts block={block} shared={shared} handle={handle} recentPosts={recentPosts} />;
    case "contact":
      return (
        <Contact
          block={block}
          shared={shared}
          effect={effect}
          handle={handle}
          contact={contact}
          asPosterFooter={asPosterFooter}
        />
      );
  }
}
