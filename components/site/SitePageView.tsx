/* eslint-disable @next/next/no-img-element -- dynamic user-uploaded/remote media on published pages. */
import Link from "next/link";
import type { SitePage } from "@/lib/site/model";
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
};

function safeHref(raw?: string): string {
  const val = (raw ?? "").trim();
  if (!val) return "#";
  if (
    val.startsWith("#") ||
    (val.startsWith("/") && !val.startsWith("//")) ||
    /^https?:\/\//i.test(val) ||
    /^mailto:/i.test(val)
  ) {
    return val;
  }
  return `https://${val}`;
}

function instagramUrl(handle: string): string {
  const clean = handle.replace(/^@/, "").trim();
  return clean ? `https://instagram.com/${clean}` : "https://instagram.com/";
}

/** Public editorial page renderer for Texto em Ciclo (used both live on `/` & `/p/[slug]` and inside the split preview). */
export default function SitePageView({ page, theme, recentPosts = [], previewBanner = false }: Props) {
  const activeTheme = theme ?? DEFAULT_SOCIAL_THEME;
  const accent = activeTheme.palette.accent || "#190701";
  const bg = activeTheme.palette.background || "#F7F5F3";
  const ink = activeTheme.palette.primary || "#190701";
  const handle = page.contact.instagramHandle || activeTheme.handle || "@textoemciclo";
  const brand = activeTheme.brandName || "Texto em Ciclo";
  const isLinks = page.template === "links";
  const visiblePosts = page.recentPosts.enabled ? recentPosts.slice(0, page.recentPosts.limit) : [];

  return (
    <div
      className="min-h-dvh w-full [color-scheme:light]"
      style={{ backgroundColor: bg, color: ink }}
    >
      {previewBanner ? (
        <div className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-comas-border bg-comas-ink px-4 py-2 text-xs text-comas-surface">
          <span>Pré-visualização (rascunho — visível apenas para você)</span>
          <Link
            href={`/admin/site/${encodeURIComponent(page.slug)}`}
            className="rounded-full bg-comas-surface px-3 py-1 font-semibold text-comas-ink"
          >
            Voltar ao editor
          </Link>
        </div>
      ) : null}

      {/* Header */}
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-5 md:px-8">
        <Link href="/" className="flex items-center gap-2.5 text-sm font-bold tracking-tight" style={{ color: ink }}>
          <span
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-extrabold text-white"
            style={{ backgroundColor: accent }}
          >
            {brand.slice(0, 2).toUpperCase()}
          </span>
          <span>{brand}</span>
        </Link>

        <nav className="flex items-center gap-3 text-xs font-semibold sm:text-sm">
          {!isLinks && page.offers.enabled ? (
            <a href="#ofertas" className="opacity-75 transition-opacity hover:opacity-100" style={{ color: ink }}>
              Cursos
            </a>
          ) : null}
          {!isLinks && page.faq.enabled && page.faq.items.length > 0 ? (
            <a href="#faq" className="hidden opacity-75 transition-opacity hover:opacity-100 sm:inline" style={{ color: ink }}>
              Dúvidas
            </a>
          ) : null}
          <a
            href={instagramUrl(handle)}
            target="_blank"
            rel="noreferrer"
            className="rounded-full border border-current/20 px-3.5 py-1.5 transition-opacity hover:opacity-80"
            style={{ color: ink }}
          >
            {handle}
          </a>
        </nav>
      </header>

      {/* Main Content */}
      <main className={isLinks ? "mx-auto max-w-xl px-5 pb-20 pt-4" : "mx-auto max-w-5xl px-5 pb-24 pt-6 md:px-8"}>
        {/* HERO */}
        <section
          className={
            isLinks
              ? "grid justify-items-center gap-4 text-center"
              : page.hero.imageUrl
                ? "grid items-center gap-8 md:grid-cols-[minmax(0,1.15fr)_minmax(260px,0.85fr)] md:gap-12"
                : "mx-auto max-w-3xl text-center"
          }
        >
          {isLinks && page.hero.imageUrl ? (
            <img
              src={page.hero.imageUrl}
              alt={page.hero.title}
              className="h-24 w-24 rounded-full border-2 border-white object-cover shadow-md"
            />
          ) : null}

          <div className={isLinks ? "grid gap-3" : "grid gap-4"}>
            {page.hero.eyebrow ? (
              <p
                className="m-0 text-xs font-bold tracking-[0.12em] uppercase opacity-70"
                style={{ color: accent }}
              >
                {page.hero.eyebrow}
              </p>
            ) : null}

            <h1
              className={
                isLinks
                  ? "m-0 font-[family-name:var(--font-studio-serif)] text-3xl leading-[1.12] font-bold tracking-tight"
                  : "m-0 font-[family-name:var(--font-studio-serif)] text-4xl leading-[1.08] font-bold tracking-tight sm:text-5xl md:text-[56px]"
              }
            >
              {page.hero.title}
            </h1>

            {page.hero.subtitle ? (
              <p
                className={
                  isLinks
                    ? "m-0 text-sm leading-relaxed opacity-80"
                    : "m-0 text-base leading-relaxed opacity-80 sm:text-lg"
                }
              >
                {page.hero.subtitle}
              </p>
            ) : null}

            <div
              className={
                isLinks || !page.hero.imageUrl
                  ? "flex flex-wrap items-center justify-center gap-3 pt-2"
                  : "flex flex-wrap items-center gap-3 pt-2"
              }
            >
              {page.hero.ctaLabel ? (
                <a
                  href={safeHref(page.hero.ctaHref)}
                  target={/^https?:\/\//i.test(page.hero.ctaHref) ? "_blank" : undefined}
                  rel={/^https?:\/\//i.test(page.hero.ctaHref) ? "noreferrer" : undefined}
                  className="inline-flex min-h-[46px] items-center justify-center rounded-full px-6 text-sm font-semibold text-white shadow-sm transition-transform hover:-translate-y-0.5"
                  style={{ backgroundColor: accent }}
                >
                  {page.hero.ctaLabel}
                </a>
              ) : null}
              {page.hero.secondaryLabel ? (
                <a
                  href={safeHref(page.hero.secondaryHref)}
                  target={/^https?:\/\//i.test(page.hero.secondaryHref ?? "") ? "_blank" : undefined}
                  rel={/^https?:\/\//i.test(page.hero.secondaryHref ?? "") ? "noreferrer" : undefined}
                  className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-current/20 bg-white/80 px-5 text-sm font-semibold transition-colors hover:bg-white"
                  style={{ color: ink }}
                >
                  {page.hero.secondaryLabel}
                </a>
              ) : null}
            </div>
          </div>

          {!isLinks && page.hero.imageUrl ? (
            <div className="overflow-hidden rounded-[28px] border border-black/10 bg-white shadow-lg">
              <img
                src={page.hero.imageUrl}
                alt={page.hero.title}
                className="aspect-[4/5] w-full object-cover"
              />
            </div>
          ) : null}
        </section>

        {/* MANIFESTO / MÉTODO */}
        {page.manifesto.enabled && (page.manifesto.title || page.manifesto.body) ? (
          <section className="mt-16 rounded-3xl border border-black/8 bg-white/85 p-6 shadow-sm sm:p-10">
            {page.manifesto.eyebrow ? (
              <p className="m-0 text-xs font-bold tracking-[0.12em] uppercase opacity-70" style={{ color: accent }}>
                {page.manifesto.eyebrow}
              </p>
            ) : null}
            {page.manifesto.title ? (
              <h2 className="mt-2 mb-3 font-[family-name:var(--font-studio-serif)] text-2xl leading-tight font-bold sm:text-3xl">
                {page.manifesto.title}
              </h2>
            ) : null}
            {page.manifesto.body ? (
              <p className="m-0 max-w-3xl text-base leading-relaxed opacity-80 whitespace-pre-line">
                {page.manifesto.body}
              </p>
            ) : null}
            {page.manifesto.badges.length > 0 ? (
              <div className="mt-6 flex flex-wrap gap-2">
                {page.manifesto.badges.map((badge, i) => (
                  <span
                    key={`${badge}-${i}`}
                    className="rounded-full border border-black/10 bg-black/[0.03] px-3.5 py-1 text-xs font-semibold"
                  >
                    {badge}
                  </span>
                ))}
              </div>
            ) : null}
          </section>
        ) : null}

        {/* OFFERS / LINKS */}
        {page.offers.enabled && page.offers.items.length > 0 ? (
          <section id="ofertas" className={isLinks ? "mt-8 grid gap-3" : "mt-16"}>
            {!isLinks ? (
              <div className="mb-7">
                {page.offers.eyebrow ? (
                  <p className="m-0 text-xs font-bold tracking-[0.12em] uppercase opacity-70" style={{ color: accent }}>
                    {page.offers.eyebrow}
                  </p>
                ) : null}
                <h2 className="mt-1.5 mb-0 font-[family-name:var(--font-studio-serif)] text-2xl font-bold sm:text-3xl">
                  {page.offers.title}
                </h2>
              </div>
            ) : null}

            <div className={isLinks ? "grid gap-3" : "grid gap-4 md:grid-cols-3"}>
              {page.offers.items.map(item => (
                <article
                  key={item.id}
                  className={
                    item.featured
                      ? "flex flex-col justify-between gap-4 rounded-2xl border-2 bg-white p-5 shadow-md"
                      : "flex flex-col justify-between gap-4 rounded-2xl border border-black/10 bg-white/90 p-5 shadow-sm"
                  }
                  style={item.featured ? { borderColor: accent } : undefined}
                >
                  <div className="grid gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="m-0 text-lg font-bold tracking-tight">{item.title}</h3>
                      {item.badge ? (
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                          style={{ backgroundColor: accent }}
                        >
                          {item.badge}
                        </span>
                      ) : null}
                    </div>
                    {item.description ? (
                      <p className="m-0 text-sm leading-relaxed opacity-75">{item.description}</p>
                    ) : null}
                    {item.price ? (
                      <p className="m-0 pt-1 text-base font-bold" style={{ color: accent }}>
                        {item.price}
                      </p>
                    ) : null}
                  </div>
                  <a
                    href={safeHref(item.ctaHref)}
                    target={/^https?:\/\//i.test(item.ctaHref) ? "_blank" : undefined}
                    rel={/^https?:\/\//i.test(item.ctaHref) ? "noreferrer" : undefined}
                    className="inline-flex min-h-[42px] items-center justify-center rounded-xl px-4 text-sm font-semibold transition-opacity hover:opacity-90"
                    style={
                      item.featured
                        ? { backgroundColor: accent, color: "#ffffff" }
                        : { backgroundColor: "rgba(25,7,1,0.06)", color: ink }
                    }
                  >
                    {item.ctaLabel || "Saiba mais"}
                  </a>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {/* RECENT POSTS FROM STUDIO */}
        {visiblePosts.length > 0 ? (
          <section className="mt-16">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                {page.recentPosts.eyebrow ? (
                  <p className="m-0 text-xs font-bold tracking-[0.12em] uppercase opacity-70" style={{ color: accent }}>
                    {page.recentPosts.eyebrow}
                  </p>
                ) : null}
                <h2 className="mt-1.5 mb-0 font-[family-name:var(--font-studio-serif)] text-2xl font-bold sm:text-3xl">
                  {page.recentPosts.title}
                </h2>
              </div>
              <a
                href={instagramUrl(handle)}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold underline underline-offset-4 opacity-75 hover:opacity-100"
                style={{ color: ink }}
              >
                Ver tudo no Instagram →
              </a>
            </div>
            <div className={isLinks ? "grid grid-cols-2 gap-3" : "grid grid-cols-2 gap-4 md:grid-cols-4"}>
              {visiblePosts.map(post => (
                <a
                  key={post.id}
                  href={instagramUrl(handle)}
                  target="_blank"
                  rel="noreferrer"
                  className="group overflow-hidden rounded-2xl border border-black/10 bg-white shadow-sm transition-transform hover:-translate-y-0.5"
                  style={{ color: ink }}
                >
                  {post.coverImage ? (
                    <img
                      src={post.coverImage}
                      alt={post.title}
                      className="aspect-[4/5] w-full object-cover"
                    />
                  ) : (
                    <div
                      className="flex aspect-[4/5] w-full items-end p-4"
                      style={{ backgroundColor: "rgba(25,7,1,0.05)" }}
                    >
                      <span className="font-[family-name:var(--font-studio-serif)] text-base leading-snug font-bold">
                        {post.title}
                      </span>
                    </div>
                  )}
                  <div className="p-3">
                    <p className="m-0 line-clamp-2 text-xs font-semibold leading-snug">{post.title}</p>
                  </div>
                </a>
              ))}
            </div>
          </section>
        ) : null}

        {/* TESTIMONIALS */}
        {page.testimonials.enabled && page.testimonials.items.length > 0 ? (
          <section className="mt-16">
            {page.testimonials.eyebrow ? (
              <p className="m-0 text-xs font-bold tracking-[0.12em] uppercase opacity-70" style={{ color: accent }}>
                {page.testimonials.eyebrow}
              </p>
            ) : null}
            <h2 className="mt-1.5 mb-6 font-[family-name:var(--font-studio-serif)] text-2xl font-bold sm:text-3xl">
              {page.testimonials.title}
            </h2>
            <div className="grid gap-4 md:grid-cols-2">
              {page.testimonials.items.map(item => (
                <blockquote
                  key={item.id}
                  className="m-0 flex flex-col justify-between gap-4 rounded-2xl border border-black/10 bg-white/90 p-6 shadow-sm"
                >
                  <p className="m-0 font-[family-name:var(--font-studio-serif)] text-lg leading-relaxed">
                    “{item.quote}”
                  </p>
                  <footer className="text-xs font-semibold opacity-75">
                    {item.author}
                    {item.credential ? ` · ${item.credential}` : ""}
                  </footer>
                </blockquote>
              ))}
            </div>
          </section>
        ) : null}

        {/* FAQ */}
        {page.faq.enabled && page.faq.items.length > 0 ? (
          <section id="faq" className="mt-16">
            {page.faq.eyebrow ? (
              <p className="m-0 text-xs font-bold tracking-[0.12em] uppercase opacity-70" style={{ color: accent }}>
                {page.faq.eyebrow}
              </p>
            ) : null}
            <h2 className="mt-1.5 mb-6 font-[family-name:var(--font-studio-serif)] text-2xl font-bold sm:text-3xl">
              {page.faq.title}
            </h2>
            <div className="grid gap-2.5">
              {page.faq.items.map(item => (
                <details
                  key={item.id}
                  className="group rounded-2xl border border-black/10 bg-white/90 px-5 py-4"
                >
                  <summary className="cursor-pointer list-none text-sm font-bold leading-snug sm:text-base">
                    {item.question}
                  </summary>
                  <p className="mt-2.5 mb-0 text-sm leading-relaxed opacity-80 whitespace-pre-line">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </section>
        ) : null}
      </main>

      {/* FOOTER */}
      <footer className="border-t border-black/10 px-5 py-8 text-center text-xs opacity-75">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-4">
          <span>{page.contact.footerNote || brand}</span>
          {page.contact.whatsappUrl ? (
            <a
              href={safeHref(page.contact.whatsappUrl)}
              target="_blank"
              rel="noreferrer"
              className="font-semibold underline underline-offset-4"
              style={{ color: ink }}
            >
              WhatsApp
            </a>
          ) : null}
          {page.contact.email ? (
            <a
              href={`mailto:${page.contact.email}`}
              className="font-semibold underline underline-offset-4"
              style={{ color: ink }}
            >
              {page.contact.email}
            </a>
          ) : null}
          <a
            href={instagramUrl(handle)}
            target="_blank"
            rel="noreferrer"
            className="font-semibold underline underline-offset-4"
            style={{ color: ink }}
          >
            {handle}
          </a>
        </div>
      </footer>
    </div>
  );
}
