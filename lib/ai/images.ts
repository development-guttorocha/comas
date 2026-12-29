import type { RuntimeEnv } from "@/lib/admin/apiKeys";
import { getMuapiJobResult, submitMuapiJob } from "@/lib/social/muapi";
import { AiError, explainFailure, shouldTryNextModel } from "./textModels";

/**
 * Criação de imagem com a chave que o espaço já tem: OpenAI, Google ou MuAPI. É o único lugar que sabe o
 * modelo e o formato do pedido de cada um. Claude e DeepSeek não criam imagens.
 * Modelos conferidos nas páginas dos provedores (e, na MuAPI, em api.muapi.ai/openapi.json) em 29/dez/2026.
 */
export type ImageProvider = "openai" | "gemini" | "muapi";
export type ImageAspect = "1:1" | "4:5" | "3:4" | "9:16" | "16:9";
export type ImageQuality = "best" | "fast";

export const IMAGE_ASPECTS: readonly ImageAspect[] = ["4:5", "3:4", "1:1", "9:16", "16:9"];
export const IMAGE_PROVIDERS: ReadonlyArray<{ id: ImageProvider; label: string; env: string }> = [
  { id: "openai", label: "ChatGPT", env: "OPENAI_API_KEY" },
  { id: "gemini", label: "Google Gemini", env: "GEMINI_API_KEY" },
  { id: "muapi", label: "MuAPI", env: "MUAPI_API_KEY" },
];
export const NO_IMAGE_AI = "Para criar imagens, conecte o ChatGPT, o Google Gemini ou a MuAPI em Conexões. Claude e DeepSeek escrevem, mas não criam imagens.";

export const imageProviders = (env: RuntimeEnv): ImageProvider[] => IMAGE_PROVIDERS.filter(p => env[p.env]?.trim()).map(p => p.id);

export type ImageInput = {
  prompt: string;
  aspect: ImageAspect;
  /** Fundo transparente de verdade, para objetos soltos. */
  transparent?: boolean;
  quality?: ImageQuality;
  /** Imagem a editar. Só a OpenAI e o Google recebem o arquivo direto. */
  source?: { mime: string; base64: string };
};
export type MadeImage = { bytes: Buffer; mime: string; provider: ImageProvider; model: string; costUsd?: number };

/** Medidas múltiplas de 16, na proporção exata, com folga sobre a página de 1080 px. */
const OPENAI_SIZE: Record<ImageAspect, string> = { "1:1": "1280x1280", "4:5": "1088x1360", "3:4": "1104x1472", "9:16": "1008x1792", "16:9": "1792x1008" };
const MODELS: Record<Exclude<ImageProvider, "muapi">, Record<ImageQuality, readonly string[]>> = {
  openai: { best: ["gpt-image-2.6-sunburst", "gpt-image-2.5-sunburst"], fast: ["gpt-image-2.6-flare", "gpt-image-2.5-flare"] },
  gemini: { best: ["gemini-nano-banana-3", "gemini-nano-banana-2.1"], fast: ["gemini-nano-banana-3", "gemini-nano-banana-2.1"] },
};

type HttpRequest = { url: string; headers: Record<string, string>; body: Record<string, unknown> };

export function openAiImageRequest(env: RuntimeEnv, model: string, input: ImageInput): HttpRequest {
  return {
    url: `https://api.openai.com/v1/images/${input.source ? "edits" : "generations"}`,
    headers: { Authorization: `Bearer ${env.OPENAI_API_KEY?.trim() ?? ""}` },
    body: {
      model,
      prompt: input.prompt,
      size: OPENAI_SIZE[input.aspect],
      quality: input.quality === "fast" ? "medium" : "high",
      output_format: "webp",
      ...(input.transparent ? { background: "transparent" } : {}),
      ...(input.source ? { images: [{ image_url: `data:${input.source.mime};base64,${input.source.base64}` }] } : {}),
    },
  };
}

