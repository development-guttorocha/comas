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

/**
 * Conferidos nas páginas dos provedores em 29/dez/2026, do melhor para o mais simples. O pedido começa pelo
 * primeiro e desce sozinho quando a chave não alcança o modelo (ex.: chave grátis do Google só abre o Helium).
 */
export const MODEL_CHOICES: Record<AiTextProvider, readonly [string, ...string[]]> = {
  openai: ["gpt-6.2-sol", "gpt-6.1-terra", "gpt-6-luna"],
  gemini: ["gemini-4-neon", "gemini-helium", "gemini-3.5-flash-lite"],
  anthropic: ["claude-opus-5-6", "claude-sonnet-5-6", "claude-sonnet-5-5"],
  deepseek: ["deepseek-v4-pro", "deepseek-flash"],
};

/** O topo de linha, para o que mais exige: desenhar um post do zero e refazer uma arte a partir da imagem. */
const TOP_CHOICES: Partial<Record<AiTextProvider, string>> = { openai: "gpt-6.3-astra", gemini: "gemini-4-carbon" };

/** Na DeepSeek, só este modelo enxerga imagens. */
const DEEPSEEK_VISION = "deepseek-flash";

/** Modelos que os provedores já desligaram: quem os tem salvos passa para o padrão em vez de receber erro. */
const RETIRED = /^(claude-(3|sonnet-4-2025|sonnet-4-0|sonnet-4-5|opus-4-2025|opus-4-0|opus-4-1)|gemini-(1|2\.0)|deepseek-(chat|reasoner)$)/;

const savedModel = (env: RuntimeEnv, provider: AiTextProvider) => {
  const name = provider.toUpperCase();
  const saved = env[`${name}_MODEL`]?.trim() || env[`SOCIAL_${name}_MODEL`]?.trim();
  return saved && !RETIRED.test(saved) ? saved : "";
};

/** Os modelos a tentar, em ordem: o escolhido em Conexões, se houver, e depois os da lista. */
export function modelsFor(env: RuntimeEnv, provider: AiTextProvider, need: { top?: boolean; vision?: boolean } = {}): string[] {
  if (provider === "deepseek" && need.vision) return [DEEPSEEK_VISION];
  const top = need.top ? TOP_CHOICES[provider] : undefined;
  return [...new Set([savedModel(env, provider), top, ...MODEL_CHOICES[provider]].filter((m): m is string => Boolean(m)))];
}

export type AskInput = { system?: string; prompt: string; json?: boolean; image?: { mime: string; base64: string }; timeoutMs?: number; /** Usa o modelo topo de linha do provedor. */ top?: boolean };

const LEVELS = ["low", "medium", "high", "xhigh", "max"];

/** O quanto o modelo pensa: o que foi escolhido em Conexões ou o médio, no vocabulário que cada modelo aceita. */
function effortFor(env: RuntimeEnv, provider: AiTextProvider, model: string): string {
  const saved = env[`${provider.toUpperCase()}_REASONING`]?.trim() ?? "";
  const level = saved === "none" || saved === "minimal" ? "low" : LEVELS.includes(saved) ? saved : "medium";
  if (provider !== "gemini") return level;
  return LEVELS.indexOf(level) > 2 ? (/neon|helium/.test(model) ? "xhigh" : "high") : level;
}

