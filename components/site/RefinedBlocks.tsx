/* eslint-disable @next/next/no-img-element -- dynamic user-uploaded/remote media on published pages. */
import type { CSSProperties, ReactNode } from "react";
import { NOTEBOOK_WAVE_PATHS, type ResolvedBlockEffect } from "@/lib/site/effects";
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
  type SiteMediaRef,
  type SiteOfferBlockItem,
  type SiteOffersBlock,
  type SiteProofBlock,
  type SiteProofItem,
  type SiteStudioFeedBlock,
  type SiteSurface,
} from "@/lib/site/schema";
import { resolveStudioFeedPosts, type SitePostPreview } from "@/lib/site/studioFeed";
import { buildOfferWhatsAppMessage, resolveSiteCtaHref } from "@/lib/site/whatsapp";
import { MarkedSiteText, displayFont, externalLinkProps, instagramProfileUrl, mediaImgProps } from "./shared";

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
  if (block.type === "hero" && !previous) return "pt-9 pb-12 @3xl:pt-16 @3xl:pb-20";
  const flows = previous?.surface === block.surface;
  return `${flows ? "pt-0" : "pt-12 @3xl:pt-20"} pb-12 @3xl:pb-20`;
}

type Shared = {
  pad: string;
  brand: string;
  effectiveWhatsApp: string;
  isEditorPreview: boolean;
};

const bodyText = "m-0 text-[16px] leading-[1.6] text-(--sp-muted)";
const buttonBase =
  "inline-flex min-h-12 max-w-full items-center justify-center rounded-[var(--sp-radius-btn)] px-5 py-2.5 text-center text-[16px] leading-tight font-semibold transition-opacity hover:opacity-85";
const primaryButton = `${buttonBase} bg-(--sp-fill) text-(--sp-on-fill)`;
const secondaryButton = `${buttonBase} border border-current text-(--sp-ink)`;
const textLink =
  "inline-flex min-h-11 items-center text-[16px] font-semibold text-(--sp-ink) underline decoration-1 underline-offset-[5px] hover:decoration-2";

function Media({ media, fallbackAlt, className }: { media: SiteMediaRef; fallbackAlt: string; className: string }) {
  return (
    <img
      {...mediaImgProps(media)}
      alt={media.decorative ? "" : media.alt || fallbackAlt}
      className={`block w-full rounded-[var(--sp-radius-media)] ${className}`}
    />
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
  });
  if (!href) return shared.isEditorPreview ? <PendingButton label={cta.label} /> : null;
  return (
    <a href={href} {...externalLinkProps(href)} className={secondary ? secondaryButton : primaryButton}>
      {cta.label}
    </a>
  );
}

function PendingButton({ label }: { label: string }) {
  return (
    <span className={`${buttonBase} border border-dashed border-current opacity-75`}>{label} (falta o WhatsApp)</span>
  );
}

