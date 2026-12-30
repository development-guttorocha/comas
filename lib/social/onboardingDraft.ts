import { NEUTRAL_SOCIAL_THEME } from "./presets";
import type { SocialTheme } from "./types";

export type OnboardingDraftStep = "origem" | "marca" | "posts";
export type OnboardingStep = "resumo" | OnboardingDraftStep;

export type OnboardingDraft = {
  step: OnboardingDraftStep;
  url: string;
  brandName: string;
  handle: string;
  mainColor: string;
  secondColor: string;
  colors: string[];
  nicheId: string;
  aiPersona: string;
  signature?: SocialTheme["signature"];
  idea: string;
  updatedAt: string;
};

export type OnboardingErrorKind = "unauthorized" | "workspace_mismatch" | "network";

export type ClassifiedOnboardingError = {
  kind: OnboardingErrorKind;
  status?: number;
  message: string;
  serverWorkspaceName?: string;
};

export type BrandColorPair = {
  id: string;
  label: string;
  main: string;
  second: string;
};

export const CURATED_BRAND_COLOR_PAIRS: readonly BrandColorPair[] = [
  { id: "indigo_lavanda", label: "Índigo & Lavanda", main: "#3E2A8D", second: "#E5DFF8" },
  { id: "terracota_areia", label: "Terracota & Areia", main: "#B84220", second: "#F3E5D8" },
  { id: "floresta_menta", label: "Floresta & Menta", main: "#1D5B47", second: "#DCEFE7" },
  { id: "cobalto_creme", label: "Cobalto & Creme", main: "#1F4EA3", second: "#F4F1E8" },
  { id: "ameixa_pessego", label: "Ameixa & Pêssego", main: "#6D2A55", second: "#F9E2D8" },
  { id: "expresso_papel", label: "Expresso & Papel", main: "#3A271E", second: "#EFEAE2" },
];

const LEGACY_PLACEHOLDER_BRAND_NAMES = new Set([
  "maré alta studio",
  "mare alta studio",
  "texto em ciclo",
  "ateliê farol doce",
  "atelie farol doce",
  "renata",
  "minha marca",
  "sua marca",
  NEUTRAL_SOCIAL_THEME.brandName.trim().toLowerCase(),
]);

type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const browserLocalStorage = (): DraftStorage => window.localStorage;
const VALID_STEPS = new Set<OnboardingDraftStep>(["origem", "marca", "posts"]);
const VALID_SIGNATURES = new Set<NonNullable<SocialTheme["signature"]>>(["handle", "logo", "both"]);

export function onboardingDraftKey(workspaceId: string): string {
  return `izibizi:onboarding-draft:${workspaceId.trim()}`;
}

function buildScope(accountEmail: string, workspaceId: string): string {
  const email = accountEmail.trim().toLowerCase();
  const ws = workspaceId.trim();
  if (!email || !ws) return "";
  return `${email}::${ws}`;
}

export function hasMeaningfulOnboardingDraft(draft: OnboardingDraft): boolean {
  if (draft.step !== "origem") return true;
  return Boolean(
    draft.url.trim()
      || draft.brandName.trim()
      || draft.handle.trim()
      || draft.mainColor.trim()
      || draft.secondColor.trim()
      || draft.colors.length > 0
      || draft.nicheId.trim()
      || draft.aiPersona.trim()
      || draft.idea.trim(),
  );
}

function isValidDraft(value: unknown): value is OnboardingDraft {
  if (!value || typeof value !== "object") return false;
  const d = value as Partial<OnboardingDraft>;
  if (!d.step || !VALID_STEPS.has(d.step)) return false;
  if (
    typeof d.url !== "string"
    || typeof d.brandName !== "string"
    || typeof d.handle !== "string"
    || typeof d.mainColor !== "string"
    || typeof d.secondColor !== "string"
    || !Array.isArray(d.colors)
    || !d.colors.every(c => typeof c === "string")
    || typeof d.nicheId !== "string"
    || typeof d.aiPersona !== "string"
    || typeof d.idea !== "string"
    || typeof d.updatedAt !== "string"
  ) {
    return false;
  }
  if (d.signature !== undefined && !VALID_SIGNATURES.has(d.signature)) return false;
  return true;
}

export function readOnboardingDraft(
  accountEmail: string,
  workspaceId: string,
  getStorage: () => DraftStorage = browserLocalStorage,
): OnboardingDraft | null {
  const ws = workspaceId.trim();
  if (!ws) return null;
  const key = onboardingDraftKey(ws);
  const expectedScope = buildScope(accountEmail, ws);
  try {
    const raw = getStorage().getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { scope?: unknown; draft?: unknown } | null;
    if (
      expectedScope
      && parsed?.scope === expectedScope
      && isValidDraft(parsed.draft)
      && hasMeaningfulOnboardingDraft(parsed.draft)
    ) {
      return parsed.draft;
    }
  } catch {
    // Registro inválido ou armazenamento indisponível.
  }
  clearOnboardingDraft(ws, getStorage);
  return null;
}

