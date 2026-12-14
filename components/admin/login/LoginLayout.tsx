/**
 * The izibizi sign-in page, in the landing's language (components/comas-landing/styles.ts): coffee ink
 * #190701, cream, sand and one terracotta accent, DM Sans with a serif italic accent word. Desktop splits
 * into the form and a dark brand panel with product thumbnails; phones keep only the form.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/comas-landing/Logo";
import { FloatCard, MiniPost } from "@/components/comas-landing/Mockups";
import { C, focus, PEDIR_ESPACO_HREF, primaryButton, t } from "@/components/comas-landing/styles";

export const loginField =
  `${t.body3} block h-12 w-full rounded-xl border border-[#D5CDC2] bg-white px-4 text-[#190701] placeholder:text-[#A79C93] ` +
  "transition-[border-color,box-shadow] duration-200 hover:border-[#B9AEA2] focus:border-[#190701] focus:shadow-[0_0_0_3px_rgba(25,7,1,0.08)] focus:outline-none";

export const loginLabel = `${t.title4} mb-2 block text-[#190701]`;

export const loginPrimary = `${primaryButton} h-12 w-full disabled:pointer-events-none disabled:opacity-70`;

export const loginSecondary =
  `${t.buttonMd} inline-flex h-12 w-full items-center justify-center gap-3 rounded-full border border-[#D5CDC2] bg-white px-6 text-[#190701] ` +
  `transition-[border-color,background-color] duration-200 hover:border-[#190701] hover:bg-[#FBFAF8] ${focus}`;

export const loginTextButton =
  `${t.buttonSm} rounded-full px-2 py-1 text-[#4A3F38] underline decoration-[#D5CDC2] underline-offset-4 transition-colors duration-200 ` +
  `hover:text-[#190701] hover:decoration-[#190701] disabled:opacity-50 ${focus}`;

export function LoginHeading({ children, lead }: { children: ReactNode; lead?: ReactNode }) {
  return (
    <div className="grid gap-3">
      <h1 className={`${t.heading3} leading-[1.05] text-[#190701]`}>{children}</h1>
      {lead ? <p className={`${t.body3} text-[#4A3F38]`}>{lead}</p> : null}
    </div>
  );
}

/** Serif italic accent word, like "num só lugar." on the landing. */
export function Accent({ children }: { children: ReactNode }) {
  return <span className={t.accent}>{children}</span>;
}

export function LoginNotice({ tone, children }: { tone: "bad" | "good" | "warn"; children: ReactNode }) {
  const tones = {
    bad: "border-[#EBC9BA] bg-[#FBEFE9] text-[#8A3B1A]",
    good: "border-[#CDE5D7] bg-[#EEF7F1] text-[#1F7A55]",
    warn: "border-[#E9D9B8] bg-[#FBF5E8] text-[#7A5A12]",
  };
  return (
    <p role={tone === "good" ? "status" : "alert"} className={`${t.body6} flex items-start gap-2 rounded-xl border px-3.5 py-3 ${tones[tone]}`}>
      <svg viewBox="0 0 16 16" className="mt-0.5 size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {tone === "good" ? (
          <path d="M3 8.5 6.5 12 13 4.5" />
        ) : (
          <>
            <circle cx="8" cy="8" r="6.25" />
            <path d="M8 4.75v3.75M8 11.1v.15" />
          </>
        )}
      </svg>
      <span>{children}</span>
    </p>
  );
}

export function GoogleIcon() {
  return (
    <svg viewBox="0 0 18 18" className="size-[18px] shrink-0" aria-hidden>
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.33-1.58-5.04-3.7H.96v2.33A9 9 0 0 0 9 18Z" />
      <path fill="#FBBC05" d="M3.96 10.72A5.4 5.4 0 0 1 3.68 9c0-.6.1-1.18.28-1.72V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.05l3-2.33Z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3 2.33C4.67 5.16 6.66 3.58 9 3.58Z" />
    </svg>
  );
}

function BrandPanel() {
  return (
    <aside
      aria-hidden
      className="relative hidden overflow-hidden rounded-[28px] lg:flex lg:flex-col lg:justify-between"
      style={{ background: C.ink, color: C.cream }}
    >
      {/* Warm light from the terracotta accent, low and soft so the panel reads as one surface. */}
      <div className="pointer-events-none absolute -right-32 -bottom-40 size-[520px] rounded-full bg-[#B4532A] opacity-25 blur-[120px]" />
      <div className="relative p-12 xl:p-14">
        <p className={`${t.caption4} inline-flex items-center gap-2 rounded-full border border-white/15 px-3 py-1.5 text-[#E6DED1]`}>
          <span className="size-1.5 rounded-full bg-[#B4532A]" />
          CMS: Creators Management System
        </p>
        <p className={`${t.heading2} mt-8 max-w-[14ch] leading-[1.02] text-[#F1EFE8]`}>
          Do rascunho ao feed, <span className={`${t.accent} text-[#E6DED1]`}>num só lugar.</span>
        </p>
      </div>

      <div className="relative h-[420px] xl:h-[460px]">
        <div className="absolute bottom-[-48px] left-1/2 flex w-max -translate-x-1/2 items-end gap-6">
          <MiniPost variant="cream" kicker="Receita" title="Bolinho de arroz crocante" size="md" className="w-[190px] -rotate-6 shadow-2xl xl:w-[210px]" />
          <MiniPost variant="clay" kicker="Dica" title="Temperos da semana" size="md" className="mb-12 w-[190px] rotate-2 shadow-2xl xl:w-[210px]" />
        </div>
        <FloatCard title="Carrossel pronto" detail="5 slides na sua paleta" tone="accent" className="absolute top-0 left-12 xl:left-14" />
        <FloatCard title="Agendado no Instagram" detail="qui, 19h" className="absolute top-16 right-10 xl:right-14" />
      </div>
    </aside>
  );
}

export function LoginLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-[#F7F6F2] font-[family-name:var(--font-dm-sans)] text-[#190701] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-4 lg:p-4">
      <div className="flex min-h-dvh flex-col px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-10 lg:min-h-0 lg:px-12 lg:py-8 xl:px-16">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" className={`rounded-md ${focus}`} aria-label="izibizi, página inicial">
            <Logo className="text-[26px]" />
          </Link>
          <Link href="/" className={`${t.buttonSm} hidden rounded-full px-3 py-2 text-[#4A3F38] transition-colors hover:text-[#190701] sm:inline-flex ${focus}`}>
            Conhecer o izibizi
          </Link>
        </header>

        <main className="flex flex-1 items-start pt-14 pb-12 sm:items-center sm:py-12">
          <div className="mx-auto w-full max-w-[400px]">{children}</div>
        </main>

        <footer className={`${t.body6} flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-[#7A6E66]`}>
          <p>
            Ainda não tem espaço?{" "}
            <a href={PEDIR_ESPACO_HREF} className={`rounded font-semibold text-[#190701] underline decoration-[#D5CDC2] underline-offset-4 hover:decoration-[#190701] ${focus}`}>
              Pedir meu espaço
            </a>
          </p>
          <nav aria-label="Políticas" className="flex gap-4">
            <Link href="/termos" className={`rounded hover:text-[#190701] ${focus}`}>Termos</Link>
            <Link href="/privacidade" className={`rounded hover:text-[#190701] ${focus}`}>Privacidade</Link>
          </nav>
        </footer>
      </div>
      <BrandPanel />
    </div>
  );
}
