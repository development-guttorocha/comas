import type { RuntimeEnv } from "@/lib/admin/apiKeys";
import { AiError } from "@/lib/ai/textModels";

const DEFAULT_BASE_URL = "https://api.muapi.ai";

export type MuapiMediaKind = "image" | "video" | "audio";

export type MuapiModelPreset = {
  slug: string;
  label: string;
  kind: MuapiMediaKind;
  hint: string;
  defaultParams?: Record<string, unknown>;
};

/** Modelos de vídeo, com os endereços e campos conferidos em muapi.ai/playground em 29/dez/2026. As imagens ficam em `lib/ai/images.ts`. */
export const MUAPI_PRESETS: MuapiModelPreset[] = [
  {
    slug: "seedance-2.6-text-to-video",
    label: "Seedance 2.6 (Melhor resultado)",
    kind: "video",
    hint: "Movimento de câmera de cinema, para o fundo do Reel.",
    defaultParams: { aspect_ratio: "9:16", duration: 5, resolution: "1080p", generate_audio: false },
  },
  {
    slug: "wan3.0-text-to-video",
    label: "Wan 3.0 (Com som ambiente)",
    kind: "video",
    hint: "Gera o vídeo com som combinado com a cena.",
    defaultParams: { aspect_ratio: "9:16", duration: 5, resolution: "1080p" },
  },
  {
    slug: "grok-imagine-text-to-video",
    label: "Grok Imagine (Econômico)",
    kind: "video",
    hint: "Clipe curto de baixo custo, bom para testar a ideia.",
    defaultParams: { aspect_ratio: "9:16", duration: 6, resolution: "720p" },
  },
];

export type MuapiCost = {
  amount_usd?: number;
  amount_credits?: number;
  refunded?: boolean;
};

export type MuapiJobResponse = {
  requestId: string;
  status: "processing" | "completed" | "failed" | "cancelled" | string;
  outputs: string[];
  cost?: MuapiCost;
  balance?: string | number | null;
  error?: string;
};

function baseUrl(env: RuntimeEnv): string {
  return (env.MUAPI_BASE_URL ?? DEFAULT_BASE_URL).trim().replace(/\/+$/, "");
}

export function getMuapiKey(env: RuntimeEnv): string {
  return (env.MUAPI_API_KEY ?? "").trim();
}

export function isMuapiConfigured(env: RuntimeEnv): boolean {
  return getMuapiKey(env).length > 0;
}

/** A recusa da MuAPI em palavras simples. O `account` do erro diz se vale tentar outro modelo ou outro provedor. */
export function muapiFailure(status: number, detail: string): AiError {
  if (status === 402 || /insufficient|not enough|no credits?|balance/i.test(detail)) return new AiError("Sua conta na MuAPI está sem saldo. Adicione créditos lá e tente de novo.", true);
  if (status === 401 || status === 403) return new AiError("A MuAPI recusou a chave. Confira se ela foi copiada inteira e se continua ativa.", true);
  if (/moderation|safety|nsfw|content.?policy/i.test(detail)) return new AiError("A MuAPI recusou este pedido pelas regras de conteúdo dela. Mude a descrição e tente de novo.");
  if (status === 429) return new AiError("A MuAPI está com pedidos demais agora. Espere um pouco e tente de novo.", true);
  if (status >= 500) return new AiError("A MuAPI está fora do ar agora. Tente de novo em instantes.", true);
  return new AiError(`A MuAPI não aceitou o pedido (${status}). ${detail.slice(0, 160)}`.trim(), true);
}

function normalizePrediction(raw: Record<string, unknown>, headers?: Headers): MuapiJobResponse {
  const dataObj =
    raw.data && typeof raw.data === "object" && !Array.isArray(raw.data)
      ? (raw.data as Record<string, unknown>)
      : raw;

  const requestId = String(
    dataObj.request_id ?? dataObj.id ?? raw.request_id ?? raw.id ?? "",
  );
  const status = String(dataObj.status ?? raw.status ?? "processing");

  const rawOutputs = dataObj.outputs ?? raw.outputs ?? dataObj.output ?? raw.output;
  const outputs = Array.isArray(rawOutputs)
    ? rawOutputs.filter((u): u is string => typeof u === "string" && u.length > 0)
    : typeof rawOutputs === "string" && rawOutputs.length > 0
      ? [rawOutputs]
      : [];

  const costObj = (dataObj.cost ?? raw.cost) as MuapiCost | undefined;
  const headerCost = headers?.get("x-muapi-cost-usd");
  const headerBalance = headers?.get("x-account-balance");

  return {
    requestId,
    status,
    outputs,
    cost: costObj ?? (headerCost ? { amount_usd: Number(headerCost) } : undefined),
    balance: headerBalance ?? null,
    error: typeof dataObj.error === "string" ? dataObj.error : typeof raw.error === "string" ? raw.error : undefined,
  };
}

export async function getMuapiBalance(env: RuntimeEnv): Promise<{
  configured: boolean;
  balance?: number | string | null;
  raw?: Record<string, unknown>;
}> {
  const key = getMuapiKey(env);
  if (!key) return { configured: false };
  const res = await fetch(`${baseUrl(env)}/api/v1/account/balance`, {
    headers: { "x-api-key": key },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const err = await res.text().catch(() => "");
    throw new Error(`MuAPI (${res.status}): ${err.slice(0, 180)}`);
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const balance =
    (data.balance as number | string | undefined) ??
    (data.credits as number | string | undefined) ??
    res.headers.get("x-account-balance");
  return { configured: true, balance: balance ?? null, raw: data };
}

export async function submitMuapiJob(input: {
  model: string;
  prompt: string;
  params?: Record<string, unknown>;
}, env: RuntimeEnv): Promise<MuapiJobResponse> {
  const key = getMuapiKey(env);
  if (!key) {
    throw new Error("A MuAPI ainda não está conectada neste espaço. Cole a chave em Conexões.");
  }

  const slug = input.model.trim().replace(/^\/+|\/+$/g, "");
  if (!/^[a-z0-9._-]+$/i.test(slug)) {
    throw new Error("Modelo MuAPI inválido.");
  }

  const preset = MUAPI_PRESETS.find(p => p.slug === slug);
  const payload: Record<string, unknown> = {
    ...(preset?.defaultParams ?? {}),
    ...(input.params ?? {}),
    prompt: input.prompt.trim(),
  };

  const res = await fetch(`${baseUrl(env)}/api/v1/${slug}`, {
    method: "POST",
    headers: {
      "x-api-key": key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(25_000),
  });

  if (!res.ok) {
    const err = await res.text().catch(() => "");
    throw muapiFailure(res.status, err);
  }

  const raw = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const job = normalizePrediction(raw, res.headers);
  if (!job.requestId && !job.outputs.length) throw new AiError("A MuAPI não devolveu o número do pedido. Tente de novo.", true);
  return job;
}

export async function getMuapiJobResult(requestId: string, env: RuntimeEnv): Promise<MuapiJobResponse> {
  const key = getMuapiKey(env);
  if (!key) {
    throw new Error("A MuAPI ainda não está conectada neste espaço. Cole a chave em Conexões.");
  }
  const cleanId = requestId.trim();
  if (!/^[a-zA-Z0-9_-]+$/.test(cleanId)) {
    throw new Error("request_id inválido.");
  }

  const res = await fetch(`${baseUrl(env)}/api/v1/predictions/${encodeURIComponent(cleanId)}/result`, {
    headers: { "x-api-key": key },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const err = await res.text().catch(() => "");
    throw muapiFailure(res.status, err);
  }

  const raw = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return normalizePrediction(raw, res.headers);
}
