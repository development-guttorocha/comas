export type SitePostPreview = {
  id: string;
  title: string;
  caption?: string;
  updatedAt?: string;
  coverImage?: string;
  instagramPermalink?: string;
};

/**
 * Resolves visible posts for a `studio_feed` block from already-eligible Studio posts.
 * In `manual` mode preserves explicit pinned order and omits unavailable/non-exported posts.
 */
export function resolveStudioFeedPosts(
  eligiblePosts: ReadonlyArray<SitePostPreview>,
  options?: { mode?: "auto" | "manual"; pinnedPostIds?: ReadonlyArray<string>; limit?: number },
): SitePostPreview[] {
  const limit = Math.max(1, options?.limit ?? 4);
  if (options?.mode === "manual") {
    const pinned = options.pinnedPostIds ?? [];
    if (pinned.length === 0) return [];
    const byId = new Map(eligiblePosts.map(post => [post.id, post]));
    const seen = new Set<string>();
    const picked: SitePostPreview[] = [];
    for (const id of pinned) {
      if (seen.has(id)) continue;
      const found = byId.get(id);
      if (!found) continue;
      seen.add(id);
      picked.push(found);
      if (picked.length >= limit) break;
    }
    return picked;
  }
  return eligiblePosts.slice(0, limit);
}