export function saveOnboardingDraft(
  accountEmail: string,
  workspaceId: string,
  draft: OnboardingDraft,
  getStorage: () => DraftStorage = browserLocalStorage,
): boolean {
  const scope = buildScope(accountEmail, workspaceId);
  if (!scope || !hasMeaningfulOnboardingDraft(draft)) return false;
  try {
    getStorage().setItem(onboardingDraftKey(workspaceId), JSON.stringify({ scope, draft }));
    return true;
  } catch {
    return false;
  }
}

export function clearOnboardingDraft(
  workspaceId: string,
  getStorage: () => DraftStorage = browserLocalStorage,
): void {
  const ws = workspaceId.trim();
  if (!ws) return;
  try {
    getStorage().removeItem(onboardingDraftKey(ws));
  } catch {
    // Armazenamento indisponível.
  }
}

/**
 * Não usa `welcomedAt` sozinho: clicar em "Pular por enquanto" grava `welcomedAt`
 * mantendo o nome neutro (`NEUTRAL_SOCIAL_THEME.brandName`).
 */
export function isBrandConfigured(theme: SocialTheme | null | undefined): boolean {
  const name = theme?.brandName?.trim() ?? "";
  if (!name) return false;
  return name.toLowerCase() !== NEUTRAL_SOCIAL_THEME.brandName.trim().toLowerCase();
}

export function isLegacyPlaceholderBrandName(name: string): boolean {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return false;
  return LEGACY_PLACEHOLDER_BRAND_NAMES.has(normalized);
}

export function sanitizeOnboardingReturnTo(raw: string | null | undefined): string {
  const candidate = (raw ?? "").trim();
  if (
    !candidate.startsWith("/admin/")
    || candidate.startsWith("//")
    || candidate.startsWith("/\\")
    || candidate.includes("://")
  ) {
    return "/admin/inicio";
  }
  const pathname = candidate.split(/[?#]/, 1)[0] ?? "";
  if (
    pathname === "/admin/login"
    || pathname.startsWith("/admin/login/")
    || pathname === "/admin/boas-vindas"
    || pathname.startsWith("/admin/boas-vindas/")
  ) {
    return "/admin/inicio";
  }
  return candidate;
}

export function buildOnboardingReloginHref(returnTo?: string): string {
  const safe = sanitizeOnboardingReturnTo(returnTo);
  const target = safe !== "/admin/inicio"
    ? `/admin/boas-vindas?resume=1&returnTo=${encodeURIComponent(safe)}`
    : "/admin/boas-vindas?resume=1";
  return `/admin/login?next=${encodeURIComponent(target)}`;
}

export function inferBrandNameFromUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    let host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    host = host.replace(/\.(?:com|org|net|edu|gov)\.br$/i, "");
    host = host.replace(/\.(?:com|br|app|io|org|net|co|me|site|store|shop|studio)$/i, "");
    const base = host.split(".").filter(Boolean)[0] ?? "";
    const words = base.replace(/[-_]+/g, " ").trim().split(/\s+/).filter(Boolean);
    if (!words.length || !words.some(w => /[a-z0-9]/i.test(w))) return "";
    return words
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ")
      .slice(0, 60);
  } catch {
    return "";
  }
}

export function classifyOnboardingError(err: unknown): ClassifiedOnboardingError {
  const obj = err && typeof err === "object" ? (err as Record<string, unknown>) : {};
  const status = typeof obj.status === "number" ? obj.status : undefined;
  const code = typeof obj.code === "string" ? obj.code : undefined;
  const rawMessage = err instanceof Error ? err.message : typeof obj.message === "string" ? obj.message : "";
  const message = rawMessage.trim() || "Não foi possível concluir agora.";
  const serverWorkspaceName = typeof obj.currentWorkspaceName === "string" && obj.currentWorkspaceName.trim()
    ? obj.currentWorkspaceName.trim()
    : typeof obj.workspaceName === "string" && obj.workspaceName.trim()
      ? obj.workspaceName.trim()
      : undefined;

  if (status === 401) {
    return { kind: "unauthorized", status: 401, message };
  }
  if (status === 409 || code === "WORKSPACE_MISMATCH") {
    return {
      kind: "workspace_mismatch",
      ...(status !== undefined ? { status } : {}),
      message,
      ...(serverWorkspaceName ? { serverWorkspaceName } : {}),
    };
  }
  return {
    kind: "network",
    ...(status !== undefined ? { status } : {}),
    message,
  };
}
