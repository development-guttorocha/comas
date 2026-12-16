import { getRuntimeEnv, type RuntimeEnv } from "@/lib/admin/apiKeys";
import { getConfiguredAiProvider } from "@/lib/social/ai";
import { brandIntro, currentBrandVoice, type BrandVoice } from "@/lib/social/brandVoice";
import { getSocialKnowledgeBase } from "@/lib/social/knowledgeBase";
import { applyAiText, blockTextForAi } from "./aiText";
import { normalizeSiteDocumentV2, type SiteDocumentV2, type SiteNiche } from "./schema";

async function runPrompt(env: RuntimeEnv, systemPrompt: string, userPrompt: string): Promise<string> {
  const provider = getConfiguredAiProvider(env);
  if (!provider) {
    throw new Error("Configure uma chave de IA em /admin/chaves (OpenAI, Gemini, Anthropic ou DeepSeek).");
  }

  if (provider === "openai") {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.OPENAI_API_KEY?.trim()}`,
      },
      body: JSON.stringify({
        model: env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
      signal: AbortSignal.timeout(40_000),
    });
    if (!res.ok) throw new Error(`OpenAI (${res.status})`);
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return data.choices?.[0]?.message?.content ?? "";
  }

  if (provider === "gemini") {
    const model = env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
    const key = env.GEMINI_API_KEY?.trim();
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key ?? "")}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: userPrompt }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.65 },
        }),
        signal: AbortSignal.timeout(40_000),
      },
    );
    if (!res.ok) throw new Error(`Gemini (${res.status})`);
    const data = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  }

  if (provider === "anthropic") {
    const model = env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-4-20250514";
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": env.ANTHROPIC_API_KEY?.trim() || "",
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 4000,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
      }),
      signal: AbortSignal.timeout(40_000),
    });
    if (!res.ok) throw new Error(`Anthropic (${res.status})`);
    const data = (await res.json()) as { content?: Array<{ text?: string }> };
    return data.content?.[0]?.text ?? "";
  }

  // DeepSeek
  const res = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.DEEPSEEK_API_KEY?.trim()}`,
    },
    body: JSON.stringify({
      model: env.DEEPSEEK_MODEL?.trim() || "deepseek-chat",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
    signal: AbortSignal.timeout(40_000),
  });
  if (!res.ok) throw new Error(`DeepSeek (${res.status})`);
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return data.choices?.[0]?.message?.content ?? "";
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
