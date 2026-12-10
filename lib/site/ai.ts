import { hydrateRuntimeKeys } from "@/lib/admin/apiKeys";
import { getConfiguredAiProvider } from "@/lib/social/ai";
import { getSocialKnowledgeBase } from "@/lib/social/knowledgeBase";
import { normalizeSitePage, type SitePage, type SitePageTemplate } from "./model";
import { applyWhatsAppToPage, buildWhatsAppUrl, resolveEffectiveWhatsAppNumber } from "./whatsapp";

async function runPrompt(systemPrompt: string, userPrompt: string): Promise<string> {
  const provider = getConfiguredAiProvider();
  if (!provider) {
    throw new Error("Configure uma chave de IA em /admin/chaves (OpenAI, Gemini, Anthropic ou DeepSeek).");
  }

  if (provider === "openai") {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY?.trim()}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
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
    const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
    const key = process.env.GEMINI_API_KEY?.trim();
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
    const model = process.env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-4-20250514";
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY?.trim() || "",
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 2600,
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
      Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY?.trim()}`,
    },
    body: JSON.stringify({
      model: process.env.DEEPSEEK_MODEL?.trim() || "deepseek-chat",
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

/** Generates a complete Texto em Ciclo site page draft in Renata's voice, keeping slug & existing links intact. */
export async function generateSitePageWithAi(input: {
  brief: string;
  template: SitePageTemplate;
  current: SitePage;
  brandWhatsApp?: string | null;
}): Promise<SitePage> {
  await hydrateRuntimeKeys();
  const kb = getSocialKnowledgeBase().compact;
  const effectiveWa = resolveEffectiveWhatsAppNumber(input.current, input.brandWhatsApp);
  const sampleOfferHref = effectiveWa ? buildWhatsAppUrl(effectiveWa, "Olá! Gostaria de saber mais.") : "";

  const systemPrompt = `Você é a estrategista editorial e copywriter da professora Renata Romero (@textoemciclo).
Escreva em português do Brasil claro, acolhedor, autoral e sem clichês de marketing agressivo.
${kb}`;

  const userPrompt = `Crie o conteúdo completo de uma página web do tipo "${input.template}" (${
    input.template === "links"
      ? "página de links da bio do Instagram"
      : input.template === "course"
        ? "página de turma/curso específico de redação"
        : "página principal institucional do Texto em Ciclo"
  }).

OBJETIVO / BRIEFING:
"""
${input.brief.trim() || "Apresentar o método Texto em Ciclo da Professora Renata Romero, cursos, mentorias e forma de contato."}
"""

Retorne APENAS um JSON válido com esta estrutura:
{
  "hero": {
    "eyebrow": "TEXTO EM CICLO · PROFESSORA RENATA ROMERO",
    "title": "Título principal forte e humano (máx 75 caracteres); marque 1 a 3 palavras-chave entre sublinhados, ex.: Escrita é _processo_, para aparecerem em itálico",
    "subtitle": "Subtítulo claro em 1-2 frases",
    "ctaLabel": "Texto do botão principal",
    "secondaryLabel": "Texto do botão secundário"
  },
  "manifesto": {
    "enabled": true,
    "eyebrow": "O MÉTODO",
    "title": "Frase de posicionamento",
    "body": "Parágrafo curto explicando o processo de escrita.",
    "badges": ["ENEM", "Fuvest", "Unicamp", "Vunesp", "UERJ"]
  },
  "offers": {
    "enabled": true,
    "eyebrow": "COMO ESTUDAR COMIGO",
    "title": "Título da seção de ofertas/links",
    "items": [
      { "id": "o1", "title": "Nome", "badge": "Selo opcional", "description": "Descrição curta", "ctaLabel": "Botão", "ctaHref": "${sampleOfferHref}", "whatsappMessage": "Olá! Gostaria de saber mais sobre Nome.", "featured": true }
    ]
  },
  "testimonials": {
    "enabled": ${input.template !== "links"},
    "eyebrow": "HISTÓRIAS REAIS",
    "title": "Quem escreveu em ciclo",
    "items": [
      { "id": "t1", "quote": "Depoimento realista", "author": "Nome ou Estudante", "credential": "Ex.: 960 no ENEM" }
    ]
  },
  "faq": {
    "enabled": ${input.template !== "links"},
    "eyebrow": "DÚVIDAS",
    "title": "Perguntas frequentes",
    "items": [
      { "id": "f1", "question": "Pergunta comum", "answer": "Resposta objetiva" }
    ]
  },
  "seo": {
    "title": "Título SEO (máx 60 caracteres)",
    "description": "Descrição para Google e WhatsApp (máx 155 caracteres)"
  }
}`;

  const raw = await runPrompt(systemPrompt, userPrompt);
  const parsed = parseJsonObject(raw);

  const normalized = normalizeSitePage(
    {
      ...input.current,
      hero: {
        ...input.current.hero,
        ...((parsed.hero as Partial<SitePage["hero"]>) ?? {}),
        imageUrl: input.current.hero.imageUrl,
        ctaHref: input.current.hero.ctaHref || "",
        secondaryHref: input.current.hero.secondaryHref || "#ofertas",
      },
      manifesto: {
        ...input.current.manifesto,
        ...((parsed.manifesto as Partial<SitePage["manifesto"]>) ?? {}),
      },
      offers: {
        ...input.current.offers,
        ...((parsed.offers as Partial<SitePage["offers"]>) ?? {}),
      },
      testimonials: {
        ...input.current.testimonials,
        ...((parsed.testimonials as Partial<SitePage["testimonials"]>) ?? {}),
      },
      faq: {
        ...input.current.faq,
        ...((parsed.faq as Partial<SitePage["faq"]>) ?? {}),
      },
      seo: {
        ...input.current.seo,
        ...((parsed.seo as Partial<SitePage["seo"]>) ?? {}),
        ogImageUrl: input.current.seo.ogImageUrl,
      },
      updatedAt: new Date().toISOString(),
    },
    input.current.slug,
  );
  return applyWhatsAppToPage(normalized, input.brandWhatsApp);
}