function Heading({ title, eyebrow, children }: { title: string; eyebrow?: string; children?: ReactNode }) {
  if (!title.trim() && !eyebrow?.trim() && !children) return null;
  return (
    <div className="grid content-start justify-items-start gap-3">
      {eyebrow?.trim() ? <p className="m-0 text-[16px] font-semibold text-(--sp-muted)">{eyebrow}</p> : null}
      {title.trim() ? (
        <h2
          className={`${displayFont} m-0 max-w-[24ch] text-[28px] leading-[1.14] font-normal tracking-[-0.015em] text-balance @3xl:text-[40px]`}
        >
          <MarkedSiteText text={title} />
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

function Hero({ block, shared, effect, groupCredential }: { block: SiteHeroBlock; shared: Shared; effect?: ResolvedBlockEffect; groupCredential?: boolean }) {
  const { eyebrow, credential, title, subtitle, image, primaryCta, secondaryCta } = block.props;
  const credentialParts = groupCredential && credential
    ? /^(.*?)(CRP +[0-9]+(?:[-/][0-9]+)+)(.*)$/u.exec(credential)
    : null;
  const centered = block.variant === "editorial";
  const hasArt = Boolean(image || effect);
  const fallbackAlt = plainSiteText(title) || shared.brand;

  const copy = (
    <div className={`grid gap-5 ${centered ? "mx-auto max-w-[46rem] justify-items-center text-center" : "justify-items-start"}`}>
      {eyebrow.trim() ? <p className="m-0 text-[16px] font-semibold text-(--sp-muted)">{eyebrow}</p> : null}
      {credential ? (
        <p className={`m-0 text-[16px] font-semibold${groupCredential ? " min-w-0 wrap-anywhere" : ""}`}>
          {credentialParts ? <>{credentialParts[1]}<span className="whitespace-nowrap">{credentialParts[2]}</span>{credentialParts[3]}</> : credential}
        </p>
      ) : null}
      <h1
        className={`${displayFont} m-0 max-w-[16ch] text-[clamp(2rem,10cqi,2.5rem)] leading-[1.06] font-normal tracking-[-0.02em] text-balance @3xl:text-[52px] @5xl:text-[62px]`}
      >
        <MarkedSiteText text={title} />
      </h1>
      {subtitle ? <p className="m-0 max-w-[46ch] text-[18px] leading-[1.5] text-(--sp-muted) @3xl:text-[20px]">{subtitle}</p> : null}
      <div className={`mt-1 flex flex-wrap gap-3 ${centered ? "justify-center" : ""}`}>
        <Button cta={primaryCta} defaultMessage="Olá! Vim pelo site e gostaria de mais informações." shared={shared} />
        <Button cta={secondaryCta} defaultMessage="Olá! Vim pelo site e gostaria de falar no WhatsApp." shared={shared} secondary />
      </div>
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
  const { eyebrow, title, body, image, badges, steps = [] } = block.props;
  if (!title.trim() && !body.trim() && !image && steps.length === 0 && badges.length === 0) {
    return <EmptyBlock pad={shared.pad} title="Conteúdo">Escreva um título ou texto no painel ao lado. Vazio, este bloco não aparece no site.</EmptyBlock>;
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
  const { eyebrow, title, items } = block.props;
  if (items.length === 0) {
    return <EmptyBlock pad={shared.pad} title={title}>Adicione ofertas ou serviços no painel ao lado. Sem itens, este bloco não aparece no site.</EmptyBlock>;
  }

  const action = (item: SiteOfferBlockItem, className: string) => {
    const href =
      resolveSiteCtaHref({
        href: item.ctaHref,
        whatsappMessage: item.whatsappMessage,
        defaultMessage: buildOfferWhatsAppMessage(item.title, shared.brand),
        effectiveWhatsApp: shared.effectiveWhatsApp,
      }) || (email?.trim() ? `mailto:${email.trim()}` : "");
    const label = item.ctaLabel || "Saber mais";
    if (!href) return shared.isEditorPreview ? <PendingButton label={label} /> : null;
    return (
      <a href={href} {...externalLinkProps(href)} aria-label={`${label}: ${plainSiteText(item.title)}`} className={className}>
        {label}
      </a>
    );
  };

  if (block.variant === "list") {
    return (
      <section className={`${refinedContainer} grid gap-7 @4xl:gap-10 ${shared.pad}`}>
        <Heading title={title} eyebrow={eyebrow} />
        <ul className="m-0 grid list-none border-b border-(--sp-line) p-0">
          {items.map(item => (
            <li
              key={item.id}
              className="grid gap-4 border-t border-(--sp-line) py-6 @3xl:grid-cols-[minmax(0,1fr)_auto] @3xl:items-center @3xl:gap-10"
            >
              <div className="grid gap-2">
                <h3 className={`${displayFont} m-0 text-[22px] leading-[1.25] font-normal @3xl:text-[25px]`}>
                  <MarkedSiteText text={item.title} />
                </h3>
                {item.badge ? <p className="m-0 text-[16px] font-semibold">{item.badge}</p> : null}
                {item.description ? <p className={`${bodyText} max-w-[60ch]`}>{item.description}</p> : null}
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

  const columns =
    items.length === 1 ? "max-w-[34rem]" : items.length % 3 === 0 ? "@2xl:grid-cols-2 @4xl:grid-cols-3" : "@2xl:grid-cols-2";
  return (
    <section className={`${refinedContainer} grid gap-7 @4xl:gap-10 ${shared.pad}`}>
      <Heading title={title} eyebrow={eyebrow} />
      <ul className={`m-0 grid list-none gap-4 p-0 @4xl:gap-5 ${columns}`}>
        {items.map(item => (
          <li
            key={item.id}
            className="flex flex-col gap-5 overflow-hidden rounded-[var(--sp-radius-card)] border border-(--sp-line) bg-(--sp-surface) p-5 @3xl:p-6"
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
              {item.description ? <p className={bodyText}>{item.description}</p> : null}
              {item.price ? <p className="m-0 text-[18px] font-semibold">{item.price}</p> : null}
            </div>
            {action(item, item.featured ? primaryButton : secondaryButton)}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Quote({ item, large = false }: { item: SiteProofItem; large?: boolean }) {
  return (
    <figure className={`m-0 grid content-start gap-4 ${large ? "" : "border-t border-(--sp-line) pt-5"}`}>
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
  const { eyebrow, title, items } = block.props;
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
          {list.map(item => <Quote key={item.id} item={item} />)}
        </div>
      ) : null}
    </section>
  );
}

function Gallery({ block, shared, servicesLink }: { block: SiteGalleryBlock; shared: Shared; servicesLink?: string }) {
  const { eyebrow, title, items, imageFit } = block.props;
  if (items.length === 0) {
    return <EmptyBlock pad={shared.pad} title={title}>Adicione fotos da Biblioteca no painel ao lado. Sem fotos, este bloco não aparece no site.</EmptyBlock>;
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
    const shape = lead ? "aspect-[4/5] @3xl:aspect-auto @3xl:h-full @3xl:min-h-0" : closing ? "aspect-[4/3] @3xl:aspect-[4/5]" : "aspect-[4/5]";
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

  const columns = compact ? "grid-cols-2 @3xl:grid-cols-3" : opening || items.length % 3 === 0 ? "@md:grid-cols-2 @3xl:grid-cols-3" : items.length > 1 ? "@md:grid-cols-2" : "max-w-[34rem]";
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
  const href = linkHref || (handle ? instagramProfileUrl(handle) : "");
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
          <a href={href} {...externalLinkProps(href)} className={textLink}>{linkLabel || "Ver no Instagram"}</a>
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

function Contact({ block, shared, effect }: { block: SiteContactBlock; shared: Shared; effect?: ResolvedBlockEffect }) {
  const { eyebrow, title, description, cta, secondaryCta, address, hours, mapUrl } = block.props;
  // Never an iframe: the map opens on Google, and only on its own hosts.
  const safeMapUrl = isSafeGoogleMapsUrl(mapUrl) ? mapUrl!.trim() : "";
  const isCard = block.variant === "card";
  const hasDetails = Boolean(address || hours || safeMapUrl);
  const fallback = "Olá! Vim pelo site e gostaria de falar no WhatsApp.";

  return (
    <section className={`relative overflow-hidden ${shared.pad}`}>
      {effect ? <span aria-hidden data-effect={effect} className="sp-light" /> : null}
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
  handle,
  email,
  recentPosts,
  ...shared
}: Shared & {
  block: SiteBlock;
  effect?: ResolvedBlockEffect;
  groupCredential?: boolean;
  servicesLink?: string;
  handle: string;
  email?: string;
  recentPosts: SitePostPreview[];
}) {
  switch (block.type) {
    case "hero":
      return <Hero block={block} shared={shared} effect={effect} groupCredential={groupCredential} />;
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
      return <Contact block={block} shared={shared} effect={effect} />;
  }
}