export function geminiImageRequest(env: RuntimeEnv, model: string, input: ImageInput): HttpRequest {
  return {
    url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    headers: { "x-goog-api-key": env.GEMINI_API_KEY?.trim() ?? "" },
    body: {
      contents: [{ role: "user", parts: [...(input.source ? [{ inlineData: { mimeType: input.source.mime, data: input.source.base64 } }] : []), { text: input.prompt }] }],
      generationConfig: {
        responseModalities: ["TEXT", "IMAGE"],
        imageConfig: { aspectRatio: input.aspect, imageSize: input.quality === "fast" ? "1K" : "2K", ...(input.transparent ? { background: "TRANSPARENT" } : {}) },
      },
    },
  };
}

/** Pedidos da MuAPI, do melhor para o mais simples. O nome do endereço e os campos mudam de modelo para modelo. */
export function muapiImageJobs(input: ImageInput): Array<{ model: string; params: Record<string, unknown> }> {
  const { aspect, transparent } = input;
  const banana = { model: "nano-banana-3", params: { size: aspect, resolution: transparent || input.quality === "fast" ? "1K" : "2K", output_format: transparent ? "png" : "jpeg", ...(transparent ? { background: "transparent" } : {}) } };
  // Na GPT Image da MuAPI, o fundo transparente só vale em 1K.
  const gpt = { model: "gpt-image-2.6-sunburst-text-to-image", params: { aspect_ratio: aspect, resolution: "1K", quality: "high", output_format: "png", ...(transparent ? { background: "transparent" } : {}) } };
  if (transparent) return [banana, gpt];
  const [w, h] = OPENAI_SIZE[aspect].split("x").map(Number) as [number, number];
  const scale = Math.min(1, 1536 / Math.max(w, h));
  const even = (n: number) => Math.round((n * scale) / 16) * 16;
  const turbo = { model: "z-image-turbo", params: { width: even(w), height: even(h) } };
  return input.quality === "fast" ? [turbo, banana] : [gpt, banana, turbo];
}

type GeminiImageAnswer = { candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ thought?: boolean; text?: string; inlineData?: { mimeType?: string; data?: string } }> } }>; promptFeedback?: { blockReason?: string } };

/** A imagem da resposta. Os rascunhos que o modelo faz enquanto pensa ficam de fora. */
export function readImageAnswer(provider: "openai" | "gemini", data: unknown): { bytes: Buffer; mime: string } | null {
  if (provider === "openai") {
    const b64 = (data as { data?: Array<{ b64_json?: string }> })?.data?.[0]?.b64_json;
    return b64 ? { bytes: Buffer.from(b64, "base64"), mime: "image/webp" } : null;
  }
  const parts = (data as GeminiImageAnswer)?.candidates?.[0]?.content?.parts ?? [];
  const part = parts.filter(p => !p.thought && p.inlineData?.data).at(-1);
  return part ? { bytes: Buffer.from(part.inlineData!.data!, "base64"), mime: part.inlineData!.mimeType || "image/png" } : null;
}

const REFUSED = "A IA recusou esta imagem pelas regras de conteúdo dela. Mude a descrição e tente de novo.";
const isRefusal = (detail: string) => /moderation|safety|content.?policy|nsfw|prohibited/i.test(detail);

