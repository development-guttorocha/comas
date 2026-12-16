/* eslint-disable @next/next/no-img-element -- dynamic user-uploaded/remote media on published pages. */
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { plainSiteText, type SiteOfferItem, type SitePage } from "@/lib/site/model";
import {
  buildOfferWhatsAppMessage,
  buildWhatsAppUrl,
  resolveEffectiveWhatsAppNumber,
  resolveSiteCtaHref,
} from "@/lib/site/whatsapp";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import type { SocialTheme } from "@/lib/social/types";

export type SitePostPreview = {
  id: string;
  title: string;
  caption?: string;
  updatedAt?: string;
  coverImage?: string;
};

type Props = {
  page: SitePage;
  theme?: SocialTheme | null;
  recentPosts?: SitePostPreview[];
  previewBanner?: boolean;
  previewHasPublished?: boolean;
  /** Where the brand in the header leads: "/" on a domain, "/teste-gutto" under the platform domain. */
  homeHref?: string;
  isEditorPreview?: boolean;
};

function external(raw?: string | null): { target?: string; rel?: string } {
  return /^https?:\/\//i.test(raw ?? "") ? { target: "_blank", rel: "noreferrer" } : {};
}

function instagramUrl(handle: string): string {
  const clean = handle.replace(/^@/, "").trim();
  return clean ? `https://instagram.com/${clean}` : "https://instagram.com/";
}

/** Relative luminance (0–1) of a #rrggbb color; unknown formats count as dark. */
function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0;
  const n = parseInt(m[1]!, 16);
  const channel = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** Text color that reads on top of `bg`: the page ink or the page background, whichever contrasts more. */
function readableOn(bg: string, a: string, b: string): string {
  const lb = luminance(bg);
  const contrast = (c: string) => {
    const lc = luminance(c);
    return (Math.max(lb, lc) + 0.05) / (Math.min(lb, lc) + 0.05);
  };
  return contrast(a) >= contrast(b) ? a : b;
}

