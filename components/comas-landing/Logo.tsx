/** izibizi symbol (public/brand/izibizi-mark.svg), drawn inline so its color follows the surface it sits on. */
const MARK =
  "M17.2429 463.857C15.8886 467.257 12.5985 469.488 8.93874 469.488C4.00201 469.488 0 465.486 0 460.549V227.501C0 227.494 0.00594495 227.488 0.0132784 227.488C0.0205374 227.488 0.026452 227.482 0.0265568 227.475C1.59853 118.605 76.116 27.3909 176.893 0.520386C188.789 -2.65153 198.323 9.24909 193.767 20.6869L17.2429 463.857ZM301.6 16.0867C304.668 8.38445 313.14 4.24821 320.92 7.11336C412.024 40.6645 477 128.238 477 230.988C477 359.837 374.823 464.821 247.074 469.335C247.033 469.336 247 469.37 247 469.411C247 469.453 246.966 469.488 246.923 469.488H144.596C133.286 469.488 125.546 458.074 129.732 447.567L301.6 16.0867Z";

export function Mark({ className = "", color = "#190701" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 477 470" className={className} aria-hidden focusable="false">
      <path d={MARK} fill={color} />
    </svg>
  );
}

/** Symbol + "izibizi" set in DM Sans, the landing's heading face. Size it with a text-* class. */
export function Logo({ className = "", markColor = "#190701", textColor = "#190701" }: { className?: string; markColor?: string; textColor?: string }) {
  return (
    <span
      role="img"
      aria-label="izibizi"
      className={`inline-flex items-center gap-[0.22em] font-[family-name:var(--font-dm-sans)] font-bold leading-none tracking-[-0.05em] ${className}`}
      style={{ color: textColor }}
    >
      <Mark className="h-[1.02em] w-auto shrink-0" color={markColor} />
      <span aria-hidden className="-mt-[0.08em]">izibizi</span>
    </span>
  );
}
