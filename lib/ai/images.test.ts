import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import { geminiImageRequest, imageProviders, makeImage, muapiImageJobs, NO_IMAGE_AI, openAiImageRequest, readImageAnswer } from "./images";

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
const PIXEL = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

test("só quem cria imagem conta como conectado", async () => {
  assert.deepEqual(imageProviders({ ANTHROPIC_API_KEY: "a", DEEPSEEK_API_KEY: "b" }), []);
  assert.deepEqual(imageProviders({ OPENAI_API_KEY: "a", MUAPI_API_KEY: "b" }), ["openai", "muapi"]);
  await assert.rejects(makeImage({ ANTHROPIC_API_KEY: "a" }, { prompt: "p", aspect: "1:1" }), { message: NO_IMAGE_AI });
});

test("o objeto pede fundo transparente em todos os provedores", () => {
  const input = { prompt: "p", aspect: "1:1", transparent: true } as const;
  assert.equal(openAiImageRequest({}, "m", input).body.background, "transparent");
  assert.match(JSON.stringify(geminiImageRequest({}, "m", input).body), /"background":"TRANSPARENT"/);
  assert.ok(muapiImageJobs(input).every(j => j.params.background === "transparent"));
});

test("as medidas da OpenAI são múltiplas de 16 e na proporção pedida", () => {
  for (const aspect of ["1:1", "4:5", "3:4", "9:16", "16:9"] as const) {
    const [w, h] = String(openAiImageRequest({}, "m", { prompt: "p", aspect }).body.size).split("x").map(Number) as [number, number];
    const [aw, ah] = aspect.split(":").map(Number) as [number, number];
    assert.ok(w % 16 === 0 && h % 16 === 0 && Math.abs(w / h - aw / ah) < 0.001, aspect);
  }
});

test("o rascunho que o Gemini faz enquanto pensa não é a imagem final", () => {
  const got = readImageAnswer("gemini", { candidates: [{ content: { parts: [{ thought: true, inlineData: { data: "AAAA" } }, { inlineData: { mimeType: "image/png", data: PIXEL } }] } }] });
  assert.equal(got?.bytes.toString("base64"), PIXEL);
  assert.equal(readImageAnswer("openai", { data: [] }), null);
});

test("sem saldo na OpenAI, a imagem sai pelo Gemini; recusa de conteúdo não tenta outro", async () => {
  const asked: string[] = [];
  globalThis.fetch = (async (url: string | URL) => {
    asked.push(new URL(String(url)).host);
    return String(url).includes("openai")
      ? new Response('{"error":{"code":"insufficient_quota"}}', { status: 429 })
      : new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: "image/png", data: PIXEL } }] } }] }));
  }) as typeof fetch;
  const env = { OPENAI_API_KEY: "a", GEMINI_API_KEY: "b" };
  assert.equal((await makeImage(env, { prompt: "p", aspect: "1:1" })).provider, "gemini");
  assert.ok(asked.includes("api.openai.com"));

  globalThis.fetch = (async (url: string | URL) => { asked.push(String(url)); return new Response('{"error":{"code":"moderation_blocked"}}', { status: 400 }); }) as typeof fetch;
  asked.length = 0;
  await assert.rejects(makeImage(env, { prompt: "p", aspect: "1:1" }), /regras de conteúdo/);
  assert.equal(asked.length, 1);
});

test("a MuAPI espera o pedido ficar pronto e baixa o arquivo", async () => {
  let polls = 0;
  globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
    const at = String(url);
    if (at.endsWith("foto.png")) return new Response(Buffer.from(PIXEL, "base64"), { headers: { "content-type": "image/png" } });
    if (init?.method === "POST") return new Response(JSON.stringify({ request_id: "r1", status: "processing" }));
    return new Response(JSON.stringify(polls++ ? { request_id: "r1", status: "completed", outputs: ["https://x.test/foto.png"] } : { request_id: "r1", status: "processing" }));
  }) as typeof fetch;
  const image = await makeImage({ MUAPI_API_KEY: "k" }, { prompt: "p", aspect: "4:5" });
  assert.equal(image.provider, "muapi");
  assert.equal(image.bytes.toString("base64"), PIXEL);
  assert.equal(polls, 2);
});

test("cada modelo da MuAPI recebe o formato no campo que ele conhece", () => {
  const jobs = muapiImageJobs({ prompt: "x", aspect: "4:5" });
  const params = (model: string) => jobs.find(j => j.model.startsWith(model))!.params;
  assert.equal(params("nano-banana-3").size, "4:5");
  assert.equal("aspect_ratio" in params("nano-banana-3"), false);
  assert.equal(params("gpt-image").aspect_ratio, "4:5");
  assert.ok([params("z-image").width, params("z-image").height].every(n => Number(n) >= 256 && Number(n) <= 1536));
});
