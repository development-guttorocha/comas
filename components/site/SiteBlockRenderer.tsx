/* eslint-disable @next/next/no-img-element -- dynamic user-uploaded/remote media on published pages. */
import type { CSSProperties, ReactNode } from "react";
import { plainSiteText } from "@/lib/site/model";
import {
  isSafeGoogleMapsUrl,
  type SiteBlock,
  type SiteContactBlock,
  type SiteContentBlock,
  type SiteCtaLink,
  type SiteFaqBlock,
  type SiteGalleryBlock,
  type SiteHeroBlock,
  type SiteLayoutMode,
  type SiteOffersBlock,
  type SiteProofBlock,
  type SiteStudioFeedBlock,
  type SiteSurface,
} from "@/lib/site/schema";
import { instagramPostUrl } from "@/lib/social/instagramPostUrl";
import { resolveStudioFeedPosts, type SitePostPreview } from "@/lib/site/studioFeed";
import { visibleSiteDescription } from "@/lib/site/previewCopy";
import { offerEmailHref } from "@/lib/site/publishReadiness";
import { contentBlockHasBody } from "@/lib/site/visibility";
import { buildOfferWhatsAppMessage, isWhatsAppUrl, resolvePilotCtaLabel, resolveSiteCtaHref } from "@/lib/site/whatsapp";
import { MarkedSiteText, displayFont, externalLinkProps, instagramProfileUrl, mediaImgProps, monoFont } from "./shared";

export function surfaceStyleFor(surface: SiteSurface): CSSProperties | undefined {
  if (surface === "soft") {
    return {
      backgroundColor: "var(--sp-soft)",
      color: "var(--sp-ink)",
    };
  }
  if (surface === "contrast") {
    return {
      backgroundColor: "var(--sp-ink)",
      color: "var(--sp-on-ink)",
      "--sp-muted": "color-mix(in srgb, var(--sp-on-ink) 74%, transparent)",
      "--sp-line": "color-mix(in srgb, var(--sp-on-ink) 20%, transparent)",
      "--sp-surface": "color-mix(in srgb, var(--sp-on-ink) 10%, var(--sp-ink))",
    } as CSSProperties;
  }
  return undefined;
}

function SectionHead({
  number,
  eyebrow,
  title,
  aside,
}: {
  number: string;
  eyebrow?: string;
  title?: string;
  aside?: ReactNode;
}) {
  return (
    <div className="grid gap-5 border-t border-current pt-4 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] @3xl:gap-10">
      <p
        className={`${monoFont} m-0 flex items-baseline gap-3 text-[11px] tracking-[0.14em] uppercase text-(--sp-muted)`}
      >
        <span className="text-[color:var(--sp-section-number,currentColor)]">{number}</span>
        {eyebrow ? <span>{eyebrow}</span> : null}
      </p>
      <div className="flex flex-wrap items-end justify-between gap-4">
        {title ? (
          <h2
            className={`${displayFont} m-0 min-w-0 max-w-[22ch] text-[32px] leading-[1.05] font-normal tracking-[-0.02em] @3xl:text-[44px]`}
          >
            <MarkedSiteText text={title} />
          </h2>
        ) : null}
        {aside}
      </div>
    </div>
  );
}

export function CtaButton({
  cta,
  defaultMessage,
  effectiveWhatsApp,
  isPilot = false,
  pilotFallbackEmail,
  pilotContactChannel,
  isEditorPreview,
  variant = "primary",
  inverted = false,
}: {
  cta?: SiteCtaLink | null;
  defaultMessage: string;
  effectiveWhatsApp: string;
  isPilot?: boolean;
  pilotFallbackEmail?: string;
  pilotContactChannel?: "whatsapp" | "email" | "none";
  isEditorPreview: boolean;
  variant?: "primary" | "secondary";
  inverted?: boolean;
}) {
  if (!cta?.label?.trim()) return null;
  const href = resolveSiteCtaHref({
    href: cta.href,
    whatsappMessage: cta.whatsappMessage,
    defaultMessage,
    effectiveWhatsApp,
    fallbackEmail: pilotFallbackEmail,
    pilotContactChannel,
  });
  const displayLabel = isPilot
    ? resolvePilotCtaLabel(cta.label, href, pilotContactChannel)
    : cta.label;

  if (!href) {
    if (!isEditorPreview) return null;
    return (
      <span className="inline-flex min-h-11 items-center justify-center rounded-[var(--sp-radius-btn)] border border-dashed border-current/45 px-5 text-[13.5px] font-medium opacity-75">
        {displayLabel} · {isPilot ? "contato pendente" : "WhatsApp pendente"}
      </span>
    );
  }

  const cls =
    variant === "primary"
      ? inverted
        ? "group inline-flex min-h-12 items-center justify-center gap-2 rounded-[var(--sp-radius-btn)] bg-(--sp-on-ink) px-6 text-[15px] font-semibold text-(--sp-ink) transition-transform hover:-translate-y-0.5"
        : "group inline-flex min-h-12 items-center justify-center gap-2 rounded-[var(--sp-radius-btn)] bg-(--sp-ink) px-6 text-[15px] font-semibold text-(--sp-on-ink) transition-transform hover:-translate-y-0.5"
      : inverted
        ? "inline-flex min-h-12 items-center justify-center rounded-[var(--sp-radius-btn)] border border-(--sp-on-ink) px-6 text-[15px] font-semibold text-(--sp-on-ink) transition-colors hover:bg-(--sp-on-ink) hover:text-(--sp-ink)"
        : "inline-flex min-h-12 items-center justify-center rounded-[var(--sp-radius-btn)] border border-(--sp-ink) px-6 text-[15px] font-semibold text-(--sp-ink) transition-colors hover:bg-(--sp-ink) hover:text-(--sp-on-ink)";

  return (
    <a href={href} {...externalLinkProps(href)} className={cls}>
      {displayLabel}
      {variant === "primary" ? (
        <span aria-hidden className="transition-transform group-hover:translate-x-0.5">
          →
        </span>
      ) : null}
    </a>
  );
}

