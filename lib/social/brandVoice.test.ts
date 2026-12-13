import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildSystemPrompt, presetInstruction } from "./ai";
import { adaptForBrand, brandAuthor, brandVoiceFor, LEGACY_BRAND_VOICE } from "./brandVoice";
import { DEFAULT_SOCIAL_THEME, defaultThemeFor } from "./presets";

const IDENTITY = /Renata|textoemciclo|Texto em Ciclo|TEXTO EM CICLO/;

describe("brand voice per workspace", () => {
  it("keeps the original Texto em Ciclo voice in default without a persona", () => {
    const voice = brandVoiceFor("default", DEFAULT_SOCIAL_THEME);
    assert.equal(voice.legacy, true);
    assert.equal(buildSystemPrompt("repertorio_banca", voice), buildSystemPrompt("repertorio_banca"));
    assert.match(buildSystemPrompt("repertorio_banca", voice), /Renata Romero/);
    assert.equal(brandAuthor(voice), "Renata · @textoemciclo");
    assert.equal(adaptForBrand("PEDIDO DA RENATA", voice), "PEDIDO DA RENATA");
  });

  it("writes as the workspace's brand everywhere else", () => {
    const voice = brandVoiceFor("cliente-a", {
      brandName: "Padaria Sol",
      handle: "padariasol",
      aiPersona: "Somos uma padaria de bairro. Tom caloroso, fala com vizinhos.",
    });
    assert.equal(voice.legacy, false);
    assert.equal(voice.handle, "@padariasol");
    assert.equal(brandAuthor(voice), "Padaria Sol · @padariasol");

    const system = buildSystemPrompt("repertorio_banca", voice);
    assert.doesNotMatch(system, IDENTITY);
    assert.match(system, /Padaria Sol \(@padariasol\)/);
    assert.match(system, /padaria de bairro/);
    assert.match(system, /"author": "Padaria Sol · @padariasol"/);
    assert.match(system, /FORMATO DE RESPOSTA/);

    const user = adaptForBrand(`${presetInstruction("repertorio_banca", 6)}\n\nIDEIA / ANOTAÇÃO DA RENATA:`, voice);
    assert.doesNotMatch(user, IDENTITY);
    assert.match(user, /IDEIA \/ ANOTAÇÃO DA MARCA/);
  });

  it("uses the persona in default once one is written", () => {
    const voice = brandVoiceFor("default", { ...DEFAULT_SOCIAL_THEME, aiPersona: "Professora de redação, tom direto." });
    assert.equal(voice.legacy, false);
    assert.equal(voice.brandName, "Texto em Ciclo");
    assert.match(buildSystemPrompt("quick_tip", voice), /tom direto/);
  });

  it("starts new workspaces from a neutral identity", () => {
    assert.equal(defaultThemeFor("default"), DEFAULT_SOCIAL_THEME);
    const neutral = defaultThemeFor("cliente-a");
    assert.equal(neutral.brandName, "Sua marca");
    assert.equal(neutral.handle, "");
    assert.deepEqual(neutral.palette, DEFAULT_SOCIAL_THEME.palette);
    assert.equal(LEGACY_BRAND_VOICE.legacy, true);
  });
});
