import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildReelDraftPrompt,
  buildSlideRewritePrompt,
  buildStudioDocumentPrompt,
  buildSystemPrompt,
  presetInstruction,
} from "./ai";
import { brandAuthor, brandVoiceFor, currentBrandVoice, NEUTRAL_BRAND_VOICE } from "./brandVoice";
import { DEFAULT_SOCIAL_THEME, defaultThemeFor } from "./presets";
import { TEMPLATE_PRESET_OPTIONS } from "./types";
import { buildSiteTextPrompt } from "@/lib/site/ai";
import { normalizeSiteDocumentV2 } from "@/lib/site/schema";

const LEGACY_LEAK = /Renata|textoemciclo|Texto em Ciclo|TEXTO EM CICLO|redaç[aã]o|vestibular|vestibuland|ENEM|FUVEST|VUNESP|UNICAMP|UERJ|coletânea|disserta[çc][aã]o|norma-padr[aã]o|Pr[ôo]\b|corroboram/i;

describe("brand voice & niche-neutral AI prompts (IZI-26)", () => {
  it("preserves Renata's voice in default workspace without regression before aiPersona migration", () => {
    const voice = brandVoiceFor("default", DEFAULT_SOCIAL_THEME);
    assert.equal(voice.brandName, "Texto em Ciclo");
    assert.equal(voice.handle, "@textoemciclo");
    assert.equal(brandAuthor(voice), "Texto em Ciclo · @textoemciclo");
    assert.match(voice.persona, /Renata Romero/);
    assert.match(voice.persona, /ESCRITA É PROCESSO!/);

    const system = buildSystemPrompt(voice);
    assert.match(system, /Texto em Ciclo \(@textoemciclo\)/);
    assert.match(system, /Renata Romero/);
    assert.match(system, /VUNESP/);
  });

  it("writes as the workspace's own brand with zero essay/vestibular leak across all presets and formats", () => {
    const voice = brandVoiceFor("cliente-padaria", {
      brandName: "Padaria Sol",
      handle: "padariasol",
      aiPersona: "Somos uma padaria artesanal de bairro. Tom caloroso, fala com vizinhos sobre pão de fermentação natural.",
    });
    assert.equal(voice.handle, "@padariasol");
    assert.equal(brandAuthor(voice), "Padaria Sol · @padariasol");

    const system = buildSystemPrompt(voice);
    assert.doesNotMatch(system, LEGACY_LEAK);
    assert.match(system, /Padaria Sol \(@padariasol\)/);
    assert.match(system, /padaria artesanal de bairro/);
    assert.match(system, /"author": "Padaria Sol · @padariasol"/);
    assert.match(system, /FORMATO DE RESPOSTA/);

    for (const opt of TEMPLATE_PRESET_OPTIONS) {
      assert.doesNotMatch(opt.label, LEGACY_LEAK, `option label leaked: ${opt.value}`);
      assert.doesNotMatch(opt.hint, LEGACY_LEAK, `option hint leaked: ${opt.value}`);

      const instr = presetInstruction(opt.value, 6);
      assert.doesNotMatch(instr, LEGACY_LEAK, `presetInstruction leaked: ${opt.value}`);

      for (const output of ["carousel", "single", "story"] as const) {
        const docPrompt = buildStudioDocumentPrompt(
          { idea: "Como cuidar do fermento natural no calor", preset: opt.value, output },
          voice,
        );
        assert.doesNotMatch(docPrompt, LEGACY_LEAK, `studio prompt leaked (${opt.value}/${output})`);
        assert.doesNotMatch(docPrompt, /repertorio_banca|radar_temas/, `raw preset id leaked (${opt.value})`);
      }
    }

    const reelPrompt = buildReelDraftPrompt(
      { idea: "3 sinais de que o pão cresceu no ponto", targetSeconds: 30, motion: "playful" },
      voice,
    );
    assert.doesNotMatch(reelPrompt, LEGACY_LEAK);
    assert.match(reelPrompt, /Padaria Sol \(@padariasol\)/);
  });

  it("never leaks legacy voice for a non-default workspace even when aiPersona is empty", () => {
    const voice = brandVoiceFor("clinica-odonto", {
      brandName: "Clínica Sorriso",
      handle: "@clinicasorriso",
      aiPersona: "",
    });
    assert.equal(voice.persona, "");
    const system = buildSystemPrompt(voice);
    assert.doesNotMatch(system, LEGACY_LEAK);
    assert.match(system, /Clínica Sorriso \(@clinicasorriso\)/);

    const siteDoc = normalizeSiteDocumentV2({ slug: "home", name: "Clínica Sorriso", niche: "health" }, "home");
    const sitePrompt = buildSiteTextPrompt({ doc: siteDoc, brief: "Ortodontia preventiva", voice });
    assert.doesNotMatch(sitePrompt.system, LEGACY_LEAK);
    assert.doesNotMatch(sitePrompt.user, LEGACY_LEAK);
  });

  it("uses explicit aiPersona in default once one is saved", () => {
    const voice = brandVoiceFor("default", {
      ...DEFAULT_SOCIAL_THEME,
      aiPersona: "Professora de redação, tom direto e objetivo.",
    });
    assert.equal(voice.brandName, "Texto em Ciclo");
    assert.equal(voice.persona, "Professora de redação, tom direto e objetivo.");
    assert.match(buildSystemPrompt(voice), /tom direto e objetivo/);
  });

  it("resolves explicit workspace via currentBrandVoice(ws) without session cookies", async () => {
    const wsVoice = await currentBrandVoice("ws-explicit-test-nonexistent");
    assert.doesNotMatch(wsVoice.brandName, LEGACY_LEAK);
    assert.doesNotMatch(wsVoice.handle, LEGACY_LEAK);
    assert.doesNotMatch(wsVoice.persona, LEGACY_LEAK);

    const defaultVoice = await currentBrandVoice("default");
    assert.equal(defaultVoice.handle, "@textoemciclo");
    assert.match(defaultVoice.persona, /Renata Romero/);
  });

  it("includes post title, caption, position and neighbor slides in slide_rewrite prompt", () => {
    const prompt = buildSlideRewritePrompt({
      content: { kind: "step", step: "02", title: "Temperatura da água", body: "Use água fria no verão." },
      instruction: "Deixe mais direto e com exemplo prático",
      context: {
        postTitle: "3 erros ao fazer pão de fermentação natural",
        caption: "Se o seu pão fica pesado no verão, o segredo está no controle de temperatura e tempo.",
        slideIndex: 3,
        totalSlides: 5,
        previousSlide: { index: 2, kind: "step", title: "Hidratação inicial", body: "Comece com 65% de água." },
        nextSlide: { index: 4, kind: "step", title: "Tempo de geladeira", body: "Fermente a frio por 14h." },
      },
    });
    assert.doesNotMatch(prompt, LEGACY_LEAK);
    assert.match(prompt, /3 erros ao fazer pão de fermentação natural/);
    assert.match(prompt, /segredo está no controle de temperatura/);
    assert.match(prompt, /página 3 de 5/);
    assert.match(prompt, /Página anterior \(página 2 · step\):.*Hidratação inicial/);
    assert.match(prompt, /Próxima página \(página 4 · step\):.*Tempo de geladeira/);
    assert.match(prompt, /continuidade narrativa/);
  });

  it("starts new workspaces from a neutral identity", () => {
    assert.equal(defaultThemeFor("default"), DEFAULT_SOCIAL_THEME);
    const neutral = defaultThemeFor("cliente-a");
    assert.equal(neutral.brandName, "Sua marca");
    assert.equal(neutral.handle, "");
    assert.deepEqual(neutral.palette, DEFAULT_SOCIAL_THEME.palette);
    assert.equal(NEUTRAL_BRAND_VOICE.handle, "");
  });
});