/** `_palavra_` in a title becomes the serif italic accent used across the platform. */
function Marked({ text }: { text: string }) {
  const parts = text.split(/(_[^_]+_)/g).filter(Boolean);
  return (
    <>
      {parts.map((part, i) =>
        /^_[^_]+_$/.test(part) ? (
          <em key={i} className="italic">
            {part.slice(1, -1)}
          </em>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

const serif = "font-[family-name:var(--font-studio-serif)]";
const mono = "font-[family-name:var(--font-studio-mono)]";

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
    <div className="grid gap-5 border-t border-(--sp-ink) pt-4 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] @3xl:gap-10">
      <p className={`${mono} m-0 flex items-baseline gap-3 text-[11px] tracking-[0.14em] uppercase text-(--sp-muted)`}>
        <span className="text-(--sp-ink)">{number}</span>
        {eyebrow ? <span>{eyebrow}</span> : null}
      </p>
      <div className="flex flex-wrap items-end justify-between gap-4">
        {title ? (
          <h2 className={`${serif} m-0 max-w-[22ch] text-[32px] leading-[1.05] font-normal tracking-[-0.02em] @3xl:text-[44px]`}>
            <Marked text={title} />
          </h2>
        ) : null}
        {aside}
      </div>
    </div>
  );
}

/** Public editorial page renderer for the workspace's site (used both live on `/` & `/p/[slug]` and inside the split preview). */
export default function SitePageView({
  page,
  theme,
  recentPosts = [],
  previewBanner = false,
  previewHasPublished = false,
  isEditorPreview = false,
  homeHref = "/",
}: Props) {
  const activeTheme = theme ?? DEFAULT_SOCIAL_THEME;
  const palette = activeTheme.palette;
  const bg = palette.background || "#F7F5F3";
  const ink = palette.primary || "#190701";
  const accent = palette.accent || ink;
  const surface = palette.surface || "#FFFFFF";
  // Without a theme (old callers) the page keeps the Texto em Ciclo @; a workspace without an @ shows none.
  const handle = page.contact.instagramHandle || activeTheme.handle || (theme ? "" : "@textoemciclo");
  const brand = activeTheme.brandName || "Texto em Ciclo";
  const isLinks = page.template === "links";
  const visiblePosts = page.recentPosts.enabled ? recentPosts.slice(0, page.recentPosts.limit) : [];
  const effectiveWhatsApp = resolveEffectiveWhatsAppNumber(page, activeTheme.whatsappNumber);
  const heroPrimaryHref = page.hero.ctaLabel
    ? resolveSiteCtaHref({
        href: page.hero.ctaHref,
        whatsappMessage: page.hero.ctaWhatsappMessage,
        defaultMessage: "Olá! Vim pelo site e gostaria de mais informações.",
        effectiveWhatsApp,
      })
    : null;
  const heroSecondaryHref = page.hero.secondaryLabel
    ? resolveSiteCtaHref({
        href: page.hero.secondaryHref,
        whatsappMessage: page.hero.secondaryWhatsappMessage,
        defaultMessage: "Olá! Vim pelo site e gostaria de falar no WhatsApp.",
        effectiveWhatsApp,
      })
    : null;
  const footerWhatsAppHref = effectiveWhatsApp
    ? buildWhatsAppUrl(effectiveWhatsApp, "Olá! Vim pelo site e gostaria de falar no WhatsApp.")
    : null;

  const resolveOfferHref = (item: SiteOfferItem): string | null => {
    const resolved = resolveSiteCtaHref({
      href: item.ctaHref,
      whatsappMessage: item.whatsappMessage,
      defaultMessage: buildOfferWhatsAppMessage(item.title, brand),
      effectiveWhatsApp,
    });
    if (resolved) return resolved;
    if (page.contact.email?.trim()) return `mailto:${page.contact.email.trim()}`;
    return null;
  };

  const vars = {
    "--sp-bg": bg,
    "--sp-surface": surface,
    "--sp-ink": ink,
    "--sp-accent": accent,
    "--sp-on-accent": readableOn(accent, ink, bg === ink ? surface : bg),
    "--sp-on-ink": bg,
    "--sp-soft": palette.accentSoft || `color-mix(in srgb, ${accent} 12%, ${bg})`,
    "--sp-muted": palette.muted || `color-mix(in srgb, ${ink} 68%, ${bg})`,
    "--sp-line": `color-mix(in srgb, ${ink} 16%, transparent)`,
    backgroundColor: bg,
    color: ink,
  } as CSSProperties;

  const showManifesto = page.manifesto.enabled && Boolean(page.manifesto.title || page.manifesto.body);
  const showOffers = page.offers.enabled && page.offers.items.length > 0;
  const showTestimonials = page.testimonials.enabled && page.testimonials.items.length > 0;
  const showFaq = page.faq.enabled && page.faq.items.length > 0;
  const showPosts = visiblePosts.length > 0;

  let counter = 0;
  const nextNumber = () => String(++counter).padStart(2, "0");

  const banner = previewBanner ? (
    <div className="sticky top-0 z-40 flex items-center justify-between gap-3 bg-[#190701] px-4 py-2 text-xs text-[#f7f5f3]">
      <span>
        {previewHasPublished
          ? "Pré-visualização do rascunho (existem alterações ainda não publicadas)."
          : "Pré-visualização do rascunho. Só você vê esta versão."}
      </span>
      <Link
        href={`/admin/site/${encodeURIComponent(page.slug)}`}
        className="rounded-full bg-[#f7f5f3] px-3 py-1 font-semibold text-[#190701]"
      >
        Voltar ao editor
      </Link>
    </div>
  ) : null;

  const primaryCta = page.hero.ctaLabel ? (
    heroPrimaryHref ? (
      <a
        href={heroPrimaryHref}
        {...external(heroPrimaryHref)}
        className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-(--sp-ink) px-6 text-[15px] font-semibold text-(--sp-on-ink) transition-transform hover:-translate-y-0.5"
      >
        {page.hero.ctaLabel}
        <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
      </a>
    ) : isEditorPreview ? (
      <span className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-dashed border-(--sp-ink)/45 px-5 text-[14px] font-medium text-(--sp-muted)">
        {page.hero.ctaLabel} · WhatsApp pendente
      </span>
    ) : null
  ) : null;

  const secondaryCta = page.hero.secondaryLabel ? (
    heroSecondaryHref ? (
      <a
        href={heroSecondaryHref}
        {...external(heroSecondaryHref)}
        className="inline-flex min-h-12 items-center justify-center rounded-full border border-(--sp-ink) px-6 text-[15px] font-semibold text-(--sp-ink) transition-colors hover:bg-(--sp-ink) hover:text-(--sp-on-ink)"
      >
        {page.hero.secondaryLabel}
      </a>
    ) : isEditorPreview ? (
      <span className="inline-flex min-h-12 items-center justify-center rounded-full border border-dashed border-(--sp-ink)/45 px-5 text-[14px] font-medium text-(--sp-muted)">
        {page.hero.secondaryLabel} · WhatsApp pendente
      </span>
    ) : null
  ) : null;

  /* ------------------------------------------------------------------ */
  /* Links da bio: one narrow column, big tappable rows.                 */
  /* ------------------------------------------------------------------ */
  if (isLinks) {
    const visibleLinkOffers = page.offers.enabled
      ? page.offers.items
          .map(item => ({ item, href: resolveOfferHref(item) }))
          .filter(({ href }) => Boolean(href) || isEditorPreview)
      : [];

    return (
      <div className="comas-site-root @container min-h-dvh w-full [color-scheme:light]" style={vars}>
        {banner}
        <main className="mx-auto grid max-w-[520px] gap-8 px-5 pt-12 pb-16">
          <section data-site-section="hero" className="grid justify-items-center gap-4 text-center">
            {page.hero.imageUrl ? (
              <img
                src={page.hero.imageUrl}
                alt=""
                className="h-28 w-28 rounded-full object-cover ring-4 ring-(--sp-surface) outline outline-1 outline-(--sp-line)"
              />
            ) : (
              <span
                className={`${serif} grid h-28 w-28 place-items-center rounded-full bg-(--sp-accent) text-4xl italic text-(--sp-on-accent)`}
              >
                {brand.slice(0, 1)}
              </span>
            )}
            {page.hero.eyebrow ? (
              <p className={`${mono} m-0 text-[11px] tracking-[0.14em] uppercase text-(--sp-muted)`}>{page.hero.eyebrow}</p>
            ) : null}
            <h1 className={`${serif} m-0 text-[34px] leading-[1.05] font-normal tracking-[-0.02em]`}>
              <Marked text={page.hero.title} />
            </h1>
            {page.hero.subtitle ? (
              <p className="m-0 max-w-[40ch] text-[15px] leading-relaxed text-(--sp-muted)">{page.hero.subtitle}</p>
            ) : null}
          </section>

          {visibleLinkOffers.length > 0 ? (
            <section data-site-section="offers" className="grid gap-3">
              {visibleLinkOffers.map(({ item, href }) => {
                if (!href) {
                  return (
                    <div
                      key={item.id}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-dashed border-(--sp-line) bg-(--sp-surface)/60 px-5 py-4 opacity-75"
                    >
                      <span className="grid gap-1 text-left">
                        <strong className="text-[15px] font-semibold">{plainSiteText(item.title)}</strong>
                        {item.description ? <span className="text-[13px] leading-snug opacity-75">{item.description}</span> : null}
                      </span>
                      <span className={`${mono} rounded-sm bg-(--sp-soft) px-2 py-1 text-[10px] tracking-[0.06em] uppercase text-(--sp-muted)`}>
                        WhatsApp pendente
                      </span>
                    </div>
                  );
                }
                return (
                  <a
                    key={item.id}
                    href={href}
                    {...external(href)}
                    className={
                      item.featured
                        ? "group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-(--sp-ink) px-5 py-4 text-(--sp-on-ink) transition-transform hover:-translate-y-0.5"
                        : "group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-(--sp-line) bg-(--sp-surface) px-5 py-4 transition-transform hover:-translate-y-0.5"
                    }
                  >
                    <span className="grid gap-1 text-left">
                      <span className="flex flex-wrap items-center gap-2">
                        <strong className="text-[15px] font-semibold">{plainSiteText(item.title)}</strong>
                        {item.badge ? (
                          <span className={`${mono} rounded-sm bg-(--sp-accent) px-1.5 py-0.5 text-[10px] tracking-[0.08em] uppercase text-(--sp-on-accent)`}>
                            {item.badge}
                          </span>
                        ) : null}
                      </span>
                      {item.description ? <span className="text-[13px] leading-snug opacity-75">{item.description}</span> : null}
                    </span>
                    <span aria-hidden className="text-lg transition-transform group-hover:translate-x-0.5">→</span>
                  </a>
                );
              })}
            </section>
          ) : null}

          {primaryCta ? <div data-site-section="hero" className="grid">{primaryCta}</div> : null}

          {showPosts ? (
            <section data-site-section="posts" className="grid gap-3">
              <p className={`${mono} m-0 text-[11px] tracking-[0.14em] uppercase text-(--sp-muted)`}>
                {page.recentPosts.eyebrow || page.recentPosts.title}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {visiblePosts.slice(0, 6).map(post => (
                  <a
                    key={post.id}
                    href={instagramUrl(handle)}
                    target="_blank"
                    rel="noreferrer"
                    className="block overflow-hidden rounded-lg bg-(--sp-soft)"
                    aria-label={post.title}
                  >
                    {post.coverImage ? (
                      <img src={post.coverImage} alt="" className="aspect-[4/5] w-full object-cover" />
                    ) : (
                      <span className={`${serif} flex aspect-[4/5] items-end p-2 text-xs leading-tight`}>{post.title}</span>
                    )}
                  </a>
                ))}
              </div>
            </section>
          ) : null}
        </main>
        <footer data-site-section="contact" className={`${mono} flex flex-wrap justify-center gap-x-5 gap-y-2 px-5 pb-10 text-[11px] tracking-[0.08em] uppercase text-(--sp-muted)`}>
          {handle ? (
            <a href={instagramUrl(handle)} target="_blank" rel="noreferrer" className="hover:text-(--sp-ink)">{handle}</a>
          ) : null}
          {footerWhatsAppHref ? (
            <a href={footerWhatsAppHref} target="_blank" rel="noreferrer" className="hover:text-(--sp-ink)">WhatsApp</a>
          ) : null}
          {page.contact.email ? (
            <a href={`mailto:${page.contact.email}`} className="hover:text-(--sp-ink)">{page.contact.email}</a>
          ) : null}
          {page.contact.footerNote ? <span className="w-full text-center normal-case tracking-normal">{page.contact.footerNote}</span> : null}
        </footer>
      </div>
    );
  }

  /* ------------------------------------------------------------------ */
  /* Landing / turma: editorial page.                                    */
  /* ------------------------------------------------------------------ */
  const navItems: Array<{ href: string; label: string }> = [];
  if (showManifesto) navItems.push({ href: "#metodo", label: "Método" });
  if (showOffers) navItems.push({ href: "#ofertas", label: page.template === "course" ? "Turma" : "Cursos" });
  if (showTestimonials) navItems.push({ href: "#depoimentos", label: "Depoimentos" });
  if (showFaq) navItems.push({ href: "#duvidas", label: "Dúvidas" });

  const badges = page.manifesto.badges;
  const hasImage = Boolean(page.hero.imageUrl);

  return (
    <div className="comas-site-root @container min-h-dvh w-full [color-scheme:light]" style={vars}>
      {banner}

      {/* Barra do topo */}
      <header className="sticky top-0 z-30 border-b border-(--sp-line) bg-(--sp-bg)/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-4 px-5 py-3.5 @3xl:px-10">
          <Link href={homeHref} className="flex min-w-0 items-baseline gap-2.5 text-(--sp-ink)">
            <span className={`${serif} truncate text-[21px] leading-none tracking-[-0.01em]`}>{brand}</span>
            <span className={`${mono} hidden text-[10px] tracking-[0.12em] uppercase text-(--sp-muted) @xl:inline`}>{handle}</span>
          </Link>
          <nav className="flex items-center gap-1 text-[13.5px] font-medium">
            {navItems.map(item => (
              <a
                key={item.href}
                href={item.href}
                className="hidden rounded-full px-3 py-1.5 text-(--sp-muted) transition-colors hover:text-(--sp-ink) @4xl:inline"
              >
                {item.label}
              </a>
            ))}
            {page.hero.ctaLabel && heroPrimaryHref ? (
              <a
                href={heroPrimaryHref}
                {...external(heroPrimaryHref)}
                className="ml-2 hidden min-h-9 items-center rounded-full bg-(--sp-ink) px-4 font-semibold whitespace-nowrap text-(--sp-on-ink) @2xl:inline-flex"
              >
                {page.hero.ctaLabel}
              </a>
            ) : null}
          </nav>
        </div>
      </header>

      <main>
        {/* Capa */}
        <section data-site-section="hero" className="mx-auto max-w-[1180px] px-5 pt-12 pb-14 @3xl:px-10 @3xl:pt-20 @3xl:pb-20">
          <div
            className={
              hasImage
                ? "grid items-center gap-10 @4xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] @4xl:gap-16"
                : "mx-auto grid max-w-[900px] justify-items-center text-center"
            }
          >
            <div className={hasImage ? "grid gap-6" : "grid justify-items-center gap-6"}>
              {page.hero.eyebrow ? (
                <p className={`${mono} m-0 inline-flex w-fit items-center gap-2 bg-(--sp-ink) px-2.5 py-1 text-[11px] tracking-[0.12em] uppercase text-(--sp-on-ink)`}>
                  {page.hero.eyebrow}
                </p>
              ) : null}
              <h1
                className={`${serif} m-0 text-[44px] leading-[0.98] font-normal tracking-[-0.03em] text-balance @xl:text-[56px] @4xl:text-[76px]`}
              >
                <Marked text={page.hero.title} />
              </h1>
              {page.hero.subtitle ? (
                <p className="m-0 max-w-[52ch] text-[17px] leading-relaxed text-(--sp-muted) @3xl:text-[19px]">
                  {page.hero.subtitle}
                </p>
              ) : null}
              {primaryCta || secondaryCta ? (
                <div className={`flex flex-wrap items-center gap-3 pt-1 ${hasImage ? "" : "justify-center"}`}>
                  {primaryCta}
                  {secondaryCta}
                </div>
              ) : null}
            </div>

            {hasImage ? (
              <figure className="relative m-0 justify-self-center pr-4 pb-4 @4xl:justify-self-end">
                <span aria-hidden className="absolute inset-0 translate-x-4 translate-y-4 rounded-[4px] bg-(--sp-accent)" />
                <img
                  src={page.hero.imageUrl}
                  alt={plainSiteText(page.hero.title)}
                  className="relative aspect-[4/5] w-full max-w-[440px] rounded-[4px] object-cover"
                />
                <span
                  aria-hidden
                  className={`${serif} absolute -top-5 -left-5 grid h-14 w-14 place-items-center rounded-full bg-(--sp-bg) text-[34px] leading-none text-(--sp-accent)`}
                >
                  ✱
                </span>
                <figcaption className={`${mono} absolute right-4 bottom-4 bg-(--sp-bg) px-2 py-1 text-[10px] tracking-[0.12em] uppercase`}>
                  {handle}
                </figcaption>
              </figure>
            ) : null}
          </div>
        </section>

        {/* Faixa de provas / selos */}
        {badges.length > 0 ? (
          <div data-site-section="manifesto" className="overflow-hidden bg-(--sp-accent) text-(--sp-on-accent)">
            <ul
              aria-label="Provas e selos"
              className={`${mono} mx-auto m-0 flex max-w-[1180px] list-none flex-wrap items-center justify-center gap-x-6 gap-y-2 px-5 py-4 text-[12px] tracking-[0.16em] uppercase @3xl:gap-x-10 @3xl:px-10`}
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

        <div className="mx-auto grid max-w-[1180px] gap-20 px-5 py-16 @3xl:gap-28 @3xl:px-10 @3xl:py-24">
          {/* Método */}
          {showManifesto ? (
            <section id="metodo" data-site-section="manifesto" className="grid scroll-mt-24 gap-8">
              <SectionHead number={nextNumber()} eyebrow={page.manifesto.eyebrow} />
              <div className="grid gap-6 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] @3xl:gap-10">
                <span aria-hidden className={`${serif} hidden text-[120px] leading-[0.8] text-(--sp-accent) @3xl:block`}>“</span>
                <div className="grid gap-6">
                  {page.manifesto.title ? (
                    <h2 className={`${serif} m-0 text-[30px] leading-[1.1] font-normal tracking-[-0.02em] text-balance @3xl:text-[42px]`}>
                      <Marked text={page.manifesto.title} />
                    </h2>
                  ) : null}
                  {page.manifesto.body ? (
                    <p className="m-0 max-w-[62ch] text-[17px] leading-[1.7] whitespace-pre-line text-(--sp-muted)">
                      {page.manifesto.body}
                    </p>
                  ) : null}
                </div>
              </div>
            </section>
          ) : null}

          {/* Cursos e mentorias */}
          {showOffers ? (
            <section id="ofertas" data-site-section="offers" className="grid scroll-mt-24 gap-10">
              <SectionHead number={nextNumber()} eyebrow={page.offers.eyebrow} title={page.offers.title} />
              <div className="grid gap-4 @3xl:grid-cols-2 @5xl:grid-cols-3">
                {page.offers.items.map((item, i) => (
                  <article
                    key={item.id}
                    className={
                      item.featured
                        ? "flex flex-col gap-6 rounded-[18px] bg-(--sp-ink) p-6 text-(--sp-on-ink) @3xl:p-7"
                        : "flex flex-col gap-6 rounded-[18px] border border-(--sp-line) bg-(--sp-surface) p-6 @3xl:p-7"
                    }
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className={`${mono} text-[11px] tracking-[0.14em] uppercase opacity-70`}>
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      {item.badge ? (
                        <span className={`${mono} bg-(--sp-accent) px-2 py-1 text-[10px] tracking-[0.1em] uppercase text-(--sp-on-accent)`}>
                          {item.badge}
                        </span>
                      ) : null}
                    </div>
                    <div className="grid flex-1 content-start gap-3">
                      <h3 className={`${serif} m-0 text-[26px] leading-[1.1] font-normal tracking-[-0.015em]`}>
                        <Marked text={item.title} />
                      </h3>
                      {item.description ? (
                        <p className="m-0 text-[15px] leading-relaxed opacity-75">{item.description}</p>
                      ) : null}
                    </div>
                    {item.price ? (
                      <p className={`${serif} m-0 text-[22px] leading-none`}>{item.price}</p>
                    ) : null}
                    {(() => {
                      const href = resolveOfferHref(item);
                      if (href) {
                        return (
                          <a
                            href={href}
                            {...external(href)}
                            className={
                              item.featured
                                ? "group inline-flex min-h-11 items-center justify-between gap-2 rounded-full bg-(--sp-on-ink) px-5 text-sm font-semibold text-(--sp-ink)"
                                : "group inline-flex min-h-11 items-center justify-between gap-2 rounded-full border border-(--sp-ink) px-5 text-sm font-semibold transition-colors hover:bg-(--sp-ink) hover:text-(--sp-on-ink)"
                            }
                          >
                            {item.ctaLabel || "Saiba mais"}
                            <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
                          </a>
                        );
                      }
                      if (isEditorPreview) {
                        return (
                          <span className="inline-flex min-h-11 items-center justify-center rounded-full border border-dashed border-current/40 px-4 text-xs opacity-75">
                            Configure o WhatsApp para ativar o botão
                          </span>
                        );
                      }
                      return null;
                    })()}
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          {/* Posts do estúdio */}
          {showPosts ? (
            <section data-site-section="posts" className="grid gap-10">
              <SectionHead
                number={nextNumber()}
                eyebrow={page.recentPosts.eyebrow}
                title={page.recentPosts.title}
                aside={
                  <a
                    href={instagramUrl(handle)}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm font-semibold underline decoration-(--sp-accent) decoration-2 underline-offset-4"
                  >
                    Ver no Instagram →
                  </a>
                }
              />
              <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4 @3xl:gap-4">
                {visiblePosts.map(post => (
                  <a
                    key={post.id}
                    href={instagramUrl(handle)}
                    target="_blank"
                    rel="noreferrer"
                    className="group grid gap-2.5"
                  >
                    <span className="block overflow-hidden rounded-[6px] bg-(--sp-soft)">
                      {post.coverImage ? (
                        <img
                          src={post.coverImage}
                          alt=""
                          className="aspect-[4/5] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <span className={`${serif} flex aspect-[4/5] items-end p-4 text-lg leading-tight`}>{post.title}</span>
                      )}
                    </span>
                    <span className="line-clamp-2 text-[13px] leading-snug font-medium">{post.title}</span>
                  </a>
                ))}
              </div>
            </section>
          ) : null}

          {/* Depoimentos */}
          {showTestimonials ? (
            <section id="depoimentos" data-site-section="testimonials" className="grid scroll-mt-24 gap-10">
              <SectionHead number={nextNumber()} eyebrow={page.testimonials.eyebrow} title={page.testimonials.title} />
              <div className="grid gap-x-10 gap-y-12 @3xl:grid-cols-2">
                {page.testimonials.items.map(item => (
                  <figure key={item.id} className="m-0 grid content-start gap-5 border-l-2 border-(--sp-accent) pl-6">
                    <blockquote className={`${serif} m-0 text-[22px] leading-[1.35] tracking-[-0.01em] italic @3xl:text-[26px]`}>
                      “{item.quote}”
                    </blockquote>
                    <figcaption className="grid gap-0.5 text-sm">
                      <strong className="font-semibold">{item.author}</strong>
                      {item.credential ? (
                        <span className={`${mono} text-[11px] tracking-[0.1em] uppercase text-(--sp-muted)`}>{item.credential}</span>
                      ) : null}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </section>
          ) : null}

          {/* Dúvidas */}
          {showFaq ? (
            <section
              id="duvidas"
              data-site-section="faq"
              className="grid scroll-mt-24 gap-8 border-t border-(--sp-ink) pt-4 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] @3xl:gap-10"
            >
              <div className="grid content-start gap-5">
                <p className={`${mono} m-0 flex items-baseline gap-3 text-[11px] tracking-[0.14em] uppercase text-(--sp-muted)`}>
                  <span className="text-(--sp-ink)">{nextNumber()}</span>
                  {page.faq.eyebrow ? <span>{page.faq.eyebrow}</span> : null}
                </p>
                {page.faq.title ? (
                  <h2 className={`${serif} m-0 text-[32px] leading-[1.05] font-normal tracking-[-0.02em] @3xl:text-[40px]`}>
                    <Marked text={page.faq.title} />
                  </h2>
                ) : null}
              </div>
              <div className="grid">
                {page.faq.items.map(item => (
                  <details key={item.id} className="group border-b border-(--sp-line) first:border-t first:border-t-(--sp-line) @3xl:first:border-t-0">
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-5 text-[17px] leading-snug font-semibold [&::-webkit-details-marker]:hidden">
                      <span>{item.question}</span>
                      <span
                        aria-hidden
                        className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-(--sp-ink) text-sm leading-none transition-transform group-open:rotate-45"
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
            </section>
          ) : null}
        </div>

        {/* Chamada final */}
        {page.hero.ctaLabel && (heroPrimaryHref || (page.hero.secondaryLabel && heroSecondaryHref) || isEditorPreview) ? (
          <section data-site-section="hero" className="bg-(--sp-ink) text-(--sp-on-ink)">
            <div className="mx-auto grid max-w-[1180px] gap-6 px-5 py-16 @3xl:grid-cols-[minmax(0,1fr)_auto] @3xl:items-end @3xl:px-10 @3xl:py-24">
              <div className="grid gap-4">
                {page.hero.eyebrow ? (
                  <p className={`${mono} m-0 text-[11px] tracking-[0.14em] uppercase opacity-70`}>{page.hero.eyebrow}</p>
                ) : null}
                <p className={`${serif} m-0 max-w-[18ch] text-[40px] leading-[1] tracking-[-0.025em] text-balance @3xl:text-[64px]`}>
                  <Marked text={page.hero.title} />
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                {heroPrimaryHref ? (
                  <a
                    href={heroPrimaryHref}
                    {...external(heroPrimaryHref)}
                    className="group inline-flex min-h-12 items-center gap-2 rounded-full bg-(--sp-on-ink) px-6 text-[15px] font-semibold text-(--sp-ink)"
                  >
                    {page.hero.ctaLabel}
                    <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
                  </a>
                ) : isEditorPreview ? (
                  <span className="inline-flex min-h-12 items-center rounded-full border border-dashed border-current/45 px-5 text-[14px] opacity-75">
                    {page.hero.ctaLabel} · WhatsApp pendente
                  </span>
                ) : null}
                {page.hero.secondaryLabel && heroSecondaryHref ? (
                  <a
                    href={heroSecondaryHref}
                    {...external(heroSecondaryHref)}
                    className="inline-flex min-h-12 items-center rounded-full border border-current px-6 text-[15px] font-semibold"
                  >
                    {page.hero.secondaryLabel}
                  </a>
                ) : page.hero.secondaryLabel && isEditorPreview ? (
                  <span className="inline-flex min-h-12 items-center rounded-full border border-dashed border-current/45 px-5 text-[14px] opacity-75">
                    {page.hero.secondaryLabel} · WhatsApp pendente
                  </span>
                ) : null}
              </div>
            </div>
          </section>
        ) : null}
      </main>

      {/* Rodapé */}
      <footer data-site-section="contact" className="border-t border-(--sp-line)">
        <div className="mx-auto grid max-w-[1180px] gap-6 px-5 py-10 @3xl:grid-cols-[minmax(0,1fr)_auto] @3xl:items-center @3xl:px-10">
          <div className="grid gap-1">
            <span className={`${serif} text-[22px] leading-none`}>{brand}</span>
            {page.contact.footerNote ? (
              <span className="text-[13px] text-(--sp-muted)">{page.contact.footerNote}</span>
            ) : null}
          </div>
          <nav aria-label="Contato" className={`${mono} flex flex-wrap gap-x-6 gap-y-2 text-[11px] tracking-[0.1em] uppercase`}>
            {handle ? (
              <a href={instagramUrl(handle)} target="_blank" rel="noreferrer" className="hover:text-(--sp-accent)">
                Instagram {handle}
              </a>
            ) : null}
            {footerWhatsAppHref ? (
              <a href={footerWhatsAppHref} target="_blank" rel="noreferrer" className="hover:text-(--sp-accent)">
                WhatsApp
              </a>
            ) : null}
            {page.contact.email ? (
              <a href={`mailto:${page.contact.email}`} className="normal-case tracking-normal hover:text-(--sp-accent)">
                {page.contact.email}
              </a>
            ) : null}
          </nav>
        </div>
      </footer>
    </div>
  );
}