/** O pedido HTTP de cada provedor. Sem `temperature`: os modelos atuais que raciocinam recusam o campo. */
export function buildRequest(env: RuntimeEnv, provider: AiTextProvider, input: AskInput, model = modelsFor(env, provider, { top: input.top, vision: Boolean(input.image) })[0]!): { url: string; headers: Record<string, string>; body: Record<string, unknown> } {
  const key = env[KEY_ENV[provider]]?.trim() ?? "";
  const effort = effortFor(env, provider, model);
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
          ...(/^gemini-([3-9]|[a-z])/.test(model) ? { thinkingConfig: { thinkingLevel: effort } } : {}),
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
        max_tokens: input.top ? 32_000 : 16_000,
        ...(/^claude-[a-z]+-(5|4-[6-9])/.test(model) ? { output_config: { effort } } : {}),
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
      ...(provider === "deepseek" ? { thinking: { type: env.DEEPSEEK_REASONING?.trim() === "disabled" ? "disabled" : "enabled" } } : /^gpt-[6-9]/.test(model) ? { reasoning_effort: effort } : {}),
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

/** Por que a resposta não serve, quando o provedor parou antes do fim: cortada ou recusada. */
export function stopProblem(provider: AiTextProvider, data: unknown): "cut" | "refused" | null {
  const d = data as { candidates?: Array<{ finishReason?: string }>; promptFeedback?: { blockReason?: string }; stop_reason?: string; choices?: Array<{ finish_reason?: string; message?: { refusal?: string | null } }> };
  const reason = provider === "gemini" ? d?.promptFeedback?.blockReason ? "SAFETY" : d?.candidates?.[0]?.finishReason : provider === "anthropic" ? d?.stop_reason : d?.choices?.[0]?.message?.refusal ? "refusal" : d?.choices?.[0]?.finish_reason;
  if (reason === "MAX_TOKENS" || reason === "max_tokens" || reason === "length") return "cut";
  return /^(SAFETY|PROHIBITED_CONTENT|BLOCKLIST|RECITATION|SPII|refusal|content_filter)$/.test(reason ?? "") ? "refused" : null;
}

/** O pedido falhou por causa do modelo, e não da chave ou da conta: vale tentar o próximo da lista. */
export function shouldTryNextModel(status: number, detail: string): boolean {
  if (/insufficient_quota|credit balance|insufficient balance|api[_ ]key[_ ](not valid|invalid)/i.test(detail)) return false;
  if (status === 404 || status === 429 || status === 503 || status === 529) return true;
  return (status === 400 || status === 403) && /model|free.?tier|billing/i.test(detail);
}

/** O que dizer a quem usa quando o provedor recusa o pedido. */
export function explainFailure(provider: AiTextProvider, status: number, detail: string, model = ""): string {
  const who = NAMES[provider];
  if (status === 401 || (status === 403 && !/model/i.test(detail)) || /api[_ ]key[_ ](not valid|invalid)/i.test(detail)) return `${who === "Google" ? "O Google" : `A ${who}`} recusou a chave. Confira se ela foi copiada inteira e se continua ativa.`;
  if (status === 402 || /insufficient_quota|credit balance|insufficient balance/i.test(detail)) return `A chave está certa, mas a conta na ${who} está sem saldo. Adicione créditos lá e tente de novo.`;
  if (status === 429) return `O limite de uso da sua chave na ${who} foi atingido. Espere um pouco e tente de novo.`;
  if (status === 404 || status === 403) return `O modelo ${model} não está disponível para a sua chave. Escolha outro em Conexões.`;
  if (status >= 500) return `O serviço de IA da ${who} está fora do ar agora. Tente de novo em instantes.`;
  return `A IA da ${who} não aceitou o pedido (${status}). ${detail.slice(0, 160)}`.trim();
}

/** Erro de um provedor. `account` quer dizer chave, saldo ou limite: outro provedor conectado pode atender. */
export class AiError extends Error {
  constructor(message: string, readonly account = false) {
    super(message);
  }
}

/** Modelo que a chave não alcança, lembrado por um tempo para não gastar uma tentativa a cada pedido. */
const unavailable = new Map<string, number>();
const REMEMBER_MS = 10 * 60_000;

export async function askText(env: RuntimeEnv, provider: AiTextProvider, input: AskInput): Promise<string> {
  const who = NAMES[provider];
  const deadline = Date.now() + (input.timeoutMs ?? 110_000);
  const all = modelsFor(env, provider, { top: input.top, vision: Boolean(input.image) });
  const mark = (model: string) => `${env[KEY_ENV[provider]] ?? ""}|${model}`;
  const open = all.filter(m => (unavailable.get(mark(m)) ?? 0) < Date.now());
  let failure: AiError | null = null;
  for (const model of open.length ? open : all) {
    const left = deadline - Date.now();
    if (failure && left < 8_000) break;
    const { url, headers, body } = buildRequest(env, provider, input, model);
    let res: Response;
    let data: unknown;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(Math.max(1_000, left)),
      });
      if (res.ok) data = await res.json();
    } catch (error) {
      throw new AiError(error instanceof Error && error.name === "TimeoutError" ? "A IA demorou demais para responder. Tente de novo." : `Não consegui falar com a IA da ${who}. Tente de novo.`);
    }
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      failure = new AiError(explainFailure(provider, res.status, detail, model), res.status !== 400 || /key|billing/i.test(detail));
      if (!shouldTryNextModel(res.status, detail)) throw failure;
      if (res.status === 404 || res.status === 403 || /limit: 0|free.?tier/i.test(detail)) unavailable.set(mark(model), Date.now() + REMEMBER_MS);
      continue;
    }
    const problem = stopProblem(provider, data);
    if (problem === "refused") throw new AiError(`A IA da ${who} recusou este pedido pelas regras de conteúdo dela. Mude o texto e tente de novo.`);
    if (problem === "cut") throw new AiError("A resposta da IA veio cortada. Tente de novo ou peça algo mais curto.");
    const text = readAnswer(provider, data);
    if (!text.trim()) throw new AiError(`A IA da ${who} respondeu vazio. Tente de novo.`);
    return text;
  }
  throw failure ?? new AiError(`Não consegui falar com a IA da ${who}. Tente de novo.`);
}

