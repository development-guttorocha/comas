import type { SocialPost } from "./types";

export function copyStudioPost(source: SocialPost, suffix: string, now: string): SocialPost {
  const copy = structuredClone(source);
  delete copy.instagramPermalink;
  return {
    ...copy,
    id: `studio_${Date.parse(now).toString(36)}`,
    title: `${source.title} (${suffix})`,
    createdAt: now,
    updatedAt: now,
  };
}
