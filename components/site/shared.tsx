import type { SiteMediaRef } from "@/lib/site/schema";

export const displayFont = "font-[family-name:var(--sp-font-display)]";
export const monoFont = "font-[family-name:var(--sp-font-mono)]";

export function externalLinkProps(raw?: string | null): { target?: string; rel?: string } {
  return /^https?:\/\//i.test(raw ?? "") ? { target: "_blank", rel: "noreferrer" } : {};
}

export function instagramProfileUrl(handle: string): string {
  const clean = handle.replace(/^@/, "").trim();
  return clean ? `https://instagram.com/${clean}` : "https://instagram.com/";
}

/** `_palavra_` in a title becomes the editorial italic accent. */
export function MarkedSiteText({ text }: { text: string }) {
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

export function mediaImgProps(media: SiteMediaRef) {
  return {
    src: media.url,
    ...(media.decorative ? { "aria-hidden": true as const } : {}),
    ...(media.focalPoint
      ? { style: { objectPosition: `${media.focalPoint.x}% ${media.focalPoint.y}%` } }
      : {}),
  };
}