function HeroBlockView({
  block,
  brand,
  handle,
  layoutMode,
  effectiveWhatsApp,
  isPilot = false,
  pilotFallbackEmail,
  pilotContactChannel,
  isEditorPreview,
  pad,
  decorative,
}: {
  block: SiteHeroBlock;
  brand: string;
  handle: string;
  layoutMode: SiteLayoutMode;
  effectiveWhatsApp: string;
  isPilot?: boolean;
  pilotFallbackEmail?: string;
  pilotContactChannel?: "whatsapp" | "email" | "none";
  isEditorPreview: boolean;
  pad: string;
  decorative: boolean;
}) {
  const inverted = block.surface === "contrast";
  const media = block.props.image;

  if (layoutMode === "links") {
    return (
      <section className={`mx-auto grid max-w-[520px] justify-items-center gap-4 px-5 text-center ${pad}`}>
        {media ? (
          <img
            {...mediaImgProps(media)}
            alt={media.decorative ? "" : media.alt || (plainSiteText(block.props.title) || brand)}
            className="h-28 w-28 rounded-full object-cover ring-4 ring-(--sp-surface) outline outline-1 outline-(--sp-line)"
          />
        ) : (
          <span
            className={`${displayFont} grid h-28 w-28 place-items-center rounded-full bg-(--sp-accent) text-4xl italic text-(--sp-on-accent)`}
          >
            {brand.slice(0, 1)}
          </span>
        )}
        {block.props.eyebrow ? (
          <p className={`${monoFont} m-0 text-[11px] tracking-[0.14em] uppercase text-(--sp-muted)`}>
            {block.props.eyebrow}
          </p>
        ) : null}
        {block.props.credential ? (
          <p className="m-0 text-[13px] font-semibold text-current/85">{block.props.credential}</p>
        ) : null}
        <h1 className={`${displayFont} m-0 text-[34px] leading-[1.05] font-normal tracking-[-0.02em]`}>
          <MarkedSiteText text={block.props.title} />
        </h1>
        {block.props.subtitle ? (
          <p className="m-0 max-w-[40ch] text-[15px] leading-relaxed text-(--sp-muted)">
            {block.props.subtitle}
          </p>
        ) : null}
      </section>
    );
  }

  const isEditorial = block.variant === "editorial" || !media;
  return (
    <section className="mx-auto max-w-[1180px] px-5 pt-12 pb-14 @3xl:px-10 @3xl:pt-20 @3xl:pb-20">
      <div
        className={
          isEditorial
            ? "mx-auto grid max-w-[900px] justify-items-center gap-8 text-center"
            : "grid items-center gap-10 @4xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] @4xl:gap-16"
        }
      >
        <div className={isEditorial ? "grid justify-items-center gap-6" : "grid gap-6"}>
          {block.props.eyebrow ? (
            <p
              className={`${monoFont} m-0 inline-flex w-fit items-center gap-2 rounded-[var(--sp-radius-chip)] px-2.5 py-1 text-[11px] tracking-[0.12em] uppercase ${
                inverted
                  ? "bg-(--sp-on-ink) text-(--sp-ink)"
                  : "bg-(--sp-ink) text-(--sp-on-ink)"
              }`}
            >
              {block.props.eyebrow}
            </p>
          ) : null}
          {block.props.credential ? (
            <p className="m-0 text-[14px] font-semibold tracking-[0.01em] text-current/85">
              {block.props.credential}
            </p>
          ) : null}
          <h1
            className={`${displayFont} m-0 text-[44px] leading-[0.98] font-normal tracking-[-0.03em] text-balance @xl:text-[56px] @4xl:text-[76px]`}
          >
            <MarkedSiteText text={block.props.title} />
          </h1>
          {block.props.subtitle ? (
            <p className="m-0 max-w-[52ch] text-[17px] leading-relaxed text-(--sp-muted) @3xl:text-[19px]">
              {block.props.subtitle}
            </p>
          ) : null}
          <div className={`flex flex-wrap items-center gap-3 pt-1 ${isEditorial ? "justify-center" : ""}`}>
            <CtaButton
              cta={block.props.primaryCta}
              defaultMessage="Olá! Vim pelo site e gostaria de mais informações."
              effectiveWhatsApp={effectiveWhatsApp}
              isPilot={isPilot}
              pilotFallbackEmail={pilotFallbackEmail}
              pilotContactChannel={pilotContactChannel}
              isEditorPreview={isEditorPreview}
              inverted={inverted}
            />
            <CtaButton
              cta={block.props.secondaryCta}
              defaultMessage="Olá! Vim pelo site e gostaria de falar no WhatsApp."
              effectiveWhatsApp={effectiveWhatsApp}
              isPilot={isPilot}
              pilotFallbackEmail={pilotFallbackEmail}
              pilotContactChannel={pilotContactChannel}
              isEditorPreview={isEditorPreview}
              variant="secondary"
              inverted={inverted}
            />
          </div>
        </div>

        {media ? (
          <figure
            className={`relative m-0 justify-self-center pr-4 pb-4 ${
              isEditorial ? "w-full max-w-[540px]" : "@4xl:justify-self-end"
            }`}
          >
            {decorative ? (
              <span
                aria-hidden
                className="absolute inset-0 translate-x-4 translate-y-4 rounded-[var(--sp-radius-media)] bg-(--sp-accent)"
              />
            ) : null}
            <img
              {...mediaImgProps(media)}
              alt={media.decorative ? "" : media.alt || (plainSiteText(block.props.title) || brand)}
              className={`relative w-full rounded-[var(--sp-radius-media)] object-cover ${
                isEditorial ? "aspect-[16/10]" : "aspect-[4/5] max-w-[440px]"
              }`}
            />
            {decorative ? (
              <span
                aria-hidden
                className={`${displayFont} absolute -top-5 -left-5 grid h-14 w-14 place-items-center rounded-full bg-(--sp-bg) text-[34px] leading-none text-(--sp-accent)`}
              >
                ✱
              </span>
            ) : null}
            {handle ? (
              <figcaption
                className={`${monoFont} absolute right-4 bottom-4 rounded-[var(--sp-radius-chip)] bg-(--sp-bg) px-2 py-1 text-[10px] tracking-[0.12em] uppercase text-(--sp-ink)`}
              >
                {handle}
              </figcaption>
            ) : null}
          </figure>
        ) : null}
      </div>
    </section>
  );
}

