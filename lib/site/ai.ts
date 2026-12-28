import { getRuntimeEnv, type RuntimeEnv } from "@/lib/admin/apiKeys";
import { askText } from "@/lib/ai/textModels";
import { getConfiguredAiProvider } from "@/lib/social/ai";
import { brandIntro, currentBrandVoice, type BrandVoice } from "@/lib/social/brandVoice";
import { getSocialKnowledgeBase } from "@/lib/social/knowledgeBase";
import { applyAiText, blockTextForAi } from "./aiText";
import { normalizeSiteDocumentV2, type SiteDocumentV2, type SiteNiche } from "./schema";

async function runPrompt(env: RuntimeEnv, systemPrompt: string, userPrompt: string): Promise<string> {
  const provider = getConfiguredAiProvider(env);
  if (!provider) {
    throw new Error("A IA ainda não está conectada neste espaço. Conecte em Conexões, Conectar IA.");
  }

  return askText(env, provider, { system: systemPrompt, prompt: userPrompt, json: true });
}

function parseJsonObject(raw: string): Record<string, unknown> {
  const cleaned = raw.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new Error("A IA não retornou um JSON válido para a página.");
  }
  return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
}

const NICHE_LABELS: Record<SiteNiche, string> = {
  education: "educação, cursos e mentorias",
  health: "saúde e terapia",
  aesthetics: "estética, beleza e portfólio visual",
  custom: "negócio descrito no briefing",
};

const NICHE_RULES: Record<SiteNiche, string> = {
  education:
    "Fale do que a pessoa aprende e de como são os encontros. Não prometa nota, aprovação nem resultado garantido.",
  health:
    "Tom sereno e respeitoso. Não prometa cura, melhora nem resultado; não faça diagnóstico; não use urgência, medo, antes e depois ou relatos de pacientes. Nunca peça que a pessoa conte sintomas, motivo da consulta ou dados de saúde por mensagem.",
  aesthetics:
    "Tom acolhedor e visual, sem apontar defeitos do corpo e sem prometer resultado. Leve a pessoa a ver os trabalhos e consultar horários.",
  custom: "Siga o ramo descrito no briefing, sem supor serviços que não foram citados.",
};

/** The prompts of a page or of a single block, written for the page's niche. */
export function buildSiteTextPrompt(input: {
  doc: SiteDocumentV2;
  brief: string;
  voice: BrandVoice;
  blockId?: string;
}): { system: string; user: string } {
  const { doc, voice, blockId } = input;
  const role = "a estrategista editorial e copywriter";
  // The writing teacher's knowledge base only helps pages about teaching; elsewhere it would leak into the copy.
  const system =
    voice.legacy && doc.niche === "education"
      ? `Você é a estrategista editorial e copywriter da professora Renata Romero (@textoemciclo).
Escreva em português do Brasil claro, acolhedor, autoral e sem clichês de marketing agressivo.
${getSocialKnowledgeBase().compact}`
      : brandIntro(voice, role);

  const blocks = doc.blocks.filter(block => (blockId ? block.id === blockId : !block.hidden)).map(blockTextForAi);
  const brief = input.brief.trim() || "Melhore a clareza dos textos atuais, sem acrescentar informação nova.";
  const reply = { ...(blockId ? {} : { seo: { title: doc.seo.title, description: doc.seo.description } }), blocks };

  const user = `Reescreva ${blockId ? "um bloco" : "os textos"} de uma ${
    doc.layoutMode === "links" ? "página de links da bio do Instagram" : "página da web"
  } do ramo: ${NICHE_LABELS[doc.niche]}.

BRIEFING:
"""
${brief}
"""

REGRAS DO RAMO:
${NICHE_RULES[doc.niche]}

REGRAS GERAIS:
- Use só o que está no briefing, na voz da marca e nos textos atuais. Não invente depoimentos, nomes, registros profissionais, números, preços, datas, endereços nem resultados.
- Frases curtas e específicas. Sem clichês de marketing, sem emojis, sem travessão.
- Título da capa com até 60 caracteres. Você pode marcar de 1 a 3 palavras entre sublinhados, como _palavra_, para itálico.
- Deixe "eyebrow" vazio se ele já está vazio. Botões com até 4 palavras, começando por verbo.
- Em listas, mantenha o "id" dos itens que continuam e omita o "id" dos novos. Use no máximo 6 itens.${
    blockId ? "" : "\n- seo.title com até 60 caracteres e seo.description com até 155."
  }

Retorne APENAS um JSON válido com a mesma estrutura, os mesmos campos e os mesmos "id" de bloco:
${JSON.stringify(reply, null, 2)}`;

  return { system, user };
}

/** Rewrites the copy of a page, or of one block, keeping links, pictures, prices and other facts as they are. */
export async function writeSiteTextWithAi(input: {
  doc: SiteDocumentV2;
  brief: string;
  blockId?: string;
}): Promise<SiteDocumentV2> {
  const [env, voice] = await Promise.all([getRuntimeEnv(), currentBrandVoice()]);
  const { system, user } = buildSiteTextPrompt({ ...input, voice });
  const reply = parseJsonObject(await runPrompt(env, system, user));
  return normalizeSiteDocumentV2(applyAiText(input.doc, reply, input.blockId), input.doc.slug);
}
