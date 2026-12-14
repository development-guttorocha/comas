/**
 * izibizi landing tokens, derived from the logo: coffee ink #190701 and cream #F1EFE8, plus one
 * terracotta accent in the same warm hue. Headings use DM Sans like the wordmark, with a serif italic
 * accent that echoes the serif C of the mark. Sizes stay on Tailwind's scale steps
 * (skill landing-page-design, B1).
 */
export const C = {
  ink: "#190701",
  inkSoft: "#4A3F38",
  muted: "#7A6E66",
  line: "#E2DCD2",
  cream: "#F1EFE8",
  paper: "#F7F6F2",
  white: "#FFFFFF",
  sand: "#E6DED1",
  accent: "#B4532A",
  accentSoft: "#F3E2D6",
  good: "#1F7A55",
  goodSoft: "#E4F2EA",
} as const;

const sans = "font-[family-name:var(--font-dm-sans)]";
const head = `${sans} font-semibold tracking-[-0.035em] text-balance`;

export const t = {
  heading1: `${head} text-5xl leading-none md:text-7xl`,
  heading2: `${head} text-4xl md:text-5xl`,
  heading3: `${head} text-3xl md:text-4xl`,
  heading5: `${head} text-2xl`,
  heading6: `${sans} text-xl font-semibold tracking-[-0.02em]`,
  /** Serif italic accent word inside a heading. */
  accent: "font-[family-name:var(--font-studio-serif)] font-normal italic tracking-[-0.02em]",
  title2: `${sans} text-lg font-semibold tracking-[-0.01em]`,
  title3: `${sans} text-base font-semibold`,
  title4: `${sans} text-sm font-semibold`,
  body2: `${sans} text-base font-medium text-pretty`,
  body3: `${sans} text-base text-pretty`,
  body6: `${sans} text-sm text-pretty`,
  buttonMd: `${sans} text-base font-semibold`,
  buttonSm: `${sans} text-sm font-semibold`,
  caption4: `${sans} text-xs font-medium`,
  eyebrow: `${sans} text-sm font-semibold text-[#B4532A]`,
} as const;

/** B7 base curve. */
export const ease = "ease-[cubic-bezier(0.22,1,0.36,1)]";

/** Where "Pedir meu espaço" leads: the request form, sent through Resend. */
export const PEDIR_ESPACO_HREF = "/pedir-espaco";
/** Plain contact for questions (footer). */
export const CONTATO_HREF = "mailto:guttorsbueno@gmail.com?subject=Contato%20pelo%20site%20do%20izibizi";
export const PEDIR_ESPACO_LABEL = "Pedir meu espaço";

export const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B4532A]";

export const primaryButton = `${t.buttonMd} inline-flex items-center justify-center gap-2 rounded-full bg-[#190701] px-6 py-3 text-[#F1EFE8] transition-[transform,background-color] duration-300 ${ease} hover:-translate-y-0.5 hover:bg-[#2E1A12] active:translate-y-px active:scale-[0.98] ${focus}`;

export const ghostButton = `${t.buttonMd} inline-flex items-center justify-center gap-2 rounded-full border border-[#D5CDC2] bg-white px-6 py-3 text-[#190701] transition-[transform,border-color] duration-300 ${ease} hover:-translate-y-0.5 hover:border-[#190701] active:translate-y-px ${focus}`;

export const secondaryLink = `${t.buttonSm} rounded-full px-3 py-2 text-[#4A3F38] transition-colors duration-300 ${ease} hover:text-[#190701] ${focus}`;
