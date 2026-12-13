/**
 * Named text styles for the Dot Comas landing (skill landing-page-design, B1). Headings use a soft,
 * chunky Fraunces (SOFT/WONK axes, loaded by the landing page as --font-landing-display); running text
 * DM Sans; small labels Space Mono. Sizes stay on Tailwind's scale steps.
 */
const display =
  "font-[family-name:var(--font-landing-display)] font-extrabold tracking-tight [font-variation-settings:'SOFT'_100,'WONK'_1]";
const sans = "font-[family-name:var(--font-dm-sans)]";
const mono = "font-[family-name:var(--font-studio-mono)] uppercase tracking-widest";

export const t = {
  heading1: `${display} text-5xl leading-none md:text-7xl text-balance`,
  heading2: `${display} text-4xl md:text-6xl text-balance`,
  heading3: `${display} text-3xl md:text-4xl text-balance`,
  heading5: `${display} text-2xl text-balance`,
  title2: `${sans} text-lg font-semibold`,
  title3: `${sans} text-base font-semibold`,
  body2: `${sans} text-base font-medium text-pretty`,
  body3: `${sans} text-base text-pretty`,
  body6: `${sans} text-sm text-pretty`,
  buttonLg: `${sans} text-lg font-bold`,
  buttonMd: `${sans} text-base font-bold`,
  buttonSm: `${sans} text-sm font-bold`,
  caption3: `${mono} text-xs font-bold`,
  caption5: `${mono} text-xs`,
} as const;

/** B7 base curve. */
export const ease = "ease-[cubic-bezier(0.22,1,0.36,1)]";

/** Where "Pedir meu espaço" leads. Placeholder until Gutto gives the real contact. */
export const PEDIR_ESPACO_HREF = "mailto:{{email-de-contato}}?subject=Quero%20um%20espa%C3%A7o%20no%20Dot%20Comas";
export const PEDIR_ESPACO_LABEL = "Pedir meu espaço";

export const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#190701]";

/** Butter pill with an ink outline and a hard shadow that presses in on click. */
export const primaryButton = `${t.buttonMd} inline-flex items-center justify-center gap-2 rounded-full border-2 border-[#190701] bg-[#FFD84D] px-6 py-3 text-[#190701] shadow-[0_4px_0_#190701] transition-[transform,box-shadow] duration-300 ${ease} hover:-translate-y-0.5 hover:shadow-[0_6px_0_#190701] active:translate-y-1 active:shadow-none ${focus}`;

export const secondaryLink = `${t.buttonSm} rounded-full px-3 py-2 text-[#190701] transition-opacity duration-300 ${ease} hover:opacity-60 ${focus}`;

export const INK = "#190701";
export const PALETTE = {
  violet: "#7C5CFF",
  lilac: "#C9A7FF",
  pink: "#FF6FB5",
  orange: "#FF9A5A",
  butter: "#FFD84D",
  mint: "#7FDDB0",
  cream: "#FFF8EC",
};
