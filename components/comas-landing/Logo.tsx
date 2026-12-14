/**
 * izibizi wordmark. Provisional and typographic (DM Sans, like the landing headings) until the brand has a
 * drawn logo: the name in the surface's ink with a terracotta full stop.
 */
export function Logo({ className = "", textColor = "#190701", dotColor = "#B4532A" }: { className?: string; textColor?: string; dotColor?: string }) {
  return (
    <span
      role="img"
      aria-label="izibizi"
      className={`inline-flex items-baseline font-[family-name:var(--font-dm-sans)] font-bold leading-none tracking-[-0.05em] ${className}`}
      style={{ color: textColor }}
    >
      <span aria-hidden>izibizi</span>
      <span aria-hidden style={{ color: dotColor }}>.</span>
    </span>
  );
}
