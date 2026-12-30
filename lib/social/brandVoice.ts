import { DEFAULT_WORKSPACE_ID } from "@/lib/workspaces/scope";
import { getSocialKnowledgeBase } from "./knowledgeBase";
import type { SocialTheme } from "./types";

/**
 * Who the AI writes as. Every workspace uses its own brand identity and persona.
 */
export type BrandVoice = {
  brandName: string;
  handle: string;
  persona: string;
};

export const NEUTRAL_BRAND_VOICE: BrandVoice = {
  brandName: "a marca",
  handle: "",
  persona: "",
};

/**
 * Transitional persona fallback exclusively for the `default` workspace until its `theme.aiPersona`
 * is migrated in the database. Non-default workspaces never read this file.
 */
function defaultWorkspaceFallbackPersona(): string {
  try {
    return getSocialKnowledgeBase().compact.trim();
  } catch {
    return "";
  }
}

export function brandVoiceFor(ws: string, theme: Pick<SocialTheme, "brandName" | "handle" | "aiPersona">): BrandVoice {
  const savedPersona = (theme.aiPersona ?? "").trim();
  const persona = savedPersona || (ws === DEFAULT_WORKSPACE_ID ? defaultWorkspaceFallbackPersona() : "");
  const handle = (theme.handle ?? "").trim();
  return {
    brandName: (theme.brandName ?? "").trim() || "a marca",
    handle: handle && !handle.startsWith("@") ? `@${handle}` : handle,
    persona,
  };
}

/** Brand voice of an explicit workspace; falls back to a neutral voice if state cannot be read. */
export async function currentBrandVoice(ws: string): Promise<BrandVoice> {
  try {
    const { listSocialState } = await import("./store");
    const { theme } = await listSocialState(ws);
    return brandVoiceFor(ws, theme);
  } catch {
    return NEUTRAL_BRAND_VOICE;
  }
}

/** Signature used on quote slides ("Nome · @perfil"). */
export function brandAuthor(voice: BrandVoice): string {
  return voice.handle ? `${voice.brandName} · ${voice.handle}` : voice.brandName;
}

function brandLabel(voice: BrandVoice): string {
  return voice.handle ? `${voice.brandName} (${voice.handle})` : voice.brandName;
}

/** Opening of every system prompt for a brand with its own voice. */
export function brandIntro(voice: BrandVoice, role = "a assistente editorial"): string {
  const persona = voice.persona
    ? `\n\nVOZ E CONTEXTO DA MARCA (siga à risca):\n${voice.persona}`
    : "\n\nEscreva em português do Brasil, claro, humano e sem clichês de marketing agressivo. Não invente fatos sobre a marca.";
  return `Você é ${role} da marca ${brandLabel(voice)}.${persona}`;
}
