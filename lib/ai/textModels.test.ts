import assert from "node:assert/strict";
import test from "node:test";
import { buildRequest, explainFailure, modelFor, modelForKey, readAnswer } from "./textModels";

test("sem modelo escolhido, ou com um já desligado, usa o padrão atual", () => {
  assert.equal(modelFor({}, "anthropic"), "claude-sonnet-5-6");
  assert.equal(modelFor({ ANTHROPIC_MODEL: "claude-sonnet-4-20250514" }, "anthropic"), "claude-sonnet-5-6");
  assert.equal(modelFor({ ANTHROPIC_MODEL: "claude-sonnet-4-6" }, "anthropic"), "claude-sonnet-4-6");
  assert.equal(modelFor({ DEEPSEEK_MODEL: "deepseek-chat" }, "deepseek"), "deepseek-flash");
  assert.equal(modelFor({ OPENAI_MODEL: "gpt-4o-mini" }, "openai"), "gpt-4o-mini");
});

test("a chave nova grava um modelo só quando não alcança o padrão", () => {
  assert.equal(modelForKey("gemini", ["gemini-3.8-flash", "gemini-3.6-flash"]), "");
  assert.equal(modelForKey("gemini", ["gemini-3.5-flash-lite"]), "gemini-3.5-flash-lite");
  assert.equal(modelForKey("gemini", []), "");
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