function ContentBlockView({
  block,
  number,
  layoutMode,
  pad,
  decorative,
  isEditorPreview,
}: {
  block: SiteContentBlock;
  number: string;
  layoutMode: SiteLayoutMode;
  pad: string;
  decorative: boolean;
  isEditorPreview: boolean;
}) {
  const isLinks = layoutMode === "links";
  const hasImage = Boolean(block.props.image?.url);
  const splitLayout = block.variant === "split" && hasImage && !isLinks;
  const badges = block.props.badges ?? [];
  const steps = block.props.steps ?? [];

  return (
    <div>
      {badges.length > 0 && !isLinks ? (
        <div data-site-section="manifesto" className="overflow-hidden bg-(--sp-accent) text-(--sp-on-accent)">
          <ul
            aria-label="Provas e selos"
            className={`${monoFont} m-0 mx-auto flex max-w-[1180px] list-none flex-wrap items-center justify-center gap-x-6 gap-y-2 px-5 py-4 text-[12px] tracking-[0.16em] uppercase @3xl:gap-x-10 @3xl:px-10`}
          >
            {badges.map((badge, i) => (
              <li key={`${badge}-${i}`} className="flex items-center gap-6 @3xl:gap-10">
                {i > 0 ? <span aria-hidden className="opacity-60">✱</span> : null}
                <span>{badge}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {contentBlockHasBody(block) || (isEditorPreview && badges.length === 0) ? (
      <div
        className={
          isLinks
            ? `mx-auto grid max-w-[520px] gap-4 px-5 ${pad}`
            : `mx-auto grid max-w-[1180px] gap-8 px-5 @3xl:px-10 ${pad}`
        }
      >
        {!isLinks ? <SectionHead number={number} eyebrow={block.props.eyebrow} /> : null}

        <div
          className={
            splitLayout
              ? "grid items-start gap-8 @3xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] @3xl:gap-12"
              : isLinks
                ? "grid gap-6"
                : "grid gap-6 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] @3xl:gap-10"
          }
        >
          {!splitLayout && !isLinks ? (
            <span aria-hidden className={`${displayFont} ${decorative ? "" : "invisible "}hidden text-[120px] leading-[0.8] text-(--sp-accent) @3xl:block`}>
              “
            </span>
          ) : null}

          <div className="grid gap-6">
            {isLinks && block.props.eyebrow ? (
              <p className={`${monoFont} m-0 text-[11px] tracking-[0.14em] uppercase text-(--sp-muted)`}>
                {block.props.eyebrow}
              </p>
            ) : null}
            {block.props.title ? (
              <h2
                className={`${displayFont} m-0 leading-[1.1] font-normal tracking-[-0.02em] text-balance ${isLinks ? "text-[28px]" : "text-[30px] @3xl:text-[42px]"}`}
              >
                <MarkedSiteText text={block.props.title} />
              </h2>
            ) : null}
            {block.props.body ? (
              <p className="m-0 max-w-[62ch] text-[17px] leading-[1.7] whitespace-pre-line text-(--sp-muted)">
                {block.props.body}
              </p>
            ) : null}
            {steps.length > 0 ? (
              <ol className="m-0 grid list-none gap-3 p-0 pt-2">
                {steps.map((step, i) => (
                  <li
                    key={step.id}
                    className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-[var(--sp-radius-card)] border border-(--sp-line) bg-(--sp-surface) p-4"
                  >
                    <span className={`${monoFont} text-[12px] font-bold text-(--sp-accent)`}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <div className="grid gap-1">
                      <strong className="text-[15px] font-semibold">{step.title}</strong>
                      {step.description ? (
                        <p className="m-0 text-[14px] leading-relaxed text-(--sp-muted)">{step.description}</p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            ) : null}
          </div>

          {splitLayout && block.props.image ? (
            <img
              {...mediaImgProps(block.props.image)}
              alt={block.props.image.decorative ? "" : block.props.image.alt || (plainSiteText(block.props.title) || "Imagem")}
              className="aspect-[4/3] w-full rounded-[var(--sp-radius-media)] object-cover"
            />
          ) : null}
        </div>
      </div>
      ) : null}
    </div>
  );
}

function OffersBlockView({
  block,
  revisedBio,
  number,
  brand,
  email,
  layoutMode,
  effectiveWhatsApp,
  isPilot = false,
  pilotFallbackEmail,
  pilotContactChannel,
  isEditorPreview,
  pad,
}: {
  block: SiteOffersBlock;
  revisedBio?: boolean;
  number: string;
  brand: string;
  email?: string;
  layoutMode: SiteLayoutMode;
  effectiveWhatsApp: string;
  isPilot?: boolean;
  pilotFallbackEmail?: string;
  pilotContactChannel?: "whatsapp" | "email" | "none";
  isEditorPreview: boolean;
  pad: string;
}) {
  const isLinks = layoutMode === "links";
  const inverted = block.surface === "contrast";

  const resolveItemHref = (itemTitle: string, ctaHref: string, whatsappMessage?: string) => {
    const resolved = resolveSiteCtaHref({
      href: ctaHref,
      whatsappMessage,
      defaultMessage: buildOfferWhatsAppMessage(itemTitle, brand),
      effectiveWhatsApp,
      fallbackEmail: pilotFallbackEmail,
      pilotContactChannel,
    });
    return resolved ?? (isPilot ? null : offerEmailHref(email));
  };
  const ctaText = (label: string, href: string) => (isPilot ? label : resolvePilotCtaLabel(label, href, "email"));

  if (isLinks) {
    const items = block.props.items
      .map(item => ({ item, href: resolveItemHref(item.title, item.ctaHref, item.whatsappMessage) }))
      .filter(({ href }) => Boolean(href) || isEditorPreview);
    if (items.length === 0 && !isEditorPreview) return null;
    return (
      <section className={`mx-auto grid max-w-[520px] gap-3 px-5 ${pad}`}>
        {items.map(({ item, href }) => {
          if (!href) {
            return (
              <div
                key={item.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-[calc(var(--sp-radius-card)-2px)] border border-dashed border-(--sp-line) bg-(--sp-surface)/60 px-5 py-4 opacity-75"
              >
                <span className="grid gap-1 text-left">
                  <strong className="text-[15px] font-semibold">{plainSiteText(item.title)}</strong>
                  {visibleSiteDescription(item.description) ? <span className="text-[13px] leading-snug opacity-75">{visibleSiteDescription(item.description)}</span> : null}
                </span>
                <span className={`${monoFont} rounded-[var(--sp-radius-chip)] bg-(--sp-soft) px-2 py-1 text-[10px] tracking-[0.06em] uppercase text-(--sp-muted)`}>
                  WhatsApp pendente
                </span>
              </div>
            );
          }
          const destination = revisedBio && (isWhatsAppUrl(href) ? "Falar no WhatsApp" : href.startsWith("mailto:") ? "Enviar e-mail" : "");
          return (
            <a
              key={item.id}
              href={href}
              {...externalLinkProps(href)}
              className={
                item.featured
                  ? "group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-[calc(var(--sp-radius-card)-2px)] bg-(--sp-ink) px-5 py-4 text-(--sp-on-ink) transition-transform hover:-translate-y-0.5"
                  : "group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-[calc(var(--sp-radius-card)-2px)] border border-(--sp-line) bg-(--sp-surface) px-5 py-4 transition-transform hover:-translate-y-0.5"
              }
            >
              <span className="grid gap-1 text-left">
                <span className="flex flex-wrap items-center gap-2">
                  <strong className="text-[15px] font-semibold">{plainSiteText(item.title)}</strong>
                  {item.badge ? (
                    <span className={`${monoFont} rounded-[var(--sp-radius-chip)] bg-(--sp-accent) px-1.5 py-0.5 text-[10px] tracking-[0.08em] uppercase text-(--sp-on-accent)`}>
                      {item.badge}
                    </span>
                  ) : null}
                </span>
                {visibleSiteDescription(item.description) ? <span className="text-[13px] leading-snug opacity-75">{visibleSiteDescription(item.description)}</span> : null}
                {destination ? <span className="text-[13px] font-semibold">{destination}</span> : null}
              </span>
              <span aria-hidden className="text-lg transition-transform group-hover:translate-x-0.5">→</span>
            </a>
          );
        })}
      </section>
    );
  }

  const isList = block.variant === "list";
  const visibleItems = block.props.items
    .map(item => ({ item, href: resolveItemHref(item.title, item.ctaHref, item.whatsappMessage) }))
    .filter(({ href }) => isEditorPreview || Boolean(href));
  if (visibleItems.length === 0 && !isEditorPreview && block.props.items.length > 0) return null;

  return (
    <section className={`mx-auto grid max-w-[1180px] gap-10 px-5 @3xl:px-10 ${pad}`}>
      <SectionHead number={number} eyebrow={block.props.eyebrow} title={block.props.title} />
      {block.props.items.length === 0 && isEditorPreview ? (
        <p className="m-0 rounded-[var(--sp-radius-card)] border border-dashed border-(--sp-line) p-6 text-sm text-(--sp-muted)">
          Adicione ofertas ou serviços no inspetor ao lado para preencher este bloco.
        </p>
      ) : isList ? (
        <div className="grid gap-3">
          {visibleItems.map(({ item, href }, i) => {
            return (
              <article
                key={item.id}
                className={
                  item.featured && !inverted
                    ? "grid items-center gap-4 rounded-[var(--sp-radius-card)] bg-(--sp-ink) p-5 text-(--sp-on-ink) @3xl:grid-cols-[auto_minmax(0,1fr)_auto] @3xl:gap-6"
                    : "grid items-center gap-4 rounded-[var(--sp-radius-card)] border border-(--sp-line) bg-(--sp-surface) p-5 @3xl:grid-cols-[auto_minmax(0,1fr)_auto] @3xl:gap-6"
                }
              >
                <span className={`${monoFont} text-[12px] tracking-[0.12em] uppercase opacity-70`}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="grid gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className={`${displayFont} m-0 text-[22px] leading-[1.15] font-normal`}>
                      <MarkedSiteText text={item.title} />
                    </h3>
                    {item.badge ? (
                      <span className={`${monoFont} rounded-[var(--sp-radius-chip)] bg-(--sp-accent) px-2 py-0.5 text-[10px] tracking-[0.08em] uppercase text-(--sp-on-accent)`}>
                        {item.badge}
                      </span>
                    ) : null}
                    {item.price ? <span className="text-[15px] font-semibold opacity-85">· {item.price}</span> : null}
                  </div>
                  {visibleSiteDescription(item.description) ? <p className="m-0 text-[14.5px] leading-relaxed opacity-75">{visibleSiteDescription(item.description)}</p> : null}
                </div>
                {href ? (
                  <a
                    href={href}
                    {...externalLinkProps(href)}
                    className={
                      item.featured || inverted
                        ? "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--sp-radius-btn)] bg-(--sp-on-ink) px-5 text-sm font-semibold text-(--sp-ink)"
                        : "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--sp-radius-btn)] border border-(--sp-ink) px-5 text-sm font-semibold transition-colors hover:bg-(--sp-ink) hover:text-(--sp-on-ink)"
                    }
                  >
                    {ctaText(item.ctaLabel || "Saiba mais", href)} →
                  </a>
                ) : isEditorPreview ? (
                  <span className="inline-flex min-h-11 items-center justify-center rounded-[var(--sp-radius-btn)] border border-dashed border-current/40 px-4 text-xs opacity-75">
                    WhatsApp pendente
                  </span>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-4 @3xl:grid-cols-2 @5xl:grid-cols-3">
          {visibleItems.map(({ item, href }, i) => {
            return (
              <article
                key={item.id}
                className={
                  item.featured && !inverted
                    ? "flex flex-col gap-6 rounded-[var(--sp-radius-card)] bg-(--sp-ink) p-6 text-(--sp-on-ink) @3xl:p-7"
                    : "flex flex-col gap-6 rounded-[var(--sp-radius-card)] border border-(--sp-line) bg-(--sp-surface) p-6 @3xl:p-7"
                }
              >
                {item.image ? (
                  <img
                    {...mediaImgProps(item.image)}
                    alt={item.image.decorative ? "" : item.image.alt || (plainSiteText(item.title) || "Oferta")}
                    className="aspect-[16/10] w-full rounded-[var(--sp-radius-media)] object-cover"
                  />
                ) : null}
                <div className="flex items-center justify-between gap-3">
                  <span className={`${monoFont} text-[11px] tracking-[0.14em] uppercase opacity-70`}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {item.badge ? (
                    <span className={`${monoFont} rounded-[var(--sp-radius-chip)] bg-(--sp-accent) px-2 py-1 text-[10px] tracking-[0.1em] uppercase text-(--sp-on-accent)`}>
                      {item.badge}
                    </span>
                  ) : null}
                </div>
                <div className="grid flex-1 content-start gap-3">
                  <h3 className={`${displayFont} m-0 text-[26px] leading-[1.1] font-normal tracking-[-0.015em]`}>
                    <MarkedSiteText text={item.title} />
                  </h3>
                  {visibleSiteDescription(item.description) ? <p className="m-0 text-[15px] leading-relaxed opacity-75">{visibleSiteDescription(item.description)}</p> : null}
                </div>
                {item.price ? <p className={`${displayFont} m-0 text-[22px] leading-none`}>{item.price}</p> : null}
                {href ? (
                  <a
                    href={href}
                    {...externalLinkProps(href)}
                    className={
                      item.featured || inverted
                        ? "group inline-flex min-h-11 items-center justify-between gap-2 rounded-[var(--sp-radius-btn)] bg-(--sp-on-ink) px-5 text-sm font-semibold text-(--sp-ink)"
                        : "group inline-flex min-h-11 items-center justify-between gap-2 rounded-[var(--sp-radius-btn)] border border-(--sp-ink) px-5 text-sm font-semibold transition-colors hover:bg-(--sp-ink) hover:text-(--sp-on-ink)"
                    }
                  >
                    {ctaText(item.ctaLabel || "Saiba mais", href)}
                    <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
                  </a>
                ) : isEditorPreview ? (
                  <span className="inline-flex min-h-11 items-center justify-center rounded-[var(--sp-radius-btn)] border border-dashed border-current/40 px-4 text-xs opacity-75">
                    Configure o WhatsApp para ativar o botão
                  </span>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function ProofBlockView({
  block,
  number,
  layoutMode,
  isEditorPreview,
  pad,
}: {
  block: SiteProofBlock;
  number: string;
  layoutMode: SiteLayoutMode;
  isEditorPreview: boolean;
  pad: string;
}) {
  const isLinks = layoutMode === "links";
  const items = block.props.items;
  if (items.length === 0) {
    if (!isEditorPreview) return null;
    return (
      <section className={isLinks ? `mx-auto grid max-w-[520px] gap-3 px-5 ${pad}` : `mx-auto grid max-w-[1180px] gap-6 px-5 @3xl:px-10 ${pad}`}>
        {!isLinks ? <SectionHead number={number} eyebrow={block.props.eyebrow} title={block.props.title} /> : null}
        <p className="m-0 rounded-[var(--sp-radius-card)] border border-dashed border-(--sp-line) p-6 text-sm text-(--sp-muted)">
          Adicione um depoimento no painel ao lado. Sem itens, este bloco não aparece no site.
        </p>
      </section>
    );
  }

  const isFeatured = block.variant === "featured" && !isLinks && items.length > 0;
  const [first, ...rest] = items;

  return (
    <section
      className={
        isLinks
          ? `mx-auto grid max-w-[520px] gap-4 px-5 ${pad}`
          : `mx-auto grid max-w-[1180px] gap-10 px-5 @3xl:px-10 ${pad}`
      }
    >
      {!isLinks ? <SectionHead number={number} eyebrow={block.props.eyebrow} title={block.props.title} /> : null}
      {isFeatured && first ? (
        <div className="grid gap-8">
          <figure className="m-0 grid gap-4 rounded-[var(--sp-radius-card)] border border-(--sp-line) bg-(--sp-surface) p-7 @3xl:p-10">
            <blockquote className={`${displayFont} m-0 text-[26px] leading-[1.3] tracking-[-0.015em] italic @3xl:text-[34px]`}>
              “{first.quote}”
            </blockquote>
            <figcaption className="grid gap-0.5 text-sm">
              <strong className="font-semibold">{first.author}</strong>
              {first.credential ? (
                <span className={`${monoFont} text-[11px] tracking-[0.1em] uppercase text-(--sp-muted)`}>
                  {first.credential}
                </span>
              ) : null}
            </figcaption>
          </figure>
          {rest.length > 0 ? (
            <div className="grid gap-8 @3xl:grid-cols-2">
              {rest.map(item => (
                <figure key={item.id} className="m-0 grid content-start gap-4 border-l-2 border-(--sp-accent) pl-5">
                  <blockquote className={`${displayFont} m-0 text-[20px] leading-[1.35] italic @3xl:text-[23px]`}>
                    “{item.quote}”
                  </blockquote>
                  <figcaption className="grid gap-0.5 text-sm">
                    <strong className="font-semibold">{item.author}</strong>
                    {item.credential ? (
                      <span className={`${monoFont} text-[11px] tracking-[0.1em] uppercase text-(--sp-muted)`}>
                        {item.credential}
                      </span>
                    ) : null}
                  </figcaption>
                </figure>
              ))}
            </div>
          ) : null}
        </div>
      ) : (
        <div className={isLinks ? "grid gap-5" : "grid gap-x-10 gap-y-12 @3xl:grid-cols-2"}>
          {items.map(item => (
            <figure key={item.id} className="m-0 grid content-start gap-5 border-l-2 border-(--sp-accent) pl-6">
              <blockquote className={`${displayFont} m-0 text-[22px] leading-[1.35] tracking-[-0.01em] italic @3xl:text-[26px]`}>
                “{item.quote}”
              </blockquote>
              <figcaption className="grid gap-0.5 text-sm">
                <strong className="font-semibold">{item.author}</strong>
                {item.credential ? (
                  <span className={`${monoFont} text-[11px] tracking-[0.1em] uppercase text-(--sp-muted)`}>
                    {item.credential}
                  </span>
                ) : null}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}

function GalleryBlockView({
  block,
  number,
  layoutMode,
  isPilot = false,
  isEditorPreview,
  pad,
}: {
  block: SiteGalleryBlock;
  number: string;
  layoutMode: SiteLayoutMode;
  isPilot?: boolean;
  isEditorPreview: boolean;
  pad: string;
}) {
  const isLinks = layoutMode === "links";
  const items = block.props.items;

  if (items.length === 0) {
    if (!isEditorPreview) return null;
    return (
      <section className={`mx-auto grid max-w-[1180px] gap-6 px-5 @3xl:px-10 ${pad}`}>
        {!isLinks ? <SectionHead number={number} eyebrow={block.props.eyebrow} title={block.props.title} /> : null}
        <p className="m-0 rounded-[var(--sp-radius-card)] border border-dashed border-(--sp-line) p-6 text-sm text-(--sp-muted)">
          Nenhuma imagem selecionada nesta galeria. Adicione fotos da Biblioteca no inspetor ao lado.
        </p>
      </section>
    );
  }

  const isFeatured = block.variant === "featured" && !isLinks;
  const [heroItem, ...restItems] = items;

  const renderGalleryFigure = (item: SiteGalleryBlock["props"]["items"][number], featured = false) => {
    const hasPair = Boolean(item.pairAfterImage?.url);
    return (
      <figure
        key={item.id}
        className="m-0 grid gap-2.5 overflow-hidden rounded-[var(--sp-radius-card)] border border-(--sp-line) bg-(--sp-surface) p-3"
      >
        {hasPair && item.pairAfterImage ? (
          <div className="grid grid-cols-2 gap-2">
            <div className="grid gap-1">
              <span className={`${monoFont} text-[10px] tracking-[0.1em] uppercase text-(--sp-muted)`}>Antes</span>
              <img
                {...mediaImgProps(item.image)}
                alt={item.image.decorative ? "" : item.image.alt || (item.caption || "Antes")}
                className="aspect-[4/5] w-full rounded-[var(--sp-radius-media)] object-cover"
              />
            </div>
            <div className="grid gap-1">
              <span className={`${monoFont} text-[10px] tracking-[0.1em] uppercase text-(--sp-accent)`}>Depois</span>
              <img
                {...mediaImgProps(item.pairAfterImage)}
                alt={item.pairAfterImage.decorative ? "" : item.pairAfterImage.alt || (item.pairLabel || item.caption || "Depois")}
                className="aspect-[4/5] w-full rounded-[var(--sp-radius-media)] object-cover"
              />
            </div>
          </div>
        ) : (
          <img
            {...mediaImgProps(item.image)}
            alt={item.image.decorative ? "" : item.image.alt || (item.caption || "Galeria")}
            className={
              isPilot && block.props.imageFit === "full"
                ? "h-auto w-full rounded-[var(--sp-radius-media)] bg-(--sp-panel,var(--sp-soft)) object-contain"
                : `w-full rounded-[var(--sp-radius-media)] object-cover ${
                    featured ? "aspect-[16/9]" : "aspect-[4/3]"
                  }`
            }
          />
        )}
        {(item.caption || item.pairLabel) ? (
          <figcaption className="flex flex-wrap items-center justify-between gap-2 px-1 text-[13px] text-(--sp-muted)">
            <span>{item.caption}</span>
            {item.pairLabel ? (
              <span className={`${monoFont} text-[10px] tracking-[0.08em] uppercase text-(--sp-accent)`}>
                {item.pairLabel}
              </span>
            ) : null}
          </figcaption>
        ) : null}
      </figure>
    );
  };

  return (
    <section
      className={
        isLinks
          ? `mx-auto grid max-w-[520px] gap-4 px-5 ${pad}`
          : `mx-auto grid max-w-[1180px] gap-8 px-5 @3xl:px-10 ${pad}`
      }
    >
      {!isLinks ? <SectionHead number={number} eyebrow={block.props.eyebrow} title={block.props.title} /> : null}
      {isFeatured && heroItem ? (
        <div className="grid gap-4">
          {renderGalleryFigure(heroItem, true)}
          {restItems.length > 0 ? (
            <div className="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-3">
              {restItems.map(item => renderGalleryFigure(item))}
            </div>
          ) : null}
        </div>
      ) : (
        <div className={isLinks ? "grid gap-3" : "grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-3"}>
          {items.map(item => renderGalleryFigure(item))}
        </div>
      )}
    </section>
  );
}

function FaqBlockView({
  block,
  number,
  layoutMode,
  isEditorPreview,
  pad,
}: {
  block: SiteFaqBlock;
  number: string;
  layoutMode: SiteLayoutMode;
  isEditorPreview: boolean;
  pad: string;
}) {
  const isLinks = layoutMode === "links";
  const items = block.props.items;
  if (items.length === 0) {
    if (!isEditorPreview) return null;
    return (
      <section className={isLinks ? `mx-auto grid max-w-[520px] gap-3 px-5 ${pad}` : `mx-auto grid max-w-[1180px] gap-6 px-5 @3xl:px-10 ${pad}`}>
        {!isLinks ? <SectionHead number={number} eyebrow={block.props.eyebrow} title={block.props.title} /> : null}
        <p className="m-0 rounded-[var(--sp-radius-card)] border border-dashed border-(--sp-line) p-6 text-sm text-(--sp-muted)">
          Adicione uma pergunta no painel ao lado. Sem itens, este bloco não aparece no site.
        </p>
      </section>
    );
  }
  const isSplit = block.variant === "split" && !isLinks;

  return (
    <section
      className={
        isLinks
          ? `mx-auto grid max-w-[520px] gap-4 px-5 ${pad}`
          : `mx-auto grid max-w-[1180px] gap-8 px-5 @3xl:px-10 ${pad}`
      }
    >
      <div
        className={
          isSplit
            ? "grid gap-8 border-t border-current pt-4 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] @3xl:gap-10"
            : "grid gap-6 border-t border-current pt-4"
        }
      >
        <div className="grid content-start gap-5">
          {!isLinks ? (
            <p className={`${monoFont} m-0 flex items-baseline gap-3 text-[11px] tracking-[0.14em] uppercase text-(--sp-muted)`}>
              <span className="text-[color:var(--sp-section-number,currentColor)]">{number}</span>
              {block.props.eyebrow ? <span>{block.props.eyebrow}</span> : null}
            </p>
          ) : null}
          {block.props.title ? (
            <h2 className={`${displayFont} m-0 text-[32px] leading-[1.05] font-normal tracking-[-0.02em] @3xl:text-[40px]`}>
              <MarkedSiteText text={block.props.title} />
            </h2>
          ) : null}
          {block.props.intro ? (
            <p className="m-0 max-w-[46ch] text-[15.5px] leading-relaxed text-(--sp-muted)">
              {block.props.intro}
            </p>
          ) : null}
        </div>
        <div className="grid">
          {items.map(item => (
            <details
              key={item.id}
              className="group border-b border-(--sp-line) first:border-t first:border-t-(--sp-line) @3xl:first:border-t-0"
            >
              <summary className="flex min-h-12 cursor-pointer list-none items-start justify-between gap-6 py-5 text-[17px] leading-snug font-semibold [&::-webkit-details-marker]:hidden">
                <span>{item.question}</span>
                <span
                  aria-hidden
                  className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-current text-sm leading-none transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="m-0 max-w-[62ch] pb-6 text-[15.5px] leading-relaxed whitespace-pre-line text-(--sp-muted)">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function StudioFeedBlockView({
  block,
  revisedBio,
  number,
  handle,
  recentPosts,
  layoutMode,
  effectiveWhatsApp,
  isPilot = false,
  pilotFallbackEmail,
  pilotContactChannel,
  isEditorPreview,
  pad,
}: {
  block: SiteStudioFeedBlock;
  revisedBio?: boolean;
  number: string;
  handle: string;
  recentPosts: SitePostPreview[];
  layoutMode: SiteLayoutMode;
  effectiveWhatsApp: string;
  isPilot?: boolean;
  pilotFallbackEmail?: string;
  pilotContactChannel?: "whatsapp" | "email" | "none";
  isEditorPreview: boolean;
  pad: string;
}) {
  const isLinks = layoutMode === "links";
  const posts = resolveStudioFeedPosts(recentPosts, {
    mode: block.props.mode,
    pinnedPostIds: block.props.pinnedPostIds,
    limit: block.props.limit,
  });

  if (posts.length === 0) {
    if (!isEditorPreview) return null;
    return (
      <section className={isLinks ? `mx-auto grid max-w-[520px] gap-3 px-5 ${pad}` : `mx-auto grid max-w-[1180px] gap-6 px-5 @3xl:px-10 ${pad}`}>
        {!isLinks ? <SectionHead number={number} eyebrow={block.props.eyebrow} title={block.props.title} /> : null}
        <p className="m-0 rounded-[var(--sp-radius-card)] border border-dashed border-(--sp-line) p-6 text-sm text-(--sp-muted)">
          {block.props.mode === "manual"
            ? "Nenhum post selecionado ou os posts escolhidos não estão mais exportados no Estúdio."
            : "Ainda não há posts exportados no Estúdio para exibir aqui."}
        </p>
      </section>
    );
  }

  const rawFeedHref = block.props.linkHref || (handle ? instagramProfileUrl(handle) : "");
  const feedHref = isPilot
    ? resolveSiteCtaHref({
        href: rawFeedHref,
        defaultMessage: "Olá! Vim pelo site e gostaria de mais informações.",
        effectiveWhatsApp,
        fallbackEmail: pilotFallbackEmail,
        pilotContactChannel,
      }) || ""
    : rawFeedHref;
  const resolvedBioLinkHref =
    block.props.linkHref && isPilot
      ? resolveSiteCtaHref({
          href: block.props.linkHref,
          defaultMessage: "Olá! Vim pelo site e gostaria de mais informações.",
          effectiveWhatsApp,
          fallbackEmail: pilotFallbackEmail,
          pilotContactChannel,
        }) || ""
      : block.props.linkHref;
  const resolvedFeedLabel = isPilot
    ? resolvePilotCtaLabel(block.props.linkLabel || "Ver no Instagram →", feedHref || null, pilotContactChannel)
    : block.props.linkLabel || "Ver no Instagram →";
  const resolvedBioLinkLabel = isPilot
    ? resolvePilotCtaLabel(block.props.linkLabel || "Abrir link do feed", resolvedBioLinkHref || null, pilotContactChannel)
    : block.props.linkLabel || "Abrir link do feed";
  const isList = block.variant === "list";
  const profileHref = revisedBio && handle ? instagramProfileUrl(handle) : "";
  const postHref = (post: SitePostPreview) => revisedBio ? instagramPostUrl(post.instagramPermalink) : feedHref;

  return (
    <section
      className={
        isLinks
          ? `mx-auto grid max-w-[520px] gap-3 px-5 ${pad}`
          : `mx-auto grid max-w-[1180px] gap-10 px-5 @3xl:px-10 ${pad}`
      }
    >
      {isLinks ? (
        <p className={`${monoFont} m-0 text-[11px] tracking-[0.14em] uppercase text-(--sp-muted)`}>
          {block.props.eyebrow || block.props.title}
        </p>
      ) : (
        <SectionHead
          number={number}
          eyebrow={block.props.eyebrow}
          title={block.props.title}
          aside={
            feedHref ? (
              <a
                href={feedHref}
                {...externalLinkProps(feedHref)}
                className="text-sm font-semibold underline decoration-(--sp-accent) decoration-2 underline-offset-4"
              >
                {resolvedFeedLabel}
              </a>
            ) : null
          }
        />
      )}

      {isList ? (
        <div className={isLinks ? "grid gap-3" : "grid gap-3 @3xl:grid-cols-2"}>
          {posts.map(post => {
            const href = postHref(post);
            const inner = (
              <>
                <span className="h-16 w-14 shrink-0 overflow-hidden rounded-[var(--sp-radius-media)] bg-(--sp-soft)" aria-hidden={revisedBio || undefined}>
                  {post.coverImage ? (
                    <img src={post.coverImage} alt="" className="h-full w-full object-cover" />
                  ) : revisedBio ? null : (
                    <span className={`${displayFont} flex h-full w-full items-center justify-center p-1 text-center text-xs`}>
                      {post.title.slice(0, 12)}
                    </span>
                  )}
                </span>
                <span className="grid min-w-0 gap-1">
                  <strong className="line-clamp-1 text-[14.5px] font-semibold">{post.title}</strong>
                  {post.caption ? (
                    <span className="line-clamp-2 text-[12.5px] text-(--sp-muted)">{post.caption}</span>
                  ) : null}
                </span>
              </>
            );
            return href ? (
              <a
                key={post.id}
                href={href}
                {...externalLinkProps(href)}
                aria-label={revisedBio ? `${post.title} no Instagram` : undefined}
                className="flex items-center gap-3.5 rounded-[var(--sp-radius-card)] border border-(--sp-line) bg-(--sp-surface) p-3 transition-transform hover:-translate-y-0.5"
              >
                {inner}
              </a>
            ) : (
              <div
                key={post.id}
                className="flex items-center gap-3.5 rounded-[var(--sp-radius-card)] border border-(--sp-line) bg-(--sp-surface) p-3"
              >
                {inner}
              </div>
            );
          })}
        </div>
      ) : (
        <div className={isLinks ? "grid grid-cols-3 gap-2" : "grid grid-cols-2 gap-3 @3xl:grid-cols-4 @3xl:gap-4"}>
          {posts.map(post => {
            const href = postHref(post);
            const cardBody = (
              <>
                <span
                  className={`block overflow-hidden bg-(--sp-soft) ${
                    isLinks
                      ? "rounded-[min(calc(var(--sp-radius-media)*2),calc(var(--sp-radius-media)+4px))]"
                      : "rounded-[min(calc(var(--sp-radius-media)*1.5),calc(var(--sp-radius-media)+2px))]"
                  }`}
                >
                  {post.coverImage ? (
                    <img
                      src={post.coverImage}
                      alt=""
                      className="aspect-[4/5] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : revisedBio ? <span aria-hidden className="block aspect-[4/5]" /> : (
                    <span className={`${displayFont} flex aspect-[4/5] items-end leading-tight ${isLinks ? "p-2 text-xs" : "p-4 text-lg"}`}>
                      {post.title}
                    </span>
                  )}
                </span>
                {isLinks && !revisedBio ? null : <span className="line-clamp-2 text-[13px] leading-snug font-medium">{post.title}</span>}
              </>
            );
            return href ? (
              <a
                key={post.id}
                href={href}
                {...externalLinkProps(href)}
                className="group grid gap-2.5"
                aria-label={revisedBio ? `${post.title} no Instagram` : post.title}
              >
                {cardBody}
              </a>
            ) : (
              <div key={post.id} className="group grid gap-2.5">
                {cardBody}
              </div>
            );
          })}
        </div>
      )}
      {profileHref ? (
        <a href={profileHref} {...externalLinkProps(profileHref)} className="inline-flex min-h-11 w-fit items-center text-sm font-semibold underline underline-offset-4">
          Ver perfil no Instagram
        </a>
      ) : null}
      {revisedBio && resolvedBioLinkHref && resolvedBioLinkHref !== profileHref ? (
        <a href={resolvedBioLinkHref} {...externalLinkProps(resolvedBioLinkHref)} className="inline-flex min-h-11 w-fit items-center text-sm font-semibold underline underline-offset-4">
          {resolvedBioLinkLabel}
        </a>
      ) : null}
    </section>
  );
}

function ContactBlockView({
  block,
  layoutMode,
  effectiveWhatsApp,
  isPilot = false,
  pilotFallbackEmail,
  pilotContactChannel,
  isEditorPreview,
}: {
  block: SiteContactBlock;
  layoutMode: SiteLayoutMode;
  effectiveWhatsApp: string;
  isPilot?: boolean;
  pilotFallbackEmail?: string;
  pilotContactChannel?: "whatsapp" | "email" | "none";
  isEditorPreview: boolean;
}) {
  const isLinks = layoutMode === "links";
  const inverted = block.surface === "contrast";
  const safeMapUrl = isSafeGoogleMapsUrl(block.props.mapUrl) ? block.props.mapUrl!.trim() : "";
  const isCard = block.variant === "card" && !isLinks;

  return (
    <section
      className={
        isLinks
          ? "mx-auto grid max-w-[520px] gap-4 px-5 py-8"
          : "mx-auto grid max-w-[1180px] gap-6 px-5 py-16 @3xl:px-10 @3xl:py-24"
      }
    >
      <div
        className={
          isCard
            ? "grid gap-8 rounded-[var(--sp-radius-card)] border border-(--sp-line) bg-(--sp-surface) p-6 @3xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] @3xl:p-10"
            : isLinks
              ? "grid gap-6"
              : "grid gap-6 @3xl:grid-cols-[minmax(0,1fr)_auto] @3xl:items-end"
        }
      >
        <div className="grid gap-4">
          {block.props.eyebrow ? (
            <p className={`${monoFont} m-0 text-[11px] tracking-[0.14em] uppercase opacity-70`}>
              {block.props.eyebrow}
            </p>
          ) : null}
          {block.props.title ? (
            <h2
              className={`${displayFont} m-0 font-normal tracking-[-0.025em] text-balance ${isLinks ? "text-[34px] leading-[1.04]" : "max-w-[18ch] text-[40px] leading-[1] @3xl:text-[64px]"}`}
            >
              <MarkedSiteText text={block.props.title} />
            </h2>
          ) : null}
          {block.props.description ? (
            <p className="m-0 max-w-[54ch] text-[16px] leading-relaxed text-(--sp-muted)">
              {block.props.description}
            </p>
          ) : null}
        </div>

        <div className="grid content-start gap-4">
          <div className="flex flex-wrap gap-3">
            <CtaButton
              cta={block.props.cta}
              defaultMessage="Olá! Vim pelo site e gostaria de falar no WhatsApp."
              effectiveWhatsApp={effectiveWhatsApp}
              isPilot={isPilot}
              pilotFallbackEmail={pilotFallbackEmail}
              pilotContactChannel={pilotContactChannel}
              isEditorPreview={isEditorPreview}
              inverted={inverted}
            />
            <CtaButton
              cta={block.props.secondaryCta}
              defaultMessage="Olá! Vim pelo site e gostaria de falar no WhatsApp."
              effectiveWhatsApp={effectiveWhatsApp}
              isPilot={isPilot}
              pilotFallbackEmail={pilotFallbackEmail}
              pilotContactChannel={pilotContactChannel}
              isEditorPreview={isEditorPreview}
              variant="secondary"
              inverted={inverted}
            />
          </div>
          {(block.props.address || block.props.hours || safeMapUrl) ? (
            <div className="grid gap-1 text-[14px] text-(--sp-muted)">
              {block.props.address ? <p className="m-0">{block.props.address}</p> : null}
              {block.props.hours ? <p className="m-0">{block.props.hours}</p> : null}
              {safeMapUrl ? (
                <a
                  href={safeMapUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-fit items-center gap-1 font-semibold text-current underline decoration-(--sp-accent) underline-offset-4"
                >
                  Abrir localização no Google Maps →
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function SiteBlockRenderer({
  block,
  revisedBio,
  number,
  brand,
  handle,
  email,
  layoutMode,
  recentPosts,
  effectiveWhatsApp,
  isPilot = false,
  pilotFallbackEmail,
  pilotContactChannel,
  isEditorPreview,
  pad,
  decorative,
}: {
  block: SiteBlock;
  revisedBio?: boolean;
  number: string;
  brand: string;
  handle: string;
  email?: string;
  layoutMode: SiteLayoutMode;
  recentPosts: SitePostPreview[];
  effectiveWhatsApp: string;
  isPilot?: boolean;
  pilotFallbackEmail?: string;
  pilotContactChannel?: "whatsapp" | "email" | "none";
  isEditorPreview: boolean;
  pad: string;
  decorative: boolean;
}) {
  switch (block.type) {
    case "hero":
      return (
        <HeroBlockView
          pad={pad}
          decorative={decorative}
          block={block}
          brand={brand}
          handle={handle}
          layoutMode={layoutMode}
          effectiveWhatsApp={effectiveWhatsApp}
          isPilot={isPilot}
          pilotFallbackEmail={pilotFallbackEmail}
          pilotContactChannel={pilotContactChannel}
          isEditorPreview={isEditorPreview}
        />
      );
    case "content":
      return <ContentBlockView block={block} number={number} layoutMode={layoutMode} pad={pad} decorative={decorative} isEditorPreview={isEditorPreview} />;
    case "offers":
      return (
        <OffersBlockView
          revisedBio={revisedBio}
          pad={pad}
          block={block}
          number={number}
          brand={brand}
          email={email}
          layoutMode={layoutMode}
          effectiveWhatsApp={effectiveWhatsApp}
          isPilot={isPilot}
          pilotFallbackEmail={pilotFallbackEmail}
          pilotContactChannel={pilotContactChannel}
          isEditorPreview={isEditorPreview}
        />
      );
    case "proof":
      return <ProofBlockView pad={pad} block={block} number={number} layoutMode={layoutMode} isEditorPreview={isEditorPreview} />;
    case "gallery":
      return (
        <GalleryBlockView
          pad={pad}
          block={block}
          number={number}
          layoutMode={layoutMode}
          isPilot={isPilot}
          isEditorPreview={isEditorPreview}
        />
      );
    case "faq":
      return <FaqBlockView pad={pad} block={block} number={number} layoutMode={layoutMode} isEditorPreview={isEditorPreview} />;
    case "studio_feed":
      return (
        <StudioFeedBlockView
          revisedBio={revisedBio}
          pad={pad}
          block={block}
          number={number}
          handle={handle}
          recentPosts={recentPosts}
          layoutMode={layoutMode}
          effectiveWhatsApp={effectiveWhatsApp}
          isPilot={isPilot}
          pilotFallbackEmail={pilotFallbackEmail}
          pilotContactChannel={pilotContactChannel}
          isEditorPreview={isEditorPreview}
        />
      );
    case "contact":
      return (
        <ContactBlockView
          block={block}
          layoutMode={layoutMode}
          effectiveWhatsApp={effectiveWhatsApp}
          isPilot={isPilot}
          pilotFallbackEmail={pilotFallbackEmail}
          pilotContactChannel={pilotContactChannel}
          isEditorPreview={isEditorPreview}
        />
      );
  }
}
