/**
 * Named text styles for the Dot Comas landing (skill landing-page-design, B1), adapted to the
 * Colagem Editorial line: headings in the light serif (Fraunces) with italic accents, running text
 * in DM Sans, labels in Space Mono. Sizes stay on Tailwind's scale steps.
 */
const serif = "font-[family-name:var(--font-studio-serif)] font-normal tracking-tight";
const sans = "font-[family-name:var(--font-dm-sans)]";
const mono = "font-[family-name:var(--font-studio-mono)] uppercase tracking-widest";

export const t = {
  heading1: `${serif} text-5xl md:text-7xl text-balance`,
  heading2: `${serif} text-4xl md:text-5xl text-balance`,
  heading3: `${serif} text-3xl md:text-4xl text-balance`,
  heading5: `${serif} text-2xl text-balance`,
  title2: `${sans} text-lg font-medium`,
  title3: `${sans} text-base font-medium`,
  body1: `${sans} text-base font-semibold text-pretty`,
  body3: `${sans} text-base text-pretty`,
  body6: `${sans} text-sm text-pretty`,
  buttonMd: `${sans} text-base font-semibold`,
  buttonSm: `${sans} text-sm font-semibold`,
  caption3: `${mono} text-xs font-bold`,
  caption5: `${mono} text-xs`,
} as const;

/** B7 base curve. */
export const ease = "ease-[cubic-bezier(0.22,1,0.36,1)]";

/** Where "Pedir meu espaço" leads. Placeholder until Gutto gives the real contact. */
export const PEDIR_ESPACO_HREF = "mailto:{{email-de-contato}}?subject=Quero%20um%20espa%C3%A7o%20no%20Dot%20Comas";
export const PEDIR_ESPACO_LABEL = "Pedir meu espaço";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-comas-ink";

export const primaryButton = `${t.buttonMd} inline-flex items-center gap-2 rounded-full bg-comas-ink px-6 py-3 text-comas-bg transition-[transform,opacity] duration-300 ${ease} hover:opacity-90 hover:-translate-y-0.5 active:translate-y-px active:scale-[0.98] ${focus}`;

export const secondaryLink = `${t.buttonSm} rounded-full px-3 py-2 text-comas-ink-soft transition-opacity duration-300 ${ease} hover:opacity-70 ${focus}`;
