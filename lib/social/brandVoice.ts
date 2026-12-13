import { DEFAULT_WORKSPACE_ID } from "@/lib/workspaces/scope";
import type { SocialTheme } from "./types";

/**
 * Who the AI writes as. The default workspace without a persona of its own keeps the original Texto em Ciclo
 * prompts word for word (`legacy`); every other case writes as the workspace's own brand.
 */
export type BrandVoice = {
  legacy: boolean;
  brandName: string;
  handle: string;
  persona: string;
};

export const LEGACY_BRAND_VOICE: BrandVoice = {
  legacy: true,
  brandName: "Texto em Ciclo",
  handle: "@textoemciclo",
  persona: "",
};

export function brandVoiceFor(ws: string, theme: Pick<SocialTheme, "brandName" | "handle" | "aiPersona">): BrandVoice {
  const persona = (theme.aiPersona ?? "").trim();
  if (ws === DEFAULT_WORKSPACE_ID && !persona) return LEGACY_BRAND_VOICE;
  const handle = (theme.handle ?? "").trim();
  return {
    legacy: false,
    brandName: (theme.brandName ?? "").trim() || "a marca",
    handle: handle && !handle.startsWith("@") ? `@${handle}` : handle,
    persona,
  };
}

/** Brand voice of the signed-in session's workspace; the legacy voice when there is no session. */
export async function currentBrandVoice(): Promise<BrandVoice> {
  try {
    const { sessionWorkspaceId } = await import("@/lib/workspaces/request");
    const ws = (await sessionWorkspaceId()) ?? DEFAULT_WORKSPACE_ID;
    const { listSocialState } = await import("./store");
    const { theme } = await listSocialState(ws);
    return brandVoiceFor(ws, theme);
  } catch {
    return LEGACY_BRAND_VOICE;
  }
}

/** Signature used on quote slides ("Nome · @perfil"). */
export function brandAuthor(voice: BrandVoice): string {
  if (voice.legacy) return "Renata · @textoemciclo";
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

const REPLACEMENTS: Array<[RegExp, (v: BrandVoice) => string]> = [
  [/TEXTO EM CICLO · PROFESSORA RENATA ROMERO/g, v => v.brandName.toUpperCase()],
  [/REDAÇÃO EM CICLO/g, v => v.brandName.toUpperCase()],
  [/, voltado a vestibulandos \([^)]*\)/g, () => ""],
  [/Renata · @textoemciclo/g, v => brandAuthor(v)],
  [/(?:a )?professora(?: de redação)? Renata Romero,? criadora do perfil @textoemciclo \("Texto em Ciclo"\)/gi, v => brandLabel(v)],
  [/(?:a |da )?professora(?: de redação)? Renata(?: Romero)? \(@textoemciclo\)/gi, v => brandLabel(v)],
  [/(?:o )?método Texto em Ciclo da Professora Renata Romero/gi, v => `a proposta de ${v.brandName}`],
  [/IDEIA \/ ANOTAÇÃO DA RENATA/g, () => "IDEIA / ANOTAÇÃO DA MARCA"],
  [/PAUTA \/ SEMENTE DA RENATA/g, () => "PAUTA / SEMENTE DA MARCA"],
  [/PEDIDO DA RENATA/g, () => "PEDIDO DA MARCA"],
  [/(?:da )?professora Renata/g, v => `de ${v.brandName}`],
  [/(?:da )?Prô Renata/g, v => `de ${v.brandName}`],
  [/da Prô\b/g, () => "da marca"],
  [/da Renata/g, v => `de ${v.brandName}`],
  [/#textoemciclo/g, v => (v.handle ? `#${v.handle.slice(1).toLowerCase()}` : "")],
  [/@textoemciclo/g, v => v.handle || v.brandName],
  [/Texto em Ciclo/g, v => v.brandName],
  // Examples in the site prompt that only fit an essay-writing teacher.
  [/"badges": \["ENEM", "Fuvest", "Unicamp", "Vunesp", "UERJ"\]/g, () => '"badges": ["Selo 1", "Selo 2", "Selo 3"]'],
  [/página de turma\/curso específico de redação/g, () => "página de produto, serviço ou curso específico"],
  [/explicando o processo de escrita/g, () => "explicando a proposta da marca"],
  [/COMO ESTUDAR COMIGO/g, () => "O QUE OFERECEMOS"],
  [/Quem escreveu em ciclo/g, () => "Quem já viveu a experiência"],
  [/Ex\.: 960 no ENEM/g, () => "Ex.: resultado concreto"],
  [/, ex\.: Escrita é _processo_,/g, () => ", ex.: Feito com _cuidado_,"],
];

/** Swaps the Texto em Ciclo identity in a prompt for the workspace's brand. Legacy prompts come back unchanged. */
export function adaptForBrand(text: string, voice: BrandVoice): string {
  if (voice.legacy) return text;
  return REPLACEMENTS.reduce((out, [pattern, to]) => out.replace(pattern, () => to(voice)), text);
}
