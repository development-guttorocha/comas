import type { RuntimeEnv } from "@/lib/admin/apiKeys";

/**
 * Uma pergunta de texto (com ou sem imagem) ao provedor de IA do espaço. É o único lugar que sabe o modelo
 * padrão e o formato do pedido de cada provedor, para o Estúdio e o Site não envelhecerem separados.
 */
export type AiTextProvider = "openai" | "gemini" | "anthropic" | "deepseek";

export const KEY_ENV: Record<AiTextProvider, string> = {
  openai: "OPENAI_API_KEY",
  gemini: "GEMINI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
  deepseek: "DEEPSEEK_API_KEY",
};

const NAMES: Record<AiTextProvider, string> = { openai: "OpenAI", gemini: "Google", anthropic: "Anthropic", deepseek: "DeepSeek" };

/** Conferidos nas páginas dos provedores em dez/2026. O primeiro é o padrão; os outros valem se a chave não tiver acesso a ele. */
export const MODEL_CHOICES: Record<AiTextProvider, readonly [string, ...string[]]> = {
  openai: ["gpt-6-luna", "gpt-6.1-sol"],
  gemini: ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"],
  anthropic: ["claude-sonnet-5-6", "claude-sonnet-5-5", "claude-sonnet-5"],
  deepseek: ["deepseek-flash", "deepseek-v4-pro"],
};

/** Modelos que os provedores já desligaram: quem os tem salvos passa para o padrão em vez de receber erro. */
const RETIRED = /^(claude-(3|sonnet-4-2025|sonnet-4-0|sonnet-4-5|opus-4-2025|opus-4-0|opus-4-1)|gemini-(1|2\.0)|deepseek-(chat|reasoner)$)/;

export function modelFor(env: RuntimeEnv, provider: AiTextProvider): string {
  const name = provider.toUpperCase();
  const saved = env[`${name}_MODEL`]?.trim() || env[`SOCIAL_${name}_MODEL`]?.trim();
  return saved && !RETIRED.test(saved) ? saved : MODEL_CHOICES[provider][0];
}

/** Modelo a gravar para uma chave nova: vazio quando ela alcança o padrão, senão o melhor que ela alcança. */
export function modelForKey(provider: AiTextProvider, available: readonly string[]): string {
  const [first, ...others] = MODEL_CHOICES[provider];
  if (!available.length || available.includes(first)) return "";
  return others.find(m => available.includes(m)) ?? "";
}

export type AskInput = { system?: string; prompt: string; json?: boolean; image?: { mime: string; base64: string }; timeoutMs?: number };

/** O pedido HTTP de cada provedor. Sem `temperature`: os modelos atuais que raciocinam recusam o campo. */
export function buildRequest(env: RuntimeEnv, provider: AiTextProvider, input: AskInput): { url: string; headers: Record<string, string>; body: Record<string, unknown> } {
  const key = env[KEY_ENV[provider]]?.trim() ?? "";
  const model = modelFor(env, provider);
  const { system, prompt, json, image } = input;
  if (provider === "gemini") {
    return {
      url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      headers: { "x-goog-api-key": key },
      body: {
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
        contents: [{ role: "user", parts: [{ text: prompt }, ...(image ? [{ inlineData: { mimeType: image.mime, data: image.base64 } }] : [])] }],
        generationConfig: {
          ...(json ? { responseMimeType: "application/json" } : {}),
          ...(/^gemini-[3-9]/.test(model) ? { thinkingConfig: { thinkingLevel: "low" } } : {}),
        },
      },
    };
  }
  if (provider === "anthropic") {
    return {
      url: "https://api.anthropic.com/v1/messages",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: {
        model,
        // O raciocínio conta neste limite: baixo demais, a resposta vem cortada.
        max_tokens: 16_000,
        ...(/^claude-[a-z]+-(5|4-[6-9])/.test(model) ? { output_config: { effort: "low" } } : {}),
        ...(system ? { system } : {}),
        messages: [{ role: "user", content: image ? [{ type: "image", source: { type: "base64", media_type: image.mime, data: image.base64 } }, { type: "text", text: prompt }] : prompt }],
      },
    };
  }
  return {
    url: provider === "openai" ? "https://api.openai.com/v1/chat/completions" : "https://api.deepseek.com/chat/completions",
    headers: { Authorization: `Bearer ${key}` },
    body: {
      model,
      ...(json ? { response_format: { type: "json_object" } } : {}),
      ...(provider === "deepseek" ? { thinking: { type: "disabled" } } : /^gpt-[6-9]/.test(model) ? { reasoning_effort: "low" } : {}),
      messages: [
        ...(system ? [{ role: "system", content: system }] : []),
        { role: "user", content: image ? [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: `data:${image.mime};base64,${image.base64}` } }] : prompt },
      ],
    },
  };
}

export function readAnswer(provider: AiTextProvider, data: unknown): string {
  if (provider === "gemini") {
    const parts = (data as { candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }> })?.candidates?.[0]?.content?.parts ?? [];
    return parts.filter(p => !p.thought).map(p => p.text ?? "").join("");
  }
  if (provider === "anthropic") {
    // Modelos que raciocinam devolvem blocos de pensamento antes do texto.
    const blocks = (data as { content?: Array<{ type?: string; text?: string }> })?.content ?? [];
    return blocks.filter(b => b.type === "text").map(b => b.text ?? "").join("");
  }
  return (data as { choices?: Array<{ message?: { content?: string } }> })?.choices?.[0]?.message?.content ?? "";
}

/** O que dizer a quem usa quando o provedor recusa o pedido. */
export function explainFailure(provider: AiTextProvider, status: number, detail: string, model = ""): string {
  const who = NAMES[provider];
  if (status === 401 || status === 403 || /api[_ ]key[_ ](not valid|invalid)/i.test(detail)) return `${who === "Google" ? "O Google" : `A ${who}`} recusou a chave. Confira se ela foi copiada inteira e se continua ativa.`;
  if (status === 402 || /insufficient_quota|credit balance|insufficient balance/i.test(detail)) return `A chave está certa, mas a conta na ${who} está sem saldo. Adicione créditos lá e tente de novo.`;
  if (status === 429) return `O limite de uso da sua chave na ${who} foi atingido. Espere um pouco e tente de novo.`;
  if (status === 404) return `O modelo ${model} não está disponível para a sua chave. Escolha outro em Conexões.`;
  if (status >= 500) return `O serviço de IA da ${who} está fora do ar agora. Tente de novo em instantes.`;
  return `A IA da ${who} não aceitou o pedido (${status}). ${detail.slice(0, 160)}`.trim();
}

export async function askText(env: RuntimeEnv, provider: AiTextProvider, input: AskInput): Promise<string> {
  const { url, headers, body } = buildRequest(env, provider, input);
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(input.timeoutMs ?? 50_000),
    });
  } catch (error) {
    throw new Error(error instanceof Error && error.name === "TimeoutError" ? "A IA demorou demais para responder. Tente de novo." : `Não consegui falar com a IA da ${NAMES[provider]}. Tente de novo.`);
  }
  if (!res.ok) throw new Error(explainFailure(provider, res.status, await res.text().catch(() => ""), modelFor(env, provider)));
  return readAnswer(provider, await res.json());
}
