import { createHash } from "node:crypto";
import { migrateV1PageToV2 } from "./migrate";
import { normalizeSitePage, type SitePage } from "./model";
import type { SitePageRecord } from "./schema";

export function deterministicRevisionUuid(seed: string): string {
  const hex = createHash("sha256").update(seed).digest("hex").slice(0, 32).split("");
  hex[12] = "4";
  const variant = parseInt(hex[16]!, 16);
  hex[16] = ((variant & 0x3) | 0x8).toString(16);
  const s = hex.join("");
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20, 32)}`;
}

/** Converts a legacy v1 SitePage into a persisted SitePageRecord with a deterministic initial revision UUID. */
export function migrateLegacyV1ToRecord(v1: SitePage): SitePageRecord {
  const normalized = normalizeSitePage(v1);
  const doc = migrateV1PageToV2(normalized);
  const published = Boolean(normalized.published);
  return {
    slug: normalized.slug,
    schemaVersion: 2,
    niche: doc.niche,
    templateId: doc.templateId,
    draftDoc: doc,
    publishedDoc: published ? doc : null,
    previousPublishedDoc: null,
    draftRevision: deterministicRevisionUuid(`${normalized.slug}:${normalized.updatedAt}`),
    hasUnpublishedChanges: !published,
    publishedAt: published ? normalized.updatedAt : null,
    createdAt: normalized.updatedAt,
    updatedAt: normalized.updatedAt,
  };
}