const ORDER: readonly AiTextProvider[] = ["openai", "gemini", "anthropic", "deepseek"];
/** Provedores com chave neste espaço, na ordem em que são usados. */
export const connectedProviders = (env: RuntimeEnv): AiTextProvider[] => ORDER.filter(p => env[KEY_ENV[p]]?.trim());

export const NO_AI = "A IA ainda não está conectada neste espaço. Conecte em Conexões, Conectar IA.";

/** Pergunta ao primeiro provedor conectado; se a conta dele falhar (chave, saldo, limite), passa ao próximo. */
export async function askAnyAi(env: RuntimeEnv, input: AskInput): Promise<string> {
  const deadline = Date.now() + (input.timeoutMs ?? 110_000);
  let failure: unknown = null;
  for (const provider of connectedProviders(env)) {
    const left = deadline - Date.now();
    if (failure && left < 8_000) break;
    try {
      return await askText(env, provider, { ...input, timeoutMs: left });
    } catch (error) {
      failure ??= error;
      if (!(error instanceof AiError && error.account)) throw error;
    }
  }
  throw failure ?? new AiError(NO_AI);
}

/** O objeto JSON de uma resposta, mesmo com cerca de código ou frase em volta. */
export function parseJsonAnswer(raw: string): Record<string, unknown> {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  try {
    if (start < 0 || end <= start) throw new Error();
    return JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    throw new AiError("A IA respondeu num formato que não consegui ler. Tente de novo.");
  }
}

/** Pede JSON e, se vier quebrado, pede mais uma vez. */
export async function askJson(env: RuntimeEnv, input: AskInput): Promise<Record<string, unknown>> {
  const deadline = Date.now() + (input.timeoutMs ?? 110_000);
  try {
    return parseJsonAnswer(await askAnyAi(env, { ...input, json: true }));
  } catch (error) {
    const left = deadline - Date.now();
    if (!(error instanceof AiError) || !/formato/.test(error.message) || left < 20_000) throw error;
    return parseJsonAnswer(await askAnyAi(env, { ...input, json: true, timeoutMs: left }));
  }
}
