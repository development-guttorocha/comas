import { findSiteTemplate } from "./templates";

export type SiteCreateDraft = { templateId: string; name: string; slug: string };

const STORAGE_KEY = "izibizi:site-create-draft";
type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const tabStorage = () => window.sessionStorage;

export function readSiteCreateDraft(scope: string | null, getStorage: () => DraftStorage = tabStorage): SiteCreateDraft | null {
  try {
    const raw = getStorage().getItem(STORAGE_KEY);
    if (!raw) return null;

    const value = JSON.parse(raw) as Partial<SiteCreateDraft & { scope: string }> | null;
    if (scope && value?.scope === scope && typeof value.templateId === "string"
      && findSiteTemplate(value.templateId) && typeof value.name === "string" && typeof value.slug === "string") {
      return { templateId: value.templateId, name: value.name, slug: value.slug };
    }
  } catch {
    // Dados inválidos ou armazenamento indisponível.
  }

  clearSiteCreateDraft(getStorage);
  return null;
}

export function saveSiteCreateDraft(scope: string | null, draft: SiteCreateDraft, getStorage: () => DraftStorage = tabStorage): boolean {
  if (!scope) return false;
  try {
    getStorage().setItem(STORAGE_KEY, JSON.stringify({ ...draft, scope }));
    return true;
  } catch {
    return false;
  }
}

export function clearSiteCreateDraft(getStorage: () => DraftStorage = tabStorage) {
  try {
    getStorage().removeItem(STORAGE_KEY);
  } catch {
    // Armazenamento indisponível.
  }
}
