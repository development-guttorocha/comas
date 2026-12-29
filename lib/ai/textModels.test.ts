import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import { askAnyAi, askJson, buildRequest, explainFailure, MODEL_CHOICES, modelsFor, parseJsonAnswer, readAnswer } from "./textModels";

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

/** Troca a rede por respostas combinadas e anota o modelo de cada pedido. */
function network(answer: (model: string, url: string) => { status?: number; body: unknown }) {
  const asked: string[] = [];
  globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as { model?: string };
    const model = body.model ?? /models\/([^:]+):/.exec(String(url))?.[1] ?? "";
    asked.push(model);
    const { status = 200, body: out } = answer(model, String(url));
    return new Response(typeof out === "string" ? out : JSON.stringify(out), { status });
  }) as typeof fetch;
  return asked;
}
const claude = (text: string) => ({ content: [{ type: "text", text }], stop_reason: "end_turn" });

test("sem modelo escolhido, começa pelo melhor; o desligado é ignorado e o escolhido vem primeiro", () => {
  assert.deepEqual(modelsFor({}, "anthropic"), [...MODEL_CHOICES.anthropic]);
  assert.equal(modelsFor({ ANTHROPIC_MODEL: "claude-sonnet-4-20250514" }, "anthropic")[0], MODEL_CHOICES.anthropic[0]);
  assert.equal(modelsFor({ ANTHROPIC_MODEL: "claude-sonnet-4-6" }, "anthropic")[0], "claude-sonnet-4-6");
  assert.equal(modelsFor({ OPENAI_MODEL: "gpt-4o-mini" }, "openai")[0], "gpt-4o-mini");
});

test("desenhar pede o topo de linha, e imagem na DeepSeek vai para o modelo que enxerga", () => {
  assert.equal(modelsFor({}, "openai", { top: true })[0], "gpt-6.3-astra");
  assert.equal(modelsFor({}, "gemini", { top: true })[0], "gemini-4-carbon");
  assert.deepEqual(modelsFor({ DEEPSEEK_MODEL: "deepseek-v4-pro" }, "deepseek", { vision: true }), ["deepseek-flash"]);
});

test("nenhum pedido manda temperature nem põe a chave no endereço", () => {
  for (const provider of ["openai", "gemini", "anthropic", "deepseek"] as const) {
    const { url, body } = buildRequest({ OPENAI_API_KEY: "segredo", GEMINI_API_KEY: "segredo", ANTHROPIC_API_KEY: "segredo", DEEPSEEK_API_KEY: "segredo" }, provider, { system: "s", prompt: "p", json: true, image: { mime: "image/jpeg", base64: "AA" } });
    assert.ok(!url.includes("segredo"));
    assert.ok(!JSON.stringify(body).includes("temperature"));
  }
});

test("lê o texto depois dos blocos de raciocínio", () => {
  assert.equal(readAnswer("anthropic", { content: [{ type: "thinking", thinking: "" }, { type: "text", text: "{}" }] }), "{}");
  assert.equal(readAnswer("gemini", { candidates: [{ content: { parts: [{ text: "hum", thought: true }, { text: "{}" }] } }] }), "{}");
});

test("explica chave recusada e conta sem saldo", () => {
  assert.match(explainFailure("gemini", 400, "API key not valid. Please pass a valid API key."), /recusou a chave/);
  assert.match(explainFailure("openai", 429, '{"code":"insufficient_quota"}'), /sem saldo/);
  assert.match(explainFailure("openai", 429, "rate"), /limite de uso/);
});

test("a chave que não alcança o melhor modelo desce para o seguinte", async () => {
  const asked = network(model => (model === "claude-opus-5-6" ? { status: 404, body: '{"error":{"type":"not_found_error","message":"model: claude-opus-5-6"}}' } : { body: claude("oi") }));
  assert.equal(await askAnyAi({ ANTHROPIC_API_KEY: "k-desce" }, { prompt: "p" }), "oi");
  assert.deepEqual(asked, ["claude-opus-5-6", "claude-sonnet-5-6"]);
});

test("conta sem saldo passa para a outra IA conectada", async () => {
  const asked = network((model, url) => (url.includes("openai") ? { status: 429, body: '{"error":{"code":"insufficient_quota"}}' } : { body: claude("oi") }));
  assert.equal(await askAnyAi({ OPENAI_API_KEY: "k-saldo", ANTHROPIC_API_KEY: "k-ok" }, { prompt: "p" }), "oi");
  assert.equal(asked.length, 2);
});

test("resposta em JSON quebrada é pedida de novo uma vez", async () => {
  let turn = 0;
  network(() => ({ body: claude(turn++ ? '{"ok":1}' : '{"ok":') }));
  assert.deepEqual(await askJson({ ANTHROPIC_API_KEY: "k-json" }, { prompt: "p" }), { ok: 1 });
  assert.deepEqual(parseJsonAnswer('```json\n{"a":1}\n```'), { a: 1 });
});