async function direct(env: RuntimeEnv, provider: "openai" | "gemini", input: ImageInput, deadline: number): Promise<MadeImage> {
  let failure: AiError | null = null;
  // Só o Nano Banana 3 devolve transparência; o anterior ignoraria o pedido e traria um fundo.
  const models = MODELS[provider][input.quality ?? "best"].filter((_, i) => !(provider === "gemini" && input.transparent && i));
  for (const model of models) {
    const left = deadline - Date.now();
    if (failure && left < 15_000) break;
    const { url, headers, body } = provider === "openai" ? openAiImageRequest(env, model, input) : geminiImageRequest(env, model, input);
    let res: Response;
    let data: unknown;
    try {
      res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(Math.max(1_000, left)) });
      if (res.ok) data = await res.json();
    } catch (error) {
      throw new AiError(error instanceof Error && error.name === "TimeoutError" ? "A imagem demorou demais para ficar pronta. Tente de novo ou escolha a opção rápida." : "Não consegui falar com a IA de imagens. Tente de novo.", true);
    }
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      if (isRefusal(detail)) throw new AiError(REFUSED);
      failure = provider === "gemini" && /limit: 0|free.?tier/i.test(detail)
        ? new AiError("A chave grátis do Google não cria imagens. Ative o faturamento no Google AI Studio ou conecte o ChatGPT ou a MuAPI.", true)
        : new AiError(explainFailure(provider, res.status, detail, model), true);
      if (!shouldTryNextModel(res.status, detail)) throw failure;
      continue;
    }
    const image = readImageAnswer(provider, data);
    if (image) return { ...image, provider, model };
    const g = data as GeminiImageAnswer;
    if (g.promptFeedback?.blockReason || isRefusal(g.candidates?.[0]?.finishReason ?? "")) throw new AiError(REFUSED);
    failure = new AiError("A IA respondeu sem imagem. Descreva a cena com mais detalhes e tente de novo.");
  }
  throw failure!;
}

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function viaMuapi(env: RuntimeEnv, input: ImageInput, deadline: number): Promise<MadeImage> {
  let failure: unknown = null;
  for (const { model, params } of muapiImageJobs(input)) {
    if (failure && deadline - Date.now() < 30_000) break;
    try {
      let job = await submitMuapiJob({ model, prompt: input.prompt, params }, env);
      for (let wait = 2_000; !["completed", "failed", "cancelled"].includes(job.status); wait = Math.min(5_000, wait + 500)) {
        if (Date.now() + wait > deadline) throw new AiError("A MuAPI demorou demais para entregar a imagem. Tente de novo ou escolha a opção rápida.");
        await pause(wait);
        job = await getMuapiJobResult(job.requestId, env);
      }
      if (job.status !== "completed") throw new AiError(isRefusal(job.error ?? "") ? REFUSED : `A MuAPI não conseguiu criar a imagem. ${(job.error ?? "").slice(0, 160)}`.trim(), !isRefusal(job.error ?? ""));
      const url = job.outputs[0];
      if (!url) throw new AiError("A MuAPI terminou sem entregar a imagem. Tente de novo.", true);
      const file = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!file.ok) throw new AiError("A imagem ficou pronta na MuAPI, mas não consegui baixá-la. Tente de novo.");
      return { bytes: Buffer.from(await file.arrayBuffer()), mime: file.headers.get("content-type") || "image/png", provider: "muapi", model, costUsd: job.cost?.amount_usd };
    } catch (error) {
      failure = error;
      // Sem `account` é recusa ou demora: outro modelo cobraria de novo pelo mesmo resultado.
      if (!(error instanceof AiError && error.account) || /chave|saldo/i.test(error.message)) throw error;
    }
  }
  throw failure;
}

/** Descrição completa que vai ao modelo: o pedido da pessoa e o que a página precisa. */
export function imagePrompt(prompt: string, transparent = false): string {
  return transparent
    ? `${prompt.trim()}\n\nUm único objeto inteiro, centralizado, sem cortar nas bordas, com contorno limpo, isolado em fundo transparente. Sem cenário, sem chão, sem sombra no chão, sem moldura e sem texto.`
    : `${prompt.trim()}\n\nSem texto, letras, logotipos ou marca d'água na imagem, a não ser que a descrição peça.`;
}

/** Cria a imagem no provedor pedido ou, sem escolha, no primeiro conectado que conseguir atender. */
export async function makeImage(env: RuntimeEnv, input: ImageInput, opts: { provider?: ImageProvider; timeoutMs?: number } = {}): Promise<MadeImage> {
  const connected = imageProviders(env).filter(p => !(input.source && p === "muapi"));
  if (!connected.length) throw new AiError(NO_IMAGE_AI);
  const order = opts.provider && connected.includes(opts.provider) ? [opts.provider] : connected;
  const deadline = Date.now() + (opts.timeoutMs ?? 230_000);
  let failure: unknown = null;
  for (const provider of order) {
    if (failure && deadline - Date.now() < 30_000) break;
    try {
      return provider === "muapi" ? await viaMuapi(env, input, deadline) : await direct(env, provider, input, deadline);
    } catch (error) {
      failure ??= error;
      if (!(error instanceof AiError && error.account)) throw error;
    }
  }
  throw failure;
}
